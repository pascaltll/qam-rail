# QAM Rail: redundancias, AppImages, táctil y modo tableta (23-12-2026)

Rama `agente/tactil-tablet`, desde dev.261, sin subir. Las dev.262 y dev.263 ya están instaladas. La **dev.264** (tercera tanda, justo debajo) no: **nada de ella se ha probado en la Ally**.

# Tercera tanda: dev.264

## 1. La cruceta del mando en Hydra
**Causa.** El mando sí llegaba: en los registros de las 12:25 la cruceta emite por el mando virtual de Steam, y Hydra lo tenía abierto. Pero Hydra 4.4.3 trata cualquier mando «X-Box» en Linux como si viniera sin ordenar, y busca la cruceta en los ejes 6 y 7. Chromium 146 lo entrega ya ordenado, con la cruceta en los botones 12 a 15, así que Hydra no ve nada.

Con el código de Hydra y un mando simulado:

| Control | Lo que entiende Hydra |
|---|---|
| Palanca izquierda, A, B | Lo correcto |
| Cruceta | **Nada** |
| Start / Select | Pulsar la palanca / botón de inicio |
| Gatillo izquierdo / derecho | Select / Start |

La dev.263 lo empeoró: antes mandábamos flechas con la cruceta y las callé al ceder el mando a Hydra.

**Arreglo.** La cruceta vuelve a mandarse como flechas, que Hydra admite. Lo demás lo lee ella.

- Probado: la Hydra real, aislada en otro gamescope, abre Big Picture y la flecha derecha mueve el foco al buscador. También descarté el foco de la ventana, con una página de prueba.
- Sin confirmar: el mando físico en la Ally. La palanca debería funcionar ya; si tampoco va, hay otra causa.
- Límites: con el cursor en un campo de texto Hydra ignora las flechas (usa la palanca). Start y Select siguen cambiados dentro de Hydra. Si Hydra lo corrige, la cruceta avanzará de dos en dos y habrá que quitar esto.

## 2. Cerrar apps
- En la mesa: la **✕** de la tarjeta, tirar hacia arriba, o X con el mando. Dentro de una app: **Select + B**, que pregunta antes.
- Primero se le pide a la app, como su propia ✕. Cuando ya no tiene ventanas, se termina lo que quede en segundo plano.
- Si abre un diálogo o no se cierra en 3,5 s, no se la mata: **Ver**, **Forzar cierre** o **Dejarla abierta**.
- Probado con ventanas de prueba reales en seis casos. Sin confirmar con apps de verdad. Una pregunta dibujada dentro de la propia ventana no se distingue de «no se cierra»: sale el mismo aviso.

## 3. Qué apps salen
De las 120 que se detectan, quedan **86** en la mesa. Fuera, por motivo:

| Motivo | Apps |
|---|---|
| Del escritorio (19) | Kate, Ark, Dolphin, Konsole, Spectacle, System Settings, System Monitor… |
| Del sistema (11) | Bazzite Portal y Updater, Disks, Firewall, Btrfs Assistant, ROG Control Center… |
| Piezas de Android (3) | Gboard, microG, reinicio de Waydroid |
| Con su propio escritorio (1) | OpenGamepadUI |

- Criterio: solo se quita lo que viene con el sistema. Las apps de KDE que instalaste tú (Haruna, Okular, Gwenview, KCalc) se quedan, y KDE Connect y las favoritas también.
- Para cambiarlo: **Elegir apps**, la última pestaña o el botón al final de la lista.
- «Quitar la lista de aplicaciones del mismo escritorio» se podía leer de dos formas y cubrí las dos: fuera las apps de KDE, y con el modo tableta encendido el panel solo muestra las abiertas.

## 4. Apps que no están pensadas para esta capa
- **Avisan la primera vez:** juegos, emuladores, Android (Waydroid) y las que solo admiten Wayland.
- **Se abren tal cual**, sin zoom, oscuro ni cambio de tamaño: juegos, emuladores, Android y las apps de QAM como MiniTube.
- Se cambia por app con X o manteniéndola pulsada: «Abrirla tal cual» o «Adaptarla a la pantalla».
- No detecto por adelantado las que no soportan un tamaño pequeño: para esas está «Abrirla tal cual».

## 5. Animaciones
- La mesa entra y sale con un movimiento corto (170 ms), también al volver a Steam o al panel desde ella.
- Interpreté «Firefox, pero no abriéndolo en el modo tableta» como que la animación también debe salir al abrir la app desde el panel. Así está: se cierra el panel, sube la hoja con el icono y se quita cuando la app tiene ventana. Las ya abiertas salen al momento, sin hoja.
- Pasar de una app al panel con el gesto o Steam+A sigue usando la animación del panel.

