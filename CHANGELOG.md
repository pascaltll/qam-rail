# Cambios

## dev.264 (rama agente/tactil-tablet: sin publicar, sin instalar en la Ally)
- **La cruceta del mando en el Big Picture de Hydra.** Hydra busca la cruceta en dos ejes que Chromium no le da (trata el mando virtual de Steam como si no viniera ya ordenado), y la dev.263 dejó de mandarle las flechas. Ahora se le manda la cruceta como flechas; palanca, A y B los lee ella. «Atrás» con el dedo es Escape.
- **Cerrar apps:** ✕ en cada tarjeta de la mesa, además de tirar hacia arriba o X. **Select + B** pregunta si se cierra la app que se ve. Primero se le pide a la app; si abre un diálogo o no se cierra, no se la mata: Ver, Forzar cierre o Dejarla abierta. Antes iba directo a SIGTERM.
- **Qué apps salen:** fuera las del escritorio KDE, las del sistema y las piezas de Android. «Elegir apps» (última pestaña, o al final de la lista) las pone y las quita. Las favoritas se ven siempre.
- **Con el modo tableta, la lista de apps ya no está en el panel:** queda en la mesa, y en el panel solo las abiertas.
- **Apps que no están pensadas para esta capa** (juegos, emuladores, Android, solo Wayland): avisan la primera vez. Juegos, emuladores, Android y apps de QAM se abren sin zoom, oscuro ni cambio de tamaño. Con X o manteniendo pulsada una app se cambia.
- **Animaciones:** la mesa entra y sale con movimiento, y abrir una app desde el panel lleva la misma hoja, también sin modo tableta.
- Las apps de la mesa se montan de pocas en pocas.
- **Arreglos:** una ventana de Hydra que nunca se enseña contaba como lista; tras recargar el plugin con Hydra abierta su Big Picture no se marcaba; aviso falso de «no apareció ninguna ventana» al volver a una app.

## dev.263 (rama agente/tactil-tablet: instalada en la Ally el 23-12, sin publicar)
- **El Big Picture de Hydra se ve.** Hydra lo abre en otra ventana, y las ventanas que una app abría pasados 20 s no se marcaban: gamescope enseñaba la app de detrás (23-12, 12:00:57). Ahora se marcan al aparecer, también diálogos y selectores de archivos. En ese modo el mando lo lleva Hydra (antes haría además de ratón).
- **KDE Connect:** su servicio se cerraba con error una y otra vez en Modo Juego porque se activaba sin pantalla. Ahora se arranca con ella antes de abrir la app, y sigue en marcha al cerrarla.
- **Apps en oscuro** cuando el panel está oscuro (Apps › Apps en oscuro, encendido). Solo cambia la orden con la que se abre cada app.
- **Zoom del 150 %** para las apps en modo tableta (100 a 200 %). El que ya tenga elegido un navegador manda.
- **La mesa** ocupa menos: la pantalla de Steam en la Ally mide 902×508, no 1280×720. Abrir y minimizar llevan animación (190-200 ms), y la hoja tapa la app de detrás hasta que la nueva tiene ventana.
- **Más rápido:** la mesa no espera al fundido de Steam, y una app se marca al aparecer su ventana y no en la siguiente vuelta de 0,7 s.
- La animación antigua (cambiar el tamaño de la app) queda fuera del modo tableta; fuera de él solo mueve la app que se ve, no todas las abiertas.

## dev.262 (rama agente/tactil-tablet: instalada en la Ally el 23-12, sin publicar)
- **Modo tableta** (Apps › Modo tableta, apagado de fábrica): deslizar desde abajo abre «la mesa», una página para el dedo con pestañas a la izquierda (Todo, Favoritas, AppImage, grupos), las apps abiertas arriba (tocar = mostrar, tirar hacia arriba = cerrar) y una cuadrícula de apps. Pone el táctil completo y los gestos: izquierda atrás, derecha app anterior, arriba el panel. Al apagarlo vuelve el táctil que había.
- **Scroll con el dedo más firme:** eje fijado, sin salto al arrancar, sin inercia si el dedo se para antes de soltar, y empezar a desplazar cerca de un borde ya no se pierde como gesto.
- **Gestos nuevos** de borde: «atrás» y «volver a Steam» (antes solo se anotaban).
- **Gear Lever:** abre también AppImages sin integrar, y sigue escuchando si el plugin se recarga con Gear Lever abierto.
- **Arreglo:** cambiar el gesto de un borde borraba lo elegido en los demás.
- Mantener pulsada una app ya no saca el menú si el dedo se mueve para desplazar la lista.
- Limpieza interna: página de overlay, pulsación larga, grupos, iconos y uso reciente tienen una sola versión.

## dev.261 (sin publicar, sin instalar en la Ally)
- **Abrir AppImages desde Gear Lever en Modo Juego.** Causa: Gear Lever los abre con `flatpak-spawn --host gtk-launch`, que corre en un entorno sin pantalla (`cannot open display` en `desktop-run.log`, 22-12); y aunque se abrieran, gamescope no enseña una ventana sin etiqueta. Ahora la copia de Gear Lever abierta desde el panel pasa el pedido al plugin (`py_modules/qam_gear.py`) y este abre la app como si se tocara en la lista. Si en 2 s nadie lo recoge, se abre con `DISPLAY` pero sin etiqueta. Comprobado dentro del Flatpak sin abrir ninguna app; que la ventana se vea, sin confirmar.
- Los AppImages integrados por Gear Lever (`env DESKTOPINTEGRATION=1 …`) salen como «AppImage» y no como «Sistema». Su clave no cambia: favoritas y atajos siguen valiendo.
- **Mando:** los bloques de solo lectura de Diagnóstico y del benchmark contaban como parada para el panel pero Steam no podía enfocarlos; ahora sí. Los deslizadores, las opciones en fila, la barra de TDP y el selector de Inicio daban por usadas las flechas que no atendían; ahora se las dejan a Steam (el selector, solo si se ve la cabecera de Steam). Probado con un simulador de las reglas de Steam (`tests/navSteam.ts`); con el mando real, sin confirmar.

## dev.260 (sin publicar, desde 0.56.0)
- Texto del selector de Inicio: con una hora justa decía «1 horas jugadas»; ahora «1 hora jugada» (con prueba). Sin instalar en la Ally.

## 0.56.0 (19-dic): estable
Trae dev.184 a dev.259. Lo principal: estilo **Libreta** y los tableros de pizarra (Grafito y Verde) en el panel y en Steam (Inicio propio con selector de juegos, ficha, Descargas, Ajustes, diálogos, avisos, menú izquierdo); sección **Temas**; «Sin franjas de Steam»; **Forge dentro de Steam** (entrada en el menú izquierdo, descargas en las Descargas de Steam, Explorar por juegos y consolas, instalar un juego nuevo, versiones, «Tu copia», todas las opciones de Steam en la hoja Y); doble pulsación del QAM solo con apps de escritorio; panel montado y dibujado en dos pasos (en pruebas, apagados); mejoras de rendimiento y de navegación con el mando.
Necesita **Forgeinator 3.72** para todo lo de Forge. **Steam del 16-12:** cambió casi todas sus clases CSS; el tema ya no depende de ellas (tabla `src/steamClasses.json`, que hay que regenerar con `scripts/steam_classes.py` cuando Steam cambie de versión). Confirmado en la Ally con Steam 1797451042: barras ocultas, Biblioteca, ficha, búsqueda, Descargas y Ajustes con tema. Sin confirmar: avisos y menús con el mando tras esa actualización.

## dev.259
- **Ocultar las barras y vestirlas vuelve a funcionar tras la actualización de Steam.** Causa: Steam dejó de publicar las clases de la cabecera y del pie en módulos con nombre legible (`BasicFooter`, `FooterLegend`, `DashboardBar`); el plugin no las encontraba y la hoja de estilo salía casi vacía (125 caracteres). Ahora, si no aparecen por módulo, se leen del documento (`#Footer`, `FlexGrowUniversalSearch`). Medido en la Ally con Bazzite 45.20261217; el resto de piezas del tema de Steam, ver HANDOFF.\n\n## dev.258\n- En la página de un juego instalado hay **Tu copia**: ver cuál tiene enlazada y elegirla. Necesita Forgeinator dev 3.72.

## dev.257
- Con **Y** puedes mandar un proyecto a «otros aparatos y mods» (o devolverlo) y se recuerda. Necesita Forgeinator dev 3.70.

## dev.256
- Al elegir un juego con varios proyectos salen por apartados: **recomendado**, **también en tu consola**, **sin comprobar** y **otros aparatos y mods** (plegado). Las descargas se miran en GitHub al abrirlo. Necesita Forgeinator dev 3.69.

## dev.255
- Forge › Explorar enseña **una entrada por juego**: si tiene varios proyectos, al pulsarla se elige cuál (con estrellas, versión y Linux). Necesita Forgeinator dev 3.68.

## dev.254
- La hoja de un juego (Y) tiene **Todas las opciones de Steam…**: abre el menú original de Steam, con lo que añaden otros plugins (arte, parámetros, escaladores).
- En Descargas, la fila de un juego que se está instalando por primera vez no hacía nada al pulsarla; ahora lleva a su página.

## dev.253
- **Instalar un juego nuevo desde Steam** (Explorar › un juego › Instalar): tres pasos a la vista, tu copia se busca sola y la confirmas, se elige versión, se instala el build de Linux y se añade a Steam. Lo que no se puede (compilar, solo Windows, varios discos…) lo dice y abre la app. Necesita Forgeinator 3.67. Una instalación real está sin confirmar.

## dev.252
- **Explorar** dentro de Forge: consolas, juegos y búsqueda (X) del catálogo de Forgeinator, sin abrir su app. Instalar un juego nuevo sigue en la app, que se abre directamente en ese juego (necesita Forgeinator 3.65).

## dev.251
- Las descargas de Forge salen en las **Descargas de Steam**, como una sección más, la primera de la lista: lo que se está bajando o instalando (con progreso si se pidió desde Steam), los fallos, las actualizaciones disponibles y lo terminado en las últimas 24 h. Sin nada que contar, la página queda como siempre.

## dev.250
- Entrada **Forge** en el menú izquierdo de Steam, debajo de Biblioteca: tus juegos de Forgeinator con los de versión nueva arriba, y «Abrir Forgeinator» para lo demás. La página de versiones pasa a estilo Steam.
- Página de versiones: **A** sobre una versión la instala (limpia o por encima) sin abrir Forgeinator, con barra de progreso; lo hace forgeinatord (3.64), que se niega si no es seguro.

## dev.249
- «Gestionar en Forgeinator» no hacía nada visible si la app ya estaba abierta en segundo plano: leía la petición pero su ventana no salía al frente. Ahora se muestra.

## dev.248
- Prueba: **Y › Versiones** abre una página dentro de Steam con las versiones de un juego de Forgeinator (3.61), sin arrancar su app. Solo lectura; muestra cuánto tardó.
- El Inicio propio ya no lleva la foto «Biblioteca» (se entra por el menú de Steam); solo sale si no hay juegos jugados.

## dev.247
- Inicio propio: **Y** abre la hoja de opciones de cualquier juego: Jugar o Instalar, Ficha, Favorito, Propiedades, Mando y Desinstalar (solo juegos de Steam). En los de Forgeinator, «Gestionar» queda abajo, en su bloque.

## dev.246
- Inicio propio: un juego de Forgeinator con versión nueva lleva la etiqueta «Nueva ↑» y lo dice en la línea pequeña. **Y** («Gestionar») abre Forgeinator en ese juego. Necesita Forgeinator 3.60. Sin confirmar con el mando.

## dev.245
- Inicio propio con Forgeinator: lee su ficha (`juegos.json`, Forgeinator 3.59) y enseña esos juegos con nombre limpio, etiqueta «Forge» y variante, tipo y versión. Sin ficha se ve como antes.
- El selector da la vuelta en círculo y ya no muestra herramientas (benchmark, Forgeinator).

## dev.244
- Arreglado: al elegir algo en Temas (o cambiar de modo en Inicio) el mando saltaba al principio de la sección. Causa: un cambio de apariencia desmonta y vuelve a montar las secciones; ahora se anota el control enfocado y el desplazamiento y se reponen.
- Navegación en círculo: LB/RB pasan de la última sección a la primera y al revés; con la cruceta, subir desde la primera fila (o el primer icono del raíl) lleva a la última, y bajar desde la última a la primera. Antes se paraba en los bordes.

## dev.243
- Arreglado: en las pizarras (Grafito y Verde) «Papel: Puntos · Rayas · Liso» no hacía nada en el panel, porque el fondo de tiza sustituía al del papel (fallo de dev.241). Ahora el papel va debajo del polvo y los borrones.

## dev.242
- Segundo tablero de pizarra: «Verde» (el de la escuela, con marco de madera y lo activo en amarillo). Temas › Tono pasa a Claro · Grafito · Verde.

## dev.241
- «Pizarra» (Libreta oscura) pasa a grafito casi negro con tizas vivas: lo activo en menta en vez de violeta, subrayados rosa, margen azul, contornos con trazo de tiza, polvo y borrones y marco. Antes era un marrón grisáceo con los rotuladores apagados y se veía turbia. El modo claro no cambia. Las franjas y pantallas de Steam vestidas toman los mismos colores (sin confirmar visualmente).

## dev.240
- Avisos, más al estilo Libreta: cada aviso es una nota con marco a pluma e icono de línea según su tipo (antes todos llevaban la misma campana); lo nuevo va marcado con rotulador amarillo en vez de un punto; los grupos llevan contador; «Quitar todos» pasa abajo; si Steam no da título se dice qué es en vez de repetir el grupo.

## dev.239
- Panel siempre montado (experimento, **apagado por defecto**: `localStorage` «qam-rail:keep-mounted» = «on»). Con B, el botón QAM, tocar fuera o «Cerrar», el panel se ESCONDE en vez de destruirse (capa invisible, árbol de navegación sin mando, petición de composición retirada para que el juego recupere el foco) y el siguiente QAM lo muestra. Cualquier cierre real (navegar, QAM de Steam, doble QAM, recargar) devuelve antes la petición para que la cuenta no quede en -1. Si falta algo de Steam, cierra como siempre. Escondido, las secciones no sondean (`useVisible`) y no hay impulso de potencia ni capa sobre apps de escritorio. Tras suspender se vuelve a desactivar su árbol. Lo medido a mano: 15 W con la gráfica al límite, 210 → 0 ms (docs/panel-montado.md). **Medido en el plugin** (15 W, 8 medidas, mediana del peor parón al mostrar el panel escondido frente a abrir de cero): juego bajo 90 → 46 ms, medio 110 → 74, alto 194 → 133. Mejora un 30–50 %, **no llega a 0** como en la prueba a mano (210 → 0): sigue habiendo un parón al mostrarlo, sin causa aislada. **Sin confirmar en el plugin:** que un juego real reciba las pulsaciones, tocar la pantalla, y el gasto de memoria y batería escondido.

## dev.238
- Panel mínimo (experimento, apagado por defecto: `localStorage` «qam-rail:lite» = «on»): Inicio solo con modos de energía, límite de FPS, «Mostrar FPS», brillo, volumen y un botón «Todo».
- `scripts/estrategias.py`: compara completo/mínimo y uno/dos pasos por nivel del benchmark. Resultado a 12 medidas cada uno: el panel mínimo **no mejora** el parón al abrir (15 W alto: 280 → 286 ms; 10 W medio: 223 → 201 ms, dentro de la variación). Los dos pasos adelantan el marco (15 W alto: 370 → 189 ms) y retrasan el contenido (→ 594 ms). Con juego alto ningún modo quita los parones de más de 250 ms.
- Benchmark más parecido a un juego (`scripts/ambiente.py`, solo en modo `juego`; `--sin-ambiente` lo quita): lectura de disco a ráfagas, subida de texturas a la gráfica, red en el bucle local (no pasa por el wifi), sonido en silencio con varias voces, guardado automático y desde el menú de pausa, CPU en cada fotograma y tirones puntuales. Todo escala con el nivel (bajo, medio, alto) y el momento (la carga lee mucho más disco), y es inventado: **sin comparar con un juego real**. Medido en «medio» (semilla 7): casi no cambia la carga media (gráfica 39 %, CPU 18 % frente a 17 %) pero sí los tirones (el 1 % peor llegó a 33 FPS).
- `consumo.py` y el benchmark anotan también el disco leído (MB/s) y la red real (KB/s).
- Arreglo del benchmark: los procesos que cargan la CPU se colgaban al cerrar y Steam no lanzaba el siguiente nivel (tandas con el nivel equivocado). Ahora mueren con la señal, `cerrar()` termina a la fuerza si hace falta y `lanzar()` comprueba que arrancó el nivel pedido.

## Herramientas (15-12)
- Pasada larga independiente (`scripts/pasada_larga.py`): servicio de usuario de systemd que sigue sin terminal, sin sesión y sin internet. `resistencia.py --juego` rota bajo, medio y alto cada 20 min con semillas nuevas, vigila el benchmark (lo relanza si se atasca o va a menos de la mitad de FPS), avisa con «ALERTA» y al final devuelve potencia y límite de FPS, escribe `pasada-larga-fin.json` y suspende la consola.
- Primera pasada de 4 h (22:08–01:54, 10/15/25 W, 40/60 FPS): 0 fallos, 0 errores, árboles 23 → 23, memoria sin tendencia (media por hora 2149 → 2162 MB; oscila entre 1757 y 2458 MB). Mediana del peor parón (bajo / medio / alto): abrir panel 142 / 182 / 275 ms; cerrar panel 147 / 160 / 179; búsqueda 105 / 141 / 193. Dos avisos de FPS (16 y 5,9 de 40), sin comprobar la causa.
- El informe de resistencia compara ahora la media del primer y del último cuarto, no la primera y la última medida: esa comparación dio «+65 MB» en la pasada de 4 h y era ruido.
- Fallo visto al final: una orden a Steam dio timeout y la limpieza se cortó dejando un benchmark vivo. Ahora cierra primero el benchmark y cada paso se intenta aunque otro falle (sin probar con un fallo real).

- Benchmark: modo `juego` (bajo, medio, alto) con momentos al azar, memoria que sube y baja, muchos objetos y menú de pausa. Cada semilla sale hasta un 20 % más pesada o ligera. Medido a 15 W: la gráfica va al 15 %, 39–55 % y 64–89 % (antes de añadir la variación).
- `scripts/consumo.py`: lee el consumo de un juego real para compararlo. `scripts/suspender.py`: suspender y despertar (probado con suspensión real: con el panel cerrado o abierto todo vuelve igual).

## dev.237
- Dibujado en dos pasos encendido por defecto en el código (en la consola ya estaba encendido y se probó a mano).
- Botón A en el icono de Inicio: entra en la columna y no cambia nada más. Con un juego abierto, arriba hay un selector «Juego · Inicio».
- Potencia por juego en tres botones (Ahorro 10 W, Equilibrado 15 W, Rendimiento 25 W; se pueden cambiar). Un toque aplica y se guarda para ese juego, con cargador y en batería por separado. Sustituye a los modos Auto/Ahorro/Mínimo/Pleno y a los «vatios automáticos», que con la potencia propia ya no funcionaban.

## dev.236
- Rendimiento: tarjeta «Mostrar FPS» arriba, con los niveles del indicador de Steam (No, FPS, Barra, Medio, Todo).
- Arreglado: el selector anterior (en Avanzado) tenía las etiquetas cambiadas; «FPS» ponía la barra y «Todo» ponía solo los FPS.

## dev.235
- Doble QAM: solo actúa con una app de escritorio delante. En un juego o en Steam ya no te saca (15-12, Metro: al conectar audífonos, cerrar el panel y pulsar de nuevo contó como doble). Sin confirmar en el equipo.

## dev.234
- En prueba, apagado (`qam-rail:two-step`): dibujar primero el raíl y el marco y el contenido dos fotogramas después. Medido: el marco aparece en la mitad de tiempo (15 W, juego medio: 134 → 64 ms), pero el contenido tarda más (134 → 182 ms; a 10 W con la gráfica al límite, 396 → 786 ms).

## dev.233
- Impulso al abrir: la potencia sube a 25 W durante 5 s ANTES de dibujar el panel y en cada cambio de sección (antes solo actuaba a ≤ 8 W, hasta 9 W y con el panel ya pintado). Medido a 10 W con la gráfica al límite: cambiar de sección ~230 ms → sin parón (dos pruebas). En la apertura no está confirmado: salió 500 → 188 ms en una prueba y sin cambio en otra (cae en dos grupos, ~190 o ~500 ms). Gasta algo de batería; se apaga en «Impulso al abrir». Necesita el servicio de potencia propio.

## dev.232
- Fallo: tras recargar o actualizar el plugin, el QAM de Steam dejaba de poder abrirse (hasta reiniciar Steam) y cada carga vieja quedaba retenida en memoria. Causa: al descargarse, restaurar `OpenQuickAccessMenu` (bloqueada por Steam) lanzaba un error y las otras dos envolturas se quedaban puestas. Ahora se restauran por separado y una carga nueva retira las que encuentre apiladas.

## dev.231
- Medición corregida: lo anotado como «QAM de Steam» abría nuestro panel (el plugin intercepta la orden). `__qamRailNativo()` abre el de Steam y el cuaderno rebautiza las medidas antiguas.
- Hallazgo sin resolver: con «sin franjas de Steam» y la gráfica al límite a 10 W, el panel abre a veces en ~450 ms; con franjas, ~200 ms.

## dev.230
- Cuaderno ordenado en pestañas (Resumen, Situaciones, Versiones, Consola) con las situaciones difíciles y la comparación de temas.
- Para medir: `__qamRail.prefs()` cambia el estilo desde una prueba. Benchmark con memoria llena, memoria en movimiento y CPU a tope; `scripts/condiciones.py` mide los menús en cada situación (y con/sin tema).

## dev.229
- Cuaderno de pruebas: `scripts/panel.py`, web local con las pasadas por versión, peso y tiempos por versión, botón claro/oscuro y gráficas (solo este equipo, sin nada de internet).
- Fuga: cada apertura del panel dejaba en Steam un árbol de navegación con sus ~228 elementos (81 acumulados en una tarde); ahora se dan de baja al cerrarlo.
- Benchmark: modo «escenas» (perfiles que imitan juegos) y `scripts/resistencia.py`, prueba larga que usa los menús y apunta fallos, parones y fugas.
- Chat: lo ya visto se conserva en memoria (nunca en disco) aunque Steam descargue el historial, y al abrir «Chats» se pide el de las conversaciones recientes.

## dev.228
- Chat con el mando: al abrir una conversación el foco va a la caja de texto (caía en «Llamar»), el historial se recorre con arriba/abajo y las pestañas de Social se mueven de lado, con «abajo» a la lista.
- Las columnas visten la libreta (papel de puntos, borde a tinta, caja de texto sin recuadro doble).

## dev.227
- Búsqueda: la cabecera ya no tapa el panel, «Buscar» deja la caja enfocada y la pantalla viste el tema (claro y Pizarra).

## dev.226
- «Pizarra»: «Libreta» en oscuro (Temas › «Tono»). Las columnas de plugins conservan ahí su aspecto oscuro de Steam.

## dev.225
- «Sin franjas de Steam» (Temas, encendido por defecto): desaparecen la cabecera y las instrucciones de botones; el panel y el menú izquierdo usan todo el alto.
- Inicio del panel gana una fila: buscar (abre la búsqueda de Steam, con su caja), avisos y tu cuenta.

## dev.224
- «Libreta» en las columnas de plugins: el texto blanco quedaba invisible sobre crema y los bloques seguían oscuros. Ahora se entinta según lo que cada plugin pinta; las fichas de color se respetan.
- El menú izquierdo llega hasta abajo: con la franja de botones arriba, el hueco inferior sobraba.

## dev.223
Repaso de «Libreta» pantalla por pantalla.
- El bloque de estado de arriba tiene el mismo alto, papel y esquinas que la franja de botones.
- El dato bajo las carátulas (tamaño al ordenar) se leía blanco sobre crema: ahora es una etiqueta en tinta.
- La marca azul de la sección elegida (Ajustes y menú izquierdo) se quita o pasa al morado del panel.
- Con un juego abierto, tras recargar, el tema no se ponía hasta abrir el panel: el arranque exigía una ventana de Steam con foco; ahora vale la principal (sin confirmar con un juego).

## dev.222
- Con un juego abierto, «Inicio» va por secciones plegadas (Potencia, Brillo y volumen, Pantalla, Sonando, Plugins), una abierta a la vez; lo plegado no se monta. Cabe sin desplazarse. Se apaga en Temas › «Con juego, Inicio por secciones».

## dev.221
- Con un juego abierto el panel llega arriba y la franja de botones tapaba el título «Inicio»: ahora va a la izquierda del panel, en dos filas.

## dev.220
- La franja de botones pasa arriba, en el hueco a la izquierda de la lupa, para que no cambie de sitio al abrir el panel; sin panel se oculta «Menú» porque no caben todos, y al escribir en la búsqueda la franja se aparta. Se apaga en Temas › «Botones arriba, junto a la lupa».

