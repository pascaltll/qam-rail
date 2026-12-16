// Inicio propio de «Libreta»: fotos pegadas con cinta, la elegida en el centro. Apagado por defecto (Temas).
import { Component, useEffect, useRef, useState, useSyncExternalStore, type FC, type ReactNode } from "react";
import { Focusable, Navigation } from "@decky/ui";
import { callable, toaster } from "@decky/api";

import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { appearanceVersion, noteSkin, subscribeAppearance, uiPrefs } from "./appearance";
import { takeFocus, BTN } from "./nav";
import { StatusLine } from "./StatusLine";
import { INK, PAPER, tuneNote } from "./note";
import { forgeText, placeOf, playedText, recentGames, ringOffset, withForge, wrapAt, type ForgeCard, type SelectorGame, type SelectorStore } from "./selectorModel";

export const selectorOn = (): boolean => noteSkin() && uiPrefs().selector === true;

const CSS = `
@font-face{font-family:qrHand;src:url("${handFont}")}@font-face{font-family:qrTitle;src:url("${titleFont}")}
.qs{position:relative;width:100%;height:100%;overflow:hidden;color:${INK};font-family:qrHand,sans-serif;background:${PAPER} radial-gradient(#cdc3ac 1px,transparent 1.3px);background-size:16px 16px}
.qs-top{position:absolute;right:0;top:2px;height:34px;padding:0 16px;display:flex;align-items:center;background:${PAPER};z-index:12;font-size:15px}
.qs-bg{position:absolute;left:0;top:0;width:100%;height:330px;object-fit:cover;-webkit-mask-image:linear-gradient(#000 40%,transparent)}
.qs-card{position:absolute;left:50%;top:62px;width:220px;margin-left:-110px;box-sizing:border-box;padding:9px 9px 12px;background:#fffdf7;box-shadow:0 6px 16px rgba(0,0,0,.34);transform-origin:50% 0;transition:transform 180ms ease,opacity 180ms ease}
.qs-card[data-on]{box-shadow:0 18px 30px rgba(0,0,0,.42),0 0 0 2px ${INK}}
.qs-card img,.qs-blank{display:flex;align-items:center;justify-content:center;width:202px;height:303px;object-fit:cover;text-align:center;font:22px qrTitle,sans-serif;background:#e6ddc6}
.qs-tape{position:absolute;left:50%;top:-11px;width:84px;height:21px;margin-left:-42px;background:rgba(214,203,170,.82);transform:rotate(-3deg)}
.qs-card[data-on] .qs-tape{background:#ffd630;opacity:.9}
.qs-forge{position:absolute;right:4px;bottom:20px;padding:0 9px;transform:rotate(-6deg);background:#ffd630;color:${INK};font:15px qrTitle,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.35)}
.qs-forge[data-new]{background:#ffa3c4}
.qs-name[data-long]{font-size:20px;top:399px}
.qs-name{position:absolute;left:0;right:0;top:396px;text-align:center;font:26px qrTitle,sans-serif;white-space:nowrap}
.qs-name span{padding:0 10px;background:linear-gradient(transparent 55%,#ffd630 55%,#ffd630 90%,transparent 90%)}
.qs-sub{position:absolute;left:0;right:0;top:436px;text-align:center;font-size:14px;color:#6c6458}
@media (prefers-reduced-motion:reduce){.qs-card{transition:none}}`;

/** Imagen con reservas: si una dirección falla, prueba la siguiente. */
const Pic: FC<{ urls: string[]; className?: string; fallback?: ReactNode }> = ({ urls, className, fallback = null }) => {
  const [i, setI] = useState(0);
  return i < urls.length ? <img className={className} src={urls[i]} onError={() => setI(i + 1)} /> : <>{fallback}</>;
};

const forgeGames = callable<[], ForgeCard[]>("forge_games");

const forgeOpen = callable<[key: string], { ok: boolean }>("forge_open");

const forgeFailed = () => toaster.toast({ title: "QAM Rail", body: "No se pudo abrir Forgeinator" });

let remembered = 0; // appid elegido: al volver a Inicio se sigue donde estaba

const play = (g: SelectorGame) => {
  const sc = (window as unknown as { SteamClient?: { Apps?: { RunGame?: (...a: unknown[]) => void }; Installs?: { OpenInstallWizard?: (ids: number[]) => void } } }).SteamClient;
  if (g.installed) sc?.Apps?.RunGame?.(g.gameid, "", -1, 100);
  else if (sc?.Installs?.OpenInstallWizard) sc.Installs.OpenInstallWizard([g.id]);
  else Navigation.Navigate(`/library/app/${g.id}`);
};

