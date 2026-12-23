# Traspaso de la conversación (25-nov-2026, dev.104)

## 23-12-2026 · dev.264 (rama agente/tactil-tablet, sin instalar)
- Reglas de apps: `py_modules/qam_apprules.py` (motivos, avisos, «tal cual») y `desktop-rules.json` (lo que cambia el usuario). Cierre: `Plugin.desktop_close`. Encargos sin mesa (abrir desde el panel, Select + B): `src/DeskJob.tsx`, `src/deskLaunch.ts`.
- Hydra: `PadRunner._only_arrows`. Si Hydra corrige su tabla del mando («Linux XInput Controller» con mapeo estándar), la cruceta avanzará de dos en dos: entonces hay que quitarlo.

## 23-12-2026 · dev.263 (rama agente/tactil-tablet, instalada el 23-12)
- Informe: `docs/informes/qam-tablet.md`. La dev.262 sí se instaló y sus registros dieron las causas de Hydra y KDE Connect.
- Aspecto de las apps: `py_modules/qam_look.py` (qué obedece cada familia, probado) y `desktop-look.json`. Ventanas tardías: `Plugin._on_windows` + `qam_fswatch.window_key`. Animación: `src/tabletFly.ts`.
- La interfaz de Steam en la Ally mide 902×508 px CSS (escala 2,13): maquetar y medir con eso.
- Si la máquina está cargada, `tests/navPanel.test.ts` agota los 5 s: repetir con `--testTimeout=60000`.

## 23-12-2026 · dev.262 (rama agente/tactil-tablet, sin instalar)
- Informe con medidas y decisiones pendientes: `docs/informes/qam-tablet.md`. Cambios en `CHANGELOG.md`.
- Modo tableta: `src/tablet.ts` (ajuste y lógica), `src/tabletCss.ts`, `src/TabletDesk.tsx`; lo monta `SwitcherPage` si está encendido. `src/overlayPage.ts` es ahora lo común del teclado grande y el cambiador: **probar los dos** al instalar.
- **Todo lo táctil y la mesa están sin confirmar en la Ally.** El plan de prueba está en el informe.

## 23-12-2026 · dev.261 (sin instalar)
- Gear Lever y navegación con mando: causas y cambios en `CHANGELOG.md`. Las pruebas `tests/navPanel.test.ts` y `navZonas.test.ts` recorren cada zona con las reglas de Steam.
- **Por probar en la Ally (Gear Lever):** cerrar Gear Lever si estaba abierto, abrirlo desde el panel, abrir un AppImage integrado: debe verse, y `desktop-tag.log` decir «Gear Lever pide X.desktop: abierta». Repetir con uno recién integrado y con uno sin integrar (este último puede no verse: no pasa por el plugin).
- **Por probar (mando):** Más › Diagnóstico y Pruebas de arriba abajo, y dar la vuelta desde el primer elemento; brillo, volumen y TDP: arriba y abajo salen, izquierda y derecha cambian el valor.
- En la simulación no hay zonas aisladas dentro del panel ni en Forge: si Carlos encuentra una, hace falta saber cuál (sección y botón).

## 19-12-2026 · dev.259 · actualización de Steam del 16-12
- Steam (cliente 1797451042) cambió casi todas las clases CSS y pasó de webpack a vite: las claves con nombre (`BasicFooter`, `GamepadLibrary`…) ya no se exponen en ejecución. Síntoma: «ocultar barras» no hacía nada y 22 de 27 piezas del tema no se encontraban.
- Arreglo: `src/steamClasses.json` (tabla por versión, generada con `python3 scripts/steam_classes.py --version N` desde DeckThemes/CSSLoader-Mappings, MIT) + `src/steamClassTable.ts`; la búsqueda por módulo sigue siendo la primera opción. Respaldo extra en las franjas: `#Footer` y `FlexGrowUniversalSearch`.
- **Cuando Steam cambie de versión hay que regenerar la tabla** (versión en `~/.local/share/Steam/logs/bootstrap_log.txt`, línea steam_client_steamdeck_stable). Si no, el tema deja de aplicarse sin avisar.
- Visto en la Ally: franjas ocultas, Biblioteca y Ajustes con tema. Sin revisar a mano: Ficha de juego, Búsqueda, avisos y menús con el mando.
- Seguimiento de cambios de Steam: github.com/DeckThemes/CSSLoader-Mappings y github.com/beallio/steamui-watch.

## 16-12-2026 · dev.255 + Forgeinator 3.68
- Explorar (app y Forge) agrupa por juego: hub/agrupar.py. No cambia ids ni carpetas; datos de proyectos en ~/.local/share/forgeinator/project-info.json.
- Las tres fuentes del catálogo actualizadas; copia en ~/Games/QAM/backups/forgeinator-listas-20261216/.

## 16-12-2026 · dev.254 (instalado)
- Primera instalación real desde Forge (Dusklight, v2.0.3): hecha por Carlos, corre; acceso creado en Steam.
- Hoja Y: «Todas las opciones de Steam…» abre el menú original con lo que añaden los plugins (src/steamGameMenu.ts).
- Descargas: la fila de una instalación nueva en marcha lleva a su página.
- Recorrido comprobado: Forge › Y › menú de Steam, Descargas › Versiones › volver, Explorar › búsqueda › ficha › Versiones › volver.

