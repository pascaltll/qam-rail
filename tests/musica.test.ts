// Pistas de un álbum y salto a una pista con «siguiente / anterior».
import { describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
import { jumpToTrack, toDetails } from "../src/music";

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
