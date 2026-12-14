// «Libreta»: Ajustes y Descargas. Cada regla cuelga de una de esas dos pantallas.
import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { INK, PAPER } from "./note";
import type { HomeClasses } from "./steamHome";

export const PAGES_ID = "qam-rail-paginas";
const sel = (c?: string) => (c ? c.trim().split(/\s+/).map((x) => `.${x}`).join("") : "");

/** Puro (probado). */
export function pagesCss(c: HomeClasses): string {
  const set = sel(c.settings?.PagedSettingsDialog), dl = sel(c.downloads?.DownloadsPage);
  if (!set && !dl) return "";
  const paper = `background-color:${PAPER}!important;background-image:radial-gradient(#cdc3ac 1px,transparent 1.3px)!important;background-size:16px 16px!important`;
  const card = `background:#fbf8ef!important;border:2px solid ${INK};border-radius:6px 9px 5px 8px`;
  const ink = `color:${INK}!important;-webkit-text-fill-color:${INK}!important;text-shadow:none!important;font-family:qrHand,sans-serif!important`;
  const out = [`@font-face{font-family:qrHand;src:url("${handFont}")}`, `@font-face{font-family:qrTitle;src:url("${titleFont}")}`];
  for (const root of [set, dl].filter(Boolean)) {
    out.push(`${root}{${paper}}`, `${root} *:not(img){${ink}}`,
      `${root} button.DialogButton{background:#efe8d6!important;border:2px solid ${INK}!important}`,
      `${root} button.DialogButton.gpfocus{background:#ffd630!important}`);
    if (c.header?.Header) out.push(`body:has(${root}) ${sel(c.header.Header)} > :first-child svg{color:${INK}!important;filter:drop-shadow(0 0 2px ${PAPER}) drop-shadow(0 0 2px ${PAPER})}`);
  }
  if (set) {
    out.push(`${set} .DialogContentTransition,${set} .DialogContent{background:transparent!important}`,
      `${set} .DialogHeader{font-family:qrTitle,sans-serif!important}`);
    const s = c.settings!;
    // La columna de secciones: crema más oscuro, con la elegida en rotulador.
    if (s.PagedSettingsDialog_PageListColumn) out.push(`${set} ${sel(s.PagedSettingsDialog_PageListColumn)}{background:#efe8d6!important;border-right:2px solid rgba(196,68,68,.55)}`);
    if (s.PagedSettingsDialog_PageListItem) {
      const i = `${set} ${sel(s.PagedSettingsDialog_PageListItem)}`;
      out.push(`${i}{background:transparent!important;border-left-color:transparent!important}`, `${i}.Active,${i}[aria-selected="true"],${i}.gpfocus{background:#ffd630!important}`);
    }
    if (c.field?.Field) {
      const f = `${set} ${sel(c.field.Field)}`;
      out.push(`${f}{${card}}`, `${f}.gpfocuswithin,${f}.gpfocus{background:#fff3b8!important}`);
    }
    if (c.slider?.SliderTrack) out.push(`${set} ${sel(c.slider.SliderTrack)}{background-color:#d9cfb6!important}`);
    if (c.dropdown?.DropDownControlButton) out.push(`${set} ${sel(c.dropdown.DropDownControlButton)}{background:#efe8d6!important;border:2px solid ${INK}!important}`);
  }
  if (dl && c.downloads?.Section) out.push(`${dl} ${sel(c.downloads.Section)}{${paper}}`);
  return out.join("\n");
}
