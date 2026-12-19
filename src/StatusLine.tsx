// Lo que decía la barra de arriba de Steam (wifi, batería y hora), para cuando el panel ocupa su sitio.
import { FC, useEffect, useState } from "react";

import { COLORS } from "./ui";

interface Stores {
  SystemPowerStore?: { batteryState?: { bHasBattery?: boolean; flLevel?: number; eACState?: number } };
  SystemNetworkStore?: { m_bIsConnectedToANetwork?: boolean };
}

export function statusText(s: Stores, now: Date): string {
  const out: string[] = [];
  if (s.SystemNetworkStore?.m_bIsConnectedToANetwork === false) out.push("Sin red");
  else if (s.SystemNetworkStore?.m_bIsConnectedToANetwork) out.push("Wi‑Fi");
  const b = s.SystemPowerStore?.batteryState;
  if (b?.bHasBattery !== false && typeof b?.flLevel === "number") out.push(`${b.eACState === 2 ? "⚡" : ""}${Math.round(b.flLevel * 100)} %`);
  out.push(now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  return out.join("  ·  ");
}

export const StatusLine: FC = () => {
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 30000); return () => window.clearInterval(t); }, []);
  return <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.muted, whiteSpace: "pre", paddingTop: 7 }}>{statusText(window as unknown as Stores, new Date())}</div>;
};