## 6. Fluidez
- El parón que quedaba era montar todas las apps de golpe unos 0,7 s después de abrir la mesa (80-105 ms). Ahora se montan de ocho en ocho.
- Peor fotograma al entrar, mediana, con la CPU a un cuarto: 67 ms frente a 83 en una medida y 50 frente a 50 en otra. **Es una mejora pequeña y con ruido**, porque el equipo estaba en uso. En la Ally, sin confirmar.

## 7. El zoom del 150 %
Salió de este mensaje que me llegó durante la segunda tanda: «cero que debemos poer un 150 % de szoon pode defeto apra probar». Sigue siendo una opción, de 100 a 200 %, y solo actúa en modo tableta.

## 8. Qué probar al instalar
1. Cerrar Hydra del todo, abrirla, entrar en Big Picture y moverse con la cruceta. Después, con la palanca.
2. Select + B dentro de Firefox. Luego la ✕ de una app con algo sin guardar.
3. Abrir Firefox desde el panel con el modo tableta apagado.
4. Mesa: Elegir apps, y mantener pulsada una app.

# Segunda tanda: dev.263

Los registros de la dev.262 en uso (12:00 a 12:03) dieron la causa de dos fallos.

## A. Hydra en Big Picture
- Es el modo de pantalla grande de Hydra 4.4.3. Lo abre en **otra ventana** y esconde la normal. El plugin solo marcaba ventanas durante los primeros 20 s, así que gamescope enseñó Bazaar, que estaba detrás.
- Ahora se marca al aparecer: 22 ms en la prueba. La misma prueba falla con la dev.262.
- Ocupa toda la pantalla y el mando lo lleva Hydra. Steam+A, Steam+Y, el táctil y los gestos siguen.
- Al 150 % le quedan 1280×720, parecido a una consola portátil.
- Sin confirmar: que Hydra reciba el mando en Modo Juego.

## B. KDE Connect
- Su servicio se cerraba con error cada 1-2 s (`could not connect to display`), porque en Modo Juego se activa sin pantalla. La app se abría, pero sin dispositivos.
- Ahora el plugin lo arranca bien antes de abrir la app, y sigue en marcha al cerrarla para que el celular siga conectado.
- Sus ventanas de aviso o permiso se asignan a la app que se ve.
- El ratón y el teclado del celular llegan por la misma vía que el teclado grande. Por el código no chocan con los gestos, que leen la pantalla táctil directamente.
- Sin confirmar: emparejar, notificaciones y entrada remota con un celular de verdad.

## C. Apps en oscuro
Cuando el panel está oscuro (Pizarra u otro tema oscuro), las apps se abren oscuras. **Tu panel está ahora en claro**, así que no verás el cambio hasta pasarlo a oscuro. No se toca la configuración del escritorio: solo la orden con la que se abre cada app.

| Tipo de app | Resultado |
|---|---|
| libadwaita, GTK 3 y 4, Dolphin, KWrite, KDE Connect | Oscuras, vistas en una pantalla virtual |
| Chromium, Edge, Hydra y otras Electron | Llevan la opción de forzar oscuro; Chromium ya salía oscuro sin ella, así que no se vio la diferencia |
| Firefox y Flatpaks que no son de GNOME | Sin confirmar |
| Flatpaks de KDE, GTK 3 de GNOME, AppImages que no son Electron | Pueden quedarse claros |

Las apps ya abiertas no cambian hasta volver a abrirlas.

## D. Zoom del 150 %
- Lo pequeño eran las **apps**: corren al 100 % en 1920×1080. En modo tableta se abren al 150 %, y se puede elegir de 100 a 200 % en Apps.
- Chromium, Qt y KDE quedan exactos. Las apps GTK 4 (Gear Lever, Bazaar) solo saben ampliar al doble, así que salen al 200 %. LocalSend y otras hechas con Flutter: sin confirmar.
- **Edge (125 %) y Firefox (200 %) conservan el zoom que ya tenías puesto.**
- La mesa no necesitaba zoom: Steam ya la amplía 2,13 veces. Necesitaba ocupar menos, y ahora caben dos filas más de apps.