## dev.219
- Libreta: detrás del menú de Steam, del panel y de los diálogos, un velo de tinta plano en lugar del negro con desenfoque de Steam (8 px en el menú, 3 px en las ventanas). Se apaga en Temas › «Velo de tinta detrás de los menús».

## dev.218
- Libreta en la capa de apps: el selector táctil muestra cada app como una foto pegada con cinta y la «gota» del gesto de borde usa el color del rotulador (tinta al confirmar). Se apaga en Temas › «Selector de apps y gesto de borde». La gota, sin confirmar en el equipo.
- Guía de estilo en `docs/estilo-libreta.md` y prueba que impide colores fuera de la paleta.

## dev.217
- Libreta: Inicio propio con selector de juegos centrado (A juega o instala, X abre la ficha, cruceta o dedo para pasar, al final la biblioteca). Se activa en Temas › «Inicio propio»; apagado por defecto y, si falla, vuelve el de Steam. Sin confirmar con mando.

## dev.216
- Sección propia «Temas» en la barra: estilo, qué vestir de Steam y, en Libreta, papel (puntos, rayas, liso), color del rotulador y letra a mano. «Apariencia» sale de «Más».

## dev.215
- Libreta: diálogos, menús desplegables y avisos de Steam en papel. Se apaga en Apariencia › «Vestir diálogos y avisos».

## dev.214
- Libreta: Ajustes y Descargas en papel y tinta. Se apaga en Apariencia › «Vestir Ajustes y Descargas».

## dev.213
- Libreta: la ficha del juego en papel bajo la imagen; «Jugar» conserva su verde. Se apaga en Apariencia › «Vestir la ficha del juego».

## dev.212
- Libreta: Inicio y biblioteca en papel y tinta, con LB/RB legibles, letra a mano y trazo en la carátula elegida. Se apaga en Apariencia › «Vestir Inicio y biblioteca».

## dev.211
- Libreta: el menú izquierdo de Steam como hoja rayada (se apaga en Apariencia › «Vestir el menú de Steam»).

## dev.210
- Estilo «Libreta» (Apariencia › Estilo): hoja con margen y perforaciones, letra a mano, contornos a pluma, raíl en pestañas y franjas como tiras de papel. Sin menú de Steam ni columnas todavía.

## dev.209
- LB/RB: la franja de instrucciones ya no parpadea ni salta al cambiar de sección (el foco no se queda en el aire).
- Se quita la línea fina sobre la columna de instrucciones.

## dev.208
- Barras de Steam: con el panel abierto las instrucciones van en columna abajo a la izquierda (ocultas si hay una columna) y el panel llega hasta abajo.

## dev.207
- Estilo «Barras» con un juego abierto: el panel sube al hueco que deja la barra de Steam (48 px más) y muestra red, batería y hora junto al título. Comprobado con Metro 2033: panel de 8 a 460 px, sin tocar la franja de abajo.

## dev.206
- Barras de Steam: las instrucciones quedan centradas en su cápsula (iban 2 px bajas) y el avatar ya no llena todo el alto.

## dev.205
- Estilo «Barras»: la franja de estado y la de instrucciones de Steam van en cápsula con el color del panel. Se apaga en Apariencia › «Vestir las barras de Steam»; al cerrar el plugin Steam queda como estaba.

## dev.204
- Barras: el tirador ya no atraviesa el nombre (dos marcas, arriba y abajo).

## dev.203
- Estilo «Barras», cápsula serena: formas redondeadas como el raíl, rellenos suaves con tirador fino, potencia sin caja alrededor, rótulos en el acento y «Sonando» dentro de la página (ya no tapa controles). Los nombres se muestran completos. «Clásico» no cambia.

## dev.202
- Estilo «Barras»: con un juego abierto, Inicio empieza por la tarjeta «Este juego» (carátula, límite de FPS, vatios y «Ajustar»); «Sonando» pasa a una fila con portada, pista y pausa. «Clásico» no cambia. Sin revisar en la Ally.

## dev.201
- «Noche» tiene icono propio (sol poniéndose): antes era el mismo sol que «Brillo».

## dev.200
- Estilo «Barras»: Inicio con mosaicos (Wi‑Fi, Bluetooth, No molestar, Avión, Noche y Silencio) arriba, seguidos de brillo, volumen y potencia. «Clásico» no cambia.

## dev.199
- Estilo «Barras»: selectores en píldora para FPS, situación (Escritorio/Multimedia/TV), presets de potencia y Manual/Descargas. «Clásico» no cambia.

## dev.198
- Apariencia › Estilo: «Clásico» (el de siempre) o «Barras», aparte de los colores. En «Barras», potencia, brillo y volumen son barras con icono, nombre y valor dentro: ocupan mucho menos.

## dev.197
- TDP: el impulso del menú es una subida temporal que no se guarda y caduca sola; antes se escribía como valor normal y podía quedarse puesta. Una petición con un número enorme ya no tumba el servicio. Los cambios de otros programas se vigilan en los tres límites. Sin instalar ni probar en el equipo.

## dev.196
- Servicio de TDP: historial en `journalctl -u qam-tdp`; el juego caduca si QAM Rail deja de avisar (120 s); cada escritura se relee y se deshace si falla; al cambiar el perfil del sistema se repone el valor. Sin instalar ni probar en el equipo.

## dev.195
- TDP: la potencia sin juego es un solo valor y no cambia al enchufar o desenchufar; solo los perfiles de juego tienen valor en batería y con cargador. Reinstalar el servicio.

## dev.194
- TDP: valores distintos con cargador y en batería, en la potencia general y en cada juego; al enchufar o desenchufar se aplica el que toca. Con cargador «Máx» usa el máximo del equipo. El valor guardado también se repone al arrancar. Lo guardado antes vale para los dos hasta que se cambie. Reinstalar el servicio. Sin probar en el equipo.

## dev.193
- Gestor de TDP, fase 2: perfil de potencia por juego. Mover la barra en un juego crea su perfil; al salir vuelve la potencia general; al volver se aplica solo. «Como en Steam» lo olvida. Hay que reinstalar el servicio (`sudo sh service/instalar-tdp.sh`). Sin probar en el equipo.

## dev.192
- dev.190 y dev.191 se instalaron compiladas con el nombre de la estable (`pnpm build`): la interfaz hablaba con el motor de «QAM Rail», no se activaba y saltaba la vuelta a la estable. Las copias dev se compilan siempre con `scripts/package.sh --dev N`.

## dev.191
- Gestor de TDP propio, fase 1: servicio `service/qam_tdpd.py` (se instala aparte con `sudo sh service/instalar-tdp.sh`, se quita con `quitar`). Deslizador con el rango real, silencio/equilibrado/turbo, vuelve a aplicar tras suspender y avisa si otro programa cambia la potencia o Panel de Control sigue controlándola.
- Sin el servicio instalado nada cambia: manda Panel de Control. Servicio sin instalar ni probar en el equipo (solo lectura de los límites).

## dev.190
- El raíl pasa a ser una cápsula ajustada a sus iconos, centrada, con botones redondos de 46 px (antes 42, por debajo de una zona cómoda para el dedo).
- Cada sección lleva su nombre grande con una línea del color de acento, para saber dónde se está de un vistazo. No recibe foco. Aspecto sin confirmar en la Ally.

## dev.189
- Al volver de escritorio el panel QAM no abría (quedaba enganchado a la interfaz anterior). Ahora QAM Rail recarga solo su plugin tras cualquier vuelta. Sustituye a la nota «sin confirmar» de dev.188: la vuelta automática se probó en la Ally (15 s).

## dev.188
- Si en Modo Juego Steam se queda en su interfaz de escritorio (pasó al abrir y cerrar páginas en el navegador interno; tapaba los juegos), QAM Rail la detecta a los 10 s y vuelve al Modo Juego sin reiniciar nada. Máximo 3 veces cada 10 min; se apaga creando `modo-off` en los ajustes. La vuelta automática real: sin confirmar en el equipo.

## dev.187
- **«Añadir a Steam» creaba accesos duplicados.** Buscaba el acceso ya creado en la colección de juegos locales, que no incluye los accesos no-Steam: el botón no desaparecía y cada toque creaba otro (había 3 «MiniTube Dev» en «Otros»). Ahora pregunta a Steam por el appid guardado y busca por nombre entre todas las apps (`knownShortcuts`, probado). Abrir la app no cambia (sigue usando su lanzador). Los 3 duplicados se quitaron de la biblioteca a petición del usuario.
- `qamctl.py plugins` marca los plugins ocultos en Decky con «(oculto)».

## dev.186
- **Órdenes directas para depurar y automatizar.** `await __qamRail.cmd("plugin GameFix")` (también `abrir`, `cerrar`, `seccion apps`, `pestana plugins`, `cerrar-columna`, `plugins`, `estado`, `ayuda`) y desde la terminal `scripts/qamctl.py plugin GameFix , captura` (va también en el zip del plugin). Abren el QAM si hace falta y esperan a que esté listo.

## dev.185
- **Los plugins ocultos en Decky ya no salen en el cajón (`decky.ts`).** Lo que se marca como oculto en Ajustes de Decky › Plugins (`hiddenPlugins`) seguía en nuestra lista de plugins (Bazzite Buddy, Decky Sunshine). Ahora se quitan; si uno oculto está anclado al riel, se sigue pudiendo abrir.
- **Tras desinstalar o instalar una app, el cajón se refresca al momento (`QamAppsCard.tsx`).** Guardaba la lista 60 s y la app quitada seguía ahí (visto con GameFix Dev).

## dev.184
- **Instalar una app ya no parece colgado (`QamAppsCard.tsx`).** Con una app que trae su propio instalador, QAM pregunta «¿Instalar…?» antes de ejecutarlo, pero seguía mostrando «Instalando…» girando y el foco del mando se quedaba en «.zip»: parecía atascado (visto al instalar MiniTube Dev). Ahora la barra se oculta mientras espera y el foco va a «Instalar». Sin confirmar en la Ally.

## 0.55.0 (3-dic): estable
Trae dev.177 a dev.183: «Añadir a Steam» sin duplicados, colección «Forgeinator» automática (para TabMaster), doble pulsación del QAM → inicio de Steam con vibración (leída del mando; la «A» suelta se bloquea), buscador en la tienda de Decky.
Confirmado en la Ally: sin duplicados, colección con 28 juegos, doble QAM con vibración al instante y sin lanzar juegos (dev.182). Sin confirmar: la confirmación adelantada con la Guía (dev.183).

## dev.183
- **Doble QAM ~80 ms antes (`qam_dblqam.py`).** Si el segundo pulso llega entero (Guía + A), se confirma al llegar la Guía, sin esperar a su A. Si llega solo como A, como antes.
- **Medida de la vibración en el registro (`main.py`).** «doble QAM: vibración a N ms de la pulsación»: desde la hora que el núcleo pone al evento del mando hasta la orden de vibrar (no incluye el arranque físico del motor). Comprobado en la Ally (dev.182): vibra al instante, la A suelta se bloquea y no se lanza ningún juego.

## dev.182
- **Vibración al instante en la doble pulsación del QAM (`main.py`).** Antes el backend avisaba a la interfaz y esta pedía la vibración de vuelta: con el panel abriéndose se notaba tarde. Ahora vibra el backend en cuanto la detecta; la interfaz solo le dice si «Doble QAM» está encendida (`qam_double_config`). Comprobado en la Ally (dev.181): la «A» suelta se bloqueó en las 4 dobles y no se lanzó ningún juego.

## dev.181
- **La doble pulsación del QAM lanzaba el juego del inicio (`pilot.tsx`, `qam_dblqam.py`).** Causa: la segunda pulsación llega a Steam como una «A» suelta (InputPlumber: QAM = Guía + A); con el inicio de Steam delante, esa A abría el juego enfocado (3-dic 22:37:15, TMNT Cowabunga). Ahora el backend avisa de cada pulsación del QAM («qam_press») y la interfaz se traga la A (evento `vgp_onbuttondown` en captura sobre la ventana principal) durante 1 s, y 1,5 s tras la doble. Steam reparte los botones como eventos DOM que pasan por la ventana (comprobado en su código). Sin confirmar en la Ally.

## dev.180
- **Doble QAM leído del mando, con vibración (`py_modules/qam_dblqam.py`).** Causa de que fallara: en la Ally, InputPlumber manda el botón QAM como Guía + A, y en una doble pulsación rápida (~300 ms) la segunda sale a menudo solo como «A»; además Steam retrasa el QAM (combinaciones) y desde MenuStore los pulsos se veían a 0,9–1,2 s. Ahora el backend lee el mando virtual (BTN_MODE+BTN_SOUTH) con sus tiempos reales: doble = segundo pulso en 0,6 s (o la «A» suelta hasta 0,35 s tras soltar). El mando vibra 120 ms (FF_RUMBLE, probado en la Ally) y se va al inicio de Steam; el QAM retrasado que Steam manda después se ignora 1,8 s para que el panel no se abra encima. Sin mando compatible, sigue la detección por MenuStore (también con vibración). Detector probado con la grabación real.

## dev.179
- **Doble QAM más fácil (`src/doublePress.ts`).** Ventana de 500 → 850 ms: en la Ally, con el panel abriéndose, la segunda pulsación llegaba a 0,5–1 s y solo 1 de 4 dobles entraba (migas del 3-dic, 22:15). Cada pulsación suelta deja una miga «QAM: pulsación a +N ms» para afinarlo. Sin confirmar en la Ally.

## dev.178
- **Colección «Forgeinator» automática (`src/collection.ts`).** Cada juego que Forgeinator añade a Steam (o que ya estaba y vuelve a pedir) entra en la colección de Steam «Forgeinator», creada si falta. «Añadir todos» se guarda de una vez (cola de 1,2 s). Con TabMaster: pestaña con filtro *Colección: Forgeinator*. El enlace acepta `collection` (vacío = ninguna); sin el campo, «Forgeinator». Sin confirmar en la Ally.
- **Doble pulsación del botón QAM → inicio de Steam (`src/doublePress.ts`, `pilot.tsx`).** Dos pulsos en menos de 0,5 s cierran el panel (el propio o el de Steam), apartan las apps de escritorio (como «Volver a Steam») y van a la biblioteca; las apps siguen abiertas. Los ecos de un mismo pulso (<120 ms) no cuentan. Se apaga en Más › Aislar funciones («Doble QAM: ir a Steam»). Se registra el intervalo entre pulsaciones para ajustar los tiempos. Sin confirmar en la Ally.
- **Buscador en la tienda de Decky de QAM (`searchStore`).** Busca en nombre, autor, descripción y etiquetas, sin distinguir mayúsculas ni acentos; primero lo que coincide en el nombre.

## dev.177
- **«Añadir a Steam» de Forgeinator duplicaba los juegos (`src/link.ts`).** Para saber si el atajo ya existía se miraba la colección de juegos locales, que en la Ally no trae ningún atajo no-Steam (0 de 71): nunca se encontraba y se creaba otro. Ahora se buscan en `appStore.allApps`; el existente recibe la carátula nueva en vez de crear un duplicado. Sin confirmar en la Ally.

## 0.54.4 (30-nov): estable
Trae dev.171 a dev.176: vigilante de Decky (`scripts/guardia.sh instalar`), columna de música con pistas, álbumes y favoritas.
Confirmado en la Ally: columna, cruceta y diseño. Sin confirmar: el salto entre favoritas y la recuperación de Decky al volver del escritorio.

## dev.176
- Doble borde en la columna de música: el segundo era la sombra de foco del tema de Steam. Queda solo la marca de acento.

## dev.175
- **Favoritas (`src/favorites.ts`, `src/MusicColumn.tsx`).** X sobre una pista (o su corazón) la marca; pestaña «Favoritas» agrupada por álbum; «solo favoritas» para el álbum que suena salta las demás (respeta si vas hacia atrás y se apaga al cambiar de álbum). Steam no permite encadenar álbumes: la reproducción es por álbum. Se guardan en este equipo. Sin confirmar en la Ally.

## dev.174
- **En las pistas, arriba y abajo no movían el foco (`src/MusicColumn.tsx`).** Medido con la cruceta: al declarar izquierda/derecha, Steam dejaba de mover las otras dos. Ahora cada fila resuelve las cuatro.
- **Diseño:** fuera la fila de bloques numéricos y los textos repetidos; las pistas «Zona - Tema» se agrupan por zona e izquierda/derecha cambian de zona; portada mayor y «Pista N de M»; controles centrados (detener queda en Inicio); portadas con marcador mientras cargan.
- Sin confirmar en la Ally.

## dev.173
- **La columna de música era una lista larga y tosca (`src/MusicColumn.tsx`, `src/mediaIcons.tsx`).** Cabecera fija con portada, avance y controles; pestañas «Pistas» y «Álbumes» (en rejilla de portadas); se abre en la pista que suena; izquierda/derecha saltan de 10 en 10 y las listas largas tienen bloques; selección fina y pista actual marcada; iconos de reproducción rellenos (también en el reproductor de Inicio).
- Sin confirmar en la Ally.

## dev.172
- **Columna de música (`src/MusicColumn.tsx`).** Al costado del panel: portada, artista, controles, lista de pistas y tus otras bandas sonoras. Se abre desde la portada del reproductor, una carátula o «Todas ›». Tocar una pista del álbum que suena salta a ella pulsando «siguiente/anterior» (Steam no ofrece otra cosa; apaga el aleatorio). Empezar otro álbum aún lleva a su página de Steam. Sin confirmar en la Ally.
- **Informe (`scripts/informe.sh`).** Incluye además Forgeinator, el vigilante, avisos de Decky, audio y arranques.

## dev.171
- **Al volver del escritorio, Decky no se cargaba y salía el QAM de Steam (`scripts/decky_guard.py`, `scripts/guardia.sh`).** Un servicio del sistema mira si en Modo Juego falta Decky dentro de Steam; si falta 45 s seguidos, lo reinicia sin dejar plugins duplicados. No actúa si no está seguro, si paraste Decky, ni más de 3 veces en 10 minutos. Se instala una vez con `scripts/guardia.sh instalar`.
- **Cambiar de canal y actualizar desde el panel no reiniciaban Decky (`main.py`).** El plugin no tiene permisos; ahora se lo pide al vigilante y, si no está instalado, lo dice.
- Sin confirmar en la Ally.

## 0.54.3 (30-nov): estable
Trae dev.170: añadir juegos a Steam sin lanzarlos (lo usa Forgeinator 3.27, «Añadir todos aquí»).
Sin confirmar en la Ally. Conocido: el cambio de canal y la actualización desde el panel no pueden reiniciar Decky; usa `./install.sh --latest` o `./canal.sh`.

## dev.170
- **Añadir juegos a Steam sin salir del modo juego (`py_modules/qam_link.py`, `src/link.ts`).** Operación `steam.add_shortcut`: crea el atajo o reutiliza el que haya y le pone el arte, sin lanzar nada. Los atajos que la app reconoce como suyos reciben también el arte nuevo al jugar. Sin confirmar en la Ally.
- **Detectado y sin arreglar:** el plugin corre sin permisos de administrador, así que el cambio de canal y la actualización desde el panel no pueden reiniciar Decky (`systemd-run`: «requires interactive authentication»).

## 0.54.2 (30-nov): estable
Reúne dev.164 a dev.169. Confirmado en la Ally: apariencia, avisos, panel a todo el alto en la TV, carátula de la música y recorrido del mando.
Sin confirmar: barra de acento unificada (dev.169) y cambio estable/dev desde el panel.

## dev.169
- **Apariencia repetía colores en dos filas (`src/QamAppearance.tsx`).** Ahora hay una sola fila de acento: el del tema y doce tonos; un color elegido antes se conserva.

## dev.168
- **La Tienda de apps ofrecía «Instalar QAM Rail dev.N» (`py_modules/qam_apps.py`).** Los zips del propio plugin, por traer un `.sh`, parecían apps; instalarlos desde ahí los habría puesto en la carpeta de apps. Un zip con `plugin.json` y sin `qam-app.json` ya no se ofrece.
- Revisión (30-nov): pestañas Plugins (22/22) y Steam (130/131), grupos plegados, Apariencia (47/47) y la columna de plugins (mismo alto que el panel).

## dev.167
- **«Sonido» decía «Auriculares» con la imagen y el sonido en la TV (`src/QamSections.tsx`).** Era la ruta que informa Panel de Control; la salida real ya la muestra «Suena por». Se quita el rótulo.
- Revisión del panel el 30-nov (en la TV, solo moviendo el foco): las 7 secciones se recorren enteras; las 81 llamadas de la interfaz tienen su método en el backend. No se pulsaron botones.

## dev.166
- **La carátula de la música tardaba mucho (`src/music.ts`).** El servidor antiguo de imágenes de Steam tardaba 22 s en responder (medido) y se probaba antes que otras direcciones. Ahora va al final y se recuerda la dirección que ya cargó.
- **En la TV la barra de iconos quedaba arriba (`src/Qam.tsx`).** Con el panel a todo el alto, los iconos van centrados. En la consola no cambia.
- Sin confirmar en la Ally.

## dev.165
- **En la TV el panel quedaba pequeño en la esquina (`src/panelSize.ts`, `src/Qam.tsx`).** Era el de la consola, de 404 de alto, en una interfaz de 1500×844. Con la imagen en la TV ahora ocupa todo el alto a la derecha (748 en esa tele); las columnas laterales lo siguen. En la consola no cambia. Sin confirmar en pantalla.

## dev.164
- **En temas claros no se leían los avisos del panel (`src/Qam.tsx`).** El aviso tenía fondo blanco fijo y texto blanco. Ahora es oscuro con texto blanco y borde del color de acento. Los iconos de «Más apps», «Tienda» y «Plugins» eran blancos sobre fondo claro; ahora usan el color del texto.
- **Instalar y actualizar no daban señal de avance (`src/Busy.tsx`).** Rueda y barra sin porcentaje mientras dura; quietas en ahorro o con «Sin animación».
- Sin confirmar en la Ally. Pendiente: en «Cristal» el texto sobre el acento contrasta poco (2,4:1) en fichas elegidas.

## 0.54.1 (30-nov): primera estable publicada de la serie 0.54
Reúne lo hecho en las `dev.N` de abajo. Lo más reciente:
- Reiniciar Decky ya no deja plugins duplicados ni agota la memoria (dev.160, confirmado en la Ally).
- Forgeinator puede crear y lanzar el atajo de Steam de cada juego (dev.162, confirmado en la Ally).
- Sin confirmar en la Ally: apariencia nueva (dev.161), cambio de canal desde el panel y perfiles de la TV tras estos cambios.

## dev.163
- **Limpieza: el acceso a juegos y atajos de Steam estaba repetido (`src/steam.ts`).** Crear el atajo, ponerle arte y lanzar un juego se escribían por separado en `qamApps.ts`, `link.ts`, `AppsPanel.tsx`, `QamSections.tsx` y `gameWatch.ts`, con sus tipos cada vez. Ahora hay un solo sitio. Sin cambio de comportamiento previsto (prueba de «Añadir a Steam» escrita antes del cambio); sin confirmar en la Ally.

## dev.162
- **Forgeinator no podía lanzar juegos desde el QAM (`py_modules/qam_link.py`, `src/link.ts`).** Pide por `qam-rail.sock` que se cree el atajo de Steam y se lance, y QAM Rail no tenía ese enlace (`sin_qam` en su registro). Ahora la copia activa abre el socket (solo el usuario), crea o reutiliza el atajo con su arte y lo lanza. Probado con el cliente de Forgeinator contra el servidor; sin confirmar en Steam.

## dev.161
- **Apariencia: color propio, tamaño y «Mi tema» (`src/QamAppearance.tsx`, `src/Qam.tsx`).** Doce tonos de acento además de los fijos; tamaño pequeño, normal o grande (escala solo el contenido, no el riel); y un tema propio con tono, intensidad y fondo claro u oscuro, con el contraste calculado. Se eligen con puntos y fichas, sin deslizadores, porque cada cambio vuelve a montar la sección.
- **Apariencia ordenada:** animación y tema de Panel de Control van plegados en «Avanzado», que se queda abierto al cambiar algo. «Modo eficiencia del tema» solo aparece si algún tema activo lo trae, y las descripciones de los temas ya no se cortan.
- «Rectas» y «Redondas» cambian también fichas y botones.
- Sin confirmar en la Ally. En particular, que los deslizadores sigan al dedo con el tamaño pequeño o grande.

## dev.160
- **Reiniciar Decky podía llenar la memoria y tumbar Game Mode (`main.py`, `install.sh`, `canal.sh`).** El servicio usa `KillMode=process`: los plugins anteriores podían seguir vivos y el nuevo Decky cargaba otra copia de todos (visto una vez el 30-nov). Ahora se para, se mata lo que quede en su cgroup y se arranca; el plugin lo lanza con `systemd-run` para no morir a la mitad. Sin confirmar en la Ally.