## 16-12-2026 · dev.253 + Forgeinator 3.67 (instalados)
- Forge: instalar un juego nuevo desde Steam (src/ForgeNew.tsx, ruta /qam-rail/forge-new).
- Comprobado en la Ally con TP Dusklight: la página carga en ~3 s, encuentra la ISO, abre y cierra las hojas de copia y versión.
- El tema de los diálogos pinta el texto con !important: las filas enfocadas necesitan una regla más específica (forgeStyle.ts).
- Sin confirmar: confirmar una copia, instalar de verdad, el acceso de Steam al terminar, «Buscar en otra carpeta» y la cruceta física.

## 16-12-2026 · dev.252 + Forgeinator 3.65 (instalados)
- Forge › Explorar (src/ForgeExplore.tsx) sobre `hub.explorar`: consolas, listas, búsqueda. Sin instalar → «Instalar en Forgeinator» abre la app en ese juego (`forgeinator:cat:<id>`).
- `_run_script` recortaba a 4.000 caracteres: Forge pide hasta 200.000.
- Comprobado en la Ally: consolas 0,4 s, N64 0,6 s, «Ver más», búsqueda, ficha, Versiones y vuelta, apertura de la app en un juego sin instalar.
- Sin confirmar: cruceta física en las rejillas, teclado en pantalla al buscar (el texto se escribió por código), X como atajo de buscar.
- Falta para no depender de la app: instalar un juego nuevo (copia, acceso de Steam, arte) y Ajustes.

## 16-12-2026 · dev.251
- Sección «Forge» dentro de la lista de las Descargas de Steam (src/forgeDownloadsPatch.ts envuelve el render de la página; si Steam cambia, no aparece).
- Comprobado en la Ally con datos de prueba (ya restaurados): aparece bajo la cabecera, A abre Versiones y B vuelve (3 veces), sin datos no aparece.
- Sin confirmar: moverse con la cruceta entre Forge y las secciones de Steam; una descarga real con progreso.
- Las descargas de la app Forgeinator no dan porcentaje (solo guarda al empezar y al acabar).

## 16-12-2026 · dev.250 + Forgeinator 3.64 (instalados)
- Rumbo: las funciones de Forgeinator pasan poco a poco a Steam (estilo Steam); la app se queda como está. Ver docs/integracion-forgeinator.md §12.
- Hecho: entrada «Forge» en el menú bajo Biblioteca (src/forgeMenu.ts), página con los juegos (src/ForgeHome.tsx), instalar versión desde la página (forge_install → hub.trabajos → forgeinatord).
- Comprobado en la Ally: la entrada aparece y abre; A abre Versiones; B vuelve; el diálogo de instalar cancela sin tocar nada; rechazos del servicio.
- Sin confirmar: moverse entre carátulas con el mando físico (no se puede simular), una instalación real, la entrada del menú tras reiniciar Steam.

## 16-12-2026 · dev.249
- «Gestionar» ya trae al frente a Forgeinator si estaba abierto (usa «show» de las apps de QAM). Probado en la Ally con forge_open: abre la ficha del juego.
- La ficha de Tenkaichi 3 USA dice «Falta el archivo de tu copia» aunque se juega: revisar antes de clasificar logrado/en proceso.

## 16-12-2026 · Prueba de página dentro de Steam (dev.248 + Forgeinator 3.61)
- Y › Versiones abre /qam-rail/forge: 201 ms frente a ~3 s y tirones de la app. Solo lectura. Sin Biblioteca en el Inicio.
- Sin confirmar con el mando. Siguiente: decidir si el camino C sigue (actualizar/volver a una versión desde la página).

## 16-12-2026 · Hoja de Y (dev.247)
- Camino C elegido; paso 1 hecho: hoja con acciones de Steam y «Gestionar» para Forge. Instalada.
- Probado por CDP: abrir, favorito (restaurado), Propiedades, ruta de Mando y B. Sin probar: con el mando físico, Jugar y Desinstalar desde la hoja.
- Siguiente (paso 2): bloque Forge según el juego esté logrado o en proceso.

## 16-12-2026 · Fase 3 (dev.246)
- Aviso «Nueva ↑» y botón Y «Gestionar» en el Inicio; petición en ~/.local/share/forgeinator/abrir.json. Con Forgeinator 3.60.
- Instalados los dos. Y abrió la estable la primera vez (ficha sin canal): corregido. Sin confirmar: que abra la ficha del juego en dev y el aviso con una versión nueva real.

## 16-12-2026 · Integración con Forgeinator (dev.245)
- Decidido: Forgeinator = taller; selector de una sola fila (docs/integracion-forgeinator.md).
- Hechas las fases 1 y 2: Forgeinator 3.59 publica juegos.json y el selector la lee. Instalado y visto en captura.
- Tras recargar el plugin, el Inicio montado es el antiguo hasta salir y volver.
- Sin confirmar: círculo del selector con el mando. Siguiente: fase 3 (aviso de actualización y «Gestionar»).

**Para retomar, empieza por `docs/retomar.md`** (estado, plan, estructura y pruebas).

Estado al pasar el trabajo del chat de claude.ai a Claude Code en la propia Ally. Léelo junto con `CLAUDE.md`.

