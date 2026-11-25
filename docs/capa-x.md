# La capa X: qué es y cómo se prueba el navegador

Para quien trabaja en la terminal de la Ally. Resume lo que ya está en `AUTOPRUEBA-NAVEGADOR.md` y en el código (`py_modules/qam_pad.py`, `main.py`); lo que no está comprobado se dice como «sin confirmar».

## Las tres capas del Game Mode

1. **gamescope**: el compositor del Game Mode. Dibuja todo lo que se ve. No es una ventana ni una página: no se «lee», solo se le manda entrada y se le pregunta por sus propiedades.
2. **Capa CEF (la interfaz de Steam)**: Big Picture, el QAM y nuestro panel son páginas web dentro del Chromium de Steam. Se leen y se manejan por **CDP** en `127.0.0.1:8080`. Es lo que usan `captura.py` y `bp_nav.py`.
3. **Capa X (XWayland de gamescope, pantalla `:0`)**: aquí viven las **apps de escritorio** que abre el plugin (Firefox, Edge, VacuumTube, Stremio…). Cada app es una ventana de X. **No hay CEF ni CDP aquí**: un navegador es otro programa y el depurador de Steam no ve sus páginas.

Consecuencia: `bp_nav.py` y `captura.py` (sin `--x`) **no sirven** para probar el navegador. No hay `.gpfocus` ni foco del mando en la capa X.

## Cómo se prueba la capa X

- **Entrada**: ratón y teclado falsos con XTest (`qam_pad.XOut`, usa libX11 y libXtst por `ctypes` sobre `:0`). El táctil se imita con eventos evdev sintéticos (`Finger`, `Hands` para dos dedos) y pasa por el mismo camino que el dedo real (`TouchScroll` → `PadRunner` → XTest).
- **Observación**: propiedades de la ventana raíz (p. ej. `GAMESCOPE_FOCUSED_APP`, `_NET_WM_STATE`), lista de ventanas (`XQueryTree`), y si una ventana está realmente pintada (`ventana.contenido`: ≈6 colores = pintada, 1 = vacía). La grabadora escribe `nav-trace.log`.
- **La prueba**: botón «Probar navegador» (≈3 min, `qam_selftest*.py`, resultado en `~/homebrew/settings/qam-rail-dev/selftest.json`). Una página local en `127.0.0.1` avisa de cada evento y el programa cambia de escena. **El usuario no debe tocar la pantalla mientras corre.**
- **Captura**: `python3 scripts/captura.py --x` usa `import -window root` de ImageMagick (o `xwd` + `convert`). Sin confirmar que salga una imagen útil con gamescope.

## Llegar a la X desde la terminal (sin confirmar)

El plugin toma `DISPLAY` y `XAUTHORITY` del entorno de la sesión de usuario (`main.py`, `_pad_env`), no de su propio proceso. Desde una terminal, `DISPLAY=:0` suele bastar; si dice «cannot open display» o «Authorization required», mira el entorno de Steam (solo lectura):

```
tr '\0' '\n' < /proc/$(pgrep -n steam)/environ | grep -E '^(DISPLAY|XAUTHORITY|WAYLAND_DISPLAY)='
```

Exporta lo que salga y repite.

## Qué usar según lo que pruebas

| Quiero probar | Capa | Herramienta |
|---|---|---|
| El panel de QAM Rail, foco del mando, diseño | CEF | `captura.py`, `bp_nav.py`, `navtest.py` |
| Toque, scroll, teclado, menús, F11, pestañas en el navegador | X | «Probar navegador», `nav-trace.log` |
| Abrir/cerrar QAM o teclado con el navegador delante | las dos | «Probar transiciones» (`transtest.json`) |

## Cuidados

- XTest y el táctil sintético son **entrada real para el sistema**: van a lo que esté delante. Pregunta antes de ejecutar nada que mueva el ratón o escriba en X, y no lo hagas mientras Carlos usa el equipo.
- El interruptor `~/.qam-nav-stop` de `bp_nav.py` **todavía no cubre** la capa X; está en la lista de pendientes.
- No escribas ni registres nunca lo que el usuario teclea (regla del proyecto).
- `tests/py/test_xerr.py` falla con segfault en la Ally desde antes de `dev.105` (levanta su propio Xvfb `:78`); no indica que la X real esté rota. Sin diagnosticar.
- Hallazgos ya conocidos del navegador (Ctrl falso ignorado, menús como ventanas aparte, `<select>`, pantalla completa por `_NET_WM_STATE`…): `AUTOPRUEBA-NAVEGADOR.md`. No los redescubras.

## Lo aprendido el 25-nov (dev.116): cómo ver y arreglar lo que gamescope no muestra

**Regla de oro:** gamescope solo dibuja ventanas de X con la propiedad `STEAM_GAME` (número de app). Una ventana sin ella puede estar creada, mapeada y perfectamente pintada y no verse. Síntoma típico: el botón que abre el menú sale pulsado y no hay menú.

**Dos ventanas distintas en la capa X** (no las confundas):
- Ventanas de la app (`Navigator`/`firefox`, 1920×1080): las etiqueta `_desk_tag` con `STEAM_GAME` durante ~20 s tras abrir la app y las pone en `GAMESCOPECTRL_BASELAYER_APPID`.
- Menús, listas y tooltips: ventanas **override-redirect** aparte (el ☰ de Firefox: 754×1018 en 930,70). Salen mucho después de esos 20 s. Desde dev.116 `PadRunner._tag_popups` les copia el `STEAM_GAME` de la app que gamescope muestra (`GAMESCOPE_FOCUSED_APP`). Los diálogos con marco abiertos tarde siguen sin etiquetar.

