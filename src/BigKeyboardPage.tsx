// Página del teclado grande: fondo transparente (se quitan los fondos de los contenedores mientras está abierta) y el teclado abajo.
import { Navigation } from "@decky/ui";
import { useCallback, useEffect, useRef, useState, type FC } from "react";

import { closeBigKeyboardNow, isBigKeyboardOpen, kbPageReady, kbRouteGone, setKbExit } from "./bigKeyboard";
import { KB_OUT_MS } from "./kbStyle";
import { createCloser } from "./kbModel";
import { fxStyle } from "./fx";
import { createFooterHider } from "./kbFooter";
import { kbNote } from "./keyboard";
import { qamEvent } from "./qamDesktop";
import { PanelKeyboard } from "./QamKeyboard";

/** Margen de respaldo si la barra de ayudas de Steam (MENÚ / ATRÁS, por encima de cualquier ruta) no se pudo ocultar: sin él taparía la fila de la barra espaciadora.
 *  Normalmente es 0: la barra se oculta mientras el teclado está abierto y su leyenda va dentro del teclado (kbFooter.ts). */
export const FOOTER_FALLBACK_MAX = 72;

export const BigKeyboardPage: FC = () => {
  // Si la ruta aparece sin que nosotros la abriéramos (entrada vieja del historial de Steam al cerrar con B: se vio el teclado «sin overlay»), se sale de ella.
  const stale = useRef(!isBigKeyboardOpen()).current;
  const saved = useRef<Array<[HTMLElement, string]>>([]);
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (el) {
      // la app debe verse a través de la interfaz: se aclaran los fondos de los contenedores hasta la raíz
      for (let p: HTMLElement | null = el; p; p = p.parentElement) { saved.current.push([p, p.style.background]); p.style.background = "transparent"; }
    } else {
      for (const [p, bg] of saved.current) p.style.background = bg;
      saved.current = [];
    }
  }, []);
  // La leyenda de Steam se oculta mientras el teclado está abierto (se vuelve a mirar cada 400 ms por si Steam la repinta); si no se puede, se reserva su alto.
  const [reserve, setReserve] = useState(0);
  const doc = useRef<Document | null>(null);
  const hooked = useCallback((el: HTMLDivElement | null) => { ref(el); doc.current = el?.ownerDocument ?? doc.current; if (el && !stale) kbPageReady(); }, [ref, stale]);
  useEffect(() => {
    if (stale) return undefined;
    const d = doc.current;
    if (!d) return undefined;
    const hider = createFooterHider(d);
    const run = () => setReserve(Math.min(FOOTER_FALLBACK_MAX, hider.tick()));
    run();
    const iv = window.setInterval(run, 400);
    return () => { window.clearInterval(iv); hider.restore(); };
  }, [stale]);
  // Cierre con animación de salida: B, ✕ o Steam+Y piden cerrar; la tecla se desliza hacia abajo y a los KB_OUT_MS se cierra la ruta (una sola vez).
  const [closing, setClosing] = useState(false);
  const lite = fxStyle() === "no";
  const closer = useRef(createCloser(closeBigKeyboardNow, lite ? 0 : KB_OUT_MS, () => setClosing(true))).current;
  useEffect(() => {
    if (stale) return undefined;
    setKbExit(() => closer.request());
    return () => { setKbExit(null); kbRouteGone(); };
  }, [stale, closer]);
  useEffect(() => {
    if (!stale) return undefined;
    kbNote("teclado grande: entrada vieja del historial, se sale");
    try { Navigation.NavigateBack(); } catch { /* nada */ }
    return undefined;
  }, [stale]);
  useEffect(() => { if (stale) return undefined; kbNote("teclado grande: abierto"); qamEvent("kb.abre").catch(() => undefined); return () => { kbNote("teclado grande: cerrado"); qamEvent("kb.cierra").catch(() => undefined); }; }, []);
  if (stale) return <div />;
  return (
    <div ref={hooked} style={{ position: "fixed", inset: `0 0 ${reserve}px 0`, background: "transparent", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <PanelKeyboard onClose={() => { closer.request(); }} closing={closing} lite={lite} />
    </div>
  );
};
