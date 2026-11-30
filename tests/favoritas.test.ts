// Favoritas: guardar, quitar y a cuál saltar en «solo favoritas».
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
import { favoriteTarget, favorites, isFavorite, toggleFavorite } from "../src/favorites";

beforeEach(() => window.localStorage.clear());

describe("favoritas", () => {
  it("marca, ordena y desmarca", () => {
    expect(toggleFavorite({ appid: 2, track: 5, name: "b", seconds: 1 })).toBe(true);
    toggleFavorite({ appid: 1, track: 9, name: "a", seconds: 1 });
    expect(favorites().map((f) => f.appid)).toEqual([1, 2]);
    expect(isFavorite(2, 5)).toBe(true);
    expect(toggleFavorite({ appid: 2, track: 5, name: "b", seconds: 1 })).toBe(false);
    expect(isFavorite(2, 5)).toBe(false);
    window.localStorage.setItem("qam-rail:music-favs", "{roto");
    expect(favorites()).toEqual([]);
  });
  it("salta a la siguiente favorita, o a la anterior si ibas hacia atrás", () => {
    const favs = [2, 7, 12];
    expect(favoriteTarget(favs, 7, 6)).toBeNull();
    expect(favoriteTarget(favs, 8, 7)).toBe(12);
    expect(favoriteTarget(favs, 6, 7)).toBe(2);
    expect(favoriteTarget(favs, 13, 12)).toBe(2);
    expect(favoriteTarget(favs, 1, 2)).toBe(12);
    expect(favoriteTarget([], 1, 0)).toBeNull();
  });
});
