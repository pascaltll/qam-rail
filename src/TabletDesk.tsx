// La «mesa» del modo tableta: barra lateral con pestañas y botones, tira de apps abiertas (tocar = mostrar, tirar hacia arriba = cerrar) y cuadrícula de apps.
// La monta SwitcherPage en lugar de las tarjetas; el overlay, el escudo y el cierre son los del cambiador.
import { Focusable, Navigation } from "@decky/ui";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type FC, type PointerEvent as RPointerEvent, type ReactNode } from "react";

import { noteSkin, uiPrefs } from "./appearance";
import { openBigKeyboard } from "./bigKeyboard";
import { useDeskIcons } from "./deskIcons";
import { buildSections, pushRecent } from "./deskOrg";
import { tuneNote } from "./note";
import { backToSteam, closeDesktopApp, desktopScan, loadPins, loadRunning, openDesktopApp, pinsCached, runningAppsCached, sourceLabel, type DesktopApp, type Pin } from "./qamDesktop";
import { deskBlocks, deskTabs, liftCloses, liftKind, type Lift } from "./tablet";
import { tabletCss } from "./tabletCss";
import { useTap } from "./tap";
import { AppGlyph, COLORS, Icon, ICONS2 } from "./ui";

const LS_RECENT = "qr.deskRecent";
const NO_FOLDS = new Proxy({}, { has: () => true, get: () => false }) as Record<string, boolean>;   // aquí todos los grupos van desplegados
const recents = (): string[] => { try { return JSON.parse(window.localStorage.getItem(LS_RECENT) ?? "[]") as string[]; } catch { return []; } };
let lastApps: DesktopApp[] = [];   // la mesa sale con lo de la última vez y se pone al día sola

/** Una parada: mismo toque para el dedo y el mando. El foco solo cambia una marca (sin volver a pintar React). */
const Hit: FC<{ mark: Record<string, unknown>; onTap: () => void; autoFocus?: boolean; extra?: Record<string, unknown>; children: ReactNode }> = ({ mark, onTap, autoFocus, extra, children }) => {
  const tap = useTap(onTap);
  const [f, setF] = useState(false);
  return (
    <Focusable data-qr="item" noFocusRing autoFocus={autoFocus} onActivate={tap} onClick={(e: unknown) => { (e as { stopPropagation?: () => void })?.stopPropagation?.(); tap(e); }}
      onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)} {...(mark as object)} {...((f ? { "data-focus": "1" } : {}) as object)} {...(extra as object)}>
      {children}
    </Focusable>
  );
};

const AppTile = memo<{ app: DesktopApp; icon: string | null; busy: boolean; onOpen: (a: DesktopApp) => void }>(({ app, icon, busy, onOpen }) => (
  <Hit mark={busy ? { "data-app": "1", "data-busy": "1" } : { "data-app": "1" }} onTap={() => onOpen(app)}>
    <AppGlyph name={app.name} src={icon} size={60} />
    <div data-name="1">{app.name}</div>
    {(busy || app.source === "appimage") && <div data-sub="1">{busy ? "Abriendo…" : sourceLabel(app.source)}</div>}
  </Hit>
));

