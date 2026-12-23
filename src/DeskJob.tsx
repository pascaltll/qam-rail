// Encargos sueltos de la capa de apps, sin la mesa: la hoja que tapa mientras se abre una app desde el panel, y la pregunta de Select + B (cerrar).
import { useEffect, useMemo, useRef, useState, type FC } from "react";

import { noteSkin, uiPrefs } from "./appearance";
import { Ask, stuckAsk, type AskData } from "./Ask";
import { tuneNote } from "./note";
import { closeDesktopApp, desktopFront, desktopRule, desktopShown, killDesktopApp, loadRunning, openDesktopApp, runningAppsCached } from "./qamDesktop";
import type { SwitcherJob } from "./switcher";
import { tabletCss } from "./tabletCss";
import { fly } from "./tabletFly";
import { AppGlyph, COLORS } from "./ui";

/** Hoja de estilos de la mesa con el aspecto elegido. */
export const mesaCss = (): string => (noteSkin() && uiPrefs().apps !== false ? tuneNote(tabletCss(), uiPrefs())
  : tabletCss({ panel: COLORS.panel, card: COLORS.card, track: COLORS.track, text: COLORS.text, muted: COLORS.muted, accent: COLORS.accent, onAccent: COLORS.onAccent }));

export const DeskJob: FC<{ job: SwitcherJob; shown: boolean; close: () => void }> = ({ job, shown, close }) => {
  const [ask, setAsk] = useState<AskData | null>(null);
  const [slow, setSlow] = useState(false);
  const sheet = useRef<HTMLDivElement | null>(null);
  const seed = useRef<HTMLDivElement | null>(null);
  const css = useMemo(mesaCss, []);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const failed = (name: string, error?: string | null) => { if (sheet.current) sheet.current.style.visibility = "hidden"; setAsk({ title: `No se pudo abrir ${name}`, text: error ?? "?", opts: [{ label: "Volver", main: true, onTap: close }] }); };

  const open = async (key: string, name: string, run: ReturnType<typeof openDesktopApp>) => {
    setAsk(null);
    const up = sheet.current ? fly(sheet.current, seed.current, "abrir") : Promise.resolve();
    const late = window.setTimeout(() => { if (live.current) setSlow(true); }, 4000);
    const r = await run;
    if (r.ok && !r.already) await desktopShown(key, 45).catch(() => null);
    await up;
    window.clearTimeout(late);
    if (!live.current) return;
    if (r.ok) close(); else failed(name, r.error);
  };
  const quit = async (key: string, name: string) => {
    setAsk({ title: `Cerrando ${name}…`, opts: [] });
    const r = await closeDesktopApp(key, name);
    if (!live.current) return;
    if (r.ok) { close(); return; }
    if (r.error) { setAsk({ title: `No se pudo cerrar ${name}`, text: r.error, opts: [{ label: "Volver", main: true, onTap: close }] }); return; }
    setAsk(stuckAsk(name, r.state, { show: close, leave: close, kill: () => { void killDesktopApp(key, name).then(close, close); } }));
  };

  useEffect(() => {
    if (!shown) return;
    if (job.kind === "abrir") {
      const go = () => void open(job.key, job.name, job.run ?? openDesktopApp(job.key, job.name));
      if (job.warn) setAsk({ title: job.name, text: job.warn, opts: [{ label: "Abrir de todos modos", main: true, onTap: () => { void desktopRule(job.key, null, null, true); go(); } }, { label: "Volver", onTap: close }] });
      else go();
      return;
    }
    void Promise.all([desktopFront().catch(() => ({ key: null })), loadRunning(true)]).then(([f]) => {
      if (!live.current) return;
      const a = runningAppsCached().find((x) => x.key === f?.key);
      if (!a) { close(); return; }
      setAsk({ title: `¿Cerrar ${a.name}?`, opts: [{ label: "Cerrar", main: true, onTap: () => void quit(a.key, a.name) }, { label: "Volver a la app", onTap: close }] });
    });
  }, [shown]);

  return (
    <div data-qmesa="1" data-bare="1" {...((shown ? { "data-in": "1" } : {}) as object)}>
      <style>{css}</style>
      <div ref={seed} data-seed="1" />
      <div ref={sheet} data-sheet="1" onClick={() => { if (slow) close(); }}>
        <div>
          {job.kind === "abrir" && <AppGlyph name={job.name} src={job.icon} size={84} />}
          {job.kind === "abrir" && <div data-name="1">{job.name}</div>}
          {slow && <div data-sub="1">Sigue abriéndose. Toca para volver.</div>}
        </div>
      </div>
      {ask && <Ask {...ask} onClose={close} />}
    </div>
  );
};
