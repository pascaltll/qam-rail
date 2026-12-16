// Lógica pura de las páginas de Forge (probada en tests/forge.test.ts).
import { toGame, type ForgeCard, type SelectorGame, type SelectorStore } from "./selectorModel";
export interface Release { tag: string; date: string; prerelease: boolean; installed: boolean; newer: boolean; linux: number; windows: number }
export interface Job { job: string; id: string; tag: string; state: "queued" | "downloading" | "installing" | "done" | "error"; progress: number; message: string }

export const isActive = (j: Job | undefined): boolean => !!j && (j.state === "queued" || j.state === "downloading" || j.state === "installing");

/** El trabajo más reciente de ese juego. */
export const jobFor = (jobs: Job[] | undefined, id: string): Job | undefined => (jobs ?? []).filter((j) => j.id === id).slice(-1)[0];

export function jobText(j: Job): string {
  if (j.state === "done") return `${j.tag} instalada`;
  if (j.state === "error") return `No se instaló ${j.tag}: ${j.message}`;
  if (j.state === "installing") return `Instalando ${j.tag}…`;
  return `Descargando ${j.tag} · ${Math.round(j.progress * 100)} %`;
}

/** Lo que dice cada fila a la derecha. */
export const releaseText = (r: Release): string =>
  [r.installed ? "instalada" : r.newer ? "nueva" : "", r.prerelease ? "previa" : "", r.linux ? "" : "solo en la app", r.date].filter(Boolean).join(" · ");

/** Los juegos de la ficha, con las carátulas de Steam; los de versión nueva primero y luego por nombre. */
export function forgeShelf(store: SelectorStore | undefined, cards: ForgeCard[], join: (g: SelectorGame[], c: ForgeCard[]) => SelectorGame[]): SelectorGame[] {
  const by = new Map((store?.allApps ?? []).map((a) => [(a.appid ?? 0) >>> 0, a]));
  const games: SelectorGame[] = cards.map((c) => {
    const a = by.get(c.appid >>> 0);
    return a ? toGame(a, store!) : null;
  }).filter((g): g is SelectorGame => !!g);
  return join(games, cards).sort((x, y) => Number(!!y.forge?.available_version) - Number(!!x.forge?.available_version) || x.name.localeCompare(y.name));
}

interface Node { type?: unknown; key?: unknown; props?: { children?: unknown; route?: string; [k: string]: unknown } }

/** Copia la opción de `after` con otros datos y la pone justo detrás, donde esté. Devuelve si la puso. Puro (probado). */
export function insertAfterRoute(tree: unknown, after: string, extra: { route: string; label: string; icon: unknown }, depth = 0): boolean {
  if (!tree || typeof tree !== "object" || depth > 12) return false;
  if (Array.isArray(tree)) {
    // Se cambia la propia lista (Steam mete las opciones en una lista dentro de otra).
    const list = tree as Node[];
    if (list.some((k) => k?.props?.route === extra.route)) return true;
    const at = list.findIndex((k) => k?.props?.route === after);
    if (at < 0) return list.some((k) => insertAfterRoute(k, after, extra, depth + 1));
    list.splice(at + 1, 0, { ...list[at], key: extra.route, props: { ...list[at].props, ...extra } });
    return true;
  }
  return insertAfterRoute((tree as Node).props?.children, after, extra, depth + 1);
}
