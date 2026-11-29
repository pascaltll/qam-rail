// Teclado en español para las apps de escritorio, a pantalla grande (ver BigKeyboardPage). Cada tecla se manda a la app de delante
// (backend `desktop_key`); como la app queda debajo, una línea muestra lo escrito. Nunca se registra lo que escribes.
// El contenido y el comportamiento salen de `kbModel.ts` (puro, probado); aquí solo se dibuja (estilo en `kbStyle.ts`).
// Mando como el teclado de Xbox: X = borrar, Y = espacio, Start (menú) = Intro, B = cerrar, LT = Mayús, RT = símbolos, L3 = Bloq, LB/RB = cursor.
import { DialogButton, Focusable } from "@decky/ui";
import { useEffect, useRef, useState, type FC, type ReactNode } from "react";

import { kbDry } from "./bigKeyboard";
import { kbNote } from "./keyboard";
import { mirror } from "./keyboardLayout";
import { INITIAL, buildPage, padCmd, padPress, press, spanOf, type KbKey, type KbSend, type KbState } from "./kbModel";
import { solid } from "./color";
import { KB_CSS, kbVars } from "./kbStyle";
import { createRepeater } from "./keyRepeat";
import { desktopKey, qamEvent } from "./qamDesktop";
import { currentPalette } from "./appearance";
import { COLORS } from "./ui";

/** NavEntryPositionPreferences.MAINTAIN_X de @decky/ui (valor fijo: así el teclado no depende de que el enum exista en los simulacros de las pruebas). Al entrar en una fila con ↑/↓ se queda en la misma columna. */
const MAINTAIN_X = 2;

/** Leyenda del mando (la que Steam pinta abajo, oculta mientras el teclado está abierto): botón + lo que hace. */
const LEGEND: Array<[glyph: string, cls: string, text: string]> = [["X", "qk-gx", "Borrar"], ["Y", "qk-gy", "Espacio"], ["☰", "qk-gm", "Intro"], ["B", "qk-gb", "Cerrar"]];

/** Una tecla se manda con un toque; las de repetición (⌫, flechas) además se repiten al mantenerlas. El clic que llega al soltar se ignora si ya repitió. */
const Cell: FC<{ k: KbKey; onPress: (k: KbKey) => void; autoFocus: boolean; children: ReactNode }> = ({ k, onPress, autoFocus, children }) => {
  const rep = useRef(createRepeater(() => onPress(k))).current;
  const skip = useRef(false);
  const holdProps = k.repeat ? {
    onPointerDown: () => { skip.current = false; rep.start(); },
    onPointerUp: () => { skip.current = rep.stop(); },
    onPointerLeave: () => { skip.current = rep.stop(); },
    onClickCapture: (e: { stopPropagation: () => void; preventDefault: () => void }) => { if (skip.current) { skip.current = false; e.stopPropagation(); e.preventDefault(); } },
  } : {};
  return (
    <div className="qk-cell" style={{ gridColumn: `span ${spanOf(k)}` }} {...holdProps}>
      <DialogButton
        className={`qk qk-${k.kind}${k.on ? " qk-on" : ""}`}
        data-qk={k.id}
        {...(k.kind === "mod" ? ({ "aria-pressed": !!k.on } as object) : {})}
        {...(autoFocus ? ({ autoFocus: true } as object) : {})}
        onClick={(e: { currentTarget?: unknown }) => { pop(e.currentTarget); onPress(k); }}
      >
        {children}
        {k.dot && <span className="qk-dot" />}
      </DialogButton>
    </div>
  );
};

/** Un pequeño «rebote» al pulsar (clase CSS y se quita sola). Nunca debe romper la pulsación. */
function pop(el: unknown): void {
  try {
    const b = el as HTMLElement | null;
    if (!b?.classList) return;
    b.classList.remove("qk-pop"); void b.offsetWidth; b.classList.add("qk-pop");
    window.setTimeout(() => b.classList.remove("qk-pop"), 240);
  } catch { /* nada */ }
}

