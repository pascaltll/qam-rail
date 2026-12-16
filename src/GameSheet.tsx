// Hoja de opciones de un juego (Y en el Inicio propio): primero las acciones de Steam y, en los de Forge, su bloque debajo.
// Va en la ventana modal de Steam: el foco y B funcionan solos.
import { openSteamGameMenu } from "./steamGameMenu";
import { useState, type FC } from "react";
import { Focusable, ModalRoot, Navigation, showModal } from "@decky/ui";
import { callable, toaster } from "@decky/api";
import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { uiPrefs } from "./appearance";
import { INK, PAPER, tuneNote } from "./note";
import { openForgePage } from "./ForgePage";
import { forgeText, sheetActions, type SelectorGame, type SheetAction } from "./selectorModel";

const forgeOpen = callable<[key: string], { ok: boolean }>("forge_open");

interface Apps { RunGame?: (...a: unknown[]) => void }
interface Installs { OpenInstallWizard?: (ids: number[]) => void; OpenUninstallWizard?: (ids: number[], skipConfirm: boolean) => void }
const steam = () => (window as unknown as { SteamClient?: { Apps?: Apps; Installs?: Installs; URL?: { ExecuteSteamURL?: (url: string) => void } } }).SteamClient;
const favs = () => (window as unknown as { collectionStore?: { BIsFavorite?: (id: number) => boolean; SetAppsAsFavorite?: (ids: number[], on: boolean) => void } }).collectionStore;

const fail = (body: string) => toaster.toast({ title: "QAM Rail", body });

export function playGame(g: SelectorGame): void {
  if (g.installed) steam()?.Apps?.RunGame?.(g.gameid, "", -1, 100);
  else if (steam()?.Installs?.OpenInstallWizard) steam()!.Installs!.OpenInstallWizard!([g.id]);
  else Navigation.Navigate(`/library/app/${g.id}`);
}

const CSS = `
@font-face{font-family:qrHand;src:url("${handFont}")}@font-face{font-family:qrTitle;src:url("${titleFont}")}
.qg{color:${INK};font-family:qrHand,sans-serif;background:${PAPER};border-radius:8px;padding:14px 18px;display:flex;flex-direction:column;gap:8px}
.qg-title{font:23px qrTitle,sans-serif}
.qg-sec{font:15px qrTitle,sans-serif}.qg-sec span{padding:0 6px;background:linear-gradient(transparent 55%,#ffd630 55%,#ffd630 90%,transparent 90%)}
.qg-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.qg-b{padding:8px 12px;border:2px solid rgba(128,128,128,.35);border-radius:8px;font-size:17px}
.qg-b.gpfocus,.qg-b:hover{background:#ffd630;border-color:#ffd630;color:#2b2e32}
.qg-wide{grid-column:1/-1}`;

const Sheet: FC<{ game: SelectorGame; closeModal?: () => void }> = ({ game, closeModal }) => {
  const [fav, setFav] = useState(() => !!favs()?.BIsFavorite?.(game.id));
  const close = () => closeModal?.();
  const run = (id: SheetAction["id"]) => {
    try {
      if (id === "favorite") { favs()?.SetAppsAsFavorite?.([game.id], !fav); setFav(!fav); return; } // la hoja sigue abierta
      close();
      if (id === "play") playGame(game);
      else if (id === "page") Navigation.Navigate(`/library/app/${game.id}`);
      else if (id === "controller") steam()?.URL?.ExecuteSteamURL?.(`steam://controllerconfig/${game.id}`); // ShowControllerConfigurator no abría nada
      else if (id === "properties") Navigation.Navigate(`/app/${game.id}/properties`);
      else if (id === "uninstall") steam()?.Installs?.OpenUninstallWizard?.([game.id], false); // Steam pide confirmación
      else if (id === "more") window.setTimeout(() => { if (!openSteamGameMenu(game.id)) fail("No se pudo abrir el menú de Steam"); }, 250); // tras cerrarse la hoja
      else if (id === "versions" && game.forge?.key) openForgePage(game.forge.key, game.name);
      else if (id === "forge" && game.forge?.key) void forgeOpen(game.forge.key).then((r) => { if (!r?.ok) fail("No se pudo abrir Forgeinator"); }, () => fail("No se pudo abrir Forgeinator"));
    } catch { fail("Steam no permite hacer eso desde aquí"); }
  };
  const all = sheetActions(game, fav);
  const button = (a: SheetAction) => (
    <Focusable key={a.id} noFocusRing className={a.wide ? "qg-b qg-wide" : "qg-b"} onActivate={() => run(a.id)}>{a.label}</Focusable>
  );
  return (
    <ModalRoot closeModal={close} onCancel={close}>
      <style>{tuneNote(CSS, uiPrefs())}</style>
      <div className="qg">
        <div className="qg-title">{game.name}</div>
        <div className="qg-sec"><span>Steam</span></div>
        <Focusable className="qg-grid" flow-children="grid">{all.filter((a) => !a.forge).map(button)}</Focusable>
        {game.forge && <>
          <div className="qg-sec"><span>Forge</span> {forgeText(game.forge)}</div>
          <Focusable className="qg-grid" flow-children="grid">{all.filter((a) => a.forge).map(button)}</Focusable>
        </>}
      </div>
    </ModalRoot>
  );
};

export const openGameSheet = (game: SelectorGame): void => { showModal(<Sheet game={game} />); };
