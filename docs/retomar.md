# Retomar el proyecto

Estado a 14 de diciembre de 2026 (reloj de la Ally). Léelo primero; el detalle está en los documentos enlazados.

## Dónde quedó
| Parte | Estado |
|---|---|
| Plugin dev en la Ally | `0.55.0-dev.222`, canal `dev` activo; estilo «Libreta» elegido (Apariencia › Estilo) |
| Plugin estable en la Ally | `0.54.4`, en pausa (no conoce el servicio de TDP) |
| Servicio de TDP | `dev.197`, instalado y en marcha (`qam-tdp.service`) |
| Control de TDP de Panel de Control | Apagado (lo lleva nuestro servicio) |
| Valores guardados | general 7 W (conviene subirlo); Metro 2033: 15 W batería, 28 W cargador |
| Git | rama `dev`, 19 o más commits sin subir a GitHub |

## Plan
### Hecho
1. Diseño: raíl en cápsula y título por sección (dev.190). **Falta revisar su aspecto con calma en la Ally.**
2. TDP fase 1: servicio propio (dev.191).
3. TDP fase 2: perfiles por juego y por cargador (dev.193–195).
4. Robustez: historial, caducidad del juego, escritura comprobada, perfil del sistema, subidas temporales (dev.196–197).

### Siguiente, por orden
1. Usar `dev.197` unos días y reiniciar la Ally alguna vez; revisar `journalctl -u qam-tdp`.
2. Autonomía estimada junto al deslizador (solo plugin).
3. Tope de potencia con batería baja.
4. Condiciones de prioridad 2 de `servicio-tdp.md`: otros gestores, fallos repetidos, devolver la potencia al quitar, descargas de Steam.
5. Modo descargas y límite por temperatura.
6. Fase 3: TDP automático por fps.

### Estilo «Barras» (se elige en Apariencia, aparte de los colores)
1. Hecho (dev.198): potencia, brillo y volumen.
2. Hecho (dev.199): selectores en píldora (FPS, situación, presets, Manual/Descargas). Pendiente: botón VRR.
3. Hecho (dev.200): mosaicos en Inicio. Noche con icono propio (dev.201).
4. Hecho (dev.202–204): tarjetas «Este juego» y «Sonando», cápsula serena (rellenos suaves, nombres completos).
5. Hecho (dev.205–209): franjas de Steam en cápsula; panel alto con juego y estado junto al título; instrucciones en columna con el panel abierto; LB/RB sin salto. Pendiente: lupa de la biblioteca fuera de la cápsula; probar con columna abierta y con temas de CSS Loader.
6. Hecho (dev.210–215): estilo «Libreta» (panel, raíl, franjas, menú de Steam, Inicio, biblioteca, ficha del juego, Ajustes, Descargas, diálogos y avisos; `note.ts`, `steamMenu.ts`, `steamHome.ts`, `steamGame.ts`, `steamPages.ts`, `steamDialogs.ts`). Sección «Temas» (dev.216). Selector de Inicio propio, etapa 1 (dev.217, `Selector.tsx`; maquetas en `../maquetas/qam-rail-libreta/`). Selector táctil de apps y gota del borde en Libreta (dev.218). Velo de tinta sin desenfoque (dev.219). Franja de botones arriba, junto a la lupa (dev.220; con juego va a la izquierda del panel; sin confirmar al tacto. Tras recargar con un juego abierto el tema no se pone hasta abrir el panel). Con juego, Inicio por secciones (dev.222; 241→88 elementos, aparece ~20 ms antes, mismo peor parón). Tirones: `scripts/tirones.py` (8 aperturas con juego: panel 1/8 con parón, QAM de Steam 8/8; sin script ni memoria detrás; con botón real, los peores (1,9 s) salen con la gráfica al 99 %; limitando Metro a 40 FPS bajan a 56–160 ms, muestra pequeña). Guía de estética: `docs/estilo-libreta.md`. Pendiente: probar con mando y dedo, cuaderno del selector (X: logros, capturas, actividad), columnas de plugins, versión oscura «Pizarra».

