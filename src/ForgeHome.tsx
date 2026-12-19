// «Forge» dentro de Steam: tus juegos de Forgeinator, con lo pendiente arriba. Estilo de Steam. Lo que aún no está aquí se abre en la app.
import { useEffect, useRef, useState, type FC } from "react";
import { Focusable, Navigation } from "@decky/ui";
import { callable, toaster } from "@decky/api";
import { openForgePage } from "./ForgePage";
import { FORGE_EXPLORE } from "./ForgeExplore";
import { openGameSheet } from "./GameSheet";
import { forgeText, withForge, type ForgeCard, type SelectorGame, type SelectorStore } from "./selectorModel";
import { forgeShelf } from "./forgeModel";
import { STEAM_CSS } from "./forgeStyle";

export const FORGE_HOME = "/qam-rail/forge-home";

const forgeGames = callable<[], ForgeCard[]>("forge_games");
const forgeOpenApp = callable<[], { ok: boolean }>("forge_open_app");

export const ForgeHome: FC = () => {
  const [games, setGames] = useState<SelectorGame[] | null>(null);
  useEffect(() => {
    let on = true;
    const store = (window as unknown as { appStore?: SelectorStore }).appStore;
    void forgeGames().then((cards) => { if (on) setGames(forgeShelf(store, cards ?? [], withForge)); }, () => on && setGames([]));
    return () => { on = false; };
  }, []);
  // Las carátulas llegan después de pintar la página: sin esto no queda nada enfocado y el mando no tiene por dónde empezar.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!games) return;
    const t = window.setTimeout(() => root.current?.querySelector<HTMLElement>(".sf-tile, .sf-row")?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [games]);
  const app = () => void forgeOpenApp().then((r) => { if (!r?.ok) toaster.toast({ title: "Forge", body: "No se pudo abrir Forgeinator" }); });
  const news = games?.filter((g) => g.forge?.available_version) ?? [];
  const rest = games?.filter((g) => !g.forge?.available_version) ?? [];
  const tile = (g: SelectorGame, i: number) => (
    <Focusable key={g.id} noFocusRing className="sf-tile" preferredFocus={i === 0}
      onActivate={() => g.forge?.key && openForgePage(g.forge.key, g.name)}
      onOKActionDescription="Abrir" onOptionsButton={() => openGameSheet(g)} onOptionsActionDescription="Opciones">
      {g.covers[0] ? <img src={g.covers[0]} /> : <div className="sf-blank">{g.name}</div>}
      <div className="sf-name">{g.name}</div>
      <div className="sf-sub">{forgeText(g.forge)}</div>
    </Focusable>
  );
  return (
    <div className="sf" ref={root}>
      <style>{STEAM_CSS}</style>
      <div className="sf-title">Forge</div>
      {!games ? <div className="sf-note">Cargando…</div> : games.length === 0 ? <div className="sf-note">No hay juegos. Abre Forgeinator una vez.</div> : null}
      {news.length > 0 && <><div className="sf-head">Con versión nueva</div><Focusable className="sf-grid" flow-children="grid">{news.map(tile)}</Focusable></>}
      {rest.length > 0 && <><div className="sf-head">Instalados · {rest.length}</div><Focusable className="sf-grid" flow-children="grid">{rest.map((g, i) => tile(g, news.length + i))}</Focusable></>}
      <div className="sf-head">Herramientas</div>
      <Focusable flow-children="column">
        <Focusable noFocusRing className="sf-row" onActivate={() => Navigation.Navigate(FORGE_EXPLORE)}><span>Explorar</span><span>Catálogo y búsqueda</span></Focusable>
        <Focusable noFocusRing className="sf-row" onActivate={() => Navigation.Navigate("/library/downloads")}><span>Descargas</span><span>En las Descargas de Steam</span></Focusable>
        <Focusable noFocusRing className="sf-row" onActivate={app}><span>Abrir Forgeinator</span><span>Instalar juegos nuevos y ajustes</span></Focusable>
      </Focusable>
    </div>
  );
};
