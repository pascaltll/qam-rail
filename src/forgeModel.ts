// Lógica pura de las páginas de Forge (probada en tests/forge.test.ts).
import { toGame, type ForgeCard, type SelectorGame, type SelectorStore } from "./selectorModel";
export interface Release { tag: string; date: string; prerelease: boolean; installed: boolean; newer: boolean; linux: number; windows: number }
export interface Job { job: string; id: string; title?: string; tag: string; state: "queued" | "downloading" | "installing" | "done" | "error"; progress: number; message: string }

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

export interface Saved { source: "app" | "service"; title: string; version: string; state: string; size: number; added: number; error: string }
export interface Row { id: string; appid: number; key: string; title: string; text: string; progress: number | null; kind: "active" | "error" | "update" | "done" }

const mb = (n: number): string => (n <= 0 ? "" : n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(".", ",")} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);

/** Las filas del bloque Forge en Descargas: lo que baja, lo que falló, las actualizaciones y lo terminado hoy. Puro (probado). */
export function downloadRows(saved: Saved[], jobs: Job[], cards: ForgeCard[], now: number): Row[] {
  const byKey = new Map(cards.filter((c) => c.key).map((c) => [c.key!.split(":")[1], c]));
  const byTitle = new Map(cards.map((c) => [c.title.toLowerCase(), c]));
  const row = (id: string, c: ForgeCard | undefined, title: string, text: string, kind: Row["kind"], progress: number | null = null): Row =>
    ({ id, appid: c?.appid ?? 0, key: c?.key ?? "", title: c?.title ?? title, text, kind, progress });
  const out: Row[] = [];
  const live = jobs.filter((j) => isActive(j) || j.state === "error");
  for (const j of live) {
    const card = byKey.get(j.id);
    const r = row(j.job, card, j.title || j.id, jobText(j), j.state === "error" ? "error" : "active", j.state === "downloading" ? j.progress : null);
    out.push(card ? r : { ...r, key: `new:${j.id}` });          // juego que aún no está instalado: su fila lleva a la página de instalar
  }
  const busy = new Set(out.map((r) => r.title.toLowerCase()));
  const done: Row[] = [];
  saved.forEach((d, i) => {
    const c = byTitle.get(d.title.toLowerCase());
    const title = c?.title ?? d.title;
    if (busy.has(title.toLowerCase())) return;
    const what = [d.version, mb(d.size)].filter(Boolean).join(" · ");
    const id = `${d.source}-${i}`;
    // Las del servicio en marcha ya salen como trabajo, con su progreso.
    if ((d.state === "active" || d.state === "queued") && d.source === "app") out.push(row(id, c, title, `${d.state === "queued" ? "En cola" : "Descargando"} en Forgeinator · ${what}`, "active"));
    else if (d.state === "paused" && d.source === "app") out.push(row(id, c, title, `En pausa · ${what}`, "active"));
    else if (d.state === "error") out.push(row(id, c, title, `Falló la descarga · ${d.error || what}`, "error"));
    else if (d.state === "done" && now - d.added < 86400) done.push(row(id, c, title, `${c && d.version && c.installed_version === d.version ? "Instalada" : "Descargada"} · ${what}`, "done"));
  });
  for (const c of cards) {
    if (c.available_version && c.key && !busy.has(c.title.toLowerCase())) out.push(row(`u-${c.key}`, c, c.title, `Hay ${c.available_version} · tienes ${c.installed_version || "otra"}`, "update"));
  }
  return [...out, ...done.reverse().slice(0, 3)];
}

/** Pone `block` como primera sección de la lista de Descargas (la lista cuyos elementos llevan `eSection`). Puro (probado). */
export function insertBeforeSections(tree: unknown, block: { key: string }, depth = 0): boolean {
  if (!tree || typeof tree !== "object" || depth > 16) return false;
  if (Array.isArray(tree)) {
    if (tree.some((k) => (k as { key?: unknown })?.key === block.key)) return true;
    // La cabecera (descarga en curso) también lleva una sección: la lista es la que tiene varias.
    if (tree.filter((k) => (k as { props?: Record<string, unknown> })?.props?.eSection !== undefined).length > 1) { tree.unshift(block); return true; }
    return tree.some((k) => insertBeforeSections(k, block, depth + 1));
  }
  return insertBeforeSections((tree as { props?: { children?: unknown } }).props?.children, block, depth + 1);
}

