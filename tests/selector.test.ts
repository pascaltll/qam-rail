import { describe, expect, it } from "vitest";
import { sheetActions, forgeText, isTool, placeOf, playedText, recentGames, ringOffset, withForge, wrapAt } from "../src/selectorModel";

const store = {
  allApps: [
    { appid: 1, app_type: 1, display_name: "Viejo", rt_last_time_played: 10 },
    { appid: 2, app_type: 1073741824, display_name: "Acceso", gameid: "99", installed: true, rt_last_time_played: 30 },
    { appid: 3, app_type: 4, display_name: "Herramienta", rt_last_time_played: 50 },
    { appid: 4, app_type: 1, display_name: "Sin jugar" },
  ],
};

describe("selector de Inicio", () => {
  it("solo juegos jugados, el más reciente primero", () => {
    const r = recentGames(store);
    expect(r.map((g) => g.name)).toEqual(["Acceso", "Viejo"]);
    expect(r[0]).toMatchObject({ gameid: "99", installed: true });
    expect(r[1]).toMatchObject({ gameid: "1", installed: false });
    expect(recentGames(undefined)).toEqual([]);
  });
  it("texto de horas y última vez", () => {
    const now = new Date(2026, 11, 14, 8).getTime();
    expect(playedText({ minutes: 60, last: 0 }, now)).toBe("1 hora jugada");
    expect(playedText({ minutes: 62, last: 0 }, now)).toBe("1 hora jugada");
    expect(playedText({ minutes: 66, last: 0 }, now)).toBe("1,1 horas jugadas");
    expect(playedText({ minutes: 45, last: 0 }, now)).toBe("45 min jugados");
    expect(playedText({ minutes: 291, last: new Date(2026, 11, 14, 1).getTime() / 1000 }, now)).toBe("4,9 horas jugadas · última vez hoy");
    expect(playedText({ minutes: 0, last: new Date(2026, 11, 13, 23).getTime() / 1000 }, now)).toBe("última vez ayer");
  });
  it("las fotos se colocan simétricas y las lejanas no se ven", () => {
    expect(placeOf(-1).x).toBe(-placeOf(1).x);
    expect(placeOf(0).scale).toBe(1);
    expect(placeOf(3).opacity).toBe(0);
  });
});

describe("selector con Forgeinator", () => {
  const card = { appid: 2, title: "Limpio", variant: "USA", kind: "decomp", installed_version: "1.2", state: "ready" };
  it("las herramientas no son juegos", () => {
    expect(isTool("QAM Benchmark")).toBe(true); expect(isTool("Forgeinator 3000")).toBe(true); expect(isTool("Forge of Empires")).toBe(false);
    expect(recentGames({ allApps: [{ appid: 9, app_type: 1073741824, display_name: "QAM Benchmark", rt_last_time_played: 5 }] })).toEqual([]);
  });
  it("la ficha pone el nombre limpio solo a su acceso", () => {
    const r = withForge(recentGames(store), [card]);
    expect(r.map((g) => g.name)).toEqual(["Limpio", "Viejo"]);
    expect(r[1].forge).toBeUndefined();
    expect(withForge(recentGames(store), undefined)[0].name).toBe("Acceso");
  });
  it("línea pequeña", () => { expect(forgeText(card)).toBe("USA · decomp · v1.2"); expect(forgeText(undefined)).toBe(""); });
  it("en círculo, por el camino corto", () => {
    expect(wrapAt(0, -1, 5)).toBe(4); expect(wrapAt(4, 1, 5)).toBe(0);
    expect(ringOffset(4, 0, 5)).toBe(-1); expect(ringOffset(1, 0, 5)).toBe(1);
  });
});

describe("versión nueva", () => {
  it("la línea pequeña la anuncia", () => {
    const c = { appid: 1, title: "X", variant: "", kind: "recomp", installed_version: "v1", state: "ready" };
    expect(forgeText({ ...c, available_version: "v2" })).toBe("recomp · v1 · hay v2");
    expect(forgeText({ ...c, available_version: "crossplatform-beta-2" })).toBe("recomp · v1 · hay versión nueva");
  });
});

describe("hoja de un juego", () => {
  const base = { id: 1, name: "X", gameid: "1", installed: true, minutes: 0, last: 1, covers: [], heroes: [] };
  const ids = (g: Parameters<typeof sheetActions>[0]) => sheetActions(g, false).map((a) => a.id);
  it("Steam primero; desinstalar solo en juegos de Steam instalados", () => {
    expect(ids({ ...base, steam: true })).toEqual(["play", "page", "favorite", "properties", "controller", "uninstall", "more"]);
    expect(ids({ ...base, steam: false })).not.toContain("uninstall");
    expect(ids({ ...base, steam: true, installed: false })).toEqual(["play", "page", "favorite", "properties", "more"]);
    expect(sheetActions({ ...base, installed: false }, true).map((a) => a.label).slice(0, 3)).toEqual(["Instalar", "Ficha", "Quitar de favoritos"]);
  });
  it("Forge va al final", () => {
    const forge = { appid: 1, title: "X", variant: "", kind: "", installed_version: "", state: "ready", key: "forgeinator:a" };
    expect(ids({ ...base, forge }).slice(-2)).toEqual(["versions", "forge"]);
  });
});