/** App abierta: el dedo la lleva hacia arriba moviendo solo `transform`; de lado se desplaza la tira. */
const OpenCard: FC<{ app: Pin; current: boolean; autoFocus: boolean; onShow: (a: Pin) => void; onClose: (a: Pin) => void }> = ({ app, current, autoFocus, onShow, onClose }) => {
  const g = useRef<{ x: number; y: number; t: number; kind: Lift } | null>(null);
  const moved = useRef(false);
  const flown = useRef<HTMLElement | null>(null);
  const el = (e: RPointerEvent) => e.currentTarget as HTMLElement;
  const drop = (c: HTMLElement) => { c.setAttribute("data-back", "1"); c.style.transform = ""; c.style.opacity = ""; };
  // La lista llega de nuevo tras cerrar: si la app sigue abierta (pregunta si guardar…), su tarjeta vuelve.
  useEffect(() => { if (flown.current) { drop(flown.current); flown.current = null; } }, [app]);
  const extra = {
    onPointerDown: (e: RPointerEvent) => { moved.current = false; g.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, kind: "nada" }; el(e).removeAttribute("data-back"); },
    onPointerMove: (e: RPointerEvent) => {
      const s = g.current;
      if (!s) return;
      const dy = e.clientY - s.y;
      if (s.kind === "nada") {
        s.kind = liftKind(e.clientX - s.x, dy);
        if (s.kind === "nada") return;
        moved.current = true;
        if (s.kind === "sube") { s.t = e.timeStamp; try { el(e).setPointerCapture(e.pointerId); } catch { /* sigue sin captura */ } }
      }
      if (s.kind === "sube") { const y = Math.min(0, dy); el(e).style.transform = `translate3d(0,${y}px,0)`; el(e).style.opacity = String(Math.max(0.25, 1 + y / 220)); }
    },
    onPointerUp: (e: RPointerEvent) => {
      const s = g.current; g.current = null;
      if (s?.kind !== "sube") return;
      const c = el(e);
      if (liftCloses(e.clientY - s.y, e.timeStamp - s.t)) { c.setAttribute("data-back", "1"); c.style.transform = "translate3d(0,-170px,0)"; c.style.opacity = "0"; flown.current = c; onClose(app); }
      else drop(c);
    },
    onPointerCancel: (e: RPointerEvent) => { const s = g.current; g.current = null; if (s?.kind === "sube") drop(el(e)); },
    onSecondaryButton: () => onClose(app), onSecondaryActionDescription: "Cerrar app",
  };
  return (
    <Hit mark={current ? { "data-card": "1", "data-on": "1" } : { "data-card": "1" }} autoFocus={autoFocus} extra={extra} onTap={() => { if (moved.current) { moved.current = false; return; } onShow(app); }}>
      <AppGlyph name={app.name} src={app.icon} size={60} />
      <div data-name="1">{app.name}</div>
      <div data-sub="1">{current ? "Abierta ahora" : "Abierta"}</div>
    </Hit>
  );
};

