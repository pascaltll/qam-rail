import { edgeLook } from "./switcherNote";
import { tuneNote } from "./note";
// Estilo «Barras»: viste las dos franjas de Steam (estado arriba, instrucciones abajo) con los colores del panel.
// Es solo una hoja de estilo en la ventana de Big Picture: al apagarlo o cerrar el plugin se quita y Steam queda igual.
// Los nombres de clase de Steam cambian con sus versiones: se buscan por su clave; si no aparecen, no se toca nada.
import { findClassModule, findSP } from "@decky/ui";
import { tableModule } from "./steamClassTable";

import handFont from "../assets/PatrickHand-Regular.ttf";
import { INK } from "./note";
import { GAME_ID, gameCss } from "./steamGame";
import { DIALOGS_ID, TOAST_ID, VEIL_ID, veilCss, dialogCss, toastCss, toastDocument } from "./steamDialogs";
import { PAGES_ID, pagesCss } from "./steamPages";
import { HOME_ID, homeClasses, homeCss } from "./steamHome";
import { MENU_ID, menuClasses, menuCss, menuDocument } from "./steamMenu";
import { barSkin, noteSkin, currentPalette, subscribeAppearance, uiPrefs } from "./appearance";
import { tickEvery } from "./ticker";

export const BARS_ID = "qam-rail-barras";
export interface BarClasses { header?: string; footer?: string; legend?: string }

/** Selector de una o varias clases (`a b`) o de un id (`#Footer`). Las clases que empiezan por cifra se escapan. */
const sel = (c: string) => c.trim().split(/\s+/).map((x) => (x.startsWith("#") ? x : `.${/^\d/.test(x) ? `\\3${x[0]} ${x.slice(1)}` : x}`)).join("");

/** Puro (probado): la hoja de estilo. Cada franja se viste solo si se encontró su clase. */
export function barsCss(c: BarClasses, panel: string, note = false, top = false): string {
  const out: string[] = [];
  if (c.footer && c.legend) {
    const f = sel(c.footer), l = sel(c.legend);
    out.push(`${f}{background:transparent!important;backdrop-filter:none!important;border:none!important;box-shadow:none!important}`,
      `body[data-qrail="columna"] ${f}{visibility:hidden!important}`,
      `body[data-qrail="panel"] ${f}{height:auto!important;top:auto!important;bottom:8px!important;left:8px!important;right:auto!important;width:auto!important}`,
      `${f} > ${l}{margin:2px 8px 4px!important;width:auto!important;height:36px!important;box-sizing:border-box;padding:0!important;align-items:center!important;border-radius:18px;background:${panel};box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}`,
      // Con el panel abierto: en columna, abajo a la izquierda, para que el panel llegue hasta el borde.
      `body[data-qrail="panel"] ${f} > ${l}{flex-direction:column!important;align-items:flex-start!important;justify-content:flex-end!important;height:auto!important;margin:0!important;padding:6px 10px!important;gap:0!important}`,
      `body[data-qrail="panel"] ${f} > ${l} > *{flex:none!important;margin:0!important}`);
  }
  if (c.header) {
    // El primer hijo es el hueco de la izquierda: la cápsula va solo detrás de los iconos de estado.
    const h = sel(c.header), g = `${h} > :not(:first-child)`;
    out.push(`${g}{position:relative!important;isolation:isolate}`,
      `${g}::before{content:"";position:absolute;left:0;right:0;top:2px;bottom:2px;background:${panel};z-index:-1}`,
      `${h} > :nth-child(2)::before{border-radius:18px 0 0 18px;left:-6px}`,
      `${h} > :last-child::before{border-radius:0 18px 18px 0;right:2px}`,
      // El avatar llenaba todo el alto de la cápsula: un poco más pequeño, con aire alrededor.
      `${h} > :last-child > *{transform:scale(.86)}`);
  }
  if (note) out.push(...noteBars(c));
  if (top) out.push(...topBars(c));
  return out.join("\n");
}

