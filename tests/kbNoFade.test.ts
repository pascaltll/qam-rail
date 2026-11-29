// dev.150: el fundido de la ruta de Steam se anula solo mientras está el teclado.
import { afterEach, describe, expect, it } from "vitest";
import { createNoFade, NOFADE_CLASS } from "../src/kbShield";

afterEach(() => { document.body.innerHTML = ""; document.head.innerHTML = ""; });

describe("sin fundido", () => {
  it("marca la cadena de contenedores (no los hermanos) y pone la regla; al restaurar no queda nada", () => {
    document.body.innerHTML = '<div id="a"><div id="b"><div id="kb"></div></div><div id="otro"></div></div>';
    const $ = (id: string) => document.getElementById(id)!;
    $("a").className = "ya";
    const nf = createNoFade($("kb"));
    nf.apply(); nf.apply();
    for (const id of ["kb", "b", "a"]) expect($(id).classList.contains(NOFADE_CLASS), id).toBe(true);
    expect($("otro").classList.contains(NOFADE_CLASS)).toBe(false);
    expect(document.querySelectorAll("style[data-qk-nofade]")).toHaveLength(1);
    expect(document.querySelector("style[data-qk-nofade]")!.textContent).toContain("opacity: 1 !important");
    nf.restore();
    expect(document.querySelectorAll(`.${NOFADE_CLASS}`)).toHaveLength(0);
    expect(document.querySelectorAll("style[data-qk-nofade]")).toHaveLength(0);
    expect($("a").className).toBe("ya");
  });
});