## E. Animaciones y fluidez
- **Abrir** (200 ms): una hoja crece desde el icono y tapa la pantalla hasta que la app tiene ventana. Antes se veía mientras la app de detrás; con Hydra fueron 9 s.
- **Minimizar** (190 ms): al deslizar desde abajo, la hoja encoge hasta la tarjeta de la app.
- Si tarda más de 4 s lo dice, y tocando se vuelve a la mesa.

Simulado con la pantalla real (902×508), la CPU a 1/4 y un fundido de Steam de 0,5 s:

| | dev.262 | dev.263 |
|---|---|---|
| Del gesto a ver la mesa | 660-760 ms | 175-210 ms |
| Peor fotograma al entrar (página ya cargada) | 50-67 ms | 50-67 ms |
| Peor fotograma al entrar (primera vez) | 200 ms | 83 ms |
| Desplazar la cuadrícula, fotogramas de más de 25 ms | 0-1 de unos 240 | 2-4 de unos 480 |
| Marcar una ventana nueva | hasta 700 ms | 28 ms |

En la Ally, la dev.262 tardó 890-1160 ms del gesto a la mesa. Lo que tarde la dev.263 allí está sin confirmar.

**Hallazgo aparte:** con un juego delante, Hydra gastaba un 55 % de un núcleo y LocalSend un 16 %, aunque no se vieran. Congelarlas al minimizar lo evitaría, pero pararía también las descargas de Hydra. No lo he hecho.

## F. Pruebas
653 de interfaz (1 omitida) y 73 archivos de Python, todas bien. Con la máquina cargada, `navPanel` agota sus 5 s y pasa al darle más margen.

## G. Instalar la dev.263
Reinicia Decky y pide la contraseña:

    cd ~/Games/QAM/qam-rail-agente
    bash scripts/install.sh qam-rail-dev-0.56.0-dev.263.zip

Después hay que **cerrar y volver a abrir** cada app para que coja el zoom y el oscuro.

## H. Qué probar
1. Hydra: abrir, entrar en Big Picture, moverse con el mando y salir.
2. KDE Connect: que aparezca el celular; emparejar y usarlo como ratón.
3. Abrir una app desde la mesa y volver deslizando desde abajo.
4. Pasar el panel a Pizarra y abrir Dolphin, Gear Lever y Hydra.
5. Teclado grande y cambiador con el modo tableta apagado.

## I. Decisiones
1. ¿El 150 % vale para todo, o se bajan Gear Lever y Bazaar, que salen al 200 %?
2. ¿Edge y Firefox pasan también al 150 %?
3. ¿Se congelan las apps minimizadas, con una lista de excepciones como Hydra?

# Primera tanda: dev.262

«Sección X» se ha entendido como la **capa X**: la capa donde se ven las apps de escritorio abiertas desde el QAM, más lo que las maneja (lista de apps del panel y cambiador). Los AppImages se abren desde esa lista o desde Gear Lever y se ven en esa misma capa.

## 1. Por qué no abrían los AppImages
- La Ally tiene instalada la **dev.260**; el arreglo es de la dev.261 y no está instalado. Hoy a las 09:28:54 el registro repitió el mismo error: `gtk-launch: cannot open display`.
- Causa: Gear Lever pide al sistema que abra la app en un entorno sin pantalla. Desde la dev.261 ese pedido pasa por el plugin.
- La dev.261 dejaba dos huecos, ya cerrados: AppImages sin integrar, y recargar el plugin con Gear Lever abierto.
- Probado con el Gear Lever real y un AppImage falso en una pantalla virtual: la ventana sale con su etiqueta. Falta verlo en gamescope.
- Tras instalar hay que **cerrar Gear Lever una vez**; la copia ya abierta no lleva el arreglo.
- No consta en los registros ningún AppImage abierto desde la lista del panel. Si esos también fallan, es otro caso: hace falta saber cuál.

## 2. Táctil de la capa X
Dedo simulado, mismo recorrido antes y después:

| | Antes | Después |
|---|---|---|
| Deriva lateral al bajar | 248 px | 0 px |
| Salto al empezar | 14 px | 5 px |
| Inercia tras parar el dedo 0,3 s | 840 px/s | 0 |
| Desplazar con el pulgar junto al borde izquierdo (553 px) | 0 px | 537 px |
| Inercia de la app tras un gesto de borde | 3602 px/s | 0 |

El penúltimo caso perdía el scroll entero. El último se vio de verdad en la Ally hoy a las 09:29:05 (79 pasos de rueda tras un gesto).

Límite: solo Chromium/Edge y Firefox tienen scroll fino; los AppImages y el resto van a pasos. No se ha extendido porque la proporción correcta hay que medirla en cada app.

