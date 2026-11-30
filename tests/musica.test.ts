// Pistas de un álbum y salto a una pista con «siguiente / anterior».
import { describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({ Focusable: () => null, DialogButton: () => null, Navigation: {}, Router: {}, findModuleExport: () => undefined }));
import { jumpToTrack, toDetails } from "../src/music";
import { blocks, hop } from "../src/MusicColumn";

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

describe("listas largas", () => {
  it("salta de 10 en 10 sin salirse", () => {
    expect([hop(3, 10, 50), hop(3, -10, 50), hop(45, 10, 50)]).toEqual([13, 0, 49]);
  });
  it("ofrece bloques solo si hace falta", () => {
    expect(blocks(25)).toEqual([]);
    expect(blocks(60).map((b) => b.label)).toEqual(["1–25", "26–50", "51–60"]);
  });
});
