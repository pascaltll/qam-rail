// Columna de música: lo que suena arriba (fijo) y, debajo, las pistas o tus bandas sonoras.
// Mando: arriba/abajo recorren; en las pistas, izquierda/derecha cambian de sección (o saltan 10).
import { Focusable } from "@decky/ui";
import { Fragment, useEffect, useRef, useState, type FC, type ReactNode } from "react";

import { crumb } from "./crumbs";
import {
  PAUSED, PLAYING, albumArt, albumById, albumDetails, jumpToTrack, music, musicState, musicSubscribe, readAlbums, soundtrackName,
  type Album, type AlbumDetails,
} from "./music";
import { takeFocus } from "./nav";
import { SideColumn } from "./PluginColumn";
import { AlbumArt, PlayerBtn, small } from "./QamSections";
import { useTap } from "./tap";
import { COLORS, ICONS2, withAlpha } from "./ui";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const STEP = 10;           // salto con izquierda/derecha

export interface Row { i: number; title: string; section: string | null }
/**
 * Puro (probado): muchas bandas sonoras nombran «Zona - Tema». Si la mayoría de las pistas comparten zona con su vecina,
 * la zona pasa a ser un encabezado y la fila solo dice el tema.
 */
export function toRows(names: string[]): Row[] {
  const parts = names.map((n) => { const k = n.indexOf(" - "); return k > 0 ? [n.slice(0, k), n.slice(k + 3)] : [null, n]; });
  const shared = parts.map((p, i) => p[0] !== null && (parts[i - 1]?.[0] === p[0] || parts[i + 1]?.[0] === p[0]));
  const use = shared.filter(Boolean).length * 2 > names.length;
  return names.map((n, i) => (use && shared[i] ? { i, title: parts[i][1] as string, section: parts[i][0] } : { i, title: n, section: null }));
}
/** Puro (probado): izquierda/derecha van al comienzo de la sección anterior o siguiente; sin secciones, de 10 en 10. */
export function hop(rows: Row[], i: number, dir: 1 | -1): number {
  const last = rows.length - 1;
  const starts = rows.filter((r, k) => r.section !== null && rows[k - 1]?.section !== r.section).map((r) => r.i);
  if (starts.length < 2) return Math.max(0, Math.min(last, i + dir * STEP));
  const next = dir > 0 ? starts.find((x) => x > i) : [...starts].reverse().find((x) => x < i);
  return next ?? (dir > 0 ? last : 0);
}

// Selección fina: relleno suave y un filo de acento, en vez del recuadro grueso.
const focusStyle = (f: boolean) => (f ? { background: withAlpha(COLORS.accent, 0.16), boxShadow: `inset 0 0 0 1.5px ${withAlpha(COLORS.accent, 0.9)}` } : {});

// Botones de dirección de Steam (GamepadButton).
const UP = 9, DOWN = 10, LEFT = 11, RIGHT = 12;
export type Move = "up" | "down" | "left" | "right";
const MOVES: Record<number, Move> = { [UP]: "up", [DOWN]: "down", [LEFT]: "left", [RIGHT]: "right" };

/** `onMove` se queda con las CUATRO direcciones: si un control declara el manejador, Steam ya no mueve el foco solo. */
const Item: FC<{ onTap: () => void; onMove?: (m: Move) => void; index?: number; label: string; style?: React.CSSProperties; children: (focused: boolean) => ReactNode }> = ({ onTap, onMove, index, label, style, children }) => {
  const [f, setF] = useState(false);
  const tap = useTap(onTap);
  const nav = onMove && {
    onGamepadDirection: (e: { detail?: { button?: number }; stopPropagation?: () => void }) => {
      const m = MOVES[e.detail?.button ?? -1];
      if (m) { e.stopPropagation?.(); onMove(m); }
    },
  };
  return (
    <Focusable data-qr="item" data-i={index} noFocusRing aria-label={label} onActivate={tap} onClick={tap}
      onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)} {...(nav ?? {})}
      style={{ borderRadius: 10, flexShrink: 0, minWidth: 0, outline: "none", ...style, ...focusStyle(f) }}>
      {children(f)}
    </Focusable>
  );
};

/** Barritas que marcan la pista que suena (quietas en pausa). */
const Playing: FC<{ moving: boolean }> = ({ moving }) => (
  <span style={{ display: "inline-flex", alignItems: "flex-end", gap: 2, height: 12 }}>
    {[8, 12, 6].map((h, i) => <span key={i} style={{ width: 3, height: moving ? h : 4, borderRadius: 1.5, background: COLORS.accent }} />)}
  </span>
);

const Tab: FC<{ on: boolean; label: string; onTap: () => void }> = ({ on, label, onTap }) => (
  <Item label={label} onTap={onTap} style={{ flex: 1 }}>
    {() => (
      <div style={{ textAlign: "center", fontSize: 13, fontWeight: on ? 700 : 500, color: on ? COLORS.text : COLORS.muted, padding: "7px 0 0" }}>
        {label}
        <div style={{ height: 3, borderRadius: 2, margin: "5px 18px 0", background: on ? COLORS.accent : "transparent" }} />
      </div>
    )}
  </Item>
);

