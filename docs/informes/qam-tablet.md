# QAM Rail: redundancias, AppImages, táctil y modo tableta (23-12-2026)

Rama `agente/tactil-tablet`, desde dev.261. No está instalada ni subida: **nada de esto se ha tocado con el dedo en la Ally**.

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

## 6. Instalar por terminal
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
1. ¿Se instala la dev.262?
2. ¿Valen los cuatro gestos? La alternativa para la derecha es «volver a Steam».
3. ¿El modo tableta sigue apagado de fábrica?
4. ¿Se conservan `QamRemotePlay.tsx` y `fpsTarget.ts`?