### Otras ideas pendientes
- Mosaicos y demás ideas inspiradas en el tema Cromo: maqueta en `~/Games/QAM/maquetas/qam-rail-cromo/` (solo inspiración, sin copiar código; no todo cabe en 903×509).
- Tirones del menú de Steam: Panel de Control gasta mucha memoria. El arreglo probado (`~/Games/QAM/panel-de-control-arreglo/`) se perdió al actualizarse Panel a 0.109.0; habría que rehacerlo. Medidas en `~/Games/QAM/menu-lento/`.
- Publicar la versión estable: solo con permiso.

## Estructura
| Ruta | Qué hay |
|---|---|
| `src/` | Interfaz. TDP: `tdpSource.ts` (elige fuente), `tdpModel.ts`, `QamTdp.tsx`, `gameWatch.ts`, `menuEfficiency.ts` (impulso), `panelBridge.ts` |
| `main.py`, `py_modules/` | Backend del plugin; `qam_tdp_client.py` habla con el servicio |
| `service/` | Servicio root: `qam_tdpd.py`, unidad y `instalar-tdp.sh` |
| `tests/`, `tests/py/` | vitest y scripts de Python |
| `docs/servicio-tdp.md` | Comportamiento, protocolo, límites y comparación con Panel de Control |
| `AGENTS.md`, `HANDOFF.md`, `CHANGELOG.md` | Reglas, traspaso y versiones |

## Pruebas
```
pnpm typecheck && pnpm test
for t in tests/py/test_*.py; do python3 $t >/dev/null 2>&1 || echo FAIL $t; done
```
Última ejecución (dev.197): 543 pasan, 1 omitida; Python sin fallos.
TDP: `tests/tdpSource.test.ts`, `tests/menuBoost.test.ts`, `tests/py/test_tdpd.py` (equipo simulado).

Lo comprobado y lo no comprobado en la Ally está en `servicio-tdp.md`.

## Versionar e instalar la dev
1. Entrada en `CHANGELOG.md`, pruebas y commit en `dev` (sin `git add -A`).
2. `scripts/package.sh --dev N`. **Nunca copiar `dist/` de `pnpm build`:** lleva el nombre de la estable y la dev no arranca (pasó en dev.190 y 191).
3. Sin juegos abiertos, copiar del zip a `~/homebrew/plugins/qam-rail-dev/`: `dist/index.js`, `main.py`, `py_modules/` cambiados y la versión en `package.json` (respaldo antes en `~/Games/QAM/backups/`).
4. Recargar solo «QAM Rail Dev»: `DeckyBackend.call('loader/reload_plugin','QAM Rail Dev')` desde SharedJSContext (CEF, puerto 8080).
5. **Comprobar que arrancó** (~45 s): `typeof window.__qamRail` es `object` y `~/homebrew/settings/qam-rail-dev/arranques-sin-confirmar` es `0`. Tras 2 arranques sin confirmar vuelve sola a la estable.
6. Si cambió `service/`: `sudo sh service/instalar-tdp.sh` (pide contraseña; antes que el plugin).

No reiniciar Steam, Decky ni el equipo sin preguntar; nunca `systemctl restart plugin_loader`.

## Volver atrás
- Sin el servicio: `sudo sh service/instalar-tdp.sh quitar` y encender el control de TDP en Panel de Control.
- A la estable: `NO_RESTART=1 bash scripts/canal.sh estable` y recargar los dos plugins.

## Trampas conocidas
- El umbral de ahorro está puesto a mano en 7 W: el impulso del menú solo actúa a 7 W o menos.
- El nombre del plugin va dentro del bundle (punto 2 de arriba).
- El juego lo detecta la interfaz: en la estable no hay perfiles.