## dev.159
- **QAM no sabía que estabas en la TV (`src/display.ts`, `py_modules/qam_display.py`).** Se deducía del ancho, y la TV recibe 1920×1080, igual que la Ally. Ahora se pregunta al sistema qué salida está encendida.
- **FPS, refresco y VRR de la TV (`src/steamPerf.ts`).** Con la imagen fuera se usan los límites de la pantalla externa (15/30/60 en la tele medida, no 90 ni 120) y VRR se oculta si gamescope dice que no lo admite.
- **La TV guarda sus propios perfiles de pantalla** y un valor que no admite ya no se le escribe.
- **Brillo oculto** con la imagen solo en la TV, y **«Sonido» arriba y abierto** en Imagen y sonido.
- Comprobado en la Ally con la tele a 1920×1080 (30-nov): perfil «TV / 4K», FPS 15/30/60/sin límite, sin brillo ni VRR y «Sonido» arriba y abierto. Sin confirmar: que la tele guarde sus propios perfiles.

## dev.158
- **Al enviar un sticker o efecto se veía el texto de la orden (`src/chatEffects.tsx`).** Steam guarda «/sticker X» / «/roomeffect X» y lo convierte después; ahora se muestra ya convertido, y si Steam no anima tu propio efecto lo pone QAM (sin duplicar). Solo las cuentas que tienen esos artículos pueden enviarlos (Carlos, 29-nov). Sin confirmar en la Ally.

## dev.157
- **Efectos del chat (confeti, nieve, globos, fuegos…).** Antes salían como «✨ Efecto» sin animación. Ahora se muestran como en Steam («usó confeti» + «Repetir») y la animación la dibuja **el propio código de Steam** (`chat.m_chatRoomEffects`, `render()`) en una capa sobre los mensajes que no recibe toques. El mensaje es `[roomeffect type="…"]`; se envía con `/roomeffect <nombre>`. Confirmado en la Ally (29-nov).

## dev.156
- **Los stickers tardaban en aparecer (`src/bbcode.tsx`).** El servidor de imágenes usado redirigía a otro en cada petición: 5,5–7,7 s por sticker frente a 0,87 s en el directo (curl, 170 KB); dentro de Steam, sin caché, ~2,5 s frente a ~1,9 s. Ahora se pide al directo y se reserva su hueco mientras llega. El resto es la descarga (con la VPN en medio).
- **Chat: se volvía a ver casi vacío (`src/social.ts`).** Steam descarga el historial de memoria y QAM solo lo pedía una vez; ahora se vuelve a pedir (como mucho cada 10 s).
- **Chat: sin respuestas predeterminadas, y las acciones (voz, invitar, perfil) en la cabecera junto al nombre**, como en Steam. Confirmado en la Ally (29-nov): historial y cabecera bien; stickers visibles (Carlos dice «unos», sin aclarar si falta alguno).

## dev.155
- **Chat: botones inspirados en la interfaz nueva de Steam (`src/chatButtons.tsx`, `src/QamSocial.tsx`).** Misma columna, mismo tamaño: arriba tres botones cuadrados con icono (más/perfil, voz —globo con micrófono; rojo para colgar—, invitar si hay juego) en vez de fichas con texto; abajo el campo con borde de acento y enviar con el avión relleno. Vale también para el chat de grupo (compositor). Visto en maqueta; **sin confirmar en la Ally**.

## dev.154
- **Retirada la entrada rápida del teclado de dev.150.** Con ella la pantalla del teclado se quedaba pegada: en dos mediciones de dos, en la segunda vuelta rápida; con el modo normal, 5/5 en ambas. Causa probable (sin confirmar): anular las animaciones impide que Steam termine su transición de página. El teclado sigue tardando ~1,1 s en verse (116 ms DOM, 846 ms fundido de Steam, 966 ms overlay).

## dev.153
- **La pantalla del teclado podía quedarse pegada (`src/bigKeyboard.ts`).** En la Ally (29-nov 11:15) cerrar no hacía nada y «atrás» tampoco; solo salió navegando a la biblioteca. Se dio cuando la medición automática abrió el teclado encima del panel que Carlos estaba usando; causa probable (sin confirmar): dos entradas del teclado en el historial de Steam. Ahora un segundo cierre cierra aunque la animación ya se hubiera gastado, y si a los 1,5 s la página sigue, sale a la biblioteca (la app de delante no cambia). Sin confirmar en la Ally.
- `scripts/medir_teclado_tiempos.py` se detiene si hay otra cosa delante o el teclado no se cerró.

## dev.152
- **El botón QAM no mostraba el panel con el teclado grande abierto, y al cerrar el teclado Edge quedaba detrás del Vault (`src/bigKeyboard.ts`, `src/pilot.tsx`).** El panel sí se abría, oculto por el escudo del teclado; al irse el teclado, Steam volvía a su página anterior bajo el panel. Ahora se cierra primero el teclado y después se abre el panel. Sin confirmar en la Ally.

## dev.151
- **Steam quedaba tapando las apps tras abrir el QAM con el teclado abierto (`main.py`, `qam_event`).** El teclado soltaba la capa, pero su pantalla tardaba en irse; el vigilante la veía «sin overlay», la volvía a pedir a nombre del teclado y ya nadie la soltaba (timeline 11:04:25–11:05:30: `overlay.sigue` en cada cierre del panel). Ahora al desaparecer la pantalla del teclado se suelta siempre. Fallo anterior a dev.150. Sin confirmar en la Ally.
- **La entrada rápida de dev.150 queda apagada por defecto** hasta probarla con ese caso. Carlos vio el teclado aparecer bien con ella; no se llegó a medir.
- Sin explicar: la pantalla negra con el nombre de un juego al cerrar el panel en esa secuencia.

## dev.150
- **El teclado grande abre antes (`src/BigKeyboardPage.tsx`, `src/kbShield.ts`).** De 1184 ms hasta verse, unos 700 eran esperar el fundido con el que entra la ruta de Steam (medido con `scripts/medir_teclado_tiempos.py`). Ahora se anula ese fundido mientras está el teclado; lo de los lados lo sigue ocultando el escudo. `window.__qamRailKbFast = false` recupera lo anterior. **Sin confirmar en la Ally:** cuánto mejora y que no vuelva a asomar la pantalla de Steam sobre la app.

## dev.149
- **«Pantalla completa» del teclado no hacía nada en Firefox hasta cerrarlo (`py_modules/qam_pad.py`).** Las peticiones de pantalla completa solo se atendían con la app delante; con el teclado abierto quedaban en cola (pad.log 10:58:49, resueltas juntas al cerrar). Ahora se atienden también entonces. Sin confirmar en la Ally.
- Prueba de punta a punta de las funciones del teclado (`scripts/probar_teclado_todo.py`): Edge 52/53, Firefox 50/53.

## dev.148
- **Zoom + y Zoom − de la página «Más» no hacían nada (`main.py`, `desktop_key`).** Con Ctrl solo se aceptaban letras y números, así que `=` y `-` se rechazaban, y como no se daba motivo el teclado decía «sin respuesta» (8 casos en la Ally, 29-nov).
- **Botón «↑ Subir / ↓ Bajar» en el teclado grande**, para forzar la posición cuando la automática no conviene. Vale para esa apertura. Sin confirmar en la Ally.
- Confirmado en la Ally (29-nov): posición automática y teclado arriba (dev.146).

## dev.147
- **Scroll fino también en Firefox (`main.py`, `_scroll_gain`).** Medido en la Ally con `QAM_APP=org.mozilla.firefox scripts/medir_scroll.py`: 6 clics movían 443 px para 204 px de dedo (2,2×); la rueda fina baja a pasos de menos de 1 px y 120 unidades avanzan 73,8 px a escala 2,0. Medido solo a escala 2,0; para otras se supone proporcional. Sin confirmar en la mano.
- **Toque nativo en Firefox: no se activa.** `probar_toque_texto.py` acertó 21/42 (en Edge 40/48): con el toque nativo el cursor se quedaba en «texto» sobre zonas que no lo eran. La página sí se desplazaba. Pellizco sin medir.

## dev.146
- **El teclado grande ya no tapa el campo tocado.** Si tocas un texto de la mitad de abajo sale **arriba**; en la franja central sale **compacto** (teclas 6 px más bajas) hacia el lado contrario, dejando siempre unos 40 px. Desde el mando, dos dedos o gesto, abajo como siempre. Se descartó encoger la ventana como Android: gamescope centra las ventanas más bajas (visto por Carlos) y Edge no lleva solo el campo a la vista. El aviso `qam_kb` lleva ahora la altura del toque. Sin confirmar en la Ally, en especial que la interfaz de Steam no tape el borde de arriba.

## dev.145
- **Intro cierra el teclado grande (`src/QamKeyboard.tsx`), como al buscar en el móvil.** Tras buscar no se veía reacción y se pulsaba Intro varias veces (6 en 2 s en `nav-trace.log`). Se cierra cuando la tecla ya llegó a la app; si falla el envío sigue abierto con el aviso; Ctrl+Intro no cierra. Vale también para Start en el mando. Sin confirmar en la Ally.

## dev.144
- **Interruptor «Toque nativo» en navegadores Chromium (menú de la app; apagado por defecto).** gamescope entrega los dedos al navegador (`STEAM_TOUCH_CLICK_MODE=4`) y QAM deja de agarrar la pantalla: scroll, pellizco, inercia y pulsación larga los hace Edge. QAM sigue mirando los toques sin agarrar para abrir el teclado (medido con `scripts/probar_toque_texto.py`: 40/48; los fallos fueron 4 campos no detectados y 4 párrafos tomados por campo) y para dos dedos. Al salir de la app, abrir panel o teclado o descargar el plugin se repone el modo anterior. Los gestos de borde siguen, pero la app recibe también ese dedo. Confirmado en la Ally (29-nov): «todo bien»; queda un retraso percibido al pulsar Intro para buscar.
- **«Pantalla completa» pulsado solo no se guardaba (`main.py`, `desktop_opts`):** la condición solo miraba zoom y táctil.

## dev.143
- **Scroll con el dedo en Edge/Chromium: sigue al dedo y sin escalones (`py_modules/qam_pad.py`, `main.py`).** Medido en la Ally con `scripts/medir_scroll.py`: con la rueda por XTest, 204 px de dedo movían 900 px de página en 6 saltos de 150. Una rueda virtual de alta resolución (uinput) llega a Edge en pasos de ~4 px. El arrastre, dos dedos y la inercia la usan en las apps Chromium con ganancia 1/escala (1:1). Firefox, Stremio y demás siguen con clics (sin medir). El zoom con dos dedos y la rueda del mando no cambian. En `touch-scroll.json`: `"fine": false` vuelve a lo anterior y `"speed"` la acelera (0,3–4). **Sin confirmar en la Ally:** que el plugin pueda crear el dispositivo, la sensación, los menús y paneles laterales, y la inercia (no se ha reajustado).

## dev.142
- **El teclado grande no escribía en Edge (`main.py`, `_front_wid`).** QAM daba el foco a la primera ventana que tenía anotada de la app. En Edge esa podía no ser la visible (8 ventanas) o ya no existir; al enfocarla, el foco se quedaba en Steam y las teclas se perdían. Ahora usa la ventana que gamescope está dibujando (`GAMESCOPE_FOCUSED_WINDOW`). Medido en la Ally con `scripts/probar_teclado_app.py`: con la capa de Steam arriba, escribe solo si el foco va a la ventana visible. Confirmado en la Ally (29-nov): Edge escribe con el teclado grande.
- **`XGetInputFocus` sin tipos declarados (`py_modules/qam_pad.py`):** el puntero de la pantalla se truncaba y el proceso moría con SIGSEGV (visto al correr la prueba nueva).

## dev.141
- **El teclado grande no se abría al tocar un texto en Edge (`py_modules/qam_pad.py`).** Edge entrega el cursor sin nombre y dentro de un lienzo cuadrado (30×30 con la I de 12×27, grabado en la Ally). `looks_like_ibeam` exigía que el lienzo fuera más alto que ancho, así que lo rechazaba siempre. Ahora recorta al dibujo antes de mirar la forma. Pruebas con la I, la mano y la flecha reales de Edge. Confirmado en la Ally (29-nov): el teclado se abre al tocar.

## dev.140
- **Autoprueba del navegador: paso «mando en el navegador» (`qam_selftest.py`, `qam_selftest_page.py`).** Xbox Cloud Gaming y similares leen el control con `navigator.getGamepads()`, y no había forma de saber si Firefox lo ve en Game Mode. Casi al final de la prueba la página pide «Pulsa A en el mando» (12 s) y anota nombre del mando, si el mapeo es «standard», botones, ejes y qué llegó. Es el único paso que pide intervención. `scripts/probar_mando.py` corre solo ese paso (60 s). En la Ally (26-nov) la prueba completa dio 53/55 y este paso falló sin que QAM registrara pulsaciones en esos 12 s: no concluyente.

## dev.139
- **Tres textos partidos en Inicio (`src/Qam.tsx`, `src/QamSections.tsx`).** «Plugins para jugar» se partía porque el botón «Editar» ocupaba casi toda la fila: ahora va en una caja de 84 px. «Panel de Control» y «Volume Mixer» no cabían en fichas fijas de 84 px: las fichas de plugins reparten el ancho de la fila (hasta 108 px) con letra de 11 px; los nombres más largos siguen pudiendo usar 2 líneas. Sin confirmar en la Ally.

## dev.138
- **Modo juego: primero el juego (`src/Qam.tsx`, `src/QamTdp.tsx`, `src/QamSections.tsx`).** Capturas reales con un juego en marcha (26-nov):
  - **Inicio con juego:** «Abiertas ahora» y «Opciones de escritorio» ocupaban lo primero, antes del nombre del juego y de su potencia (que quedaba cortada). Ahora van **debajo** del contenido del juego; sin juego (o con el Inicio normal) siguen arriba.
  - **Energía con juego:** la tarjeta «Vatios sugeridos · Simple» (3 líneas de texto, selector y «Vatios automáticos») iba antes del deslizador de potencia y partía su título en 3 líneas. Ahora la potencia va primero y «Vatios sugeridos · <tipo>» es una fila plegable con el resumen («8 W · Ahorro»); dentro sigue todo igual.
  - «Sistema y versión» acorta su resumen («versión y ajustes») para que no se corte.
  - **Descartado tras mirarlo:** «ctrnative.sh» es el nombre real del juego (atajo no‑Steam), no un nombre de proceso; Firefox/Edge en Inicio y en Apps no son un duplicado (uno es lo abierto ahora, el otro el lanzador); «Pruebas y herramientas» ya está plegado. Sin confirmar en la Ally; el escalado, la nitidez y el color por juego están en Rendimiento y Pantalla (más abajo del primer pantallazo).

## dev.137
- **Cabeceras unificadas, «Versión instalada» con botones y etiquetas de apps sin cortar (`src/QamSections.tsx`, `src/uiKit.tsx`, `src/QamChannel.tsx`).**
  - **Cabeceras:** `Label` (p. ej. «Sistema») y `SectionLabel` pasan a la misma forma que el título de las tarjetas (12 px, negrita, espaciado de letras, mayúsculas/minúsculas según el tema con `labelCase()`); antes unas iban en mayúsculas y otras en frase.
  - **Versión instalada:** «Pasar a estable/desarrollo» es una ficha con icono; en la confirmación, «Sí, reiniciar» es el botón principal y «Cancelar» el de contorno (antes dos chips iguales).
  - **Cajón de apps:** el nombre bajo cada icono ocupa hasta 2 líneas con corte de palabra (antes «LetMeReShad…» se cortaba) y la app abierta lleva un punto verde sobre el icono en vez de «● » delante del nombre.
  - Sin confirmar en la Ally. No se agrupan las apps del cajón por categoría: esa agrupación ya existe en la pestaña «Steam» (apps del equipo) y el cajón es un lanzador de pocas apps; se retoma si crece.

## dev.136
- **Retoques tras ver dev.135 en la Ally (capturas reales con el tema Hooandee):**
  - **Filas plegables iguales que los accesos directos (`src/QamSections.tsx`):** «Sistema y versión» se partía en dos líneas y las filas plegables no se parecían a «Apariencia» o «Panel de Control». `Fold` ahora tiene el mismo alto (46 px), tipografía (14 px, una línea) y flecha que `Shortcut`; el resumen se recorta con «…» en vez de empujar el título.
  - **Botón de acción de las listas de Wi‑Fi y Bluetooth (`src/QamNetwork.tsx`):** «Conectar» pasa de texto suelto de acento a botón (pastilla con relleno de acento); «Desconectar» y el estado ocupado, pastilla neutra con contorno. Se distingue la acción principal de la secundaria.
  - **Preajuste de potencia «Equilibrado» → «Balance» (`tdpModel.ts`, `panelBridge.ts`, ayuda):** en la barra de potencia se veía «Equilibra… 15» recortado junto a Steam, Eco y Máx.
  - Visto en capturas: Inicio, Rendimiento, Imagen y sonido y Más ya con los grupos plegados (limpios). El texto inglés «MENU»/«BACK» de la barra inferior es de la leyenda de Steam, no nuestro. **Sin confirmar:** el aspecto del botón «Conectar» y del chip «Balance».

## dev.135
- **Secciones más limpias: lo menos usado va en grupos plegables (`src/QamSections.tsx`, `src/Qam.tsx`).** Mismo criterio que Inicio (dev.134), con el `Fold` de siempre (cerrado al abrir el panel):
  - **Rendimiento:** «Escalado» (escalador, filtro y nitidez; en el panel sin juego, el aviso «se ajusta por juego»). El límite de FPS y la potencia siguen a la vista.
  - **Imagen y sonido:** «Color y pantalla» (looks, modo noche, HDR) y «Sonido» (salida, mezcla, efectos); Brillo y Volumen siguen arriba.
  - **Más:** «Sistema y versión» (versión instalada, actualización, Ajustes de Steam, teclado, ayuda, QAM de Steam); Apariencia y Panel de Control siguen a la vista, y «Pruebas y herramientas» ya estaba plegado.
  - Las pruebas de humo (`tests/smoke.test.ts`) despliegan primero el grupo que comprueban. 473 pruebas TS. **Sin confirmar visualmente en la Ally**; ojo: la actualización disponible queda dentro de «Sistema y versión».

## dev.134
- **Inicio más limpio: los ajustes de escritorio van en una fila plegable (`src/QamOpenApps.tsx`).** Con apps abiertas, Inicio muestra solo «Abiertas ahora» y una fila «Opciones de escritorio · mando · táctil · gestos» (el `Fold` de siempre, cerrado por defecto); al tocarla se despliega la tarjeta con los interruptores, el selector de táctil, los gestos de borde y los botones Teclado/Reparar de dev.133. Se pliega de nuevo cada vez que se abre el panel. Visto en la maqueta; **sin confirmar en la Ally**.

## dev.133
- **Inicio: «Abiertas ahora» y «Apps de escritorio» rediseñados (`src/QamOpenApps.tsx`).**
  - Dos tarjetas en vez de una: «Abiertas ahora» con fichas de 92×96 px (icono de 56, punto verde de estado, nombre en negrita hasta 2 líneas) y «Apps de escritorio» con filas: interruptores «Mando como ratón», «Puntero Xbox», «Animación al volver» (cada uno con su nota), «Táctil en las apps» como selector de tres posiciones (No · Desplazar · Completo, antes un chip que ciclaba sin decir cuál venía), «Tocar un texto abre el teclado», «Gestos desde el borde» con la acción de cada borde en una rejilla de 2×2, y al pie «Teclado» y «Reparar» como botones con contorno. Se acabaron los textos cortados («Puntero Xbo…», «Táctil: compl…»).
  - Se quita `touchNext` (ya no se cicla). Maqueta: `scripts/menu_maqueta.sh` ahora también pinta `inicio.png`. **Sin confirmar en la Ally** (solo visto en la maqueta con la paleta por defecto); la navegación con la cruceta pasa a ser una sola columna de filas.

## dev.132
- **Rediseño del menú de opciones de cada app y deslizadores más gruesos (`src/QamDeskMenu.tsx`, `src/uiKit.tsx` nuevo, `src/ui.tsx`).**
  - **Menú de la app (mantener pulsado / X):** cabecera con icono grande, nombre y estado («Abierta», «Cerrada», «App de QAM»); un botón principal ancho de 54 px (Mostrar/Abrir) con acento; fichas apiladas de 76 px con icono para Minimizar, Cerrar y Forzar cierre (esta en tono rojo); en navegadores, «Tamaño de la interfaz al abrir» como selector segmentado y los interruptores «Táctil» y «Pantalla completa» con su nota; «Reiniciar para aplicar» como botón principal; pie con botones fantasma (Opciones, Agregar/Quitar de QAM, Volver) tras un separador. Antes eran fichas de 40 px apretadas sin jerarquía.
  - **Piezas nuevas (`uiKit.tsx`):** `Tile` (tonos principal/normal/peligro/fantasma, zonas de 48 px o más, estado pulsado y foco), `SectionLabel`, `StatusDot` y `withAlpha` (en `ui.tsx`: transparencia válida con cualquier formato de color del tema; `#rrggbb` + alfa fallaría con los temas que usan `rgba()`).
  - **Deslizadores (`XSlider`):** pista de 12 px (16 en los grandes) con sombra interior, relleno con brillo del acento, pulgar de 26 px con sombra y aro de acento al enfocar con el mando, zona de toque de 36 px. Antes pista de 8 px y pulgar de 18.
  - **Para verlo sin la Ally:** `scripts/menu_maqueta.sh` (renderiza los componentes reales con `@decky/ui` simulado y los pinta con Firefox headless; `tests/menuMaqueta.test.ts`). Visto en la maqueta con la paleta por defecto; **sin confirmar visualmente en la Ally** ni con otros temas (Hooandee, Cristal). 473 pruebas TS.

## dev.131
- **Cambiador visual de apps: gesto desde el borde de abajo (`src/switcher.ts`, `src/SwitcherPage.tsx`, `src/switcherModel.ts`, `main.py`).**
  - Nueva acción de borde `recents` («ver apps»), por defecto en el borde de abajo (los lados siguen saltando a la app anterior, arriba el QAM). Abre una ruta propia y transparente, con el mismo patrón que el teclado grande (escudo de lo que Steam pinta, espera al fundido, overlay de Steam con el motivo `cambiador`, salida animada, overlay abajo y luego atrás): fondo oscurecido sobre la app y una tarjeta por app abierta (icono y nombre; la de delante marcada «Abierta ahora») más «Steam». Tocar una tarjeta cambia con el overlay aún arriba (la app nueva se ve detrás) y cierra; tocar fuera o B cierra; el mando empieza en la primera que no es la actual.
  - Backend: `desktop_front` (qué app está delante), indicador `switcher` en la caja negra y en el táctil (con el cambiador abierto el toque es de Steam), evento `qam_switcher`. El ciclo del botón de cada borde en el cajón: Nada → QAM → Teclado → App anterior → Ver apps.
  - Gancho `window.__qamRailSw` (open/close/isOpen) para probarlo por CDP. 469 pruebas TS (modelo y ciclo de vida de la ruta) y todas las de Python.
  - **Sin confirmar en la Ally:** aspecto, que el overlay suba sin parpadeo sobre la app (mismo mecanismo que el teclado) y que tocar una tarjeta cambie sin saltos.

## dev.130
- **Pruebas de carreras del marcado de ventanas, con un Xvfb real y apps falsas (`tests/py/test_desk_tag_race.py`) + un hueco que encontraron.**
  - La prueba arranca un Xvfb, carga `Plugin` con `decky` simulado y lanza los vigilantes reales (`_desk_tag`, `_desk_reshow`) con ventanas falsas (WM_CLASS de Firefox, Edge con ventanas `crx__…`, Stremio, una app de clase desconocida) que aparecen a ritmos distintos. Comprueba: (1) Firefox y Edge a la vez, cada ventana con su dueño y la capa base sin saltos; (2) Stremio con el vigilante de Firefox vivo; (3) una ventana ya de otra app no se toca aunque la clase esté «contaminada»; (4) una clase desconocida la reclama el vigilante de la última app abierta; (5) «volver a mostrar» no se lleva ventanas ajenas. Se omite sin Xvfb/xprop/xwininfo. Autocomprobación: con `QAM_RACE_MUTANTE=1` (sin las protecciones de dev.127) falla y reproduce el fallo real (la ventana de Firefox con el `STEAM_GAME` de Edge).
  - **Hueco encontrado (escenario 4):** una ventana de clase que no es de ninguna app conocida se la llevaba el vigilante más viejo que siguiera vivo. Ahora `class_owner` distingue «mía / de otra / desconocida» y las desconocidas solo las reclama el vigilante de la última app abierta (los demás siguen mirando).