## 15-dic · dev.237 y panel siempre montado
- Instalado en la Ally: dev.237 (en `dev` de GitHub). Sin confirmar a mano: tarjetas «Mostrar FPS» y «Nivel de potencia», selector Juego · Inicio y la doble pulsación solo con apps de escritorio.
- Panel siempre montado: conseguido desde la consola de depuración, sin implementar. Pasos, medidas y riesgos en `docs/panel-montado.md`.

## 14-dic · dev.195: servicio de TDP propio
- Instalado y en uso en la Ally; control de TDP de Panel de Control apagado. Documentado en `docs/servicio-tdp.md` (incluye lo que falta frente a Panel, por prioridad).
- Sin subir a GitHub ni publicar.

## 13-dic · dev.189
- `py_modules/qam_modo.py`: si Steam queda en escritorio dentro del Modo Juego, vuelve solo y recarga el plugin. Probado en la Ally.

## 3-dic: estable 0.55.0 (dev.177–183)
- Doble QAM confirmado en la Ally (dev.182): vibración al instante, A suelta bloqueada. dev.183 (confirmar con la Guía, medida «vibración a N ms») sin confirmar.

## 3-dic: dev.178
- Colección «Forgeinator» automática al añadir juegos (`src/collection.ts`); TabMaster 2.15.1 instalado para las pestañas.
- Doble QAM → inicio de Steam (`src/doublePress.ts`): calibrar los tiempos con las líneas «QAM: pulsación a +N ms» del registro.
- Buscador en la tienda de Decky de QAM (`searchStore`).
- Incidente 21:30: el panel propio quedó abierto y atascado tras 29 «Añadir a Steam» seguidos; se cerró con `__qamRailCloseModal()`. Causa sin confirmar.

## Dónde estamos
- Versión instalada y probada en el equipo: **0.54.0-dev.104** (rama `dev`, `acc9bcf` o posterior).
- Autoprueba del navegador (dev.104): **52 de 54 pasos bien**. Ya no aparecen las «interferencias» de dev.96. El paso nuevo «suavidad del desplazamiento» da: 141 eventos en 1176 ms (120/s), salto máximo 6 px, parón máximo 16 ms → el scroll con el dedo es fino a nivel de eventos.
- Teclado: batería completa 12/12, ~577 caracteres/s, modo `mod=lock` + símbolos `remap`.
- CPU de Steam en reposo (6 s, `steam-cpu.py`, con los temas de Hooandee): ~7 % por página, sin JS ni maquetación relevantes; solo ~9 recálculos de estilo/s en «Steam Big Picture Mode». El 45 % visto antes fue con Firefox en uso. Pendiente medir con el panel abierto y sin temas animados.

## Medido el 30-nov: las bandas sonoras se quedan mudas al conectar audífonos
- Al conectar unos Bluetooth (WH-1000XM5), Panel de Control 0.97.0 (ecualizador encendido) reinicia `filter-chain.service` (10:26:22). El stream de Steam (OpenAL) recibe `Received stream failure!` y no se vuelve a crear: el contador corre y no suena. Chromium se reconecta solo.
- Confirmado: con el ecualizador apagado ya no se reinicia el filtro, pero la música seguía fijada a su salida (`node.dont-reconnect`) y moría al apagar los audífonos.
- Arreglado en el equipo (fuera del repo): `~/.config/alsoft.conf` con `[pulse]` `allow-moves=true` y reinicio de Steam; Carlos confirma que cambia de salida.
- Probado con el ecualizador encendido (11:48): audífonos → tele → audífonos sin perder la música; el filtro se reinició 3 veces y no hubo `stream failure`. Cerrado en este equipo; QAM no pone el ajuste en otros.

## 30-nov (tarde): pendientes
- El plugin corre sin permisos (`flags: []`): `_restart_decky_later` no puede reiniciar Decky (cambio de canal y auto-actualización desde el panel). Decidir cómo (sin dar root al plugin si se puede).
- Al cambiar de escritorio a Modo Juego, Decky registra «CEF has disconnected» y no vuelve a inyectarse; solo se recupera reiniciándolo (`canal.sh`) o reiniciando el equipo.

## 30-nov: estable 0.54.1
- Sin confirmar: apariencia nueva en pantalla, cambio estable/dev desde el panel y actualización automática desde GitHub.
- Forgeinator: v3.26 publicada; su código vive en `../forgeinator`.

## Fallos abiertos (de más a menos importante)
1. **Panel fantasma / limbo** (24-nov 17:55 con VacuumTube: Steam → menú izquierdo → Steam+A). dev.99 añade un vigilante que cierra el panel si su elemento no se ve 4 s seguidos; falta confirmar que dispara. Buscar `vigilante: panel fantasma` en `timeline.log`/`pad.log`. Hay estados incoherentes (`panel=true overlay=0`, `foco=null`) el 25-nov 04:26 y 04:48.
2. **«Desplegable largo: desplazar con el dedo y elegir»** falla («no se eligió nada»). El `<select>` abre una ventana X emergente (616x856) y el puntero cae dentro de ella.
3. **«Experimento: pulsar en una lista emergente»**: fallan las 4 variantes (A–D). Es el mismo asunto que el 2.
4. **`qam:ytmini` sin ventana** (22 s) dos veces (18:26 y 03:45): el mini-reproductor propio no muestra su ventana.
5. Firefox: la marca de ventana tarda 0,7–1,4 s, y una vez 13 s (18:57). «Ventana cerrada por fuera» aparece al cerrarse Firefox (normal si lo cierra el usuario).

