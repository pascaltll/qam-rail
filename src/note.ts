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

// «Pizarra», la versión oscura, con dos tableros: grafito (casi negro, tizas vivas) y verde (el pizarrón de la escuela,
// con marco de madera). Cada color claro tiene su pareja en cada uno; la tinta pasa a tiza.
export type Board = "grafito" | "verde";
interface BoardColors {
  paper: string; card: string; photo: string; dark: string; sep: string; line: string; line2: string; ink: string; soft: string; detail: string;
  accent: string; onAccent: string; frame: string; margin: string; underline: string; fill: string;
  markers: Record<"amarillo" | "verde" | "rosa" | "azul", [string, string]>;
}
export const BOARDS: Record<Board, BoardColors> = {
  grafito: {
    paper: "#1d1f24", card: "#272a31", photo: "#343842", dark: "#2c2f37", sep: "#31353e", line: "#3d414b", line2: "#343842", ink: "#f4f4f0", soft: "#a4a8b2", detail: "#454b55",
    accent: "#5ee6c5", onAccent: "#14161a", frame: "#3a3d46", margin: "rgba(94,200,255,.6)", underline: "#ff7fb0", fill: "rgba(94,230,197,.42)",
    markers: { amarillo: ["#8a7200", "#4d4315"], verde: ["#3f7a2a", "#24401f"], rosa: ["#b0406e", "#4a2336"], azul: ["#2577a8", "#173a50"] },
  },
  verde: {
    paper: "#1f3d33", card: "#27493d", photo: "#2f5547", dark: "#2a4a3e", sep: "#315548", line: "#3c6253", line2: "#315548", ink: "#f3f1e4", soft: "#a9c2b4", detail: "#46685a",
    accent: "#ffe27a", onAccent: "#1f3d33", frame: "#8a6440", margin: "rgba(255,157,138,.7)", underline: "#ffe27a", fill: "rgba(255,226,122,.42)",
    markers: { amarillo: ["#8a7200", "#55491a"], verde: ["#5f8f1f", "#3a5a22"], rosa: ["#a8485f", "#553040"], azul: ["#2a6f94", "#1f4a5c"] },
  },
};
export const slatePalette = (board: Board = "grafito"): typeof NOTE_PALETTE => {
  const c = BOARDS[board] ?? BOARDS.grafito;
  return { ...NOTE_PALETTE, panel: c.paper, card: c.card, track: c.sep, text: c.ink, muted: c.soft, accent: c.accent, onAccent: c.onAccent, focus: c.ink };
};
export const SLATE_PALETTE = slatePalette();

/** Contorno a pluma como imagen fija (un filtro de temblor costaría GPU al desplazar): dos trazos que no coinciden. */
const stroke = "<path d='M9 5Q50 2 93 5Q97 6 96 13Q98 50 95 89Q95 96 87 95Q50 98 12 95Q4 96 5 88Q2 50 5 12Q4 5 9 5Z' fill='none' stroke='%232a2621' stroke-width='2'/>"
  + "<path d='M13 7Q55 5 91 3M97 16Q95 55 97 86M84 97Q45 94 9 97M3 84Q5 45 3 15' fill='none' stroke='%232a2621' stroke-width='1' opacity='.45'/>";
export const INK_FRAME = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'>${stroke}</svg>")`;

const dots = "radial-gradient(#cdc3ac 1px, transparent 1.3px)";

export type Paper = "puntos" | "rayas" | "liso";
export type Marker = "amarillo" | "verde" | "rosa" | "azul";
export interface NoteTune { paper?: Paper; marker?: Marker; hand?: boolean; slate?: boolean; board?: Board }

