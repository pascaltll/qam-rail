import { describe, expect, it } from "vitest";
import { exploreSide, visibleSections, copyStep, nextStep, downloadRows, gameActions, insertBeforeSections, insertAfterRoute, isActive, jobFor, jobText, releaseText, type Job } from "../src/forgeModel";

const j = (state: Job["state"], extra: Partial<Job> = {}): Job => ({ job: "g1", id: "a", tag: "v2", state, progress: 0.42, message: "", ...extra });

describe("instalar desde la página", () => {
  it("el último trabajo de ese juego", () => {
    expect(jobFor([j("error"), j("done", { job: "g2" }), j("done", { id: "b", job: "g3" })], "a")?.job).toBe("g2");
    expect(jobFor(undefined, "a")).toBeUndefined();
  });
  it("texto y estado", () => {
    expect(jobText(j("downloading"))).toBe("Descargando v2 · 42 %");
    expect(jobText(j("error", { message: "el juego está abierto" }))).toBe("No se instaló v2: el juego está abierto");
    expect([isActive(j("installing")), isActive(j("done")), isActive(undefined)]).toEqual([true, false, false]);
  });
  it("avisa de lo que no se puede instalar aquí", () => {
    const r = { tag: "v1", date: "2026-11-01", prerelease: false, installed: false, newer: true, linux: 0, windows: 1 };
    expect(releaseText(r)).toBe("nueva · solo en la app · 2026-11-01");
  });
});

describe("entrada Forge en el menú de Steam", () => {
  const item = (route: string) => ({ key: route, props: { route, label: route, active: false } });
  const extra = { route: "/forge", label: "Forge", icon: null };
  it("va justo debajo de Biblioteca, sin duplicarse", () => {
    const tree = { props: { children: [{ props: { children: [[item("/home"), item("/library"), item("/store")], { props: {} }] } }] } };
    expect(insertAfterRoute(tree, "/library", extra)).toBe(true);
    insertAfterRoute(tree, "/library", extra);
    const kids = tree.props.children[0].props.children[0] as ReturnType<typeof item>[];
    expect(kids.map((k) => k.props.route)).toEqual(["/home", "/library", "/forge", "/store"]);
    expect(kids[2].props.label).toBe("Forge");
  });
  it("si no encuentra Biblioteca no toca nada", () => {
    const kids = [item("/home")];
    expect(insertAfterRoute({ props: { children: kids } }, "/library", extra)).toBe(false);
    expect(kids.length).toBe(1);
  });
});

describe("bloque de Forge en las Descargas de Steam", () => {
  const card = { appid: 7, title: "Juego", variant: "", kind: "port", installed_version: "v1", available_version: "", state: "ready", key: "forgeinator:a" };
  const saved = (extra: object) => ({ source: "app" as const, title: "Juego", version: "v1", state: "done", size: 5e6, added: 1000, error: "", ...extra });
  it("sin nada no hay filas", () => expect(downloadRows([], [], [card], 2000)).toEqual([]));
  it("el trabajo en marcha manda sobre lo guardado", () => {
    const rows = downloadRows([saved({ source: "service", state: "active" })], [{ job: "g1", id: "a", tag: "v2", state: "downloading", progress: 0.5, message: "" }], [card], 2000);
    expect(rows.map((r) => [r.kind, r.title, r.progress])).toEqual([["active", "Juego", 0.5]]);
  });
  it("actualización disponible y lo terminado hoy; lo viejo no", () => {
    const rows = downloadRows([saved({}), saved({ title: "Otro", added: -100000 })], [], [{ ...card, available_version: "v2" }], 2000);
    expect(rows.map((r) => [r.kind, r.text])).toEqual([["update", "Hay v2 · tienes v1"], ["done", "Instalada · v1 · 5 MB"]]);
  });
});