## Cosas medidas que NO son fallos
- `CanCreateUserNamespace() ... EPERM` al lanzar Firefox Flatpak desde systemd-run: habitual, Firefox funciona.
- «clases conocidas []» en la primera apertura de una app: las aprende después.
- Tamaños de ventana 1676x942 / 1867x1050 en `estado`: probablemente la animación de encoger al abrir el teclado grande (sin confirmar). Sería fallo si tras cerrar el teclado la ventana no vuelve a 1920x1080.

## Lo que pidió el usuario y falta (por orden)
1. Teclado grande robusto: acoplado abajo usando todo el ancho, con un hueco («burbuja») para los avisos de botones de Steam (~68 px, `STEAM_FOOTER` en `src/BigKeyboardPage.tsx`), página de símbolos/números, y que la ventana de la app se ajuste para que el campo enfocado siga visible (como `adjustResize`). LT=Mayús, RT=símbolos, LB/RB cursor ←/→, L3=Bloq; Y=espacio, Start=Intro, X=borrar, B=cerrar ya están.
2. Escenas nuevas de la autoprueba: mando reconocido por el navegador (`navigator.getGamepads()`, tipo Xbox Cloud Gaming), captchas (arrastrar deslizador, puzle, rejilla de imágenes, mantener pulsado, girar, tab), chat con LLM (campo abajo; el teclado debe mover/ajustar la página).
3. Inventario de apps: unificar fuentes (Flatpak, AppImages de Gear Lever en `~/AppImages` y `~/Applications`, apps del sistema), orden, sin juegos de Steam ni Steam. Ya hay deduplicación (dev.101) y se ocultan copias `.OLD`; faltan acciones «abrir / agregar al cajón» para AppImage y mejor agrupación (muchas caen en «Otras»).
4. Tacto de tableta: scroll con inercia, zoom, pulsación larga = clic derecho, doble toque para zoom, gestos de borde, cerrar el teclado al tocar fuera.
5. Depuración: detectar apps colgadas (ping `_NET_WM_PING`), botón/combo «marcar fallo ahora», comparar capturas de la ventana antes/después de un toque.
6. Refactor pendiente de funciones complejas: `_pend_run` (CC 23), `choices` (46), `_apps_install_task` (35), `_desk_tag` (30), `check_manifest` (30), `Watchdog.check`/`scan` (27).

## Cómo se trabaja (resumen del flujo)
- Cambios pequeños, pruebas antes (`tests/py/test_*.py`, `pnpm test`), entrada en `CHANGELOG.md`, `scripts/package.sh --dev N`, instalar con `NO_RESTART=1 scripts/install.sh --dev`, reiniciar con `sudo systemctl restart plugin_loader` (avisando: recarga la interfaz de Steam), probar y reunir con `bash ~/homebrew/plugins/qam-rail-dev/informe.sh`.
- Lo no comprobado en el equipo se escribe como «sin confirmar».

## Herramientas de agentes (25-nov)
- `AGENTS.md` es la memoria común; `CLAUDE.md` y `GEMINI.md` lo importan. Skills en `.claude/skills/`. Decisiones cerradas en `docs/decisiones.md`.
- `scripts/captura.py` (empaquetado desde la próxima versión): PNG de las páginas de la interfaz de Steam por CEF :8080; `--x` intenta la pantalla X. Probado en la Ally (25-nov): la página «Steam Big Picture Mode» captura panel y barra; QuickAccess/MainMenu están ocultas y agotan el tiempo.

## Actualización dev.105-106 (25-nov)
- dev.105: teclado grande con página «123» y LT/RT/L3/LB/RB (códigos 7, 8, 15, 5, 6). Sin confirmar en el equipo que Steam entregue LT/RT/L3. Falta que la ventana de la app se ajuste al abrir el teclado (medir antes; ver tamaños 1676x942 / 1867x1050).
- dev.106: fichas de potencia en una línea con los vatios siempre visibles (confirmado con captura); aire bajo las pestañas. La serifa es del tema Hooandee Luminous Atlas, intencionada.
- Fallos visuales vistos por el revisor y sin tocar: «Aspecto OLED» y «ROG Ally mejorado» en dos líneas (Pantalla), «LetMeReShad…» cortado (Apps), bajo contraste en las opciones de escalado no elegidas (Energía), «estable» huérfano en Más.

- Pendiente: tests/py/test_xerr.py falla con segfault (-11) en la Ally, tambien en 390067a; en mi entorno se omite por falta de Xvfb. Sin diagnosticar.

