// Instalar un juego nuevo desde Steam: una página con tres pasos (tu copia, versión, instalar). El botón azul hace siempre
// lo siguiente que falta. Quien decide y trabaja es Forgeinator (`hub.nuevo` y forgeinatord); aquí solo se pide y se mira.
import { useCallback, useEffect, useRef, useState, type FC } from "react";
import { ConfirmModal, Focusable, ModalRoot, Navigation, showModal } from "@decky/ui";
import { callable, openFilePicker, toaster } from "@decky/api";
import { playGame } from "./GameSheet";
import { openForgePage } from "./ForgePage";
import { copyStep, copyText, isActive, jobFor, jobText, nextStep, sizeText, type Copy, type Job, type Plan } from "./forgeModel";
import { toGame, type ForgeCard, type SelectorStore } from "./selectorModel";
import { STEAM_CSS } from "./forgeStyle";

export const FORGE_NEW = "/qam-rail/forge-new";

const forgePlan = callable<[id: string, tag: string], Plan>("forge_plan");
const forgeCopies = callable<[id: string], { ok: boolean; error?: string; rows?: Copy[] }>("forge_copies");
const forgeUse = callable<[id: string, path: string, anyway: boolean], { ok: boolean; error?: string; ask?: boolean }>("forge_use");
const forgeNew = callable<[id: string, tag: string], { ok: boolean; error?: string }>("forge_new");
const forgeJobs = callable<[], { jobs?: Job[] }>("forge_jobs");
const forgeGames = callable<[], ForgeCard[]>("forge_games");
const forgeOpen = callable<[key: string], { ok: boolean }>("forge_open");

let picked = { id: "", name: "" };
export function openForgeNew(id: string, name: string): void {
  picked = { id, name };
  Navigation.Navigate(FORGE_NEW);
}

const say = (body: string) => toaster.toast({ title: "Forge", body });

/** Hoja con una lista para elegir una fila. */
const Pick: FC<{ closeModal?: () => void; title: string; rows: { key: string; a: string; b: string; off?: boolean; run: () => void }[] }> = ({ closeModal, title, rows }) => (
  <ModalRoot closeModal={closeModal}>
    <style>{STEAM_CSS}</style>
    <div className="sf-head">{title}</div>
    <Focusable flow-children="column">
      {rows.map((r, i) => (
        <Focusable key={r.key} noFocusRing preferredFocus={i === 0} className={r.off ? "sf-row sf-off" : "sf-row"} onActivate={() => { closeModal?.(); r.run(); }}>
          <span>{r.a}</span><span className="sf-side">{r.b}</span>
        </Focusable>
      ))}
    </Focusable>
  </ModalRoot>
);

