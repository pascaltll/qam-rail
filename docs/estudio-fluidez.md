# Estudio: que los menús abran fluidos con un juego

**Pregunta:** ¿en qué condiciones se abren sin tirón el menú izquierdo de Steam, el panel de QAM Rail y el QAM de Steam, y sirve una animación de entrada para que la espera no se note?

## Lo que ya se sabe (14 dic 2026, Metro 2033, ROG Ally RC71L, muestras pequeñas)
- Los peores parones (hasta 1,9 s) salen con la gráfica al 99 %; con 40 FPS bajó a ~70 % y quedaron en 56–160 ms.
- En los parones sin script no había maquetado, memoria ni CPU detrás: queda la composición (no visto directamente).
- Aparte hay un parón de ~1 s cada 21,2 s de origen desconocido (puede ser de la propia medición): descartarlo o explicarlo.

## Resultado 1 (controlada, Metro, 15 W, enchufada, 8 aperturas por celda)
Aperturas con parón > 100 ms (peor típico):

| Límite | Panel QAM Rail | Menú izquierdo | QAM de Steam | Gráfica |
|---|---|---|---|---|
| 60 | 25 % (0 ms) | 50 % (94 ms) | 88 % (107 ms) | ~93 % |
| 40 | 0 % (0 ms) | 12 % (63 ms) | 0 % (84 ms) | ~71 % |
| 30 | 0 % (0 ms) | 50 % (80 ms) | 12 % (72 ms) | ~57 % |

40 FPS es el mejor punto medido; bajar a 30 no mejora. Una sola tanda: repetir antes de fijarlo como norma.

## Resultado 2 · animación del menú izquierdo (Metro, 8 aperturas por celda)
| Animación | 40 FPS: típico / >100 ms | 60 FPS: típico / >100 ms |
|---|---|---|
| actual | 70 ms / 0 % | 110 ms / 62 % |
| ninguna | 76 ms / 0 % | 107 ms / 75 % |
| solo deslizar | 78 ms / 25 % | 106 ms / 62 % |
| lenta (0,55 s) | 79 ms / 38 % | 118 ms / 88 % |

Ninguna variante mejora a la de Steam; la lenta empeora. No se cambia la animación: manda la carga de la gráfica.

## Resultado 3 · potencia × límite de FPS (benchmark propio, 14-12-2026)
Carga fija nivel 220, enchufada, perfil quiet. Aperturas con parón >100 ms sobre 24 (3 menús × 8). Una sola tanda.

| Potencia | 30 FPS | 40 FPS | 60 FPS |
|---|---|---|---|
| 10 W | 1 | 10 | 13 |
| 15 W | 0 | 0 | 3 |
| 25 W | 2 | 1 | 1 |

Datos: `~/qam-tirones/matriz-20261214-091750/`. Sus rampas no valen (el límite siguió activo).

## Resultado 4 · rendimiento por potencia (rampa sin límite, 14-12-2026)
| Carga gráfica | 10 W | 15 W | 25 W |
|---|---|---|---|
| 50 | 232 | 291 | 509 |
| 90 | 140 | 174 | 296 |
| 140 | 91 | 108 | 187 |
| 220 | 59 | 71 | 121 |
| 320 | 40 | 50 | 85 |

FPS. Reloj de la gráfica: 800 MHz fijo a 10 W, ~950 a 15 W, ~1650 a 25 W. A 25 W, ocupar 8 núcleos baja de 295 a 222 FPS;
a 15 W, de 172 a 142. Máximo 73 °C y 6800 rpm. La memoria en uso (256 MB a 2 GB) no cambia nada.
Datos: `~/qam-tirones/matriz-20261214-095008/`.

## Cómo se mide
`scripts/tirones.py estudio --etiqueta <condición> --veces 8` (unos 2 min): 8 aperturas de cada menú, intercaladas.
Anota peor parón, causa probable, uso y reloj de la gráfica, vatios y si está enchufada. `scripts/tirones.py tabla` resume.
Misma escena del juego en todas las condiciones.

## Dos formas de medir (los FPS se ponen solos y al acabar vuelve el tuyo)
- **Controlada:** `estudio --limites 60,40,30 --veces 8`. Quieto en una escena exigente unos 6 min; los menús se abren solos.
- **Jugando:** `vigilar --limites 60,40,30 --bloque 4 --minutos 24`. Juegas y abres el menú con el botón; el límite cambia cada bloque.

La potencia no se cambia sola: con el TDP de Panel de Control apagado no se aplicaría de forma fiable; se anotan los vatios medidos.

## Fase 1 · Condiciones
| Etiqueta | Límite FPS | Potencia |
|---|---|---|
| fps60-15w | 60 | 15 W |
| fps40-15w | 40 | 15 W |
| fps60-25w | 60 | 25 W |
| fps40-25w | 40 | 25 W |

Después, si hace falta: fps30-15w, y sin juego (referencia).

## Fase 2 · Animación de entrada
Comparar, en la peor y la mejor condición: como está / sin animación / entrada más lenta.
Ojo: si el parón es de composición, la animación **también se congela**; una entrada lenta solo disimula esperas de script o de carga.
Además de los tiempos, la persona puntúa a ciegas cuál se siente mejor.

## Qué cuenta como fluido
Peor parón típico ≤ 50 ms y menos del 10 % de aperturas por encima de 100 ms.
