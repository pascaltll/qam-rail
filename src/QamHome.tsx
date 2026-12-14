import { useEffect, useState, type FC, type ReactNode } from "react";

import { barSkin } from "./appearance";
import type { RunningGame } from "./game";
import { PLAYING, PAUSED, music as player, musicState, musicStopped, soundtrackName } from "./music";
import { Fold } from "./QamSections";
import { PowerCard } from "./QamTdp";
import { lowPower, useTdp, type UseTdp } from "./tdpControl";
import { COLORS, Deferred, Icon, SectionTag } from "./ui";

const small = { fontSize: 12, get color() { return COLORS.muted; } };
const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");

/** Desvanecimiento de 160 ms al recomponer Inicio por un cambio de modo. Solo afecta a su contenido. */
export const Fade: FC<{ k: string; children: ReactNode }> = ({ k, children }) => {
  const [settled, setSettled] = useState(k);
  useEffect(() => {
    if (settled === k) return;
    const id = window.requestAnimationFrame(() => setSettled(k));
    return () => window.cancelAnimationFrame(id);
  }, [k, settled]);
  const on = settled === k;
  const lite = lowPower(); // con poca potencia, sin desvanecimiento
  return (
    <div key={k} style={{ display: "flex", flexDirection: "column", gap: 10, opacity: on || lite ? 1 : 0, transition: on && !lite ? "opacity 160ms ease" : "none" }}>
      {children}
    </div>
  );
};

// ---------------- Modo normal ----------------
// Orden por frecuencia de uso: potencia → brillo/volumen → ajustes rapidos → plugins frecuentes → apps → musica.
export const HomeNormal: FC<{
  log: (m: string) => void; bright: ReactNode; vol: ReactNode; toggles: ReactNode; plugins: ReactNode; apps: ReactNode; music: ReactNode; kind?: ReactNode;
}> = ({ log, bright, vol, toggles, plugins, apps, music, kind }) => {
  const t = useTdp(log);
  return (
    <>
      {/* Estilo «Barras»: lo de un toque arriba (mosaicos y barras); la potencia debajo. */}
      {barSkin() && <>{toggles}<SectionTag>Ajustes</SectionTag>{bright}{vol}</>}
      <PowerCard t={t} variant="compact" />
      {/* Una barra por fila: con el mando Izquierda/Derecha cambian el valor, así que la vecina de la misma fila no se alcanzaba. */}
      {!barSkin() && <>{bright}{vol}{toggles}</>}
      {/* Segundo tiempo: plugins y apps se montan tras el primer fotograma. */}
      <Deferred id="home-normal-rest">
        {kind}
        {plugins}
        {apps}
      </Deferred>
      {music}
    </>
  );
};

// ---------------- Modo juego ----------------
// Con juego: potencia completa (con sugerencia) → pantalla rapida (FPS, VRR, escalado, color) → brillo/volumen → plugins de juego.
export const HomeGame: FC<{
  log: (m: string) => void; game: RunningGame; bright: ReactNode; vol: ReactNode; display: ReactNode; plugins: ReactNode; music?: ReactNode; kind?: (t: UseTdp) => ReactNode;
  card?: (t: UseTdp) => ReactNode;
  /** Por secciones: filas plegadas, una abierta a la vez; lo plegado no se monta. */
  folded?: boolean; levels?: string;
}> = ({ log, game, bright, vol, display, plugins, music, kind, card, folded, levels = "" }) => {
  const t = useTdp(log, { liveMs: 3000 });
  const [open, setOpen] = useState<string | null>(null);
  const fold = (id: string, label: string, hint: string, children: ReactNode) => (
    <Fold label={label} hint={hint} open={open === id} onToggle={() => setOpen(open === id ? null : id)}>{children}</Fold>
  );
  const st = folded ? musicState() : null;
  const sounding = !!st && (st.status === PLAYING || st.status === PAUSED) && player.available() && !musicStopped(st);
  return (
    <>
      {barSkin() && card ? <>{card(t)}{!folded && <>{music}<SectionTag>Ajustes</SectionTag>{bright}{vol}</>}</> : (
      <div style={{ display: "flex", alignItems: "center", gap: 10, height: 34 }}>
        <div style={{ width: 34, height: 34, borderRadius: 12, background: COLORS.blue, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Icon d="M6 12h4M8 10v4M15 11h.01M18 13h.01M7 6h10a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4h-1l-2-2h-4l-2 2H7a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4z" size={19} color="#fff" />
        </div>
        <div style={{ flexGrow: 1, minWidth: 0, fontSize: 15, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{game.name}</div>
        {t.drawW !== null && <div style={{ ...small, whiteSpace: "nowrap" }}><b style={{ color: COLORS.text }}>{fmt(t.drawW)} W</b> en uso</div>}
      </div>
      )}
      {folded ? (
        <>
          {fold("potencia", "Potencia", t.view ? `${Math.round(t.view.watts)} W` : "", <><PowerCard t={t} variant="full" showDraw={false} />{kind?.(t)}</>)}
          {fold("niveles", bright ? "Brillo y volumen" : "Volumen", levels, <>{bright}{vol}</>)}
          {fold("pantalla", "Pantalla", "FPS · escalado · color", display)}
          {sounding && fold("musica", "Sonando", soundtrackName(st!.appid), music)}
          {plugins && fold("plugins", "Plugins", "para jugar", plugins)}
        </>
      ) : (
        <>
          <PowerCard t={t} variant="full" showDraw={false} />
          {/* Una barra por fila: con el mando Izquierda/Derecha cambian el valor, así que la vecina de la misma fila no se alcanzaba. */}
          {!(barSkin() && card) && <>{bright}{vol}</>}
          {/* Segundo tiempo: lo que lee de Panel y de Steam se monta tras el primer fotograma. */}
          <Deferred id="home-game-rest">
            {kind?.(t)}
            {display}
            {plugins}
          </Deferred>
          {!(barSkin() && card) && music}
        </>
      )}
    </>
  );
};
