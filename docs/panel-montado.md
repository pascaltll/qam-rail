# Panel siempre montado: cómo se consiguió

Explorado el 15-12-2026 en una ROG Ally (RC71L, Bazzite, modo juego). **Es un experimento hecho desde la consola de
depuración: el plugin todavía no lo hace.**

## El problema

El panel es una ventana modal de Steam (`showModal`). Cada apertura construye todo el panel, y con la gráfica saturada eso
se nota como un parón. El QAM de Steam no se reconstruye: lo mantiene hecho y lo enseña.

## Cuánto se gana

Peor parón entre fotogramas al abrir (mediana de 12, sin la subida de potencia al abrir, con `scripts/carga.py` como juego).
«Ya montado» es enseñar un panel construido y escondido 2 s antes, incluido recuperar la pantalla. 0 = ningún hueco ≥ 50 ms.

| Potencia y carga | Abrir de cero | Ya montado |
|---|---|---|
| 10 W, gráfica al límite | 522 ms | 122 ms |
| 10 W, juego medio | 173 ms | 0 ms |
| 15 W, gráfica al límite | 210 ms | 0 ms |
| 15 W, juego medio | 88 ms | 0 ms |

## Lo que no sirvió

| Intento | Qué pasó |
|---|---|
| `display: none` en la ventana | Las flechas seguían moviéndose dentro del panel; el vigilante de panel fantasma lo cerraba (tamaño 0) |
| `visibility: hidden` y activar la pantalla principal | `Activate()` usa `FindModalDescendant() ?? this`: activar la principal activa la modal que tiene debajo |
| Además, desactivar su árbol de foco | Las flechas vuelven, pero **con un juego delante el foco de gamescope sigue en Steam** (`GAMESCOPE_FOCUSED_APP` = 769) |

## La solución: tres cosas a la vez

1. **Que no se vea:** `visibility: hidden` en la capa de la ventana (conserva el tamaño, así el vigilante no salta).
2. **Que no tenga el mando:** desactivar su árbol de navegación.
3. **Que Steam suelte la pantalla:** retirar su petición de composición.

La tercera es la clave. Cada ventana modal anota en `CompositionStateStore` una petición de nivel 2 llamada
`GamepadModalPosition`; mientras exista, gamescope dibuja y da el foco a Steam. Se ve en
`m_mapCompositionStateRequests`, y el estado resultante en `m_eLatestCompositionState`.

```js
const win = SteamUIStore.WindowStore.GamepadUIMainWindowInstance;
const comp = win.CompositionStateStore;
const trees = () => DFL.getGamepadNavigationTrees();
const main = trees().find((t) => String(t.id ?? t.m_ID) === "GamepadUI_Full_Root");
const panel = main.m_Root.m_element.ownerDocument.querySelector("[data-qrail-root]");
const tree = trees().find((t) => t !== main && t.m_Root?.m_element?.contains(panel));
const layer = panel.closest(".ModalOverlayContent").parentElement;

// esconder
layer.style.visibility = "hidden";
tree.SetIsEnabled(false);
tree.Deactivate();
main.Activate();
comp.ChangeMinimumCompositionStateRequest(2, null, "GamepadModalPosition");

// mostrar
layer.style.visibility = "";
comp.AddMinimumCompositionStateRequest(2, "GamepadModalPosition");
tree.SetIsEnabled(true);
tree.Activate();
tree.m_Root.BTakeFocus(3);
```

Comprobado con el benchmark haciendo de juego:

| Momento | Foco de gamescope | Peticiones de nivel 2 | Estado |
|---|---|---|---|
| Juego solo | el juego | 0 | 0 |
| Panel abierto | Steam (769) | 1 | 2 |
| Escondido | **el juego** | 0 | 0 |
| Mostrado otra vez | Steam (769) | 1 | 2 |
| Cerrado de verdad | el juego | 0 | 0 |

## Con el panel escondido

- Abrir y cerrar el menú de Steam: el panel sigue montado y el foco vuelve a la pantalla.
- Cambiar de página: el vigilante de navegación del plugin **cierra** el panel. Como la petición ya estaba retirada, Steam
  la retira otra vez y la cuenta queda en **-1**. Antes de cualquier cierre real hay que volver a añadirla. Después del
  cierre, además, el último árbol activo quedaba apuntando a la modal muerta: `main.Activate()`.

## Suspender y despertar (probado el 15-12)

`scripts/suspender.py`, con el benchmark como juego. Con el panel cerrado o abierto todo vuelve igual. **Con el panel
escondido**, al despertar el juego conserva la pantalla y los FPS, pero Steam **vuelve a dejar activo el árbol de la
ventana escondida**: en los menús las flechas irían a un panel invisible. Hay que volver a desactivarlo al reanudar.

## Lo que falta para hacerlo en el plugin

- Un interruptor apagado por defecto (`qam-rail:keep-mounted`).
- Botón B, botón QAM y tocar fuera: esconder en vez de cerrar. Navegar, abrir el QAM de Steam, recargar el plugin y la
  doble pulsación: recuperar la petición y cerrar de verdad.
- **Pausar el panel escondido:** sigue vivo, así que hay que parar sus lecturas periódicas y los avisos de «abierto»
  (impulso de potencia, capa sobre apps de escritorio, registro de foco) y volver a leer los datos al mostrarlo.
- El vigilante de panel fantasma y el de navegación tienen que saber que está escondido.
- Si falta `CompositionStateStore` (una actualización de Steam puede cambiarlo), cerrar como siempre.

## Sin confirmar

- Que un juego real reciba de verdad las pulsaciones: solo se comprobó a quién da el foco gamescope.
- Tocar la pantalla, abrir o cerrar un juego con el panel escondido.
- El gasto de memoria y batería del panel escondido tras horas.
