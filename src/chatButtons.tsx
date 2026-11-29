// Botones del chat inspirados en la interfaz nueva de Steam: cuadrados redondeados y oscuros arriba (voz, invitar, más) y enviar con el avión relleno.
import { DialogButton } from "@decky/ui";
import { useState, type FC } from "react";

import { COLORS, Icon, focusRing } from "./ui";

export const CHAT_ICON = {
  /** Globo de chat con micrófono: «iniciar chat de voz». */
  voice: "M12 3c-5 0-9 3.6-9 8.3 0 2.1.8 4 2.2 5.4L4 21l4.7-1.8c1 .3 2.1.4 3.3.4 5 0 9-3.7 9-8.3S17 3 12 3zM12 7.5a1.6 1.6 0 0 1 1.6 1.6v2a1.6 1.6 0 0 1-3.2 0v-2A1.6 1.6 0 0 1 12 7.5zM9 11.4a3 3 0 0 0 6 0M12 14.4v1.8",
  hangUp: "M3 14.5c5-5 13-5 18 0l-2.4 2.8-3.4-1.8v-2.8a11 11 0 0 0-6.4 0v2.8l-3.4 1.8z",
  invite: "M10 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM3 21a7 7 0 0 1 14 0M19 7v6M16 10h6",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};

const box = { minWidth: 0, padding: 0, margin: 0, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, borderRadius: 12 } as const;

export const ActionButton: FC<{ icon: string; label: string; onClick: () => void; tone?: "plain" | "danger"; first?: boolean }> = ({ icon, label, onClick, tone = "plain", first }) => {
  const [f, setF] = useState(false);
  return (
    <DialogButton data-qr="item" {...(first ? { "data-qr-action": "1" } : {})} {...({ "aria-label": label, title: label } as object)} onClick={onClick}
      onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      style={{ ...box, width: 48, height: 40, background: tone === "danger" ? "#a8323a" : COLORS.card, ...focusRing(f) }}>
      <Icon d={icon} size={22} color={tone === "danger" ? "#fff" : COLORS.text} />
    </DialogButton>
  );
};

export const SendButton: FC<{ ready: boolean; disabled: boolean; onClick: () => void }> = ({ ready, disabled, onClick }) => {
  const [f, setF] = useState(false);
  return (
    <DialogButton data-qr="item" data-qr-send="1" {...({ "aria-label": "Enviar" } as object)} onClick={onClick} disabled={disabled}
      onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      style={{ ...box, width: 46, height: 42, background: ready ? COLORS.accent : COLORS.card, opacity: ready ? 1 : 0.75, ...focusRing(f) }}>
      <svg width={20} height={20} viewBox="0 0 24 24" fill={ready ? COLORS.onAccent : COLORS.muted} aria-hidden="true">
        <path d="M2.5 3.2L22 12 2.5 20.8 5 13.2 14 12 5 10.8z" />
      </svg>
    </DialogButton>
  );
};
