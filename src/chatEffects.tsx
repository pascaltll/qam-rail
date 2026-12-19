// Efectos de sala del chat (confeti, nieve, globos…). Steam los encola en `chat.m_chatRoomEffects` al llegar el mensaje y cada uno sabe dibujarse
// (`render()`): aquí se pinta ESE dibujo dentro de la columna, en vez de imitarlo. Visto en la Ally el 29-nov; formato `[roomeffect type="…"]`.
import { Component, useEffect, useState, type FC, type ReactNode } from "react";

export const EFFECT_TEXT: Record<string, string> = {
  confetti: "usó confeti", goldfetti: "usó confeti dorado", snow: "hizo nevar", snowball: "lanzó una bola de nieve",
  firework: "lanzó fuegos artificiales", balloons: "lanzó globos",
};

/** Puro (probado): la frase del efecto, en segunda persona si es tuyo («Tú lanzó» no). */
export function effectLine(fx: string, mine: boolean, author: string): string {
  const t = EFFECT_TEXT[fx] ?? "usó un efecto";
  return mine ? t.replace(/^(usó|hizo|lanzó)/, (v) => ({ usó: "Usaste", hizo: "Hiciste", lanzó: "Lanzaste" } as Record<string, string>)[v]) : `${author} ${t}`.trim();
}

/** Justo tras enviar, Steam guarda la orden («/sticker X») y solo después la convierte: se muestra ya como quedará (puro). */
export const asSent = (raw: string): string => {
  const m = /^\s*\/(sticker|roomeffect)\s+([\w-]+)\s*$/i.exec(raw ?? "");
  return m ? `[${m[1].toLowerCase()} type="${m[2]}" limit="0"][/${m[1].toLowerCase()}]` : raw;
};

/** El tipo de efecto si el mensaje es uno (puro). */
export const effectOf = (raw: string): string | null => /^\s*\[roomeffect[^\]]*\btype="?([\w-]+)/i.exec(asSent(raw ?? ""))?.[1] ?? null;

type Running = { name?: string; timestamp?: number; render?: () => ReactNode };
type Effects = { m_rgRunningEffects?: Running[]; AddRoomEffect?: (t: string) => void; UpdateRunningRoomEffects?: () => void };

export function replayEffect(effects: unknown, type: string): boolean {
  try { const e = effects as Effects; if (!e?.AddRoomEffect) return false; e.AddRoomEffect(type); return true; } catch { return false; }
}

/** Tras enviar «/roomeffect X»: que se vea en tu chat, salvo que Steam ya lo tenga en marcha. */
export function playSent(effects: unknown, text: string): boolean {
  const type = effectOf(text);
  if (!type) return false;
  const running = (effects as Effects | undefined)?.m_rgRunningEffects ?? [];
  return running.some((r) => r.name === type) ? false : replayEffect(effects, type);
}

/** Dibujos de los efectos en marcha. Nunca lanza: ante cualquier cosa rara, ninguno. */
export function runningEffects(effects: unknown): Array<{ key: string; node: ReactNode }> {
  try {
    const e = effects as Effects;
    e?.UpdateRunningRoomEffects?.();
    return (e?.m_rgRunningEffects ?? []).flatMap((r, i) => {
      const node = r.render?.();
      return node ? [{ key: `${r.name ?? "efecto"}-${r.timestamp ?? i}`, node }] : [];
    });
  } catch { return []; }
}

class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Capa sobre los mensajes; no recibe toques. `transform` hace que lo que Steam pinta «fijo» quede dentro de la columna. */
export const EffectLayer: FC<{ get: () => unknown; every?: number }> = ({ get, every = 400 }) => {
  const [list, setList] = useState<Array<{ key: string; node: ReactNode }>>([]);
  useEffect(() => {
    const tick = () => {
      const next = runningEffects(get());
      setList((old) => (old.map((x) => x.key).join() === next.map((x) => x.key).join() ? old : next));
    };
    tick();
    const id = window.setInterval(tick, every);
    return () => window.clearInterval(id);
  }, [get, every]);
  if (!list.length) return null;
  return (
    <div data-qr-effects="1" style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", transform: "translateZ(0)", zIndex: 5 }}>
      {list.map((x) => <Safe key={x.key}>{x.node}</Safe>)}
    </div>
  );
};