**Cómo ver la verdad (sin tocar la pantalla, solo lectura):**
- `DISPLAY=:0 gamescopectl screenshot /ruta/x.png` → lo que gamescope **compone de verdad** (incluye overlay y menús). Es la única captura que dice qué ve el usuario. Funciona.
- `DISPLAY=:0 import -window 0x<id> png:/ruta/x.png` (hay que dar el id de ventana y el prefijo `png:`) → lo que una ventana **tiene pintado**, aunque gamescope no la enseñe. **No incluye los menús** (son ventanas aparte). `import -window root` no sirvió.
- Comparar las dos capturas separa «Firefox no lo pintó» de «gamescope no lo muestra».
- `XOut.windows()` lista ventanas hijas de la raíz con su flag override-redirect; `XOut.window_probe(wid, w, h)` dice si una ventana está pintada (≈16 colores = pintada, 1 = vacía; el menú de Firefox sale vacío a los 0,1 s y pintado a los 0,3 s).
- `xprop -root GAMESCOPE_FOCUSED_APP GAMESCOPECTRL_BASELAYER_APPID` y `xprop -id <ventana de Steam> STEAM_OVERLAY`. Con el QAM abierto: `FOCUSED_APP=769`, `STEAM_OVERLAY=1`; cerrado: el número de la app y `0`.

**Cómo reproducir un toque en la capa X desde un script** (el camino real del táctil, sin el dedo): un `PadRunner` con `_x = XOut(":0", None)`, un `TouchScroll((0,W),(0,H),(W,H))` con `full = force_full = True` registrado en `r._ts`, y `r._touch_feed(ts, Finger().down(x,y), t)` / `.up()`; un bucle a 60 Hz que llame a `r._pend_run(now)`, `ts.tick` y `ts.poll`. Las coordenadas del táctil de la Ally coinciden con las de pantalla (1920×1080). El botón ☰ de Firefox está en (1640, 44). Plantilla: `scripts/capax_toque.py`.

**Abrir el QAM por CDP con una app X delante:** `SteamUIStore.GetFocusedWindowInstance()` es `null` (Steam no tiene ventana enfocada). Usar `DFL.Navigation.OpenQuickAccessMenu()`, como el plugin y «Probar transiciones» (arreglado en `bp_nav.py qam abrir`, 25-nov).

**Transparencia de los menús de Firefox:** el fondo del menú tiene alfa ≈90 % (`0xe6…`, tema de Firefox); con gamescope se ve el texto de la página a través. No es del plugin.

## Capturas de la capa X: `scripts/capax.py` (dev.123)

Una sola herramienta para ver lo que ve el usuario y cada capa por separado, sin mover el ratón ni tocar la pantalla (solo lectura):

| Orden | Qué da |
|---|---|
| `python3 scripts/capax.py` | **Compuesto**: lo que gamescope compone (app + menús emergentes) más la interfaz de Steam encima si el overlay está arriba (teclado, panel). Es lo más cercano a lo que se ve. |
| `--gamescope` | Solo lo que compone gamescope. **No incluye la interfaz de Steam** (comprobado con el teclado abierto): por eso el compuesto la pide aparte. |
| `--steam` | Solo la interfaz de Steam por CDP, con fondo transparente (PNG con alfa). |
| `--ventana ID\|texto` | Una ventana de X (`import -window`): lo que la app **tiene pintado** aunque gamescope no lo muestre. |
| `--lista` | Ventanas de X con tamaño, clase y `STEAM_GAME`, y si el overlay está arriba. |

Opciones: `--escala 0.6` (por defecto; menos tokens al leerla; `--completo` = tamaño real), `--recorte x,y,w,h`, `--nombre etiqueta`. Salida en `~/qam-capturas/capax-HHMMSS-<modo>.png`.

Detalles aprendidos: `gamescopectl` necesita `XDG_RUNTIME_DIR` (con un entorno reducido falla en silencio); solo atiende una petición a la vez (varias seguidas dejan solo la primera), así que se espera a que aparezca el archivo. **Privacidad:** la pantalla puede mostrar conversaciones o datos de la app de delante (se vio Discord con mensajes); las capturas se quedan en el equipo, se borran si salen datos personales y no se envían fuera sin mirarlas. Para varias imágenes usa el subagente `revisor-visual` o `--escala` bajo.

## ⚠ No grabar la salida de gamescope por PipeWire (25-nov)

Grabar el nodo PipeWire «gamescope» (`gst-launch-1.0 pipewiresrc path=<id> …`, también con `pw-dump` para hallar el id) **tumbó gamescope**: `coredumpctl` dio SIGSEGV en `radv_handle_image_transition` (libvulkan_radeon) a las 13:30:12, y 7 s antes `gamescope-session-plus` registró `pipewire: warning: out of buffers`. La sesión de Game Mode se reinició (gamescope-session-plus arrancó a las 13:30:13), se cerró la app de delante y el frontend de Decky no se volvió a inyectar en el `SharedJSContext` nuevo (hizo falta reiniciar `plugin_loader`). Hasta entonces habían funcionado dos grabaciones seguidas, así que no es determinista.

**Regla:** no usar PipeWire para capturar gamescope sin permiso expreso de Carlos. Para ver el resultado: `scripts/capax.py` (captura única, sin PipeWire), `gamescopectl screenshot` o, para fotogramas, preguntar antes. Lo que se midió con las grabaciones (antes de la caída) sigue valiendo: con la pantalla de inicio de Steam encima, la zona de la app (40 % de arriba) difiere de la de antes de abrir de 0,004 a **0,067** (RMSE normalizado) durante ~1,5 s; con todo bien queda en ~0,00x. `scripts/bp_teclado.py --transicion` automatiza esa comparación pero queda **bloqueado** salvo `QAM_PERMITIR_GRABAR_GAMESCOPE=1`.

