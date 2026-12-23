// Nota con una pregunta u opciones, encima de la mesa (o sola sobre una app). Va dentro de un [data-qmesa]: el estilo es el de tabletCss.
import { Focusable } from "@decky/ui";
import { useEffect, useRef, useState, type FC } from "react";

import { takeFocus } from "./nav";
import { useTap } from "./tap";

export interface AskOpt { label: string; note?: string; main?: boolean; onTap: () => void }
export interface AskData { title: string; text?: string; opts: AskOpt[] }

const Opt: FC<{ o: AskOpt }> = ({ o }) => {
  const tap = useTap(o.onTap);
  const [f, setF] = useState(false);
  return (
    <Focusable data-qr="item" noFocusRing onActivate={tap} onClick={(e: unknown) => { (e as { stopPropagation?: () => void })?.stopPropagation?.(); tap(e); }} onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      {...({ "data-opt": o.main ? "main" : "1", ...(f ? { "data-focus": "1" } : {}) } as object)}>
      <span>{o.label}</span>{o.note && <span data-sub="1">{o.note}</span>}
    </Focusable>
  );
};

export const Ask: FC<AskData & { onClose: () => void }> = ({ title, text, opts, onClose }) => {
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => { const t = window.setTimeout(() => takeFocus(box.current?.querySelector<HTMLElement>("[data-qr]") ?? null), 60); return () => window.clearTimeout(t); }, [title]);
  return (
    <div data-ask="1" ref={box} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
      <Focusable {...({ "data-paper": "1" } as object)} flow-children="column" onCancel={(e: CustomEvent) => { e.stopPropagation(); onClose(); }} onCancelActionDescription="Volver">
        <h2><span>{title}</span></h2>
        {text && <p>{text}</p>}
        {opts.map((o) => <Opt key={o.label} o={o} />)}
      </Focusable>
    </div>
  );
};

/** Lo que se pregunta cuando una app no se cierra a la primera. */
export function stuckAsk(name: string, state: string | undefined, act: { show: () => void; kill: () => void; leave: () => void }): AskData {
  return {
    title: `${name} sigue abierta`,
    text: state === "pregunta" ? "Quiere preguntarte algo antes de cerrarse, quizá si guardas los cambios." : "No ha terminado de cerrarse. Puede tener cambios sin guardar.",
    opts: [{ label: `Ver ${name}`, main: true, onTap: act.show }, { label: "Forzar cierre", note: "Se pierde lo que no esté guardado", onTap: act.kill }, { label: "Dejarla abierta", onTap: act.leave }],
  };
}
