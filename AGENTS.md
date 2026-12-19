# QAM Rail — guía para agentes (Claude, Gemini, Codex)

Plugin de Decky (GPL-3.0) que convierte el QAM de Steam en una barra lateral de iconos con lanzador de apps, panel de teclado/táctil y herramientas para apps de escritorio. Se desarrolla en una ROG Ally con Bazzite (Game Mode, gamescope). Repo: `pascaltll/qam-rail`, rama de trabajo **`dev`**. El usuario (Carlos) habla español: responde en español.

Para retomar: `docs/retomar.md`. Antes de tocar interfaz o temas: `docs/estilo-libreta.md` (estética aprobada; no desviarse sin hablarlo). Estado actual y pendientes: lee también `HANDOFF.md`. Lo ya decidido y que no se reabre: `docs/decisiones.md`.

## Estructura
- `src/` interfaz (TypeScript/React para Decky). `main.py` backend del plugin. `py_modules/` módulos Python (`qam_pad` mando/táctil, `qam_desktop` inventario de apps, `qam_trace` grabadora, `qam_selftest*` autoprueba del navegador, `qam_fswatch`, `qam_forensics`, `qam_blackbox`).
- `service/` servicio de potencia que corre como root (ver `docs/servicio-tdp.md`).
- `tests/*.test.ts` (vitest) y `tests/py/test_*.py` (se ejecutan como scripts, cada uno por separado).
- `CHANGELOG.md` una entrada por versión `dev.N`; `AUTOPRUEBA-NAVEGADOR.md`, `QAM-RAIL-ARQUITECTURA.md` explican el diseño.

## Comandos
- Pruebas Python: `for t in tests/py/test_*.py; do python3 $t >/dev/null 2>&1 || echo FAIL $t; done`
- Tipos y pruebas TS: `pnpm typecheck` · `pnpm test` · compilar: `pnpm build`
- Zip de desarrollo: `scripts/package.sh --dev N` → `qam-rail-dev-<versión>-dev.N.zip` (otra carpeta y otro nombre que la estable).

## En el equipo (Ally)
- Plugin instalado: `~/homebrew/plugins/qam-rail-dev/`. Ajustes y registros: `~/homebrew/settings/qam-rail-dev/`.
- Reiniciar el cargador de plugins: `./scripts/canal.sh dev` (o `estable`). No uses `systemctl restart plugin_loader`: puede dejar duplicados todos los plugins y llenar la memoria (la versión instalada está en `ultima-version`).
- Registros: `pad.log` (mando/táctil/pantalla completa), `timeline.log` (JSON: apertura de apps `app.ventana`/`app.sin_ventana`, panel, errores `ui.js.*`), `desktop-tag.log`, `desktop-run.log`, `keyboard.log`, `nav-trace.log` y `trazas/` (una grabación por app abierta, 15 min cada una; se desactiva creando `vigilante-off`), `selftest.json`.
- Capturas de la interfaz (para ver el diseño de verdad): `python3 ~/homebrew/plugins/qam-rail-dev/captura.py` → PNG de «Steam Big Picture Mode» (incluye panel y barra) en `~/qam-capturas/`; funciona en la Ally. Con `--recorrido [--scroll]` recorre todas las secciones del panel (usa `window.__qamRailUI`; sin confirmar en la Ally). Léelo con Read. Para varias imágenes usa el subagente `revisor-visual` (Haiku, devuelve solo texto) y capturas (por defecto ya son compactas; `--completo` para pantalla entera) y `--secciones=a,b` para gastar menos tokens.
- **Capa X (apps de escritorio, menús, teclado grande sobre la app): `python3 scripts/capax.py`** (compuesto: gamescope + interfaz de Steam; `--lista`, `--ventana`, `--steam`, `--gamescope`; ver `docs/capa-x.md`). `captura.py` solo ve la capa CEF.
- Un solo comando para reunir todo: `bash ~/homebrew/plugins/qam-rail-dev/informe.sh` → `~/qam-informe.txt`.
- **Tirones de la interfaz:** `python3 scripts/tirones.py comparar` (abre menús solo) o `vigilar --minutos 30` (solo lee). Cruza cada parón con script, maquetado, gráfica, memoria y CPU; registros en `~/qam-tirones/`.
- **Benchmark propio:** `python3 scripts/carga.py rampa` (satura gráfica, memoria y CPU por escalones; `fija --nivel N` para medir menús encima; `--prueba` sin pantalla). Se para a 95 °C.
- **Prueba de resistencia:** `python3 scripts/resistencia.py --minutos 30 [--vatios 10,15,25]` (benchmark que imita juegos + menús solos; informe en `~/qam-tirones/resistencia-*/informe.md`). No tocar la consola.
- **Situaciones difíciles:** `python3 scripts/condiciones.py [--vatios 10] [--temas libreta,clasico --solo juego]` (CPU, memoria llena, calor…; mide los menús y la consola; datos en `~/qam-tirones/condiciones-*/`). No tocar la consola.
- **Cuaderno de pruebas (web local):** `python3 scripts/panel.py` → http://127.0.0.1:8765 (pasadas, versiones, qué mejora y qué empeora). Se compara cada pasada con la anterior de iguales condiciones.
- **Test completo:** `python3 scripts/matriz.py --vatios 10,15,25 --limites 60,40,30` (cambia la potencia con Panel de Control, rampa y menús; datos en `~/qam-tirones/matriz-*/`). No tocar la consola mientras corre.
- CPU por página de la interfaz de Steam (CEF, puerto 8080): `python3 ~/homebrew/plugins/qam-rail-dev/steam-cpu.py 10`.
- X: pantalla `:0` (XWayland de gamescope). Steam depura por CEF en `127.0.0.1:8080`. **Las apps de escritorio (navegadores) viven en la capa X, no en CEF: `bp_nav.py` y `captura.py` no las ven. Antes de probar un navegador lee `docs/capa-x.md`.**