## dev.129
- **La gota de arriba y la de abajo se dibujaban a medias (`py_modules/qam_edgefx.py`).** Causa: para esos bordes las filas se calculaban con `bisect_right` mal usado (la mitad derecha de la campana salía vacía, sin suavizado). Ahora se dibuja como la del lado izquierdo y se traspone (abajo, con las filas al revés): misma forma y mismo suavizado en los cuatro bordes; 0,8 ms por fotograma. Prueba nueva: arriba/abajo son la traspuesta exacta de izquierda. Medido en la Ally con los gestos reales de dev.128: 13 gestos reconocidos, cambio de app en 75–128 ms (`edge.cambiado`).

## dev.128
- **Los gestos de borde ahora vienen encendidos y «cambiar app» funciona (`main.py`, `py_modules/qam_pad.py`, `py_modules/qam_edge.py`, `src/edgeGestures.ts`).**
  - **Por qué «no se ve ningún indicador» (medido el 25-nov 14:20):** `touch-scroll.json` tenía `"edges": {}` sin `"on"`, es decir, apagados (dev.125 los dejaba apagados por defecto y el ajuste solo aparece con el táctil encendido); además la acción «cambiar app» (`switcher`) estaba sin conectar, así que aunque se activaran no cambiaba nada. La gota SÍ se dibuja en la Ally: se probó con `EdgeFx` sobre gamescope real (`gamescopectl screenshot`: gota azul clara con la app visible alrededor, transparencia por píxel correcta).
  - **Cambios:** gestos encendidos salvo `{"edges": {"on": false}}` (el interruptor del cajón de apps sigue mandando); tabla por defecto: arriba QAM, izquierda y derecha **cambiar app**, abajo nada. `_edge_switch` elige la app de escritorio abierta más reciente que no es la de delante (MRU como Alt+Tab, se actualiza en cada `desktop_run`) y la muestra con el mismo camino que el cajón de apps; con una sola app abierta vuelve a Steam. Anota `edge.cambiar` y `edge.cambiado` (ms) en `timeline.log`. El ciclo del botón de cada borde en el cajón: Nada → QAM → Teclado → Cambiar app.
  - Sin confirmar con el dedo real: que el gesto se reconozca en cada app y cuánto tarda el cambio (`edge.cambiado`).

## dev.127
- **Cambiar de app volvía a la anterior: abrir Stremio se llevaba la ventana de Firefox (`main.py`, `py_modules/qam_desktop.py`).**
  - **Causa (medida el 25-nov 14:07 en `desktop-tag.log` y `timeline.log`):** el vigilante de marcado de Stremio tenía como «clases conocidas» `['Navigator','firefox']` y marcó la ventana `0x3400016` de Firefox con el `STEAM_GAME` de Stremio. Con dos vigilantes vivos a la vez (Firefox y Stremio, ~20 s) cada uno reafirmaba su app en la capa base cada ~3,5 s, y `GAMESCOPECTRL_BASELAYER_APPID` saltaba `[Firefox, Stremio]` ↔ `[Stremio, Firefox]` una vez por segundo (el `foco` del `estado` alternaba igual). Es lo que se veía como «cambia pero regresa a la anterior» y «tarda en cambiar».
  - **Arreglo:** una ventana que ya lleva el `STEAM_GAME` de otra app no se marca ni se aprende su clase (`foreign_tag`, también al «volver a mostrar»), y solo el vigilante de la última app abierta reafirma la capa base. Pruebas en `tests/py/test_desktop.py`.
  - **Segunda parte (14:14, ya con dev.127 instalada):** al abrir Edge y Firefox casi a la vez, el vigilante de Firefox (más viejo) marcó primero seis ventanas de Edge (`crx__…`, `www.youtube.com__tv`, clase `Microsoft-edge`) con el `STEAM_GAME` de Firefox: nadie las había marcado aún, así que la comprobación de «ya tiene dueño» no bastaba. Ahora tampoco se toca una ventana cuya **clase** es de otra app conocida (`belongs_elsewhere`: el último trozo de la clave —`edge`, `firefox`, `stremio`— aparece en la clase y no es el de esta app; las clases desconocidas, como las apps propias, siguen valiendo). Las ventanas ya mal marcadas se quedan así hasta cerrar la app.
  - Sin confirmar en el equipo: que cambiar entre Firefox, Edge y Stremio ya no salte. Esto no tiene que ver con los gestos de borde (el 25-nov seguía instalada dev.125 y `touch-scroll.json` no tenía `edges`: no había ningún gesto nuestro activo).

## dev.126
- **Indicador de los gestos de borde: una «gota» que se estira desde el borde siguiendo al dedo (`py_modules/qam_edgefx.py`, conectado en `qam_pad.py`).**
  - Mientras el dedo arrastra desde un borde, una ventana X propia (override-redirect, visual de 32 bits con transparencia por píxel, `STEAM_GAME` de la app de delante) dibuja una campana de color acento que crece con `edge.progress`, se ensancha al tirar, sigue al dedo con un poco de inercia, cambia a azul claro al pasar el umbral (`edge.commit`) y se encoge en ~110 ms al soltar o cancelar. Si la app cambia (el gesto surtió efecto) se quita de golpe.
  - Forma y píxeles son puros y se prueban (`tests/py/test_edgefx.py`); la parte X se probó en un Xvfb de pruebas (los cuatro bordes, sin cierres anómalos; captura vista). Un `XDestroyWindow` sin `argtypes` daba segfault y quedó corregido.
  - **Sin confirmar en la Ally:** que gamescope respete la transparencia por píxel (si no, se vería un rectángulo del tamaño de la ventana, 114×520 px), la fluidez a 60 Hz (cada fotograma manda ~240 KB por X) y el aspecto real. Es la «etapa 1» del plan C; la animación de agua del cambio de ventana (overlay de Steam) queda para después.

## dev.125
- **Gestos de borde en el táctil, apagados por defecto (`py_modules/qam_pad.py`, `main.py`, `tests/py/test_edge_pad.py`).**
  - Se conecta `qam_edge.EdgeRecognizer` a `PadRunner._touch_feed`: corre en paralelo al scroll con el dedo. Se activa con `edges: {"on": true, "table": {borde: acción}}` en `touch-scroll.json` (nuevo `pad_edges(on, table)` en `main.py`). Sin ese ajuste no cambia nada.
  - Si el dedo empieza en la franja de un borde (36 px), la rueda se retiene hasta saber si es gesto o scroll; al pasar 90 px no hay clic al soltar. Al confirmarse (`edge.swipe`) se avisa de la acción: `qam` abre el QAM (`qam_trans`/`qam_open`), `keyboard` el teclado grande (`qam_kb`); `switcher`, `back`, `home` y `notifications` solo se anotan en `pad.log` (sin conectar).
  - Tabla por defecto (propuesta, sin confirmar con Carlos): arriba QAM, abajo cambiador, izquierda atrás, derecha nada. Sin interfaz de ajustes todavía.
  - **Ajustes (`src/edgeGestures.ts`, `src/QamOpenApps.tsx`, `pad_edges` devuelve la tabla completa):** en el cajón de apps, bajo «Escritorio» y con el táctil encendido, fila «Gestos desde el borde» (interruptor) y, si está encendido, cuatro botones que ciclan Nada → QAM → Teclado por borde. Las acciones sin función (cambiar app, atrás, inicio, avisos) no se ofrecen; si el archivo trae una, se rotula «(sin función)». `tests/edgeGestures.test.ts`; 458 pruebas TS pasan.
  - **Sin confirmar en la Ally:** coste en la sensación del scroll (la retención solo afecta a dedos que empiezan en el borde), conflicto con la barra de Firefox arriba, y que `Navigation.OpenQuickAccessMenu` responda con el gesto real.

## dev.124
- **Teclado grande: franja de arriba y «el navegador desaparece un segundo» al abrir (`src/kbShield.ts`, `src/BigKeyboardPage.tsx`, `src/QamKeyboard.tsx`).**
  - **Franja transparente arriba (causa):** era la barra del reloj de Steam (`div` absoluto, 40 px, `z-index` 6000, «1:26 PM», batería, Wi‑Fi, avatar), que flota sobre cualquier ruta y oscurecía la barra del navegador. No recibe eventos, así que no se halla por punto: es hermana de la cadena de contenedores de la ruta.
  - **Navegador desaparece (causa, medida el 25-nov):** al subir el overlay, la ventana de Steam enseñaba durante ~0,5 s **su pantalla de inicio** (carátulas, leyenda, reloj) sobre Firefox, hasta acabar el fundido de la transición entre páginas; un experimento con la página de Steam ya transparente ANTES de subir el overlay no cambió la pantalla ni un fotograma (no es un fotograma retenido: es el DOM de la página anterior). Con la hoja de contacto de la salida de gamescope: Firefox → pantalla de inicio de Steam (~10 fotogramas a ~17 fps) → fundido → teclado. Ocultar los hermanos tras montar ya adelantó el regreso de Firefox unos 4 fotogramas.
  - **Arreglo:** en cuanto se monta la ruta, un escudo oculta (`visibility: hidden !important`) todo lo que Steam pinta a los lados de la cadena de la ruta (reloj, leyenda, avisos, página anterior), repasándolo cada 300 ms; se espera a que acabe el fundido de Steam (opacidad efectiva ≥ 0,99 en 3 lecturas, tope 900 ms); entonces sube el overlay; y solo 60 ms después entra el teclado con su animación (hasta entonces va oculto, clase `qk-pre`, para no gastarla sin verse). Al cerrar se devuelve todo. El respaldo del overlay pasa a 2 s. **Sin confirmar** en la Ally: que ya no se vea la pantalla de inicio (la espera añade ~0,1–0,4 s antes de que aparezca el teclado).
  - Pruebas nuevas: `tests/kbShield.test.ts` (qué se oculta y qué no, repaso, devolver valores propios, opacidad efectiva, espera con tope, lectura imposible, `setTimeout` estricto) y `tests/bigKeyboardPage.test.ts` (orden escudo → espera → overlay → entrada; cierre antes de acabar la espera). Mutación (subir el overlay sin esperar) hace fallar 2 pruebas. `bp_teclado.py`: comprueba que el reloj queda oculto; `mov_ok`, `fotogramas_malos` (umbral 0,02, calibrado: con la pantalla de inicio encima la zona de la app llegó a 0,067).
- **⚠ Incidente (25-nov 13:30): una grabación de la salida de gamescope por PipeWire tumbó gamescope** (SIGSEGV en `radv_handle_image_transition`, tras `pipewire: out of buffers`) y reinició la sesión de Game Mode; se cerró la app de delante y Decky no reinyectó el frontend. Causa más probable: las grabaciones que hice para medir la transición (no determinista: dos anteriores no fallaron). `scripts/bp_teclado.py --transicion` queda **bloqueado** salvo `QAM_PERMITIR_GRABAR_GAMESCOPE=1`; regla en `docs/capa-x.md`.

## dev.123
- **Teclado grande: transición sin «viaje entre capas», overlay con varios dueños y reparación automática.**
  - **Al abrir (causa medida en `timeline.log` del 25-nov, 12:59):** el overlay subía ANTES de que existiera la ruta del teclado (`overlay on` y luego `ui.kb.abre`); mientras la ruta se montaba, Steam enseñaba su propia pantalla y tapaba a Firefox, que reaparecía con el teclado («se desaparece Firefox y aparece luego con el teclado»). Ahora `openBigKeyboard` solo navega; el overlay lo sube la página **cuando ya está montada y con los fondos transparentes** (`kbPageReady`), con un respaldo a los 600 ms si la página no llega.
  - **Al cerrar:** primero baja el overlay (la app vuelve a verse) y DESPUÉS `NavigateBack`, para que la pantalla de Steam que aparece al volver atrás no se vea un instante sobre la app; si el backend tarda o falla, se vuelve atrás a los 400 ms (una sola vez).
  - **Dos dueños del overlay (causa, `timeline.log` 13:01):** con el teclado abierto se abrió y cerró el panel y **el cierre del panel bajó el overlay del teclado** (`teclado_sin_overlay`: teclado abierto pero detrás de la app, sin poder tocarlo). `desktop_overlay` lleva ahora un conjunto de dueños (`panel`, `teclado`): solo baja cuando se va el último (`overlay.sigue` en la línea de tiempo cuando se salta). `descarga` lo limpia todo. Prueba: `tests/py/test_overlay_owners.py`.
  - **Reparación automática:** si el vigilante ve `teclado_sin_overlay` (2 s), vuelve a subir el overlay (`reparacion: overlay subido para el teclado`).
  - **«Cerré el teclado y al volver a tocar ya no escribe» (sin reproducir):** con Firefox cerrado no pude repetirlo; las teclas que salían llegaban a la ventana correcta (`ok=True`, foco en la app) en todo `desktop-tag.log`. Con dev.120 cerrar con B o ✕ dejaba el teclado «cerrando» para siempre (el error de `setTimeout` saltaba dentro del evento) con el overlay arriba y el toque yendo a Steam, lo que encaja con el síntoma; dev.122 lo arregla. **Sin confirmar** con dev.123: repetir «tocar la barra, abrir el teclado, escribir, cerrar» tres veces (`python3 scripts/bp_teclado.py` comprueba el ciclo sin escribir en la app).
  - **Pruebas:** `tests/bigKeyboard.test.ts` reescrito (orden: ruta → overlay al estar lista; cierre: overlay → atrás; respaldo de 600 ms; fallo del backend), `tests/bigKeyboardPage.test.ts` (la página sube el overlay una vez con los fondos transparentes; la ruta vieja no lo sube). Una mutación del orden de cierre hace fallar 2 pruebas.
- **`scripts/capax.py`: capturas de la capa X (compuesto, gamescope, Steam, ventana, lista).** Comprobado en el equipo: `gamescopectl screenshot` no incluye la interfaz de Steam aunque el overlay esté arriba, así que el modo por defecto superpone la interfaz de Steam (CDP con fondo transparente) sobre la captura de gamescope. Documentado en `docs/capa-x.md` y `AGENTS.md`. Pruebas: `tests/py/test_capax.py`.

## dev.122
- **El teclado grande no se podía cerrar (`src/kbModel.ts` `createCloser`).** Causa (medida en la Ally con dev.120 por CDP: `close()` dejaba `.qk-wrap.qk-out` y `isOpen()` en true, overlay en 1): el temporizador por defecto se llamaba como método de otro objeto (`timers.set(finish, ms)`), y en el navegador de Steam `setTimeout` lanza **«Illegal invocation»** si su `this` no es `window`. Node no lo hace, por eso las 414 pruebas de dev.120/121 pasaban. La excepción llegaba después de marcar «cerrando», así que cada cierre posterior se ignoraba y la animación de salida se quedaba a medias con el overlay arriba (la app de escritorio oculta). Arreglo: funciones flecha como temporizador por defecto, y si `set` falla se cierra al momento en vez de quedarse a medias. Prueba nueva que sustituye `setTimeout` por uno que lanza «Illegal invocation» fuera de `window` (falla con el código de dev.121 y pasa con el nuevo; comprobado por mutación). **dev.120 y dev.121 tienen este fallo: instala dev.122.** Recuperación en el equipo (hecha por CDP): `DFL.Navigation.NavigateBack()` desmonta la ruta y baja el overlay por el camino de «ruta desaparecida» (confirmado en el equipo real).

## dev.121
- **Teclado grande: la cruceta ya va por filas y columnas, y llega hasta el borde de abajo (`src/QamKeyboard.tsx`, `src/kbFooter.ts`, `src/BigKeyboardPage.tsx`).**
  - **Cruceta (causa medida en la Ally con dev.120 y `bp_nav`):** Abajo movía el foco a la tecla de la **derecha** (g→h→j→k→l→ñ), Arriba a la de la izquierda y Derecha/Izquierda no hacían nada. Causa: las filas eran `div` sueltos y Steam solo entiende filas y columnas si son `Focusable` con `flow-children`. Ahora el teclado es una columna de filas (`flow-children="column"` > `"row"`), con `navEntryPreferPosition` MAINTAIN_X para que Abajo/Arriba mantengan la columna. **Sin confirmar** en la Ally con la versión nueva (`bp_teclado.py` recorre 17 movimientos y comprueba fila y columna de cada uno).
  - **Margen inferior (causa):** la leyenda de Steam (MENU/BORRAR/ESPACIO/INTRO/SELECT/CERRAR TECLADO, 42 px, `z-index` 7000, absoluta y pegada abajo) flota sobre cualquier ruta y se generaba con las descripciones de acción del propio teclado, así que se dejaban 68 px de margen. Ahora se **oculta mientras el teclado está abierto** (`kbFooter.ts`: se reconoce por lo que es —absoluta, pegada abajo, ancha y baja—, no por su clase con hash, y se repasa cada 400 ms por si Steam la repinta) y se **devuelve al cerrar**; su leyenda (X Borrar, Y Espacio, ☰ Intro, B Cerrar, con los colores de los botones) va dentro de la barra del teclado. Si la leyenda no se pudiera ocultar, se reserva su alto (como máximo 72 px) para no tapar la barra espaciadora.
  - Pruebas: `tests/kbFooter.test.ts` (reconocimiento, ocultar/devolver, repintado, desaparición, no ocultable), `tests/qamKeyboardView.test.ts` (estructura de navegación en las 3 páginas, cada tecla cuelga de su fila, leyenda), `tests/bigKeyboardPage.test.ts` (leyenda oculta y devuelta, sin margen inferior), `tests/py/test_bp_teclado.py` (`mov_ok`: Abajo = fila siguiente en la misma columna, etc.).
  - `scripts/bp_teclado.py`: ahora busca el gancho en `SharedJSContext` (el código del plugin corre ahí; antes decía «no está el gancho» aunque dev.120 estaba instalada) y mide en «Steam Big Picture Mode»; añade margen inferior, leyenda y cruceta.

## dev.120
- **Teclado grande rediseñado, con animaciones, modelo puro y pruebas (`src/kbModel.ts`, `src/kbStyle.ts`, `src/QamKeyboard.tsx`, `src/BigKeyboardPage.tsx`, `src/bigKeyboard.ts`).** Causa de que se viera «feo» (visto en el código y en la captura de la maqueta): eran chips genéricos de 40 px con letra de 12–16 px, las acciones iguales que las letras, sin relieve, y la fila de abajo no coincidía con las de encima (123, Más, Espacio… con bordes en medio de las teclas).
  - **Diseño:** teclas con relieve (borde inferior y brillo), letra de 20 px, teclas de función más oscuras, Mayús/Ctrl con relleno de acento al estar activas, **Intro como única tecla de acento**, anillo de foco grueso con escala y halo para el mando, vista previa con cursor parpadeante y color de acento, «✕ Cerrar» integrado. Colores desde la paleta/tema del panel (variables `--qk-*`), no fijos. Altura 38 px por tecla (con 44 ocupaba el 61 % de la pantalla; ahora ~52 %).
  - **Alineación:** rejilla CSS de 40 pistas (cada tecla un múltiplo de 0,25 columna): todas las filas llenan el mismo ancho y cada corte de la fila de abajo cae en una línea de las letras (`123` bajo `⇧`, `Más` bajo `z`, `,` bajo `x`, `Espacio` de `c` a `n`, `.` bajo `m`, `Intro` bajo `⌫`).
  - **Páginas:** letras, `123` (símbolos, con ¿ ¡) y `Más` (Esc, Tab, Ctrl, AltGr, flechas, Supr, atajos, Inicio/Fin/Re Pág/Av Pág, pantalla completa F11 y zoom −/+/100 %) tienen **siempre 5 filas**: el teclado no cambia de altura ni salta al cambiar de página (antes «Más» añadía filas).
  - **Animaciones:** entrada (sube y se aclara, 230 ms, con las filas escalonadas 26 ms), cambio de página (150 ms), rebote al pulsar, y **salida** (baja y se funde, 170 ms) antes de cerrar la ruta. Cerrar con B, ✕ o Steam+Y pasa por la salida; se cierra **una sola vez** aunque se pida dos (`createCloser`); si Steam desmonta la ruta por su cuenta, el overlay baja y no se vuelve atrás (antes se hacía `NavigateBack` aunque Steam ya estuviera en otra página). Sin animaciones con fx «no».
  - **Modelo puro:** `buildPage(página, estado)` da las filas y `press(estado, tecla)` el estado siguiente y lo que se manda; Mayús una letra, doble toque = Bloq, Ctrl/AltGr pegajosos de una vez, mando (LT/RT/L3/LB/RB). La interfaz solo dibuja.
  - **Pruebas (nuevas, 414):** `tests/kbModel.test.ts` (rejilla alineada en las 3 páginas, ids únicos, etiquetas que caben, secuencias de pulsaciones, mando, cierre con temporizadores falsos), `tests/qamKeyboardView.test.ts` (teclado montado: qué se dibuja, qué se manda, errores del backend, pulsar muy seguido, mando con dedupe de 60 ms, repetición de ⌫), `tests/bigKeyboardPage.test.ts` (cierre animado una sola vez, ruta vieja, desmontaje inesperado, abrir/cerrar 3 veces), `tests/kbStyle.test.ts`, `tests/kbMaqueta.test.ts`. Una mutación a propósito (⌫ de 2 columnas en vez de 1,5) hizo fallar 3 pruebas.
  - **En la Ally:** `scripts/bp_teclado.py [--captura]` abre el teclado por CDP con el gancho `window.__qamRailKb` en modo prueba (no escribe en la app) y comprueba tiempo de aparición, tamaño, teclas tocables (≥ 34×40 px CSS), alineación, foco inicial, pulsaciones, páginas, animación de salida y overlay a 0. `scripts/kb_maqueta.sh` pinta el teclado con Firefox headless sin instalar nada.
  - **Sin confirmar en la Ally:** el aspecto real con el tema activo (la maqueta usa una paleta de ejemplo), que ↑/↓ de la cruceta bajen recto, la fluidez de las animaciones y cuánto tarda en cerrarse con Steam. Quitado: `padAction`, `MAIN_LAYOUT` de dev.119 y la tecla Bloq propia (Bloq = doble toque en ⇧ o L3). Pendiente: acentos al mantener pulsada una letra, sugerencias de texto.

## dev.119
- **Teclado grande en rejilla de 10 columnas, estilo teclado de Xbox (`src/keyboardLayout.ts` `MAIN_LAYOUT`/`SYMBOL_LAYOUT`, `src/QamKeyboard.tsx`).** Causa (del código; plan de dev.88 «filas alineadas en vertical»): las filas eran escalonadas y de anchos distintos (13, 11, 10 y 10 teclas más huecos y teclas anchas, 15 unidades), así que con la cruceta ↑/↓ no subían ni bajaban recto y el teclado ocupaba cinco filas con Bloq, Ctrl, AltGr y flechas siempre a la vista. Ahora: dígitos, `qwertyuiop`, `asdfghjklñ` y `⇧ zxcvbnm ⌫` suman exactamente 10 columnas; la fila de abajo es `123 · Más · , · Espacio · . · Intro`; la página de símbolos (RT) también son 10 columnas, con ¿ y ¡ (la coma y el punto pasan a la página de letras). Mayús funciona como en el móvil: un toque = una letra, un segundo toque = Bloq Mayús (⇪), otro lo apaga; L3 sigue alternando Bloq y LT Mayús. Tab, Ctrl, AltGr, las cuatro flechas y los atajos van en «Más» (LB/RB siguen moviendo el cursor; X borra, Y espacio, Start Intro, B cierra). Se quitaron el hueco de escalón y la tecla Bloq propia. La disposición es un dato y una prueba comprueba que cada fila suma 10 (`tests/qamKeyboard.test.ts`). **Sin confirmar** en la Ally (falta instalar y capturar): aspecto con el dedo, que ↑/↓ de la cruceta bajen recto de verdad, y que el alto total del teclado se reduzca. Pendiente del plan de dev.88: acentos al mantener pulsada una letra, sugerencias de texto.

## dev.118
- **La animación al volver de QAM a la app (la ventana crecía del 78 % al 100 % en ~0,2 s) queda apagada por defecto (`main.py`: `_anim_enabled`).** Causa de que molestara: cada paso redimensiona la ventana de Firefox/Edge, que recomponen la página (tirón), y ya había dado una caída de Steam (dev.35) y Chromium encogido en la esquina (dev.4x, parche de 2 px). Probado el 25-nov en la Ally: `_NET_WM_WINDOW_OPACITY` en la ventana de Firefox no cambia lo que dibuja gamescope (el píxel del fondo es idéntico con y sin ella), así que un fundido por ahí no es posible; `GAMESCOPE_BLUR_MODE` está en 0 y `gamescopectl screenshot` no mostró el panel, así que el desenfoque nativo no se pudo evaluar. Efecto: al cerrar el panel la app reaparece a pantalla completa de golpe, sin redimensionar (corte limpio) y, de paso, cerrar se salta abrir una conexión a X y encoger la ventana. Quien tenga el interruptor «Animación» encendido (`desktop-anim.json`) lo conserva; la chip sigue en «Inicio». **Sin confirmar** en la Ally: que el corte se vea bien; ideas si falta suavidad: salida animada del propio panel antes de bajar el overlay (suma ~150 ms) o probar `GAMESCOPE_BLUR_MODE`.