## Navegación automática con `scripts/bp_nav.py` (25-nov)
- Confirmado en la Ally: `.gpfocus` vive en la página «Steam Big Picture Mode» (no hace falta mirar otras). Las flechas por CDP solo mueven el foco con la variante `keydown+emu` (por defecto); `base`, `keydown`, `js` y `base+emu` no movieron nada. Primera pulsación 979 ms, las siguientes 27-30 ms (sin explicar). Sin confirmar: que `grafo` recorra bien el panel, que `qam abrir` equivalga al botón físico.
- Con el panel cerrado el foco está en el menú de fondo de Steam (ficha de 370×170 sin texto, «tapado»), no en el panel: abre el panel antes de explorar.
- Interruptor de parada `~/.qam-nav-stop` (`parar`/`parada`/`armar`; solo una persona ejecuta `armar`), registro en `~/qam-grafo/ledger/`, `foco` con veredicto de visibilidad (3×3). Ideas tomadas de Decky Plugin Studio (Apache-2.0), con código propio.
- dev.111 (25-nov): fichas del escritorio en una rejilla `flow-children="grid"`; grafo: aristas sin vuelta 9 → 5 (una pasada). Pendiente: las que quedan (tarjetas↔chips, «Tocar un texto», «Escritorio Multimedia» sin salida) y recorrer otras secciones con `--scroll`. Nota: `install.sh` y `systemctl restart` piden `sudo` con terminal; desde la sesión fallan (Carlos los ejecuta). Tras reiniciar, nada tiene el foco: `qam cerrar` + `qam abrir` lo deja en «Firefox"; mira `ultima-version` antes de medir.
- dev.112 (25-nov): controles de valor reenvían Arriba/Abajo al panel (`passVertical`). Recorrido por secciones con `python3 scripts/bp_recorrido.py [seg] [secciones]` (guarda en `~/qam-grafo/recorrido-*/`). Pendiente: los `XSlider` y la barra TDP no se alcanzan con Arriba/Abajo (ver CHANGELOG dev.112); «Conexiones» salió 3/10 en una pasada y 7/9 en otra (el recorrido depende de dónde queda el foco al entrar: no fiable aún); LB/RB/B no se pueden probar con bp_nav; decidir si Izquierda en el borde lleva al riel (hoy solo B).
- 25-nov (conectividad, sin versión nueva): `scripts/bp_recorrido.py` ahora tiene `--desplegar` (abre «Avanzado», «Pruebas y herramientas» y grupos «▸ ver» con click y los vuelve a plegar), `--desde="texto"` (da el foco con focus() del DOM; el nodo TakeFocus de Steam no aparece en las fibras) y `--abajo` (prueba Abajo/lados antes que Arriba). Hallazgo: **Inicio queda partido en dos mitades**: arriba (Firefox … «Escritorio Multimedia») y abajo (perfiles de TDP … apps recientes); «Steam 10» ↑ sube a «Escritorio» pero «Escritorio» ↓ no tiene destino, así que con la cruceta no se llega nunca a la mitad de abajo (32 de 35 controles desde abajo; faltan Brillo y Volumen, deslizadores). La barra de TDP y los deslizadores no se tocan todavía (decisión de Carlos). Plegados: Rendimiento/Avanzado (+6 controles) y Más/Pruebas (+5) se recorren completos; Apps no tenía grupos plegados. «Sin vuelta» en filas de chips es en su mayoría el modelo de filas (recuerda el elemento al volver), no un bloqueo.
- dev.113 (instalada, medida): barras enfocables → Inicio 10→34/35. dev.114 (empaquetada, sin instalar): Brillo y Volumen apilados. Apps tiene 3 pestañas (Apps/Plugins/Steam=inventario de escritorio, 119 apps): `bp_recorrido.py apps --pestana=Plugins` / `--pestana=Steam --desplegar`. Plugins 20/20; Steam sin cortes pero 119 filas sin salto por páginas. No se han analizado las columnas de plugins de terceros (abrirlas = A sobre un icono; Izquierda/Derecha en sus controles podrían cambiar ajustes: si se hace, solo Arriba/Abajo). Siguiente tema acordado: navegador (escenas nuevas de la autoprueba, teclado grande).
- Siguiente: (1) `qam abrir` + `grafo --pasos=80` y revisar nodos sin salida, aristas sin vuelta y lentas; (2) pulsación de adquisición cuando nada tiene el foco y archivo de bloqueo entre agentes; (3) hooks en `.claude/settings.json` que impidan borrar `~/.qam-nav-stop` y proteger `systemctl restart`/`rm -rf`; (4) reglas R1-R3 sobre el código en `navAudit.test.ts`.
- 25-nov (capa X, sin versión nueva): con Firefox al frente `bp_nav qam abrir` fallaba («sin MenuStore») porque `GetFocusedWindowInstance()` es null cuando una app X tiene el foco; el plugin y «Probar transiciones» usan `Navigation.OpenQuickAccessMenu`, y ahora `bp_nav` también (respaldo `DFL.Navigation`). Medido con Firefox delante: 5 vueltas abrir/cerrar bien (abrir → `foco=769 overlay=1`, cerrar → `foco=<Firefox> overlay=0`). Firefox detrás con el QAM abierto es lo diseñado (STEAM_OVERLAY=1). No reproducido: «con Firefox en foco el QAM no aparece» usando el combo físico; si vuelve, mirar la línea `estado` de `timeline.log`. Sin probar: clic con XTest en la página antes de abrir.
- 25-nov (dev.116, confirmado por Carlos: el menú ☰ de Firefox responde): causa = gamescope solo dibuja ventanas con `STEAM_GAME` y los menús override-redirect no lo tenían pasados los ~20 s de `_desk_tag`; ahora `PadRunner._tag_popups` se lo pone. Todo lo aprendido (capturas con `gamescopectl screenshot`, ventanas pintadas vs mostradas, cómo reproducir un toque con `scripts/capax_toque.py`) está al final de `docs/capa-x.md`. Pendiente: diálogos con marco abiertos tarde sin etiquetar; transparencia del menú (tema de Firefox, alfa 90 %); transiciones; táctil/zoom tipo tablet.
- 25-nov (capa X, diseño): `docs/capa-x-arquitectura.md` + piezas puras `py_modules/qam_edge.py` (gestos de borde, tabla de acciones) y `py_modules/qam_appstate.py` (estados, MRU, plan de transición) con `tests/py/test_edge.py`. NO conectadas al plugin. Decisiones de Carlos pendientes: tabla de gestos por borde y política de bordes reservados por app; si el cambio app↔app debe ser `cover` o corte. Ver el documento para el orden de trabajo.
- 25-nov (dev.120): teclado grande rediseñado (modelo puro `src/kbModel.ts`, estilo `src/kbStyle.ts`, rejilla de 40 pistas, 5 filas en las 3 páginas, animación de entrada/salida, 414 pruebas). Para verlo sin instalar: `scripts/kb_maqueta.sh`. En la Ally, tras instalar dev.120: `python3 scripts/bp_teclado.py --captura` (por CDP, modo prueba: no escribe en la app). Pendiente: confirmar aspecto con el tema real, ↑/↓ de la cruceta, acentos al mantener pulsado, sugerencias, medir el cierre (445 ms en dev.86).
- 25-nov (dev.123, sin instalar aún): teclado grande — overlay lo sube la página al estar transparente (antes se subía antes de crear la ruta: «Firefox desaparece»), cierre = overlay abajo y luego atrás, overlay con dueños (panel/teclado) y autorreparación de `teclado_sin_overlay`. `dev.120/121` NO cierran el teclado (setTimeout «Illegal invocation»): instalar dev.122+. Nuevo `scripts/capax.py` (capturas de la capa X: compuesto gamescope + interfaz de Steam). Siguiente acordado con Carlos: ajustes de bordes en el cajón de apps (qué hace cada borde) + conectar `qam_edge.py` al táctil apagado por defecto, con acciones que ya existen (QAM, teclado, volver a Steam, cambiar de app, nada); el panel tipo Android (batería, Wi‑Fi, Bluetooth, brillo, notificaciones) va después. Cuidado con el borde de arriba y la barra de Firefox (franja de ~10 px, gesto solo si el dedo baja).
- 25-nov (dev.125, sin empaquetar ni instalar): gestos de borde conectados al táctil detrás de `edges.on` en `touch-scroll.json` (apagado por defecto), con `tests/py/test_edge_pad.py`. Faltan: interfaz de ajustes de bordes en el cajón de apps (qué hace cada borde, política de bordes reservados, p. ej. barra de Firefox), medir el scroll con el interruptor encendido, y conectar `switcher/back/home/notifications`. Activar para probar: llamar `pad_edges(true)` o poner `{"edges": {"on": true}}` en `~/homebrew/settings/qam-rail-dev/touch-scroll.json`.
- 25-nov (dev.129–131 hechas, instalar con `scripts/install.sh --dev`): gotas de borde completas (129), pruebas de carrera del marcado con Xvfb (130), cambiador visual de apps con el gesto de borde de abajo (131; fondo más opaco después, sin confirmar con captura). **Aparcados por Carlos (retomar cuando él lo pida):** (3) bordes reservados por app (barra de Firefox/Edge arriba, barra de avance de Stremio abajo) y (4) máquina de estados de apps en lugar de `_claims` + detección de apps colgadas. **Ahora:** rediseño visual del QAM (reorganizar secciones, menú de opciones de cada app más moderno con tamaño de ventana, barras/deslizadores y fichas con más acabado).

