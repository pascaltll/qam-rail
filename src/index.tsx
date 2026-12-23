import { isPanelHidden } from "./panelHidden";
import { setTickerSlow } from "./ticker";
import { lowPower } from "./tdpControl";
import { geomReport } from "./geom";
import { bridgeDiag, rpc } from "./panelBridge";
import { runningGame } from "./game";
import { probeMusic, startMusicWatch } from "./music";
import { startSteamBars } from "./steamBars";
import { padEdges } from "./qamDesktop";
import { startThemeEcoWatch, syncThemeEco } from "./themeEco";
import { featureOn, featuresOff, onFeaturesChange } from "./calm";
import { coloresInstalled } from "./colores";
import { buildView } from "./tdpModel";
import { perfStore, readPerf } from "./steamPerf";
import { startDisplayState } from "./display";
import { hostablePlugins } from "./decky";
import { startDisplayWatcher } from "./displayWatch";
import { probeSocial } from "./socialProbe";
import { record, startPerfLog, summary as perfSummary } from "./perfLog";
import { bootInfo, whenSettled } from "./boot";
import { restoreBoost } from "./menuEfficiency";
import { startGameWatch } from "./gameWatch";
import { crumb, sessionBegin, sessionEnd } from "./crumbs";
import { load as loadDisplayProfiles } from "./displayProfiles";
import { setTierContext } from "./powerTiers";
import { learned } from "./menuStats";
import { currentPalette, setUiPrefs, uiPrefs, type UiPrefs } from "./appearance";
import { situation } from "./situation";
import { ForgePage, FORGE_ROUTE } from "./ForgePage";
import { ForgeHome, FORGE_HOME } from "./ForgeHome";
import { ForgeExplore, FORGE_EXPLORE } from "./ForgeExplore";
import { ForgeNew, FORGE_NEW } from "./ForgeNew";
import { addForgeMenu } from "./forgeMenu";
import { ForgeDownloads } from "./ForgeDownloads";
import { unpatchDownloads } from "./forgeDownloadsPatch";
import { addEventListener, definePlugin, removeEventListener, routerHook, toaster } from "@decky/api";
import { BigKeyboardPage } from "./BigKeyboardPage";
import { SwitcherPage } from "./SwitcherPage";
import { HomeSwitch } from "./Selector";
import { startLook } from "./look";
import { SWITCHER_ROUTE, installSwitcherHook, openSwitcher, toggleSwitcher } from "./switcher";
import { BIG_KEYBOARD_ROUTE, closeBigKeyboard, installKbHook, openBigKeyboard, toggleBigKeyboard } from "./bigKeyboard";
import { Navigation, staticClasses } from "@decky/ui";
import { useEffect, useState } from "react";
import { FaHammer, FaThLarge } from "react-icons/fa";

import { AppsPanel } from "./AppsPanel";
import { DEFAULT_SETTINGS, loadSettings, type Settings } from "./backend";
import { ChannelPaused } from "./ChannelPaused";
import { startLink } from "./link";
import { channelInfo, channelOk, isActive, kindName, type ChannelInfo } from "./qamChannel";
import { createRailManager } from "./manager";