export const ForgeNew: FC = () => {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [tag, setTag] = useState("");
  const [found, setFound] = useState<Copy[] | null>(null);
  const [job, setJob] = useState<Job | undefined>();
  const [asking, setAsking] = useState(false);
  const alive = useRef(true);
  const root = useRef<HTMLDivElement>(null);

  const load = useCallback((version: string) => {
    void forgePlan(picked.id, version).then((p) => {
      if (!alive.current) return;
      setPlan(p);
      // Tu copia se busca sola al abrir; confirmarla es tuyo.
      if (p.ok && p.need && !p.copy && !p.installed && !p.why_app) void forgeCopies(picked.id).then((r) => alive.current && setFound(r.rows ?? []), () => alive.current && setFound([]));
    }, () => alive.current && setPlan({ ok: false, error: "Forgeinator no respondió" }));
  }, []);
  const watch = useCallback(async () => {
    const r = await forgeJobs().catch(() => null);
    if (!alive.current) return;
    const j = jobFor(r?.jobs, picked.id);
    setJob(j);
    if (isActive(j)) window.setTimeout(() => void watch(), 1000);
    else if (j?.state === "done") load("");
  }, [load]);
  useEffect(() => { alive.current = true; load(""); void watch(); return () => { alive.current = false; }; }, [load, watch]);
  const ready = !!plan;
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => root.current?.querySelector<HTMLElement>(".sf-main")?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [ready]);

  const openApp = () => void forgeOpen(plan?.installed && plan.lid ? `forgeinator:${plan.lid}` : `forgeinator:cat:${picked.id}`).then((r) => { if (!r?.ok) say("No se pudo abrir Forgeinator"); });

  const use = async (path: string, anyway: boolean): Promise<void> => {
    const r = await forgeUse(picked.id, path, anyway).catch(() => ({ ok: false, error: "no respondió", ask: false }));
    if (r.ok) { load(tag); return; }
    if (r.ask) {
      showModal(<ConfirmModal strTitle="No se puede comprobar" strDescription={`Este juego no publica datos para verificar ${path.split("/").pop()}. ¿Usarlo como tu copia?`}
        strOKButtonText="Usarlo" strCancelButtonText="Cancelar" onOK={() => void use(path, true)} />);
      return;
    }
    say(`Ese archivo no sirve: ${r.error}`);
  };
  const browse = () => void openFilePicker(0 as never, "/home", true, true).then((f: { path?: string; realpath?: string }) => use(f.realpath || f.path || "", false), () => undefined);
  const chooseCopy = () => showModal(<Pick title="Tu copia del juego" rows={[
    ...(found ?? []).map((c) => ({ key: c.path, a: c.name, b: copyText(c), off: c.v === "no", run: () => (c.v === "no" ? say(c.why) : void use(c.path, false)) })),
    { key: "browse", a: "Buscar en otra carpeta…", b: "explorador de archivos", run: browse },
  ]} />);
  const chooseVersion = () => showModal(<Pick title="Versión a instalar" rows={(plan?.versions ?? []).map((v) => ({
    key: v.tag, a: v.tag, b: [v.prerelease ? "previa" : "", v.date].filter(Boolean).join(" · "), run: () => { setTag(v.tag); setPlan(null); load(v.tag); },
  }))} />);

  const install = async () => {
    if (asking || !plan?.tag) return;
    setAsking(true);
    const r = await forgeNew(picked.id, plan.tag).catch(() => ({ ok: false, error: "no respondió" }));
    if (!alive.current) return;
    setAsking(false);
    if (r.ok) void watch(); else say(`No se instala: ${r.error}`);
  };
  const play = async () => {
    const card = (await forgeGames().catch(() => [])).find((c) => c.key === `forgeinator:${plan?.lid}`);
    const store = (window as unknown as { appStore?: SelectorStore }).appStore;
    const app = card && store?.allApps?.find((a) => (a.appid ?? 0) >>> 0 === card.appid >>> 0);
    if (app) playGame(toGame(app, store!)); else say("Todavía no aparece en Steam: mira en Forge");
  };

  const next = nextStep(plan, job);
  const main = {
    loading: { label: "Cargando…", run: () => undefined },
    copy: { label: "Elegir mi copia", run: chooseCopy },
    install: { label: asking ? "Preparando…" : "Instalar", run: () => void install() },
    wait: { label: "Ver en Descargas", run: () => Navigation.Navigate("/library/downloads") },
    done: { label: "Jugar", run: () => void play() },
    app: { label: "Abrir en Forgeinator", run: openApp },
  }[next];
  const step = (n: number, done: boolean, name: string, text: string, side: string, run?: () => void) => (
    <Focusable noFocusRing className={done ? "sf-row sf-step sf-ok" : "sf-row sf-step"} onActivate={run ?? (() => undefined)}>
      <span className="sf-n">{done ? "✓" : n}</span><span className="sf-stepname">{name}</span><span className="sf-steptext">{text}</span><span className="sf-side">{side}</span>
    </Focusable>
  );
  const done = next === "done";
  return (
    <div className="sf" ref={root}>
      <style>{STEAM_CSS}</style>
      <div className="sf-title">{plan?.name ?? picked.name}</div>
      <div className="sf-note">{[plan?.platform, plan?.repo].filter(Boolean).join(" · ") || (plan ? "" : "Cargando…")}</div>
      {plan && !done && (plan.why_app || plan.occupied || !plan.ok) && (
        <div className="sf-warn">{plan.error || (plan.occupied ? "La carpeta del juego ya tiene archivos: revísala en la app" : `Aquí no se puede: ${plan.why_app}`)}</div>
      )}
      <Focusable flow-children="column">
        {plan?.ok && !plan.why_app && !plan.occupied && (
          <>
            {step(1, done || !plan.need || !!plan.copy, "Tu copia", done ? "Lista" : copyStep(plan, found), plan.need && !done ? "Elegir" : "", plan.need && !done ? chooseCopy : undefined)}
            {step(2, done, "Versión", tag || plan.tag || "", done || (plan.versions?.length ?? 0) < 2 ? "" : "Cambiar", done ? undefined : chooseVersion)}
            {step(3, done, done ? "Instalado" : "Instalar", job ? (job.state === "done" ? job.message : jobText(job)) : "Descargar, colocar tu copia y añadir a Steam", "")}
          </>
        )}
        {job && isActive(job) && <div className="sf-bar"><i style={{ width: `${Math.round(job.progress * 100)}%` }} /></div>}
        <Focusable className="sf-acts" flow-children="row">
          <Focusable noFocusRing className="sf-row sf-main" onActivate={main.run}>{main.label}</Focusable>
          {done && plan?.lid && <Focusable noFocusRing className="sf-row" onActivate={() => openForgePage(`forgeinator:${plan.lid}`, plan.name ?? picked.name)}>Versiones</Focusable>}
          {next !== "app" && next !== "loading" && <Focusable noFocusRing className="sf-row" onActivate={openApp}>Abrir en Forgeinator</Focusable>}
        </Focusable>
      </Focusable>
      {plan?.ok && next === "install" && <div className="sf-note">{sizeText(plan)} · tu archivo original no se mueve</div>}
    </div>
  );
};
