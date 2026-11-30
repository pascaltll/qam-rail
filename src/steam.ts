// Acceso tipado (y tolerante) a SteamClient: brillo, volumen, Bluetooth y atajos/juegos. [H] sin verificar en todas las versiones.
export interface Unreg { unregister?: () => void }
export interface SC {
  System?: {
    Display?: { SetBrightness?: (v: number) => unknown; RegisterForBrightnessChanges?: (cb: (s: { flBrightness: number }) => void) => Unreg };
    Audio?: {
      GetDevices?: () => Promise<{ vecDevices: Array<{ id: number; bIsDefaultOutputDevice: boolean; flOutputVolume: number; bIsDefaultInputDevice?: boolean; flInputVolume?: number; bHasInput?: boolean }> }>;
      SetDeviceVolume?: (id: number, type: number, v: number) => unknown;
    };
    Bluetooth?: { SetEnabled?: (v: boolean) => unknown; RegisterForStateChanges?: (cb: (s: { bEnabled: boolean }) => void) => Unreg };
  };
}
export const sc = (): SC => ((window as unknown as { SteamClient?: SC }).SteamClient ?? {});
export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

// ---------------- Juegos y atajos no-Steam (SteamClient.Apps) ----------------
export interface SteamApps {
  AddShortcut?: (name: string, exe: string, dir: string, opts: string) => Promise<number>;
  SetShortcutName?: (appid: number, name: string) => void;
  SetShortcutIcon?: (appid: number, path: string) => void;
  SetCustomArtworkForApp?: (appid: number, b64: string, type: string, asset: number) => Promise<void>;
  RemoveShortcut?: (appid: number) => void;
  RunGame?: (gameid: string, options: string, a: number, b: number) => void;
  RegisterForGameActionStart?: (cb: (id: number, appid: string, action: string) => void) => { unregister?: () => void };
}
export const steamApps = (host: unknown = window): SteamApps | undefined => (host as { SteamClient?: { Apps?: SteamApps } }).SteamClient?.Apps;

/** Lanza un juego o atajo por su gameid. `false` si Steam no lo permite desde aquí; si Steam falla, lanza el error. */
export function runGame(gameid: string, host: unknown = window): boolean {
  const apps = steamApps(host);
  if (!apps?.RunGame) return false;
  apps.RunGame(gameid, "", -1, 100);
  return true;
}

export interface ShortcutArt { b64: string; type: string; path: string }
// Tipo de imagen de la biblioteca (ELibraryAssetType de @decky/ui). Cada app llama distinto a la cápsula y la cabecera.
const ART_ASSET: Record<string, number> = { capsule: 0, portrait: 0, hero: 1, logo: 2, header: 3, banner: 3 };

/** Pone el arte de un atajo («icon» va por ruta; el resto, en base64). Devuelve cuántas imágenes entraron. */
export async function setShortcutArt(apps: SteamApps, appid: number, art: Record<string, ShortcutArt>): Promise<number> {
  let done = 0;
  for (const [kind, img] of Object.entries(art)) {
    if (kind === "icon") { try { apps.SetShortcutIcon?.(appid, img.path); done++; } catch { /* sin icono */ } continue; }
    if (ART_ASSET[kind] === undefined || !apps.SetCustomArtworkForApp) continue;
    try { await apps.SetCustomArtworkForApp(appid, img.b64, img.type, ART_ASSET[kind]); done++; } catch { /* esa imagen no */ }
  }
  return done;
}

/** Crea el atajo y le pone el nombre. Lanza el error de Steam si no puede (quien llama decide qué decir). */
export async function createShortcut(apps: SteamApps, s: { name: string; exe: string; dir: string; options: string }): Promise<number> {
  const appid = await apps.AddShortcut!(s.name, s.exe, s.dir, s.options);
  try { apps.SetShortcutName?.(appid, s.name); } catch { /* nombre por defecto */ }
  return appid;
}
