import { describe, expect, it } from "vitest";
import { createFooterHider, findFooter, looksLikeFooter } from "../src/kbFooter";

describe("barra de leyenda de Steam: cómo se reconoce", () => {
  const vw = 902, vh = 508;
  it("absoluta, pegada abajo, ancha y baja = leyenda", () => {
    expect(looksLikeFooter({ bottom: 508, width: 902, height: 42 }, "absolute", vw, vh)).toBe(true);
    expect(looksLikeFooter({ bottom: 508, width: 880, height: 42 }, "fixed", vw, vh)).toBe(true);
  });
  it("no lo es: estática, estrecha, alta, o no pegada abajo", () => {
    expect(looksLikeFooter({ bottom: 508, width: 902, height: 42 }, "static", vw, vh)).toBe(false);
    expect(looksLikeFooter({ bottom: 508, width: 300, height: 42 }, "absolute", vw, vh)).toBe(false);
    expect(looksLikeFooter({ bottom: 508, width: 902, height: 508 }, "absolute", vw, vh)).toBe(false);   // la raíz de la página
    expect(looksLikeFooter({ bottom: 440, width: 902, height: 42 }, "absolute", vw, vh)).toBe(false);
    expect(looksLikeFooter({ bottom: 508, width: 902, height: 8 }, "absolute", vw, vh)).toBe(false);
  });
});

/** Documento falso: una leyenda (absoluta, abajo) y, opcionalmente, nuestro teclado delante. */
function world(opts: { keyboardOnTop?: boolean } = {}) {
  const footer = document.createElement("div"); footer.style.position = "absolute";
  const root = document.createElement("div");
  const kb = document.createElement("div"); kb.className = "qk-wrap";
  const key = document.createElement("button"); kb.appendChild(key);
  document.body.append(root, footer, kb);
  const rect = (el: HTMLElement, r: { bottom: number; width: number; height: number }) => { el.getBoundingClientRect = () => ({ ...r, top: r.bottom - r.height, left: 0, right: r.width, x: 0, y: r.bottom - r.height, toJSON: () => ({}) }) as DOMRect; };
  rect(footer, { bottom: 508, width: 902, height: 42 }); rect(root, { bottom: 508, width: 902, height: 508 }); rect(kb, { bottom: 508, width: 902, height: 260 }); rect(key, { bottom: 508, width: 80, height: 38 });
  Object.defineProperty(window, "innerWidth", { value: 902, configurable: true }); Object.defineProperty(window, "innerHeight", { value: 508, configurable: true });
  let top: HTMLElement = opts.keyboardOnTop ? key : footer;
  document.elementFromPoint = () => top;
  return { footer, kb, key, root, setTop: (e: HTMLElement) => { top = e; } };
}
const cleanup = () => { document.body.innerHTML = ""; };

describe("barra de leyenda: ocultar y devolver", () => {
  it("la encuentra por lo que es, aunque el elemento de arriba sea un hijo", () => {
    const w = world(); const child = document.createElement("span"); w.footer.appendChild(child);
    child.getBoundingClientRect = () => ({ bottom: 500, width: 50, height: 20, top: 480, left: 0, right: 50, x: 0, y: 480, toJSON: () => ({}) }) as DOMRect;
    w.setTop(child);
    expect(findFooter(document)).toBe(w.footer);
    cleanup();
  });
  it("no la confunde con nuestro propio teclado", () => {
    world({ keyboardOnTop: true });
    expect(findFooter(document)).toBeNull();
    cleanup();
  });
  it("tick la oculta (display none !important) y restore la deja como estaba", () => {
    const w = world(); w.footer.style.display = "flex";
    const h = createFooterHider(document);
    expect(h.tick()).toBe(0);
    expect(w.footer.style.getPropertyValue("display")).toBe("none");
    expect(w.footer.style.getPropertyPriority("display")).toBe("important");
    h.restore();
    expect(w.footer.style.display).toBe("flex");
    cleanup();
  });
  it("si no tenía display propio, restore lo quita", () => {
    const w = world(); const h = createFooterHider(document);
    h.tick(); h.restore();
    expect(w.footer.style.getPropertyValue("display")).toBe("");
    cleanup();
  });
  it("si Steam la vuelve a mostrar, el siguiente tick la oculta otra vez; muchas veces no acumula nada", () => {
    const w = world(); const h = createFooterHider(document);
    h.tick();
    w.footer.style.setProperty("display", "flex");   // Steam la repinta
    h.tick();
    expect(w.footer.style.getPropertyValue("display")).toBe("none");
    for (let i = 0; i < 20; i++) h.tick();
    h.restore();
    expect(w.footer.style.getPropertyValue("display")).toBe("");
    cleanup();
  });
  it("sin leyenda no hace nada ni falla", () => {
    const w = world({ keyboardOnTop: true });
    const h = createFooterHider(document);
    expect(h.tick()).toBe(0); h.restore();
    expect(w.footer.style.getPropertyValue("display")).toBe("");
    cleanup();
  });
  it("si no se puede ocultar, devuelve su alto para reservarlo abajo", () => {
    const w = world();
    const orig = window.getComputedStyle.bind(window);
    window.getComputedStyle = ((e: Element) => { const s = orig(e); return e === w.footer ? ({ ...s, position: "absolute", display: "flex" } as CSSStyleDeclaration) : s; }) as typeof window.getComputedStyle;
    const h = createFooterHider(document);
    expect(h.tick()).toBe(42);
    window.getComputedStyle = orig;
    cleanup();
  });
  it("si la leyenda desaparece del documento, se olvida sin error", () => {
    const w = world(); const h = createFooterHider(document);
    h.tick(); w.footer.remove(); w.setTop(w.root);
    expect(() => h.tick()).not.toThrow();
    h.restore();
    cleanup();
  });
});
