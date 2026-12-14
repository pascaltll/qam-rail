import { describe, expect, it } from "vitest";
import { placeOf, playedText, recentGames } from "../src/selectorModel";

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
    expect(playedText({ minutes: 291, last: new Date(2026, 11, 14, 1).getTime() / 1000 }, now)).toBe("4,9 horas jugadas · última vez hoy");
    expect(playedText({ minutes: 0, last: new Date(2026, 11, 13, 23).getTime() / 1000 }, now)).toBe("última vez ayer");
  });
  it("las fotos se colocan simétricas y las lejanas no se ven", () => {
    expect(placeOf(-1).x).toBe(-placeOf(1).x);
    expect(placeOf(0).scale).toBe(1);
    expect(placeOf(3).opacity).toBe(0);
  });
});
