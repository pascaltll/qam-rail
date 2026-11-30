// Modelo del teclado grande: rejilla alineada, teclas, pulsaciones, mando y cierre con animación. Todo puro (sin pantalla).
import { afterEach, describe, expect, it, vi } from "vitest";
import { GRID_COLS, INITIAL, TRACKS_PER_COL, buildPage, createCloser, layerOn, padCmd, padPress, press, rowWidth, spanOf, tapShift, type KbKey, type KbState, type Page } from "../src/kbModel";

const PAGES: Page[] = ["letters", "symbols", "more"];
const find = (page: Page, id: string, st: KbState = INITIAL): KbKey => {
  const k = buildPage(page, st).flat().find((x) => x.id === id);
  if (!k) throw new Error(`no hay tecla ${id} en ${page}`);
  return k;
};
/** Pulsa una secuencia de teclas (por id, en la página en que estén) y devuelve el estado final y lo enviado. */
function tap(ids: Array<[Page, string]>, st: KbState = INITIAL) {
  const sent: unknown[] = [];
  let state = st;
  for (const [page, id] of ids) {
    const r = press({ ...state }, find(state.page === page ? page : page, id, state));
    state = r.state;
    if (r.send) sent.push(r.send);
  }
  return { state, sent };
}
const bounds = (row: KbKey[]): number[] => { let x = 0; const b = [0]; for (const k of row) { x += spanOf(k); b.push(x); } return b; };

describe("rejilla: todas las páginas alineadas", () => {
  it("cada página tiene 5 filas (la altura no cambia al cambiar de página) y cada fila suma exactamente 10 columnas", () => {
    for (const p of PAGES) {
      const rows = buildPage(p, INITIAL);
      expect(rows, p).toHaveLength(5);
      rows.forEach((r, i) => expect(rowWidth(r), `${p} fila ${i}`).toBe(GRID_COLS));
    }
  });
  it("cada tecla ocupa un número entero de pistas y cada fila llena las 40 pistas", () => {
    for (const p of PAGES) for (const r of buildPage(p, INITIAL)) {
      for (const k of r) { expect(Number.isInteger(k.w * TRACKS_PER_COL), `${p} ${k.id}`).toBe(true); expect(spanOf(k)).toBeGreaterThan(0); }
      expect(r.reduce((n, k) => n + spanOf(k), 0)).toBe(GRID_COLS * TRACKS_PER_COL);
    }
  });
  it("la fila de abajo de las letras queda alineada con la de encima: mismos bordes izquierdo y derecho y cada corte cae en una línea de las letras", () => {
    const rows = buildPage("letters", INITIAL);
    const z = bounds(rows[3]), base = bounds(rows[4]);
    expect(base[1]).toBe(z[1]);                            // 123 = ancho de ⇧
    expect(base[base.length - 2]).toBe(z[z.length - 2]);   // Intro = ancho de ⌫
    const interior = new Set(z.slice(1, -1));
    for (const b of base.slice(1, -1)) expect(interior.has(b), `corte ${b}`).toBe(true);
    // y la fila de z-m cae sobre la de las demás letras en columnas enteras desplazadas media tecla: las de dígitos y letras (10 teclas) comparten cortes
    expect(bounds(rows[0])).toEqual(bounds(rows[1]));
    expect(bounds(rows[1])).toEqual(bounds(rows[2]));
  });
  it("los ids son únicos dentro de cada página y todas las etiquetas tienen texto", () => {
    for (const p of PAGES) {
      const ks = buildPage(p, INITIAL).flat();
      expect(new Set(ks.map((k) => k.id)).size, p).toBe(ks.length);
      for (const k of ks) expect(k.label.length, `${p} ${k.id}`).toBeGreaterThan(0);
    }
  });
  it("las letras: 26 + ñ y los 10 dígitos; punto, coma, espacio, Intro, borrar y Mayús existen", () => {
    const ids = buildPage("letters", INITIAL).flat().map((k) => k.id);
    for (const c of "abcdefghijklmnopqrstuvwxyzñ0123456789") expect(ids, c).toContain(`c:${c}`);
    for (const id of ["comma", "dot", "space", "enter", "bksp", "shift", "sym", "more"]) expect(ids, id).toContain(id);
  });
  it("cada página enseña cómo volver a las letras o ir a otra", () => {
    expect(buildPage("symbols", INITIAL).flat().some((k) => k.id === "abc")).toBe(true);
    expect(buildPage("more", INITIAL).flat().some((k) => k.id === "abc")).toBe(true);
    expect(find("letters", "sym").act).toEqual({ k: "page", to: "symbols" });
    expect(find("letters", "more").act).toEqual({ k: "page", to: "more" });
  });
  it("hay una tecla que recibe el foco al abrir cada página, y solo una", () => {
    for (const p of PAGES) expect(buildPage(p, INITIAL).flat().filter((k) => k.first)).toHaveLength(1);
  });
  it("borrar y las flechas se repiten al mantenerlas; las letras no", () => {
    for (const id of ["bksp"]) expect(find("letters", id).repeat).toBe(true);
    for (const id of ["left", "right", "up", "down", "del"]) expect(find("more", id).repeat).toBe(true);
    expect(find("letters", "c:a").repeat).toBeFalsy();
    expect(find("letters", "space").repeat).toBeFalsy();
  });
  it("Intro es la tecla principal en todas las páginas", () => {
    for (const p of PAGES) expect(find(p, "enter").kind).toBe("main");
  });
});

