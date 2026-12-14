// Estilo «Libreta» (la idea del tema Tinta de Forgeinator): papel con puntos, margen rojo, perforaciones, letra a mano,
// contornos a pluma y el raíl como pestañas separadoras. Solo colores y una hoja de estilo: los controles son los mismos.
import hand from "../assets/PatrickHand-Regular.ttf";
import title from "../assets/Kalam-Bold.ttf";

export const INK = "#2a2621";
export const PAPER = "#f6f1e4";
export const NOTE_PALETTE = {
  panel: PAPER, card: "#fbf8ef", track: "#e6ddc6", text: INK, muted: "#6c6458",
  accent: "#6a3fd6", onAccent: "#ffffff", focus: INK, outline: null as string | null, cardRadius: 8, radiusSm: 6,
};

/** Contorno a pluma como imagen fija (un filtro de temblor costaría GPU al desplazar): dos trazos que no coinciden. */
const stroke = "<path d='M9 5Q50 2 93 5Q97 6 96 13Q98 50 95 89Q95 96 87 95Q50 98 12 95Q4 96 5 88Q2 50 5 12Q4 5 9 5Z' fill='none' stroke='%232a2621' stroke-width='2'/>"
  + "<path d='M13 7Q55 5 91 3M97 16Q95 55 97 86M84 97Q45 94 9 97M3 84Q5 45 3 15' fill='none' stroke='%232a2621' stroke-width='1' opacity='.45'/>";
export const INK_FRAME = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'>${stroke}</svg>")`;

const dots = "radial-gradient(#cdc3ac 1px, transparent 1.3px)";

export type Paper = "puntos" | "rayas" | "liso";
export type Marker = "amarillo" | "verde" | "rosa" | "azul";
export interface NoteTune { paper?: Paper; marker?: Marker; hand?: boolean }
/** Rotulador: [fuerte, suave]. */
export const MARKERS: Record<Marker, [string, string]> = { amarillo: ["#ffd630", "#fff3b8"], verde: ["#a6e36b", "#ddf5c4"], rosa: ["#ffa3c4", "#ffdbe8"], azul: ["#93d4ff", "#d3edff"] };
const PAPERS: Record<Paper, string | null> = {
  puntos: null,
  rayas: "linear-gradient(transparent calc(100% - 1px), #d8cfb8 calc(100% - 1px))",
  liso: "linear-gradient(transparent, transparent)",
};
/** Puro (probado): aplica lo elegido en «Temas» sobre cualquier hoja de «Libreta». */
export function tuneNote(css: string, t: NoteTune): string {
  let out = css;
  const paper = PAPERS[t.paper ?? "puntos"];
  if (paper) out = out.replace(/radial-gradient\(#cdc3ac 1px, ?transparent 1\.3px\)/g, paper);
  const [strong, soft] = MARKERS[t.marker ?? "amarillo"];
  out = out.replace(/#ffd630/g, strong).replace(/#fff3b8/g, soft);
  if (t.hand === false) out = out.replace(/\bqr(Hand|Title),/g, '"Motiva Sans",');
  return out;
}

/** Puro (probado). La hoja del panel: todo cuelga de `[data-qrail-root][data-note]`. */
export function noteCss(handUrl = hand, titleUrl = title): string {
  const r = "[data-qrail-root][data-note]";
  return `
@font-face{font-family:qrHand;src:url("${handUrl}")}
@font-face{font-family:qrTitle;src:url("${titleUrl}")}
${r},${r} *{font-family:qrHand,"Noto Color Emoji",sans-serif!important;letter-spacing:0!important}
${r} [data-qr-title]{font-family:qrTitle,qrHand,sans-serif!important;font-size:27px!important}
${r} [data-qr-page]{border-radius:6px 4px 4px 6px!important;padding-left:40px!important;box-shadow:0 6px 18px rgba(0,0,0,.45)!important;
 background-color:${PAPER}!important;background-image:linear-gradient(90deg,transparent 29px,rgba(196,68,68,.55) 29px,rgba(196,68,68,.55) 31px,transparent 31px),radial-gradient(circle at 14px 30px,#2b2e32 5.5px,transparent 6.5px),${dots}!important;
 background-size:100% 100%,32px 56px,16px 16px!important;background-repeat:no-repeat,repeat-y,repeat!important}
${r} [data-qr-ink]{position:relative;border-radius:9px!important;box-shadow:none!important}
${r} [data-qr-ink]>*{border-radius:7px!important}
${r} [data-qr-ink]::after{content:"";position:absolute;inset:0;pointer-events:none;border:7px solid transparent;border-image:${INK_FRAME} 10 stretch}
${r} [data-qr-tag]{width:fit-content;align-self:flex-start;color:${INK}!important;font-family:qrTitle,qrHand,sans-serif!important;font-size:13px!important;text-transform:none!important;padding:0 6px;background:linear-gradient(transparent 45%,#ffd630 45%,#ffd630 90%,transparent 90%)}
${r} [data-qr-fill]{background:repeating-linear-gradient(45deg,rgba(106,63,214,.34) 0 2px,transparent 2px 7px)!important}
${r} [data-qr-tabs]{background:transparent!important;box-shadow:none!important;padding:0!important;margin-left:-10px;width:66px!important;align-items:flex-start!important;gap:6px!important}
${r} [data-qr-tab]{width:52px!important;border-radius:0 12px 12px 0!important;background:#e6ddc6!important;border:2px solid ${INK};border-left:0;box-shadow:2px 2px 6px rgba(0,0,0,.35)}
${r} [data-qr-tab][data-on]{width:64px!important;background:${PAPER}!important}
${r} [data-qr-tab] svg{stroke:${INK}!important}`;
}
