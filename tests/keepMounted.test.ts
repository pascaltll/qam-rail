import { describe, expect, it } from "vitest";
import { COMPOSITION_LEVEL, COMPOSITION_REASON, createMounted, usable, type MountEnv } from "../src/keepMounted";
import { isPanelHidden, setPanelHidden, subscribePanelHidden } from "../src/panelHidden";

function fake(opts: { failHide?: boolean } = {}) {
  const calls: string[] = [];
  const tree = (n: string) => ({
    SetIsEnabled: (on: boolean) => { calls.push(`${n}.enabled=${on}`); },
    Activate: () => { calls.push(`${n}.activate`); },
    Deactivate: () => { calls.push(`${n}.deactivate`); },
    m_Root: { BTakeFocus: (x: number) => { calls.push(`${n}.focus${x}`); } },
  });
  const env: MountEnv = {
    comp: {
      AddMinimumCompositionStateRequest: (l: number, r: string) => { calls.push(`add ${l} ${r}`); },
      ChangeMinimumCompositionStateRequest: (l: number, f: unknown, r: string) => { if (opts.failHide) throw new Error("x"); calls.push(`change ${l} ${f} ${r}`); },
    },
    main: tree("main"), panel: tree("panel"), layer: { style: { visibility: "" } },
  };
  return { env, calls };
}

describe("panel montado", () => {
  it("esconde: capa invisible, árbol sin mando, pantalla principal activa y petición retirada", () => {
    const { env, calls } = fake();
    const m = createMounted(env);
    expect(m.hide()).toBe(true);
    expect(env.layer.style.visibility).toBe("hidden");
    expect(calls).toEqual(["panel.enabled=false", "panel.deactivate", "main.activate", `change ${COMPOSITION_LEVEL} null ${COMPOSITION_REASON}`]);
    expect(m.hidden).toBe(true);
  });
  it("muestra: capa visible, petición devuelta y foco al panel", () => {
    const { env, calls } = fake();
    const m = createMounted(env);
    m.hide(); calls.length = 0;
    expect(m.show()).toBe(true);
    expect(env.layer.style.visibility).toBe("");
    expect(calls).toEqual([`add ${COMPOSITION_LEVEL} ${COMPOSITION_REASON}`, "panel.enabled=true", "panel.activate", "panel.focus3"]);
    expect(m.hidden).toBe(false);
  });
  it("antes de un cierre real devuelve la petición una sola vez", () => {
    const { env, calls } = fake();
    const m = createMounted(env);
    m.hide(); calls.length = 0;
    m.restoreRequest(); m.restoreRequest();
    expect(env.layer.style.visibility).toBe("");   // Steam reutiliza la capa: no puede quedar invisible
    expect(calls).toEqual([`add ${COMPOSITION_LEVEL} ${COMPOSITION_REASON}`]);
  });
  it("sin esconder no devuelve nada (la cuenta no sube)", () => {
    const { env, calls } = fake();
    createMounted(env).restoreRequest();
    expect(calls).toEqual([]);
  });
  it("si esconder falla, deshace y no queda escondido", () => {
    const { env } = fake({ failHide: true });
    const m = createMounted(env);
    expect(m.hide()).toBe(false);
    expect(m.hidden).toBe(false);
    expect(env.layer.style.visibility).toBe("");
  });
  it("al despertar vuelve a desactivar el árbol, pero solo si está escondido", () => {
    const { env, calls } = fake();
    const m = createMounted(env);
    m.reapply(); expect(calls).toEqual([]);
    m.hide(); calls.length = 0;
    m.reapply();
    expect(calls).toEqual(["panel.enabled=false", "panel.deactivate", "main.activate"]);
  });
  it("usable: pide todo lo necesario", () => {
    const { env } = fake();
    expect(usable(env)).toBe(true);
    expect(usable({ ...env, comp: undefined } as never)).toBe(false);
    expect(usable(null)).toBe(false);
  });
  it("el aviso de escondido llega a quien se suscribe, una vez por cambio", () => {
    let n = 0;
    const off = subscribePanelHidden(() => { n++; });
    setPanelHidden(true); setPanelHidden(true); setPanelHidden(false);
    off();
    expect(n).toBe(2); expect(isPanelHidden()).toBe(false);
  });
});