describe("etiquetas", () => {
  it("ninguna etiqueta se desborda de su tecla: cuantas más letras, más ancha la tecla", () => {
    for (const p of PAGES) for (const k of buildPage(p, INITIAL).flat()) {
      const n = [...k.label].length;
      const max = k.w >= 2 ? 18 : k.w >= 1.5 ? 12 : k.w > 1 ? 12 : 6;   // 1,25 columnas ≈ 110 px CSS: «Cerrar pestaña» (14) se cortaba
      expect(n, `${p} ${k.id} «${k.label}» en ${k.w} col`).toBeLessThanOrEqual(max);
    }
  });
});

describe("pulsaciones", () => {
  it("una letra se manda tal cual; Mayús vale para una sola letra", () => {
    const r = tap([["letters", "shift"], ["letters", "c:a"], ["letters", "c:a"]]);
    expect(r.sent).toEqual([{ text: "A" }, { text: "a" }]);
    expect(r.state.shift).toBe(false);
  });
  it("Mayús dos veces = Bloq Mayús (se queda); un tercer toque lo apaga", () => {
    let st = tapShift(tapShift(INITIAL));
    expect(st).toMatchObject({ shift: false, caps: true });
    expect(layerOn(st)).toBe(true);
    const r = tap([["letters", "c:a"], ["letters", "c:b"]], st);
    expect(r.sent).toEqual([{ text: "A" }, { text: "B" }]);
    expect(r.state.caps).toBe(true);
    st = tapShift(r.state);
    expect(st).toMatchObject({ shift: false, caps: false });
  });
  it("la tecla Mayús refleja el estado: encendida con Mayús o Bloq, con punto y ⇪ solo en Bloq", () => {
    expect(find("letters", "shift").on).toBeFalsy();
    const one = find("letters", "shift", { ...INITIAL, shift: true });
    expect(one.on).toBe(true); expect(one.dot).toBeFalsy(); expect(one.label).toBe("⇧");
    const caps = find("letters", "shift", { ...INITIAL, caps: true });
    expect(caps.on).toBe(true); expect(caps.dot).toBe(true); expect(caps.label).toBe("⇪");
  });
  it("las etiquetas cambian con Mayús y con AltGr, y se manda lo que se ve", () => {
    expect(find("letters", "c:2", { ...INITIAL, shift: true }).label).toBe('"');
    expect(find("letters", "c:2", { ...INITIAL, alt: true }).label).toBe("@");
    expect(find("letters", "c:ñ", { ...INITIAL, shift: true }).label).toBe("Ñ");
    const r = press({ ...INITIAL, alt: true }, find("letters", "c:2", { ...INITIAL, alt: true }));
    expect(r.send).toEqual({ text: "@" });
    expect(r.state.alt).toBe(false);
  });
  it("espacio, coma, punto, Intro y borrar", () => {
    expect(tap([["letters", "space"]]).sent).toEqual([{ text: " " }]);
    expect(tap([["letters", "comma"]]).sent).toEqual([{ text: "," }]);
    expect(tap([["letters", "dot"]]).sent).toEqual([{ text: "." }]);
    expect(tap([["letters", "enter"]]).sent).toEqual([{ key: "Return" }]);
    expect(tap([["letters", "bksp"]]).sent).toEqual([{ key: "BackSpace" }]);
  });
  it("cambiar de página no manda nada y conserva Mayús/Bloq", () => {
    const r = press({ ...INITIAL, caps: true }, find("letters", "sym"));
    expect(r.send).toBeNull();
    expect(r.state).toMatchObject({ page: "symbols", caps: true });
    expect(press(r.state, find("symbols", "abc")).state.page).toBe("letters");
  });
  it("símbolos: se manda el carácter y las flechas de esa página se repiten", () => {
    const st = { ...INITIAL, page: "symbols" as const };
    expect(press(st, find("symbols", "c:@")).send).toEqual({ text: "@" });
    expect(press(st, find("symbols", "c:¿")).send).toEqual({ text: "¿" });
    expect(press(st, find("symbols", "left")).send).toEqual({ key: "Left" });
    expect(find("symbols", "right").repeat).toBe(true);
  });
  it("atajos: mandan la letra con Ctrl y no dejan Ctrl puesto", () => {
    for (const [id, text] of [["all", "a"], ["copy", "c"], ["paste", "v"], ["cut", "x"], ["undo", "z"], ["url", "l"], ["newtab", "t"], ["closetab", "w"], ["zoomout", "-"], ["zoomin", "="], ["zoom0", "0"]] as const) {
      const r = press(INITIAL, find("more", id));
      expect(r.send, id).toEqual({ text, ctrl: true });
      expect(r.state.ctrl).toBe(false);
    }
  });
  it("Ctrl pegajoso: la siguiente pulsación lleva Ctrl y luego se apaga", () => {
    const r = tap([["more", "ctrl"], ["letters", "c:c"], ["letters", "c:c"]]);
    expect(r.sent).toEqual([{ text: "c", ctrl: true }, { text: "c" }]);
    expect(r.state.ctrl).toBe(false);
    const k = tap([["more", "ctrl"], ["more", "tab"]]);
    expect(k.sent).toEqual([{ key: "Tab", ctrl: true }]);
  });
  it("teclas de navegación de «Más»: nombres de tecla correctos", () => {
    const want: Record<string, string> = { esc: "Escape", tab: "Tab", left: "Left", up: "Up", down: "Down", right: "Right", del: "Delete", home: "Home", end: "End", pgup: "Prior", pgdn: "Next", f11: "F11" };
    for (const [id, name] of Object.entries(want)) expect(press(INITIAL, find("more", id)).send, id).toEqual({ key: name });
  });
  it("ninguna tecla de ninguna página deja el estado inválido ni se queda sin acción", () => {
    for (const p of PAGES) for (const k of buildPage(p, INITIAL).flat()) {
      const r = press({ ...INITIAL, page: p }, k);
      expect(PAGES).toContain(r.state.page);
      if (k.act.k === "text" || k.act.k === "key") { expect(r.send, `${p} ${k.id}`).not.toBeNull(); const s = r.send!; expect(s.text !== undefined || s.key !== undefined).toBe(true); }
      else expect(r.send, `${p} ${k.id}`).toBeNull();
    }
  });
  it("secuencia larga: escribir «Hola, Ñu» con Mayús y símbolos manda cada carácter una vez", () => {
    const seq: Array<[Page, string]> = [["letters", "shift"], ["letters", "c:h"], ["letters", "c:o"], ["letters", "c:l"], ["letters", "c:a"], ["letters", "comma"], ["letters", "space"],
      ["letters", "shift"], ["letters", "c:ñ"], ["letters", "c:u"]];
    expect(tap(seq).sent).toEqual([{ text: "H" }, { text: "o" }, { text: "l" }, { text: "a" }, { text: "," }, { text: " " }, { text: "Ñ" }, { text: "u" }]);
  });
});

