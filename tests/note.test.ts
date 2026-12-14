import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ findClassModule: () => undefined, findSP: () => undefined, findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));

import { noteCss } from "../src/note";
import { barsCss } from "../src/steamBars";
import { menuCss } from "../src/steamMenu";
import { homeCss } from "../src/steamHome";
import { gameCss } from "../src/steamGame";
import { edgeLook, switcherNoteCss } from "../src/switcherNote";
import { tuneNote } from "../src/note";
import { pagesCss } from "../src/steamPages";
import { dialogCss, toastCss, veilCss } from "../src/steamDialogs";

describe("estilo Libreta", () => {
  it("la hoja del panel solo toca el panel con data-note", () => {
    const css = noteCss("h.ttf", "t.ttf");
    for (const line of css.split("\n").filter((l) => l.includes("{") && !l.startsWith("@") && !l.startsWith(" "))) expect(line.startsWith("[data-qrail-root][data-note]")).toBe(true);
    expect(css).toContain('url("h.ttf")');
  });
  it("las franjas pasan a tiras de papel solo en Libreta", () => {
    const c = { header: "h", footer: "f", legend: "l" };
    expect(barsCss(c, "#f6f1e4", true)).toContain("qrHand");
    expect(barsCss(c, "#121a16")).not.toContain("qrHand");
  });
});

describe("menú de Steam en Libreta", () => {
  it("viste con las piezas que encuentra y no toca nada sin ellas", () => {
    const css = menuCss({ Menu: "m", Item: "i", ItemOuter: "o", Active: "a" });
    expect(css).toContain(".m .i.gpfocus");
    expect(css).toContain(".m .i.a{");
    expect(menuCss({})).toBe("");
  });
});

describe("Inicio y biblioteca en Libreta", () => {
  it("cada regla queda dentro de Inicio o biblioteca", () => {
    const css = homeCss({ home: { RecentSection: "rs" }, library: { GamepadLibrary: "lib" }, tabs: { GamepadTabbedPage: "gp", TabTitle: "tt" } });
    for (const l of css.split("\n").filter((x) => !x.startsWith("@"))) expect(l).toMatch(/\.rs|\.lib/);
    expect(css).toContain("body:has(.rs,.lib) .gp{");
  });
  it("sin las dos pantallas no toca nada", () => { expect(homeCss({ home: { RecentSection: "rs" } })).toBe(""); });
});

describe("ficha del juego en Libreta", () => {
  it("cuelga de la ficha y respeta el botón de jugar", () => {
    const css = gameCss({ details: { AppDetailsRoot: "adr" }, play: { PlayButtonContainer: "pb" }, body: { Body: "bd" } });
    for (const l of css.split("\n").filter((x) => !x.startsWith("@"))) expect(l).toContain(".adr");
    expect(css).toContain(":not(.pb *)");
    expect(gameCss({})).toBe("");
  });
});

describe("Ajustes y Descargas en Libreta", () => {
  it("cada regla cuelga de una de las dos", () => {
    const css = pagesCss({ settings: { PagedSettingsDialog: "st" }, downloads: { DownloadsPage: "dl" }, header: { Header: "h" }, field: { Field: "f" } });
    for (const l of css.split("\n").filter((x) => !x.startsWith("@"))) expect(l).toMatch(/\.st|\.dl/);
    expect(pagesCss({})).toBe("");
  });
});

describe("Diálogos y avisos en Libreta", () => {
  it("los diálogos no tocan el panel de QAM Rail", () => {
    const css = dialogCss({ context: { BasicContextMenuContainer: "cm" } });
    for (const l of css.split("\n").filter((x) => x.startsWith(".ModalOverlayContent"))) expect(l).toContain(":not(:has([data-qrail-root]))");
    expect(css).toContain(".cm .contextMenuItem.gpfocus");
  });
  it("sin la clase del aviso no se escribe nada", () => {
    expect(toastCss({})).toBe("");
    expect(toastCss({ toast: { GamepadToastPopup: "tp" } })).toContain(".tp>*");
  });
});

describe("Ajustes de Libreta", () => {
  const css = ".a{background-image:radial-gradient(#cdc3ac 1px,transparent 1.3px);background:#ffd630;font-family:qrHand,sans-serif}@font-face{font-family:qrHand;src:x}";
  it("sin elegir nada no cambia", () => expect(tuneNote(css, {})).toBe(css));
  it("cambia papel, rotulador y letra, sin romper la declaración de la fuente", () => {
    const out = tuneNote(css, { paper: "liso", marker: "verde", hand: false });
    expect(out).not.toContain("#cdc3ac");
    expect(out).toContain("#a6e36b");
    expect(out).toContain('"Motiva Sans",sans-serif');
    expect(out).toContain("@font-face{font-family:qrHand;");
  });
});

describe("Libreta en la capa de apps", () => {
  it("el selector cuelga de su marca y la gota usa rotulador y tinta", () => {
    expect(switcherNoteCss()).toContain("[data-qsw-note] [data-qsw-card]");
    expect(edgeLook(true, "verde")).toEqual([[166, 227, 107], [42, 38, 33]]);
    expect(edgeLook(false)).toEqual([]);
  });
});

describe("velo de tinta", () => {
  it("color plano sin desenfoque, en menús y ventanas", () => {
    const css = veilCss({ glass: { BackgroundGlass: "bg1" } });
    expect(css).toContain(".bg1");
    expect(css).toContain("backdrop-filter:none");
    expect(veilCss({})).toContain("ModalOverlayBackground");
  });
});
