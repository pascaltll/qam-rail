// Pistas de un álbum y salto a una pista con «siguiente / anterior».
import { describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({ Focusable: () => null, DialogButton: () => null, Navigation: {}, Router: {}, findModuleExport: () => undefined }));
import { jumpToTrack, toDetails } from "../src/music";
import { hop, toRows } from "../src/MusicColumn";

const wait = async () => {};

describe("pistas", () => {
  it("ordena por disco y pista y toma el artista", () => {
    const d = toDetails({ metadata: { artist: "A" }, tracks: [{ discNumber: 2, trackNumber: 1, trackDisplayName: "c" }, { discNumber: 1, trackNumber: 2, trackDisplayName: " b " }, { discNumber: 1, trackNumber: 1, durationSeconds: 90 }] });
    expect(d.artist).toBe("A");
    expect(d.tracks.map((t) => t.name)).toEqual(["Pista", "b", "c"]);
    expect(toDetails(undefined)).toEqual({ artist: "", tracks: [] });
  });
  it("llega pulsando, aunque «anterior» primero reinicie la pista", async () => {
    let at = 1, restarted = false;
    expect(await jumpToTrack(4, (d) => { at += d; }, () => at, wait)).toBe(true);
    expect(await jumpToTrack(2, (d) => { if (d < 0 && !restarted) { restarted = true; return; } restarted = false; at += d; }, () => at, wait)).toBe(true);
    expect(at).toBe(2);
  });
  it("se rinde si no avanza o si deja de haber música", async () => {
    const step = vi.fn();
    expect(await jumpToTrack(5, step, () => 0, wait)).toBe(false);
    expect(step).toHaveBeenCalledTimes(3);
    expect(await jumpToTrack(5, step, () => null, wait)).toBe(false);
  });
});

describe("secciones", () => {
  const names = ["Lumière - A", "Lumière - B", "Prado - C", "Prado - D", "Final"];
  it("agrupa por la zona cuando es lo habitual", () => {
    const r = toRows(names);
    expect(r.map((x) => x.section)).toEqual(["Lumière", "Lumière", "Prado", "Prado", null]);
    expect(r[0].title).toBe("A");
    expect(toRows(["Intro", "Tema - x", "Otra"]).every((x) => x.section === null)).toBe(true);
  });
  it("izquierda y derecha cambian de sección; sin secciones, de 10 en 10", () => {
    const r = toRows(names);
    expect([hop(r, 0, 1), hop(r, 3, -1), hop(r, 3, 1), hop(r, 0, -1)]).toEqual([2, 2, 4, 0]);
    const flat = toRows(Array.from({ length: 50 }, (_, i) => `p${i}`));
    expect([hop(flat, 3, 1), hop(flat, 3, -1), hop(flat, 45, 1)]).toEqual([13, 0, 49]);
  });
});