describe("mando", () => {
  it("LT = Mayús, RT = símbolos/letras, L3 = Bloq, LB/RB = cursor; el resto no se toca", () => {
    expect(padCmd(7)).toEqual({ t: "shift" }); expect(padCmd(8)).toEqual({ t: "symbols" }); expect(padCmd(15)).toEqual({ t: "caps" });
    expect(padCmd(5)).toEqual({ t: "send", key: "Left" }); expect(padCmd(6)).toEqual({ t: "send", key: "Right" });
    for (const b of [0, 1, 2, 3, 4, 9, 12, undefined]) expect(padCmd(b)).toBeNull();
  });
  it("aplicar botones: Mayús alterna, RT va y vuelve, Bloq anula Mayús, cursor manda tecla sin cambiar el estado", () => {
    let st = padPress(INITIAL, { t: "shift" }).state; expect(st.shift).toBe(true);
    st = padPress(st, { t: "shift" }).state; expect(st.shift).toBe(false);
    st = padPress(INITIAL, { t: "symbols" }).state; expect(st.page).toBe("symbols");
    st = padPress(st, { t: "symbols" }).state; expect(st.page).toBe("letters");
    st = padPress({ ...INITIAL, shift: true }, { t: "caps" }).state; expect(st).toMatchObject({ caps: true, shift: false });
    const r = padPress(INITIAL, { t: "send", key: "Left" });
    expect(r.send).toEqual({ key: "Left" }); expect(r.state).toEqual(INITIAL);
  });
});

