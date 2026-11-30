// Estilo del teclado grande: una hoja de estilos propia (clases `qk-*`) y variables de color que salen de la paleta del panel.
// Va aparte de la interfaz para que la maqueta (scripts/kb_maqueta.mjs) y el teclado real usen exactamente el mismo CSS.
import type { Palette } from "./appearance";

/** Duración (ms) de la animación de salida: `QamKeyboard` espera este tiempo antes de cerrar la ruta. Debe coincidir con `qkOut` en el CSS. */
export const KB_OUT_MS = 170;
export const KB_KEY_H = 38;   // alto de una tecla en px CSS (≈ 6,5 mm con el viewport de 902×508 de la Ally); con 44 el teclado ocupaba el 61 % de la pantalla
export const KB_GAP = 5;

/** Variables de color del teclado a partir de la paleta del panel (se ponen en el contenedor; cambian con el tema). */
export function kbVars(p: Pick<Palette, "panel" | "track" | "text" | "muted" | "accent" | "onAccent" | "focus">): Record<string, string> {
  return {
    "--qk-panel": p.panel, "--qk-key": p.track, "--qk-text": p.text, "--qk-muted": p.muted,
    "--qk-accent": p.accent, "--qk-onaccent": p.onAccent, "--qk-focus": p.focus,
  };
}

