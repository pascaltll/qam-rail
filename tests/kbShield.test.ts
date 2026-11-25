import { afterEach, describe, expect, it, vi } from "vitest";
import { createShield, effectiveOpacity, waitSettled } from "../src/kbShield";

afterEach(() => { document.body.innerHTML = ""; vi.useRealTimers(); });

/** body > [reloj, nivel1 > [pagina vieja, nivel2 > [leyenda, ruta > teclado]], aviso] */
function arbol() {
  const reloj = document.createElement("div"), aviso = document.createElement("div"), vieja = document.createElement("div"), leyenda = document.createElement("div");
  const nivel1 = document.createElement("div"), nivel2 = document.createElement("div"), ruta = document.createElement("div"), teclado = document.createElement("button");
  const script = document.createElement("script"), estilo = document.createElement("style");
  ruta.appendChild(teclado); nivel2.append(leyenda, ruta, estilo); nivel1.append(vieja, nivel2, script);
  document.body.append(reloj, nivel1, aviso);
  return { reloj, aviso, vieja, leyenda, nivel1, nivel2, ruta, teclado, script, estilo };
}

describe("escudo: lo que Steam pinta a los lados del teclado", () => {
  it("oculta los hermanos de toda la cadena y nada más: ni la ruta, ni sus ascendientes, ni script/style", () => {
    const t = arbol(); const sh = createShield(t.ruta);
    expect(sh.apply()).toBe(4);
    for (const e of [t.reloj, t.aviso, t.vieja, t.leyenda]) expect(e.style.getPropertyValue("visibility"), e.outerHTML.slice(0, 20)).toBe("hidden");
    for (const e of [t.ruta, t.teclado, t.nivel1, t.nivel2, t.script, t.estilo]) expect(e.style.getPropertyValue("visibility")).toBe("");
  });
  it("lo oculta con !important (Steam lo repinta con estilos de clase)", () => {
    const t = arbol(); createShield(t.ruta).apply();
    expect(t.reloj.style.getPropertyPriority("visibility")).toBe("important");
  });
  it("repasar de nuevo oculta lo que Steam añadió después, sin tocar dos veces lo ya oculto", () => {
    const t = arbol(); const sh = createShield(t.ruta); sh.apply();
    expect(sh.apply()).toBe(0);
    const nuevo = document.createElement("div"); document.body.appendChild(nuevo);
    expect(sh.apply()).toBe(1);
    expect(nuevo.style.getPropertyValue("visibility")).toBe("hidden");
  });
  it("restore devuelve el valor propio de cada elemento (o lo quita si no tenía)", () => {
    const t = arbol(); t.vieja.style.setProperty("visibility", "visible"); t.aviso.style.setProperty("visibility", "collapse", "important");
    const sh = createShield(t.ruta); sh.apply(); sh.restore();
    expect(t.vieja.style.getPropertyValue("visibility")).toBe("visible");
    expect(t.aviso.style.getPropertyValue("visibility")).toBe("collapse"); expect(t.aviso.style.getPropertyPriority("visibility")).toBe("important");
    expect(t.reloj.style.getPropertyValue("visibility")).toBe("");
    expect(t.reloj.getAttribute("style") ?? "").not.toContain("visibility");
  });
  it("restore dos veces o sin apply no falla; y se puede volver a usar", () => {
    const t = arbol(); const sh = createShield(t.ruta);
    expect(() => { sh.restore(); sh.restore(); }).not.toThrow();
    sh.apply(); sh.restore(); sh.restore();
    expect(sh.apply()).toBe(4);
  });
  it("un elemento sin padre o fuera del documento no rompe nada", () => {
    expect(createShield(document.createElement("div")).apply()).toBe(0);
  });
});

describe("opacidad efectiva y espera a que acabe la transición", () => {
  it("la opacidad efectiva multiplica la de los ascendientes (el fundido de Steam va en un contenedor)", () => {
    const t = arbol(); t.nivel1.style.opacity = "0.5"; t.nivel2.style.opacity = "0.5";
    expect(effectiveOpacity(t.teclado)).toBeCloseTo(0.25, 2);
    expect(effectiveOpacity(t.reloj)).toBe(1);
  });
  it("sin opacidad legible cuenta como 1", () => {
    expect(effectiveOpacity(document.createElement("div"))).toBe(1);
  });
  it("espera a 3 lecturas seguidas ≥ 0,99; una lectura baja reinicia la cuenta", async () => {
    vi.useFakeTimers();
    const lecturas = [0.2, 0.7, 1, 1, 0.8, 1, 1, 1];
    let i = 0;
    const w = waitSettled(() => lecturas[Math.min(i++, lecturas.length - 1)], { every: 50 });
    let hecho = -1; void w.done.then((ms) => { hecho = ms; });
    await vi.advanceTimersByTimeAsync(1000);
    expect(i).toBe(8);                 // se paró en la 8.ª lectura (tres seguidas tras el 0,8)
    expect(hecho).toBe(350);
  });
  it("con opacidad 1 desde el principio espera solo 2 intervalos (100 ms)", async () => {
    vi.useFakeTimers();
    const w = waitSettled(() => 1, { every: 50 });
    let ms = -1; void w.done.then((v) => { ms = v; });
    await vi.advanceTimersByTimeAsync(500);
    expect(ms).toBe(100);
  });
  it("nunca espera más del tope aunque la opacidad no llegue", async () => {
    vi.useFakeTimers();
    const w = waitSettled(() => 0.3, { every: 50, cap: 900 });
    let ms = -1; void w.done.then((v) => { ms = v; });
    await vi.advanceTimersByTimeAsync(5000);
    expect(ms).toBe(900);
  });
  it("si no se puede leer, no espera (es mejor subir el overlay que dejar el teclado sin verse)", async () => {
    vi.useFakeTimers();
    const w = waitSettled(() => { throw new Error("sin estilos"); });
    let ms = -1; void w.done.then((v) => { ms = v; });
    await vi.advanceTimersByTimeAsync(10);
    expect(ms).toBe(0);
  });
  it("cancel resuelve y no vuelve a leer", async () => {
    vi.useFakeTimers();
    const leer = vi.fn(() => 0.1);
    const w = waitSettled(leer, { every: 50 });
    await vi.advanceTimersByTimeAsync(120);
    const n = leer.mock.calls.length;
    w.cancel(); await w.done;
    await vi.advanceTimersByTimeAsync(1000);
    expect(leer.mock.calls.length).toBe(n);
  });
  it("el temporizador por defecto funciona con un setTimeout estricto del navegador (sin «Illegal invocation»)", async () => {
    const real = globalThis.setTimeout;
    globalThis.setTimeout = function (this: unknown, ...a: Parameters<typeof setTimeout>) {
      if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
      return real(...a);
    } as unknown as typeof setTimeout;
    try {
      const w = waitSettled(() => 1, { every: 5 });
      const ms = await w.done;
      expect(ms).toBe(10);
    } finally { globalThis.setTimeout = real; }
  });
});