describe("sección dentro de la lista de Steam", () => {
  it("va la primera y no se repite", () => {
    const list: unknown[] = [{ props: { eSection: 1 } }, { props: { eSection: 2 } }];
    const header = [{ props: { eSection: 0 } }];
    const tree = { props: { children: [{ props: { children: header } }, false, { props: { children: [{ props: {} }, { props: { children: list } }] } }] } };
    expect(insertBeforeSections(tree, { key: "f" })).toBe(true);
    insertBeforeSections(tree, { key: "f" });
    expect([header.length, list.length, (list[0] as { key: string }).key]).toEqual([1, 3, "f"]);
    expect(insertBeforeSections({ props: { children: [] } }, { key: "f" })).toBe(false);
  });
});

describe("juego del catálogo", () => {
  const g = { id: "cat-a", name: "A", platform: "NES", repo: "u/a", notes: "", installed: false, lid: "", version: "" };
  it("sin instalar: instalar aquí o abrir la app", () => expect(gameActions(g).map((x) => [x.id, x.key])).toEqual([["new", "cat-a"], ["app", "forgeinator:cat:cat-a"]]));
  it("instalado: versiones primero", () => expect(gameActions({ ...g, installed: true, lid: "a" }).map((x) => [x.id, x.key])).toEqual([["versions", "forgeinator:a"], ["app", "forgeinator:a"]]));
});

describe("instalar un juego nuevo", () => {
  const p = { ok: true, need: true, copy: "", why_app: "", installed: false };
  const c = (v: "si" | "duda" | "no", name: string) => ({ v, why: "", path: name, name, size: 5e6 });
  it("el botón hace siempre lo siguiente que falta", () => {
    const j = { job: "g1", id: "a", tag: "v1", state: "downloading" as const, progress: 0, message: "" };
    expect([nextStep(null, undefined), nextStep(p, undefined), nextStep({ ...p, copy: "/x" }, undefined), nextStep({ ...p, why_app: "varios discos" }, undefined),
      nextStep(p, j), nextStep(p, { ...j, state: "done" })]).toEqual(["loading", "copy", "install", "app", "wait", "done"]);
  });
  it("lo que dice el paso de tu copia", () => {
    expect(copyStep(p, null)).toBe("Buscando en tus carpetas…");
    expect(copyStep(p, [c("duda", "a.iso"), c("no", "b.iso")])).toBe("Encontré a.iso: confírmalo");
    expect(copyStep({ ...p, need_line: "Un .z64" }, [c("no", "b")])).toBe("Un .z64");
    expect(copyStep({ ...p, need: false }, null)).toContain("no pide");
  });
});

describe("fila de una instalación nueva", () => {
  it("lleva a la página de instalar y usa su nombre", () => {
    const rows = downloadRows([], [{ job: "g1", id: "cat-a", title: "Nuevo", tag: "v1", state: "downloading", progress: 0.2, message: "" }], [], 0);
    expect([rows[0].key, rows[0].title]).toEqual(["new:cat-a", "Nuevo"]);
  });
});

describe("Explorar por juego", () => {
  it("dice cuántos proyectos hay", () => {
    const g = { id: "a", name: "Z", platform: "Nintendo 64", repo: "", notes: "", installed: true, lid: "", version: "" };
    expect(exploreSide({ ...g, ports: [{ ...g, port: "x", about: "" }, { ...g, port: "y", about: "" }] }, true)).toBe("Nintendo 64 · 2 proyectos · instalado");
    expect(exploreSide({ ...g, installed: false }, false)).toBe("");
  });
});

describe("apartados de un juego", () => {
  const p = { id: "a", name: "Z", platform: "", repo: "", notes: "", installed: false, lid: "", version: "", port: "x", about: "" };
  it("«otros» empieza plegado", () => {
    const v = visibleSections([{ key: "recomendado", items: [p] }, { key: "otros", items: [p, p] }], false);
    expect(v.map((s) => [s.title, s.items.length, s.folded])).toEqual([["Recomendado", 1, false], ["Otros aparatos y mods", 0, true]]);
    expect(visibleSections([{ key: "otros", items: [p] }], false)[0].folded).toBe(false);
  });
});
