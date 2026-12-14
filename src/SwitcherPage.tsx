// Página del cambiador de apps: fondo oscurecido transparente (se ve la app detrás), tarjetas con icono y nombre; tocar una cambia de app, tocar fuera o B cierra.
import { Focusable, Navigation } from "@decky/ui";
import { useCallback, useEffect, useRef, useState, type FC } from "react";

import { createCloser } from "./kbModel";
import { fxStyle } from "./fx";
import { noteSkin, uiPrefs } from "./appearance";
import { tuneNote } from "./note";
import { switcherNoteCss } from "./switcherNote";
import { createFooterHider } from "./kbFooter";
import { createShield, effectiveOpacity, waitSettled } from "./kbShield";
import { backToSteam, desktopFront, loadRunning, openDesktopApp, qamEvent, runningAppsCached } from "./qamDesktop";
import { closeSwitcherNow, isSwitcherOpen, setSwitcherExit, switcherPageReady, switcherRouteGone } from "./switcher";
import { buildCards, initialFocus, type SwitcherCard } from "./switcherModel";
import { useTap } from "./tap";
import { AppGlyph, COLORS, Icon, ICONS2, focusRing } from "./ui";

const OUT_MS = 170;

const Card: FC<{ card: SwitcherCard; autoFocus: boolean; onPick: (c: SwitcherCard) => void }> = ({ card, autoFocus, onPick }) => {
  const tap = useTap(() => onPick(card));
  const [f, setF] = useState(false);
  return (
    <Focusable data-qr="item" noFocusRing autoFocus={autoFocus} onActivate={tap}
      {...((card.current ? { "data-qsw-card": "1", "data-on": "1" } : f ? { "data-qsw-card": "1", "data-focus": "1" } : { "data-qsw-card": "1" }) as Record<string, unknown>)} onClick={(e: unknown) => { (e as { stopPropagation?: () => void })?.stopPropagation?.(); tap(e); }}
      onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      style={{ width: 190, padding: "22px 12px 16px", borderRadius: 26, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", gap: 14,
        background: f || card.current ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.08)", boxShadow: card.current ? `inset 0 0 0 2px ${COLORS.accent}` : "none", ...focusRing(f) }}>
      {card.kind === "steam"
        ? <div style={{ width: 84, height: 84, borderRadius: 26, display: "flex", alignItems: "center", justifyContent: "center", background: COLORS.accent }}><Icon d={ICONS2.home} size={44} color={COLORS.onAccent} /></div>
        : <AppGlyph name={card.name} src={card.icon} size={84} />}
      <div style={{ fontSize: 18, fontWeight: 600, color: "#fff", textAlign: "center", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{card.name}</div>
      <div style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", height: 16 }}>{card.current ? "Abierta ahora" : card.kind === "steam" ? "Volver a Steam" : "Abierta"}</div>
    </Focusable>
  );
};

export const SwitcherPage: FC = () => {
  const stale = useRef(!isSwitcherOpen()).current;
  const saved = useRef<Array<[HTMLElement, string]>>([]);
  const rootEl = useRef<HTMLDivElement | null>(null);
  const doc = useRef<Document | null>(null);
  const hooked = useCallback((el: HTMLDivElement | null) => {
    if (el) { for (let p: HTMLElement | null = el; p; p = p.parentElement) { saved.current.push([p, p.style.background]); p.style.background = "transparent"; } }
    else { for (const [p, bg] of saved.current) p.style.background = bg; saved.current = []; }
    rootEl.current = el; doc.current = el?.ownerDocument ?? doc.current;
  }, []);
  const [pre, setPre] = useState(true);
  const [closing, setClosing] = useState(false);
  const [cards, setCards] = useState<SwitcherCard[]>(() => buildCards(runningAppsCached(), null));
  const lite = fxStyle() === "no";
  const closer = useRef(createCloser(closeSwitcherNow, lite ? 0 : OUT_MS, () => setClosing(true))).current;

  // mismo orden que el teclado: escudo → esperar al fundido de Steam → overlay → entra el contenido
  useEffect(() => {
    if (stale) return undefined;
    const el = rootEl.current;
    const d = doc.current;
    if (!el || !d) return undefined;
    const shield = createShield(el);
    const hider = createFooterHider(d);
    const run = () => { shield.apply(); hider.tick(); };
    run();
    const iv = window.setInterval(run, 300);
    let gone = false;
    let t: number | undefined;
    const w = waitSettled(() => effectiveOpacity(el));
    void w.done.then(() => (gone ? undefined : switcherPageReady())).then(() => { if (!gone) t = window.setTimeout(() => { if (!gone) setPre(false); }, 60); });
    return () => { gone = true; w.cancel(); window.clearInterval(iv); if (t) window.clearTimeout(t); shield.restore(); hider.restore(); };
  }, [stale]);

  useEffect(() => {
    if (stale) return undefined;
    let on = true;
    void Promise.all([loadRunning(true), desktopFront().catch(() => ({ key: null }))]).then(([, f]) => { if (on) setCards(buildCards(runningAppsCached(), f?.key ?? null)); });
    return () => { on = false; };
  }, [stale]);

  useEffect(() => {
    if (stale) return undefined;
    setSwitcherExit(() => closer.request());
    return () => { setSwitcherExit(null); switcherRouteGone(); };
  }, [stale, closer]);
  useEffect(() => { if (!stale) return undefined; try { Navigation.NavigateBack(); } catch { /* nada */ } return undefined; }, [stale]);
  useEffect(() => { if (stale) return undefined; qamEvent("switcher.abre").catch(() => undefined); return () => { qamEvent("switcher.cierra").catch(() => undefined); }; }, [stale]);

  const pick = useCallback((c: SwitcherCard) => {
    if (c.current) { closer.request(); return; }
    // se cambia con el overlay aún arriba (la app nueva se ve detrás) y después se cierra
    const done = (): void => { closer.request(); };
    if (c.kind === "steam") void backToSteam().then(done, done);
    else void openDesktopApp(c.id, c.name).then(done, done);
  }, [closer]);

  if (stale) return <div />;
  const shownIn = !pre && !closing;
  const note = noteSkin() && uiPrefs().apps !== false;
  return (
    <div ref={hooked} onClick={() => closer.request()} {...((note ? { "data-qsw-note": "1" } : {}) as Record<string, unknown>)}
      style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent" }}>
      {note && <style>{tuneNote(switcherNoteCss(), uiPrefs())}</style>}
      <Focusable onCancel={(e: CustomEvent) => { e.stopPropagation(); closer.request(); }} onCancelActionDescription="Cerrar" flow-children="row"
        style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 18, padding: 32, boxSizing: "border-box",
          background: shownIn ? "radial-gradient(ellipse at center, rgba(8,10,16,0.82), rgba(4,5,9,0.93))" : "rgba(0,0,0,0)", transition: lite ? "none" : `background ${OUT_MS}ms ease` }}>
        {cards.slice(0, 6).map((c, i) => (
          <div key={c.id} style={{ opacity: shownIn ? 1 : 0, transform: shownIn ? "translateY(0) scale(1)" : "translateY(40px) scale(0.92)",
            transition: lite ? "none" : `opacity ${OUT_MS}ms ease ${i * 25}ms, transform ${OUT_MS + 60}ms cubic-bezier(.2,.9,.3,1.1) ${i * 25}ms` }}>
            <Card card={c} autoFocus={i === initialFocus(cards)} onPick={pick} />
          </div>
        ))}
      </Focusable>
    </div>
  );
};