export default definePlugin(() => {
  let current: Settings = DEFAULT_SETTINGS;
  const listeners = new Set<(s: Settings) => void>();
  const manager = createRailManager({ getSettings: () => current, setSettings: (s) => publish(s) });

  // Canales (0.53): puede haber dos copias de QAM Rail (estable y dev) y solo una dibuja el QAM. La otra no toca nada ni arranca
  // lo de fondo; su panel solo ofrece activarse. Sin respuesta del backend se comporta como siempre (activa).
  let active = false, loaded = false, chan: ChannelInfo | null = null, confirmTimer = 0;
  const activeP: Promise<boolean> = channelInfo().then((i) => { chan = i; return isActive(i); }, () => true).then((a) => { active = a; return a; });
  const whenActive = (fn: () => void): void => { void activeP.then((a) => { if (a) fn(); }); };
  const applyRail = (): void => { if (active && loaded) manager.apply(current.enabled, current.open_on, current.own_qam); };

  const publish = (s: Settings): void => {
    current = s;
    loaded = true;
    applyRail();
    listeners.forEach((fn) => fn(s));
  };

  void loadSettings().then(publish);
  let routeOn = false;
  const onKbCombo = (tapY?: number): void => { toggleBigKeyboard(Date.now(), tapY); };   // Steam + Y o toque en un texto (con su altura)
  let kbListening = false;
  const onSwitcher = (what?: string): void => { if (what === "cerrar") openSwitcher({ kind: "cerrar" }); else toggleSwitcher(); };   // gesto de borde «ver apps» (lo avisa el backend)
  let swListening = false;
  let swRoute = false;
  let homePatch: unknown = null;
  let unhookSw: () => void = () => undefined;
  // Prueba de transiciones (dev.84): el backend pide abrir/cerrar el QAM de Steam y el teclado grande, y mide lo que tarda.
  const onTrans = (what: string): void => {
    try {
      if (what === "qam_open") (Navigation.OpenQuickAccessMenu as () => void)();
      else if (what === "qam_close") {   // nuestro panel es un modal: se cierra como al pulsar B; si no hay, el QAM de Steam
        const w = window as unknown as { __qamRailCloseModal?: () => void };
        if (w.__qamRailCloseModal) w.__qamRailCloseModal(); else Navigation.CloseSideMenus();
      }
      else if (what === "kb_open") openBigKeyboard();
      else if (what === "kb_close") closeBigKeyboard();
    } catch { /* la prueba lo anota como «no llegó» */ }
  };
  let transListening = false;
  let unhookKb: () => void = () => undefined;
  let stopLink: () => void = () => undefined;
  let removeForgeMenu: () => void = () => undefined;
  let dlPatch: unknown;
  whenActive(() => {
    try { stopLink = startLink(); } catch { /* sin eventos: las apps no pueden pedir atajos */ }
    try { addEventListener("qam_kb", onKbCombo); kbListening = true; } catch { /* sin eventos: queda el chip «Teclado» */ }
    try { unhookSw = installSwitcherHook(); } catch { /* sin gancho: solo falta la prueba por CDP */ }
    try { addEventListener("qam_switcher", onSwitcher); swListening = true; } catch { /* sin eventos: no hay cambiador por gesto */ }
    // Inicio propio (apagado por defecto): envuelve el Inicio de Steam y decide cuál se ve.
    try {
      homePatch = routerHook.addPatch("/library/home", (route: any) => ({ ...route, children: <HomeSwitch>{route.children}</HomeSwitch> }));
    } catch { /* sin parche: se queda el Inicio de Steam */ }
    try { routerHook.addRoute(FORGE_ROUTE, ForgePage, { exact: true }); } catch { /* sin ruta: Versiones no abre */ }
    try { routerHook.addRoute(FORGE_HOME, ForgeHome, { exact: true }); } catch { /* sin ruta: no hay sección Forge */ }
    try { routerHook.addRoute(FORGE_EXPLORE, ForgeExplore, { exact: true }); } catch { /* sin ruta: Explorar no abre */ }
    try { routerHook.addRoute(FORGE_NEW, ForgeNew, { exact: true }); } catch { /* sin ruta: no se instala desde Steam */ }
    try {
      dlPatch = routerHook.addPatch("/library/downloads", (route: any) => ({ ...route, children: <ForgeDownloads>{route.children}</ForgeDownloads> }));
    } catch { /* sin parche: las Descargas de Steam, como siempre */ }
    removeForgeMenu = addForgeMenu({ route: FORGE_HOME, label: "Forge", icon: <FaHammer /> });
    try { routerHook.addRoute(SWITCHER_ROUTE, SwitcherPage, { exact: true }); swRoute = true; } catch { /* sin ruta: no hay cambiador */ }
    try { addEventListener("qam_trans", onTrans); transListening = true; } catch { /* sin eventos: no hay prueba de transiciones */ }
    try { unhookKb = installKbHook(); } catch { /* sin gancho: solo falta la prueba por CDP */ }
    try { routerHook.addRoute(BIG_KEYBOARD_ROUTE, BigKeyboardPage, { exact: true }); routeOn = true; } catch { /* sin ruta: el teclado grande no se ofrece */ }
    applyRail();
    if (chan?.notice) toaster.toast({ title: `QAM Rail (${kindName(chan.me)})`, body: chan.notice });
  });
  // Lo que pide el escritorio para ir fluido (umbrales de ahorro/fluido): tema Cristal y pantalla externa/4K.
  setTickerSlow(() => lowPower());
  const stopScreen = startDisplayState(); // pantalla propia o TV (para límites, brillo y modo TV)
  setTierContext(() => {
    const sit = situation();
    const game = sit.key.startsWith("juego");
    const l = learned(game ? "juego" : "escritorio");
    return { glass: !!currentPalette().glass, tv: sit.tv, game, learnedFluidW: l?.fluidW ?? null, learnedSamples: l?.samples ?? 0 };
  });
  // Perfil de pantalla por juego: aplica el de cada juego al entrar y el de Steam al salir (con o sin el panel abierto).
  let stopPerf = (): void => {};
  whenActive(() => { stopPerf = startPerfLog(); });
  // Lo de fondo arranca cuando Steam ya cargo y se asento (no al encender ni al pasar desde Escritorio).
  let stopMusic = () => {}, stopThemeEco = () => {}, stopDisplay = () => {}, stopGame = () => {}, stopBars = () => {};
  const cancelBoot = whenSettled(() => whenActive(() => {
    confirmTimer = window.setTimeout(() => void channelOk().catch(() => null), 20000); // el arranque aguantó: cuenta como bueno
    const b = bootInfo();
    record("boot", { ms: (b.settledAt ?? Date.now()) - b.loadedAt, d: b.waitedFor.join(",") });
    void sessionBegin(b);
    void restoreBoost(); // si Steam se cayo con el impulso del menu puesto
    stopGame = startGameWatch();
    stopBars = startSteamBars((look) => padEdges(null, null, look));
    syncBackground();
    offFeatures = onFeaturesChange(syncBackground);
    const off = featuresOff();
    if (off.length) crumb(`aislado (apagado): ${off.join(", ")}`);
  }));
  // Cada funcion de fondo se puede apagar (Diagnóstico › Aislar fallos) sin reiniciar Steam.
  let offFeatures = () => {};
  const running = { musica: false, temaEco: false, pantalla: false };
  function syncBackground(): void {
    const want = { musica: featureOn("musica"), temaEco: featureOn("temaEco"), pantalla: featureOn("pantalla") };
    if (want.musica !== running.musica) { if (want.musica) stopMusic = startMusicWatch(); else { stopMusic(); stopMusic = () => {}; } running.musica = want.musica; }
    if (want.temaEco !== running.temaEco) {
      if (want.temaEco) stopThemeEco = startThemeEcoWatch(); else { stopThemeEco(); stopThemeEco = () => {}; void syncThemeEco(); }
      running.temaEco = want.temaEco;
    }
    if (want.pantalla !== running.pantalla) {
      if (want.pantalla) stopDisplay = startDisplayWatcher(undefined, 3000, (m) => { console.log(`[qam-rail] ${m}`); crumb(m); });
      else { stopDisplay(); stopDisplay = () => {}; }
      running.pantalla = want.pantalla;
    }
  }
  // Para depurar desde la consola del CEF: window.__qamRail.diag()
  // dev.185: órdenes directas para depurar y automatizar desde CDP o scripts/qamctl.py:
  //   await __qamRail.cmd("abrir") · "cerrar" · "seccion apps" · "plugin GameFix" · "pestana plugins" · "ayuda"
  type UI = { go(id: string): void; sections: string[]; current(): string; openPlugin(n: string): boolean; appsTab(t: string): void; closeColumn(): void };
  const ui = (): UI | null => ((window as unknown as { __qamRailUI?: UI }).__qamRailUI ?? null);
  const waitUi = async (ms = 2500): Promise<UI | null> => {
    for (let t = 0; t < ms; t += 100) { const u = ui(); if (u) return u; await new Promise((r) => window.setTimeout(r, 100)); }
    return null;
  };
  const CMD_HELP = ["abrir", "esconder", "cerrar", "seccion <home|game|energy|display|connect|apps|social|notices|more>",
    "plugin <nombre>", "pestana <apps|steam|plugins>", "cerrar-columna", "plugins", "estado", "ayuda"];
  const cmd = async (line: string): Promise<{ ok: boolean; msg: string }> => {
    const [verb, ...rest] = String(line || "").trim().split(/\s+/);
    const arg = rest.join(" ");
    const open = async () => { if (!ui() || isPanelHidden()) (Navigation.OpenQuickAccessMenu as () => void)(); return waitUi(); };
    switch ((verb || "").toLowerCase()) {
      case "abrir": return { ok: !!(await open()), msg: ui() ? "QAM abierto" : "no se abrió" };
      case "esconder": { const f = (window as unknown as { __qamRailHide?: () => boolean }).__qamRailHide; const ok = !!f?.(); return { ok, msg: ok ? "panel escondido" : "no se escondió (¿ajuste apagado o panel cerrado?)" }; }
      case "cerrar": Navigation.CloseSideMenus(); return { ok: true, msg: "QAM cerrado" };
      case "seccion": { const u = await open(); if (!u || !u.sections.includes(arg)) return { ok: false, msg: `sección desconocida: ${arg} (${u?.sections.join(", ")})` }; u.go(arg); return { ok: true, msg: `sección ${arg}` }; }
      case "pestana": { const u = await open(); if (!u) return { ok: false, msg: "QAM sin abrir" }; u.appsTab(arg); return { ok: true, msg: `Apps › ${arg}` }; }
      case "plugin": { const u = await open(); if (!u) return { ok: false, msg: "QAM sin abrir" }; const ok = u.openPlugin(arg); return { ok, msg: ok ? `plugin ${arg} abierto` : `no encuentro el plugin «${arg}»` }; }
      case "cerrar-columna": { const u = ui(); u?.closeColumn(); return { ok: !!u, msg: u ? "columna cerrada" : "QAM sin abrir" }; }
      case "plugins": { const shown = new Set(hostablePlugins().map((p) => p.name)); return { ok: true, msg: hostablePlugins(true).map((p) => shown.has(p.name) ? p.name : `${p.name} (oculto)`).join(", ") }; }
      case "estado": { const u = ui(); return { ok: true, msg: u ? `abierto · sección ${u.current()}` : "cerrado" }; }
      default: return { ok: verb === "ayuda", msg: "Órdenes: " + CMD_HELP.join(" · ") };
    }
  };
  const qamApi = {
    cmd,
    diag: () => manager.diag(),
    // Preferencias de aspecto (para medir con y sin tema): __qamRail.prefs({ skin: "clasico" })
    prefs: (p?: Partial<UiPrefs>) => { if (p) setUiPrefs(p); return { skin: uiPrefs().skin ?? "clasico" }; },
    // Rendimiento: abre/cierra el QAM varias veces y luego JSON.stringify(__qamRail.runs())
    runs: () => manager.probe()?.runs() ?? [],
    // Resumen de las aperturas medidas; reset() las borra para empezar una serie nueva.
    summary: () => manager.probe()?.summary() ?? null,
    reset: () => manager.probe()?.reset(),
    mounted: () => manager.probe()?.mounted() ?? [],
    structure: () => manager.probe()?.structure() ?? [],
    // Prueba del puente con Panel de Control: await __qamRail.tdp()
    // Estructura de la ventana del panel propio (para ajustarlo al borde derecho): JSON.stringify(__qamRail.modalDom())
    modalDom: () => {
      const out: unknown[] = [];
      let el = (window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl ?? null;
      for (let i = 0; el && i < 12; i++, el = el.parentElement) {
        const r = el.getBoundingClientRect();
        const cs = (el.ownerDocument.defaultView ?? window).getComputedStyle(el);
        out.push({ tag: el.tagName, cls: String(el.className).slice(0, 80), rect: [r.left, r.top, r.width, r.height].map(Math.round), pos: cs.position, bg: cs.backgroundColor, tr: cs.transform, ov: cs.overflow, disp: cs.display });
      }
      return { iw: window.innerWidth, ih: window.innerHeight, chain: out };
    },
    // Que ve el lanzador: JSON.stringify(__qamRail.apps("tube|recomp"))
    apps: (re = ".") => {
      const w = window as unknown as { collectionStore?: { localGamesCollection?: { allApps?: Array<Record<string, unknown>> } }; appStore?: { allApps?: Array<Record<string, unknown>> } };
      const list = w.collectionStore?.localGamesCollection?.allApps ?? w.appStore?.allApps ?? [];
      const rx = new RegExp(re, "i");
      return { total: list.length, match: list.filter((a) => rx.test(String(a.display_name))).slice(0, 20).map((a) => ({ n: a.display_name, t: a.app_type, id: a.appid, g: a.gameid ?? a.m_gameid })) };
    },
    // Ver si el boton del QAM esta interceptado: JSON.stringify(__qamRail.patch())
    pilotError: () => (window as unknown as { __qamRailPilotError?: string }).__qamRailPilotError ?? null,
    // Informe completo de geometria (tambien se guarda solo al abrir): JSON.stringify(__qamRail.geom())
    geom: () => geomReport((window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl ?? null),
    // Que expone SteamClient sobre musica y si Colores esta instalado: JSON.stringify(__qamRail.music())
    music: () => ({ ...probeMusic(), coloresInstalled: coloresInstalled() }),
    // Ajustes de Steam que ve el lanzador (refresco, VRR, FPS, escalado): JSON.stringify(__qamRail.perf())
    perf: () => { const st = perfStore(); return { found: !!st, view: readPerf(st), limits: st?.msgLimits ?? null }; },
    // Plugins de Decky que se pueden abrir en la columna: __qamRail.plugins()
    plugins: () => hostablePlugins().map((p) => p.name),
    // Perfiles de pantalla guardados (Steam y por juego): JSON.stringify(__qamRail.profiles())
    profiles: () => loadDisplayProfiles(),
    // Que expone Steam para chat, voz y Remote Play Together: JSON.stringify(__qamRail.social())
    social: () => probeSocial(),
    // Rendimiento registrado por potencia: JSON.stringify(__qamRail.perf2())
    perf2: () => perfSummary(),
    dock: () => ({ dock: (window as unknown as { __qamRailDock?: unknown }).__qamRailDock ?? null }),
    patch: () => (window as unknown as { __qamRailPatch?: { info(): unknown } }).__qamRailPatch?.info() ?? null,
    // Potencia: estado crudo de Panel, vista que usa el lanzador y juego detectado. JSON.stringify(await __qamRail.tdp())
    tdp: async () => {
      try {
        const [raw, saved] = await Promise.all([rpc.state(), rpc.presets().catch(() => null)]);
        const game = runningGame();
        return { game, raw, view: buildView(raw, saved, game), via: bridgeDiag() };
      } catch (e) { return { error: String(e), via: bridgeDiag() }; }
    },
  };

  let stopLook: (() => void) | null = null;
  whenActive(() => { (window as unknown as Record<string, unknown>).__qamRail = qamApi; stopLook = startLook(); });

  const Content = () => {
    const [settings, setSettings] = useState<Settings>(current);
    const [paused, setPaused] = useState(false);
    useEffect(() => { void activeP.then((a) => setPaused(!a)); }, []);
    useEffect(() => {
      listeners.add(setSettings);
      return () => {
        listeners.delete(setSettings);
      };
    }, []);
    if (paused) return <ChannelPaused />;
    return <AppsPanel settings={settings} onSettings={publish} />;
  };

  const Title = () => {
    const [t, setT] = useState("Apps");
    useEffect(() => { void activeP.then(() => { if (chan?.me === "dev") setT("Apps · DEV"); }); }, []);
    return <div className={staticClasses.Title}>{t}</div>;
  };

  return {
    name: "QAM Rail",
    titleView: <Title />,
    content: <Content />,
    icon: <FaThLarge />,
    onDismount() {
      if (homePatch) { try { routerHook.removePatch("/library/home", homePatch as never); } catch { /* nada */ } }
      if (dlPatch) { try { routerHook.removePatch("/library/downloads", dlPatch as never); } catch { /* nada */ } }
      unpatchDownloads();
      stopLink();
      if (swListening) { try { removeEventListener("qam_switcher", onSwitcher); } catch { /* nada */ } }
      stopLook?.();
      try { unhookSw(); } catch { /* nada */ }
      try { routerHook.removeRoute(FORGE_ROUTE); } catch { /* nada */ }
      try { routerHook.removeRoute(FORGE_EXPLORE); } catch { /* nada */ }
      try { routerHook.removeRoute(FORGE_NEW); } catch { /* nada */ }
      try { removeForgeMenu(); routerHook.removeRoute(FORGE_HOME); } catch { /* nada */ }
      if (swRoute) { try { routerHook.removeRoute(SWITCHER_ROUTE); } catch { /* nada */ } }
      if (kbListening) { try { removeEventListener("qam_kb", onKbCombo); } catch { /* nada */ } }
      if (transListening) { try { removeEventListener("qam_trans", onTrans); } catch { /* nada */ } }
      if (routeOn) { try { routerHook.removeRoute(BIG_KEYBOARD_ROUTE); } catch { /* nada */ } }
      try { unhookKb(); } catch { /* nada */ }
      stopScreen();
      stopBars();
      cancelBoot();
      window.clearTimeout(confirmTimer);
      if (active) {
        crumb("plugin descargado (cierre limpio)");
        void sessionEnd();
      }
      manager.dispose();
    stopDisplay();
    offFeatures();
    stopPerf();
    stopMusic();
    stopThemeEco();
    stopGame();
      if ((window as unknown as Record<string, unknown>).__qamRail === qamApi) delete (window as unknown as Record<string, unknown>).__qamRail; // no borrar la del otro canal
    },
  };
});