export const Selector: FC<{ games?: SelectorGame[] }> = ({ games: given }) => {
  const [steam] = useState(() => given ?? recentGames((window as unknown as { appStore?: SelectorStore }).appStore));
  const [cards, setCards] = useState<ForgeCard[]>([]);
  // La ficha de Forgeinator llega después: sin ella (o sin Forgeinator) el selector se ve como siempre.
  useEffect(() => { let on = true; void forgeGames().then((c) => { if (on && Array.isArray(c)) setCards(c); }, () => undefined); return () => { on = false; }; }, []);
  const games = withForge(steam, cards);
  const [at, setAt] = useState(() => Math.max(0, steam.findIndex((g) => g.id === remembered)));
  const box = useRef<HTMLDivElement | null>(null);
  const touch = useRef<number | null>(null);
  useEffect(() => { const t = window.setTimeout(() => takeFocus(box.current), 120); return () => window.clearTimeout(t); }, []);
  const total = games.length + 1; // la última foto es la biblioteca
  const g: SelectorGame | undefined = games[at];
  if (g) remembered = g.id;
  const move = (d: number) => setAt((v) => wrapAt(v, d, total));
  const act = () => (g ? play(g) : Navigation.Navigate("/library"));
  const props = {
    onGamepadDirection: (e: { detail?: { button?: number }; stopPropagation?: () => void }) => {
      const b = e.detail?.button;
      if (b === BTN.LEFT || b === BTN.RIGHT) { e.stopPropagation?.(); move(b === BTN.LEFT ? -1 : 1); }
    },
    onSecondaryButton: () => { if (g) Navigation.Navigate(`/library/app/${g.id}`); },
    onOKActionDescription: g ? (g.installed ? "Jugar" : "Instalar") : "Abrir",
    onSecondaryActionDescription: g ? "Ver ficha" : undefined,
    onOptionsButton: g?.forge?.key ? () => { const key = g.forge?.key; if (key) void forgeOpen(key).then((r) => { if (!r?.ok) forgeFailed(); }, forgeFailed); } : undefined,
    onOptionsActionDescription: g?.forge?.key ? "Gestionar" : undefined,
  } as Record<string, unknown>;
  return (
    <div className="qs" onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const x = touch.current; touch.current = null; if (x === null) return; const dx = e.changedTouches[0].clientX - x; if (Math.abs(dx) > 40) move(dx > 0 ? -Math.ceil(Math.abs(dx) / 160) : Math.ceil(Math.abs(dx) / 160)); }}>
      <style>{tuneNote(CSS, uiPrefs())}</style>
      {g && <Pic key={g.id} urls={g.heroes} className="qs-bg" />}
      <div className="qs-top"><StatusLine /></div>
      <Focusable ref={box} noFocusRing preferredFocus onActivate={act} {...props} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: total }, (_, i) => i).filter((i) => Math.abs(ringOffset(i, at, total)) <= 3).map((i) => {
          const game = games[i], p = placeOf(ringOffset(i, at, total));
          return (
            <div key={game?.id ?? "lib"} className="qs-card" {...(i === at ? { "data-on": "1" } : {})}
              onClick={(e) => { e.stopPropagation(); if (i !== at) setAt(i); else if (game) Navigation.Navigate(`/library/app/${game.id}`); else act(); }}
              style={{ transform: `translate(${p.x}px,${p.y}px) scale(${p.scale}) rotate(${p.rot}deg)`, opacity: p.opacity, zIndex: 10 - Math.abs(ringOffset(i, at, total)) }}>
              <i className="qs-tape" />
              {game ? <Pic urls={game.covers} fallback={<div className="qs-blank">{game.name}</div>} /> : <div className="qs-blank">Biblioteca</div>}
              {game?.forge && <span className="qs-forge" {...(game.forge.available_version ? { "data-new": "1" } : {})}>{game.forge.available_version ? "Nueva ↑" : "Forge"}</span>}
            </div>
          );
        })}
      </Focusable>
      <div className="qs-name" {...(g && g.name.length > 32 ? { "data-long": "1" } : {})}><span>{g ? g.name : "Biblioteca"}</span></div>
      <div className="qs-sub">{g ? [forgeText(g.forge), playedText(g)].filter(Boolean).join(" · ") : "Todos tus juegos"}</div>
    </div>
  );
};

/** Si el selector falla, vuelve el Inicio de Steam. */
class Safe extends Component<{ back: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? this.props.back : this.props.children; }
}

export const HomeSwitch: FC<{ children: ReactNode }> = ({ children }) => {
  useSyncExternalStore(subscribeAppearance, appearanceVersion);
  return selectorOn() ? <Safe back={children}><Selector /></Safe> : <>{children}</>;
};