/** La franja de botones, arriba, en el hueco a la izquierda de la lupa: así no cambia de sitio. */
function topBars(c: BarClasses): string[] {
  if (!c.footer || !c.legend) return [];
  const f = sel(c.footer), l = sel(c.legend), head = c.header ? sel(c.header) : "";
  const P = `body[data-qrail="panel"]`;
  const out = [
    // Deja a la derecha la lupa y el estado; a la izquierda, el texto de la búsqueda.
    `body ${f},${P} ${f}{top:0!important;bottom:auto!important;left:230px!important;right:290px!important;width:auto!important;height:40px!important;display:flex!important;justify-content:flex-end!important;align-items:flex-start!important;pointer-events:none}`,
    `${P} ${f}{left:8px!important}`,
    `body ${f} > ${l},${P} ${f} > ${l}{flex-direction:row!important;align-items:center!important;justify-content:flex-end!important;width:max-content!important;height:34px!important;margin:3px 0 0!important;padding:0 8px!important;gap:0!important;flex:0 0 auto!important;max-width:none!important;transform:scale(.82);transform-origin:right center;pointer-events:auto}`,
    // Sin el panel no caben los seis: se quita «Menú», que es el botón de siempre.
    `body:not([data-qrail="panel"]) ${f} > ${l} > :first-child{display:none!important}`,
  ];
  // Con juego el panel ocupa también arriba: los botones van a su izquierda, en dos filas.
  const G = `${P}[data-qrail-game]`;
  out.push(`${G} ${f}{right:auto!important;width:378px!important;height:auto!important;justify-content:flex-start!important}`,
    `${G} ${f} > ${l}{flex-wrap:wrap!important;justify-content:flex-start!important;width:460px!important;height:auto!important;transform-origin:left top}`);
  // Al buscar, la búsqueda manda: la franja se aparta.
  if (head) out.push(`body:has(${head} input:focus) ${f},body:has(${head} input:not(:placeholder-shown)) ${f}{visibility:hidden!important}`);
  return out;
}

/** «Libreta»: las franjas son tiras de papel; la letra y los iconos blancos de Steam pasan a tinta. */
function noteBars(c: BarClasses): string[] {
  const out = [`@font-face{font-family:qrHand;src:url("${handFont}")}`];
  if (c.footer && c.legend) {
    const l = `${sel(c.footer)} > ${sel(c.legend)}`;
    out.push(`${l}{border-radius:4px!important;color:${INK}!important;background-image:radial-gradient(#cdc3ac 1px,transparent 1.3px)!important;background-size:14px 14px!important;box-shadow:0 2px 6px rgba(0,0,0,.4)!important}`,
      `${l} *{color:${INK}!important;font-family:qrHand,sans-serif!important;letter-spacing:0!important}`,
      // Los glifos son <img>; los blancos (Xbox, LB, RB) se invierten a tinta. Los de color (A, B, Y) se quedan.
      `${l} img:not([src*="color_button"]){filter:invert(1) grayscale(1)}`);
  }
  if (c.header) {
    const g = `${sel(c.header)} > :not(:first-child):not(:last-child)`;
    out.push(`${g}{color:${INK}!important;font-family:qrHand,sans-serif!important}`, `${g} svg{color:${INK}!important;fill:${INK}}`,
      `${sel(c.header)} > :not(:first-child)::before{top:6px!important;bottom:6px!important;border-radius:0!important;left:-1px!important;right:-1px!important;background-image:radial-gradient(#cdc3ac 1px,transparent 1.3px)!important;background-size:14px 14px!important}`,
      `${sel(c.header)} > :nth-child(2)::before{border-radius:4px 0 0 4px!important;left:-6px!important}`,
      `${sel(c.header)} > :last-child::before{border-radius:0 4px 4px 0!important;right:2px!important}`);
  }
  return out;
}

export const dressBars = (): boolean => barSkin() && uiPrefs().bars !== false;
/** Sin las franjas de Steam: la pantalla entera para el contenido y los menús. */
export const hideBars = (): boolean => dressBars() && uiPrefs().noBars !== false;

