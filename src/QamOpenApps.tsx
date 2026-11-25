// Franja de Inicio con las apps de escritorio abiertas: Mostrar (toca el nombre), Volver a Steam y el interruptor «mando como ratón».
import { Focusable } from "@decky/ui";
import { useEffect, useState, type FC, type ReactNode } from "react";

import { backToSteam, desktopAnim, desktopCursor, desktopRepair, loadRunning, openDesktopApp, padEdges, padMouse, padTouch, touchLabel, type TouchState, runningAppsCached, showOpenStrip, type Pin } from "./qamDesktop";
import { openBigKeyboard } from "./bigKeyboard";
import { Card, Fold } from "./QamSections";
import { useTap } from "./tap";
import { tickEvery } from "./ticker";
import { EDGES, edgeLabel, nextAction, type EdgeAction, type EdgeTable } from "./edgeGestures";
import { AppGlyph, COLORS, Icon, ICONS2, Row, Segments, ToggleRow, focusRing } from "./ui";
import { SectionLabel, Tile } from "./uiKit";

/** Ficha de app abierta: icono grande, nombre y un punto verde; una sola parada del mando, toque con respuesta inmediata. */
const OpenTile: FC<{ name: string; icon?: string | null; glyph?: ReactNode; accent?: boolean; onTap: () => void }> = ({ name, icon, glyph, accent, onTap }) => {
  const tap = useTap(onTap);
  const [f, setF] = useState(false);
  return (
    <Focusable data-qr="item" noFocusRing onActivate={tap} onClick={tap} onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      style={{ width: 92, minHeight: 96, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "10px 4px 8px", borderRadius: 20, boxSizing: "border-box", background: f ? COLORS.track : "transparent", ...focusRing(f) }}>
      {glyph ? (
        <div style={{ width: 56, height: 56, borderRadius: 17, display: "flex", alignItems: "center", justifyContent: "center", background: accent ? COLORS.accent : COLORS.track }}>{glyph}</div>
      ) : (
        <div style={{ position: "relative" }}>
          <AppGlyph name={name} src={icon} size={56} />
          <span style={{ position: "absolute", right: -2, bottom: -2, width: 13, height: 13, borderRadius: 7, background: COLORS.ok, boxShadow: `0 0 0 3px ${COLORS.card}` }} />
        </div>
      )}
      <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.15, textAlign: "center", width: "100%", maxHeight: 29, overflow: "hidden", color: COLORS.text }}>{name}</div>
    </Focusable>
  );
};

