// El menú de juego original de Steam (el del botón de opciones), con lo que le añaden otros plugins. No se copian sus opciones:
// se abre el de verdad, así cualquier cosa que Steam o un plugin pongan ahí sigue estando.
import { findModuleByExport, showContextMenu } from "@decky/ui";
import { createElement, type FC } from "react";

interface Overview { appid: number }

function menuComponent(): FC<{ overview: Overview }> | undefined {
  const mod = findModuleByExport((e: unknown) => !!(e as { toString?: () => string })?.toString?.().includes("().LibraryContextMenu"));
  return Object.values((mod ?? {}) as Record<string, unknown>).find((s) => typeof s === "function" && s.toString().includes("navigator:")) as FC<{ overview: Overview }> | undefined;
}

/** false si Steam cambió y no se puede abrir. */
export function openSteamGameMenu(appid: number): boolean {
  try {
    const store = (window as unknown as { appStore?: { GetAppOverviewByAppID?: (id: number) => Overview | null } }).appStore;
    const overview = store?.GetAppOverviewByAppID?.(appid);
    const Menu = menuComponent();
    if (!overview || !Menu) return false;
    const doc = (window as unknown as { SteamUIStore?: { WindowStore?: { GamepadUIMainWindowInstance?: { BrowserWindow?: Window } } } })
      .SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance?.BrowserWindow?.document ?? document;
    showContextMenu(createElement(Menu, { overview }), (doc.querySelector(".gpfocus") ?? doc.body) as unknown as EventTarget);
    return true;
  } catch { return false; }
}
