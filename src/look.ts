// Aspecto con el que se abren las apps de escritorio: el backend necesita saber si el panel está oscuro y si el modo tableta está puesto.
import { currentPalette, subscribeAppearance } from "./appearance";
import { desktopLook } from "./qamDesktop";
import { tabletOn } from "./tablet";

/** Puro: ¿es oscuro este fondo? Admite #rgb, #rrggbb y rgb(a). Sin poder leerlo, no. */
export function isDarkColor(c: string): boolean {
  const s = c.trim();
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s)?.[1];
  const v = h ? (h.length === 3 ? [...h].map((x) => x + x) : h.match(/../g)!).map((x) => parseInt(x, 16)) : /^rgba?\(/i.test(s) ? (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) : [];
  return v.length === 3 && 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2] < 110;
}

/** Cuenta el aspecto al backend ahora y cada vez que cambia el claro/oscuro del panel. Devuelve cómo dejar de hacerlo. */
export function startLook(): () => void {
  let sent: boolean | null = null;
  const send = () => {
    const dark = isDarkColor(currentPalette().panel);
    if (dark === sent) return;
    const first = sent === null;
    sent = dark;
    void desktopLook(null, dark, null, first ? tabletOn() : null).catch(() => { sent = null; });
  };
  send();
  return subscribeAppearance(send);
}