export interface CatalogGame { id: string; name: string; platform: string; repo: string; notes: string; installed: boolean; lid: string; version: string; ports?: Port[] }
/** Uno de los proyectos de un juego que tiene varios. */
export interface Port extends CatalogGame { port: string; about: string }
export type SectionKey = "recomendado" | "consola" | "sin" | "otros";
export interface Section { key: SectionKey; items: Port[] }
export const SECTION_NAME: Record<SectionKey, string> = { recomendado: "Recomendado", consola: "También en tu consola", sin: "Sin comprobar", otros: "Otros aparatos y mods" };
/** Apartados a pintar: «otros» empieza plegado, salvo que no haya nada más. */
export function visibleSections(sections: Section[], others: boolean): { key: SectionKey; title: string; items: Port[]; folded: boolean }[] {
  const only = sections.every((s) => s.key === "otros");
  return sections.map((s) => {
    const folded = s.key === "otros" && !others && !only;
    return { key: s.key, title: SECTION_NAME[s.key], items: folded ? [] : s.items, folded };
  });
}
/** Texto de la derecha en la lista de Explorar. */
export const exploreSide = (g: CatalogGame, withPlatform: boolean): string =>
  [withPlatform ? g.platform : "", g.ports?.length ? `${g.ports.length} proyectos` : "", g.installed ? "instalado" : ""].filter(Boolean).join(" · ");

/** Lo que se puede hacer con un juego del catálogo. Instalado: ver versiones o gestionarlo; si no, instalarlo. Puro (probado). */
export function gameActions(g: CatalogGame): { id: "versions" | "app" | "new"; label: string; key: string }[] {
  if (g.installed && g.lid) return [{ id: "versions", label: "Versiones", key: `forgeinator:${g.lid}` }, { id: "app", label: "Gestionar en la app", key: `forgeinator:${g.lid}` }];
  return [{ id: "new", label: "Instalar", key: g.id }, { id: "app", label: "Abrir en Forgeinator", key: `forgeinator:cat:${g.id}` }];
}

export interface Plan {
  ok: boolean; error?: string; name?: string; platform?: string; repo?: string; installed?: boolean; why_app?: string; occupied?: boolean;
  need?: boolean; need_line?: string; copy?: string; copy_name?: string; tag?: string; size?: number; free?: number; lid?: string;
  versions?: { tag: string; date: string; prerelease: boolean }[];
}
export interface Copy { v: "si" | "duda" | "no"; why: string; path: string; name: string; size: number }
export type NextStep = "loading" | "done" | "wait" | "app" | "copy" | "install";

/** Qué hace el botón principal: siempre lo siguiente que falta. Puro (probado). */
export function nextStep(p: Plan | null, job: Job | undefined): NextStep {
  if (isActive(job)) return "wait";
  if (!p) return "loading";
  if (p.installed || job?.state === "done") return "done";
  if (!p.ok || p.why_app || p.occupied) return "app";
  return p.need && !p.copy ? "copy" : "install";
}

export const copyText = (c: Copy): string => `${mb(c.size)} · ${c.v === "si" ? "comprobado ✓" : c.v === "duda" ? "sin comprobar" : c.why}`;

/** Lo que dice el paso «Tu copia». `found` = null mientras se busca. */
export function copyStep(p: Plan, found: Copy[] | null): string {
  if (!p.need) return "Este juego no pide ningún archivo tuyo";
  if (p.copy) return p.copy_name ?? "";
  if (!found) return "Buscando en tus carpetas…";
  const usable = found.filter((c) => c.v !== "no").length;
  if (usable) return usable === 1 ? `Encontré ${found.find((c) => c.v !== "no")!.name}: confírmalo` : `${usable} archivos posibles: elige cuál`;
  return p.need_line || "No encontré ningún archivo de este juego";
}

export const sizeText = (p: Plan): string => [p.size ? `Ocupa ${mb(p.size)}` : "", p.free ? `quedan ${mb(p.free)} libres` : ""].filter(Boolean).join(" · ");
