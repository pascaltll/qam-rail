// Tipo de juego (Simple / Medio / Exigente / App): adapta el panel y marca qué potencia se sugiere (powerPresets).
import { KIND_MODE, activeHomeMode, kindOfMode, loadHomeModes, saveHomeModes } from "./homeModes";

export type GameKind = "simple" | "medio" | "exigente" | "app";
export const KINDS: Array<{ id: GameKind; label: string; hint: string; icon: string }> = [
  { id: "simple", label: "Simple", hint: "2D, indies, retro", icon: "M5 19c0-8 5-13 14-14 0 9-5 14-14 14zM5 19l7-7" },
  { id: "medio", label: "Medio", hint: "3D moderado", icon: "M13 3L5 14h6l-1 7 8-11h-6z" },
  { id: "exigente", label: "Exigente", hint: "3D pesado, mundo abierto", icon: "M12 3c4 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2-6 6-10z" },
  // No es un juego: navegador, YouTube/MiniTube, música, lanzador de juegos. Inicio se queda como el escritorio.
  { id: "app", label: "App", hint: "navegador, YouTube, música, lanzador", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
];

/** Puro (probado): la opción de FPS disponible más cercana a la meta (sin contar «sin límite» = 0). */
export function nearestFps(options: number[], target: number): number | null {
  const o = options.filter((x) => x > 0);
  if (!o.length) return null;
  return o.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) || (Math.abs(b - target) === Math.abs(a - target) && b > a) ? b : a));
}

// El TIPO se guarda en los modos de Inicio (una sola elección por juego: decide el kit de plugins, el preset y la
// clave de las pruebas). Aquí solo queda «Ahorrar batería». Lo elegido en 0.36 (clave antigua) se adopta una vez.
/**
 * Puro (probado): refresco de pantalla que permite una meta de FPS que Steam no ofrece. Steam solo deja limitar a
 * divisores del refresco (a 120 Hz: 30, 60, 120 — medido en el Ally): para 40 FPS hay que poner la pantalla a 80 Hz.
 */
export function hzFor(target: number, hzMin: number, hzMax: number): number | null {
  for (const m of [2, 3, 1, 4]) { const hz = target * m; if (hz >= hzMin && hz <= hzMax) return hz; }
  return null;
}

const LS = "qam-rail:gamekind";
type Store = Record<string, { kind?: GameKind }>;
const read = (): Store => { try { return JSON.parse(window.localStorage?.getItem(LS) ?? "{}") ?? {}; } catch { return {}; } };
const write = (s: Store) => { try { window.localStorage?.setItem(LS, JSON.stringify(s)); } catch { /* nada */ } };

/** El tipo de este juego: el elegido; si no, por el nombre (emuladores → simple) o medio. */
export function kindOf(key: string, name = ""): GameKind {
  const hm = loadHomeModes();
  const old = read();
  if (!hm.perGame[key] && old[key]?.kind) { // migración de 0.36
    const k = old[key].kind as GameKind;
    saveHomeModes({ ...hm, perGame: { ...hm.perGame, [key]: KIND_MODE[k] } });
    delete old[key].kind; write(old);
    return k;
  }
  return kindOfMode(activeHomeMode(hm, { key, name }, false));
}
/** ¿Lo eligió el usuario (o es el valor por defecto)? */
export const kindChosen = (key: string): boolean => !!loadHomeModes().perGame[key];
export function setKind(key: string, kind: GameKind): void {
  const hm = loadHomeModes();
  saveHomeModes({ ...hm, perGame: { ...hm.perGame, [key]: KIND_MODE[kind] } });
}
