// Trabajo en curso (instalar, actualizar): rueda, texto del paso y una barra sin porcentaje (no se sabe cuánto falta).
import type { FC } from "react";

import { ensureCss, fxStyle } from "./fx";
import { lowPower } from "./tdpControl";
import { COLORS } from "./ui";

export const Busy: FC<{ text: string }> = ({ text }) => {
  const still = lowPower() || fxStyle() === "no"; // en ahorro no se gasta GPU en animar
  return (
    <div role="status" aria-busy="true" ref={(el: HTMLElement | null) => { if (el?.ownerDocument) ensureCss(el.ownerDocument); }}
      style={{ display: "flex", flexDirection: "column", gap: 6, padding: "4px 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: COLORS.text }}>
        <div className={still ? undefined : "qr-spin"}
          style={{ width: 14, height: 14, flexShrink: 0, borderRadius: "50%", boxSizing: "border-box", border: `2px solid ${COLORS.track}`, borderTopColor: COLORS.accent }} />
        <span style={{ minWidth: 0 }}>{text}</span>
      </div>
      <div style={{ height: 4, borderRadius: 2, overflow: "hidden", background: COLORS.track }}>
        <div className={still ? undefined : "qr-slide"} style={{ width: still ? "100%" : "30%", height: "100%", borderRadius: 2, background: COLORS.accent, opacity: still ? 0.5 : 1 }} />
      </div>
    </div>
  );
};