## dev.117
- **Abrir el panel con una app de escritorio delante sube el overlay más rápido (`main.py`: `desktop_overlay`, `_set_overlay_x`).** Medido en la Ally con dev.116 (`timeline.log`, evento `overlay`, 25-nov, Firefox delante): subir el overlay tardaba 66–107 ms (mediana ~86) y bajarlo 14–35 ms. Hasta que sube, el panel ya está dibujado pero detrás de Firefox. Causa de la diferencia: al subir se consultaba `desktop_running()` (systemd + flatpak; el registro ya marcaba hasta 321 ms «lento») y en ambos sentidos se lanzaba un proceso `xprop`. Arreglo: (1) si `_claims` ya dice que hay una app marcada delante no se consulta nada (se conserva la consulta como respaldo si `_claims` está vacío); (2) `STEAM_OVERLAY` se escribe por Xlib sobre la conexión ya abierta (`XOut.set_cardinal`) y se relee; si no queda escrita se usa `xprop` como antes. Se espera pasar de ~86 ms a pocos ms al subir y ~25 ms menos al bajar. **Sin confirmar** en la Ally: compara el campo `ms` de los eventos `overlay` de `timeline.log` antes y después. No toca la animación al volver a la app (218 ms, interruptor «Animación») ni el cierre del teclado grande (445 ms en dev.86: parece ser la transición de página de Steam; sin medir de nuevo).

## dev.116
- **Los menús de las apps de escritorio (☰ y listas de Firefox) vuelven a verse siempre (`py_modules/qam_fswatch.py`, `PadRunner._tag_popups`, `XOut.set_cardinal`).** Causa (medida en la Ally el 25-nov con Firefox y `gamescopectl screenshot`): gamescope solo dibuja ventanas con `STEAM_GAME`, y `_desk_tag` las pone solo durante ~20 s tras abrir la app. El menú de ☰ es una ventana aparte (override-redirect, 754×1018) que Firefox crea y pinta (16 colores, 10 de 10 veces, con la página inicial y con una página cargada), pero sin `STEAM_GAME` gamescope no la compone: en la captura el botón salía pulsado y sin menú. Con `STEAM_GAME` puesto a mano al menú abierto, el menú aparecía entero. Efecto: «abre solo al principio y luego no responde» era esto (después de los ~20 s). Arreglo: `FsWatch` avisa de cada ventana override-redirect que se mapea y, si la app nuestra que gamescope muestra (`GAMESCOPE_FOCUSED_APP`) está en las nuestras y el menú no tiene `STEAM_GAME`, se le escribe el de esa app (Xlib, sin lanzar `xprop`). Con el panel abierto no se toca. Solo menús override-redirect; los diálogos normales (ventanas con marco) abiertos después de los 20 s siguen sin etiquetar. Pruebas: `tests/py/test_fswatch.py` (puro e Xvfb). **Sin confirmar** en la Ally con la versión instalada: tocar ☰ varias veces con una página cargada y comparar con `gamescopectl screenshot`.

## dev.115
- **Diseño de «Inicio» (Escritorio): las 4 fichas de estado pasan a interruptores (`Chip toggle` en `src/ui.tsx`, aplicado en `src/QamOpenApps.tsx`).** Causa (visto en capturas de dev.114): «Mando: ratón», «Puntero Xbox», «Animación» y «Táctil» salían con el mismo relleno naranja que una acción y se confundían con «Teclado» y «Reparar»; el estado se distinguía solo por el color. Efecto: encendido = aro de acento + ✓ sobre el fondo normal; apagado = ficha neutra; el relleno de acento queda para acciones y elecciones (perfiles, segmentos). `aria-pressed` en los interruptores. Usa el acento del tema / Panel de Control (`COLORS.accent`) y las variables `--qr-*`: no se añaden colores. La ficha normal (`active` sin `toggle`) no cambia.
- **Sin confirmar visualmente** en la Ally (falta instalar y capturar): contraste del ✓ y del aro con otros acentos de Panel de Control, y que el texto no salte al aparecer el ✓. Pruebas: `tests/chipToggle.test.ts`.

## dev.114
- **Brillo y Volumen, una barra por fila (`src/QamHome.tsx` ×2 y `src/Qam.tsx`, sección Imagen y sonido).** Causa (medida en la Ally con dev.113): con las dos barras en la misma fila, Izquierda/Derecha sobre una barra cambian su valor (`onBodyDir` no las usa para moverse), así que no había ningún camino del mando de «Brillo» a «Volumen»: era el único control de «Inicio» sin visitar (34 de 35). Efecto: Arriba/Abajo van de una a otra como en el resto del panel; ocupa una fila más de alto (≈63 px) en «Inicio», «Inicio con juego» e «Imagen y sonido». Sin confirmar en la Ally; prueba de geometría en `tests/barsRows.test.ts`.
- **`scripts/bp_recorrido.py --pestana=Plugins|Steam`:** entra en esa pestaña de «Apps» (click en el chip) y vuelve a «Apps» al terminar. Medido en dev.113 (una pasada): pestaña **Plugins** 20 de 20 nodos, sin nodos sin salida (9 «sin vuelta», del modelo de filas); pestaña **Steam** (inventario de apps de escritorio, 119 apps, 7261 px de alto): 81 de 130 en 400 pasos (el tope de la herramienta; los 49 restantes son el final alfabético, no un corte), sin nodos sin salida. No se pulsó A sobre apps ni plugins.
- **Observación (sin tocar):** recorrer 119 apps con Abajo son 119 pulsaciones; no hay salto por páginas ni por letra con el mando.

## dev.113
- **Los deslizadores (`XSlider`) y la barra de TDP (`PowerBar`) pasan a ser enfocables (`noActivate` en `src/ui.tsx`, `onActivate` en ambos).** Causa (comprobada en la Ally con `bp_nav` y medidas en vivo, 25-nov): Steam solo da `tabindex` y mete en su árbol de navegación a un `Focusable` con manejador de activación. Los segmentos lo tienen (`tabindex=0`, enfocables); `XSlider` y `PowerBar` no (`tabindex` nulo, `focus()` no cambia `activeElement`). Efectos medidos: con el mando no se podía entrar en Brillo, Volumen, Calidez, Refuerzo, micrófono ni la barra de TDP (el log `foco.jsonl` mostraba «Escritorio ↓ → (sin texto)» sin que el foco llegara); desde una ficha (`DialogButton`) Steam resuelve Arriba/Abajo por su cuenta y se salta lo no enfocable («Steam 10» ↑ iba a «Escritorio», «Eco 7» ↓ iba a «Wi‑Fi»); por eso «Inicio» quedaba partido en dos mitades. El modelo de filas (`listTarget`) con las medidas reales sí pasa por las barras: fijado en `tests/barsRows.test.ts`.
- Con `tabindex=0` puesto a mano en el DOM la barra ya recibía el foco desde «Escritorio» ↓ y salía a «Eco 7»; falta medir el arreglo real. **Sin confirmar:** que Steam lo registre en su árbol con solo `onActivate` (si «Steam 10» ↑ sigue saltándose la barra, habrá que revisar qué más pide Steam). A (confirmar) sobre una barra no hace nada; Izquierda/Derecha siguen cambiando el valor, y se salta eso en `bp_recorrido.py`.
- **Medido en la Ally (dev.113 instalada, una pasada con `bp_recorrido.py` desde arriba, sin atajos):** «Inicio» pasa de 10 a **34 de 35 nodos**; «Escritorio» ↓ → barra de TDP → «Eco 7» y «Brillo» ↑ → «Steam 10» ya funcionan. Falta solo «Volumen» (comparte fila con «Brillo»; ver dev.114). También lo notó Carlos probando a mano: «ya va mejor».
- Pruebas: `tests/hDirBridge.test.ts` (A no cambia el valor; falla sin el arreglo) y `tests/barsRows.test.ts`.

## dev.112
- **Controles de valor (`data-qr-h`: deslizadores, segmentos, TDP) reenvían Arriba/Abajo al modelo de filas del panel (`passVertical` en `src/ui.tsx`, registrado desde `src/Qam.tsx`).** Causa (deducida, sin confirmar): en el recorrido con `recorrido.py` (teclas por CDP, 25-nov) «Escritorio Multimedia», el segmento de hercios de Rendimiento y el primer segmento de Imagen y sonido no dejaban salir con Arriba ni Abajo; se quedaban sin visitar 24 de 35 controles de Inicio, 9 de 12 de Rendimiento y 11 de 12 de Imagen y sonido. Hipótesis: su `onGamepadDirection` propio consume las cuatro direcciones y `onBodyDir` no las recibe. Efecto esperado: Izquierda/Derecha siguen cambiando el valor; Arriba/Abajo se mueven como en cualquier otro control. Si además la dirección burbujeara hasta el panel, `stopPropagation` evita procesarla dos veces.
- **Medido en la Ally con `scripts/bp_recorrido.py` (una pasada, teclas por CDP, sin repetir):** Rendimiento 2 → 9 nodos de 12; Imagen y sonido 1 → 7 de 12 (los segmentos ya se recorren en ambos sentidos); Inicio: «Escritorio Multimedia» ↑ vuelve a «Tocar un texto» (antes sin vuelta). Apps 16/16 y Social 8/8 sin cambio.
- **Sigue sin resolver:** los deslizadores (`XSlider` Brillo, Volumen, Calidez, Refuerzo, micrófono) y la barra de TDP no se alcanzan con Arriba/Abajo en ninguna sección: desde «Nativo» ↑ no se mueve aunque la fila Brillo/Volumen está justo encima, y «Escritorio Multimedia» ↓ sigue sin destino. Por eso Inicio sigue en 10 de 35 nodos. Descartado: no es un fallo de lectura del foco (`.gpfocus` y `activeElement` coinciden). Causa sin determinar; pista: `listTarget`/`items()` en `src/nav.ts` con los elementos ocultos de otras secciones, que siguen en el DOM del cuerpo.
- **Sin confirmar con el mando real** que el bloqueo exista fuera de las teclas por CDP. Pruebas nuevas: `tests/hDirBridge.test.ts`. Herramienta nueva: `scripts/bp_recorrido.py` (recorre las secciones con la cruceta, salta Izquierda/Derecha sobre controles de valor).

## dev.111
- **Experimento: fichas del escritorio («Mando», «Puntero Xbox», «Animación», «Táctil», «Teclado», «Reparar») en una sola rejilla de 3 columnas (`src/QamOpenApps.tsx`).** Causa (deducida del código, sin confirmar): cada fila era un `Row` aparte y Steam elige a qué hijo entra desde otra fila con su propia regla, no por columna; el grafo de dev.110 (`grafo --pasos=80`) dio 9 aristas sin vuelta y 1 nodo sin salida («Escritorio Multimedia»). Efecto esperado: Arriba/Abajo conservan la columna. **Sin confirmar:** que Steam acepte `flow-children="grid"` (el código solo usaba `row`/`column`); se mide con `qam abrir` + `grafo --pasos=80` contra `~/qam-grafo/20261125-104526-grafo.json`. **Medido en la Ally (una sola pasada, sin repetir):** aristas sin vuelta 9 → 5, mismos 10 nodos y 24 aristas; Steam aceptó la rejilla y las fichas conservan su columna entre filas (arreglados: «Puntero Xbox»↓«Táctil», «Teclado»↑«Puntero Xbox», «Mando»↓«Teclado», «Reparar»↑«Mando»). Siguen igual: «Firefox»↓«Mando» y «Puntero»/«Animación»↑«Firefox» (2 tarjetas sobre 3 columnas), «Teclado»↓«Tocar un texto» y ↓«Escritorio Multimedia», y «Escritorio Multimedia» sin salida (¿borde natural?). Sin confirmar que se repita en otra pasada.

## dev.110
- **Registro de foco con el mando, siempre activo (`src/focusLog.ts`, `py_modules/qam_focus.py`).** Cada vez que usas el panel se anota, dentro de los manejadores que ya existen (sin sondeos ni observadores, así que casi no gasta CPU): cada movimiento de la cruceta (de qué control a cuál y hacia dónde, o «sin destino» si no hubo), los cambios de sección y los toques con el dedo. Una sesión por apertura; se manda al backend al cerrar, al ocultarse la ventana y cada minuto, y se guarda en `foco.jsonl` (1 MB, rota). Sirve para encontrar trampas de foco y controles que solo se usan con el dedo (los que el mando nunca alcanzó).
- **Privacidad:** solo etiquetas de controles (24 letras) y su ruta en el DOM; nunca lo que escribes. Las secciones Social y Apps se anotan como «(lista)» (nombres de amigos y de apps). Se apaga creando `foco-off` en `~/homebrew/settings/qam-rail-dev/`.
- **Lectura:** `python3 ~/homebrew/plugins/qam-rail-dev/foco.py` (también en `informe.sh`): imprime dónde la cruceta no tuvo destino y qué controles se tocaron con el dedo pero a los que el mando nunca llegó. Backend: `focus_log` y `focus_summary` en `main.py`. Pruebas: `tests/focusLog.test.ts` y `tests/py/test_focus.py`.
- **Sin confirmar en la Ally:** que el manejador `onBodyDir` reciba todos los movimientos de la cruceta (el riel y las columnas laterales tienen su propia navegación y no se registran todavía) y cuánto pesa en CPU.
- `package.sh` ahora empaqueta también `navtest.py` y `foco.py`.

## dev.109
- **Zonas táctiles de 40 px en controles pequeños, sin mover el diseño** (hallazgo de `captura.py --desborde` sobre dev.106): el «?» de ayuda de cada tarjeta (22 px; el círculo no cambia, la zona de toque es un contenedor de 40 px con margen negativo), los interruptores «Encendido/Apagado» de Wi‑Fi y Bluetooth (28 px), el enlace «Todas ›» de Inicio (20 px) y el de «Emparejar otro ›»/«Otras redes ›» (hasta 40 px). El selector de estado de Amigos («En línea», 26 px) sí crece visualmente a 40 px de alto, con margen negativo para no empujar a los vecinos.
- **`captura.py --recorrido --alcance`:** en cada sección lista los controles del panel que se tocan pero no son una parada del mando (ni son un elemento enfocable propio). Calibrada en la Ally (25-nov, sobre dev.108): sin sus excepciones solo salen los «?» de ayuda (el mando usa Y); con ellas, las 7 secciones salen limpias, riel incluido. Límite: comprueba que cada control es una parada de foco, NO que la cruceta llegue hasta ella en el recorrido espacial (eso lo decide Steam), ni cubre menús, hojas, columna de plugin ni teclado grande.
- **`scripts/navtest.py watch [s]`: grabadora de foco del mando** (cero imágenes, solo lectura, no envía teclas). Mientras recorres el panel con la cruceta lee cada 0,15 s qué control tiene el foco y, al terminar, informa por sección cuántas paradas visitaste y cuáles no, y los saltos de foco raros (>300 px dentro de una sección). Lógica pura probada en `tests/py/test_navtest.py`. Probado en la Ally (25-nov): detecta 33 paradas en Inicio (riel incluido). Descartado: enviar flechas por CEF (`Input.dispatchKeyEvent`) no mueve el foco de Steam (sin foco `.gpfocus` antes ni después). Pendiente y sin confirmar: un recorrido real completo; un mando virtual por `/dev/uinput` automatizaría la prueba, pero crea un dispositivo en el equipo y requiere tu permiso.
- **`navtest.py`, segunda versión tras el primer recorrido real (4 min):** el riel se cuenta aparte (antes sus 7 iconos salían «sin visitar» en cada sección), cruzar al riel ya no es «salto raro», y se mide la posición del foco 0,4 s después de cada cambio (cuando el scroll ya terminó) para avisar de **foco fuera de la vista del panel** y de **foco sobre un elemento oculto** (posición 0,0). También se corrigió que la grabadora perdía la traza si el panel se cerraba.
- Sin confirmar en la Ally: que los márgenes negativos no solapen controles vecinos ni recorten el anillo de foco; falta instalar y repetir `captura.py --recorrido --desborde`.

## dev.108
- **Una sola regla para el texto de los controles de altura fija** (`Label` en `src/ui.tsx`, usada por `Chip`, `Segments` y `ModeChip`): una línea con «…» y `title` con el texto entero; solo las opciones de `Segments` sin icono admiten 2 líneas, centradas. Antes cada componente lo hacía a su manera, y de ahí «Equilibrado 15» partido, «Aspecto OLED» a la izquierda, etc.
- **Zonas táctiles de 40 px (opción A acordada):** `Chip compact` pasa de 32 a 40 px (queda como la normal; solo cambia el relleno) y las opciones de `Segments` de 34 a 40 px (46 px las `tall`, igual que antes). Sin confirmar en la Ally: cuánto crece el panel y si las secciones largas siguen cabiendo (más scroll).
- **«Aspecto OLED» → «OLED»** en el selector de color y en la ayuda (decisión de Carlos). Pruebas actualizadas.
- **`captura.py --recorrido --desborde`:** en cada sección mide los controles reales y lista los que tienen texto cortado con «…», partido en varias líneas (cuenta líneas reales con `Range`) o menos de 39 px de alto. Solo lectura. Probado en la Ally sobre dev.106: confirma «Aspecto OLED» y «ROG Ally mejorado» partidos y los 32/34 px, y encuentra otros objetivos pequeños aún sin tocar: botones «?» de ayuda (22 px), interruptores «Encendido» (28 px), «Todas ›» (20 px), «En línea» (26 px). Los nombres de juegos cortados en Inicio y los nombres de apps en dos líneas en Apps son intencionados.
- Ignorado a propósito: nombre «LetMeReShade» (cortado en Apps) y «Forgeinator 3000» / «Forgeinator 3000 Dev» (dos entradas: versión de desarrollo y de usuario de un lanzador propio).
- Sin confirmar visualmente: falta instalar y recapturar.

## dev.107
- **Botón «Cerrar columna» de los plugins: zona de toque de 48 px.** Medía 30×30 px (lo detectó el nuevo agente `revisor-navegacion` leyendo `src/PluginColumn.tsx`; comprobado en el código). El círculo se ve igual: la zona de toque es un contenedor de 48 px con margen negativo. Con el mando no hay trampa: B ya cierra la columna.
- **Segmentos sin icono (p. ej. COLOR en Pantalla): el texto que se parte en dos líneas queda centrado.** «Aspecto OLED» salía en dos líneas pegado a la izquierda mientras Cine/Vivo/Cómodo iban centrados (visto en `03-display`). Ahora va en un `span` centrado (`Segments` en `src/ui.tsx`). Sigue partiéndose en dos líneas porque son 5 columnas iguales.
- **No tocado, sin confirmar:** los «bajo contraste» que marcó el revisor (opciones no seleccionadas, «Conectar», «Pasar a estable»). La captura del 25-nov 07:42 sale más oscura que las anteriores (el panel se ve atenuado), así que no sirve para medir contraste; hay que recapturar con el panel en primer plano.
- **Nuevo agente `.claude/agents/revisor-navegacion.md`** (haiku, solo lectura): audita el código por controles inalcanzables con la cruceta, trampas de foco, zonas táctiles pequeñas, duplicados de botones y errores evidentes. Sus hallazgos se comprueban antes de actuar (un segundo hallazgo, el banner de ayuda, resultó no ser fallo).
- Sin confirmar visualmente: falta instalar y recapturar la columna de un plugin.

## dev.106
- **Panel: texto de las fichas en una sola línea y más aire bajo las pestañas.** En la captura de la Ally, «Equilibrado 15» se partía en dos líneas y «Equilibrado» se salía de la píldora porque, con la letra con serifa, no cabía en el ancho de la ficha. Ahora el texto de toda ficha va en una línea (con «…» si aún no cupiera) y las fichas compactas usan 4 px de relleno lateral en vez de 8 (`Chip` en `src/ui.tsx`). La frase bajo las pestañas («Sin juego: lo de siempre») tiene 6 px de margen superior (`src/QamHomeModes.tsx`).
- Primera captura tras instalar: la ficha ya no se partía pero decía «Equilibrado…» y perdía los vatios. Ahora los vatios van aparte (nunca se recortan), el nombre se acorta solo si hace falta y la letra de esa ficha baja a 11 px (`src/QamTdp.tsx`).
- **La serifa no es de QAM Rail:** viene del tema «Hooandee Luminous Atlas» (`tokens.css`: `--hla-serif`, usada en `qam.css`), que fuerza esa fuente en el QAM. No se ha tocado.
- Confirmado en la Ally con captura (`captura.py --recorrido --secciones=home`, 25-nov 07:21): la ficha se ve en una línea como «Equilibra… 15» y «Sin juego: lo de siempre» tiene aire bajo las pestañas. La captura compacta recorta el lado izquierdo, así que esa frase se vio solo en parte («…de siempre»).

## dev.105
- **Teclado grande: página de símbolos y botones del mando.** Nueva página «123» (números y signos: `@ # $ % & * ( ) [ ] { } < > / \ ! ? . , : ; ' " ~ |`) con vuelta «ABC»; mando: LT = Mayús, RT = símbolos/letras, L3 = Bloq, LB/RB = cursor ←/→ (los botones llegan por la propiedad `onButtonDown` y por el evento `vgp_onbuttondown`, descartando el duplicado). Lógica pura en `keyboardLayout.ts` (`SYMBOL_ROWS`, `padAction`) con pruebas.
- **Sin confirmar en el equipo:** que Steam entregue LT/RT/L3 a esta página (los códigos 7, 8 y 15 salen de los tipos de @decky/ui). Sin hacer todavía: que la ventana de la app se ajuste para mantener visible el campo enfocado (necesita medirse en la Ally).

## dev.104
- **`steam-cpu.py`: qué página de la interfaz de Steam gasta CPU.** Usa la depuración CEF (puerto 8080) y mide, por página (QuickAccess, MainMenu, Steam Big Picture Mode, SharedJSContext…), el % de tiempo ocupada, cuánto en JavaScript, maquetación y estilos, y los relayouts por segundo. Uso: `python3 ~/homebrew/plugins/qam-rail-dev/steam-cpu.py 10`. `informe.sh` lo ejecuta 6 s y lo añade.
- Aviso: en dev.103 las etiquetas de `steamwebhelper` salen como `[zyg]` para los dos procesos de interfaz (Chromium los lanza desde el zygote y comparten línea de órdenes), así que no distinguen cuál es cuál; para eso sirve `steam-cpu.py`.

## dev.103
- **La grabadora distingue los procesos de steamwebhelper.** Antes salían todos como `steamwebhelper:48%`; ahora `steamwebhelper[gpu]`, `steamwebhelper[rend#27]` (cada ventana de la interfaz de Steam), `[util]` o `[main]`. Sirve para saber CUÁL se come la CPU cuando se abre el panel (el 25-nov se vieron dos procesos entre 100 % y 270 %).

## dev.102
- **Una grabación por app abierta.** Antes la grabadora guardaba solo una copia anterior (`nav-trace.log.old`). Ahora cada grabación se archiva en `trazas/AAAAMMDD-HHMMSS-<app>.log` (se conservan las últimas 25 o 12 MB) y la primera línea lleva el nombre de la app. Si abres otra app con la grabadora encendida, queda una marca «se abrió X» en la grabación en curso.
- `informe.sh` lista las apps abiertas (línea de tiempo) y añade las últimas líneas de las 5 grabaciones más recientes.

## dev.101
- **Errores de la interfaz al registro.** Cualquier error de JavaScript o promesa rechazada en la ventana de Steam o del panel queda en `timeline.log` como `ui.js.error` / `ui.js.rechazo` (mensaje corto, archivo y línea; tope de 12 por minuto; nunca datos del usuario).
- **`informe.sh` más completo:** ahora incluye las ventanas de X (`:0` y `:1`), los átomos de gamescope y de Steam en la raíz, las páginas abiertas de la interfaz de Steam (CEF, puerto 8080), los errores `ui.js.*` y los procesos que más CPU gastan.
- **Inventario de apps sin duplicados:** «ES-DE», «ES DE.AppImage» y «esde.appimage» son una sola app (se comparan sin mayúsculas, guiones ni «.AppImage»); gana Flatpak, luego la que tiene `.desktop` (icono y grupo) y luego el archivo suelto. Las copias de seguridad (`.OLD`, `_old`, `.bak`) ya no salen como apps.

## dev.100
- **Vigilante de apps.** Al abrir una app de escritorio se enciende sola la grabadora de navegación (toques con su efecto, scroll, ventanas que aparecen y desaparecen, parones del lector, carga del navegador); se apaga a los 15 min. Se desactiva creando el archivo `vigilante-off` en la carpeta de ajustes. Nunca anota lo que se escribe.
- **Resultado de abrir una app en el registro de línea de tiempo:** `app.ventana` (cuántos ms tardó en aparecer su ventana) o `app.sin_ventana` (se lanzó pero en ~20 s no apareció ninguna: así se ve qué apps «no abren», como Instagram de Waydroid el 24-nov).
- La grabadora conserva la grabación anterior (`nav-trace.log.old`) en vez de borrarla al empezar otra.
- **`informe.sh`** (en la carpeta del plugin): junta en `~/qam-informe.txt` la versión, los avisos del vigilante y las últimas líneas de cada registro, para pasarlo de una vez.

