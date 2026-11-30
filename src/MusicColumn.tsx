// Columna de música: lo que suena, sus pistas y tus bandas sonoras, al costado del panel (como plugins y chats).
import { Focusable } from "@decky/ui";
import { useEffect, useRef, useState, type FC } from "react";

import { crumb } from "./crumbs";
import {
  PAUSED, PLAYING, albumArt, albumById, albumDetails, jumpToTrack, music, musicState, musicSubscribe, readAlbums, soundtrackName,
  type AlbumDetails,
} from "./music";
import { SideColumn } from "./PluginColumn";
import { AlbumArt, PlayerBtn, small } from "./QamSections";
import { useTap } from "./tap";
import { COLORS, Chip, ICONS2, focusRing } from "./ui";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const Line: FC<{ label: string; right?: string; on?: boolean; lead?: string; onTap: () => void }> = ({ label, right, on, lead, onTap }) => {
  const [f, setF] = useState(false);
  const tap = useTap(onTap);
  return (
    <Focusable data-qr="item" noFocusRing onActivate={tap} onClick={tap} onGamepadFocus={() => setF(true)} onGamepadBlur={() => setF(false)}
      style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 36, padding: "0 10px", borderRadius: 10, flexShrink: 0,
        background: on ? COLORS.track : "transparent", ...focusRing(f) }}>
      {lead !== undefined && <span style={{ width: 24, fontSize: 11, color: on ? COLORS.accent : COLORS.muted, textAlign: "right" }}>{on ? "▶" : lead}</span>}
      <span style={{ flexGrow: 1, minWidth: 0, fontSize: 13, fontWeight: on ? 700 : 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      {right && <span style={{ fontSize: 11, color: COLORS.muted }}>{right}</span>}
    </Focusable>
  );
};

export const MusicColumn: FC<{ appid?: number; onClose: () => void; onOpenInSteam: (appid: number) => void; notify: (t: string) => void }> = ({ appid, onClose, onOpenInSteam, notify }) => {
  const [, tick] = useState(0);
  useEffect(() => musicSubscribe(() => tick((x) => x + 1)), []);
  const st = musicState();
  const active = st && (st.status === PLAYING || st.status === PAUSED) && music.available() ? st : null;
  const [picked, setPicked] = useState<number | undefined>(appid);
  const shown = picked ?? active?.appid;
  const [details, setDetails] = useState<(AlbumDetails & { appid: number }) | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    if (shown === undefined) { setDetails(null); return; }
    let on = true;
    void albumDetails(shown).then((d) => { if (on) setDetails({ ...d, appid: shown }); }, () => { if (on) { setDetails({ appid: shown, artist: "", tracks: [] }); crumb(`música: sin pistas de ${shown}`); } });
    return () => { on = false; };
  }, [shown]);
  const album = shown !== undefined ? albumById(shown) : undefined;
  const isPlaying = !!active && shown === active.appid;
  const others = readAlbums().filter((a) => a.appid !== shown);
  const play = (i: number) => {
    if (shown === undefined) return;
    if (!isPlaying) { crumb(`música: abrir ${shown} en Steam para reproducir`); onOpenInSteam(shown); return; }
    if (busy.current) return;
    busy.current = true;
    if (active!.shuffle) music.shuffle(false); // con aleatorio, «siguiente» no va a la que toca
    crumb(`música: saltar a la pista ${i + 1}`);
    void jumpToTrack(i, (d) => (d > 0 ? music.next() : music.prev()), () => musicState()?.track ?? null)
      .then((ok) => { if (!ok) { notify("No pude llegar a esa pista"); crumb(`música: no llegué a la pista ${i + 1}`); } })
      .finally(() => { busy.current = false; });
  };
  const tracks = details && details.appid === shown ? details.tracks : null;
  return (
    <SideColumn title="Música" subtitle={isPlaying ? "sonando" : shown !== undefined ? "álbum" : "tus bandas sonoras"} onClose={onClose} focusKey={`music:${shown ?? "lista"}`}
      bodyStyle={{ display: "flex", flexDirection: "column", gap: 8, padding: "4px 12px 12px", overflowY: "auto" }}>
      {shown !== undefined && (
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexShrink: 0 }}>
          <AlbumArt srcs={album ? albumArt(album) : []} size={88} />
          <div style={{ minWidth: 0, flexGrow: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.25 }}>{soundtrackName(shown)}</div>
            <div style={small}>{details?.artist || ""}{tracks?.length ? `${details?.artist ? " · " : ""}${tracks.length} pistas` : ""}</div>
          </div>
        </div>
      )}
      {isPlaying && (
        <Focusable style={{ display: "flex", justifyContent: "space-between", flexShrink: 0 }} flow-children="row">
          <PlayerBtn icon={ICONS2.shuffle} on={active.shuffle} label="Aleatorio" onTap={() => music.shuffle(!active.shuffle)} />
          <PlayerBtn icon={ICONS2.prev} label="Anterior" onTap={() => music.prev()} />
          <PlayerBtn icon={active.status === PLAYING ? ICONS2.pause : ICONS2.play} big label={active.status === PLAYING ? "Pausa" : "Reproducir"} onTap={() => music.toggle()} />
          <PlayerBtn icon={ICONS2.next} label="Siguiente" onTap={() => music.next()} />
          <PlayerBtn icon={active.repeat === 2 ? ICONS2.repeatOne : ICONS2.repeat} on={active.repeat !== 0} label="Repetir" onTap={() => music.repeat(active.repeat === 0 ? 1 : active.repeat === 1 ? 2 : 0)} />
          <PlayerBtn icon={ICONS2.stop} label="Detener" onTap={() => { crumb("música: detener"); music.stop(); }} />
        </Focusable>
      )}
      {shown !== undefined && !isPlaying && <Chip icon={ICONS2.play} onClick={() => onOpenInSteam(shown)}>Reproducir en Steam</Chip>}
      {shown !== undefined && tracks === null && <div style={small}>Leyendo las pistas…</div>}
      {tracks?.map((t, i) => (
        <Line key={`${t.disc}-${t.n}-${i}`} lead={String(t.n || i + 1)} label={t.name} right={t.seconds ? mmss(t.seconds) : undefined}
          on={isPlaying && active.track === i} onTap={() => play(i)} />
      ))}
      {active && shown !== active.appid && <Line label={`Volver a lo que suena: ${soundtrackName(active.appid)}`} onTap={() => setPicked(undefined)} />}
      {others.length > 0 && <div style={{ ...small, fontWeight: 700, marginTop: 6 }}>Tus bandas sonoras</div>}
      {others.map((a) => <Line key={a.appid} label={a.name} right={a.installed === false ? "sin instalar" : undefined} onTap={() => setPicked(a.appid)} />)}
      {shown === undefined && !others.length && <div style={small}>No tienes bandas sonoras en tu biblioteca.</div>}
    </SideColumn>
  );
};