/** Puro (probado): fuera las instrucciones; la cabecera se recoge y solo vuelve al buscar, que es donde vive la caja. */
export function noBarsCss(c: BarClasses, library?: string, tabbed?: string, tabRow?: string): string {
  const out: string[] = [];
  const away = ":root:root body:not([data-qrail-search])";
  if (c.footer) out.push(`:root:root body ${sel(c.footer)}{display:none!important}`);
  // Con el panel abierto tampoco: se dibujaba encima de él al estar en la búsqueda.
  if (c.header) out.push(`${away} ${sel(c.header)},:root:root body[data-qrail] ${sel(c.header)}{transform:translateY(-100%)!important;opacity:0!important;pointer-events:none!important}`);
  if (c.header && library) out.push(`${away} ${sel(library)}{padding-top:0!important}`);
  // La biblioteca se corre 40 px hacia arriba (bajo la cabecera) y reservaba 40 abajo.
  if (c.footer && tabbed) out.push(`:root:root body ${sel(tabbed)}{top:0!important;bottom:0!important}`);
  // Y la fila de pestañas guardaba 40 px de relleno para la cabecera.
  if (c.header && tabRow) out.push(`${away} ${sel(tabRow)}{padding-top:0!important}`);
  return out.join("\n");
}

/** Marca el cuerpo mientras se está en la búsqueda. Devuelve cómo dejar de mirar. */
function watchSearch(): () => void {
  type H = { location?: { pathname?: string }; listen?: (f: (l: { pathname?: string }) => void) => () => void };
  try {
    const h = (window as unknown as { SteamUIStore?: { WindowStore?: { GamepadUIMainWindowInstance?: { m_history?: H } } } }).SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance?.m_history;
    const mark = (path?: string) => spDoc()?.body?.toggleAttribute("data-qrail-search", !!path?.startsWith("/search"));
    mark(h?.location?.pathname);
    const off = h?.listen?.((l) => mark(l.pathname));
    return () => { off?.(); spDoc()?.body?.removeAttribute("data-qrail-search"); };
  } catch { return () => {}; }
}

type Mod = Record<string, string>;
let classes: BarClasses | null = null;

/** Puro (probado): las franjas leídas del propio documento. Desde la actualización de Steam de diciembre las clases ya no salen de
 *  ningún módulo con nombres legibles, pero la cabecera sigue llevando `FlexGrowUniversalSearch` y el pie tiene id `Footer`
 *  (su primer hijo es el de las instrucciones). */
export function classesFromDocument(doc: Pick<Document, "getElementById" | "querySelector"> | null | undefined): BarClasses {
  if (!doc) return {};
  const out: BarClasses = {};
  const foot = doc.getElementById("Footer");
  const legend = foot?.firstElementChild?.className?.toString().trim().split(/\s+/)[0];
  if (foot && legend) { out.footer = "#Footer"; out.legend = legend; }
  if (doc.querySelector(".FlexGrowUniversalSearch")) out.header = "FlexGrowUniversalSearch";
  return out;
}
function findClasses(): BarClasses {
  if (classes?.header && classes.footer) return classes;
  try {
    const top = (findClassModule((m: Mod) => !!(m.Header && m.DashboardBar)) as Mod | undefined) ?? tableModule(["Header", "DashboardBar"]);
    const bottom = (findClassModule((m: Mod) => !!(m.BasicFooter && m.FooterLegend)) as Mod | undefined) ?? tableModule(["BasicFooter", "FooterLegend"]);
    classes = { header: top?.Header, footer: bottom?.BasicFooter, legend: bottom?.FooterLegend };
  } catch { classes = {}; }
  if (!classes.header || !classes.footer || !classes.legend) {            // Steam ya no los publica por nombre: se leen del documento
    const dom = classesFromDocument(spDoc());
    classes = { header: classes.header ?? dom.header, footer: classes.footer ?? dom.footer, legend: classes.legend ?? dom.legend };
  }
  return classes;
}