## Reglas acordadas
- Antes de refactorizar código de riesgo, escribe pruebas de caracterización. No cambies comportamiento medido sin medir antes y después.
- Cada versión nueva: entrada en `CHANGELOG.md`, pruebas pasando, commit pequeño en `dev`. Las entradas explican causa y efecto; lo no comprobado en el equipo se dice como «sin confirmar».
- La grabadora y los registros NUNCA guardan lo que el usuario escribe (solo cuántas teclas y cuánto tardó).
- No reinicies Steam, gamescope ni el equipo, ni toques `/usr`, `/etc` o ajustes del sistema, sin preguntar. No borres nada fuera del repo.
- `ub-mode` (unclebob) se adoptó solo como principios de calidad, sin copiar su código (licencia desconocida; el proyecto es GPL-3.0).
- No subas zips ni `node_modules` al repo.
- Nada de `git add -A` ni `git commit -a`: añade solo los archivos que cambiaste. `scripts/backups/` (copias que genera la instalación) está en `.gitignore` y no se versiona. Antes de un `pull --rebase`, `git status -s` limpio; si hay cambios, commit o `git stash`, nunca `reset --hard`.
- Automatizar la interfaz (`bp_nav.py`): si dice PARADO (existe `~/.qam-nav-stop`), informa y detente; solo una persona ejecuta `armar`.

## Cosas conocidas (sin resolver)
- Steam gasta ~45 % de CPU en reposo con los temas de Hooandee; abrir el panel añade un pico. Falta medir con `steam-cpu.py` con/sin temas.
- Posible bloqueo: pulsar Steam (menú izquierdo) y luego Steam+A con una app abierta dejó un «panel fantasma»; dev.99 añadió un vigilante que cierra el panel si no se ve.
- Pendiente: suavidad del scroll con el dedo (paso `suavidad` de la autoprueba como línea base), escenas de autoprueba para captchas/chat/mando en el navegador, teclado grande más robusto (acoplado abajo con hueco para los avisos de Steam), detección de apps colgadas.

## Varios agentes: quién hace qué
- **Claude Code** coordina: decide, edita, prueba, versiona e instala. Es el único que escribe en el repo y en el equipo.
- **Gemini CLI y Codex** (si se usan) son ayudantes de solo lectura: resumen informes largos, buscan en el código, dan una segunda opinión. Se llaman desde Claude con una sola orden no interactiva (p. ej. `gemini -p "..."`). Sin confirmar en este equipo: comprobar flags al instalarlos.
- Un agente externo NUNCA edita archivos, hace commit/push, instala ni reinicia nada, ni toca `~/homebrew`. Si propone un cambio, Claude lo revisa y lo aplica.
- Lo que devuelve un agente externo es una pista, no un hecho: Claude lo comprueba (leer el código, ejecutar la prueba) antes de actuar.
- Privacidad: a un servicio externo solo se envían trozos de informe que Carlos haya aprobado; nunca claves, tokens ni nada que parezca texto escrito por el usuario.
- La memoria compartida es el repo: este archivo, `HANDOFF.md` (estado vivo), `docs/decisiones.md` (decisiones cerradas) y `CHANGELOG.md`. Al terminar una tarea, actualiza `HANDOFF.md`.

## Skills del proyecto
Viven en `.claude/skills/<nombre>/SKILL.md` (diseno, navegacion, programacion, codigo-limpio). Skills de terceros: solo dentro del proyecto, leyendo antes su `SKILL.md` y sus scripts, y fijando el commit del que vienen.
