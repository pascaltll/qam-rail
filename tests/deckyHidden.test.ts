import { describe, expect, it } from "vitest";

import { notHidden } from "../src/decky";

describe("plugins ocultos en Decky", () => {
  it("no salen en el cajón", () => {
    const l = [{ name: "GameFix" }, { name: "Bazzite Buddy" }, { name: "Decky Sunshine" }];
    expect(notHidden(l, ["Bazzite Buddy", "Decky Sunshine"]).map((p) => p.name)).toEqual(["GameFix"]);
  });
  it("sin lista de ocultos se deja todo", () => {
    expect(notHidden([{ name: "A" }], undefined)).toHaveLength(1);
  });
});
