// «Libreta»: diálogos, menús desplegables y avisos de Steam.
import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { INK, PAPER } from "./note";
import type { HomeClasses } from "./steamHome";

export const DIALOGS_ID = "qam-rail-dialogos";
export const TOAST_ID = "qam-rail-avisos";
export const VEIL_ID = "qam-rail-velo";
const sel = (c?: string) => (c ? c.trim().split(/\s+/).map((x) => `.${x}`).join("") : "");
const fonts = [`@font-face{font-family:qrHand;src:url("${handFont}")}`, `@font-face{font-family:qrTitle;src:url("${titleFont}")}`];
const ink = `color:${INK}!important;-webkit-text-fill-color:${INK}!important;text-shadow:none!important;font-family:qrHand,sans-serif!important`;
const card = `background:${PAPER}!important;border:2px solid ${INK}!important;border-radius:8px 12px 7px 11px!important`;

/** Diálogos y menús (ventana principal). El panel de QAM Rail también es un modal: queda fuera. Puro (probado). */
export function dialogCss(c: HomeClasses): string {
  const d = ".ModalOverlayContent .DialogContent:not(:has([data-qrail-root])):not([data-qrail-root] *)";
  const out = [...fonts,
    `${d}{${card}}`,
    `${d} *:not(img){${ink}}`,
    `${d} .DialogHeader{font-family:qrTitle,sans-serif!important}`,
    `${d} button.DialogButton{background:#efe8d6!important;border:2px solid ${INK}!important}`,
    `${d} button.DialogButton.gpfocus{background:#ffd630!important}`,
  ];
  const box = sel(c.context?.BasicContextMenuContainer);
  if (box) {
    const m = `.BasicUIContextMenu ${box}`;
    // Sin tarjeta en el contenedor (es más alto que la lista): el papel va en cada opción.
    out.push(`${m}{background:transparent!important;box-shadow:none!important}`, `${m} *:not(img){${ink}}`,
      `${m} .contextMenuItem{background:${PAPER}!important;box-shadow:none!important;border-left:2px solid ${INK};border-right:2px solid ${INK}}`,
      `${m} .contextMenuItem.gpfocus{background:#ffd630!important}`);
  }
  return out.join("\n");
}

/** Velo de tinta detrás de menús y ventanas: color plano y sin el desenfoque de Steam. Puro (probado). */
export function veilCss(c: HomeClasses): string {
  const targets = [".ModalOverlayContent.ModalOverlayBackground", sel(c.glass?.BackgroundGlass)].filter(Boolean);
  return `${targets.join(",")}{background:rgba(42,38,33,.9)!important;backdrop-filter:none!important}`;
}

/** Avisos (su propia ventana). Puro (probado). */
export function toastCss(c: HomeClasses): string {
  const p = sel(c.toast?.GamepadToastPopup);
  if (!p) return "";
  return [...fonts, `${p}>*{${card}}`, `${p} *:not(img){${ink}}`].join("\n");
}

/** La ventana de avisos no sale en las listas de Steam: se busca por el árbol de React y se recuerda. */
let toastDoc: Document | null = null;
export function toastDocument(): Document | null {
  if (toastDoc?.defaultView && !toastDoc.defaultView.closed) return toastDoc;
  toastDoc = null;
  const stack: any[] = [];
  for (const e of Array.from(document.querySelectorAll("*"))) {
    const k = Object.keys(e).find((x) => x.startsWith("__reactContainer"));
    if (k) stack.push((e as any)[k]);
  }
  const seen = new Set<any>();
  while (stack.length && seen.size < 50000) {
    const f = stack.pop();
    if (!f || seen.has(f)) continue;
    seen.add(f);
    const n = f.stateNode;
    const d: Document | undefined = n?.ownerDocument ?? n?.containerInfo?.ownerDocument;
    if (d && d !== document && d.title?.startsWith("notificationtoasts")) return (toastDoc = d);
    stack.push(f.child, f.sibling);
    if (n?.current && n.current !== f) stack.push(n.current);
  }
  return null;
}
