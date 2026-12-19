// Versiones de un juego de Forgeinator como página de Steam, sin arrancar su app: verlas, instalar una y seguir el progreso.
// Quien descarga e instala es forgeinatord; aquí solo se pide y se mira.
import { useCallback, useEffect, useRef, useState, type FC } from "react";
import { ConfirmModal, Focusable, Navigation, showModal } from "@decky/ui";
import { callable, toaster } from "@decky/api";
import { isActive, jobFor, jobText, releaseText, type Copy, type Job, type Release } from "./forgeModel";
import { STEAM_CSS } from "./forgeStyle";
import { chooseCopyFor } from "./ForgeCopy";

export const FORGE_ROUTE = "/qam-rail/forge";

interface Versions { ok: boolean; error?: string; installed?: string; checked?: number; releases?: Release[] }

const forgeMine = callable<[key: string], Mine>("forge_mine");
const forgeCopies = callable<[id: string], { rows?: Copy[] }>("forge_copies");
interface Mine { ok: boolean; id?: string; need?: boolean; copy_name?: string }
const forgeVersions = callable<[key: string], Versions>("forge_versions");
const forgeOpen = callable<[key: string], { ok: boolean }>("forge_open");
const forgeInstall = callable<[key: string, tag: string, clean: boolean], { ok: boolean; error?: string; job?: string }>("forge_install");
const forgeJobs = callable<[], { ok: boolean; jobs?: Job[] }>("forge_jobs");

let picked = { key: "", name: "" };
/** Elige el juego y abre la página. */
export function openForgePage(key: string, name: string): void {
  picked = { key, name };
  Navigation.Navigate(FORGE_ROUTE);
}

const say = (body: string) => toaster.toast({ title: "Forgeinator", body });
const gameId = () => picked.key.split(":")[1] ?? "";

export const ForgePage: FC = () => {
  const [data, setData] = useState<Versions | null>(null);
  const [job, setJob] = useState<Job | undefined>();
  const [asking, setAsking] = useState(false);
  const [mine, setMine] = useState<Mine | null>(null);
  const [looking, setLooking] = useState(false);
  const alive = useRef(true);
  const was = useRef(false);
  const load = useCallback(() => {
    const done = (v: Versions) => { if (alive.current) setData(v); };
    void forgeVersions(picked.key).then(done, () => done({ ok: false, error: "Forgeinator no respondió" }));
  }, []);
  // Mira el trabajo de este juego; mientras siga, vuelve a mirar cada segundo (también si se salió y se volvió a entrar).
  const watch = useCallback(async () => {
    const r = await forgeJobs().catch(() => null);
    if (!alive.current) return;
    const j = jobFor(r?.jobs, gameId());
    if (isActive(j)) { was.current = true; setJob(j); window.setTimeout(() => void watch(), 1000); return; }
    if (was.current) { was.current = false; setJob(j); load(); if (j) say(j.message || jobText(j)); }
  }, [load]);
  useEffect(() => { alive.current = true; load(); void watch(); return () => { alive.current = false; }; }, [load, watch]);

  const loadMine = useCallback(() => void forgeMine(picked.key).then((m) => { if (alive.current) setMine(m); }, () => undefined), []);
  useEffect(loadMine, [loadMine]);
  const copy = async () => {
    if (looking || !mine?.id) return;
    setLooking(true);
    const r = await forgeCopies(mine.id).catch(() => null);
    if (!alive.current) return;
    setLooking(false);
    chooseCopyFor(mine.id, r?.rows ?? [], (path, placed) => {
      say(placed ? "Copia enlazada y colocada en la carpeta del juego" : `Copia enlazada. Si el juego la pide, elige: ${path}`);
      loadMine();
    });
  };
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => root.current?.querySelector<HTMLElement>(".sf-row")?.focus(), 60);
    return () => window.clearTimeout(t);
  }, []);
  const open = () => void forgeOpen(picked.key).then((r) => { if (!r?.ok) say("No se pudo abrir Forgeinator"); });
  const install = async (tag: string, clean: boolean) => {
    setAsking(true);
    const r = await forgeInstall(picked.key, tag, clean).catch(() => ({ ok: false, error: "no respondió" }));
    if (!alive.current) return;
    setAsking(false);
    if (!r.ok) { say(`No se instala: ${r.error}`); return; }
    was.current = true;
    void watch();
  };
  const choose = (r: Release) => {
    if (r.installed) { say("Ya tienes esa versión"); return; }
    if (!r.linux) { say("Sin build de Linux: instálala en Forgeinator"); return; }
    if (asking || isActive(job)) { say("Hay una instalación en marcha"); return; }
    showModal(<ConfirmModal strTitle={`Instalar ${r.tag}`} strOKButtonText="Limpia (recomendada)" strMiddleButtonText="Por encima" strCancelButtonText="Cancelar"
      strDescription="Limpia aparta tu copia actual a «.prev» y recupera tus partidas y ajustes. Por encima cambia solo los archivos del programa."
      onOK={() => void install(r.tag, true)} onMiddleButton={() => void install(r.tag, false)} />);
  };

  const rows = data?.releases ?? [];
  const checked = data?.checked ? new Date(data.checked * 1000).toLocaleDateString("es") : "";
  return (
    <div className="sf" ref={root}>
      <style>{STEAM_CSS}</style>
      <div className="sf-title">{picked.name}</div>
      <div className="sf-note">
        {!data ? "Cargando…" : !data.ok ? data.error : rows.length === 0 ? "Sin versiones guardadas: ábrelo una vez en Forgeinator." : `Versiones consultadas el ${checked}`}
      </div>
      {(asking || job) && (
        <div className="sf-job">
          {job ? jobText(job) : "Preparando…"}
          {job && isActive(job) && <div className="sf-bar"><i style={{ width: `${Math.round(job.progress * 100)}%` }} /></div>}
        </div>
      )}
      <Focusable flow-children="column">
        <Focusable noFocusRing preferredFocus className="sf-row" onActivate={open}>Gestionar en Forgeinator</Focusable>
        {mine?.ok && mine.need && (
          <Focusable noFocusRing className="sf-row" onActivate={() => void copy()}>
            <span>Tu copia</span><span className="sf-side">{looking ? "Buscando…" : mine.copy_name || "Sin enlazar"}</span>
          </Focusable>
        )}
        {rows.map((r) => (
          <Focusable key={r.tag} noFocusRing className="sf-row" onActivate={() => choose(r)}>
            <span>{r.tag}</span><span>{releaseText(r)}</span>
          </Focusable>
        ))}
      </Focusable>
    </div>
  );
};
