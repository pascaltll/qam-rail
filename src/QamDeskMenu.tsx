// Menú de una app de escritorio (mantener pulsado en táctil, X con el mando): Mostrar · Minimizar · Cerrar · Forzar cierre.
import { useEffect, useRef, useState, type FC } from "react";

import {
  closeDesktopApp, desktopOpts, killDesktopApp, loadRunning, SCALES, scaleLabel, type DeskOpts, menuOptions, minimizeDesktopApp, openDesktopApp, runningCached,
} from "./qamDesktop";
import { openFromPanel } from "./deskLaunch";
import { takeFocus } from "./nav";
import { appsControl } from "./qamApps";
import { AppGlyph, COLORS, ICONS2, Row, Segments, ToggleRow, cardStyle } from "./ui";
import { SectionLabel, StatusDot, Tile } from "./uiKit";

/** `qam`: app de QAM (MiniTube…) con las órdenes de su lanzador; sin él, app de escritorio. */
export const DeskMenu: FC<{ app: { key: string; name: string; warn?: string | null; qam?: { id: string; controls: string[]; running?: boolean } }; notify: (t: string) => void; onClose: () => void; after?: () => void; onOptions?: (id: string) => void; pinned?: boolean; onPin?: () => void }> = ({ app, notify, onClose, after, onOptions, pinned, onPin }) => {
  const [running, setRunning] = useState<boolean>(() => (app.qam ? (app.qam.running ?? true) : false) || runningCached().includes(app.key));
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  // Navegadores: zoom de la interfaz y táctil al abrirlos (se aplican en la próxima apertura).
  const [bopts, setOpts] = useState<DeskOpts | null>(null);
  useEffect(() => { if (app.qam) return; let on = true; void desktopOpts(app.key).then((o) => { if (on) setOpts(o); }).catch(() => null); return () => { on = false; }; }, [app.key]);
  const setOpt = (scale: number | null, touch: boolean | null, fullscreen: boolean | null = null) => void desktopOpts(app.key, scale, touch, fullscreen).then((o) => { setOpts(o); setChanged(true); }).catch(() => null);
  const [changed, setChanged] = useState(false);
  // El toque nativo se aplica al momento: no pide reiniciar la app.
  const setNative = (on: boolean) => void desktopOpts(app.key, null, null, null, on).then(setOpts).catch(() => null);
  useEffect(() => { if (app.qam) return; let on = true; void loadRunning(true).then((k) => { if (on) setRunning(k.includes(app.key)); }); return () => { on = false; }; }, [app.key]);
  useEffect(() => { const t = window.setTimeout(() => { takeFocus(box.current?.querySelector<HTMLElement>("[data-qr]") ?? null); }, 80); return () => window.clearTimeout(t); }, []);

  const go = async (id: string) => {
    if (busy) return;
    setBusy(true);
    let msg = "";
    try {
      if (app.qam) {
        const act = id === "open" ? "show" : id;
        const r = await appsControl(app.qam.id, act);
        msg = r.ok ? `${app.name}: ${act === "show" ? "mostrada" : act === "minimize" ? "minimizada" : act === "close" ? "cerrada" : "cierre forzado"}` : `No se pudo: ${r.error ?? "?"}`;
        if (r.ok && act === "show") after?.();
      }
      else if (id === "open") { if (await openFromPanel(app, notify, after)) msg = `Abriendo ${app.name}`; }
      else if (id === "show") { const r = await openDesktopApp(app.key, app.name); msg = r.ok ? `Abriendo ${app.name}` : `No se pudo abrir: ${r.error ?? "?"}`; if (r.ok) after?.(); }
      else if (id === "minimize") { const r = await minimizeDesktopApp(app.key, app.name); msg = r.ok ? `${app.name} minimizada` : `No se pudo minimizar: ${r.error ?? "?"}`; }
      else if (id === "close") { const r = await closeDesktopApp(app.key, app.name); msg = r.ok ? `${app.name} cerrada` : r.state ? `${app.name} sigue abierta: quizá pregunta si guardar. Ábrela o fuerza el cierre` : `No se pudo cerrar: ${r.error ?? "?"}`; }
      else if (id === "kill") { const r = await killDesktopApp(app.key, app.name); msg = r.ok ? `${app.name}: cierre forzado` : `No se pudo forzar: ${r.error ?? "?"}`; }
    } catch (e) { msg = `Error: ${String(e).slice(0, 80)}`; }
    setBusy(false);
    if (msg) notify(msg);
    void loadRunning(true);
    onClose();
  };
  // Un navegador abierto reenvía a su instancia y descarta las opciones: se cierra del todo y se vuelve a abrir.
  const restart = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await killDesktopApp(app.key, app.name);
      await new Promise((r) => window.setTimeout(r, 1500));
      const r = await openDesktopApp(app.key, app.name);
      notify(r.ok ? `${app.name} reiniciada` : `No se pudo abrir: ${r.error ?? "?"}`);
      if (r.ok) after?.();
    } catch (e) { notify(`Error: ${String(e).slice(0, 80)}`); }
    setBusy(false);
    void loadRunning(true);
    onClose();
  };
  const icon = (id: string) => (id === "open" || id === "show" ? ICONS2.play : id === "minimize" ? ICONS2.download : id === "close" ? ICONS2.stop : ICONS2.trash);
  const opts = menuOptions(running).filter((o) => !app.qam || app.qam.controls.includes(o.id === "open" ? "show" : o.id));
  const main = opts.find((o) => o.id === "open" || o.id === "show");
  const more = opts.filter((o) => o !== main);
  const browser = bopts?.ok && (bopts.browser === "chromium" || bopts.browser === "firefox") ? bopts : null;
  return (
    <div ref={box}>
      <div style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <AppGlyph name={app.name} size={56} />
          <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
            <span style={{ fontSize: 17, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{app.name}</span>
            <StatusDot on={app.qam ? (app.qam.running ?? true) : running} label={app.qam ? "App de QAM" : running ? "Abierta" : "Cerrada"} />
          </div>
        </div>
        {main && <Row gap={8}><Tile tone="primary" icon={icon(main.id)} autoFocus onTap={() => void go(main.id)}>{main.label}</Tile></Row>}
        {more.length > 0 && (
          <Row gap={8}>{more.map((o) => <Tile key={o.id} stack tone={o.id === "kill" ? "danger" : "normal"} icon={icon(o.id)} onTap={() => void go(o.id)}>{o.label}</Tile>)}</Row>
        )}
        {browser && (
          <>
            <SectionLabel>Tamaño de la interfaz al abrir</SectionLabel>
            <Segments opts={SCALES.map((sc) => ({ value: sc, label: scaleLabel(sc) }))} value={browser.scale} onPick={((v: number) => setOpt(v, null)) as never} tall />
            <ToggleRow label="Táctil" note="Gestos de dedo y botones grandes" icon={ICONS2.sliders} on={browser.touch} onToggle={() => setOpt(null, !browser.touch)} />
            {browser.browser === "chromium" && (
              <ToggleRow label="Pantalla completa" note={browser.fullscreen ? "Sin pestañas ni barra" : "Con pestañas y barra"} icon={ICONS2.globe} on={browser.fullscreen} onToggle={() => setOpt(null, null, !browser.fullscreen)} />
            )}
            {browser.browser === "chromium" && (
              <ToggleRow label="Toque nativo" note="Scroll y pellizco del navegador" icon={ICONS2.sliders} on={!!browser.native} onToggle={() => setNative(!browser.native)} />
            )}
            {changed && running && <Row gap={8}><Tile tone="primary" icon={ICONS2.refresh} onTap={() => void restart()}>Reiniciar para aplicar</Tile></Row>}
          </>
        )}
        <div style={{ height: 1, background: COLORS.track, margin: "2px 0" }} />
        <Row gap={8}>
          {app.qam && onOptions && <Tile tone="ghost" icon={ICONS2.plug} onTap={() => { const id = app.qam?.id; onClose(); if (id) onOptions(id); }}>Opciones</Tile>}
          {onPin && <Tile tone="ghost" icon={pinned ? ICONS2.trash : ICONS2.plus} onTap={() => { onClose(); onPin(); }}>{pinned ? "Quitar de QAM" : "Agregar a QAM"}</Tile>}
          <Tile tone="ghost" onTap={onClose}>Volver</Tile>
        </Row>
      </div>
    </div>
  );
};
