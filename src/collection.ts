// dev.178 · Colección de Steam por app: cada juego que una app añade por el enlace (Forgeinator) entra en su colección
// («Forgeinator»), creada si falta. Así TabMaster (u otra pestaña con filtro de colección) puede mostrarlos aparte de «Non-Steam».
// API comprobada en la Ally (Steam dic-2026): collectionStore.NewUnsavedCollection / userCollections, colección.AsDragDropCollection().AddApps / Save.

interface Coll {
  id: string;
  displayName: string;
  apps?: { has(appid: number): boolean };
  AsDragDropCollection?: () => { AddApps(overviews: unknown[]): unknown };
  AddApps?: (overviews: unknown[]) => unknown;
  Save: () => unknown;
}
interface CollHost {
  collectionStore?: { userCollections?: Coll[]; NewUnsavedCollection?: (name: string, filter: unknown, apps: unknown[]) => Coll };
  appStore?: { GetAppOverviewByAppID?: (appid: number) => unknown };
}

/** Puro (probado): nombre válido de colección, o null si no hay que meter el juego en ninguna. */
export function collectionName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const n = raw.trim();
  return n && n.length <= 60 ? n : null;
}

export function findCollection(host: CollHost, name: string): Coll | null {
  const n = name.trim().toLowerCase();
  return (host.collectionStore?.userCollections ?? []).find((c) => typeof c?.displayName === "string" && c.displayName.trim().toLowerCase() === n) ?? null;
}

/** Mete los atajos en la colección (la crea si falta). Devuelve cuántos entraron nuevos. Nunca lanza. */
export async function addToCollection(name: string, appids: number[], host: CollHost = window as unknown as CollHost): Promise<{ ok: boolean; added: number; created: boolean; error?: string }> {
  try {
    const cs = host.collectionStore;
    const ov = host.appStore?.GetAppOverviewByAppID;
    if (!cs || !ov) return { ok: false, added: 0, created: false, error: "Steam sin colecciones" };
    let coll = findCollection(host, name);
    let created = false;
    if (!coll) {
      if (!cs.NewUnsavedCollection) return { ok: false, added: 0, created: false, error: "Steam no deja crear colecciones" };
      coll = cs.NewUnsavedCollection(name, undefined, []);
      await coll.Save();
      created = true;
      coll = findCollection(host, name) ?? coll;
    }
    const overviews = [...new Set(appids)]
      .filter((id) => !coll!.apps?.has(id))
      .map((id) => ov.call(host.appStore, id))
      .filter((o) => !!o);
    if (overviews.length) {
      const dd = coll.AsDragDropCollection ? coll.AsDragDropCollection() : coll;
      if (!dd.AddApps) return { ok: false, added: 0, created, error: "la colección no admite añadir" };
      dd.AddApps(overviews);
      await coll.Save();
    }
    return { ok: true, added: overviews.length, created };
  } catch (e) {
    return { ok: false, added: 0, created: false, error: String(e) };
  }
}

/** Agrupa las peticiones seguidas («Añadir todos» manda decenas): un solo guardado por colección tras `ms` de calma. */
export function collectionQueue(save: typeof addToCollection = addToCollection, ms = 1200,
  later: (fn: () => void, ms: number) => unknown = (fn, t) => window.setTimeout(fn, t),
  cancel: (h: unknown) => void = (h) => window.clearTimeout(h as number),
  log: (m: string) => void = () => undefined) {
  const pending = new Map<string, Set<number>>();
  let timer: unknown = null;
  const flush = async (): Promise<void> => {
    timer = null;
    const jobs = [...pending.entries()];
    pending.clear();
    for (const [name, ids] of jobs) {
      const r = await save(name, [...ids]);
      log(`colección «${name}»: ${r.ok ? `${r.added} nuevo(s)${r.created ? " (creada)" : ""}` : `falló: ${r.error}`}`);
    }
  };
  return {
    add(name: string, appid: number): void {
      if (!pending.has(name)) pending.set(name, new Set());
      pending.get(name)!.add(appid);
      if (timer !== null) cancel(timer);
      timer = later(() => { void flush(); }, ms);
    },
    flush,
  };
}
