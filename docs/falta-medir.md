# Qué falta (lo lee scripts/panel.py)

- Parones al dibujar (React) con poca potencia: saber cuánto añade el plugin frente a Steam solo, y reducirlo.
- Frente al QAM de Steam (15-12, sin impulso): con juego medio casi igual (114 frente a 100 ms a 15 W); con la gráfica al límite el nuestro da el doble de parón a 15 W (214 frente a 102) y un 17 % más a 10 W (523 frente a 446).
- «Sin franjas de Steam» no empeora la apertura (10 W: 494 frente a 602 ms al límite, 175 frente a 202 con juego medio). Lo visto antes no se repite.
- Panel siempre montado: conseguido a mano (15 W al límite, 210 → 0 ms; el juego recupera el foco). Falta llevarlo al plugin: ver docs/panel-montado.md.
- Impulso al abrir el panel: con la gráfica al límite a 10 W ningún nivel (ni 30 W) lo arregla de forma fiable; al cambiar de sección sí, y solo 25 W o más quita el parón.
- Chat: abrir una conversación y escribir no se miden (abrirla marcaría mensajes como leídos).
- Columnas de plugins (Panel de Control, GameFix…): no se abren en las pruebas.
- Juegos reales: todo es con el benchmark propio.
- Fluidez al deslizar y al moverse con las flechas: la prueba de resistencia no la mide.
- Memoria en pasadas de varias horas: en 4 h sin tendencia (media 2149 → 2162 MB, pendiente −24 MB/h, oscila ±200 MB). Falta una pasada más larga o sin la prueba para descartar una fuga muy lenta.
- Pasada de 4 h: la limpieza final falló una vez (Steam no contestó tras suspender); arreglado, sin probar con un fallo real.
- dev.229 → dev.237 (misma prueba de 30 min): empeoran cerrar panel (95 → 145 ms), Pantalla (69 → 113) y Más (67 → 102); falta saber por qué.