- 26-nov (dev.138 revisada en la Ally con un juego, capturas `20261126-033221-*`): Inicio muestra primero juego y potencia; Energía, el deslizador primero y «Vatios sugeridos» plegado. Queda: «Panel de Control», «Volume Mixer» y la etiqueta «Plugins para jugar» se parten en 2 líneas (legibles). Sin confirmar: «Abiertas ahora» debajo del juego (no salió en las capturas).
- 26-nov (dev.139 instalada y capturada, `20261126-035220-*`): los 3 textos caben; «Abiertas ahora» sale debajo del juego. «Volver a Steam» usa 2 líneas (aceptado como etiqueta de app). Rediseño del QAM cerrado por ahora. Siguiente: navegador (escena de mando en la autoprueba, luego teclado grande).
- 26-nov (dev.140, sin instalar): paso «mando en el navegador» en la autoprueba (pide pulsar A, 12 s). Tras instalar: Firefox delante → «Probar navegador» → leer `selftest.json`. Ojo: con «Mando como ratón» activo, QAM convierte además A en clic. Después: teclado grande.
- 26-nov 04:09 (dev.140): autoprueba 53/55; fallan el experimento de la lista emergente (ya conocido) y «mando en el navegador», no concluyente (sin pulsaciones registradas en la ventana de 12 s; permisos de event17/20 correctos, Firefox Flatpak con devices=all). Repetir con `scripts/probar_mando.py`. «Desplegable largo» pasó esta vez.
- 26-nov 04:28 (dev.140, confirmado en la Ally): autoprueba 54/55. Firefox **sí ve el mando** en Game Mode («045e-0b00-Microsoft X-Box One Elite 2 pad», mapeo standard, 26 botones, 4 ejes, llegó el botón 0 = A). El fallo anterior fue por no pulsar nada. Sin probar: sticks, gatillos y un juego en la nube real. Solo queda el experimento de la lista emergente. Siguiente: teclado grande.
- 26-nov 04:34 (teclado grande, dev.140 en la Ally): `scripts/bp_teclado.py` 29/29. Confirmado: aparece en ~290 ms, cierra en ~500 ms, 52 % del alto, sin margen inferior, 17 movimientos de cruceta bien, aspecto con el tema real (captura `captura.py --completo`). Las fallas que salían antes eran del medidor (medía a mitad de la animación y contaba el agrandamiento del foco); corregido. `--captura` (gamescopectl) solo muestra la capa de la app, no el teclado. Sin confirmar: escribir con el dedo en una app real. Falta del punto 1: que la ventana de la app se ajuste para que el campo enfocado siga visible.
- 29-nov (dev.141, empaquetada, sin instalar): teclado grande confirmado por Carlos en Firefox, Stremio y Bazaar; en Edge no abría porque su cursor de texto viene en un lienzo cuadrado y `looks_like_ibeam` lo rechazaba (arreglado, sin confirmar en la Ally). Siguiente: instalar, probar Edge y luego ajustar la ventana de la app al abrir el teclado.
- 29-nov (dev.142, empaquetada, sin instalar): Edge abría el teclado pero no escribía: `_front_wid` enfocaba una ventana anotada que no era la visible. Ahora usa `GAMESCOPE_FOCUSED_WINDOW`; `scripts/probar_teclado_app.py` compara variantes. Sin explicar: el intento de las 09:32 (una sola ventana y foco correcto en el registro). Siguiente: instalar y probar Edge; luego ajustar la ventana de la app al abrir el teclado.
- 29-nov (dev.142 instalada, confirmado por Carlos): Edge abre el teclado grande y escribe. Siguiente: que la ventana de la app se ajuste al abrir el teclado para que el campo siga visible (medir antes; ver tamaños 1676x942 / 1867x1050).
- 29-nov (dev.143, empaquetada, sin instalar): scroll fino 1:1 con rueda virtual (uinput) en apps Chromium; medido con `scripts/medir_scroll.py`. Sin confirmar en la Ally. Pendiente: probar sensación, menús/paneles laterales, reajustar inercia, medir Firefox y Stremio; teclado grande que no tape el campo.
- 29-nov (dev.143 instalada): Carlos confirma que el scroll fino se siente bien en Edge, también en otras ventanas. Menús/paneles laterales sin probar. Zoom con dos dedos más suave pero con microcortes: va por escalones (Ctrl+rueda) y `XOut.zoom` en modo «lock» duerme 2×30 ms dentro del bucle táctil. Idea sin probar: toque nativo (STEAM_TOUCH_CLICK_MODE=4, hoy 1) para que Edge haga el pellizco.
- 29-nov (dev.144, empaquetada, sin instalar): «Toque nativo» por navegador Chromium (menú de la app, apagado por defecto); Carlos confirmó en la prueba que scroll y zoom se sienten mucho mejor así. Arreglado que «Pantalla completa» sola no se guardaba. Pendiente: probar como plugin; teclado grande que no tape el campo (encoger la ventana de la app: Carlos lo ve difícil, es factible, medir antes).
- 29-nov (dev.144 instalada, confirmada por Carlos). Retraso al pulsar Intro: QAM envía la tecla en <1 ms (nav-trace 10:21:51-52, seis Intro seguidos); la demora está después (Edge/red o que el teclado tapa el resultado), sin determinar. Opción: cerrar el teclado al pulsar Intro.
- 29-nov (dev.145, empaquetada, sin instalar): Intro cierra el teclado. Ajuste de ventana medido (`scripts/probar_ajuste_ventana.py`): Edge sin pantalla completa acepta 1920x518 (XMoveResizeWindow) y repinta, pero NO lleva solo el campo enfocado a la vista (hay que desplazar). `gamescopectl screenshot` solo captura la ventana: falta saber dónde la coloca en pantalla (preguntado a Carlos). La variante de solo XResizeWindow quedó sin concluir.
- 29-nov (dev.146, empaquetada, sin instalar): teclado arriba/compacto según dónde se toca. Carlos da Edge por completado; siguiente: medir Firefox (`QAM_APP=org.mozilla.firefox` con `medir_scroll.py` y `probar_toque_texto.py`); scroll fino y toque nativo siguen limitados a Chromium.
- 29-nov (dev.146 instalada; dev.147 empaquetada): Firefox medido: scroll fino aplicado (120 u = 73,8 px a escala 2); toque nativo descartado por detección de campos 21/42 (cursor «qam-text» que no se actualiza). Falta confirmar en la mano y subir commits cuando Carlos confirme.
- 29-nov (dev.148, empaquetada, sin instalar): arreglado Zoom +/− (Ctrl con signos) y botón Subir/Bajar. Carlos confirma la posición automática. Inicio/Fin/Re Pág/Av Pág/F11 se envían (ok en desktop-tag); falta confirmar su efecto.
- 29-nov: `scripts/probar_teclado_todo.py` (punta a punta, 53 comprobaciones): Edge 52/53 (Ctrl+L sin concluir).
- 29-nov (dev.149 empaquetada): teclado Firefox 50/53 (F11 arreglado en 149; «Pestaña +» sin concluir). Tiempos medidos (`scripts/medir_teclado_tiempos.py`, 5 vueltas): abrir DOM 120 → fundido de Steam 831 → overlay 971 → visible 1184 ms; cerrar: app visible 198, ruta fuera 619 ms. Propuesta pendiente de OK: saltarse el fundido de la ruta (riesgo: asomo de la pantalla de Steam).
- 29-nov (dev.150, empaquetada, sin instalar): entrada rápida del teclado (sin fundido). Tras instalar: `python3 scripts/medir_teclado_tiempos.py` compara antes/después; Carlos debe vigilar que no asome la pantalla de Steam. Subido a GitHub hasta fef04b0.
- 29-nov (dev.151): fuga del overlay al abrir QAM con el teclado abierto arreglada; entrada rápida apagada por defecto. Sin explicar la pantalla negra. STEAM_TOUCH_CLICK_MODE=4 visto con Steam delante sin que QAM lo pusiera: parece ser el modo propio de la interfaz de Steam; revisar que `restore_touch_mode` no lo pise.
- 29-nov (dev.152, empaquetada, sin instalar): QAM con teclado abierto → se cierra el teclado y se reabre el panel (`yieldToPanel`). Sin confirmar en la Ally. Entrada rápida sigue apagada.
- 29-nov (dev.152 instalada): Carlos confirma que QAM con teclado abierto cambia al panel; pasa un instante por pantalla negra (aceptado; pulir). Siguiente: medir entrada rápida.
- 29-nov (dev.153, empaquetada, sin instalar): salida de emergencia del teclado pegado. Medición «antes»: DOM 117, fundido 837, overlay 977, visible 1146, cerrar 198/640 ms; la pasada rápida no llegó a completarse (el teclado se pegó en la 2.ª vuelta: no descartado que influya el modo rápido, sigue apagado).
- 29-nov (dev.154, empaquetada, sin instalar): entrada rápida retirada (pegaba el teclado, 2/2). Velocidad de apertura queda como estaba. La salida de emergencia de dev.153 no se vio actuar a tiempo en la 2.ª medición (sin confirmar). Siguiente acordado con Carlos: secciones sociales del QAM (amigos, chat, notificaciones, juego con amigos), diseñar antes de programar.
- 29-nov: inventario y propuesta de la sección Social en `docs/social-propuesta.md` (sin decidir).
- 29-nov (dev.155, empaquetada, sin instalar): chat con botones estilo Steam. Siguiente: selector de stickers y emoticonos (envío ya comprobado).
- 29-nov (dev.156, empaquetada, sin instalar): chat con cabecera nueva, sin respuestas rápidas, historial que se vuelve a pedir y stickers desde el CDN directo. Carlos dice que los stickers no se renderizan: comprobar en el DOM con el chat abierto tras instalar.
- 29-nov (dev.156 instalada): Carlos confirma historial y stickers renderizados («unos»: preguntado si falta alguno). Subido a GitHub.
- 29-nov (dev.157, empaquetada, sin instalar): efectos del chat con el dibujo de Steam. Siguiente: selector de stickers, emoticonos y efectos.
- 29-nov (dev.158, empaquetada): eco de /sticker y /roomeffect mostrado como quedará. Solo la cuenta que compró puede enviar; la de prueba solo ve.
- 29-nov (dev.158 instalada): Carlos confirma que stickers y efectos funcionan. Llamadas pendientes hasta que su otro PC las haga.

## Pendientes acordados con Carlos (29-nov, tarde)
1. Chat: mensajes agrupados / separador por día; reordenar Social. (El selector de stickers NO se hace: ya lo trae el teclado de Steam — Carlos.)
2. **Revisar la sección de temas y personalización**: ver qué agregar, mejorar o modificar (inventario primero, sin cambiar nada).
3. VPN: voz y partidas directas, y no cortar conexiones durante una llamada (`~/.local/bin/vpn`, fuera del repo).
4. Publicar la estable 0.54 cuando la dev lleve unos días en uso.
- **Aplazado:** «jugar juntos» (invitar / unirse) y llamadas, hasta que el otro PC de Carlos haga llamadas.
- 29-nov, revisión de Apariencia (capturas en la Ally): el ajuste «Esquinas» no cambia fichas ni botones (siguen en 20/14 px con «rectas»; solo cambia las tarjetas); descripciones de OLED y Cristal cortadas; «Modo eficiencia del tema» se muestra aunque ningún tema lo traiga; Papel (claro) se ve bien en Inicio, Energía y Pantalla (Social y chat sin revisar). Propuestas a la espera de Carlos.