## dev.99
- **Vigilante del panel fantasma.** El 24-nov, con VacuumTube abierto, pulsar Steam (menú izquierdo) y luego Steam+A dejó la pantalla de Steam desenfocada sin ningún panel visible y sin respuesta: el registro tenía «panel abre» pero nunca «panel cierra», y el overlay seguía puesto. Ahora, mientras el panel figura abierto, se comprueba cada segundo que su elemento existe, está conectado y tiene tamaño dentro de la ventana; tras 4 fallos seguidos se cierran el panel, los menús de Steam y el overlay del backend. El primer fallo queda en el registro como «vigilante: el panel no se ve (motivo)». Es una red de seguridad: la causa exacta del limbo sigue sin confirmar.

## dev.98
- **Autoprueba: nuevo paso «suavidad del desplazamiento».** La página registra cada evento de scroll de la lista (con su hora) y, 300 ms después de soltar, resume: eventos por segundo, salto máximo entre dos eventos y parón más largo. Solo mide, no cambia el comportamiento: sirve de línea base antes de afinar el scroll (pasos de rueda más finos / inercia).

## dev.97
- **La autoprueba apaga «tocar un texto abre el teclado» mientras corre** (solo su paso propio lo fuerza para medirlo). En tu dev.96 el teclado grande se había abierto **32 veces** durante la prueba por los toques en campos de texto de la página; `_libre()` lo cerraba cada vez, pero costaba tiempo y ensuciaba el resultado. «Interferencias» ahora solo salta si de verdad alguien toca la pantalla.
- Resultado de dev.96 en tu equipo: **pantalla completa automática funciona** (⛶ del vídeo, F11, tocar dentro y salir), zoom, scroll, teclado 12/12 (modo `lock` + `remap`), «tocar un texto abre el teclado» bien. Quedan: desplazar con el dedo en un desplegable largo (Firefox) y el experimento de la lista emergente.
- «teclado: mejor combinación» dice «se queda en» cuando la mejor combinación es el modo de antes.

## dev.96
- **La autoprueba no se queda sin resultado.** Se paraba a los **300 s** (el aviso decía «2 minutos»): desde que la batería del teclado repite la matriz de modos, la prueba dura más de 5 minutos y al pasarse perdía **todo** el resultado (`selftest.json` quedaba con el de antes; por eso en tu equipo no avanzaba a las 12:12 ni a las 11:55). Ahora el límite es de 15 minutos, y si se pasa se guardan los pasos que ya hizo.
- **La matriz del teclado es más corta:** si «atajos con Ctrl» ya encontró un modo que funciona, solo se compara cómo salen los símbolos (2 pruebas en vez de 6, ~1 min en vez de ~4).

## dev.95
- **La autoprueba se recupera si se abre el teclado grande o el panel durante la prueba.** En tu equipo, a las 11:50 se abrió el teclado de verdad (alguien tocó el campo de texto de la página; el registro lo muestra: «cursor de texto → teclado grande» sin cerrarse después), el táctil quedó en pausa y todos los pasos siguientes fallaron con «el toque no llegó» (también «vídeo: pantalla completa», por eso no se pudo ver si Firefox pide la pantalla completa). Ahora, antes de cada toque o arrastre, si el táctil está en pausa se cierra el teclado (y, si hace falta, el panel) y se sigue; al final aparece un paso «interferencias» que dice cuántas veces pasó. **Durante la prueba no toques la pantalla** (el aviso «no toques la pantalla» ya sale).
- Pendiente: ver el resultado de «vídeo: pantalla completa» sin interferencias; en `pad.log` se verá «pantalla completa: la ventana 0x… la pide → hecho» si Firefox manda la petición.

## dev.94
- **Teclado grande, mando como el de Xbox:** **Y = espacio**, **Start = Intro**, X = borrar, B = cerrar. Tu segunda foto lo aclaró: en Steam la «opción» (`onOptionsButton`) es el botón **Y** y el «menú» (`onMenuButton`) es **Start**; el texto de la cabecera decía «Start Intro» y «Menú espacio» pero la barra de Steam mostraba «Y INTRO». Estaba al revés y mal rotulado. La barra de ayudas de Steam ya muestra los botones, así que se quita el texto repetido de la cabecera.
- Margen inferior 48 → 68 px: en la foto de dev.93 la barra de Steam aún tapaba la mitad de abajo de la barra espaciadora.

## dev.93
- **Teclado grande: ya no queda tapado por la barra de Steam.** En tu foto la fila de abajo (Ctrl, AltGr, **barra espaciadora** y flechas) quedaba debajo de la barra de ayudas de Steam («MENÚ / ATRÁS»). Ahora el teclado se apoya 48 px más arriba (`STEAM_FOOTER` en `BigKeyboardPage.tsx`; si ves que sobra o falta, es un solo número). Los consejos de los botones de la cabecera pasan de 11 a 13 px.
- Pendiente (diseño tipo Xbox): cuadrícula alineada en vertical, página de símbolos/números, Y = espacio, LT/RT = Mayús/símbolos.

## dev.92
- **Pantalla completa: diagnóstico.** En tu equipo dev.91 conectó («escuchando las peticiones de los navegadores») pero no hubo ninguna línea de petición, así que se anotan ahora **todos los mensajes que llegan a la raíz de X** que no sean la petición esperada (`pad.log`: «pantalla completa: mensaje de 0x…: nombre acción=n …», hasta 40). Con eso se ve si Firefox manda otra cosa, o nada.

## dev.91
- **Pantalla completa automática en navegadores (F11 y botón ⛶ de los vídeos).** Bajo gamescope el navegador pide la pantalla completa a la raíz de X y nadie lo contesta, por eso en tu Firefox fallaban «vídeo: pantalla completa» y «F11» aunque el toque llegaba. Ahora el mando escucha esas peticiones (`py_modules/qam_fswatch.py`, conexión propia a X, solo mensajes `_NET_WM_STATE`) y le pone a la ventana el estado `_NET_WM_STATE_FULLSCREEN`, que es lo que la autoprueba vio que funciona; al pedir salir o alternar, lo quita. Queda anotado en `pad.log` («pantalla completa: la ventana 0x… la pide → hecho») y en la grabadora (`pantalla-completa.peticion`).
- Probado con un Xvfb real (un cliente manda la petición a la raíz como un navegador, se recibe y se aplica el estado). Falta verlo en tu equipo: si no aparece la línea «pantalla completa: escuchando…» o el navegador no manda la petición, lo veré en `pad.log`.

## dev.90
- **Teclado: la autoprueba ya no empeora un modo bueno.** En tu equipo la batería empezó con 11/12 (Ctrl «lock» + símbolos «remap»), la matriz dio 10/12 en las dos combinaciones con «lock» (con ruido: cada modo deja el teclado en un estado distinto) y se guardó «lock + levels», peor que lo que había. Ahora la matriz solo cambia de modo si alguna combinación **mejora** el resultado inicial; si empata o es peor, se queda con el modo de antes (y lo dice: «se queda en … (al empezar 11/12)»).
- **Los fallos del teclado dicen dónde difieren**: «difiere en el carácter 45 (esperado «…», salió «…»; largo 80 → 79)». Antes cortaba a 24 caracteres y «texto largo» parecía igual de bien.
- Reagarre del táctil más rápido y sin falso «parón.lector» tras estar el mando inactivo (espera 0,3 → 0,1 s).
- Resultado de dev.88 en tu equipo (Firefox): **«tocar un texto abre el teclado grande» funciona**: campo de texto 225 ms, cuadro de texto 227 ms, el botón no lo abre. Se reconoce el cursor por su nombre (`qam-text`).
- Sigue fallando en Firefox (pendiente): pantalla completa del vídeo y F11 (el experimento de poner el estado de la ventana sí funciona: falta automatizarlo) y elegir con el dedo en un desplegable largo (la lista no es una ventana de X).

## dev.89
- **Sin cambios de comportamiento: limpieza del código del mando y del diagnóstico**, con red de tests. `PadRunner._read` (complejidad 42 → 10) y `PadRunner.run` (59 → 5) se trocean en funciones pequeñas (`_key_event`, `_abs_event`, `_step`, `_output_tick`, `_text_check`…); `Plugin._forensics` (46 → 19) deja su análisis puro en `py_modules/qam_forensics.py`.
- Tests nuevos: `test_read.py`, `test_step.py`, `test_forensics.py`, `test_main_forensics.py` (el primero que carga `main.py` para probar `_forensics`).
- Medición inicial de calidad: promedio B (6,4), cobertura Python 52 %, 22 funciones con complejidad > 20 (quedan 19), duplicación TS 0,06 %.
- Un fallo al enviar la acción de Select ahora se anota en el log (antes no se capturaba).
- Lo de dev.88 sigue pendiente de probar en el aparato (tocar un texto abre el teclado).

## dev.88
- **Autoprueba: «tocar un texto abre el teclado grande».** Toca un campo de texto, un cuadro de texto y un botón (con la opción forzada durante la prueba y capturando el aviso, sin abrir el teclado de verdad) y dice cuáles abren el teclado, a los cuántos ms, y **qué cursor ve X bajo el dedo** (`cursor: …`). Si no abre, ese cursor dice por qué (el detector reconoce el cursor de texto por nombre o por forma de I). En Xvfb/Chrome todos los cursores son iguales y no se puede comprobar; en tu equipo dará el dato.
- Plan de «sensación de tablet» y teclado inspirado en Xbox/Steam en `AUTOPRUEBA-NAVEGADOR.md` (sección nueva).

## dev.87
- **Zoom con dos dedos (fallaba en Firefox y en Edge):** el zoom es Ctrl + rueda, y la X del mando no conocía la forma de aplicar Ctrl que la autoprueba guarda (`lock`): solo la tenía la X del teclado. Era la causa de que el zoom no cambiara nada aunque el scroll sí funcionara. Ahora la X del mando carga `kbd-mode.json` al conectar y la autoprueba se la actualiza al cambiar de modo.
- Resultado de dev.86 en tu Edge: 49 de 51 pasos bien. Teclado 12/12, pantalla completa de vídeo y F11, desplegables y menús bien. Solo fallaba el zoom (arreglado arriba). Las transiciones pasan: QAM abre en 38 ms, el táctil vuelve en 171 ms; teclado grande cierra en 445 ms.

## dev.86
- **Teclado: batería completa en «Probar navegador»** (`teclado: batería completa`). Pasa 12 casos y dice, uno a uno, qué esperaba y qué salió: minúsculas y dígitos, MAYÚSCULAS, símbolos (2 grupos), acentos y ñ, letras repetidas, texto largo (80), flechas/Inicio/Fin/Borrar/Supr, Intro en un cuadro de texto, Ctrl+A/C/V, Ctrl+X y pegar, Mayús+flechas; y la velocidad (caracteres/s). La página de prueba tiene ahora un cuadro de texto (`textarea`) para Intro.
- **Si algo falla, prueba solo todas las combinaciones** (Ctrl: keys/slow/lock × símbolos: levels/remap = 6) con la misma batería y se queda con la que más casos pasa (`teclado: mejor combinación`, con la tabla de todas). Queda guardada. Así, en Edge, una sola ejecución dice qué falla y deja puesto el mejor modo.
- **Transiciones: ahora miden el tamaño de la ventana** cada 40 ms tras cerrar el panel o el teclado (mínimo, tamaño final y cuándo vuelve a pantalla completa) y el tamaño de la **página** (px CSS) comparado con el inicial. Marca fallo si la ventana no vuelve a pantalla completa o si la página se queda más pequeña (el navegador no se redibujó).
- **Edge/Chromium encogido en la esquina tras la animación:** el programa encoge y agranda la ventana en pasos de 35 ms; Chromium a veces se queda dibujando al tamaño de un paso intermedio aunque la ventana ya sea de pantalla completa. Al acabar la animación, a ventanas de apps tipo Chromium se les da un cambio de 2 px y vuelta (a los 120 ms) para obligarles a redibujarse. (Ajuste no verificado en tu Edge: la prueba de transiciones dirá si funcionó.)

## dev.85
- **Resultado de dev.84 en tu equipo:** el QAM abre rápido (interfaz 39 ms, overlay 43 ms, táctil se pausa 54 ms) y el teclado grande también (104 / 32 / 120 ms). Dos problemas:
  1. **El táctil tardaba ~2,3 s en volver tras cerrar el teclado** (y el primer toque llegaba a 2,4 s). Causa: el táctil solo se volvía a buscar en una ronda cada 2 s. Ahora, en cuanto el panel o el teclado se cierran, se busca de inmediato. (Con el mando se notaba menos porque su «activo» lanzaba esa búsqueda; con el dedo, que es lo normal en una tablet, esperaba la ronda.)
  2. **La prueba no cerraba el QAM** (usaba `CloseSideMenus`, que no cierra nuestro panel; es un modal). Ahora lo cierra como al pulsar B. Por eso salieron «cerrar no llegó», el overlay arriba y la app sin foco en las otras series: eran consecuencia de ese fallo de la prueba.

## dev.84
- **«Probar transiciones»** (botón nuevo junto a «Probar navegador», mismo apartado): con el navegador delante abre y cierra solo el QAM de Steam y el teclado grande y **cronometra cada paso**. Por vuelta mide: pedir→se ve la interfaz, →sube el overlay, →el táctil se pausa; y al cerrar: →baja el overlay, →el táctil vuelve a agarrarse, →el primer toque que llega a la página; y comprueba que la app sigue delante, a tamaño de pantalla y sin ventanas emergentes sueltas. Pasos: app→QAM→app ×5, app→teclado→app ×5, abrir y cerrar sin esperar (250 ms) ×5 (nada puede quedar a medias) y QAM→teclado→app ×3. Marca «lento» por encima de 700 ms (abrir), 500 (cerrar), 400 (overlay) o 1500 (primer toque). Resultado en `transtest.json`.
- La interfaz ejecuta las órdenes (evento `qam_trans`: `Navigation.OpenQuickAccessMenu`/`CloseSideMenus`, abrir/cerrar teclado grande) y el programa cronometra con los eventos de la caja negra y del registro del mando. `scripts/e2e-selftest.py` con `TRANS=1` prueba la lógica con un QAM simulado.

## dev.83
- **Autoprueba en Edge:** antes la página de prueba se abría con `xdg-open` (el navegador predeterminado, Firefox), así que con Edge delante se cargaba en otro navegador. Ahora, si la app de delante es un Chromium/Edge en Flatpak, la página se abre en ELLA (`flatpak run com.microsoft.Edge <url>`, que reenvía a la ventana ya abierta). Firefox sigue igual.
- **Grabadora para apps sin barra de direcciones (Stremio, VacuumTube):** `toque.efecto` añade `titulo='antes'→'después'` si el título de la ventana cambió tras el toque (al navegar por sus pantallas), además de las ventanas emergentes.

## dev.82
- **Grabadora: ¿está pintado el menú que se abre?** Con dev.81 se vio que al tocar, Firefox crea la ventana del menú (aparece en X a los 35–175 ms), pero tú dices que en pantalla no hay nada. Ahora, 0,35 s después de aparecer una ventana emergente, la grabadora lee su contenido y apunta `ventana.contenido pintado=N colores…`: si tiene un solo color (negro), Firefox no llegó a pintarla; si tiene muchos y no la ves, es gamescope el que no la enseña. `ventana.nueva` añade `capa=n/total` (su posición en la pila de ventanas).

## dev.81
- **La grabadora ve ahora lo que pasa en X cuando tocas** («Grabar navegación» → `nav-trace.log`): `ventana.nueva` / `ventana.cierra` (los menús y desplegables de GTK son ventanas aparte; dice cuántos ms después del toque aparecieron), `toque.efecto` (0,4 s después de cada clic: a qué ventana iba el clic y cuántas ventanas había antes→después) y `ventanas.inicio`. Así, un menú que «no abre» se distingue de uno que abre y se cierra solo, o de un clic que fue a otra ventana.
- **Zoom con dos dedos en Firefox:** el Ctrl falso se ignoraba; ahora se fija con XKB (igual que Ctrl+T) antes de girar la rueda.
- Experimento nuevo `ventanas al abrir la lista`: qué ventanas aparecen y bajo qué ventana queda el puntero.

## dev.80
- **Autoprueba: zoom y scroll en todas las direcciones** (en una página grande de 2600×2600 px): scroll vertical, horizontal, en diagonal y con dos dedos, y zoom con dos dedos (separar acerca, juntar aleja; mide el ancho de la página en px CSS y vuelve al 100 % con Ctrl+0). La prueba tiene un simulador de dos dedos (`Hands`).
- **Experimentos que se ejecutan solos cuando algo falla (`experimento: …`):**
  - Toque en una lista emergente (el desplegable de Firefox, como su menú ☰): en tu Firefox el teclado elegía pero el dedo no. Prueba cuatro formas de pulsar (rápida, con 250 ms de espera, moviendo el puntero dentro de la lista, lenta) y dice cuáles eligen.
  - Pantalla completa: en tu Firefox el botón ⛶ de un vídeo y F11 pedían la pantalla completa y nadie respondía (gamescope no hace de gestor de ventanas). El experimento le pone a la ventana el estado `_NET_WM_STATE_FULLSCREEN` a mano justo después de pedirla, y dice si así entra (y lo quita después).
- El desplegable largo se reinicia a la opción 0 antes de cada prueba (si la fila que se tocaba era la ya elegida, no había cambio y parecía un fallo).

## dev.79
- **Resultados de tu Firefox con dev.78 (pasan 28 de 34):** pop-ups, enlace a pestaña nueva, reproducir/saltar/pausar vídeo y música, y volumen tocando funcionan. Fallaban: arrastrar el volumen, pantalla completa del vídeo, el desplegable largo y F11.
- **Arrastrar controles deslizantes:** un arrastre normal con un dedo es desplazamiento (por diseño); arrastrar un control (volumen, barra de progreso, seleccionar) es **«toca y arrastra enseguida»**. La prueba usaba un arrastre normal para el volumen (fallaba) y, para la barra, uno que por casualidad iba justo detrás de un toque (pasaba). Ahora las dos pruebas usan el gesto correcto («toca y arrastra»).
- **Pantalla completa del vídeo:** la prueba distingue si el toque llegó al botón ⛶, si el navegador lo pidió, si dio error y si tiene la pantalla completa desactivada. Corregido un fallo de la página: en pantalla completa el vídeo empujaba los controles fuera de la pantalla.
- **F11:** cuenta como «entró» si la página crece al ocultarse la barra (en gamescope no tiene por qué ocupar toda la pantalla); si algo cambió pero no llegó, vuelve a pulsar F11 para no dejar el navegador raro (eso rompía el paso de pestañas); el detalle da los tamaños antes y después. El toque de comprobación va en medio de una caja (arriba el navegador enseña su barra).
- **Desplegable largo:** tres pruebas separadas (elegir con el teclado, elegir tocando una opción, desplazar con el dedo y elegir) para saber en cuál falla.

## dev.78
- **Autoprueba ampliada (página con escenas):** además de lo de antes, ahora prueba con tu navegador (1) **pop-ups**: modal con ✕, aviso de cookies («Rechazar») y un anuncio con una ✕ pequeña que aparece al cabo de 1 s, y un enlace que abre pestaña nueva y se cierra con Ctrl+W; (2) **vídeo**: reproducir, saltar tocando la barra, arrastrar la barra, pausar, volumen tocando y arrastrando, **pantalla completa** (tocar los controles dentro y salir tocando ⛶ y con Esc); (3) **música**: lo mismo sin pantalla completa (suena un tono suave unos segundos); (4) **menús**: desplegable largo (desplazar la lista con el dedo y elegir) y menú de la página con scroll; (5) **F11**: pantalla completa del navegador, tocar dentro y salir. El servidor de la prueba sirve un vídeo y un audio propios (con soporte de rangos para poder saltar) y manda a la página qué escena mostrar.
- La página se carga primero con `xdg-open` (en tu Firefox era el único camino que funcionaba) y solo si falla escribe la dirección con el teclado.
- La prueba de scroll e inercia usa la altura real de la caja (con la caja más baja salía de ella y fallaba).
- La página de prueba está en `py_modules/qam_selftest_page.py`.

## dev.77
- **Ctrl y Mayús en Firefox (visto en tu autoprueba dev.76):** aun con pausa, Firefox ignoraba los modificadores «falsos»: Ctrl+A salía como «a», «A» como «a», «:» como «;», «_» como «-»; Ctrl+T y las pestañas no funcionaban. Ahora hay tres formas de aplicarlos (`keys` pulsando la tecla del modificador, `slow` con pausa larga, `lock` fijando el estado en el servidor con XKB) y, para los símbolos, otra (`remap`: prestar una tecla libre al carácter, como xdotool). La autoprueba prueba cada una en el navegador de delante, se queda con la primera que funciona y la guarda en `kbd-mode.json`; el teclado de QAM la usa desde entonces. Los pasos «atajos con Ctrl» y «mayúsculas y símbolos» dicen cuál funcionó.
- `scripts/e2e-selftest.py` admite `KMOD`/`KCH` para forzar un modo.

## dev.76
- **La autoprueba ya no depende de la barra de direcciones:** si escribir la dirección (Ctrl+T, luego Ctrl+L) no carga la página en ~11 s —como en tu Firefox con barra reducida, pestañas verticales y Perfect Home como pestaña nueva— la abre con `xdg-open` como el usuario de la sesión. El resultado dice con cuál de los tres caminos cargó.
- Anota en `pad.log` el título de la ventana tras Ctrl+T, tras escribir y tras Return, para ver en qué punto se pierde.

## dev.75
- **Teclado de QAM en el navegador: Ctrl y Mayús llegaban tarde (visto en la autoprueba con Firefox):** al escribir la dirección de prueba salió `thttp;//127.0.0.1;45321/…`: Ctrl+T se escribió como la letra «t» y cada «:» como «;». El modificador y la tecla iban en la misma ráfaga y, con gamescope en medio, Firefox procesaba la tecla antes de enterarse del modificador. Ahora hay una pausa de 12 ms entre modificador y tecla (en un hilo, sin parar el mando ni el táctil). Esto afectaba a cualquier mayúscula, símbolo o atajo (Ctrl+A/C/V, pestañas) desde el teclado de QAM.
- La autoprueba añade el paso «escribir mayúsculas y símbolos» (`Ab:/_9`, tras Ctrl+A) y, si Firefox está en «Restore Session», para con un mensaje claro en vez de escribir a ciegas.

## dev.74
- **La autoprueba ya no depende de la página que tengas abierta:** abre la página de prueba en una **pestaña nueva** (Ctrl+T), reintenta por Ctrl+L si no carga en ~7 s y al terminar **cierra esa pestaña** (Ctrl+W), así tu navegador queda como estaba (antes volvía con Alt+Izquierda).
- **Diagnóstico si «cargar página» falla:** el detalle ahora dice cuántas veces pidió la página el navegador, cuántos eventos mandó y el **título de la ventana** (`_NET_WM_NAME`), para distinguir «no escribió la dirección» de «no llegó a 127.0.0.1» de «cargó pero el JS no avisó».

## dev.73
- **Autoprueba del navegador** (Más › Pruebas y herramientas › «Autoprueba del navegador» › «Probar navegador»): con Firefox/Edge delante y el panel cerrado, abre una página de prueba en `127.0.0.1` y, **por el mismo camino que el dedo y el teclado de QAM** (eventos de táctil sintéticos → `TouchScroll` → XTest; `desktop_key`), comprueba y mide: cargar la página escribiendo la dirección, tocar un botón (con latencia), tocar 5 veces el mismo botón (el fallo de dev.71), desplazar dos cajas lado a lado con el dedo (que se mueva la de debajo del dedo y no la otra: el fallo de dev.72), el sentido del desplazamiento, la inercia, tocar un desplegable, escribir «hola» con el teclado y pestaña nueva / anterior / siguiente / cerrar (Ctrl+T, Ctrl+Re Pág, Ctrl+Av Pág, Ctrl+W). La página avisa a un servidor local de cada evento, así que cada paso sale ✓/✗ con lo que pasó y lo que tardó. Resultado en `selftest.json`; la tarjeta avisa si es de otra versión. Úsala tras cada actualización para ver de golpe qué se rompió.
- `scripts/e2e-selftest.py`: la misma autoprueba contra Chrome/Chromium bajo Xvfb (sin consola ni Firefox), para comprobar al desarrollar que `qam_pad.py` no la rompe. Probado quitando a propósito las correcciones de dev.71 y dev.72: la autoprueba falla justo en esos pasos.
- **Corrección de dev.72 (visto en tu grabación):** llevar el puntero al empezar el scroll hacía que el lector «aprendiera» los ejes mirando ese salto del puntero (`ejes aprendidos … signo -1` a las 04:44:35), lo que podía invertir el desplazamiento. En modo completo ya no se aprenden ejes (con test que falla sin el arreglo).
- `_tread` pasa a `_touch_feed(ts, eventos, ahora)`: lo usan el lector real y la autoprueba.

