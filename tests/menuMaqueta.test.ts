// Maqueta del menú de una app (DeskMenu) y de un deslizador para verlos SIN la Ally: renderiza los componentes reales con @decky/ui simulado.
// Solo escribe archivos si se pide: MENU_MAQUETA=/ruta pnpm vitest run tests/menuMaqueta.test.ts   (luego scripts/menu_maqueta.sh)
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({
  Focusable: ({ children, style, ...r }: Record<string, unknown>) => h("div", { style, className: (r["data-focus"] ? "gpfocus" : "") } as never, children as never),
  DialogButton: ({ children, style }: Record<string, unknown>) => h("button", { style } as never, children as never),
  Navigation: {}, Router: {}, showModal: vi.fn(), findModuleExport: () => undefined,
}));
const opts = vi.hoisted(() => ({ browser: "chromium" as "chromium" | "firefox" }));
vi.mock("../src/qamDesktop", async (orig) => {
  const m = await orig<typeof import("../src/qamDesktop")>();
  return {
    ...m,
    loadRunning: vi.fn(async () => ["app.demo"]),
    runningCached: () => ["app.demo"],
    desktopOpts: vi.fn(async () => ({ ok: true, browser: opts.browser, scale: 1.25, touch: true, fullscreen: true })),
    runningAppsCached: () => [{ key: "a", name: "Firefox", source: "flatpak", icon: null }, { key: "b", name: "Microsoft Edge", source: "flatpak", icon: null }, { key: "c", name: "Stremio", source: "flatpak", icon: null }],
    padMouse: vi.fn(async () => ({ ok: true, on: true })),
    padTouch: vi.fn(async () => ({ ok: true, on: true, full: true, text: true })),
    padEdges: vi.fn(async () => ({ on: true, table: { top: "qam", bottom: "recents", left: "switcher", right: "switcher" } })),
    desktopAnim: vi.fn(async () => ({ ok: true, on: true })),
    desktopCursor: vi.fn(async () => ({ ok: true, on: false })),
  };
});
vi.mock("../src/nav", () => ({ takeFocus: vi.fn() }));

import { DeskMenu } from "../src/QamDeskMenu";
import { OpenAppsStrip } from "../src/QamOpenApps";
import { XSlider, ICONS2, COLORS } from "../src/ui";

async function render(el: ReturnType<typeof h>): Promise<string> {
  const box = document.createElement("div");
  const root = createRoot(box);
  await act(async () => { root.render(el); });
  await act(async () => { await Promise.resolve(); });
  const out = box.innerHTML;
  act(() => root.unmount());
  return out;
}

const page = (inner: string) => `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#0f1626;font-family:"Noto Sans",Arial,sans-serif;color:#eef3ff;padding:20px;width:460px}
div,button{box-sizing:border-box}</style>${inner}`;

describe("maqueta del menú de apps", () => {
  it("el menú de un navegador abierto muestra acciones, tamaño, interruptores y pie", async () => {
    const html = await render(h(DeskMenu, { app: { key: "app.demo", name: "Microsoft Edge" }, notify: () => undefined, onClose: () => undefined, onPin: () => undefined, pinned: true }));
    expect(html).toContain("Microsoft Edge");
    expect(html).toContain("Mostrar");
    expect(html).toContain("Forzar cierre");
    expect(html).toContain("Tamaño de la interfaz al abrir");
    expect(html).toContain("Pantalla completa");
    expect(html).toContain("Quitar de QAM");
    expect(html).toContain("Volver");
    const dir = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.MENU_MAQUETA;
    if (dir) {
      const { mkdirSync, writeFileSync } = await import("node:fs" as string) as { mkdirSync: (d: string, o: object) => void; writeFileSync: (f: string, c: string) => void };
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}/menu.html`, page(html));
      const inicio = await render(h("div", { style: { display: "flex", flexDirection: "column", gap: 10 } }, h(OpenAppsStrip, { notify: () => undefined, after: () => undefined })));
      expect(inicio).toContain("Abiertas ahora");
      expect(inicio).toContain("Opciones de escritorio");
      expect(inicio).not.toContain("Mando como ratón");   // plegado por defecto: Inicio queda limpio
      writeFileSync(`${dir}/inicio.html`, page(inicio));
      const sl = await render(h("div", { style: { display: "flex", flexDirection: "column", gap: 10 } },
        h(XSlider, { label: "Brillo", icon: ICONS2.sliders, value: 62, min: 0, max: 100, step: 1, suffix: "%", accent: true, onChange: () => undefined }),
        h(XSlider, { label: "Volumen", icon: ICONS2.speaker, value: 35, min: 0, max: 100, step: 1, suffix: "%", onChange: () => undefined })));
      writeFileSync(`${dir}/barras.html`, page(sl.replace(/var\(--[a-z-]+\)/g, COLORS.card)));
    }
  });
});