const Cover: FC<{ a: Album; on: boolean; onTap: () => void }> = ({ a, on, onTap }) => (
  <Item label={a.name} onTap={onTap} style={{ padding: 4 }}>
    {() => (
      <>
        <div style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", borderRadius: 10, overflow: "hidden", opacity: a.installed === false ? 0.55 : 1 }}>
          <AlbumArt srcs={albumArt(a)} size={106} />
          {on && <span style={{ position: "absolute", right: 6, bottom: 6, padding: "3px 5px", borderRadius: 7, background: "rgba(0,0,0,0.65)" }}><Playing moving /></span>}
        </div>
        <div style={{ fontSize: 11, marginTop: 4, color: on ? COLORS.text : COLORS.muted, lineHeight: 1.2, height: 27, overflow: "hidden" }}>{a.name}</div>
      </>
    )}
  </Item>
);

export const MusicColumn: FC<{ appid?: number; onClose: () => void; onOpenInSteam: (appid: number) => void; notify: (t: string) => void }> = ({ appid, onClose, onOpenInSteam, notify }) => {
  const [, tick] = useState(0);
  useEffect(() => musicSubscribe(() => tick((x) => x + 1)), []);
  const st = musicState();
  const active = st && (st.status === PLAYING || st.status === PAUSED) && music.available() ? st : null;
  const [picked, setPicked] = useState<number | undefined>(appid);
  const shown = picked ?? active?.appid;
  const [view, setView] = useState<"tracks" | "albums">(shown === undefined ? "albums" : "tracks");
  const [details, setDetails] = useState<(AlbumDetails & { appid: number }) | null>(null);
  const [going, setGoing] = useState<number | null>(null);
  const busy = useRef(false);
  const list = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (shown === undefined) { setDetails(null); return; }
    let on = true;
    void albumDetails(shown).then((d) => { if (on) setDetails({ ...d, appid: shown }); }, () => { if (on) { setDetails({ appid: shown, artist: "", tracks: [] }); crumb(`música: sin pistas de ${shown}`); } });
    return () => { on = false; };
  }, [shown]);
  const albums = readAlbums();
  const album = shown !== undefined ? albumById(shown) : undefined;
  const isPlaying = !!active && shown === active.appid;
  const tracks = details && details.appid === shown ? details.tracks : null;

  const row = (i: number) => list.current?.querySelector<HTMLElement>(`[data-i="${i}"]`) ?? null;
  const reveal = (i: number, focus = false) => {
    const box = list.current, el = row(i);
    if (!box || !el) return;
    box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
    if (focus) takeFocus(el);
  };
  // Al abrir (o al llegar las pistas) se ve la que suena, sin tener que bajar.
  useEffect(() => { if (view === "tracks" && tracks?.length && isPlaying) reveal(active!.track); }, [view, tracks, shown]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = (i: number) => {
    if (shown === undefined) return;
    if (!isPlaying) { crumb(`música: abrir ${shown} en Steam para reproducir`); onOpenInSteam(shown); return; }
    if (busy.current) return;
    busy.current = true;
    setGoing(i);
    if (active!.shuffle) music.shuffle(false); // con aleatorio, «siguiente» no va a la que toca
    crumb(`música: saltar a la pista ${i + 1}`);
    void jumpToTrack(i, (d) => (d > 0 ? music.next() : music.prev()), () => musicState()?.track ?? null)
      .then((ok) => { if (!ok) { notify("No pude llegar a esa pista"); crumb(`música: no llegué a la pista ${i + 1}`); } })
      .finally(() => { busy.current = false; setGoing(null); });
  };
  const dur = isPlaying ? active.lengthMs / 1000 : 0;
  const rows = tracks ? toRows(tracks.map((t) => t.name)) : [];
  const tabs = useRef<HTMLDivElement | null>(null);
  const goRow = (i: number) => { takeFocus(row(i)); reveal(i); };
  const move = (i: number, m: Move) => {
    if (m === "left" || m === "right") goRow(hop(rows, i, m === "right" ? 1 : -1));
    else if (m === "down") { if (i < rows.length - 1) goRow(i + 1); }
    else if (i > 0) goRow(i - 1);
    else takeFocus(tabs.current?.querySelector<HTMLElement>('[data-qr="item"]') ?? null);
  };

  return (
    <SideColumn title="Música" subtitle={going !== null ? `yendo a la pista ${going + 1}…` : undefined} onClose={onClose}
      focusKey={`music:${shown ?? "lista"}:${view}`} bodyStyle={{ display: "flex", flexDirection: "column", overflow: "hidden", padding: 0 }}>
      {shown !== undefined && (
        <div style={{ flexShrink: 0, padding: "4px 14px 8px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <AlbumArt srcs={album ? albumArt(album) : []} size={96} />
            <div style={{ minWidth: 0, flexGrow: 1 }}>
              <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.2, maxHeight: 58, overflow: "hidden" }}>{album?.name ?? soundtrackName(shown)}</div>
              <div style={{ ...small, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{details?.artist || ""}</div>
              {isPlaying && tracks?.length ? <div style={{ ...small, fontSize: 11, marginTop: 2 }}>Pista {active.track + 1} de {tracks.length}</div> : null}
            </div>
          </div>
          {dur > 0 && (
            <div>
              <div style={{ height: 5, borderRadius: 3, background: COLORS.track }}>
                <div style={{ height: 5, borderRadius: 3, background: COLORS.accent, width: `${Math.min(100, (active!.positionS / dur) * 100)}%` }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: COLORS.muted, marginTop: 3 }}><span>{mmss(active!.positionS)}</span><span>{mmss(dur)}</span></div>
            </div>
          )}
          {isPlaying ? (
            <Focusable style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 22 }} flow-children="row">
              <PlayerBtn icon={ICONS2.shuffle} on={active.shuffle} label="Aleatorio" onTap={() => music.shuffle(!active.shuffle)} />
              <PlayerBtn icon={ICONS2.prev} label="Anterior" onTap={() => music.prev()} />
              <PlayerBtn icon={active.status === PLAYING ? ICONS2.pause : ICONS2.play} big label={active.status === PLAYING ? "Pausa" : "Reproducir"} onTap={() => music.toggle()} />
              <PlayerBtn icon={ICONS2.next} label="Siguiente" onTap={() => music.next()} />
              <PlayerBtn icon={active.repeat === 2 ? ICONS2.repeatOne : ICONS2.repeat} on={active.repeat !== 0} label="Repetir" onTap={() => music.repeat(active.repeat === 0 ? 1 : active.repeat === 1 ? 2 : 0)} />
            </Focusable>
          ) : (
            <Item label="Reproducir en Steam" onTap={() => onOpenInSteam(shown)} style={{ background: COLORS.card }}>
              {() => <div style={{ textAlign: "center", padding: "9px 0", fontSize: 13, fontWeight: 700 }}>▶ Reproducir en Steam</div>}
            </Item>
          )}
        </div>
      )}
      <div ref={tabs} style={{ flexShrink: 0, borderBottom: `1px solid ${COLORS.track}` }}>
        <Focusable style={{ display: "flex", padding: "0 10px" }} flow-children="row">
          <Tab on={view === "tracks"} label="Pistas" onTap={() => setView("tracks")} />
          <Tab on={view === "albums"} label="Álbumes" onTap={() => setView("albums")} />
        </Focusable>
      </div>
      <div ref={list} style={{ flexGrow: 1, minHeight: 0, overflowY: "auto", padding: "6px 10px 12px", display: "flex", flexDirection: "column", gap: 2 }}>
        {view === "tracks" && shown === undefined && <div style={small}>Elige un álbum en «Álbumes».</div>}
        {view === "tracks" && shown !== undefined && tracks === null && <div style={small}>Leyendo las pistas…</div>}
        {view === "tracks" && tracks?.map((t, i) => {
          const on = isPlaying && active.track === i;
          const r = rows[i];
          return (
            <Fragment key={`${shown}-${i}`}>
              {r.section !== null && rows[i - 1]?.section !== r.section && (
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: COLORS.muted, padding: "10px 10px 3px 9px", flexShrink: 0 }}>{r.section}</div>
              )}
              <Item index={i} label={t.name} onTap={() => play(i)} onMove={(m) => move(i, m)} style={{ background: on ? withAlpha(COLORS.accent, 0.12) : "transparent" }}>
                {(f) => (
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 36, padding: "0 10px 0 6px" }}>
                    <span style={{ width: 24, textAlign: "right", fontSize: 11, color: COLORS.muted, fontVariantNumeric: "tabular-nums" }}>{on ? <Playing moving={active.status === PLAYING} /> : i + 1}</span>
                    <span style={{ flexGrow: 1, minWidth: 0, fontSize: 13, fontWeight: on || f ? 700 : 500, color: on ? COLORS.accent : COLORS.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</span>
                    <span style={{ fontSize: 11, color: COLORS.muted, fontVariantNumeric: "tabular-nums" }}>{t.seconds ? mmss(t.seconds) : ""}</span>
                  </div>
                )}
              </Item>
            </Fragment>
          );
        })}
        {view === "albums" && (
          <Focusable style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 }}>
            {albums.map((a) => <Cover key={a.appid} a={a} on={active?.appid === a.appid} onTap={() => { setPicked(a.appid); setView("tracks"); }} />)}
          </Focusable>
        )}
        {view === "albums" && !albums.length && <div style={small}>No tienes bandas sonoras en tu biblioteca.</div>}
      </div>
    </SideColumn>
  );
};