export const OpenAppsStrip: FC<{ notify: (t: string) => void; after: () => void }> = ({ notify, after }) => {
  const [apps, setApps] = useState<Pin[]>(() => runningAppsCached());
  const [pad, setPad] = useState<boolean | null>(null);
  const [anim, setAnim] = useState<boolean | null>(null);
  const [cur, setCur] = useState<boolean | null>(null);
  const [touch, setTouch] = useState<TouchState | null>(null);
  const [edges, setEdges] = useState<{ on: boolean; table: EdgeTable } | null>(null);
  useEffect(() => {
    let on = true;
    void padMouse().then((p) => { if (on) setPad(p.on); }).catch(() => null);
    void padTouch().then((p) => { if (on && p.ok) setTouch(p); }).catch(() => null);
    void padEdges().then((e) => { if (on) setEdges({ on: e.on, table: e.table as EdgeTable }); }).catch(() => null);
    void desktopAnim().then((p) => { if (on) setAnim(p.on); }).catch(() => null);
    void desktopCursor().then((p) => { if (on && p.ok) setCur(p.on); }).catch(() => null);
    return () => { on = false; };
  }, []);
  useEffect(() => {
    let on = true;
    const read = () => void loadRunning().then(() => { if (on) setApps(runningAppsCached()); });
    read();
    const stop = tickEvery(read, 5000, { name: "open-apps-strip" });
    return () => { on = false; stop(); };
  }, []);
  if (!showOpenStrip(apps)) return null;
  const pickTouch = (v: string) => { const [a, b] = v === "no" ? [false, false] : v === "scroll" ? [true, false] : [true, true]; void padTouch(a, b).then((p) => { setTouch(p); notify(`Táctil: ${touchLabel(p)}`); }); };
  return (
    <>
      <Card title="Abiertas ahora" right={<span style={{ fontSize: 11, color: COLORS.muted }}>tocar para mostrar</span>}>
        <Focusable style={{ display: "flex", gap: 6, flexWrap: "wrap" }} flow-children="row">
          {apps.slice(0, 4).map((a) => (
            <OpenTile key={a.key} name={a.name} icon={a.icon} onTap={() => { void openDesktopApp(a.key, a.name).then((r) => { if (!r.ok) notify(`No se pudo mostrar ${a.name}: ${r.error ?? "?"}`); else after(); }); }} />
          ))}
          <OpenTile name="Volver a Steam" accent glyph={<Icon d={ICONS2.home} size={28} color={COLORS.onAccent} />}
            onTap={() => { void backToSteam().then((r) => { if (!r.ok) notify("No se pudo volver a Steam"); else after(); }); }} />
        </Focusable>
      </Card>
      <Fold label="Opciones de escritorio" hint="mando · táctil · gestos" icon={ICONS2.sliders}>
      <Card>
        {pad !== null && <ToggleRow label="Mando como ratón" note={pad ? "El mando mueve el puntero en la app" : "El mando se comporta como siempre"} icon={ICONS2.sliders} on={pad}
          onToggle={() => void padMouse(!pad).then((p) => { setPad(p.on); notify(p.on ? "Mando como ratón: sí" : "Mando como ratón: no"); })} />}
        {cur !== null && <ToggleRow label="Puntero Xbox" note="Cursor con el estilo de la consola" icon={ICONS2.play} on={cur}
          onToggle={() => void desktopCursor(!cur).then((p) => { setCur(p.on); notify(p.on ? "Puntero Xbox: sí (se aplica al mover el puntero)" : "Puntero Xbox: no (reabre la app para volver al normal)"); })} />}
        {anim !== null && <ToggleRow label="Animación al volver" note="Transición suave al cerrar el panel" icon={ICONS2.refresh} on={anim}
          onToggle={() => void desktopAnim(!anim).then((p) => { setAnim(p.on); notify(p.on ? "Animación al volver: sí" : "Animación al volver: no"); })} />}
        {touch !== null && (
          <>
            <SectionLabel>Táctil en las apps</SectionLabel>
            <Segments opts={[{ value: "no", label: "No" }, { value: "scroll", label: "Desplazar" }, { value: "completo", label: "Completo" }]} value={touch.on ? (touch.full ? "completo" : "scroll") : "no"} onPick={pickTouch as never} tall />
            {touch.on && touch.full && (
              <ToggleRow label="Tocar un texto abre el teclado" note={touch.text ? "Al tocar un campo de texto aparece el teclado grande" : "Con el dedo, solo si el táctil es completo"} on={touch.text}
                onToggle={() => void padTouch(null, null, !touch.text).then((p) => { setTouch(p); notify(p.text ? "Al tocar un texto se abre el teclado" : "Teclado al tocar texto: no"); })} />
            )}
          </>
        )}
        {edges !== null && touch !== null && touch.on && (
          <>
            <ToggleRow label="Gestos desde el borde" note={edges.on ? "Deslizar el dedo desde un borde hacia dentro" : "Apagado: el dedo solo desplaza y toca"} icon={ICONS2.more} on={edges.on}
              onToggle={() => void padEdges(!edges.on).then((e) => { setEdges({ on: e.on, table: e.table as EdgeTable }); notify(e.on ? "Gestos de borde: sí" : "Gestos de borde: no"); })} />
            {edges.on && <SectionLabel>Qué hace cada borde (tocar para cambiar)</SectionLabel>}
            {edges.on && (
              <Focusable style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }} flow-children="grid">
                {EDGES.map((e) => (
                  <Tile key={e} onTap={() => { const a: EdgeAction = nextAction(edges.table[e]); void padEdges(null, { [e]: a }).then((r) => { setEdges({ on: r.on, table: r.table as EdgeTable }); notify(edgeLabel(e, a)); }); }}>{edgeLabel(e, edges.table[e])}</Tile>
                ))}
              </Focusable>
            )}
          </>
        )}
        <div style={{ height: 1, background: COLORS.track, margin: "2px 0" }} />
        <Row gap={8}>
          <Tile tone="ghost" icon={ICONS2.terminal} onTap={() => { after(); window.setTimeout(() => { if (!openBigKeyboard()) notify("No se pudo abrir el teclado grande"); }, 350); }}>Teclado</Tile>
          <Tile tone="ghost" icon={ICONS2.refresh} onTap={() => void desktopRepair().then((r) => notify(r.ok ? (r.fixed?.length ? `Reparado: ${r.fixed.join(", ")}` : "Nada que reparar") : `No se pudo reparar: ${r.error ?? "?"}`)).catch(() => notify("No se pudo reparar"))}>Reparar</Tile>
        </Row>
      </Card>
      </Fold>
    </>
  );
};
