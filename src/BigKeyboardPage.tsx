// Página del teclado grande: fondo transparente (se quitan los fondos de los contenedores mientras está abierta) y el teclado abajo.
import { Navigation } from "@decky/ui";
import { useCallback, useEffect, useRef, useState, type FC } from "react";

import { closeBigKeyboardNow, isBigKeyboardOpen, kbRouteGone, setKbExit } from "./bigKeyboard";
import { KB_OUT_MS } from "./kbStyle";
import { createCloser } from "./kbModel";
import { fxStyle } from "./fx";
import { kbNote } from "./keyboard";
import { qamEvent } from "./qamDesktop";
import { PanelKeyboard } from "./QamKeyboard";

/** Alto de la barra de ayudas de Steam (MENÚ / ATRÁS) que va por encima de cualquier ruta: sin este margen tapa la fila de la barra espaciadora. */
export const STEAM_FOOTER = 68;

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
    <div ref={ref} style={{ position: "fixed", inset: `0 0 ${STEAM_FOOTER}px 0`, background: "transparent", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <PanelKeyboard onClose={() => { closer.request(); }} closing={closing} lite={lite} />
    </div>
  );
};
