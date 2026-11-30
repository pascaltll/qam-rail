// El teclado grande montado de verdad (react + happy-dom, @decky/ui simulado): qué se dibuja, qué se manda al pulsar, el mando y la animación de salida.
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@decky/ui", () => ({
  Focusable: ({ children, className, style, onCancel, ...rest }: Record<string, unknown>) =>
    h("div", { className, style, "data-fc": rest["flow-children"] as never, "data-nep": rest.navEntryPreferPosition as never, "data-cancel": onCancel ? "1" : undefined, "data-sec": typeof rest.onSecondaryButton === "function" ? "1" : undefined, ref: rest.ref as never }, children as never),
  DialogButton: ({ children, className, onClick, autoFocus, ...rest }: Record<string, unknown>) =>
    h("button", { className, onClick: onClick as never, "data-qk": rest["data-qk"], "aria-pressed": rest["aria-pressed"], "data-af": autoFocus ? "1" : undefined }, children as never),
  Navigation: { Navigate: vi.fn(), NavigateBack: vi.fn() }, Router: {}, showModal: vi.fn(), findModuleExport: () => undefined,
}));
const key = vi.hoisted(() => vi.fn(async (_t: string | null, _k: string | null, _m: string[] | null) => ({ ok: true } as { ok: boolean; error?: string })));
vi.mock("../src/qamDesktop", () => ({ desktopKey: (t: string | null, k: string | null, m: string[] | null) => key(t, k, m), qamEvent: vi.fn(async () => undefined), desktopOverlay: vi.fn(async () => ({ ok: true })) }));
vi.mock("../src/keyboard", () => ({ kbNote: vi.fn() }));
import { PanelKeyboard } from "../src/QamKeyboard";

let root: ReturnType<typeof createRoot> | null = null;
let host: HTMLDivElement;
const flush = async () => { await act(async () => { await Promise.resolve(); }); };
const mount = async (props: Record<string, unknown> = {}) => {
  host = document.createElement("div"); document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root!.render(h(PanelKeyboard, props as never)); });
};
const btn = (id: string) => host.querySelector<HTMLButtonElement>(`[data-qk="${id}"]`)!;
const click = async (id: string) => { await act(async () => { btn(id).click(); }); await flush(); };
const rows = () => [...host.querySelectorAll(".qk-row")];
const pad = async (button: number) => { await act(async () => { host.querySelector(".qk-wrap")!.dispatchEvent(new CustomEvent("vgp_onbuttondown", { detail: { button } })); }); };
const lastCall = () => key.mock.calls[key.mock.calls.length - 1];
const preview = () => host.querySelector(".qk-txt")!.textContent;

beforeEach(() => { key.mockClear(); key.mockImplementation(async () => ({ ok: true })); delete (window as unknown as Record<string, unknown>).__qamRailKbDry; });
afterEach(() => { act(() => root?.unmount()); root = null; host?.remove(); vi.useRealTimers(); });

describe("teclado grande: lo que se dibuja", () => {
  it("5 filas de la rejilla; cada fila ocupa las 40 pistas y las teclas llevan su clase", async () => {
    await mount();
    expect(rows()).toHaveLength(5);
    for (const r of rows()) {
      const spans = [...r.querySelectorAll<HTMLElement>(".qk-cell")].map((c) => Number(/span (\d+)/.exec(c.style.gridColumn)![1]));
      expect(spans.reduce((a, b) => a + b, 0)).toBe(40);
    }
    expect(rows().map((r) => r.querySelectorAll(".qk").length)).toEqual([10, 10, 10, 9, 6]);
    expect(btn("enter").className).toContain("qk-main");
    expect(btn("shift").className).toContain("qk-mod");
    expect(btn("c:a").className).toContain("qk-char");
  });
  it("la tecla del foco inicial es la «g» y trae autoFocus; la hoja de estilos está en el árbol", async () => {
    await mount();
    expect(btn("c:g").getAttribute("data-af")).toBe("1");
    expect(host.querySelectorAll("[data-af]")).toHaveLength(1);
    expect(host.querySelector("style")!.textContent).toContain(".qk-wrap");
  });
  it("las variables de color del tema van en el contenedor", async () => {
    await mount();
    const st = (host.querySelector(".qk-wrap") as HTMLElement).style;
    for (const v of ["--qk-panel", "--qk-key", "--qk-text", "--qk-accent", "--qk-focus"]) expect(st.getPropertyValue(v), v).not.toBe("");
  });
  it("closing añade la clase de salida; lite la de sin animaciones", async () => {
    await mount({ closing: true, lite: true });
    const c = host.querySelector(".qk-wrap")!.className;
    expect(c).toContain("qk-out"); expect(c).toContain("qk-lite");
  });
});

