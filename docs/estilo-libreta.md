# Estilo «Libreta»: la guía

La estética aprobada (14 dic 2026) para QAM Rail y para lo que vista de Steam. **Antes de tocar interfaz, lee esto.** Cambiar la dirección visual se habla primero.

## La idea
Un cuaderno sobre la mesa: papel, tinta, un rotulador y cinta adhesiva. Viene del tema «Tinta» de Forgeinator. Detalle sí, pero sobrio: pocos colores y cada adorno con un motivo (la cinta sujeta una foto, el rotulador marca lo elegido).

## Colores
| Papel y tinta | | |
|---|---|---|
| Papel | `#f6f1e4` | fondo de página y diálogos |
| Tarjeta | `#fbf8ef` | bloques sobre el papel |
| Foto | `#fffdf7` | marco de carátulas y fotos |
| Papel oscuro | `#efe8d6` | cabeceras, columnas, botones sin elegir |
| Separador | `#e6ddc6` | pestañas, huecos sin imagen |
| Puntos y rayas | `#cdc3ac` `#d8cfb8` `#d9cfb6` | trama del papel, líneas, barra vacía |
| Tinta | `#2a2621` | texto, contornos, iconos |
| Tinta suave | `#6c6458` | texto secundario |

| Acentos | | |
|---|---|---|
| Rotulador (elegible) | amarillo `#ffd630`/`#fff3b8` · verde `#a6e36b`/`#ddf5c4` · rosa `#ffa3c4`/`#ffdbe8` · azul `#93d4ff`/`#d3edff` | lo elegido o enfocado |
| Violeta | `#6a3fd6` | interruptores y opciones activas del panel |
| Margen | rojo `rgba(196,68,68,.55)` | la línea del margen |
| Apoyo | `#ffffff` `#2b2e32` `#b9cbe0` | texto sobre verde o violeta, perforaciones, detalles |

**Pizarra (la versión oscura, Temas › «Tono»).** Grafito casi negro con tizas vivas (elegido el 16-12-2026); `slate()` en `note.ts` cambia cada color por su pareja: papel `#1d1f24`, tarjeta `#272a31`, foto `#343842`, papel oscuro `#2c2f37`, separador `#31353e`, puntos y rayas `#3d414b` `#343842`, tiza (texto y contornos) `#f4f4f0`, tiza suave `#a4a8b2`, detalle `#454b55`. Lo activo es menta `#5ee6c5` (con texto `#14161a`) en lugar del violeta. Rotulador intenso para leer tiza encima: `#8a7200`/`#4d4315` · `#3f7a2a`/`#24401f` · `#b0406e`/`#4a2336` · `#2577a8`/`#173a50`. En el panel además: marco `#3a3d46`, margen azul `rgba(94,200,255,.6)`, subrayado rosa `#ff7fb0`, polvo y borrones de tiza y contorno de trazo de tiza.

No entran colores nuevos sin añadirlos aquí (lo comprueba `tests/estilo.test.ts`).

## Letra
- **Patrick Hand** (`qrHand`): todo el texto.
- **Kalam Bold** (`qrTitle`): solo títulos.
- Se puede apagar (Temas › «Letra a mano»): el diseño tiene que seguir leyéndose con la letra de Steam.

## Materiales y gestos visuales
- **Papel** de puntos (16 px; 14 px en franjas finas). El usuario puede elegir rayas o liso.
- **Contorno a pluma:** borde de tinta de 2 px, esquinas desiguales (`6px 9px 5px 8px`).
- **Lo elegido:** rotulador detrás (fondo o subrayado a media altura), nunca un halo azul.
- **Fotos con cinta:** carátulas y apps. Cinta beige `rgba(214,203,170,.82)`; la elegida, cinta del rotulador. Un poco torcidas (±1,5–3°); la elegida, recta y levantada con contorno de tinta.
- **Separadores:** el raíl son pestañas de cuaderno.
- **Sombras** negras suaves para despegar el papel del fondo. Sin degradados de color ni brillos.

- **Detrás de menús y ventanas:** velo de tinta `rgba(42,38,33,.9)`, plano, sin desenfoque.

- **Botones del mando:** tira de papel arriba, a la izquierda de la lupa, en el mismo sitio con o sin panel. La búsqueda la aparta.

## Imágenes del juego
Las carátulas y la imagen grande se ven tal cual: no se tiñen ni se redibujan. El papel empieza donde acaban. El texto verde de «Jugar» y los glifos de colores del mando se respetan.

## Movimiento y eficiencia
- Se anima solo `transform` y `opacity`, 150–200 ms, y se respeta «reducir movimiento».
- Nada en bucle, sin desenfoques, sin filtros de «temblor», sin JavaScript por fotograma.
- Las tramas son degradados CSS o imágenes fijas. Las listas largas solo dibujan lo visible.
- Lo que se anime o añada se mide antes y después.

## Cómo se viste algo nuevo
1. Cada parte lleva su interruptor en Temas y vuelve al aspecto de Steam al apagarlo.
2. Las reglas cuelgan de un sitio propio (una marca o la clase de la pantalla): nada global.
3. Las clases de Steam se buscan por las claves de su módulo (los nombres cambian); ojo, hay módulos repetidos: usar el que está en pantalla.
4. La hoja pasa por `tuneNote` para respetar papel, rotulador y letra.
5. Captura en la consola antes de darlo por bueno; lo no probado se dice «sin confirmar».

## Dónde está
`note.ts` (colores, panel, `tuneNote`) · `steamBars.ts` (franjas y quién se aplica) · `steamHome.ts`, `steamGame.ts`, `steamPages.ts`, `steamDialogs.ts`, `steamMenu.ts` · `Selector.tsx` (Inicio propio) · `switcherNote.ts` (selector de apps y gota) · `QamAppearance.tsx` (Temas).

Capturas de referencia y maquetas (en la consola, fuera del repo porque enseñan carátulas y el perfil): `~/Games/QAM/maquetas/qam-rail-libreta/`.

## Pendiente
Cuaderno del selector (logros, capturas, actividad) · columnas de plugins · teclado grande · avisos con imagen.
