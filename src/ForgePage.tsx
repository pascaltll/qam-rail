// Prueba (camino C, paso 3): las versiones de un juego de Forgeinator como página de Steam, sin arrancar su app. Solo lectura.
import { useEffect, useState, type FC } from "react";
import { Focusable, Navigation } from "@decky/ui";
import { callable, toaster } from "@decky/api";
import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { uiPrefs } from "./appearance";
import { INK, PAPER, tuneNote } from "./note";

export const FORGE_ROUTE = "/qam-rail/forge";

export interface Release { tag: string; date: string; prerelease: boolean; installed: boolean; newer: boolean; linux: number; windows: number }
interface Versions { ok: boolean; error?: string; installed?: string; checked?: number; releases?: Release[] }

const forgeVersions = callable<[key: string], Versions>("forge_versions");
const forgeOpen = callable<[key: string], { ok: boolean }>("forge_open");

let picked = { key: "", name: "", at: 0 };
/** Elige el juego y abre la página (el instante sirve para medir lo que tarda en verse). */
export function openForgePage(key: string, name: string): void {
  picked = { key, name, at: performance.now() };
  Navigation.Navigate(FORGE_ROUTE);
}

const CSS = `
@font-face{font-family:qrHand;src:url("${handFont}")}@font-face{font-family:qrTitle;src:url("${titleFont}")}
.qf{position:absolute;inset:0;overflow-y:auto;padding:48px 36px 56px;box-sizing:border-box;color:${INK};font-family:qrHand,sans-serif;background:${PAPER} radial-gradient(#cdc3ac 1px,transparent 1.3px);background-size:16px 16px}
.qf-title{font:30px qrTitle,sans-serif}.qf-title span{padding:0 8px;background:linear-gradient(transparent 55%,#ffd630 55%,#ffd630 90%,transparent 90%)}
.qf-note{font-size:14px;opacity:.7;margin:4px 0 14px}
.qf-row{display:flex;justify-content:space-between;gap:12px;padding:9px 14px;margin-bottom:6px;border:2px solid rgba(128,128,128,.35);border-radius:8px;font-size:18px}
.qf-row.gpfocus{background:#ffd630;border-color:#ffd630;color:#2b2e32}`;

/** Lo que dice cada fila a la derecha. Puro (probado). */
export const releaseText = (r: Release): string =>
  [r.installed ? "instalada" : r.newer ? "nueva" : "", r.prerelease ? "previa" : "", r.date].filter(Boolean).join(" · ");

export const ForgePage: FC = () => {
  const [data, setData] = useState<Versions | null>(null);
  const [ms, setMs] = useState(0);
  useEffect(() => {
    let on = true;
    const done = (v: Versions) => { if (on) { setData(v); setMs(Math.round(performance.now() - picked.at)); } };
    void forgeVersions(picked.key).then(done, () => done({ ok: false, error: "Forgeinator no respondió" }));
    return () => { on = false; };
  }, []);
  const open = () => void forgeOpen(picked.key).then((r) => { if (!r?.ok) toaster.toast({ title: "QAM Rail", body: "No se pudo abrir Forgeinator" }); });
  const rows = data?.releases ?? [];
  const checked = data?.checked ? new Date(data.checked * 1000).toLocaleDateString("es") : "";
  return (
    <div className="qf">
      <style>{tuneNote(CSS, uiPrefs())}</style>
      <div className="qf-title"><span>{picked.name}</span></div>
      <div className="qf-note">
        {!data ? "Cargando…" : !data.ok ? data.error : rows.length === 0 ? "Sin versiones guardadas: ábrelo una vez en Forgeinator."
          : `Versiones · consultadas el ${checked} · listas en ${ms} ms (prueba)`}
      </div>
      <Focusable flow-children="column">
        <Focusable noFocusRing preferredFocus className="qf-row" onActivate={open}>Gestionar en Forgeinator</Focusable>
        {rows.map((r) => (
          <Focusable key={r.tag} noFocusRing className="qf-row" onActivate={open}>
            <span>{r.tag}</span><span>{releaseText(r)}</span>
          </Focusable>
        ))}
      </Focusable>
    </div>
  );
};
