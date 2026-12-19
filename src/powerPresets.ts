// Potencia por juego en tres botones: Ahorro · Equilibrado · Rendimiento. Los vatios de cada uno son los mismos para
// todos los juegos y se pueden cambiar; el servicio guarda lo aplicado por juego, con cargador y en batería.
import type { GameKind } from "./gameKind";

export type PresetId = "ahorro" | "equilibrado" | "rendimiento";
export const PRESETS: Array<{ id: PresetId; label: string; watts: number }> = [
  { id: "ahorro", label: "Ahorro", watts: 10 },
  { id: "equilibrado", label: "Equilibrado", watts: 15 },
  { id: "rendimiento", label: "Rendimiento", watts: 25 },
];
export type PresetWatts = Record<PresetId, number>;

const LS_WATTS = "qam-rail:preset-watts";
const LS_PICK = "qam-rail:preset-pick";
const get = <T,>(k: string): Partial<Record<string, T>> => { try { return JSON.parse(window.localStorage?.getItem(k) ?? "{}") ?? {}; } catch { return {}; } };
const put = (k: string, v: unknown): void => { try { window.localStorage?.setItem(k, JSON.stringify(v)); } catch { /* sin almacén */ } };

export function presetWatts(min: number, max: number): PresetWatts {
  const saved = get<number>(LS_WATTS);
  return Object.fromEntries(PRESETS.map((p) => [p.id, Math.min(max, Math.max(min, Math.round(saved[p.id] ?? p.watts)))])) as PresetWatts;
}
export const savePresetWatts = (id: PresetId, watts: number): void => put(LS_WATTS, { ...get<number>(LS_WATTS), [id]: Math.round(watts) });

/** El último botón pulsado en este juego (para ofrecer guardar en él los vatios que se hayan cambiado a mano). */
export const lastPick = (game: string): PresetId | null => (get<PresetId>(LS_PICK)[game] ?? null);
export const savePick = (game: string, id: PresetId): void => put(LS_PICK, { ...get<PresetId>(LS_PICK), [game]: id });

export const suggestedPreset = (kind: GameKind): PresetId => (kind === "exigente" ? "rendimiento" : kind === "medio" ? "equilibrado" : "ahorro");

/** Qué botón corresponde a estos vatios (null si ninguno). Con dos iguales gana el pulsado. */
export function activePreset(watts: number, table: PresetWatts, picked: PresetId | null): PresetId | null {
  const w = Math.round(watts);
  if (picked && table[picked] === w) return picked;
  return PRESETS.find((p) => table[p.id] === w)?.id ?? null;
}