export const PanelKeyboard: FC<{ notify?: (t: string) => void; onClose?: () => void; closing?: boolean; lite?: boolean; pre?: boolean; top?: boolean; compact?: boolean; onMove?: () => void }> = ({ notify, onClose, closing, lite, pre, top, compact, onMove }) => {
  const [st, setSt] = useState<KbState>(INITIAL);
  const stRef = useRef<KbState>(INITIAL);
  const rootEl = useRef<HTMLDivElement | null>(null);
  const lastPad = useRef({ b: -1, t: 0 });
  const [buf, setBuf] = useState("");
  const [err, setErr] = useState("");
  const apply = (state: KbState) => { stRef.current = state; setSt(state); };

  const send = (ev: KbSend) => {
    if (!ev.ctrl) setBuf((b) => mirror(b, ev));
    if (kbDry()) { setErr(""); return; }   // prueba por CDP: no se escribe en la app
    void desktopKey(ev.text ?? null, ev.key ?? null, ev.ctrl ? ["ctrl"] : null).then((r) => {
      if (r?.ok) {
        setErr("");
        if (ev.key === "Return" && !ev.ctrl) onClose?.();   // como en el móvil al buscar: se cierra cuando la tecla ya llegó, y se ve el resultado
        return;
      }
      const why = r?.error ?? "sin respuesta";
      setErr(`No se pudo escribir: ${why}`);
      kbNote(`teclado: fallo al enviar (${why})`);
      void Promise.resolve(qamEvent("kb.fallo", { motivo: why })).catch(() => undefined);
      notify?.(`No se pudo escribir: ${why}`);
    }).catch(() => { setErr("No se pudo escribir"); kbNote("teclado: fallo al enviar (sin respuesta del backend)"); });
  };
  const run = (r: { state: KbState; send: KbSend | null }) => { apply(r.state); if (r.send) send(r.send); };
  const onKey = (k: KbKey) => run(press(stRef.current, k));
  const padBtn = (name: string, ev: KbSend) => (): void => { kbNote(`mando: ${name}`); send(ev); };

  /** LT/RT/L3/LB/RB. Llega por dos vías (prop y evento DOM «vgp_onbuttondown»): se descarta el duplicado de menos de 60 ms. [H] sin probar en el equipo. */
  const onPad = (e: { detail?: { button?: number } }): void => {
    const b = e.detail?.button;
    const c = padCmd(b);
    if (!c) return;
    const now = Date.now();
    if (lastPad.current.b === b && now - lastPad.current.t < 60) return;
    lastPad.current = { b: b as number, t: now };
    kbNote(`mando: botón ${b} → ${c.t}`);
    run(padPress(stRef.current, c));
  };
  const padRef = useRef(onPad);
  padRef.current = onPad;
  useEffect(() => {
    const el = rootEl.current;
    if (!el) return undefined;
    const h = (ev: Event) => padRef.current(ev as unknown as { detail?: { button?: number } });
    el.addEventListener("vgp_onbuttondown", h);
    return () => el.removeEventListener("vgp_onbuttondown", h);
  }, []);

  const rows = buildPage(st.page, st);
  const vars = kbVars({ panel: solid(COLORS.panel), track: COLORS.track, text: COLORS.text, muted: COLORS.muted, accent: COLORS.accent, onAccent: currentPalette().onAccent, focus: COLORS.focus });
  return (
    <Focusable
      // En Steam la «opción» (onOptionsButton) es la Y y el «menú» (onMenuButton) es Start: la barra de ayudas de Steam lo dice sola con las descripciones.
      onSecondaryButton={padBtn("X/secundario → borrar", { key: "BackSpace" })} onSecondaryActionDescription="Borrar"
      onOptionsButton={padBtn("Y/opciones → espacio", { text: " " })} onOptionsActionDescription="Espacio"
      onMenuButton={padBtn("Start/menú → Intro", { key: "Return" })} onMenuActionDescription="Intro"
      onCancel={onClose ? (e: CustomEvent) => { e.stopPropagation(); onClose(); } : undefined} onCancelActionDescription={onClose ? "Cerrar teclado" : undefined}
      {...({ onButtonDown: (e: { detail?: { button?: number } }) => padRef.current(e), ref: rootEl } as Record<string, unknown>)}
      flow-children="column"
      className={`qk-wrap${pre ? " qk-pre" : ""}${closing ? " qk-out" : ""}${lite ? " qk-lite" : ""}${top ? " qk-top" : ""}${compact ? " qk-compact" : ""}`}
      style={vars as Record<string, string>}>
      <style>{KB_CSS}</style>
      <Focusable className="qk-bar" flow-children="row">
        <div className="qk-txt">
          {err ? <span className="qk-err">{err}</span> : buf ? <span>{buf}</span> : <span className="qk-hint">Lo que escribas se manda a la app</span>}
          {!err && <span className="qk-caret" />}
        </div>
        <div className="qk-legend" aria-hidden="true">
          {LEGEND.map(([g, c, t]) => <span className="qk-lg" key={g}><i className={`qk-gl ${c}`}>{g}</i>{t}</span>)}
        </div>
        {onMove && <DialogButton className="qk qk-act qk-close" data-qk="move" onClick={onMove}>{top ? "↓ Bajar" : "↑ Subir"}</DialogButton>}
        {onClose && <DialogButton className="qk qk-act qk-close" data-qk="close" onClick={onClose}>✕ Cerrar</DialogButton>}
      </Focusable>
      <Focusable className="qk-body" key={st.page} flow-children="column">
        {rows.map((r, i) => (
          <Focusable className="qk-row" key={`${st.page}-${i}`} flow-children="row" navEntryPreferPosition={MAINTAIN_X as never} style={{ ["--qk-i" as string]: i }}>
            {r.map((k) => <Cell key={k.id} k={k} onPress={onKey} autoFocus={!!k.first}>{k.label}</Cell>)}
          </Focusable>
        ))}
      </Focusable>
    </Focusable>
  );
};
