# Qué falta (lo lee scripts/panel.py)

- Parones al dibujar (React) con poca potencia: saber cuánto añade el plugin frente a Steam solo, y reducirlo.
- Frente al QAM de Steam (15-12, sin impulso): con juego medio casi igual (114 frente a 100 ms a 15 W); con la gráfica al límite el nuestro da el doble de parón a 15 W (214 frente a 102) y un 17 % más a 10 W (523 frente a 446).
- «Sin franjas de Steam» no empeora la apertura (10 W: 494 frente a 602 ms al límite, 175 frente a 202 con juego medio). Lo visto antes no se repite.
- Panel siempre montado: enseñar un panel ya construido no da parón (531 → 0 ms con la gráfica al límite, 161 → 0 con juego medio, 10 W). Probado 15-12: ocultar la ventana modal no sirve (sigue quedándose con las flechas); hay que alojar el panel fuera de una modal.
- Impulso al abrir el panel: con la gráfica al límite a 10 W ningún nivel (ni 30 W) lo arregla de forma fiable; al cambiar de sección sí, y solo 25 W o más quita el parón.
- Chat: abrir una conversación y escribir no se miden (abrirla marcaría mensajes como leídos).
- Columnas de plugins (Panel de Control, GameFix…): no se abren en las pruebas.
- Juegos reales: todo es con el benchmark propio.
- Fluidez al deslizar y al moverse con las flechas: la prueba de resistencia no la mide.
- Memoria de Steam en pasadas de varias horas: con 30 minutos no se sabe si se estabiliza.
- Comparar versiones con la misma prueba: hasta ahora solo dev.222 y dev.229, medidas de formas distintas.
