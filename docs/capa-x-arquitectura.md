# Capa X: arquitectura del gestor de apps (diseño, 25-nov)

Complementa `docs/capa-x.md` (cómo se ve y se prueba la capa X). Aquí: hacia dónde crece. **Estado: diseño + piezas puras probadas; aún NO conectadas al plugin** (`py_modules/qam_edge.py`, `py_modules/qam_appstate.py`, `tests/py/test_edge.py`). Lo no comprobado en la Ally se dice «sin confirmar».

## Objetivo
La capa X alberga (1) apps de escritorio (Firefox, Edge, Stremio…) y (2) apps propias de Carlos pensadas para Big Picture. Quiere una experiencia de tablet: gestos desde los cuatro bordes con resultado, cambio entre apps, transiciones cuidadas, todo robusto y con pruebas.

## Piezas
| Pieza | Qué hace | Dónde | Estado |
|---|---|---|---|
| Reconocedor de borde | dedo → `edge.start/progress/commit/swipe/cancel` | `qam_edge.EdgeRecognizer` | puro, probado |
| Tabla de gestos | borde → acción (`qam`, `keyboard`, `switcher`, `back`, `home`, `notifications`, `none`) | `qam_edge.GestureTable` | puro, probado |
| Estado de apps | `closed → starting → visible ⇄ background → minimized`, `hung` | `qam_appstate.step` | puro, probado |
| MRU / cambiador | apps por uso reciente, «anterior», ciclo | `qam_appstate.mru_*`, `cycle` | puro, probado |
| Plan de transición | `none` / `cut` / `cover` con presupuesto en ms | `qam_appstate.plan_transition` | puro, probado |
| Conexión al mando/táctil | alimentar el reconocedor desde `TouchScroll` y ejecutar la acción | `PadRunner` | **pendiente** |
| Ejecutor de transiciones | aplicar los pasos (`overlay_on`, `base_swap`…) | `main.py` | **pendiente** |

## Gestos de borde
- Franja de 36 px; recorrido mínimo 140 px hacia dentro, ≤ 0,9 s, ≥ 120 px/s, desvío lateral ≤ 0,6. Un segundo dedo, ir hacia fuera o torcerse cancela (`edge.cancel` con `reason`).
- `edge.progress` (fracción 0–1) permite animar mientras se arrastra; `edge.commit` avisa al pasar 90 px; `edge.swipe` confirma al soltar.
- Esquinas: manda el eje dominante del movimiento.
- Propuesta de tabla por defecto (**pendiente de que Carlos la confirme**): arriba → QAM, abajo → cambiador de apps, izquierda → atrás, derecha → nada.
- **Conflicto a resolver:** la app de delante usa sus propios bordes (barra de Firefox arriba, scroll lateral). `GestureTable.resolve(edge, blocked)` ya admite que una app reserve bordes (manifiesto); falta decidir la política por defecto (franja reservada o gesto más deliberado, p. ej. empezar fuera de la pantalla no es posible en táctil capacitivo: el borde físico es el único).
- Cómo se conectará: `TouchScroll` ya recibe el dedo; el reconocedor corre en paralelo y, si hay `edge.start`, el scroll no debe empezar hasta saber que no es borde (≈ 90 ms) — **medir** el coste en la sensación del scroll antes de activarlo.

## Estados de una app
Ver `qam_appstate._T`. Reglas: los eventos que no aplican no hacen nada (las órdenes llegan repetidas o desordenadas); `visible` = su gid va primero en `GAMESCOPECTRL_BASELAYER_APPID`; `minimized` = sin `STEAM_GAME`. Hoy el estado está repartido en `_claims`, `_desk_tag`, la capa base y el overlay: el objetivo es que un único objeto lo decida.

## Contrato de una app propia compatible (borrador)
Manifiesto con: `id`, cómo se lanza, `gid` (de `app_gameid(id)`), cómo se reconoce su ventana (clase o PID), si es de pantalla completa, y qué bordes reserva. Obligaciones: respetar `STEAM_GAME`, no redimensionar por su cuenta, abrir menús como ventanas override-redirect (se etiquetan solas desde dev.116). **Sin diseñar:** formato del manifiesto y dónde se guarda.

## Transiciones
**Lo que se puede hacer sin tocar la app** (medido el 25-nov): cambiar capa base y overlay, y dibujar con la interfaz de Steam por encima. **No sirve:** redimensionar la ventana (Firefox/Edge recomponen; dev.118 apagó esa animación) ni `_NET_WM_WINDOW_OPACITY` (no cambia lo que dibuja gamescope).
- `cut`: corte limpio (app ↔ Steam). Presupuesto 150 ms.
- `cover` (app A → app B): subir overlay, velo/deslizamiento de la interfaz de Steam, cambiar la capa base debajo, quitar el velo. Presupuesto 350 ms. **Sin confirmar** que el velo tape de verdad el cambio (la captura de gamescope no mostró el panel; falta una forma fiable de ver el overlay) y que el overlay de Steam sea opaco en el momento del cambio.
- Medición: el evento `overlay` de `timeline.log` ya da ms; hay que añadir `transicion` con origen, destino y ms, y un test en la Ally que falle por encima del presupuesto.

## Pruebas
- Puras (hechas): `tests/py/test_edge.py`. Reconocen los 4 bordes, esquinas, cancelaciones, tabla, estados, MRU y plan; rendimiento 0,02 ms por gesto (el bucle del mando es 60 Hz = 16 ms).
- Con Xvfb (pendiente): ventanas falsas que simulan dos apps, ejecutar `plan_transition` y comprobar capa base/overlay.
- En la Ally (pendiente): gestos sintéticos por el camino del táctil real (`scripts/capax_toque.py` como plantilla), tiempos de transición contra presupuesto, CPU con `steam-cpu.py` durante gestos.

## Orden de trabajo propuesto
1. Confirmar la tabla de gestos y la política de bordes reservados (decisión de Carlos).
2. Conectar el reconocedor a `PadRunner` detrás de un interruptor apagado por defecto y medir el efecto en el scroll.
3. Máquina de estados dentro de `main.py` sustituyendo `_claims` poco a poco, con pruebas de caracterización antes.
4. Cambiador de apps (interfaz) y transición `cover`; medir y decidir si `cover` merece la pena frente al corte.
