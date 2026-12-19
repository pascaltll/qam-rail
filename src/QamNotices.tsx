// Seccion «Avisos»: la bandeja de notificaciones de Steam, agrupada y con acciones (abrir, quitar, quitar todo).
import { tickEvery } from "./ticker";
import { Focusable } from "@decky/ui";
import { useEffect, useState, type FC } from "react";

import { ago, dismiss, fallbackTitle, iconOf, markRead, onTrayChange, readNotices, unviewed, viewed, type Notice } from "./notifications";
import { small } from "./QamSections";
import { useTap } from "./tap";
import { COLORS, Chip, Row, cardStyle, focusRing } from "./ui";
import { useVisible } from "./visible";

/** Contador para el globo del riel (barato: un numero; aviso inmediato de Steam). */
export function useUnviewed(): number {
  const [n, setN] = useState(() => unviewed());
  useEffect(() => {
    const f = () => setN(unviewed());
    const off = onTrayChange(f);
    const id = tickEvery(f, 5000);
    return () => { off(); id(); };
  }, []);
  return n;
}

const NoticeRow: FC<{ n: Notice; onOpen: () => void; onDismiss: () => void }> = ({ n, onOpen, onDismiss }) => {
  const tap = useTap(onOpen);
  const [f, setF] = useState(false);
  return (
    <Focusable data-qr="item" noFocusRing onActivate={tap} onClick={tap} onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      onSecondaryButton={onDismiss} onSecondaryActionDescription="Quitar"
      {...({ "data-qr-ink": "" } as Record<string, unknown>)}
      style={{ ...cardStyle, flexDirection: "row", alignItems: "center", gap: 10, padding: "10px 14px", ...focusRing(f) }}>
      <div style={{ width: 34, height: 34, overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.text }}>
        {n.logo ?? (
          <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconOf(n.type)} /></svg>
        )}
      </div>
      <div style={{ minWidth: 0, flexGrow: 1 }}>
        <div style={{ fontSize: 14, fontWeight: n.isNew ? 700 : 600, overflow: "hidden", maxHeight: 36 }}>
          <span {...((n.isNew ? { "data-qr-mark": "" } : {}) as Record<string, unknown>)}>{n.title ?? fallbackTitle(n.type)}</span>
        </div>
        {n.body && <div style={{ ...small, overflow: "hidden", maxHeight: 32 }}>{n.body}</div>}
      </div>
      <div style={{ ...small, fontSize: 11, whiteSpace: "nowrap", alignSelf: "flex-start" }}>{ago(n.at)}</div>
    </Focusable>
  );
};

export const NoticesSection: FC<{ notify: (t: string) => void; onNative: () => void }> = ({ notify, onNative }) => {
  const [list, setList] = useState<Notice[]>(() => readNotices());
  const visible = useVisible();
  useEffect(() => {
    if (!visible) return undefined;
    viewed();
    const f = () => setList(readNotices());
    f();
    return onTrayChange(f);
  }, [visible]);
  const open = (n: Notice) => {
    markRead(n.id);
    if (n.onClick) { try { n.onClick(); } catch { notify("No se pudo abrir"); } }
    else notify("Este aviso no tiene acción");
  };
  const remove = (n: Notice) => { if (dismiss(n.id)) setList(readNotices()); else notify("Steam no permite quitarlo desde aquí"); };
  if (!list.length) {
    return (
      <>
        <div style={{ ...cardStyle, alignItems: "center", padding: 20, gap: 6 }}>
          <span style={{ fontSize: 26 }}>🔔</span>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Sin avisos</span>
          <span style={small}>Descargas, amigos, logros y avisos del sistema aparecerán aquí.</span>
        </div>
        <Chip onClick={onNative}>Abrir los avisos de Steam</Chip>
      </>
    );
  }
  const groups = [...new Set(list.map((n) => n.group))];
  return (
    <>
      {groups.map((g) => {
        const items = list.filter((n) => n.group === g);
        return (
          <div key={g} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div {...({ "data-qr-tag": "" } as Record<string, unknown>)} style={{ fontSize: 12, fontWeight: 700, color: COLORS.muted, margin: "4px 2px 0" }}>{g} · {items.length}</div>
            {items.slice(0, 12).map((n, i) => (
              <NoticeRow key={`${n.id ?? "x"}-${i}`} n={n} onOpen={() => open(n)} onDismiss={() => remove(n)} />
            ))}
          </div>
        );
      })}
      <Row>
        <Chip onClick={() => { if (dismiss(null)) setList([]); else notify("Steam no permite quitarlos desde aquí"); }}>Quitar todos</Chip>
        <Chip onClick={onNative}>Avisos de Steam</Chip>
      </Row>
      <div style={{ ...small, fontSize: 11 }}>A abre · X quita</div>
    </>
  );
};