describe("teclado grande: navegación con la cruceta (la estructura que Steam necesita)", () => {
  // Con filas de div sueltos Abajo iba a la tecla de la derecha y Arriba a la de la izquierda (medido en la Ally con dev.120).
  it("el teclado es una columna de filas: cada fila es una fila de teclas y mantiene la columna al entrar con ↑/↓", async () => {
    await mount();
    expect(host.querySelector(".qk-wrap")!.getAttribute("data-fc")).toBe("column");
    expect(host.querySelector(".qk-body")!.getAttribute("data-fc")).toBe("column");
    expect(host.querySelector(".qk-bar")!.getAttribute("data-fc")).toBe("row");
    const rs = [...host.querySelectorAll(".qk-row")];
    expect(rs).toHaveLength(5);
    for (const r of rs) { expect(r.getAttribute("data-fc")).toBe("row"); expect(r.getAttribute("data-nep")).toBe("2"); }
  });
  it("lo mismo en las páginas de símbolos y «Más»", async () => {
    await mount();
    for (const id of ["sym", "abc", "more"]) {
      await click(id);
      const rs = [...host.querySelectorAll(".qk-row")];
      expect(rs, id).toHaveLength(5);
      for (const r of rs) { expect(r.getAttribute("data-fc")).toBe("row"); expect(r.getAttribute("data-nep")).toBe("2"); }
    }
  });
  it("cada tecla cuelga directamente de su fila (sin filas de por medio que rompan la navegación)", async () => {
    await mount();
    for (const r of host.querySelectorAll(".qk-row")) for (const b of r.querySelectorAll(".qk")) expect(b.closest(".qk-row")).toBe(r);
  });
  it("la leyenda del mando (X, Y, ☰, B) está dentro del teclado", async () => {
    await mount();
    const t = host.querySelector(".qk-legend")!.textContent!;
    for (const w of ["Borrar", "Espacio", "Intro", "Cerrar"]) expect(t).toContain(w);
  });
});

