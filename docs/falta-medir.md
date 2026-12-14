# Qué falta (lo lee scripts/panel.py)

- Parones al dibujar (React) con poca potencia: saber cuánto añade el plugin frente a Steam solo, y reducirlo.
- El QAM de Steam de verdad solo se mide desde dev.231 (antes la prueba abría nuestro panel).
- Con «sin franjas de Steam» el panel abre a veces en ~450 ms en vez de ~200 con la gráfica al límite a 10 W; causa sin aislar.
- Panel siempre montado: enseñar un panel ya construido no da parón (531 → 0 ms con la gráfica al límite, 161 → 0 con juego medio, 10 W). Falta hacerlo sin que el panel oculto se quede con el mando.
- El impulso de potencia al abrir no está confirmado (dos pruebas con resultado distinto); al cambiar de sección sí.
- Chat: abrir una conversación y escribir no se miden (abrirla marcaría mensajes como leídos).
- Columnas de plugins (Panel de Control, GameFix…): no se abren en las pruebas.
- Juegos reales: todo es con el benchmark propio.
- Fluidez al deslizar y al moverse con las flechas: la prueba de resistencia no la mide.
- Memoria de Steam en pasadas de varias horas: con 30 minutos no se sabe si se estabiliza.
- Comparar versiones con la misma prueba: hasta ahora solo dev.222 y dev.229, medidas de formas distintas.