## 3. Modo tableta
Se enciende en Apps › Modo tableta (apagado de fábrica). Al apagarlo vuelve el táctil que había.

- **La mesa** (deslizar desde abajo): pestañas a la izquierda (Todo, Favoritas, AppImage y grupos), botones Steam, Panel, Teclado y Cerrar, apps abiertas arriba y cuadrícula de apps.
- Tocar una app abierta la muestra; tirar de ella hacia arriba la cierra (con el mando, X).
- Si una app no abre, la mesa se queda y dice el error.
- Gestos: abajo, mesa; izquierda, atrás; derecha, app anterior; arriba, panel. «Atrás» y «volver a Steam» no funcionaban como gestos; ahora sí.

**Corrección:** esta tabla se midió a 1280×720, que no es el tamaño real de la Ally; valen las medidas del apartado E.

Medido en un Chromium de escritorio con la CPU a 1/4 y las 120 apps reales. **Es una simulación, no la Ally:**

| | Mediana por fotograma | Peor | Más de 25 ms |
|---|---|---|---|
| Desplazar la cuadrícula (237 fotogramas) | 16,7 ms | 16,8 ms | 0 |
| Tirar de una app hacia arriba | 16,7 ms | 16,8 ms | 0 |
| Abrir la mesa, primera vez | 16,7 ms | 117 ms | 7 |
| Abrir la mesa, siguientes cargas | 16,7 ms | 33 ms | 1-2 |
| Abrir las tarjetas de siempre | 16,7 ms | 33 ms | 1 |

La mesa cuesta más de abrir que las tarjetas (unos 110-200 ms de cálculo frente a 63), porque dibuja 120 apps en lugar de unas pocas. Desplazar y tirar van sin fotogramas perdidos.

## 4. Redundancias
Quitadas, con pruebas:
- Teclado grande y cambiador llevaban el mismo código de página: ahora `src/overlayPage.ts`.
- Pulsación larga de las apps, dos copias: ahora `src/longPress.ts`.
- Grupos de apps, lectura de iconos, lista de uso reciente y tabla de gestos: una sola versión de cada una.

**Fallo encontrado al hacerlo:** cambiar el gesto de un borde borraba los de los demás. Arreglado.

Sin tocar:
- `QamRemotePlay.tsx` y `fpsTarget.ts` no se usan, pero son trabajo previsto.
- `qam_pad.py` lee propiedades de ventana en tres sitios casi iguales; unificarlo sin probar en la Ally es arriesgado.
- Python que parece sin uso y falta verificar: `install_zip`, `install_dir`, `desktop_reg_get/set`, `_run_app_script`, `focus_summary`, `diag_save`, `diag_write`, `bt_scan`.
- `bigKeyboard.ts` y `switcher.ts` abren y cierran de forma parecida, con tiempos distintos.

## 5. Commits
- `a4c7f70` Gear Lever
- `e615364` táctil
- `48f37bb` limpieza, arreglo de bordes y gestos nuevos
- El siguiente, «Modo tableta», y el último, con este informe

Pruebas al terminar: 646 de interfaz (1 omitida) y 70 archivos de Python, todas bien. Tipos y compilación, bien.

## 6. Instalar la dev.262 (sustituida por la dev.263)
Reinicia Decky y pide la contraseña:

    cd ~/Games/QAM/qam-rail-agente
    bash scripts/package.sh --dev 262
    bash scripts/install.sh qam-rail-dev-0.56.0-dev.262.zip

Volver a la estable: `bash scripts/canal.sh estable`. Volver a la dev anterior: `install.sh` deja una copia en `scripts/backups/` y dice cómo usarla.

## 7. Qué probar en la Ally
1. Teclado grande y cambiador con el modo tableta apagado: abrir y cerrar (su código común es nuevo).
2. Cerrar Gear Lever, abrirlo desde el panel y abrir un AppImage integrado y otro sin integrar.
3. En Edge: bajar con el dedo, parar y soltar; empezar a bajar junto al borde izquierdo.
4. Encender el modo tableta: los cuatro gestos, abrir una app, cerrar otra tirando hacia arriba y recorrer la mesa con el mando.
5. Apagarlo y ver que los gestos de antes vuelven.

## 8. Decisiones para el usuario
1. (Ya instalada.)
2. ¿Valen los cuatro gestos? La alternativa para la derecha es «volver a Steam».
3. ¿El modo tableta sigue apagado de fábrica?
4. ¿Se conservan `QamRemotePlay.tsx` y `fpsTarget.ts`?
