import { describe, expect, it } from "vitest";
import { buildCards, initialFocus } from "../src/switcherModel";

const apps = [{ key: "ff", name: "Firefox" }, { key: "ed", name: "Edge", icon: "data:x" }, { key: "st", name: "Stremio" }];

describe("cambiador de apps: tarjetas", () => {
  it("con una app delante: ella primero y marcada, luego las demás y Steam al final", () => {
    const c = buildCards(apps, "ed");
    expect(c.map((x) => x.id)).toEqual(["ed", "ff", "st", "steam"]);
    expect(c.filter((x) => x.current).map((x) => x.id)).toEqual(["ed"]);
  });
  it("con Steam delante: Steam primero y marcada", () => {
    const c = buildCards(apps, null);
    expect(c.map((x) => x.id)).toEqual(["steam", "ff", "ed", "st"]);
    expect(c[0].current).toBe(true);
  });
  it("sin apps abiertas solo queda Steam", () => { expect(buildCards([], null).map((x) => x.id)).toEqual(["steam"]); });
  it("el foco empieza en la primera tarjeta que no es la actual", () => {
    expect(initialFocus(buildCards(apps, "ed"))).toBe(1);
    expect(initialFocus(buildCards(apps, null))).toBe(1);
    expect(initialFocus(buildCards([], null))).toBe(0);
  });
  it("un nombre vacío usa la clave", () => { expect(buildCards([{ key: "k", name: "" }], "k")[0].name).toBe("k"); });
});
