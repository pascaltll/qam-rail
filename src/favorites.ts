// Canciones favoritas de las bandas sonoras y el modo «solo favoritas» del álbum que suena.
// Steam solo deja moverse dentro del álbum en curso (siguiente / anterior): por eso el modo es por álbum.
import { crumb } from "./crumbs";
import { PLAYING, jumpToTrack, music, musicState, musicSubscribe } from "./music";

export interface Fav { appid: number; track: number; name: string; seconds: number }
const KEY = "qam-rail:music-favs";
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const favSubscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function favorites(): Fav[] {
  try {
    const l = JSON.parse(window.localStorage?.getItem(KEY) ?? "[]") as Fav[];
    return Array.isArray(l) ? l.filter((x) => Number.isInteger(x?.appid) && Number.isInteger(x?.track)) : [];
  } catch { return []; }
}
const save = (l: Fav[]) => { try { window.localStorage?.setItem(KEY, JSON.stringify(l)); } catch { crumb("favoritas: no pude guardar"); } emit(); };
export const isFavorite = (appid: number, track: number) => favorites().some((f) => f.appid === appid && f.track === track);

/** Marca o desmarca. Devuelve true si quedó marcada. */
export function toggleFavorite(f: Fav): boolean {
  const l = favorites();
  const rest = l.filter((x) => !(x.appid === f.appid && x.track === f.track));
  const added = rest.length === l.length;
  save(added ? [...rest, f].sort((a, b) => a.appid - b.appid || a.track - b.track) : rest);
  crumb(`favoritas: ${added ? "añadida" : "quitada"} ${f.appid}/${f.track + 1}`);
  return added;
}

/** Puro (probado): a qué favorita ir si la pista actual no lo es; respeta si ibas hacia atrás. `null` = quedarse. */
export function favoriteTarget(tracks: number[], at: number, before: number | null): number | null {
  if (!tracks.length || tracks.includes(at)) return null;
  const sorted = [...tracks].sort((a, b) => a - b);
  const back = before !== null && at === before - 1;
  if (back) return [...sorted].reverse().find((t) => t < at) ?? sorted[sorted.length - 1];
  return sorted.find((t) => t > at) ?? sorted[0];
}

let only: number | null = null;   // álbum en modo «solo favoritas»
export const onlyFavorites = () => only;

let last: { appid: number; track: number } | null = null;
let jumping = false;
function follow(): void {
  const s = musicState();
  if (!s || s.status !== PLAYING) return;
  const before = last && last.appid === s.appid ? last.track : null;
  const changed = !last || last.appid !== s.appid || last.track !== s.track;
  last = { appid: s.appid, track: s.track };
  if (only === null || jumping || !changed) return;
  if (s.appid !== only) { only = null; emit(); return; }          // cambiaste de álbum: se apaga
  const target = favoriteTarget(favorites().filter((f) => f.appid === only).map((f) => f.track), s.track, before);
  if (target === null) return;
  jumping = true;
  crumb(`favoritas: salto de la ${s.track + 1} a la ${target + 1}`);
  void jumpToTrack(target, (d) => (d > 0 ? music.next() : music.prev()), () => musicState()?.track ?? null)
    .then((ok) => { if (!ok) { only = null; crumb("favoritas: no pude saltar, modo apagado"); } })
    .finally(() => { jumping = false; last = { appid: s.appid, track: musicState()?.track ?? s.track }; emit(); });
}
let unsubscribe: (() => void) | null = null;
export function setOnlyFavorites(appid: number | null): void {
  only = appid;
  crumb(`favoritas: modo ${appid === null ? "apagado" : `solo favoritas de ${appid}`}`);
  if (appid !== null) {
    if (!unsubscribe) unsubscribe = musicSubscribe(follow);
    if (music.available() && musicState()?.shuffle) music.shuffle(false);
    last = null;
    follow();
  } else if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  emit();
}
