// Datos del selector de Inicio. Puro y probado: no toca Steam.
export interface SelectorGame { forge?: ForgeCard; steam?: boolean; id: number; name: string; gameid: string; installed: boolean; minutes: number; last: number; covers: string[]; heroes: string[] }
interface RawApp {
  appid?: number; app_type?: number; display_name?: string; gameid?: string; installed?: boolean;
  minutes_playtime_forever?: number; rt_last_time_played?: number; library_capsule_filename?: string;
}
export interface SelectorStore {
  allApps: RawApp[];
  GetCustomVerticalCapsuleURLs?: (a: RawApp) => string[] | undefined;
  GetVerticalCapsuleURLForApp?: (a: RawApp) => string | undefined;
  GetCustomHeroImageURLs?: (a: RawApp) => string[] | undefined;
}
/** Ficha que publica Forgeinator (ver docs/integracion-forgeinator.md). */
export interface ForgeCard { appid: number; title: string; variant: string; kind: string; installed_version: string; state: string; key?: string; available_version?: string }

/** No son juegos: no salen en el Inicio (se abren desde Apps). Puro (probado). */
export const isTool = (name: string): boolean => /^(qam benchmark|forgeinator\b.*|recomp hub\b.*)$/i.test(name.trim());

/** Junta los juegos de Steam con la ficha de Forgeinator: nombre limpio y sus datos. */
export function withForge(games: SelectorGame[], cards: ForgeCard[] | undefined): SelectorGame[] {
  if (!cards?.length) return games;
  const by = new Map(cards.map((c) => [c.appid >>> 0, c]));
  return games.map((g) => { const c = by.get(g.id >>> 0); return c ? { ...g, name: c.title, forge: c } : g; });
}

/** La línea pequeña de un juego de Forge: variante · tipo · versión. */
export function forgeText(c: ForgeCard | undefined): string {
  if (!c) return "";
  const tag = (v: string | undefined) => (v && v.length <= 14 ? (/^\d/.test(v) ? `v${v}` : v) : "");
  const next = c.available_version ? `hay ${tag(c.available_version) || "versión nueva"}` : "";
  return [c.variant, c.kind, tag(c.installed_version), next].filter(Boolean).join(" · ");
}

/** Siguiente puesto, en círculo. */
export const wrapAt = (at: number, d: number, total: number): number => (total > 0 ? (((at + d) % total) + total) % total : 0);
/** Distancia con signo por el camino corto del círculo. */
export function ringOffset(i: number, at: number, total: number): number {
  const o = wrapAt(i, -at, total);
  return o > total / 2 ? o - total : o;
}

export interface SheetAction { id: "more" | "play" | "page" | "favorite" | "controller" | "properties" | "uninstall" | "versions" | "forge"; label: string; forge?: boolean; wide?: boolean }

/** Acciones de la hoja de un juego, en orden. Desinstalar solo en juegos de Steam instalados (los accesos se gestionan en su app). Puro (probado). */
export function sheetActions(g: SelectorGame, favorite: boolean): SheetAction[] {
  const out: SheetAction[] = [
    { id: "play", label: g.installed ? "Jugar" : "Instalar" },
    { id: "page", label: "Ficha" },
    { id: "favorite", label: favorite ? "Quitar de favoritos" : "Favorito" },
    { id: "properties", label: "Propiedades" },
  ];
  if (g.installed) out.push({ id: "controller", label: "Mando" });
  if (g.installed && g.steam) out.push({ id: "uninstall", label: "Desinstalar…" });
  // El menú original de Steam, con todo lo suyo y lo que añaden otros plugins.
  out.push({ id: "more", label: "Todas las opciones de Steam…", wide: true });
  if (g.forge?.key) out.push({ id: "versions", label: "Versiones", forge: true }, { id: "forge", label: "Gestionar en Forgeinator", forge: true });
  return out;
}

const GAME = 1, SHORTCUT = 1073741824;
const list = (v: Array<string | undefined>): string[] => v.filter((x): x is string => !!x);

/** Un juego de Steam (o acceso) como lo usan el Inicio y Forge. */
export function toGame(a: RawApp, store: SelectorStore): SelectorGame {
  const id = a.appid as number;
  return {
    id, name: a.display_name ?? "", gameid: a.gameid ?? String(id), installed: !!a.installed, steam: a.app_type === GAME,
    minutes: a.minutes_playtime_forever ?? 0, last: a.rt_last_time_played ?? 0,
    covers: list([...(store.GetCustomVerticalCapsuleURLs?.(a) ?? []), a.library_capsule_filename ? `/assets/${id}/${a.library_capsule_filename}` : undefined, store.GetVerticalCapsuleURLForApp?.(a)]),
    heroes: list([...(store.GetCustomHeroImageURLs?.(a) ?? []), `/assets/${id}/library_hero.jpg`, `https://shared.steamstatic.com/store_item_assets/steam/apps/${id}/library_hero.jpg`]),
  };
}

export function recentGames(store: SelectorStore | undefined, max = 15): SelectorGame[] {
  if (!store?.allApps) return [];
  return store.allApps
    .filter((a) => (a.app_type === GAME || a.app_type === SHORTCUT) && (a.rt_last_time_played ?? 0) > 0 && !!a.appid && !isTool(a.display_name ?? ""))
    .sort((a, b) => (b.rt_last_time_played ?? 0) - (a.rt_last_time_played ?? 0))
    .slice(0, max)
    .map((a) => toGame(a, store));
}

export function playedText(g: Pick<SelectorGame, "minutes" | "last">, now = Date.now()): string {
  const out: string[] = [];
  if (g.minutes >= 60) {
    const h = Math.round(g.minutes / 6) / 10;
    out.push(h === 1 ? "1 hora jugada" : `${String(h).replace(".", ",")} horas jugadas`);   // «1 horas» sonaba mal
  }
  else if (g.minutes > 0) out.push(`${g.minutes} min jugados`);
  if (g.last) {
    const day = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const ago = Math.round((day(now) - day(g.last * 1000)) / 86400000);
    out.push(ago <= 0 ? "última vez hoy" : ago === 1 ? "última vez ayer" : `última vez hace ${ago} días`);
  }
  return out.join(" · ");
}

/** Sitio de cada foto según su distancia a la elegida. Solo transformación y opacidad: es lo que se anima. */
export function placeOf(offset: number): { x: number; y: number; scale: number; rot: number; opacity: number } {
  const d = Math.min(Math.abs(offset), 3), s = Math.sign(offset);
  const x = [0, 232, 378, 500][d], y = [0, 62, 72, 80][d], scale = [1, 0.58, 0.44, 0.36][d], rot = [0, 2, 3, 4][d], opacity = [1, 1, 0.85, 0][d];
  return { x: s * x, y, scale, rot: s * rot, opacity };
}
