import { describe, expect, it, vi } from "vitest";
import { addToCollection, collectionName, collectionQueue } from "../src/collection";

function steam(existing: Array<{ name: string; apps: number[] }> = []) {
  const colls: any[] = [];
  const mk = (name: string, apps: number[]) => {
    const set = new Set(apps);
    const c: any = { id: `uc-${name}`, displayName: name, apps: set, saves: 0,
      Save: vi.fn(async () => { c.saves++; if (!colls.includes(c)) colls.push(c); }),
      AsDragDropCollection: () => ({ AddApps: (ovs: Array<{ appid: number }>) => ovs.forEach((o) => set.add(o.appid)) }) };
    return c;
  };
  existing.forEach((e) => colls.push(mk(e.name, e.apps)));
  return { colls, host: { collectionStore: { userCollections: colls, NewUnsavedCollection: vi.fn((n: string, _f: unknown, a: number[]) => mk(n, a)) },
    appStore: { GetAppOverviewByAppID: (id: number) => (id === 404 ? null : { appid: id }) } } };
}

describe("colección de Steam", () => {
  it("nombre válido o ninguno", () => {
    expect(collectionName(" Forgeinator ")).toBe("Forgeinator");
    expect(collectionName("")).toBeNull();
    expect(collectionName(null)).toBeNull();
    expect(collectionName("x".repeat(61))).toBeNull();
  });
  it("la crea si falta y mete los juegos (sin repetir ni los que Steam no conoce)", async () => {
    const { host, colls } = steam();
    const r = await addToCollection("Forgeinator", [1, 2, 2, 404], host as never);
    expect(r).toEqual({ ok: true, added: 2, created: true });
    expect([...colls[0].apps]).toEqual([1, 2]);
  });
  it("usa la existente (sin distinguir mayúsculas) y no guarda si no hay nada nuevo", async () => {
    const { host, colls } = steam([{ name: "forgeinator", apps: [1] }]);
    expect(await addToCollection("Forgeinator", [1], host as never)).toEqual({ ok: true, added: 0, created: false });
    expect(colls[0].saves).toBe(0);
    expect((await addToCollection("Forgeinator", [5], host as never)).added).toBe(1);
    expect(colls).toHaveLength(1);
  });
  it("sin API de Steam no lanza", async () => {
    expect((await addToCollection("F", [1], {} as never)).ok).toBe(false);
  });
  it("la cola agrupa «Añadir todos» en un solo guardado", async () => {
    const save = vi.fn(async () => ({ ok: true, added: 3, created: false }));
    let fire: (() => void) | null = null;
    const q = collectionQueue(save, 1000, (fn) => { fire = fn; return 1; }, () => undefined);
    q.add("Forgeinator", 1); q.add("Forgeinator", 2); q.add("Forgeinator", 1);
    fire!();
    await Promise.resolve(); await Promise.resolve();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("Forgeinator", [1, 2]);
  });
});

import { searchStore } from "../src/deckyStore";
describe("buscador de la tienda de Decky", () => {
  const P = (name: string, description = "", author = "", tags: string[] = []) => ({ id: name, name, author, description, tags, image: null, versions: [] });
  const list = [P("CSS Loader", "temas para la biblioteca", "DeckThemes"), P("TabMaster", "Customize library tabs", "Travis"), P("Animation Changer", "cambia la animación de inicio")];
  it("vacío: todo; sin distinguir mayúsculas ni acentos; el nombre manda", () => {
    expect(searchStore(list, "  ")).toHaveLength(3);
    expect(searchStore(list, "TAB").map((p) => p.name)).toEqual(["TabMaster"]);
    expect(searchStore(list, "animacion").map((p) => p.name)).toEqual(["Animation Changer"]);
    expect(searchStore(list, "library").map((p) => p.name)).toEqual(["TabMaster", "CSS Loader"].filter((n) => n === "TabMaster"));
    expect(searchStore(list, "biblioteca temas").map((p) => p.name)).toEqual(["CSS Loader"]);
    expect(searchStore(list, "nada")).toEqual([]);
  });
});