describe("cierre con animación: comportamiento del navegador de Steam", () => {
  it("setTimeout llamado como método de otro objeto lanza «Illegal invocation» (dev.120 se quedaba cerrando para siempre): el temporizador por defecto no lo hace", async () => {
    const real = globalThis.setTimeout;
    const strict = function (this: unknown, ...a: Parameters<typeof setTimeout>) {
      if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
      return real(...a);
    } as unknown as typeof setTimeout;
    globalThis.setTimeout = strict;
    try {
      const done = vi.fn();
      const c = createCloser(done, 5);
      expect(c.request()).toBe(true);
      await new Promise((r) => real(r, 40));
      expect(done).toHaveBeenCalledTimes(1);
      expect(c.state).toBe("closed");
    } finally { globalThis.setTimeout = real; }
  });
  it("si el temporizador falla, cierra enseguida en vez de quedarse a medias", () => {
    const done = vi.fn();
    const c = createCloser(done, 170, undefined, { set: () => { throw new Error("sin temporizador"); }, clear: () => undefined });
    expect(c.request()).toBe(true);
    expect(done).toHaveBeenCalledTimes(1);
    expect(c.state).toBe("closed");
    expect(c.request()).toBe(false);
  });
});

describe("cierre con animación", () => {
  afterEach(() => vi.useRealTimers());
  it("pide cerrar una vez: arranca la animación y cierra a los ms, una sola vez", () => {
    vi.useFakeTimers();
    const done = vi.fn(), start = vi.fn();
    const c = createCloser(done, 170, start);
    expect(c.request()).toBe(true);
    expect(start).toHaveBeenCalledTimes(1); expect(done).not.toHaveBeenCalled(); expect(c.state).toBe("closing");
    vi.advanceTimersByTime(169); expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2); expect(done).toHaveBeenCalledTimes(1); expect(c.state).toBe("closed");
  });
  it("B y Steam+Y seguidos: la segunda petición se ignora y no se cierra dos veces", () => {
    vi.useFakeTimers();
    const done = vi.fn(), start = vi.fn();
    const c = createCloser(done, 170, start);
    expect(c.request()).toBe(true); expect(c.request()).toBe(false); expect(c.request()).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(done).toHaveBeenCalledTimes(1); expect(start).toHaveBeenCalledTimes(1);
    expect(c.request()).toBe(false);
  });
  it("force cierra ya y el temporizador no vuelve a cerrar", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    const c = createCloser(done, 170);
    c.request(); c.force(); c.force();
    vi.advanceTimersByTime(1000);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it("con 0 ms (modo ahorro) cierra en el siguiente ciclo", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    createCloser(done, 0).request();
    vi.advanceTimersByTime(0);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
