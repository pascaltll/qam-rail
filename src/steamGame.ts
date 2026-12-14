// «Libreta»: la ficha de un juego. La imagen grande se queda; de ahí hacia abajo, papel y tinta. Todo cuelga de la ficha.
import handFont from "../assets/PatrickHand-Regular.ttf";
import { INK, PAPER } from "./note";
import type { HomeClasses } from "./steamHome";

export const GAME_ID = "qam-rail-ficha";
const sel = (c?: string) => (c ? c.trim().split(/\s+/).map((x) => `.${x}`).join("") : "");

/** Puro (probado). */
export function gameCss(c: HomeClasses): string {
  const root = sel(c.details?.AppDetailsRoot);
  if (!root) return "";
  const page = `body:has(${root})`;
  const paper = `background-color:${PAPER}!important;background-image:radial-gradient(#cdc3ac 1px,transparent 1.3px)!important;background-size:16px 16px!important`;
  const card = `background:#fbf8ef!important;border:2px solid ${INK};border-radius:6px 9px 5px 8px`;
  const ink = `color:${INK}!important;-webkit-text-fill-color:${INK}!important;text-shadow:none!important`;
  // «Jugar» se queda como la pone Steam (texto blanco sobre verde).
  const notPlay = [sel(c.play?.PlayButtonContainer), sel(c.details?.AppActionButton)].filter(Boolean).map((p) => `:not(${p}):not(${p} *)`).join("");
  const out = [`@font-face{font-family:qrHand;src:url("${handFont}")}`,
    `${root}{${paper}}`,
    `${root} *:not(img)${notPlay}{${ink};font-family:qrHand,sans-serif!important}`,
    `${root} svg${notPlay}{color:${INK}!important}`,
    `${root} button.DialogButton${notPlay}{background:#efe8d6!important;border:2px solid ${INK}!important}`,
    `${root} button.DialogButton.gpfocus${notPlay},${root} [role="tab"][aria-selected="true"]{background:#ffd630!important}`];
  // Sin color propio, el texto de «Jugar» heredaría la tinta de alrededor.
  const action = sel(c.details?.AppActionButton);
  if (action) out.push(`${root} ${action},${root} ${action} *{color:#fff!important;-webkit-text-fill-color:#fff!important}`);
  if (c.body?.Body) out.push(`${page} ${sel(c.body.Body)}{${paper}}`,
    // Recuadro de un plugin (GameFix) con su fondo oscuro puesto a mano: pasa a tarjeta.
    `${page} ${sel(c.body.Body)} .Panel[style*="background: rgba(14"]{${card};${ink}}`,
    `${page} ${sel(c.body.Body)} .Panel[style*="background: rgba(14"] button{background:#efe8d6!important;border:2px solid ${INK}!important;${ink}}`);
  // La barra de «Jugar» y las filas de la nube.
  if (c.playbar?.PlayBar) out.push(`${page} ${sel(c.playbar.PlayBar)}{background:transparent!important;backdrop-filter:none!important}`);
  if (c.section?.AppDetailsSectionContainer) out.push(`${root} ${sel(c.section.AppDetailsSectionContainer)}{${card}}`);
  if (c.tabs?.TabHeaderRowWrapper) out.push(`${page} ${sel(c.tabs.TabHeaderRowWrapper)}::before{background:#efe8d6!important;backdrop-filter:none!important}`);
  // Noticias de la actividad: su degradado oscuro pasa a tarjeta.
  for (const k of ["PartnerEventMediumImage", "PartnerEventMediumImage_Container"]) {
    const n = sel(c.news?.[k]);
    if (n) out.push(`${root} ${n}{background:#fbf8ef!important}`);
  }
  // La lupa queda sobre la imagen (arriba) o sobre el papel (al bajar): tinta con halo crema, se ve en los dos.
  if (c.header?.Header) out.push(`${page} ${sel(c.header.Header)} > :first-child svg{color:${INK}!important;filter:drop-shadow(0 0 2px ${PAPER}) drop-shadow(0 0 2px ${PAPER})}`);
  return out.join("\n");
}
