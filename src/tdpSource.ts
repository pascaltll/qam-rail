// Elige quién manda en la potencia: el servicio propio de QAM Rail (service/qam_tdpd.py) si está instalado, o Panel
// de Control como hasta ahora. Fase 2: perfil de potencia por juego, con un valor para batería y otro con cargador (los guarda el servicio).
import type { panelRpc, RawTdpState } from "./panelBridge";

export interface ServiceReply {
  available?: boolean; ok?: boolean; detail?: string; supported?: boolean; min?: number; max?: number;
  watts?: number; applied_w?: number | null; requested_w?: number; on_ac?: boolean; draw_w?: number | null;
  presets?: { quiet: number; balanced: number; turbo: number }; external_change?: boolean;
  profiles?: boolean; boosts?: boolean; per_source?: boolean; game?: string | null; follows_global?: boolean; global_watts?: number;
}
export type ServiceCall = (op: "state" | "set" | "game" | "forget" | "release" | "boost", watts?: number, game?: string | null) => Promise<ServiceReply>;

// La llamada real la registra backend.ts: así este módulo no depende de Decky y las pruebas cargan sin él.
let impl: ServiceCall | null = null;
export const setServiceCall = (f: ServiceCall) => { impl = f; };
export const serviceCall: ServiceCall = async (op, watts, game) => {
  try {
    return impl ? await impl(op, watts, game) : { available: false };
  } catch {
    return { available: false };
  }
};

/** Avisa al servicio del juego en marcha: al cambiar y cada 30 s (por si el servicio se reinició). */
export function gameSync(service: ServiceCall, every = 30_000) {
  let sent: string | null | undefined, at = 0;
  return (game: string | null, now = Date.now()) => {
    if (game === sent && now - at < every) return;
    sent = game; at = now;
    void service("game", undefined, game);
  };
}
export const syncServiceGame = gameSync(serviceCall);

export const PANEL_ACTIVE = "Panel de Control también está controlando la potencia. Desactívalo allí para que no se pisen.";
export const EXTERNAL_CHANGE = "Otro programa cambió la potencia.";

export function toRaw(r: ServiceReply, panelActive: boolean): RawTdpState {
  return {
    supported: r.supported !== false, unit: "W", request_min: r.min, watts: r.watts, global_watts: r.global_watts ?? r.watts,
    applied_w: r.applied_w ?? null, on_ac: r.on_ac === true,
    appid: r.profiles ? r.game ?? null : null, follows_global: r.profiles ? r.follows_global !== false : true,
    limits: { min: r.min, max: r.max, max_ac: r.max }, presets: r.presets, per_source: r.per_source === true, temporary_boost: r.boosts === true,
    notice: panelActive ? PANEL_ACTIVE : r.external_change ? EXTERNAL_CHANGE : null,
  };
}

export function routeTdp(panel: typeof panelRpc, service: ServiceCall, running: () => string | null = () => null): typeof panelRpc {
  let own = false; // lo decide cada lectura de estado
  let panelActive = false;
  // En segundo plano: preguntar a Panel puede tardar cientos de ms y no debe frenar la lectura propia.
  const askPanel = () => { void panel.state().then((s) => { panelActive = s.tdp_control_enabled !== false && s.supported !== false; }, () => { panelActive = false; }); };
  const write = async (watts: number, scope: "global" | "game", appid: string | null) => {
    const r = await service("set", Math.round(watts), scope === "game" ? appid : null);
    return { ok: r.available === true && r.ok === true, requested_w: r.requested_w, applied_w: r.applied_w, detail: r.available ? r.detail : "servicio-no-disponible" };
  };
  const state = async (): Promise<RawTdpState> => {
    const r = await service("state", undefined, running());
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
    setWatts: (watts, scope, appid, context) => (own ? write(watts, scope, appid) : panel.setWatts(watts, scope, appid, context)),
    applyPreset: (watts, scope, appid, boost, context) => (own ? write(watts, scope, appid) : panel.applyPreset(watts, scope, appid, boost, context)),
    resetTelemetry: () => (own ? Promise.resolve(null) : panel.resetTelemetry()),
    follow: async (follow, appid, context) => {
      if (!own) return panel.follow(follow, appid, context);
      if (follow) await service("forget", undefined, appid);
      else await service("set", (await service("state", undefined, appid)).watts, appid); // perfil propio con lo que hay
      return state();
    },
  };
}
