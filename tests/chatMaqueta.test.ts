// La columna de chat con datos inventados. Con MENU_MAQUETA=/ruta escribe chat.html (para verlo sin instalar).
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({
  Focusable: ({ children, style }: Record<string, unknown>) => h("div", { style } as never, children as never),
  DialogButton: ({ children, style, onClick, ...r }: Record<string, unknown>) => h("button", { style, onClick, "aria-label": r["aria-label"] } as never, children as never),
  TextField: ({ placeholder }: Record<string, unknown>) => h("input", { placeholder, style: { width: "100%", height: 36, background: "transparent", border: 0, color: "#eef3ff", padding: "0 8px" } } as never),
  Navigation: {}, Router: {}, showModal: vi.fn(), findModuleExport: () => undefined,
}));
vi.mock("../src/nav", () => ({ takeFocus: vi.fn() }));
vi.mock("../src/social", async (orig) => {
  const m = await orig<typeof import("../src/social")>();
  const friend = { accountId: 1, steam64: "1", name: "Amigo de prueba", state: 1, avatar: null, appid: 0, gameName: null, unread: 0, voice: false, lastMsg: null };
  const at = 1795900000;
  return {
    ...m,
    readFriendById: () => friend, isTyping: () => true, activate: vi.fn(), deactivate: vi.fn(), chatOpened: () => () => {}, typing: vi.fn(),
    messages: () => [{ key: "1", mine: false, text: "¿jugamos?", raw: "¿jugamos?", at, author: 2 }, { key: "2", mine: true, text: "voy", raw: "voy", at: at + 60, author: 1 }, { key: "3", mine: false, text: "🖼 Imagen", raw: '[sticker type="Lunar2020PigInABlanket" limit="0"][/sticker]', at: at + 90, author: 2 }],
    voice: { ...m.voice, canCall: () => true },
    together: { ...m.together, available: () => true },
  };
});

import { FriendColumn } from "../src/QamSocial";

describe("columna de chat", () => {
  it("acciones con nombre accesible y botón de enviar", async () => {
    const box = document.createElement("div");
    document.body.appendChild(box);
    const root = createRoot(box);
    await act(async () => { root.render(h(FriendColumn, { accountId: 1, game: { liveAppid: 550, name: "Left 4 Dead 2" } as never, notify: () => undefined, onClose: () => undefined, onProfile: () => undefined })); });
    expect(box.querySelector('img[alt="sticker"]')?.getAttribute("src")).toContain("/economy/sticker/Lunar2020PigInABlanket");
    const labels = [...box.querySelectorAll("button[aria-label]")].map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual(["Llamar", "Invitar a Left 4 Dead 2", "Perfil", "Enviar"]);
    expect(box.textContent).not.toContain("Un momento");   // sin respuestas predeterminadas
    const dir = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.MENU_MAQUETA;
    if (dir) {
      const { mkdirSync, writeFileSync } = await import("node:fs" as string) as { mkdirSync: (d: string, o: object) => void; writeFileSync: (f: string, c: string) => void };
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}/chat.html`, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0f1626;font-family:"Noto Sans",Arial,sans-serif;color:#eef3ff}div,button{box-sizing:border-box}button{border:0;color:#eef3ff;border-radius:16px}.w{position:relative;margin-left:470px;width:10px;height:430px;top:10px}</style><div class="w">${box.innerHTML}</div>`);
    }
    act(() => root.unmount());
    box.remove();
  });
});
