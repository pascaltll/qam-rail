// Elige quién manda en la potencia: el servicio propio de QAM Rail (service/qam_tdpd.py) si está instalado, o Panel
// de Control como hasta ahora. Fase 1: una sola potencia (sin perfiles por juego ni por cargador).
import type { panelRpc, RawTdpState } from "./panelBridge";

export interface ServiceReply {
  available?: boolean; ok?: boolean; detail?: string; supported?: boolean; min?: number; max?: number;
  watts?: number; applied_w?: number | null; requested_w?: number; on_ac?: boolean; draw_w?: number | null;
  presets?: { quiet: number; balanced: number; turbo: number }; external_change?: boolean;
}
export type ServiceCall = (op: "state" | "set" | "release", watts?: number) => Promise<ServiceReply>;

// La llamada real la registra backend.ts: así este módulo no depende de Decky y las pruebas cargan sin él.
let impl: ServiceCall | null = null;
export const setServiceCall = (f: ServiceCall) => { impl = f; };
export const serviceCall: ServiceCall = async (op, watts) => {
  try {
    return impl ? await impl(op, watts) : { available: false };
  } catch {
    return { available: false };
  }
};

export const PANEL_ACTIVE = "Panel de Control también está controlando la potencia. Desactívalo allí para que no se pisen.";
export const EXTERNAL_CHANGE = "Otro programa cambió la potencia.";

export function toRaw(r: ServiceReply, panelActive: boolean): RawTdpState {
  return {
    supported: r.supported !== false, unit: "W", request_min: r.min, watts: r.watts, global_watts: r.watts,
    applied_w: r.applied_w ?? null, on_ac: r.on_ac === true, appid: null, follows_global: true,
    limits: { min: r.min, max: r.max, max_ac: r.max }, presets: r.presets,
    notice: panelActive ? PANEL_ACTIVE : r.external_change ? EXTERNAL_CHANGE : null,
  };
}

export function routeTdp(panel: typeof panelRpc, service: ServiceCall): typeof panelRpc {
  let own = false; // lo decide cada lectura de estado
  let panelActive = false;
  // En segundo plano: preguntar a Panel puede tardar cientos de ms y no debe frenar la lectura propia.
  const askPanel = () => { void panel.state().then((s) => { panelActive = s.tdp_control_enabled !== false && s.supported !== false; }, () => { panelActive = false; }); };
  const write = async (watts: number) => {
    const r = await service("set", Math.round(watts));
    return { ok: r.available === true && r.ok === true, requested_w: r.requested_w, applied_w: r.applied_w, detail: r.available ? r.detail : "servicio-no-disponible" };
  };
  const state = async (): Promise<RawTdpState> => {
    const r = await service("state");
    own = r.available === true && r.supported !== false;
    if (!own) return panel.state();
    askPanel();
    return toRaw(r, panelActive);
  };
  return {
    ...panel,
    state,
    presets: () => (own ? Promise.resolve({}) : panel.presets()),
    draw: async () => {
      if (!own) return panel.draw();
      const r = await service("state");
      return { watts: r.draw_w ?? null, applied: r.applied_w ?? null, on_ac: r.on_ac };
    },
    setWatts: (watts, scope, appid, context) => (own ? write(watts) : panel.setWatts(watts, scope, appid, context)),
    applyPreset: (watts, scope, appid, boost, context) => (own ? write(watts) : panel.applyPreset(watts, scope, appid, boost, context)),
    resetTelemetry: () => (own ? Promise.resolve(null) : panel.resetTelemetry()),
    follow: (follow, appid, context) => (own ? state() : panel.follow(follow, appid, context)),
  };
}
