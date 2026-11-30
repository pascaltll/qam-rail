// Maqueta HTML del teclado para verla sin la Ally: usa el MISMO modelo (kbModel) y el MISMO CSS (kbStyle) que el teclado real.
// Solo escribe archivos si se pide: KB_MAQUETA=/ruta/carpeta pnpm vitest run tests/kbMaqueta.test.ts   (después: scripts/kb_maqueta.sh)
// Sin la variable solo comprueba que el HTML se genera y contiene las teclas.
import { describe, expect, it } from "vitest";
import { INITIAL, buildPage, spanOf, type KbState, type Page } from "../src/kbModel";
import { KB_CSS, kbVars } from "../src/kbStyle";

const PAL = { panel: "#1a1d23", track: "#2c313b", text: "#eef1f6", muted: "#9aa3b2", accent: "#1a9fff", onAccent: "#04121f", focus: "#ffffff" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function renderKeyboard(page: Page, st: Partial<KbState> = {}, opts: { focus?: string; typed?: string; out?: boolean } = {}): string {
  const state: KbState = { ...INITIAL, ...st, page };
  const rows = buildPage(page, state);
  const vars = Object.entries(kbVars(PAL)).map(([k, v]) => `${k}:${v}`).join(";");
  const cells = rows.map((r, i) => `<div class="qk-row" style="--qk-i:${i}">${r.map((k) =>
    `<div class="qk-cell" style="grid-column:span ${spanOf(k)}"><button class="qk qk-${k.kind}${k.on ? " qk-on" : ""}${opts.focus === k.id ? " gpfocus" : ""}" data-qk="${esc(k.id)}">${esc(k.label)}${k.dot ? '<span class="qk-dot"></span>' : ""}</button></div>`).join("")}</div>`).join("");
  const txt = opts.typed ? `<span>${esc(opts.typed)}</span>` : `<span class="qk-hint">Lo que escribas se manda a la app</span>`;
  return `<div class="qk-wrap${opts.out ? " qk-out" : ""}" style="${vars}"><div class="qk-bar"><div class="qk-txt">${txt}<span class="qk-caret"></span></div><div class="qk-legend"><span class="qk-lg"><i class="qk-gl qk-gx">X</i>Borrar</span><span class="qk-lg"><i class="qk-gl qk-gy">Y</i>Espacio</span><span class="qk-lg"><i class="qk-gl qk-gm">☰</i>Intro</span><span class="qk-lg"><i class="qk-gl qk-gb">B</i>Cerrar</span></div><button class="qk qk-act qk-close">✕ Cerrar</button></div><div class="qk-body qk-nostagger">${cells}</div></div>`;
}

export function pageHtml(inner: string, label: string): string {
  return `<!doctype html><meta charset="utf-8"><style>
html{zoom:2.13} body{margin:0;width:902px;height:508px;position:relative;overflow:hidden;font-family:"Noto Sans",Arial,sans-serif;background:linear-gradient(160deg,#10131a,#1d2433 60%,#0d1017)}
.app{position:absolute;inset:0 0 0 0;color:#6b7690;padding:18px;font-size:13px}.app h1{font-size:22px;color:#aab3c7;margin:0 0 6px}
.dock{position:absolute;left:0;right:0;bottom:0}
.tag{position:absolute;top:6px;right:10px;font-size:11px;color:#556}
${KB_CSS}
.qk-wrap{animation:none!important}.qk-row{animation:none!important}.qk-body{animation:none!important}
</style><div class="app"><h1>Aplicación de escritorio (Firefox)</h1>Contenido de la página de ejemplo, detrás del teclado.<div class="tag">${esc(label)}</div></div>
<div class="dock">${inner}</div>`;
}

describe("maqueta del teclado", () => {
  it("genera las páginas con todas sus teclas", () => {
    for (const p of ["letters", "symbols", "more"] as Page[]) {
      const html = renderKeyboard(p);
      for (const k of buildPage(p, INITIAL).flat()) expect(html).toContain(`data-qk="${esc(k.id)}"`);
    }
    expect(pageHtml(renderKeyboard("letters"), "x")).toContain("qk-wrap");
  });
  const dir = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.KB_MAQUETA;
  (dir ? it : it.skip)("escribe los HTML", async () => {
    const fs = (await import(/* @vite-ignore */ "node:" + "fs")) as { mkdirSync: (p: string, o: object) => void; writeFileSync: (p: string, d: string) => void };
    fs.mkdirSync(dir!, { recursive: true });
    const set: Array<[string, string]> = [
      ["letras", renderKeyboard("letters", {}, { focus: "c:g", typed: "hola mundo" })],
      ["letras-mayus", renderKeyboard("letters", { shift: true }, { focus: "shift" })],
      ["letras-bloq", renderKeyboard("letters", { caps: true }, { focus: "c:q" })],
      ["simbolos", renderKeyboard("symbols", {}, { focus: "c:1" })],
      ["mas", renderKeyboard("more", { ctrl: true }, { focus: "copy" })],
    ];
    for (const [n, h] of set) fs.writeFileSync(`${dir}/${n}.html`, pageHtml(h, n));
  });
});
