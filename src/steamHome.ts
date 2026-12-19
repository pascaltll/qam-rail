// «Libreta»: Inicio y biblioteca de Steam en papel. Cada regla cuelga de una de esas dos pantallas (con :has), para que
// ninguna otra acabe con su texto blanco sobre crema. Es solo una hoja de estilo; si Steam renombra algo, esa parte queda igual.
import { findClassModule } from "@decky/ui";
import { tableModule } from "./steamClassTable";

import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { INK, PAPER } from "./note";

export const HOME_ID = "qam-rail-inicio";

/** Pieza → las claves que identifican su módulo de clases dentro de Steam. */
export const PIECES = {
  home: ["RecentSection", "BackstackRootTest"],
  recent: ["RecentGamesBackgroundContainer", "RecentGamesHeaderLabel"],
  tabs: ["GamepadTabbedPage", "TabHeaderRowWrapper"],
  search: ["GamepadSearch"],
  result: ["ResultTemplate", "ResultTemplateDescriptionRow"],
  searchbox: ["SearchBox", "SearchAndTitleContainer"],
  library: ["GamepadLibrary", "CollectionContents"],
  grid: ["AppGridSectionLabel", "GridWithControls"],
  events: ["EventCarousel", "EventTime"],
  marquee: ["Marquee", "ResetOnPause"],
  cover: ["LibraryItemBox", "Portrait"],
  slide: ["TransitionGroup", "ContentWrapper"],
  header: ["Header", "DashboardBar"],
  details: ["AppDetailsRoot", "AppDetailsContent"],
  playbar: ["PlayBar", "StickyHeader"],
  play: ["PlayButtonContainer", "PlayButton"],
  body: ["Body", "ScrollToTopButton"],
  section: ["AppDetailsSectionContainer", "BodyGutter"],
  // Hay dos módulos de ajustes; el que se ve en la consola es el que trae «ScaledChildren».
  settings: ["PagedSettingsDialog", "PagedSettingsDialog_PageListColumn", "ScaledChildren"],
  field: ["Field", "FieldLabel"],
  slider: ["SliderTrack", "SliderControlAndNotches"],
  dropdown: ["DropDownControlButton"],
  downloads: ["DownloadsPage", "RemoteClientDownloadsSelector"],
  context: ["BasicContextMenuContainer"],
  toast: ["GamepadToastPopup"],
  glass: ["BackgroundGlass", "DrawBackground"],
  news: ["PartnerEventMediumImage_Container", "PartnerEventMediumImage_Title"],
} as const;
export type HomeClasses = Partial<Record<keyof typeof PIECES, Record<string, string>>>;

const sel = (c?: string) => (c ? c.trim().split(/\s+/).map((x) => `.${x}`).join("") : "");

