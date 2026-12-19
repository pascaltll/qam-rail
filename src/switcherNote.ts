// «Libreta» en la capa de apps: el selector táctil y la gota del gesto de borde. Ver docs/estilo-libreta.md.
import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { INK, MARKERS, type Marker } from "./note";

/** Puro (probado): cada app es una foto pegada con cinta; la que está delante, cinta de rotulador. */
export function switcherNoteCss(): string {
  const c = "[data-qsw-note] [data-qsw-card]";
  return `
@font-face{font-family:qrHand;src:url("${handFont}")}@font-face{font-family:qrTitle;src:url("${titleFont}")}
${c}{position:relative;background:#fffdf7!important;border-radius:3px!important;box-shadow:0 8px 20px rgba(0,0,0,.45)!important;transform:rotate(-1.6deg);transition:transform 160ms ease}
[data-qsw-note] div:nth-child(even)>[data-qsw-card]{transform:rotate(1.6deg)}
${c} *{color:${INK}!important;font-family:qrHand,sans-serif!important}
${c}::before{content:"";position:absolute;left:50%;top:-11px;width:84px;height:21px;margin-left:-42px;background:rgba(214,203,170,.82);transform:rotate(-3deg)}
${c}[data-on]::before{background:#ffd630}
[data-qsw-note] [data-qsw-card][data-on],[data-qsw-note] [data-qsw-card][data-focus]{box-shadow:0 16px 30px rgba(0,0,0,.5),0 0 0 2px ${INK}!important;transform:rotate(0deg) translateY(-6px)}
@media (prefers-reduced-motion:reduce){${c}{transition:none}}`;
}

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Colores de la gota del borde: rotulador al arrastrar y tinta al confirmar. Lista vacía = los de siempre. Puro. */
export const edgeLook = (on: boolean, marker: Marker = "amarillo"): number[][] => (on ? [rgb(MARKERS[marker][0]), rgb(INK)] : []);