/** La pareja oscura de cada color claro en un tablero. */
export function slateMap(board: Board = "grafito"): Record<string, string> {
  const c = BOARDS[board] ?? BOARDS.grafito, m = c.markers;
  return {
    "#f6f1e4": c.paper, "#fbf8ef": c.card, "#fffdf7": c.photo, "#efe8d6": c.dark, "#e6ddc6": c.sep,
    "#cdc3ac": c.line, "#d8cfb8": c.line2, "#d9cfb6": c.line2, "#2a2621": c.ink, "#6c6458": c.soft, "#b9cbe0": c.detail,
    "#ffd630": m.amarillo[0], "#fff3b8": m.amarillo[1], "#a6e36b": m.verde[0], "#ddf5c4": m.verde[1],
    "#ffa3c4": m.rosa[0], "#ffdbe8": m.rosa[1], "#93d4ff": m.azul[0], "#d3edff": m.azul[1],
    "#6a3fd6": c.accent,
  };
}
export const SLATE = slateMap();
/** Puro (probado): pasa una hoja clara a «Pizarra». El velo (tinta casi opaca) se queda oscuro. */
export function slate(css: string, board: Board = "grafito"): string {
  const map = slateMap(board), ink = parseInt((BOARDS[board] ?? BOARDS.grafito).ink.slice(1), 16);
  return css
    .replace(/(#|%23)([0-9a-fA-F]{6})\b/g, (m, p: string, h: string) => { const to = map[`#${h.toLowerCase()}`]; return to ? p + to.slice(1) : m; })
    .replace(/rgba\(42, ?38, ?33, ?(0?\.[0-8]\d*)\)/g, `rgba(${ink >> 16},${(ink >> 8) & 255},${ink & 255},$1)`)
    // Los dibujos negros de Steam ya se leen sobre oscuro.
    .replace(/filter:invert\(1\) grayscale\(1\)/g, "filter:none");
}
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
  if (!t.slate) return out;
  return slate(out, t.board) + (out.includes("[data-qr-page]") ? chalkCss(t.board, t.paper) : "");
}

const svgUrl = (body: string, size: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${body}</svg>`)}")`;
/** Polvo de tiza: puntos fijos (sin azar en cada arranque y sin filtros, que costarían GPU). */
const DUST = svgUrl(Array.from({ length: 130 }, (_, i) =>
  `<circle cx='${(i * 73) % 199}' cy='${(i * 131 + 17) % 197}' r='${0.3 + (i % 5) * 0.18}' fill='#ffffff' fill-opacity='${0.05 + (i % 7) * 0.025}'/>`).join(""), 200);
const chalkFrame = (ink: string) => svgUrl(`<path d='M9 5Q50 2 93 5Q97 6 96 13Q98 50 95 89Q95 96 87 95Q50 98 12 95Q4 96 5 88Q2 50 5 12Q4 5 9 5Z' fill='none' stroke='${ink}' stroke-width='2' stroke-dasharray='31 1.5 12 1'/>`
  + `<path d='M13 7Q55 5 91 3M97 16Q95 55 97 86M84 97Q45 94 9 97M3 84Q5 45 3 15' fill='none' stroke='${ink}' stroke-width='1' opacity='.5' stroke-dasharray='9 2'/>`, 100);
/** Lo propio de la pizarra en el panel: sin rayas ni perforaciones; polvo, borrones, marco y trazo de tiza. */
export function chalkCss(board: Board = "grafito", paper: Paper = "puntos"): string {
  const r = "[data-qrail-root][data-note]";
  const c = BOARDS[board] ?? BOARDS.grafito;
  // El papel elegido va debajo del polvo y los borrones: este fondo sustituye al del panel y sin él la opción no hacía nada.
  const sheet = paper === "liso" ? "" : paper === "rayas" ? `,linear-gradient(transparent calc(100% - 1px),${c.line} calc(100% - 1px))` : `,radial-gradient(${c.line} 1px,transparent 1.3px)`;
  return `
${r} [data-qr-page]{background-color:${c.paper}!important;
 background-image:linear-gradient(90deg,transparent 29px,${c.margin} 29px,${c.margin} 31px,transparent 31px),${DUST},radial-gradient(ellipse 70% 7% at 40% 28%,rgba(255,255,255,.07),transparent 70%),radial-gradient(ellipse 60% 6% at 68% 64%,rgba(255,255,255,.055),transparent 70%),radial-gradient(ellipse 55% 14% at 32% 92%,rgba(255,255,255,.045),transparent 70%)${sheet}!important;
 background-size:100% 100%,200px 200px,100% 100%,100% 100%,100% 100%${sheet ? ",16px 16px" : ""}!important;background-position:0 0!important;
 background-repeat:no-repeat,repeat,no-repeat,no-repeat,no-repeat${sheet ? ",repeat" : ""}!important;
 box-shadow:inset 0 0 0 5px ${c.frame},inset 0 0 28px rgba(0,0,0,.45),0 6px 18px rgba(0,0,0,.5)!important}
${r} [data-qr-ink]::after{border-image:${chalkFrame(c.ink)} 10 stretch!important}
${r} [data-qr-fill]{background:repeating-linear-gradient(45deg,${c.fill} 0 2px,transparent 2px 7px)!important}
${r} [data-qr-tag]{background:linear-gradient(transparent 82%,${c.underline} 82%,${c.underline} 96%,transparent 96%)!important}`;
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
${r} [data-qr-column]{border-radius:6px 4px 4px 6px!important;background-color:${PAPER}!important;background-image:${dots}!important;background-size:16px 16px!important;box-shadow:0 6px 18px rgba(0,0,0,.45),inset 0 0 0 2px ${INK}!important}
${r} [data-qr-compose]{background:#fbf8ef!important;border-color:${INK}!important;border-radius:6px 9px 5px 8px!important}
${r} [data-qr-compose] *{background:transparent!important}
${r} [data-qr-compose] input{color:${INK}!important;-webkit-text-fill-color:${INK}!important}
${r} [data-qr-compose] input::placeholder{color:#6c6458!important;-webkit-text-fill-color:#6c6458!important}
${r} [data-qr-ink]{position:relative;border-radius:9px!important;box-shadow:none!important}
${r} [data-qr-ink]>*{border-radius:7px!important}
${r} [data-qr-ink]::after{content:"";position:absolute;inset:0;pointer-events:none;border:7px solid transparent;border-image:${INK_FRAME} 10 stretch}
${r} [data-qr-tag]{width:fit-content;align-self:flex-start;color:${INK}!important;font-family:qrTitle,qrHand,sans-serif!important;font-size:13px!important;text-transform:none!important;padding:0 6px;background:linear-gradient(transparent 45%,#ffd630 45%,#ffd630 90%,transparent 90%)}
${r} [data-qr-mark]{background:linear-gradient(transparent 45%,#ffd630 45%,#ffd630 90%,transparent 90%);padding:0 3px}
${r} [data-qr-fill]{background:repeating-linear-gradient(45deg,rgba(106,63,214,.34) 0 2px,transparent 2px 7px)!important}
${r} [data-qr-tabs]{background:transparent!important;box-shadow:none!important;padding:0!important;margin-left:-10px;width:66px!important;align-items:flex-start!important;gap:6px!important}
${r} [data-qr-tab]{width:52px!important;border-radius:0 12px 12px 0!important;background:#e6ddc6!important;border:2px solid ${INK};border-left:0;box-shadow:2px 2px 6px rgba(0,0,0,.35)}
${r} [data-qr-tab][data-on]{width:64px!important;background:${PAPER}!important}
${r} [data-qr-tab] svg{stroke:${INK}!important}`;
}
