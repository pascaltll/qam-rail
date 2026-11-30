// Piezas de interfaz del rediseño (dev.132): botón principal, fichas de acción con icono y cabecera de sección. Todo con las variables de color existentes
// (COLORS), zonas táctiles de 48 px o más y el mismo foco que el resto del panel. Los menús nuevos se construyen con estas piezas, no con colores propios.
import { Focusable } from "@decky/ui";
import { useState, type CSSProperties, type FC, type ReactNode } from "react";

import { COLORS, FONT, Icon, focusRing, labelCase, withAlpha, ctrlRadius } from "./ui";
import { useTap } from "./tap";

export type Tone = "primary" | "normal" | "danger" | "ghost";

/** Estilo de cada tono. Puro: se prueba sin pintar. `h` = alto, `r` = radio. */
export function toneStyle(tone: Tone, stack: boolean): { background: string; color: string; boxShadow: string; h: number; r: number; weight: number } {
  switch (tone) {
    case "primary":
      return { background: COLORS.accent, color: COLORS.onAccent, boxShadow: `0 6px 16px ${withAlpha(COLORS.accent, 0.22)}, inset 0 1px 0 rgba(255,255,255,0.22)`, h: 54, r: 27, weight: 800 };
    case "danger":
      return { background: "rgba(229,72,77,0.15)", color: COLORS.dangerSoft, boxShadow: "inset 0 0 0 1px rgba(229,72,77,0.38)", h: stack ? 76 : 48, r: stack ? 22 : 24, weight: 700 };
    case "ghost":
      return { background: "transparent", color: COLORS.text, boxShadow: `inset 0 0 0 1px ${withAlpha(COLORS.muted, 0.35)}`, h: 48, r: 24, weight: 600 };
    default:
      return { background: COLORS.track, color: COLORS.text, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)", h: stack ? 76 : 48, r: stack ? 22 : 24, weight: 700 };
  }
}

/** Botón táctil. `stack`: icono arriba y texto debajo (fichas de acción); si no, icono y texto en fila (botón principal, fantasma). */
export const Tile: FC<{ tone?: Tone; icon?: string; stack?: boolean; autoFocus?: boolean; onTap: () => void; children: ReactNode; disabled?: boolean }> = ({
  tone = "normal", icon, stack = false, autoFocus, onTap, children, disabled,
}) => {
  const tap = useTap(onTap);
  const [f, setF] = useState(false);
  const [p, setP] = useState(false);
  const t = toneStyle(tone, stack);
  const st: CSSProperties = {
    flex: 1, minWidth: 0, height: t.h, borderRadius: ctrlRadius(t.r), boxSizing: "border-box", padding: stack ? "8px 4px" : "0 16px",
    display: "flex", flexDirection: stack ? "column" : "row", alignItems: "center", justifyContent: "center", gap: stack ? 6 : 10,
    background: t.background, color: t.color, boxShadow: t.boxShadow, fontFamily: FONT, fontSize: tone === "primary" ? 16 : stack ? 12.5 : 14, fontWeight: t.weight,
    opacity: disabled ? 0.45 : 1, transform: p ? "scale(0.97)" : "scale(1)", transition: "transform 110ms ease, background 140ms ease", cursor: "pointer",
    ...focusRing(f),
  };
  return (
    <Focusable data-qr="item" noFocusRing {...(autoFocus ? ({ autoFocus: true } as object) : {})} onActivate={disabled ? undefined : tap} onClick={disabled ? undefined : tap}
      onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      onPointerDown={() => setP(true)} onPointerUp={() => setP(false)} onPointerLeave={() => setP(false)} onPointerCancel={() => setP(false)}
      style={st}>
      {icon && <Icon d={icon} size={stack ? 24 : 20} color={t.color} />}
      <span style={{ maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{children}</span>
    </Focusable>
  );
};

/** Cabecera de sección dentro de una tarjeta: una sola forma en todo el panel (texto pequeño, atenuado, sin mayúsculas forzadas). */
export const SectionLabel: FC<{ children: ReactNode; right?: ReactNode }> = ({ children, right }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "4px 2px 0", fontSize: 12, fontWeight: 700, letterSpacing: 0.3, color: COLORS.muted, textTransform: labelCase() }}>
    <span>{children}</span>{right}
  </div>
);

/** Punto de estado + texto («Abierta», «Cerrada»). El estado no depende solo del color: lleva texto. */
export const StatusDot: FC<{ on: boolean; label: string }> = ({ on, label }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: COLORS.muted }}>
    <span style={{ width: 8, height: 8, borderRadius: 4, background: on ? COLORS.ok : COLORS.muted, boxShadow: on ? `0 0 0 3px ${withAlpha(COLORS.ok, 0.18)}` : "none" }} />{label}
  </span>
);
