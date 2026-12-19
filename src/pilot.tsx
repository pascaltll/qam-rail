import { bootInfo, bootReady, missingForReady } from "./boot";
import { noteRunningGame } from "./gameWatch";
import { calmLeft, calmReason, calmUsesSteamQam, featureOn, inCalm, onFeaturesChange } from "./calm";
import { runningGame } from "./game";
import { crumb } from "./crumbs";
import { ModalRoot, Navigation, Router, showModal } from "@decky/ui";
import { pulse } from "./menuEfficiency";
import { dropDeadPanelTrees } from "./navCleanup";
import { addEventListener, callable, removeEventListener } from "@decky/api";
import { useCallback, useEffect, type FC } from "react";

import type { Settings } from "./backend";
import { patchMenus, type MenuPatch } from "./menuPatch";
import { setRunningAppReader } from "./game";
import { QamApp } from "./Qam";
import { dockRight } from "./ui";
import { BYPASS_MS, decide } from "./pilotLogic";
import { guardNavigation } from "./navGuard";
import { createMounted, findEnv, keepMountedOn, type Mounted } from "./keepMounted";
import { setPanelHidden } from "./panelHidden";
import { markClosed, markCloseReason, markOpenStart } from "./perfLog";
import { backToSteam, desktopFront, desktopOverlay, qamEvent } from "./qamDesktop";
import { doublePress } from "./doublePress";
import { yieldToPanel } from "./bigKeyboard";
import { watchErrors } from "./errorWatch";
import { dismissKeyboard, inputFocused } from "./keyboard";

export interface PilotHooks {
  getSettings(): Settings;
  setSettings(s: Settings): void;
  log(msg: string): void;
}

interface PanelProps {
  closeModal?: () => void;
  onClosed: () => void;
  onNative: (tab?: number) => void;
  /** Con el panel montado: esconder en vez de cerrar. Devuelve true si lo escondió. */
  onSoftClose?: () => boolean;
  hooks: PilotHooks;
}

const PilotPanel: FC<PanelProps> = ({ closeModal, onClosed, onNative, onSoftClose, hooks }) => {
  useEffect(() => {
    // Con el teclado grande puesto, el panel quedaba oculto tras él: se cierra el teclado y se vuelve a abrir el panel.
    // El panel es un modal propio: se cierra con su closeModal; al reabrir, OpenQuickAccessMenu está interceptado y vuelve a abrir el nuestro.
    const close = () => { markCloseReason("teclado grande puesto: se cierra antes"); closeModal?.(); };
    if (yieldToPanel({ close, open: () => (Navigation.OpenQuickAccessMenu as () => void)() })) return undefined;
    // Con una app de escritorio abierta, la interfaz de Steam (el panel) se dibuja por encima de ella.
    desktopOverlay(true, "panel").catch(() => undefined);
    qamEvent("panel.abre").catch(() => undefined);
    watchErrors((window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl?.ownerDocument?.defaultView);
    return () => { desktopOverlay(false, "panel").catch(() => undefined); qamEvent("panel.cierra").catch(() => undefined); };
  }, []);
  useEffect(() => () => {
    // Al cerrar: fuera el foco del campo de texto y el teclado de Steam (no debe quedarse activo detras).
    dismissKeyboard((window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl?.ownerDocument);
    markClosed();
    onClosed();
  }, [onClosed]);
  // Anclaje una sola vez por apertura. Antes la ref era una funcion nueva en cada render: React la volvia a llamar,
  // dockRight quitaba y ponia la transformacion y el panel «temblaba» (y los toques caian fuera) cada 2-3 s.
  const dock = useCallback((el: HTMLDivElement | null) => {
    (window as unknown as Record<string, unknown>).__qamRailModalEl = el;
    if (el) dockRight(el);
  }, []);
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    const close = () => { markCloseReason("cierre forzado (panel duplicado)"); closeModal?.(); };
    w.__qamRailCloseModal = close;
    return () => { if (w.__qamRailCloseModal === close) delete w.__qamRailCloseModal; };
  }, [closeModal]);
  const dismiss = (why: string) => { markCloseReason(why); if (onSoftClose?.()) return; closeModal?.(); };
  return (
  // Cada via de cierre deja su motivo en el registro de rendimiento (si se cierra sin motivo, lo cerro Steam).
  // onOK vacio: el Enter del teclado de Steam (al enviar un mensaje) llegaba al modal como «Aceptar» y lo cerraba.
  <ModalRoot closeModal={() => dismiss("tocar fuera / Steam cerró el modal")} onCancel={() => dismiss("B en el riel")}
    onOK={() => { /* nada: A y Enter son de los controles del panel */ }}>
    <div style={{ width: "max-content" }} ref={dock}>
      <QamApp log={hooks.log} onNative={onNative} onClose={() => dismiss("botón Cerrar / app lanzada")} />
    </div>
  </ModalRoot>
  );
};