export const TabletDesk: FC<{ shown: boolean; front: string | null; close: () => void }> = ({ shown, front, close }) => {
  const [apps, setApps] = useState<DesktopApp[]>(lastApps);
  const [open, setOpen] = useState<Pin[]>(() => runningAppsCached());
  const [pins, setPins] = useState<Pin[]>(() => pinsCached());
  const [recent] = useState(recents);
  const [tab, setTab] = useState("todo");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const main = useRef<HTMLDivElement | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    void desktopScan(false).then((d) => { if (alive.current && Array.isArray(d?.apps)) { lastApps = d.apps; setApps(d.apps); } }, () => null);
    void loadPins().then((p) => { if (alive.current) setPins(p); }, () => null);
    void loadRunning(true).then(() => { if (alive.current) setOpen(runningAppsCached()); }, () => null);
    return () => { alive.current = false; };
  }, []);

  // «Abiertas» va en su tira: en la cuadrícula se quedan en su sitio de siempre para que nada baile al abrir o cerrar.
  const sections = useMemo(() => buildSections(apps, [], pins.map((p) => p.key), recent, NO_FOLDS), [apps, pins, recent]);
  const tabs = useMemo(() => deskTabs(apps, sections), [apps, sections]);
  const blocks = useMemo(() => deskBlocks(tab, apps, sections), [tab, apps, sections]);
  const iconOf = useDeskIcons(useMemo(() => blocks.flatMap((b) => b.apps.map((a) => a.key)), [blocks]));

  const busyRef = useRef(false);
  const launch = useCallback((key: string, name: string) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(key); setMsg(null);
    void openDesktopApp(key, name).then((r) => {
      busyRef.current = false;
      if (!alive.current) return;
      setBusy(null);
      if (!r.ok) { setMsg(`No se pudo abrir ${name}: ${r.error ?? "?"}`); return; }
      try { window.localStorage.setItem(LS_RECENT, JSON.stringify(pushRecent(recents(), key))); } catch { /* no se recuerda */ }
      close();
    });
  }, [close]);
  const onOpen = useCallback((a: DesktopApp) => launch(a.key, a.name), [launch]);
  const onShow = (a: Pin) => { if (a.key === front) close(); else launch(a.key, a.name); };
  const onClose = (a: Pin) => {
    void closeDesktopApp(a.key, a.name).then((r) => {
      if (!alive.current) return;
      if (!r.ok) setMsg(`No se pudo cerrar ${a.name}: ${r.error ?? "?"}`);
      void loadRunning(true).then(() => { if (alive.current) setOpen(runningAppsCached().map((x) => ({ ...x }))); });
    });
  };
  const pick = (id: string) => { setTab(id); main.current?.scrollTo({ top: 0 }); };
  const then = (f: () => void) => () => { close(); window.setTimeout(f, 450); };   // primero se cierra la mesa: dos páginas a la vez se pelean por el overlay

  const css = useMemo(() => (noteSkin() && uiPrefs().apps !== false ? tuneNote(tabletCss(), uiPrefs())
    : tabletCss({ panel: COLORS.panel, card: COLORS.card, track: COLORS.track, text: COLORS.text, muted: COLORS.muted, accent: COLORS.accent, onAccent: COLORS.onAccent })), []);
  return (
    <div data-qmesa="1" {...((shown ? { "data-in": "1" } : {}) as object)} onClick={(e) => e.stopPropagation()}>
      <style>{css}</style>
      <Focusable {...({ "data-side": "1" } as object)} flow-children="column">
        <Focusable {...({ "data-tabs": "1" } as object)} flow-children="column">
          {tabs.map((t) => <Hit key={t.id} autoFocus={t.id === "todo" && runningAppsCached().length === 0} mark={t.id === tab ? { "data-tab": "1", "data-on": "1" } : { "data-tab": "1" }} onTap={() => pick(t.id)}><span>{t.label}</span><span>{t.count}</span></Hit>)}
        </Focusable>
        <Focusable {...({ "data-dock": "1" } as object)} flow-children="grid">
          <Hit mark={{ "data-btn": "1" }} onTap={() => { void backToSteam().then(close, close); }}><Icon d={ICONS2.home} size={24} color="currentColor" />Steam</Hit>
          <Hit mark={{ "data-btn": "1" }} onTap={then(() => { try { (Navigation.OpenQuickAccessMenu as () => void)(); } catch { /* nada */ } })}><Icon d={ICONS2.sliders} size={24} color="currentColor" />Panel</Hit>
          <Hit mark={{ "data-btn": "1" }} onTap={then(() => { openBigKeyboard(); })}><Icon d={ICONS2.terminal} size={24} color="currentColor" />Teclado</Hit>
          <Hit mark={{ "data-btn": "1" }} onTap={close}><Icon d="M6 6l12 12M18 6L6 18" size={24} color="currentColor" />Cerrar</Hit>
        </Focusable>
      </Focusable>
      <div data-body="1">
        {msg && <div data-msg="1">{msg}</div>}
        {open.length > 0 && (   // fuera de lo que se desplaza: aquí subir el dedo cierra una app y no puede ser también «bajar por la lista»
          <div data-strip="1">
            <h2><span>Abiertas</span></h2>
            <Focusable {...({ "data-open": "1" } as object)} flow-children="row">
              {open.map((a, i) => <OpenCard key={a.key} app={a} current={a.key === front} autoFocus={i === 0} onShow={onShow} onClose={onClose} />)}
            </Focusable>
          </div>
        )}
        <div ref={main} data-main="1">
        {blocks.map((b) => (
          <div key={b.title} data-block="1">
            <h2><span>{b.title}</span></h2>
            <Focusable {...({ "data-grid": "1" } as object)} flow-children="grid">
              {b.apps.map((a) => <AppTile key={a.key} app={a} icon={iconOf(a.key)} busy={busy === a.key} onOpen={onOpen} />)}
            </Focusable>
          </div>
        ))}
        </div>
      </div>
    </div>
  );
};