## dev.72
- **Scroll con el dedo dentro de menús y desplegables (modo táctil completo):** con la pantalla agarrada, gamescope ya no mueve el puntero con el dedo y la rueda iba a lo que hubiera bajo el puntero (donde se tocó por última vez), no bajo el dedo: en el menú ☰ de Firefox, un desplegable o un panel lateral no se desplazaba. Al empezar un arrastre de desplazamiento el puntero se lleva (una vez, sin pulsar) al punto donde empezó el dedo. La grabadora anota `scroll.inicio`.

## dev.71
- **Toques perdidos al volver a tocar el mismo sitio (hallado con la grabadora):** el núcleo de Linux no repite una coordenada igual a la anterior de la ranura, así que un dedo que cae en la misma X (o Y) que el toque anterior llega SIN esa coordenada, y el lector se quedaba sin posición (`inicio=False` en la grabación) y no hacía clic. Pasaba justo al reintentar el mismo botón del navegador, que es cuando «a veces no abre». Ahora cada ranura recuerda su última posición y un contacto nuevo parte de ella. Con tests que fallan con el código anterior.
- Grabadora: `rueda` separa ahora los clics por origen (`dedo` = arrastre, `inercia`, `mando`); antes solo contaba inercia y mando, y el arrastre no salía.

## dev.70
- **Corrección de dev.68 (visto en la grabadora):** el respiro entre mover, pulsar y soltar se hacía con `time.sleep`, y eso paraba el bucle (y la lectura del táctil) ~80 ms por toque: en tu grabación cada toque salía con `toque.enviado ms=80.8`, y de 11 toques seguidos 3 no llegaron a clic —los dedos que caían mientras el bucle dormía se procesaban tarde y con los tiempos aplastados—. Ahora los pasos se encolan con su hora y los ejecuta el bucle sin dormir; el respiro baja a 20 ms (mover→pulsar) y 40 ms (pulsar→soltar). Si el panel o el teclado se abren con un toque a medias, el botón se suelta al instante.
- Grabadora: cada `dedo.arriba` anota ahora `inicio`, `suprime` y `segundo` (para saber por qué un toque no hizo clic), y `toque.enviado` mide `desde_el_dedo_ms` (de levantar el dedo a soltar el clic).

## dev.69
- **Grabadora de navegación** (Más › Pruebas y herramientas › «Grabar navegación»): al encenderla apunta en `nav-trace.log` (en la carpeta de ajustes), con hora al milisegundo: dedo abajo/arriba (duración, si se movió, si fue arrastre), cada clic enviado y lo que tardó, ruedas por medio segundo, paradas del lector de más de 100 ms, ida y vuelta a X cada segundo (con la ventana que tiene el foco), el cursor visto tras cada toque, carga media y CPU/memoria de Edge/Firefox/steamwebhelper/gamescope/mangoapp, teclas enviadas (cuántas y cuánto tardó, **nunca qué**), líneas de `pad.log`, avisos de la caja negra (overlay, panel, teclado). Con la grabadora encendida salen chips «Fue lento · No respondió · No abrió · Scroll mal» que dejan una `MARCA` con la hora para saber qué momento mirar. Se apaga sola a los 15 min; cada grabación empieza limpia; tope 1,5 MB. Apagada no cuesta nada. Para enviarla: `tail -n 400 ~/homebrew/settings/qam-rail-dev/nav-trace.log`.

## dev.68
- **Menús y desplegables del navegador que «a veces no abren» (modo táctil completo):** el toque mandaba mover + pulsar + soltar de golpe; GTK (Firefox, Edge) a veces aún no había visto llegar el puntero cuando ya recibía la pulsación, o la soltaba antes de abrir el menú. Ahora hay 30 ms entre colocar el puntero y pulsar, y 50 ms entre pulsar y soltar (`TAP_GAP_MOVE`/`TAP_GAP_HOLD`). Los arrastres no cambian. [H] causa sin confirmar en el equipo.
- Recordatorio: el teclado al tocar un texto necesita activar «Tocar un texto abre el teclado» (Apps › Escritorio); en `touch-scroll.json` debe salir `"text": true`.

## dev.67
- **Teclado al tocar un texto, en Edge/Chromium:** Chromium crea sus cursores sin nombre, así que la detección por nombre («text») no los veía nunca y el teclado no se abría. Ahora, si el cursor no trae nombre, se reconoce el cursor de texto por su forma (I simétrica, travesaños arriba y abajo, tallo fino). Además se mira hasta 3 veces tras el toque (0,15 · 0,45 · 0,85 s), porque Edge pinta el cursor un poco después. Cada intento fallido se anota en `pad.log` con lo que se vio («tras el toque el cursor no es de texto (sin nombre 11x20 → otra forma)») para ajustar la forma si hace falta. [H] sin probar en el equipo; el cuelgue de Edge sigue sin causa conocida (hacen falta `pad.log` y `timeline.log`).

## dev.66
- Integración con Panel de Control v0.95: se leen también `--pdc-theme-radius-sm` (radio de las tarjetas internas), `--pdc-theme-stroke` (grosor del borde de las tarjetas) y `--pdc-theme-label-transform` (mayúsculas/minúsculas de los títulos). Con «Del tema» el QAM sigue esos valores; sin ellos, todo queda como antes.

## dev.65

- **Esquinas concéntricas:** una tarjeta dentro de otra (la barra «Calidez» dentro de Color, el refuerzo dentro de Sonido…) ya no lleva el mismo radio que la de fuera —con «Redondas» (28) se veía un segundo marco igual de redondo—, sino el radio de fuera menos el margen (`nestedRadius`: 28 → 16, mínimo 10).
- **«Más»:** el nombre «Panel de Control» se cortaba («Panel de…») porque su texto de ayuda era largo (lo introduje en dev.64). Ahora el nombre manda y el texto de ayuda se recorta (y es más corto: «CPU, GPU, mandos»).
- **Apps › Sistema:** el filtro «Todas / Flatpak / AppImage / Sistema» se partía en 3 + 1 (la opción elegida quedaba sola en la segunda fila); con 4 opciones va en una fila.

## dev.64

- **Menos paradas de mando muertas o repetidas:** Conexiones ya no trae la fila «Remote Play · próximamente» (era una parada sin función); en Apps › Plugins, el aviso de «sin plugins» es solo texto. **Más:** «Mandos (remapeo)» y «Panel de Control» abrían lo mismo, ahora es una sola entrada («CPU, GPU, mandos, perfiles»); «Pruebas y diagnóstico» y «Prueba de CPU por vatios» van dentro de un plegable «Pruebas y herramientas» (una parada en vez de dos), y «QAM de Steam» pasa a Sistema, con los demás ajustes del sistema.
- **Abiertas ahora:** «Tocar texto abre el teclado» pasa de chip ancho a interruptor con nota (mismo estilo que el resto), y se explica cuándo funciona.

## dev.63

- **Los avisos de Steam ya no suben con el refuerzo.** dev.62 subía también los flujos internos de Bazzite («Game output», «Music output», «ROG Ally EQ», «Virtual Headphone Surround»…), que no tienen nombre de app y por los que pasa todo el audio, avisos de Steam incluidos. Ahora esos flujos no se tocan nunca, y «Open Gamepad UI» (sonidos de interfaz) viene como sonido del sistema. Una sola vez, al arrancar, se devuelve a 100 % lo que dejaron dev.61/62 (altavoces y flujos internos).
- `audio-boost.json` se escribe de forma atómica (en dev.62 pudo quedar cortado a medias si Decky recargaba durante la escritura; un archivo ilegible se trata como «sin refuerzo»).

## dev.62

- **El refuerzo de volumen ahora es por fuente, no por dispositivo:** sube solo lo que suena de apps (vídeo, música, juegos) y deja como están los avisos del sistema (los de Steam y el escritorio), que con el refuerzo del dispositivo de dev.61 sonaban demasiado fuertes. Un vigilante (cada 2 s, solo mientras haya refuerzo) fija el volumen de cada flujo nuevo; lo toca una vez por flujo y nivel, así no pelea con una app que cambie su propio volumen. «Qué sube: N de M ›» abre la lista de apps para elegir cuáles suben (se recuerda por app; los avisos de Steam y del escritorio vienen apagados). Al arrancar, una sola vez, devuelve a 100 % el volumen de los altavoces que dejó dev.61. `audio-boost.json` guarda el nivel y las elecciones.
- **Tarjeta «Sonido» reordenada:** por dónde suena → volumen de apps → ecualizador de Panel → micrófono (lo que menos se toca, al final). Cada bloque con su encabezado; la lista de apps está plegada para no alargar el panel ni sumar paradas de mando.

## dev.61

- **Refuerzo de volumen (100–200 %):** en la tarjeta «Sonido» hay una barra nueva que sube el nivel del dispositivo por encima de lo normal, para cuando el ecualizador de Panel de Control deja el sonido bajo. Con el ecualizador delante es independiente de la barra de volumen de Steam (esa mueve el EQ; esta, el dispositivo real). Sin ecualizador, mover el volumen de Steam puede devolverlo a 100 %. No aparece con auriculares/Bluetooth (llevan su propio volumen y se oyen de cerca). Por encima de ~160 % avisa de que puede distorsionar. El backend admite hasta 200 % (antes 150 %; el micrófono sigue en 150 %).
- Colores de estado y escala de radios como tokens (`COLORS.ok/warn/danger/info`, `RADIUS`), sin cambios visibles.

## dev.60

- **Táctil completo, más fino:** el clic cae donde **acaba** el dedo (antes, donde empezó: cerrar una pestaña era difícil); **mantener 0,45 s abre el menú contextual en ese momento**, sin esperar a soltar; **seleccionar = toque y, enseguida, arrastrar** (como el trackpad); dos toques seguidos = doble clic (palabra); un toque que solo frena la inercia no hace clic.
- **Dos dedos tocando un instante = teclado grande** (en «scroll» y en «completo»).
- **Tocar un campo de texto abre el teclado (opcional):** chip «Tocar texto abre el teclado» (en modo completo, apagado por defecto). Mira el cursor que X muestra justo tras el toque y, si es el de texto, abre el teclado. Ojo: el cursor de texto también sale sobre el texto normal de una página, así que a veces abrirá el teclado sin necesidad; se cierra con B.
- **Desplazamiento más de tableta:** menos fricción en la inercia, y `px` en `touch-scroll.json` (por defecto 34) para ajustar cuánto recorre el dedo por cada paso de rueda. Nuevo `scripts/firefox-touch.sh`: pone Firefox en modo táctil (barra de pestañas y botones grandes) y la rueda al 60 %, para que cada paso sea más fino (`--quitar` lo deshace).

## dev.59

- **Táctil completo (opcional):** el chip de Inicio pasa a **Táctil: no → scroll → completo**. En «completo» agarramos la pantalla táctil mientras haya una app de escritorio delante (se suelta al instante si se abre el panel o el teclado grande, y el núcleo la suelta sola si el plugin se cierra) y la traducimos nosotros, así gamescope ya no manda además su propio clic/arrastre —que era lo que seleccionaba texto a la vez que se desplazaba—: **toque = clic**, **mantener quieto 0,45 s = clic derecho**, **mantener y arrastrar = seleccionar/arrastrar de verdad**, **arrastrar = desplazar con inercia** (un toque que solo frena la inercia no hace clic), dos dedos = zoom/desplazar. Mientras está agarrada, Steam no recibe el toque (por ejemplo el deslizamiento desde el borde); el botón Steam sigue funcionando. `pad.log`: «táctil: agarrada/soltada», «toque → clic», «mantener → clic derecho», «mantener + arrastrar → selección» (máx. 40 líneas).

## dev.58

- **Táctil con dos dedos:** separar/juntar los dedos = zoom del navegador (Ctrl + rueda, un paso cada ~46 px); mover los dos dedos juntos = desplazar. El gesto se decide una vez (tras ~22 px) para que un desplazamiento no acabe en zoom, y tras un gesto de dos dedos el dedo que queda no arrastra hasta que sueltes todo. Un dedo sigue desplazando con inercia como en dev.56.

- **Scroll táctil — permiso:** el log de dev.57 mostró la causa: `/dev/input/event5` (la pantalla táctil) es `root:input` 660 y el plugin corre como tu usuario, así que no podía leerla («Permission denied»). Nuevo `scripts/touch-permiso.sh`: instala una regla de udev con `uaccess` para las pantallas táctiles (solo lectura, se aplica al momento y sobrevive a reinicios; `--quitar` la retira). `install.sh` la instala una vez si falta.

## dev.57

- **Scroll táctil, diagnóstico:** `pad.log` anota ahora «táctil: activo» o «táctil: en pausa — motivo» (ajuste apagado, o panel/teclado grande figurando abiertos) cada vez que cambia, y cualquier error al buscar la pantalla táctil, que ya no puede parar el lector del mando. La detección se comprobó con el bloque real de la pantalla del Ally (`NVTK0603:00 0603:F200`, `event5`).

## dev.56

- **Scroll táctil en apps de escritorio:** arrastrar con un dedo mueve la rueda (≈ un clic cada 34 px, con inercia al soltar; un toque nuevo la detiene). gamescope solo convierte el toque en clics del puntero, por eso no se desplazaba. Se leen las pantallas táctiles en solo lectura (sin agarrarlas: Steam y el panel siguen recibiendo el toque igual) y solo con una app de escritorio delante y sin panel ni teclado grande abiertos. La pantalla del Ally es vertical y gamescope la gira, así que la correspondencia ejes del táctil → pantalla se **aprende sola** comparando el dedo con el puntero; `pad.log` anota los dispositivos y los ejes aprendidos (líneas «táctil: …»). Interruptor «Scroll táctil» en Inicio › Abiertas ahora (activado por defecto). [H] sin probar en el equipo; el arrastre también sigue moviendo el puntero con el botón pulsado, así que en algunas páginas puede seleccionar texto a la vez.
- **Escribir en Instagram / Facebook (Firefox):** el teclado grande ya no «devuelve» el foco a la app en cada tecla si ya lo tiene (ella o una ventana hija suya). Esa orden de foco repetida hace que la página vea «ventana enfocada» una y otra vez y webs como Instagram o Facebook cierran o vacían su buscador. [H] pendiente de confirmar; si sigue igual, el `desktop-tag.log` ya dice `foco=` en cada tecla.

## dev.55

Revisión general (código, diseño, toque).

- **Código limpio:** retirado el código muerto verificado (16 funciones/exportaciones de TypeScript sin ningún uso y 6 imports de Python sin usar). Sin cambios de comportamiento.
- **Apps de escritorio con icono:** cada fila del menú «Apps del equipo» muestra el icono de la app (el de su `.desktop`; si no tiene, la inicial de siempre). Se piden **solo para las filas visibles**, en lotes de 16, con icono pequeño (64/48 px, ≤200 KB) y caché en el backend y en la interfaz: los grupos plegados no cuestan nada y un icono ya pedido no se vuelve a pedir. Nueva llamada `desktop_icons`; los iconos vectoriales (`scalable`) también se encuentran ahora.
- **Zona «Abiertas ahora» de Inicio rediseñada:** tarjeta con el mismo título y estilo que el resto, fichas con el icono grande y un punto verde, «Volver a Steam» como ficha de acento, y los ajustes (mando ratón, puntero, animación, teclado, reparar) en dos filas ordenadas bajo «Escritorio».
- **Teclado grande:** fondo siempre opaco (también con temas de cristal) y sombra superior; la fila «Cerrar teclado» pasa a un botón «✕ Cerrar» dentro de la línea de vista previa, así el teclado es ~40 px más bajo y tapa menos la barra de búsqueda.
- **Toque:** respuesta inmediata al apoyar el dedo en cualquier ficha o botón (se hunde un poco y se aclara, antes solo animaba al soltar), sin retardo de doble toque ni resaltado gris del sistema. Es una regla global, así que vale para todas las zonas.

## dev.54

- Diagnóstico del teclado grande en Firefox: cada línea «tecla … → ventana … ok=True» de `desktop-tag.log` lleva ahora `foco=0x…` (la ventana de X que tiene el foco de teclado justo después de devolvérselo a la app). Si no es la de la app ni una hija suya, las letras no llegan a la caja de texto aunque salga `ok=True`.

## dev.53

- **Música rota tras recargar la interfaz:** confirmado en el equipo que, tras una recarga de Steam/Decky (p. ej. instalar un zip) con la música sonando, la música deja de sonar y solo avanza el contador; en PipeWire no hay stream de Steam. Un reinicio de la sesión lo arregla; relanzar solo la interfaz no. Ahora, al detectar el ritmo raro (2 ventanas seguidas), el plugin **primero intenta reabrir el audio con pausa + play** y, si vuelve a fallar, pausa y avisa de que hay que reiniciar Steam. [H] la reapertura no está confirmada; si no funciona, el reinicio de sesión sigue siendo la única salida. Regla práctica mientras tanto: pausa la música antes de instalar o recargar.

## dev.52

- **Música «acelerada» sin sonido:** con tus datos del 23-11 (sin ningún stream de Steam en PipeWire; solo los canales de Bazzite en `Corked`) queda claro que Steam pierde su salida de audio y su contador corre solo. El detector de ritmo raro (más de 3× el reloj en ventanas de 6 s), que desde 0.33 solo anotaba, vuelve a **pausar la música** cuando lo ve en dos ventanas seguidas (un salto manual de la barra no lo dispara). La miga dice que hay que reiniciar Steam para que reabra el audio. [H] sin probar en el equipo.

## dev.51

- `pad.log` anota siempre los combos (Steam+Y, Y→Steam, Select+Y, Steam+A); el tope de botones sueltos sube de 60 a 150 (con 60 el log se llenaba en minutos y no quedaba rastro de las pruebas).

## dev.50

- **Select + Y abre/cierra el teclado grande** sin pasar por el botón Steam (así no aparece un instante el menú de Steam). Select ya no manda Esc al pulsarlo sino al soltarlo, y solo si no se usó con Y. Steam + Y sigue valiendo.
- **Puntero al doble de tamaño** (64 px en lugar de 32).
- Pruebas de Python puestas al día con el puntero hueco y con LB/RB (Ctrl+Re Pág / Ctrl+Av Pág).

## dev.49

- **Steam + Y no abría el teclado:** en tu `pad.log` Steam avisa de su botón *después* de la Y («308 pulsado/soltado, 316 pulsado/soltado»), así que el backend nunca veía a Steam pulsado con la Y y no salía `kb.combo`. Ahora también cuenta Y seguida de Steam en menos de 1 s (la Y ya habrá mandado Ctrl+L a la app; es un efecto menor). Steam + Y en el orden contrario sigue valiendo.
- **Teclado «sin overlay» tras cerrarlo con B:** la ruta del teclado volvía a montarse (entrada vieja del historial de Steam) con el overlay apagado y no se veía. Si la ruta aparece sin haberla abierto nosotros, sale de ella sola.
- **LB/RB en los navegadores:** pasan de Ctrl+Mayús+Tab / Ctrl+Tab a Ctrl+Re Pág / Ctrl+Av Pág (también cambian de pestaña en Firefox y Edge). En tu log, al pulsar LB Steam se llevó el foco y abrió su barra a la vez; sospecha (sin confirmar) de que Steam reaccione a Ctrl+Tab.
- **Puntero Xbox más fiel:** gota hueca de trazo blanco, anillo central y triángulo junto a la punta (la mano la rellena de blanco translúcido). El tema sube a versión 3 y se regenera solo.

## dev.48

- **Puntero Xbox en forma de gota invertida** (círculo con la punta arriba a la izquierda; la zona activa del clic está en la punta), como el del Xbox; la mano lleva un anillo y el cursor de texto sigue siendo la barra. El tema guardado lleva ahora un número de versión (`version`): al cambiar el dibujo se regenera solo, sin borrar nada a mano.
- **Teclado grande rediseñado:** filas escalonadas como un teclado real (Tab, Bloq, Mayús, Intro y ⌫ en su sitio), teclas más grandes, flechas siempre visibles junto a la barra espaciadora (se repiten al mantener), «Más» con atajos (Todo, Copiar, Pegar…) y Esc/Inicio/Fin/Re Pág/Av Pág/Supr; chivato de los botones del mando en la línea de vista previa. Mismo mando: X borra, Menú espacio, Start Intro, B cierra.

## dev.47

- **Puntero Xbox desde el propio plugin** (chip «Puntero Xbox» en la franja de apps abiertas; apagado por defecto): en vez de pedirle a cada app que lea un tema (Firefox/Edge Flatpak no lo hacían), el backend cambia en el servidor X la imagen de los cursores de la app por nombre (`XFixesChangeCursorByName`: «default», «pointer», «text»…); gamescope dibuja lo que X le da. Se repite cada 0,3 s con una app delante (cada cursor nuevo se cambia una vez). Al apagarlo, las apps ya abiertas lo conservan hasta reabrirlas. El tema se genera solo en `settings/…/cursors`. Prueba con Xvfb: `tests/py/test_cursor_skin.py`. [H] que gamescope refresque el dibujo al cambiar la imagen.

## dev.46

- **Causa probable de que el QAM se colgara tras cerrar una app por fuera (`flatpak kill`) y de las pantallas negras:** cuando una ventana que seguimos desaparecía, la primera petición de X sobre ella (`XGetGeometry`, `XResizeWindow`, `XSetInputFocus`) hacía que Xlib llamara a `exit()` y matara **todo el backend** del plugin (reproducido en el banco: el proceso sale con código 1). Ahora hay un manejador de errores de X que no hace nada y la petición simplemente falla. Prueba: `tests/py/test_xerr.py`.
- **Apps cerradas por fuera:** el vigilante (cada ~3 s con apps abiertas) olvida las ventanas que ya no existen y quita de la capa base de gamescope el número de la app si era su última ventana (`desktop-tag.log`: «ventana cerrada por fuera»; línea de tiempo: `ventana_cerrada_fuera`).

## dev.45

- **Teclado grande con el mando: Steam + Y** abre el teclado desde cualquier app de escritorio y lo cierra si ya está abierto (el backend lo avisa con el evento `qam_kb`; no manda nada a la app). Y sola sigue siendo la barra de direcciones. Cerrar con B ya no vuelve atrás dos veces. Abrirlo al tocar un campo de texto: pendiente (hace falta saber qué campo tiene el foco; se estudia AT-SPI).
- `cursor-xbox.sh`: la ruta de iconos ahora incluye `/run/host/user-share/icons` (la que ve el sandbox de Flatpak) y hay `--diag` para ver qué carpeta ve cada app. [H] sin verificar.

## dev.44

- **Al descargar el plugin (actualizar o reiniciar Decky) se limpia la capa base de gamescope y el overlay** de las apps que abrimos; antes quedaban apuntando a una app sin dueño y Steam podía quedarse debajo con la pantalla negra. Registrado en `desktop-tag.log` («descarga del plugin»). Causa del negro sin confirmar; es la hipótesis que mejor encaja con que ocurra justo tras instalar una dev con una app abierta.

## dev.43

- **Apps del equipo mejor organizadas**: secciones Abiertas · Favoritas (las agregadas a QAM) · Recientes (últimas 5 abiertas) y debajo los grupos, **plegables** (más de 5 apps arrancan plegados; se recuerda lo que despliegas). Cada app sale una sola vez; en las secciones de arriba la fila indica su grupo.
- Los navegadores (Firefox, Edge…) ya no pasan por el ajuste de ventana a pantalla completa: ya arrancan a su tamaño.

## dev.42

- Stremio arranca a pantalla completa: ~3,5 s tras abrir se le manda **F11** una sola vez por ventana (`desktop-tag.log`: «pantalla completa automática»). Sin verificar; si lo pone al revés, avisa.

## dev.40

- **Teclado grande más pequeño** (~⅓ menos): teclas de 32 px, y atajos + navegación (Tab, flechas, Inicio…) plegados bajo «Más».
- **Mando fluido**: X/secundario = borrar, Start = Intro, Menú = espacio, B = cerrar; el foco empieza en medio del teclado; ⌫ y flechas se repiten al mantener (ratón/dedo). Cada botón del mando deja una línea en keyboard.log para ajustar el mapeo.
- **Puntero estilo Xbox**: `scripts/cursor-xbox.sh` crea el tema Xcursor «qam-xbox» (círculo, mano y texto) y lo aplica a Firefox/Edge Flatpak (`--quitar` lo revierte). Prueba: sin verificar en gamescope.
- **Apps a pantalla completa**: tras abrir/mostrar, la ventana de cualquier app de escritorio se ajusta al tamaño de la pantalla. (dev.41: se quita `--fullscreen` a Stremio, que lo rechaza y no arranca.)

## 0.54.0

Apps › pestaña «Steam»: apps de escritorio del equipo (Flatpak, AppImage, sistema).