// Sustituye la apertura del QAM de Steam por un panel propio (modal). Piloto: ver README.
// El QAM de Steam solo se abre desde botones/atajos del panel propio. Vias de vuelta atras:
// (1) ficha "QAM Steam", (2) ajuste en Apps, (3) archivo DISABLE en la carpeta de ajustes.
export function startPilot(doc: Document, hooks: PilotHooks): () => void {
  // Misma fuente que usa Panel de Control para saber que juego esta en marcha.
  setRunningAppReader(() => (Router as unknown as { MainRunningApp?: unknown } | undefined)?.MainRunningApp);
  watchErrors(window);
  watchErrors(doc.defaultView);
  let modal: { Close(): void } | null = null;
  let mounted: Mounted | null = null;   // panel escondido pero montado (keepMountedOn)
  let openedAt = 0;
  let bypassUntil = 0;
  let broken = false;

  // Mientras el panel propio esta activo, el contenido del QAM de Steam se oculta al instante (evita el parpadeo).
  const hideStyle = doc.createElement("style");
  hideStyle.textContent = "html.qr-own, html.qr-own body { visibility: hidden !important; }";
  doc.head.appendChild(hideStyle);
  const hideNative = (on: boolean) => doc.documentElement.classList.toggle("qr-own", on);

  // Mientras el panel esta abierto, navegar a otra pagina (Decky Clash, tienda/ajustes de Decky, perfil...) lo cierra antes.
  let unguard: (() => void) | null = null;
  const dropGuard = () => { unguard?.(); unguard = null; };
  // Al rato de cerrar (cuando ya no está en pantalla) se retiran los árboles que Steam deja atrás.
  const sweepSoon = () => { window.setTimeout(dropDeadPanelTrees, 800); };
  // Cerrar de verdad: si el modal sigue en pantalla tras Close() (otro modal encima, p. ej. el de un plugin), se
  // reintenta con el closeModal del propio panel. Antes quedaban paneles fantasma montados que duplicaban el trabajo.
  // Cierre real con el panel escondido: antes se devuelve la petición de composición (si no, la cuenta quedaría en -1).
  const dropMounted = () => {
    if (mounted) { mounted.restoreRequest(); mounted = null; setPanelHidden(false); }
  };
  const mainInstance = () => { try { return (Router as unknown as { WindowStore?: { GamepadUIMainWindowInstance?: Record<string, unknown> } }).WindowStore?.GamepadUIMainWindowInstance ?? null; } catch { return null; } };
  /** B / tocar fuera / botón Cerrar: esconde el panel en vez de cerrarlo. false = cerrar como siempre. */
  const hideOwn = (): boolean => {
    if (modal === null || !keepMountedOn() || mounted) return false;
    const env = findEnv(mainInstance());
    if (!env) { hooks.log("panel montado: falta algo de Steam, se cierra como siempre"); return false; }
    const m = createMounted(env, hooks.log);
    if (!m.hide()) return false;
    mounted = m;
    setPanelHidden(true);
    hideNative(false);
    desktopOverlay(false, "panel").catch(() => undefined);
    qamEvent("panel.cierra").catch(() => undefined);
    markClosed();
    hooks.log("panel escondido (montado)");
    return true;
  };
  const showOwn = (now: number): boolean => {
    if (!mounted) return false;
    pulse();
    hideNative(true);
    if (!mounted.show()) { hooks.log("panel montado: no se pudo mostrar, se cierra y se abre de nuevo"); return false; }
    setPanelHidden(false);
    mounted = null;
    openedAt = now;
    markOpenStart("panel montado");
    desktopOverlay(true, "panel").catch(() => undefined);
    qamEvent("panel.abre").catch(() => undefined);
    return true;
  };
  const closeOwn = () => {
    dropGuard();
    const m = modal;
    modal = null;
    dropMounted();
    try { m?.Close(); } catch { /* ya cerrado */ }
    sweepSoon();
    window.setTimeout(() => {
      const el = (window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl;
      if (el?.isConnected) {
        hooks.log("cierre: el panel seguia montado, se fuerza el cierre");
        try { (window as unknown as { __qamRailCloseModal?: () => void }).__qamRailCloseModal?.(); } catch { /* nada */ }
        try { m?.Close(); } catch { /* nada */ }
      }
    }, 350);
  };
  const onClosed = () => { dropGuard(); modal = null; dropMounted(); sweepSoon(); };
  // Unica via al QAM de Steam: un boton/atajo del panel propio (opcionalmente a una pestaña concreta).
  const openNative = (tab?: number) => {
    markCloseReason(`QAM nativo${tab !== undefined ? ` (pestaña ${tab})` : ""}`);
    bypassUntil = Date.now() + BYPASS_MS;
    hideNative(false);
    closeOwn();
    window.setTimeout(() => { try { (Navigation.OpenQuickAccessMenu as (t?: number) => void)(tab); } catch (e) { hooks.log(`QAM nativo: ${String(e)}`); } }, 60);
  };

  // Depuración: esconder el panel como lo haría B (solo con «qam-rail:keep-mounted» = «on»).
  (window as unknown as { __qamRailHide?: () => boolean }).__qamRailHide = () => hideOwn();

  // Para medir el QAM de Steam de verdad: pedírselo a MenuStore desde fuera abre el panel propio.
  (window as unknown as { __qamRailNativo?: () => void }).__qamRailNativo = () => openNative();

  // Migas del arranque: cada pulsacion del boton QAM mientras Steam carga (como mucho una por segundo).
  let lastBootPress = 0;
  const bootPress = () => {
    const now = Date.now();
    if (now - lastBootPress < 1000) return;
    lastBootPress = now;
    const b = bootInfo();
    crumb(`botón QAM en el arranque (${Math.round((now - b.loadedAt) / 1000)} s; ${b.readyAt ? "listo" : `falta: ${missingForReady(window as never).join(", ") || "?"}`}) → QAM de Steam`);
  };

  let lastLaunchPress = 0;
  const launchPress = (why?: string) => {
    const now = Date.now();
    if (now - lastLaunchPress < 1000) return;
    lastLaunchPress = now;
    crumb(`botón QAM ${why ?? `en calma (${calmReason()}, faltan ${calmLeft(now)} s)`} → QAM de Steam`);
  };

  const openPanel = (now: number) => {
    if (mounted && modal !== null) {
      if (showOwn(now)) return;
      closeOwn();   // no se pudo mostrar: se cierra de verdad y se abre uno nuevo
    }
    // Un solo panel: si quedo uno montado (fantasma), se cierra antes de abrir otro.
    const prev = (window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl;
    if (prev?.isConnected) {
      hooks.log("apertura: habia un panel montado; se cierra primero");
      try { (window as unknown as { __qamRailCloseModal?: () => void }).__qamRailCloseModal?.(); } catch { /* nada */ }
    }
    // Se anota si el QAM antiguo estaba abierto al abrir el nuestro (era la causa de las sesiones lentas).
    const mainDoc = (window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl?.ownerDocument ?? null;
    markOpenStart([doc.visibilityState === "visible" ? "QAM antiguo abierto al abrir" : null, inputFocused(mainDoc) ? "campo de texto con foco" : null].filter(Boolean).join(" · ") || undefined);
    if (doc.visibilityState === "visible") { try { Navigation.CloseSideMenus(); } catch { /* nada */ } }
    try {
      pulse();   // antes de dibujar: es cuando hace falta
      hideNative(true);
      Navigation.CloseSideMenus();
      dropDeadPanelTrees();
      modal = showModal(
        <PilotPanel onClosed={onClosed} onNative={openNative} onSoftClose={hideOwn} hooks={hooks} />,
        undefined,
        { strTitle: "QAM propio", bHideMainWindowForPopouts: false },
      ) as unknown as { Close(): void };
      openedAt = now;
      dropGuard();
      unguard = guardNavigation([Navigation as unknown as Record<string, unknown>, Router as unknown as Record<string, unknown>], () => {
        if (modal !== null) { markCloseReason("navegación (plugin o atajo abrió una página)"); hooks.log("navegacion: se cierra el panel para mostrar la pagina"); closeOwn(); hideNative(false); }
      });
    } catch (e) {
      // Si algo falla, el piloto se apaga para esta sesion y el QAM de Steam queda como siempre.
      broken = true;
      hideNative(false);
      hooks.log(`piloto desactivado por error: ${String(e)}`);
    }
  };

  // Via principal: el boton del QAM llama a MenuStore y nunca llega a abrirse la ventana de Steam.
  // Un fallo aqui nunca debe impedir que el piloto arranque: queda la via de respaldo por visibilidad.
  let lastHandled = 0;
  let patch: MenuPatch | null = null;
  // dev.178: doble pulsación → inicio de Steam. Cierra el panel (propio o de Steam), aparta las apps de escritorio y va a la biblioteca.
  const presses = doublePress();
  // dev.180: el backend lee el botón del mando (tiempos reales) y avisa con «qam_double». Steam manda después el QAM retrasado:
  // durante SUPPRESS_MS esas pulsaciones se tragan (si no, el panel se abría encima del inicio).
  const SUPPRESS_MS = 1800;
  let suppressUntil = 0;
  let padDouble = false;
  const rumble = callable<[ms?: number], boolean>("qam_rumble");
  void callable<[], { pads: number }>("qam_double_status")().then((s) => { padDouble = (s?.pads ?? 0) > 0; hooks.log(`doble QAM: ${padDouble ? `del mando (${s.pads})` : "por MenuStore"}`); }, () => undefined);
  const onPadDouble = () => {
    padDouble = true;
    if (!featureOn("dobleQam")) return;
    blockA(1500);                                            // la vibración ya la hizo el backend al detectarla
    suppressUntil = Date.now() + SUPPRESS_MS;
    goSteamHome("mando");
  };
  addEventListener("qam_double", onPadDouble);
  const dblConfig = callable<[on: boolean], boolean>("qam_double_config");
  const sendDblConfig = () => { void dblConfig(featureOn("dobleQam")).catch(() => false); };
  sendDblConfig();
  const offFeat = onFeaturesChange(sendDblConfig);
  // dev.181: la segunda pulsación del QAM llega a Steam como una «A» suelta (InputPlumber: QAM = Guía + A). Con el inicio de Steam
  // delante, esa A lanzaba el juego enfocado (3-dic, 22:37:15, TMNT). Tras cada pulsación del QAM se tragan las A de la interfaz un momento.
  const mainWin = (): Window | null => {
    try { return (Router as unknown as { WindowStore?: { GamepadUIMainWindowInstance?: { BrowserWindow?: Window } } }).WindowStore?.GamepadUIMainWindowInstance?.BrowserWindow ?? null; } catch { return null; }
  };
  const A_BUTTON = 1;      // GamepadButton.OK
  let swallowUntil = 0;
  let swallowWin: Window | null = null;
  const swallowA = (e: Event) => {
    if (Date.now() > swallowUntil) return;
    if ((e as CustomEvent<{ button?: number }>).detail?.button !== A_BUTTON) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    crumb("doble QAM: «A» suelta bloqueada");
  };
  const blockA = (ms: number) => {
    swallowUntil = Math.max(swallowUntil, Date.now() + ms);
    const w = mainWin();
    if (!w || w === swallowWin) return;
    try { swallowWin?.removeEventListener("vgp_onbuttondown", swallowA, true); } catch { /* nada */ }
    try { w.addEventListener("vgp_onbuttondown", swallowA, true); swallowWin = w; } catch { /* sin ventana: nada que bloquear */ }
  };
  const onPadPress = () => { if (featureOn("dobleQam")) blockA(1000); };
  addEventListener("qam_press", onPadPress);
  const goSteamHome = (how: string) => {
    hooks.log(`doble QAM (${how}): al inicio de Steam`);
    crumb(`doble QAM: inicio de Steam (${how})`);
    markCloseReason("doble QAM");
    if (modal !== null) closeOwn();
    hideNative(false);
    try { Navigation.CloseSideMenus(); } catch { /* nada */ }
    void backToSteam().catch(() => undefined);
    window.setTimeout(() => { try { Navigation.Navigate("/library/home"); } catch (e) { hooks.log(`doble QAM: ${String(e)}`); } }, 120);
  };
  const onPress = (): boolean => {
    if (Date.now() < suppressUntil) {                       // QAM retrasado de la doble pulsación: no se abre nada
      if (modal !== null) closeOwn();
      return true;
    }
    if (!featureOn("dobleQam") || padDouble) return false;   // con el mando, la doble la detecta el backend
    const p = presses.press(Date.now());
    if (p.kind === "single" && Number.isFinite(p.gap) && p.gap < 2500) crumb(`QAM: pulsación a +${Math.round(p.gap)} ms`);   // para afinar la ventana del doble
    if (p.kind !== "double") return false;
    // Solo cuenta con una app de escritorio delante; en un juego o en Steam es una pulsación normal del QAM.
    void desktopFront().then((f) => {
      if (!f?.key) return;
      void rumble(120).catch(() => false);
      suppressUntil = Date.now() + SUPPRESS_MS;
      goSteamHome(`+${Math.round(p.gap)} ms`);
    }, () => undefined);
    return false;
  };
  try {
    patch = patchMenus(
      () => {
        const now = Date.now();
        if (now - lastHandled < 400) return; // un pulso puede llamar varias veces a MenuStore
        lastHandled = now;
        if (modal !== null && mounted) openPanel(now);
        else if (modal !== null) { markCloseReason("botón QAM"); if (!hideOwn()) { closeOwn(); hideNative(false); } } else openPanel(now);
      },
      // Si el QAM antiguo esta abierto (se fue a el desde el panel, o lo abrio otra via), el boton lo CIERRA como
      // siempre en vez de abrir el nuestro encima: antes quedaba abierto y oculto detras, trabajando, y el panel nuevo
      // iba 5-10 veces mas lento (registro de rendimiento 2026-11-05).
      // Mientras Steam arranca (inicio, paso desde Escritorio) el boton abre el QAM de Steam: no competimos con la carga.
      () => {
        if (!bootReady()) { bootPress(); return true; }
        // Juego arrancando: QAM de Steam (abrir el nuestro aqui coincidio con un reinicio de Steam).
        if (modal === null) {
          noteRunningGame();
          if (inCalm() && calmUsesSteamQam()) { launchPress(); return true; }
          if (!featureOn("qamGame") && runningGame()) { launchPress("aislado: panel con juego apagado"); return true; }
        }
        return broken || Date.now() < bypassUntil || (modal === null && doc.visibilityState === "visible");
      },
      hooks.log,
      onPress,
    );
  } catch (e) {
    hooks.log(`intercepcion de MenuStore fallo: ${String(e)}`);
  }
  (window as unknown as Record<string, unknown>).__qamRailPatch = patch ?? { info: () => ({ stores: 0, patched: [], errors: ["fallo al enganchar"] }) };

  // Respaldo: si el QAM de Steam llegara a abrirse por otra via, se esconde y se sustituye.
  const onVis = () => {
    // Durante el arranque el QAM de Steam es el que vale: no se sustituye (era el «poquito» de QAM antiguo y el
    // abrir/cerrar en bucle que se veia en las migas al encender: «cerrar panel: QAM nativo apareció»).
    if (!bootReady()) return;
    if (modal === null && ((inCalm() && calmUsesSteamQam()) || (!featureOn("qamGame") && runningGame()))) return;
    const now = Date.now();
    const action = decide({ now, visible: doc.visibilityState === "visible", modalOpen: modal !== null, openedAt, bypassUntil, broken });
    if (action === "ignore") return;
    if (action === "close") {
      markCloseReason("QAM nativo apareció");
      hideNative(true);
      closeOwn();
      Navigation.CloseSideMenus();
      return;
    }
    // Se abrio el QAM antiguo por una via no interceptada: se cierra DE VERDAD (no solo se oculta) y se abre el nuestro.
    hideNative(true);
    try { Navigation.CloseSideMenus(); } catch { /* nada */ }
    window.setTimeout(() => {
      if (doc.visibilityState === "visible") hooks.log("aviso: el QAM antiguo sigue visible tras cerrarlo");
      openPanel(Date.now());
    }, 180);
  };

  // Vigilante del panel fantasma (dev.99): el registro del 24-nov mostró «panel abre» sin «panel cierra» y la pantalla de Steam
  // desenfocada sin panel visible (Steam+A con el menú izquierdo ya abierto). Mientras el panel figura abierto se comprueba cada
  // segundo que su elemento existe, está conectado y tiene tamaño dentro de la ventana; tras 4 fallos seguidos se cierra todo
  // (panel, menús de Steam y overlay del backend) para no dejar al usuario en un limbo sin respuesta.
  let badTicks = 0;
  let lastTick = Date.now();
  const ghostWatch = window.setInterval(() => {
    const t = Date.now();
    const jumped = t - lastTick > 5000;   // el reloj saltó: la consola estuvo suspendida
    lastTick = t;
    // Al despertar, Steam reactiva el árbol de la ventana escondida: se vuelve a desactivar (docs/panel-montado.md).
    if (jumped && mounted) { for (const ms of [500, 2000, 5000]) window.setTimeout(() => mounted?.reapply(), ms); }
    if (modal === null || mounted || t - openedAt < 2500) { badTicks = 0; return; }
    const el = (window as unknown as { __qamRailModalEl?: HTMLElement | null }).__qamRailModalEl;
    let why = "";
    if (!el) why = "sin elemento";
    else if (!el.isConnected) why = "desconectado";
    else {
      const r = el.getBoundingClientRect();
      const win = el.ownerDocument?.defaultView;
      const vw = win?.innerWidth ?? 0, vh = win?.innerHeight ?? 0;
      if (r.width < 40 || r.height < 40) why = `tamaño ${Math.round(r.width)}x${Math.round(r.height)}`;
      else if (vw && (r.right < 0 || r.left > vw || r.bottom < 0 || r.top > vh)) why = `fuera de la ventana (${Math.round(r.left)},${Math.round(r.top)} en ${vw}x${vh})`;
    }
    badTicks = why ? badTicks + 1 : 0;
    if (badTicks === 1) hooks.log(`vigilante: el panel no se ve (${why})`);
    if (badTicks >= 4) {
      badTicks = 0;
      hooks.log(`vigilante: panel fantasma (${why}); se cierra todo`);
      markCloseReason("panel fantasma (vigilante)");
      closeOwn();
      hideNative(false);
      try { Navigation.CloseSideMenus(); } catch { /* nada */ }
      desktopOverlay(false, "panel").catch(() => undefined);
      qamEvent("panel.cierra").catch(() => undefined);
    }
  }, 1000);

  doc.addEventListener("visibilitychange", onVis);
  hooks.log("piloto de QAM propio activo");
  return () => {
    delete (window as unknown as { __qamRailNativo?: unknown }).__qamRailNativo;
    delete (window as unknown as { __qamRailHide?: unknown }).__qamRailHide;
    window.clearInterval(ghostWatch);
    try { removeEventListener("qam_double", onPadDouble); } catch { /* ya no estaba */ }
    try { removeEventListener("qam_press", onPadPress); } catch { /* ya no estaba */ }
    try { offFeat(); } catch { /* nada */ }
    try { swallowWin?.removeEventListener("vgp_onbuttondown", swallowA, true); } catch { /* nada */ }
    doc.removeEventListener("visibilitychange", onVis);
    patch?.dispose();
    hideNative(false);
    hideStyle.remove();
    closeOwn();
  };
}