export const KB_CSS = `
.qk-wrap { box-sizing: border-box; padding: 8px 10px 10px; background: var(--qk-panel); border-radius: 22px 22px 0 0;
  box-shadow: 0 -10px 30px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.07); display: flex; flex-direction: column; gap: ${KB_GAP}px;
  animation: qkIn 230ms cubic-bezier(.22,1,.36,1) both; will-change: transform, opacity; font-family: inherit; }
.qk-wrap.qk-pre, .qk-wrap.qk-pre .qk-row { animation: none !important; opacity: 0; }   /* oculto hasta que el overlay esté arriba: así la animación de entrada se ve */
.qk-wrap.qk-out { animation: qkOut ${KB_OUT_MS}ms cubic-bezier(.4,0,1,1) both; pointer-events: none; }
@keyframes qkIn { from { transform: translateY(36px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes qkOut { from { transform: none; opacity: 1; } to { transform: translateY(36px); opacity: 0; } }
@keyframes qkRow { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes qkPage { from { opacity: 0; transform: scale(.985); } to { opacity: 1; transform: none; } }
@keyframes qkCaret { 0%, 55% { opacity: 1; } 56%, 100% { opacity: 0; } }

.qk-bar { display: flex; align-items: center; gap: 10px; height: 32px; padding: 0 4px 0 12px; border-radius: 12px; box-sizing: border-box;
  background: color-mix(in srgb, var(--qk-key) 70%, black); color: var(--qk-text); font-size: 16px; }
.qk-bar .qk-txt { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; display: flex; align-items: center; }
.qk-bar .qk-hint { color: var(--qk-muted); font-size: 15px; }
.qk-bar .qk-err { color: #ff9a9a; }
.qk-bar .qk-caret { display: inline-block; width: 2px; height: 18px; margin-left: 2px; background: var(--qk-accent); animation: qkCaret 1.05s steps(1) infinite; }
.qk-legend { display: flex; align-items: center; gap: 10px; flex: none; color: var(--qk-muted); font-size: 12px; font-weight: 700; letter-spacing: .03em; text-transform: uppercase; }
.qk-lg { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.qk-gl { display: inline-flex; align-items: center; justify-content: center; width: 17px; height: 17px; border-radius: 50%; font-style: normal; font-size: 11px; font-weight: 800; color: #fff; box-shadow: inset 0 -1px 0 rgba(0,0,0,.3); }
.qk-gx { background: #2f6fe0; } .qk-gy { background: #d9a31f; color: #1b1400; } .qk-gb { background: #d4453b; } .qk-gm { background: #5b6478; font-size: 12px; }
.qk-bar .qk-close { height: 26px !important; width: auto !important; padding: 0 12px !important; font-size: 14px !important; border-radius: 9px !important; flex: none; }

.qk-body { display: flex; flex-direction: column; gap: ${KB_GAP}px; animation: qkPage 150ms ease-out both; }
.qk-row { display: grid; grid-template-columns: repeat(40, minmax(0, 1fr)); gap: ${KB_GAP}px; }
.qk-wrap:not(.qk-out) .qk-row { animation: qkRow 260ms cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--qk-i, 0) * 26ms + 50ms); }
.qk-body.qk-nostagger .qk-row { animation: none !important; }

.qk-cell { display: flex; min-width: 0; }
.qk { box-sizing: border-box !important; height: ${KB_KEY_H}px !important; min-width: 0 !important; width: 100% !important; padding: 0 4px !important; margin: 0 !important; border: 0 !important; border-radius: 10px !important; cursor: pointer;
  display: flex; align-items: center; justify-content: center; position: relative; overflow: hidden; white-space: nowrap;
  font-family: inherit; font-size: 20px !important; font-weight: 600; line-height: 1 !important; letter-spacing: 0;
  background: var(--qk-key) !important; color: var(--qk-text) !important;
  box-shadow: 0 2px 0 rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.09);
  transition: transform 80ms ease-out, filter 80ms ease-out, background 120ms ease, box-shadow 120ms ease;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
.qk.qk-act { background: color-mix(in srgb, var(--qk-key) 62%, black) !important; font-size: 15px !important; font-weight: 700; letter-spacing: .01em; }
.qk.qk-mod { background: color-mix(in srgb, var(--qk-key) 62%, black) !important; font-size: 17px !important; font-weight: 700; }
.qk.qk-mod.qk-on { background: var(--qk-accent) !important; color: var(--qk-onaccent) !important; box-shadow: 0 2px 0 rgba(0,0,0,.42), inset 0 0 0 1.5px color-mix(in srgb, var(--qk-onaccent) 35%, transparent); }
.qk.qk-main { background: color-mix(in srgb, var(--qk-accent) 78%, var(--qk-key)) !important; color: var(--qk-onaccent) !important; font-size: 15px !important; font-weight: 800; }
.qk .qk-dot { position: absolute; top: 5px; right: 7px; width: 6px; height: 6px; border-radius: 50%; background: var(--qk-onaccent); }
.qk:active { transform: translateY(2px) scale(.97); filter: brightness(1.22); box-shadow: 0 0 0 rgba(0,0,0,0), inset 0 1px 0 rgba(255,255,255,.05); }
.qk.gpfocus, .qk:focus, .qk:focus-visible { outline: 3px solid var(--qk-focus); outline-offset: 1px; transform: scale(1.06); z-index: 2;
  box-shadow: 0 0 0 6px color-mix(in srgb, var(--qk-focus) 28%, transparent), 0 8px 16px rgba(0,0,0,.5); filter: brightness(1.12); }
.qk[data-qk="shift"], .qk[data-qk="bksp"], .qk[data-qk="left"], .qk[data-qk="right"], .qk[data-qk="up"], .qk[data-qk="down"] { font-size: 24px !important; }
.qk[data-qk="comma"], .qk[data-qk="dot"] { font-size: 28px !important; padding-bottom: 6px !important; }
.qk.qk-pop { animation: qkPress 200ms ease-out; }
@keyframes qkPress { 0% { transform: scale(1); } 35% { transform: scale(.93); } 100% { transform: scale(1); } }

/* arriba: cuando se tocó un texto de la mitad de abajo */
.qk-wrap.qk-top { border-radius: 0 0 22px 22px; box-shadow: 0 10px 30px rgba(0,0,0,.5), inset 0 -1px 0 rgba(255,255,255,.07); animation-name: qkInTop; }
.qk-wrap.qk-top.qk-out { animation-name: qkOutTop; }
@keyframes qkInTop { from { transform: translateY(-36px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes qkOutTop { from { transform: none; opacity: 1; } to { transform: translateY(-36px); opacity: 0; } }
/* compacto: texto en el centro de la pantalla (así queda aire alrededor) */
.qk-compact .qk { height: ${KB_KEY_H - 6}px !important; }

.qk-lite, .qk-lite * { animation: none !important; transition: none !important; }
`;

const injected = new WeakSet<Document>();
/** Pone la hoja de estilos del teclado en el documento donde se dibuja (una vez). */
export function ensureKbCss(doc: Document): void {
  if (injected.has(doc)) return;
  const st = doc.createElement("style");
  st.setAttribute("data-qrail-kb", "1");
  st.textContent = KB_CSS;
  doc.head?.appendChild(st);
  injected.add(doc);
}