- «Abrir» lanza la app dentro de la **sesión del usuario** con `systemd-run --user` (Decky corre como root y su servicio hacía fallar el sandbox de Firefox: «CanCreateUserNamespace EPERM»; el log real de Carlos) y espera 1,5 s; si se cierra con error, el aviso dice por qué (última línea de su salida, `desktop-run.log`).
- Cada app se abre en su propia unidad (`qam-desk-<hash>`): «Abrir» pasa a «Cerrar» mientras está abierta (`desktop_running`, `desktop_stop`; se refresca cada 6 s con la pestaña abierta).
- **Ventana visible en Game Mode:** gamescope solo muestra ventanas con la propiedad X `STEAM_GAME`; tras abrir (~20 s) se pone `STEAM_GAME=1` a las ventanas nuevas (grandes) de la app con `xwininfo`/`xprop`. [H] probado a mano con Firefox por Carlos (herramientas presentes); el automático sin verificar.
- **Menú de la app** (mantener pulsado ~0,65 s en táctil, o X con el mando, sobre un icono del cajón/Inicio o una fila de Apps › Steam): Mostrar · Minimizar (quita `STEAM_GAME`: Steam vuelve a verse y la app sigue abierta) · Cerrar (SIGTERM a la unidad) · Forzar cierre (SIGKILL). Las abiertas llevan «●» en el cajón. `desktop_minimize`, `desktop_kill`.
- El menú también sale en las apps de QAM (MiniTube…): su manifiesto puede declarar `controls` (`show`, `minimize`, `close`, `kill` → argumentos del lanzador); MiniTube lleva `open`/`mini`/`close`/`kill`. `apps_control(id, acción)`.
- **Capa base de gamescope (dev.9):** Steam elige qué app se ve con la propiedad raíz `GAMESCOPECTRL_BASELAYER_APPID` (p. ej. `413091, 769`: la primera con ventana gana; 769 = Steam). Cada app de escritorio lleva su propio número en `STEAM_GAME` (`app_gameid`) y se antepone a esa lista (Steam queda de reserva; el QAM sigue encima). Se reafirma cada ~3 s tras abrir; Minimizar/Cerrar/Forzar la quitan. [H] sin verificar en el equipo.
- **Interfaz de Steam sobre la app (dev.10):** el volcado de Carlos mostró que con un juego y el QAM abierto la ventana «Steam Big Picture Mode» lleva `STEAM_OVERLAY=1` (con Firefox, 0): es lo que hace que gamescope dibuje la interfaz de Steam encima. Al abrir el panel con una app de escritorio abierta se pone a 1 (`desktop_overlay`) y al cerrarlo vuelve al valor anterior. [H] sin verificar; el fondo de Steam puede tapar la app mientras el panel está abierto.
- **Apps de QAM con ventana X (dev.11):** Forgeinator (pygame) arrancaba pero gamescope no mostraba su ventana. Al abrir una app de QAM sin argumentos (`apps_run`) se marca igual que las de escritorio (clave `qam:<id>`: `STEAM_GAME` propio + capa base); el menú Minimizar/Cerrar/Forzar la quita. Las ventanas de Steam/mangoapp/gamescope nunca se marcan.
- **Marcado por PID (dev.12):** el log de Carlos mostró que Forgeinator, ya abierto, no tenía «ventanas nuevas» (no se marcó) y que la tarea de Forgeinator se llevó las ventanas de un Firefox abierto a la vez (peleaban por la capa base). Las apps de QAM se reconocen ahora por el PID de la ventana (`_NET_WM_PID` ∈ procesos con su carpeta), también si ya estaban abiertas; una ventana marcada por una app no la toca otra (`_claims`).
- **Menú y «●» en todas las apps de QAM (dev.13):** las que no declaran `controls` (Forgeinator) tienen ahora opciones nativas: Mostrar (abre si está cerrada), Minimizar, Cerrar (SIGTERM a sus procesos) y Forzar cierre (SIGKILL). Los procesos se reconocen por su carpeta (ruta real, la dada y `qam-apps/<carpeta>/`: Bazzite enlaza /home → /var/home). `apps_running` marca «●» en el cajón.
- **Apps sin la caja de instalación (dev.14):** se quita la tarjeta «Apps de QAM» de debajo de la rejilla. Las opciones de cada app (actualizar, volver a la anterior, añadir a Steam, acciones rápidas, desinstalar) salen del menú largo / X › «Opciones…». Al final de la rejilla hay un mosaico «Tienda» (un `+`): por ahora instalar desde .zip, carpeta o «en su sitio»; después, la lista de apps pensadas para Big Picture.
- **Apps de QAM con la pantalla de la sesión (dev.15):** `apps_run` lanzaba con el entorno de Decky (sin `DISPLAY` ni `XAUTHORITY`): Forgeinator (pygame) corría sin poder abrir ventana — por eso nunca hubo nada que marcar (`/proc/<pid>/environ` sin DISPLAY, ninguna ventana con su PID). Ahora se le pasan `DISPLAY`, `XAUTHORITY` y `WAYLAND_DISPLAY` del gestor `systemd --user` y, si Decky es root y la app tiene menú nativo, se lanza como el usuario de la sesión (`runuser`).
- **Apps abiertas a mano en el menú de Apps y cierre de las que escapan (dev.16):** una app de escritorio abierta desde Apps › Steam sin agregarla a QAM aparece mientras esté abierta como icono con «●» en el cajón (Inicio y Apps) con su menú (Mostrar/Minimizar/Cerrar/Forzar). «Abierta» ya no depende solo de la unidad: también cuenta una ventana marcada viva (apps que delegan en otro proceso, como KDE Connect, terminan su unidad al instante). Cerrar y Forzar cierre envían además SIGTERM/SIGKILL a los procesos dueños de sus ventanas marcadas (nunca PIDs < 100). `desktop_running` devuelve también nombre e icono.
- **Mando como ratón (dev.26, ajustado en dev.27):** con una app de escritorio delante (y no el menú de Steam), el mando hace de ratón y teclado como en un navegador de Xbox: stick izquierdo = cursor, derecho = desplazar, A = clic, X = clic derecho, L3 = clic central, B = atrás, Y = barra de direcciones, LB/RB = pestaña anterior/siguiente, cruceta = flechas (con repetición), LT/RT = Re Pág/Av Pág, Start = Intro, Select = Esc, R3 = zoom 100 %. Nuevo `py_modules/qam_pad.py`: lee los nodos `js` de `/proc/bus/input/devices` y envía con XTest por ctypes (probado contra Xvfb; el mapeo y la lectura, con eventos simulados). Interruptor «Mando: ratón / normal» en la franja de Inicio; registro en `pad.log`. **Rendimiento (dev.27):** dev.26 comprobaba el primer plano cada 0,3 s lanzando `runuser`+`systemctl`+`xprop`; ahora lee `GAMESCOPE_FOCUSED_APP` de la propiedad de X con una conexión propia, sin procesos, y duerme sin apps de escritorio abiertas. [H: que el mando llegue a esos nodos con Steam Input activo; que Steam no mueva ya el cursor por su cuenta (se vería doble)]
- **Caja negra: línea de tiempo y vigilante (dev.39):**
  - `timeline.log` (JSON, una línea por evento, 300 KB): panel abre/cierra, teclado (grande y de Steam) abre/cierra/falla, overlay on/off **con el motivo** (panel, teclado), apps abrir/mostrar/minimizar/cerrar/volver a Steam, mando activo/inactivo y Steam+A (la petición del QAM), y un `estado` cada vez que cambia el foco, la capa base, el overlay o el tamaño de la ventana de delante.
  - **Vigilante** (1 s con apps o interfaz abiertas, 4 s si no; sin lanzar procesos): anota `anomalia` + `contexto` (los últimos 12 eventos) para: `app_oculta_sin_ui` (la app queda debajo de Steam sin interfaz nuestra), `overlay_sin_ui`, `ventana_pequena`, `teclado_sin_overlay` y `qam_no_aparece` (Steam+A sin panel en 2,5 s). Lo único que se arregla solo es `ventana_pequena` (ventana a pantalla completa).
  - **Reparar** (chip en la franja de apps abiertas, `desktop_repair`): salida de emergencia; ventanas a pantalla completa y overlay a 0 si lo subimos nosotros. No cierra apps.
  - Nada de lo escrito llega a ningún registro (prueba). `scripts/logs.sh` incluye `timeline.log`. Pruebas en `tests/py/test_blackbox.py`.
- **Teclado grande: único teclado, más completo, y registros (dev.38):**
  - Se quita el teclado pequeño del QAM; la franja de apps abiertas tiene un solo chip «Teclado» (abre el grande).
  - Teclas grandes, barra espaciadora ancha, **Ctrl** y atajos (Todo, Copiar, Pegar, Cortar, Deshacer, Dirección, Pestaña +, Cerrar pestaña), Inicio/Fin y Re/Av Pág. Aviso rojo en la línea de vista previa si algo falla.
  - **Privacidad:** el registro (`desktop-tag.log`) ya no anota lo que escribes (antes salía cada carácter, podía ser una contraseña): solo «N carácter(es)» y las teclas con nombre. `keyboard.log` anota abrir/cerrar y fallos.
  - `scripts/logs.sh` → `~/qam-logs-<fecha>.tgz` con todos los registros, versiones, estado de gamescope y ventanas **sin títulos** (podrían ser páginas que visitas). Prueba en `tests/sh/test_scripts.sh`.
- **Teclado grande sobre la app (dev.37, experimento):** ruta propia `/qam-rail/teclado` (transparente, teclado abajo, sin la fila de juegos de Steam) para ver la app por encima del teclado. Entrada: franja de apps abiertas → «Teclado grande» (cierra el panel y lo abre); «Cerrar teclado» o B vuelven. Las teclas usan el mismo `desktop_key` (confirmado en el equipo: Firefox recibe lo escrito). [H] que Steam deje la ruta transparente; si no, queda el teclado del panel. Prueba en `tests/bigKeyboard.test.ts`.
- **Teclado propio del panel (dev.36):** Steam dibuja su teclado sobre su pantalla de inicio (la fila de juegos tapa la app), así que se añade un teclado en español dentro del QAM: franja de apps abiertas → «Teclado». Mayús, Bloq, AltGr, Espacio, ⌫, Intro, Tab, Esc, flechas y Re/Av Pág; una línea muestra lo escrito porque la app queda tapada. Backend `desktop_key`: pone el foco de X en la ventana de la app de delante y escribe con XTest (busca la tecla y el nivel de cada carácter: ñ, ¿, @, €…). [H] que gamescope deje mover el foco con el panel abierto; cada pulsación queda en `desktop-tag.log` (`tecla … ok=`). Pruebas en `tests/qamKeyboard.test.ts` y `tests/py/test_anim.py`.
- **Sin redimensionar con el overlay subiendo (dev.35):** en el registro, la caída de Steam del 12:15 coincide con que la animación de dev.32 seguía redimensionando Firefox cuando subió el overlay del teclado (el 12:13, sin solape, funcionó). Ahora `desktop_overlay(True)` cancela la animación en curso: termina a pantalla completa y no se redimensiona con el overlay arriba. [H] causa de la caída no confirmada; es un solape evitable. Prueba en `tests/py/test_anim.py`.
- **Teclado de Steam sobre las apps (dev.34):** `SteamUIStore.ActiveWindowInstance.VirtualKeyboardManager.ShowVirtualKeyboard` sí abre el teclado (confirmado en el equipo con `keyboard.log`), pero quedaba debajo de la app. Ahora se sube `STEAM_OVERLAY=1` mientras `m_bIsVirtualKeyboardShowing` es verdadero y se baja al ocultarse (tope 5 min; si no se puede leer, a los ~2 s). Pruebas en `tests/v0501.test.ts`. [H] que lo escrito llegue a la app.
- **Mando: Steam + botón ya no hace clic en la app (dev.33):** al abrir el QAM con el botón Steam (316) y A, el A llegaba a la app como clic izquierdo. Ahora los botones pulsados con Steam sostenido (y 0,5 s después de soltarlo) se ignoran. Prueba en `tests/py/test_anim.py`.
- **Animación al volver de QAM, mando y teclado (dev.32):**
  - **Animación:** al cerrar el panel, la app aparece al 78 % (gamescope respeta el tamaño y la centra) y crece hasta pantalla completa en ~0,2 s. Interruptor «Animación: sí/no» en la franja de apps abiertas (`desktop_anim`). Siempre acaba a pantalla completa, también si algo falla. [H] fluidez en Edge/Firefox por el redibujado.
  - **Mando:** `pad.log` ya no se llena con el «Permission denied» de `event10` (se anota una vez); anota cada botón (primeros 60) con su dispositivo y detecta la **doble entrada** (el mismo botón por `event15` y `event20`), que cuenta una sola vez.
  - **Teclado de Steam:** «Teclado en pantalla» prueba además los gestores de teclado de la interfaz de Steam y anota cada intento y la lista de métodos en `keyboard.log`, para saber por dónde se abre. [H] sin confirmar que alguna vía lo abra.
  - Pruebas en `tests/py/test_anim.py`.
- **Actualizaciones: certificados SSL (dev.31):** la causa real de que no aparecieran actualizaciones era `CERTIFICATE_VERIFY_FAILED` (el Python de Decky no trae certificados raíz). Las peticiones a GitHub (comprobar y descargar) ahora usan el paquete de certificados del sistema (`/etc/pki/tls/certs/ca-bundle.crt`, `/etc/ssl/certs/…`) o certifi, siempre con verificación activada.
- **Desinstalar app: ya no dice «desinstalada» si la carpeta sigue (dev.30):** `apps_uninstall` borraba con `ignore_errors` y daba por buena la desinstalación aunque quedara la carpeta (y se perdía su registro). Ahora comprueba que la carpeta ya no existe; si no, conserva el registro, devuelve el motivo («No se pudo desinstalar …») y lo anota en `updates.log` junto con el resultado del script de desinstalación. Prueba en `tests/py/test_appupd.py`.
- **Actualizaciones de apps: ya no fallan en silencio (dev.29):** «Buscar actualización» en las Opciones de una app decía solo «Buscando…» y luego nada: un error de red, «al día» y «hay una nueva» se veían igual. Ahora avisa del resultado («Forge: hay una versión nueva (3.18)», «está al día (v3.15)», «No se pudo comprobar: …»), deja el error a la vista en la tarjeta y cada comprobación queda en `updates.log` (app, versión, `force`, estado, última versión, error). Prueba de extremo a extremo `tests/py/test_appupd.py`: con caché de antes de la release y `force`, el backend devuelve «update 3.15 → 3.18». [H: la causa en el equipo de Carlos; si es de red/certificados, saldrá en `updates.log`]
- **Rendimiento al abrir el panel con apps abiertas (dev.28):** al abrir el QAM con Firefox/Edge abiertos se lanzaban unas 18 órdenes del sistema a la vez (la franja, la fila de apps y el modo overlay pedían cada uno `desktop_running`, de seis procesos, la mitad `runuser … systemctl show-environment` repetidos). Ahora: la sesión del usuario se guarda 60 s (`_user_session`), `desktop_running` se comparte entre peticiones simultáneas y vale 1,5 s (abrir/cerrar/minimizar/forzar lo invalida), la interfaz comparte la petición en vuelo (`loadRunning`), y el overlay recuerda la ventana de Steam (antes recorría `xwininfo -root -tree` cada vez) y ya no lee el valor previo. Las operaciones lentas (>250 ms) se anotan en `desktop-tag.log` como «lento: …» y el overlay lleva su duración. Prueba nueva `tests/py/test_perf.py`. [H: cuánto se nota en el equipo]
- **Apps abiertas en Inicio (dev.25):** con alguna app de escritorio abierta, Inicio muestra arriba una franja «Apps abiertas» (tocar el nombre la muestra) y «Volver a Steam» (las deja abiertas pero fuera de pantalla). Los botones Subir/Bajar y el teclado que llevaba esta versión se quitaron en dev.27: con el panel abierto la app no se ve, así que no servían.
- **Apps tapadas por la interfaz de Steam (dev.24):** confirmado en el equipo: con la app abierta, `STEAM_OVERLAY` de la ventana de Steam se quedaba en 1 y gamescope dibujaba Steam encima (la app seguía corriendo, con sonido); al ponerlo a 0 la app aparecía. Causa: al cerrar el panel se restauraba el valor leído al abrirlo, que ya era 1 (lo pone Steam al abrir el QAM). Ahora al cerrar siempre vuelve a 0.
- **Edge no aparecía al abrirlo (dev.23):** desde dev.20 una app «en marcha» (por `flatpak ps`) solo se «volvía a mostrar»; si estaba viva pero sin ventana (Edge/Chromium con «seguir en segundo plano», o cerrado con su propia X) no se mostraba nada. Ahora, si no hay ventana que mostrar, se lanza de nuevo (el navegador reenvía a su proceso y abre una ventana), con una unidad aparte si la nuestra seguía activa. Queda anotado en `desktop-tag.log` («en marcha sin ventanas»). [H: causa sin confirmar en el equipo]
- **Mando: bajar desde la barra de filtro (dev.22):** en Apps › Steam la cruceta se quedaba en Todas/Flatpak/AppImage/Sistema y no bajaba a las apps. Red de seguridad: si arriba/abajo no tiene destino en el modelo de filas, va al elemento más cercano en esa dirección, y lo anota en las migas de sesión («mando: abajo sin destino desde…») para diagnosticar la causa real. [H: causa sin confirmar]
- **Prueba de navegación (dev.21):** el recorrido ahora también prueba izquierda y vuelve a filas con algo sin visitar (en dev.20 solo bajaba y daba por «inalcanzables» las columnas izquierdas de filas de dos columnas). Solo mide el modelo de filas de QAM Rail, no el foco nativo de Steam.
- **«Mostrar» una app ya abierta (dev.20):** con la app abierta pero minimizada, o abierta fuera de QAM Rail (Firefox seguía sonando sin verse), «Mostrar» no hacía nada porque solo se marcaban ventanas nuevas. Ahora vuelve a marcar sus ventanas (las que ya reclamó o las que casan por clase con el nombre) y a poner la capa base. Prueba nueva en Diagnóstico: «Navegación con el mando» (recorre la pestaña abierta con la cruceta y guarda qué se alcanza).
- **Apps del equipo, rehecha (dev.19):** ya no salen los accesos a juegos de Steam (`steam_app_N`, `steam steam://…`, `-applaunch`): están en la biblioteca. Cada app es UNA parada del mando (antes eran 3–4 chips por app): A abre o muestra, X o mantener pulsado abre el menú (Mostrar/Minimizar/Cerrar/Forzar, Agregar/Quitar de QAM, tamaño y táctil de navegadores). Las abiertas van arriba en «Abiertas» con «●»; grupos en orden fijo (Navegadores, Multimedia, Juegos y emuladores, Herramientas, Oficina, Desarrollo, Otras).
- **Navegadores, arreglos (dev.18):** las opciones no se notaban porque un navegador ya abierto reenvía a su instancia y descarta las opciones: ahora cerrar/matar usa `flatpak kill <id>` y el menú tiene «Reiniciar para aplicar». Firefox: zoom y táctil por `user.js` del perfil (`layout.css.devPixelsPerPx`, `dom.w3c_touch_events.enabled`), ya no `GDK_DPI_SCALE`. Chromium/Edge: opción «Pantalla completa / Con pestañas» (`--start-maximized`). Las apps Flatpak en marcha según `flatpak ps` aparecen en Apps aunque no las abriera QAM Rail (ventana de Edge no detectada). [H: efecto en Firefox sin verificar]
- **Ajustes de lanzamiento de navegadores (dev.17):** en el menú de un navegador (Chromium/Edge/Firefox): tamaño de la interfaz 100–200 % y táctil sí/no, guardados por app (`desktop-opts.json`) y aplicados al abrirla de nuevo. Chromium: `--force-device-scale-factor` y `--touch-events=enabled`; Firefox no tiene opción de línea de órdenes: `GDK_DPI_SCALE` y `MOZ_USE_XINPUT2` (con `--env=` en Flatpak) [H: el efecto en Firefox sin verificar]. La ventana ocupa siempre la pantalla en Game Mode: el «tamaño» es el zoom.
- Diagnóstico de ventanas: `desktop-tag.log` (qué ventanas vio, resultado de `xprop`, líneas `capa base +/-`).
- «Agregar a QAM» pone la app en Apps (y en la fila de Inicio) de este panel, con su icono, y se abre desde ahí. **No se crea nada en Steam.** `desktop-pins.json`.
- Flatpak: se quitan las marcas `@@u`/`@@`/`--file-forwarding` del `Exec` (sin archivos no hacen falta).
- Navegadores Chromium con `--start-fullscreen`; Firefox no (no hay opción fiable).
- Filtro por origen, grupos por categoría, dos filas por app para el mando.
- Backend: `desktop_plan`, `desktop_run`, `desktop_pins`, `desktop_pin_set`.
- [H] Sin verificar en el equipo: que la ventana de la app se vea en Game Mode al lanzarla así (gamescope).

## 0.53.0

Canales estable / dev: dos copias de QAM Rail a la vez.

- **Estable** (`qam-rail`): se actualiza desde GitHub (como hasta ahora). **Dev** (`qam-rail-dev`, nombre «QAM Rail Dev»): se actualiza con zips y `install.sh --dev`; sin updater de GitHub; ajustes propios (`settings/qam-rail-dev`). Las apps (`~/homebrew/qam-apps`) se comparten.
- Solo una dibuja el QAM; la otra queda en pausa (no toca el QAM ni arranca nada de fondo) y su panel de Decky ofrece «Activar». Con dev instalada, manda dev.
- Cambio de canal: desde el QAM (Más › «Versión instalada», pide confirmación y reinicia Decky) o por terminal: `./canal.sh estable|dev|estado`.
- Red de seguridad: si dev no llega a arrancar bien 2 veces seguidas, el panel vuelve solo a la estable y lo avisa con un aviso de Decky.
- `package.sh --dev [N]` genera `qam-rail-dev-X-dev.N.zip` (carpeta, nombre y versión de dev; no toca `SHA256SUMS`). `install.sh --dev` (o pasar un zip dev) lo instala al lado de la estable y lo deja activo.
- Nuevo `scripts/canal.sh`; se publica en la release junto a `install.sh`.
- Corrección (dev.2): el nombre del plugin va incrustado en el bundle (`@decky/api` conecta con el backend por ese nombre), así que `package.sh --dev` ahora **recompila** con «QAM Rail Dev» y comprueba el nombre antes de empaquetar. En dev.1 el bundle seguía llamándose «QAM Rail», hablaba con el backend de la estable y las dos copias se quedaban en pausa (el QAM no abría).

## 0.52.0
- **QAM Rail se actualiza desde el QAM:** Más › Actualizaciones (buscar, instalar con confirmación, «Volver a X», canal estable/beta). Verifica SHA-256 (obligatorio), guarda copia (últimas 3), cambia la carpeta por renombrado y reinicia Decky.
- `scripts/instalar.sh`: primera instalación en un dispositivo nuevo (revisa Decky, Panel de Control, `wpctl`, `bluetoothctl`, `nmcli`, `flatpak`…; `--doctor` solo revisa).

## 0.51.2
- `scripts/install.sh --latest [--beta] | --version X | --check`: actualiza desde GitHub Releases con SHA-256 obligatorio, copia de seguridad y solo las últimas 5 copias.
- `scripts/limpiar.sh`: ordena la carpeta de trabajo (zips viejos → `_archivo/`, primero solo muestra el plan).
- Pruebas de ambos scripts en CI (`tests/sh/test_scripts.sh`).

## 0.51.1
- Escáner de apps de escritorio (`qam_desktop.py`, backend `desktop_scan`): Flatpak, AppImage de Gear Lever o sueltos (marca `AI\x02`), apps del sistema; agrupadas por categoría, sin ejecutar nada y con `Exec` de shell rechazados. La interfaz llega en 0.52.
- `package.json`: repositorio `pascaltll/qam-rail`.

## 0.51.0
- Actualizaciones de apps de QAM desde GitHub Releases: consulta con ETag como mucho cada 6 h y solo con el panel abierto (botón «Buscar ahora»), canal estable/beta según el manifiesto, descarga solo desde hosts de GitHub (HTTPS), verificación obligatoria con `SHA256SUMS` y la misma tubería con vuelta atrás. Nada se instala solo.

## 0.50.1
- Licencia GPL-3.0-only.
- «Teclado en pantalla» (Más) siempre visible: método interno de Steam, luego `steam://open/keyboard` en el cliente y, al final, `steam -ifrunning` desde el backend. Por verificar en el equipo.
- Repositorio listo para GitHub: CI, release con `SHA256SUMS`, `.gitignore`.

## 0.50.0
- Estándar de apps de QAM (manifiesto esquema 1) y tubería de instalación: staging, SHA-256, descompresión segura, confirmación, intercambio atómico, prueba de estado y reversión automática.

## 0.49.7
- Color ya no se atasca con ↑/↓ en «Imagen y sonido».
- Regla de volumen al 100 % en altavoces (por verificar en el equipo).

Historial anterior: ver `QAM-RAIL-ARQUITECTURA.md`.