describe("teclado grande: pulsar", () => {
  it("una letra se manda a la app y sale en la vista previa", async () => {
    await mount();
    await click("c:q"); await click("c:w");
    expect(key.mock.calls.map((c) => c[0])).toEqual(["q", "w"]);
    expect(preview()).toContain("qw");
  });
  it("Mayús + letra manda la mayúscula y la tecla se apaga; dos toques = Bloq", async () => {
    await mount();
    await click("shift");
    expect(btn("shift").getAttribute("aria-pressed")).toBe("true");
    expect(btn("c:q").textContent).toBe("Q");
    await click("c:q");
    expect(lastCall()[0]).toBe("Q");
    expect(btn("c:q").textContent).toBe("q");
    await click("shift"); await click("shift");
    expect(btn("shift").textContent).toContain("⇪");
    await click("c:a"); await click("c:b");
    expect(key.mock.calls.slice(-2).map((c) => c[0])).toEqual(["A", "B"]);
  });
  it("123 enseña los símbolos con la misma altura y ABC vuelve; las teclas de símbolo se mandan", async () => {
    await mount();
    await click("sym");
    expect(rows()).toHaveLength(5);
    expect(btn("c:@")).toBeTruthy(); expect(btn("c:q")).toBeNull();
    await click("c:@");
    expect(lastCall()[0]).toBe("@");
    await click("abc");
    expect(btn("c:q")).toBeTruthy();
  });
  it("«Más»: 5 filas, atajos con Ctrl, y Ctrl pegajoso", async () => {
    await mount();
    await click("more");
    expect(rows()).toHaveLength(5);
    await click("copy");
    expect(lastCall()).toEqual(["c", null, ["ctrl"]]);
    await click("ctrl");
    expect(btn("ctrl").className).toContain("qk-on");
    await click("tab");
    expect(lastCall()).toEqual([null, "Tab", ["ctrl"]]);
    expect(btn("ctrl").className).not.toContain("qk-on");
  });
  it("Intro, borrar y espacio mandan sus teclas; un atajo con Ctrl no se refleja en la vista previa", async () => {
    await mount();
    await click("c:h"); await click("space"); await click("bksp");
    expect(key.mock.calls.map((c) => c[0] ?? c[1])).toEqual(["h", " ", "BackSpace"]);
    expect(preview()).toContain("h");
    await click("more"); await click("paste");
    expect(preview()).toContain("h");   // sigue igual: el atajo no escribe en la vista previa
    await click("abc"); await click("enter");
    expect(lastCall()[1]).toBe("Return");
  });
  it("si el backend falla se muestra el error y se avisa; el siguiente envío lo borra", async () => {
    const notify = vi.fn();
    await mount({ notify });
    key.mockImplementationOnce(async () => ({ ok: false, error: "sin ventana" }));
    await click("c:a");
    expect(host.querySelector(".qk-err")!.textContent).toContain("sin ventana");
    expect(notify).toHaveBeenCalled();
    await click("c:b");
    expect(host.querySelector(".qk-err")).toBeNull();
  });
  it("si la llamada al backend revienta no rompe el teclado", async () => {
    await mount();
    key.mockImplementationOnce(async () => { throw new Error("x"); });
    await click("c:a");
    expect(host.querySelector(".qk-err")).not.toBeNull();
    await click("c:b");
    expect(lastCall()[0]).toBe("b");
  });
  it("modo prueba (__qamRailKbDry): refleja la pulsación pero no escribe en la app", async () => {
    (window as unknown as Record<string, unknown>).__qamRailKbDry = true;
    await mount();
    await click("c:a");
    expect(key).not.toHaveBeenCalled();
    expect(preview()).toContain("a");
  });
  it("pulsar muy seguido (sin esperar entre toques) no pierde ni repite teclas", async () => {
    await mount();
    await act(async () => { for (const id of ["c:h", "c:o", "c:l", "c:a"]) btn(id).click(); });
    await flush();
    expect(key.mock.calls.map((c) => c[0])).toEqual(["h", "o", "l", "a"]);
  });
  it("✕ Cerrar llama a onClose", async () => {
    const onClose = vi.fn();
    await mount({ onClose });
    await click("close");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("teclado grande: mando", () => {
  it("LT = Mayús, RT = símbolos y de vuelta, L3 = Bloq, LB/RB = cursor", async () => {
    await mount();
    await pad(7); expect(btn("c:q").textContent).toBe("Q");
    await pad(15); await flush(); // el duplicado de menos de 60 ms con otro botón no se descarta: son botones distintos
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.now() + 500);
    await pad(8); expect(btn("c:@")).toBeTruthy();
    vi.setSystemTime(Date.now() + 500);
    await pad(8); expect(btn("c:q")).toBeTruthy();
    vi.setSystemTime(Date.now() + 500);
    await pad(5); await flush();
    expect(lastCall()).toEqual([null, "Left", null]);
    vi.setSystemTime(Date.now() + 500);
    await pad(6); await flush();
    expect(lastCall()).toEqual([null, "Right", null]);
  });
  it("el mismo botón llegando dos veces en menos de 60 ms (prop + evento DOM) cuenta una sola vez", async () => {
    await mount();
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(1_000_000);
    await pad(7); await pad(7);
    expect(btn("c:q").textContent).toBe("Q");   // dos veces = apagado otra vez si no se descartara
  });
  it("un botón que no es de teclado se ignora", async () => {
    await mount();
    await pad(0); await pad(9);
    expect(key).not.toHaveBeenCalled(); expect(btn("c:q").textContent).toBe("q");
  });
});

describe("teclado grande: repetición al mantener", () => {
  it("⌫ mantenida se repite y el clic al soltar no cuenta; un toque corto manda una sola vez", async () => {
    vi.useFakeTimers();
    await mount();
    const cell = btn("bksp").parentElement!;
    await act(async () => { cell.dispatchEvent(new Event("pointerdown", { bubbles: true })); vi.advanceTimersByTime(380 + 55 * 3 + 5); });
    await act(async () => { cell.dispatchEvent(new Event("pointerup", { bubbles: true })); });
    const reps = key.mock.calls.length;
    expect(reps).toBeGreaterThanOrEqual(3);
    await act(async () => { btn("bksp").click(); });       // el clic que llega al soltar
    expect(key.mock.calls.length).toBe(reps);               // se ignora
    await act(async () => { btn("bksp").click(); });       // un toque nuevo sí cuenta
    expect(key.mock.calls.length).toBe(reps + 1);
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(key.mock.calls.length).toBe(reps + 1);           // sin repeticiones colgadas
  });
});

describe("teclado grande: Intro cierra, como al buscar en el móvil", () => {
  it("la tecla Intro y Start mandan Return y después cierran", async () => {
    const onClose = vi.fn();
    await mount({ onClose });
    await click("enter");
    expect(lastCall()).toEqual([null, "Return", null]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it("si no se pudo escribir, se queda abierto para que se vea el aviso", async () => {
    key.mockImplementation(async () => ({ ok: false, error: "no hay app de escritorio delante" }));
    const onClose = vi.fn();
    await mount({ onClose });
    await click("enter");
    expect(onClose).not.toHaveBeenCalled();
    expect(preview()).toContain("No se pudo escribir");
  });
  it("las demás teclas no cierran", async () => {
    const onClose = vi.fn();
    await mount({ onClose });
    await click("c:a");
    await click("bksp");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("teclado grande: subirlo o bajarlo a mano", () => {
  it("el botón dice hacia dónde va, llama a onMove y no escribe nada", async () => {
    const onMove = vi.fn();
    await mount({ onClose: vi.fn(), onMove, top: false });
    expect(btn("move").textContent).toContain("Subir");
    await click("move");
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(key).not.toHaveBeenCalled();
  });
  it("arriba ofrece bajar; en el panel (sin onMove) no sale", async () => {
    await mount({ onMove: vi.fn(), top: true });
    expect(btn("move").textContent).toContain("Bajar");
    act(() => root?.unmount()); host.remove();
    await mount();
    expect(btn("move")).toBeNull();
  });
});
