import { describe, expect, it } from "vitest";
import { insertAfterRoute, isActive, jobFor, jobText, releaseText, type Job } from "../src/forgeModel";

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