/** Puro (probado). */
export function homeCss(c: HomeClasses): string {
  const home = sel(c.home?.RecentSection), lib = sel(c.library?.GamepadLibrary);
  if (!home || !lib) return "";
  const paper = `background-color:${PAPER}!important;background-image:radial-gradient(#cdc3ac 1px,transparent 1.3px)!important;background-size:16px 16px!important`;
  const inHome = `body:has(${home})`, inLib = `body:has(${lib})`, both = `body:has(${home},${lib})`;
  const ink = (s: string) => `${s},${s} *{color:${INK}!important;-webkit-text-fill-color:${INK}!important;text-shadow:none!important;font-family:qrHand,sans-serif!important}`;
  const out = [`@font-face{font-family:qrHand;src:url("${handFont}")}`, `@font-face{font-family:qrTitle;src:url("${titleFont}")}`];
  const rule = (parts: Array<string | undefined>, make: (...s: string[]) => string) => { if (parts.every(Boolean)) out.push(make(...(parts as string[]).map(sel))); };

  out.push(`${both} #Main,${both} #GamepadUI_Full_Root,${home},${lib}{${paper}}`);
  rule([c.home?.BackstackRootTest], (a) => `${inHome} ${a}{${paper}}`);
  rule([c.tabs?.GamepadTabbedPage], (a) => `${both} ${a}{${paper}}${both} ${a}::before{background:transparent!important}`);
  rule([c.tabs?.TabContents], (a) => `${both} ${a}{${paper}}`);
  rule([c.tabs?.ContentTransition], (a) => `${inLib} ${a}{${paper}}`);
  rule([c.slide?.TransitionGroup], (a) => `${inLib} ${a}{${paper}}`);
  // La imagen del juego se desvanece sobre el papel.
  rule([c.recent?.RecentGamesBackgroundContainer], (a) => `${a}{opacity:.9;-webkit-mask-image:linear-gradient(#000 30%,transparent 92%)!important;mask-image:linear-gradient(#000 30%,transparent 92%)!important}`);
  rule([c.recent?.RecentGamesHeaderLabel], (a) => `${ink(`${home} ${a}`)}\n${home} ${a}{opacity:1!important;width:fit-content;padding:0 8px;font-family:qrTitle,sans-serif!important;background:linear-gradient(transparent 40%,#ffd630 40%,#ffd630 90%,transparent 90%)}`);
  rule([c.marquee?.Content], (a) => ink(`${home} ${a}`));
  rule([c.events?.EventTime], (a) => ink(`${home} ${a}`));
  rule([c.cover?.PortraitMessage], (a) => ink(`${home} ${a}`)); // «Last two weeks», bajo la carátula
  rule([c.tabs?.TabTitle], (a) => ink(`${both} ${a}`));
  rule([c.tabs?.TabCount], (a) => ink(`${both} ${a}`));
  rule([c.grid?.AppGridSectionLabel], (a) => ink(`${lib} ${a}`));
  rule([c.grid?.CompatFooterDescription], (a) => ink(`${lib} ${a}`));
  // Cabecera: crema más oscuro, pestaña elegida con rotulador y LB/RB en tinta.
  rule([c.header?.Header], (a) => `${inLib} ${a}::before{background:#efe8d6!important;backdrop-filter:none!important}${inLib} ${a} input,${inLib} ${a} input::placeholder{color:#6c6458!important;font-family:qrHand,sans-serif!important}${both} ${a} svg{color:${INK}}`);
  rule([c.tabs?.TabHeaderRowWrapper], (a) => `${inLib} ${a}::before{background:#efe8d6!important;backdrop-filter:none!important;box-shadow:0 2px 0 rgba(42,38,33,.55)}\n${inLib} ${a} img:not([src*="color_button"]){filter:invert(1) grayscale(1)}\n${inLib} ${a} [role="tab"][aria-selected="true"]{background:linear-gradient(transparent 20%,#ffd630 20%,#ffd630 82%,transparent 82%)!important}`);
  // El dato bajo la carátula al ordenar (tamaño, horas…): etiqueta de papel con tinta.
  rule([c.cover?.LibraryItemBoxSubscript], (a) => `${ink(`${lib} ${a}`)}\n${lib} ${a}{background:#efe8d6!important}`);
  // La carátula elegida, con trazo de tinta.
  rule([c.cover?.LibraryItemBox], (a) => `${both} ${a}.gpfocus,${both} ${a}.gpfocuswithin{outline:3px solid ${INK}!important;outline-offset:3px}`);
  // Búsqueda: la misma libreta, con la caja como una tarjeta.
  if (c.search?.GamepadSearch) {
    const page = sel(c.search.GamepadSearch), inSearch = `body:has(${page})`;
    out.push(`${inSearch} #Main,${inSearch} #GamepadUI_Full_Root,${page}{${paper}}`);
    rule([c.tabs?.GamepadTabbedPage], (a) => `${page} ${a},${page} ${a}::before{${paper}}`);
    rule([c.tabs?.TabHeaderRowWrapper], (a) => `${page} ${a}::before{background:transparent!important;backdrop-filter:none!important}${page} ${a} [role="tab"][aria-selected="true"]{background:linear-gradient(transparent 20%,#ffd630 20%,#ffd630 82%,transparent 82%)!important}`);
    rule([c.tabs?.TabTitle], (a) => ink(`${page} ${a}`));
    rule([c.tabs?.TabCount], (a) => ink(`${page} ${a}`));
    rule([c.result?.ResultTemplate], (a) => `${ink(`${page} ${a}`)}\n${page} ${a}.gpfocus{outline:3px solid ${INK}!important;outline-offset:3px}`);
    rule([c.header?.Header], (a) => `${inSearch} ${a}::before{background:#efe8d6!important;backdrop-filter:none!important}`);
    rule([c.searchbox?.SearchAndTitleContainer], (a) => `${inSearch} ${a},${inSearch} ${a} *{background:transparent!important}${inSearch} ${a}{background:#fbf8ef!important;box-shadow:inset 0 0 0 2px ${INK}!important;border-radius:6px 9px 5px 8px!important}`
      + `${inSearch} ${a} input{color:${INK}!important;-webkit-text-fill-color:${INK}!important;font-family:qrHand,sans-serif!important}${inSearch} ${a} input::placeholder{color:#6c6458!important;-webkit-text-fill-color:#6c6458!important}${inSearch} ${a} svg{color:${INK}!important}`);
  }
  return out.join("\n");
}

let classes: HomeClasses | null = null;
export function homeClasses(): HomeClasses {
  if (classes?.home && classes.library && classes.details && classes.settings && classes.downloads) return classes;
  const found: HomeClasses = {};
  for (const [name, keys] of Object.entries(PIECES)) {
    try {
      const m = (findClassModule((x: Record<string, string>) => keys.every((k) => !!x[k])) as Record<string, string> | undefined) ?? tableModule([...keys]);
      if (m) found[name as keyof typeof PIECES] = m;
    } catch { /* esa pieza se queda como la de Steam */ }
  }
  return (classes = found);
}