/** Pone, actualiza o quita nuestra hoja en un documento de Steam. */
let sentLook = "";
/** Lo pone quien arranca (así este módulo no depende del puente con el backend). */
let sendLook: ((look: number[][]) => unknown) | null = null;
function sheet(doc: Document | null | undefined, id: string, raw: string): void {
  if (!doc) return;
  const css = noteSkin() ? tuneNote(raw, uiPrefs()) : raw;
  const old = doc.getElementById(id);
  if (!css) { old?.remove(); return; }
  if (old) { if (old.textContent !== css) old.textContent = css; return; }
  const st = doc.createElement("style");
  st.id = id;
  st.textContent = css;
  doc.head.appendChild(st);
}

const spDoc = () => (findSP() as Window | undefined)?.document;
export const dressHome = (): boolean => noteSkin() && uiPrefs().home !== false;
export const dressGame = (): boolean => noteSkin() && uiPrefs().game !== false;
export const dressDialogs = (): boolean => noteSkin() && uiPrefs().dialogs !== false;
export const dressPages = (): boolean => noteSkin() && uiPrefs().pages !== false;
export const dressMenu = (): boolean => noteSkin() && uiPrefs().menu !== false;

function apply(): void {
  try { sheet(spDoc(), BARS_ID, dressBars() ? [barsCss(findClasses(), currentPalette().panel, noteSkin(), uiPrefs().footerTop !== false), hideBars() ? noBarsCss(findClasses(), homeClasses().library?.GamepadLibrary, homeClasses().tabs?.GamepadTabbedPage, homeClasses().tabs?.TabHeaderRowWrapper) : ""].join("\n") : ""); } catch { /* sin ventana todavía */ }
  try { sheet(spDoc(), HOME_ID, dressHome() ? homeCss(homeClasses()) : ""); } catch { /* sin ventana todavía */ }
  try { sheet(spDoc(), GAME_ID, dressGame() ? gameCss(homeClasses()) : ""); } catch { /* sin ventana todavía */ }
  try { sheet(spDoc(), PAGES_ID, dressPages() ? pagesCss(homeClasses()) : ""); } catch { /* sin ventana todavía */ }
  try { sheet(spDoc(), DIALOGS_ID, dressDialogs() ? dialogCss(homeClasses()) : ""); } catch { /* sin ventana todavía */ }
  try { const t = toastDocument(); if (t) sheet(t, TOAST_ID, dressDialogs() ? toastCss(homeClasses()) : ""); } catch { /* sin avisos todavía */ }
  // La «gota» del gesto de borde se pinta en la capa X: se le dicen los colores solo cuando cambian.
  const look = edgeLook(noteSkin() && uiPrefs().apps !== false, uiPrefs().marker);
  if (JSON.stringify(look) !== sentLook) { sentLook = JSON.stringify(look); void Promise.resolve(sendLook?.(look)).catch(() => { sentLook = ""; }); }
  try { sheet(spDoc(), VEIL_ID, noteSkin() && uiPrefs().veil !== false ? veilCss(homeClasses()) : ""); } catch { /* sin ventana todavía */ }
  try { const d = menuDocument(); sheet(d, MENU_ID, dressMenu() ? menuCss(menuClasses(d), dressBars() && uiPrefs().footerTop !== false, hideBars()) : ""); } catch { /* sin menú todavía */ }
}

/** Mantiene las franjas al día (cambio de tema o de estilo; Steam puede rehacer la ventana). */
export function startSteamBars(edge?: (look: number[][]) => unknown): () => void {
  sendLook = edge ?? null;
  sentLook = "";
  apply();
  const off = subscribeAppearance(apply);
  const stop = tickEvery(apply, 5000, { name: "barras" });
  const offSearch = watchSearch();
  return () => {
    off();
    stop();
    offSearch();
    try { sheet(spDoc(), BARS_ID, ""); sheet(spDoc(), HOME_ID, ""); sheet(spDoc(), GAME_ID, ""); sheet(spDoc(), PAGES_ID, ""); sheet(spDoc(), DIALOGS_ID, ""); sheet(spDoc(), VEIL_ID, ""); sheet(toastDocument(), TOAST_ID, ""); sheet(menuDocument(), MENU_ID, ""); } catch { /* nada */ }
  };
}
