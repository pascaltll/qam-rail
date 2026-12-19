# QAM Rail + Forgeinator + Steam: cómo funcionaría

**Borrador para discutir.** Nada de esto está implementado salvo lo marcado «ya existe».

## 1. El problema

Hay dos sitios para elegir y jugar (el Inicio de Forgeinator y el de Steam o el selector), y ninguno manda. Un juego
puede lanzarse de dos maneras, con dos nombres, dos listas de recientes y dos diseños.

**Idea central:** Forgeinator **prepara** juegos. Steam **los lanza**. QAM Rail **los enseña juntos**.

## 2. Quién es dueño de qué

| Dato | Dueño | Los demás |
|---|---|---|
| Cómo existe un juego (versión, instalación, compilación, tus archivos, arte) | Forgeinator | lo leen |
| Qué se puede lanzar, cuándo se jugó, mando y Proton del acceso, colecciones | Steam | lo leen |
| Qué se ve al elegir y jugar, y el aspecto | QAM Rail | — |

Regla: **nadie escribe en el dato de otro**. Forgeinator pide a QAM Rail que cree el acceso (ya existe); QAM Rail nunca
instala ni actualiza: abre Forgeinator para eso.

## 3. Las ventanas: dónde está cada cosa

```
MODO JUEGO
├─ Inicio (selector de QAM Rail) ........ ELEGIR Y JUGAR  (todos: Steam y Forge)
│    └─ Ficha del juego ................. de Steam; la nuestra añade el bloque «Forge»
├─ QAM (panel de QAM Rail) .............. MIENTRAS JUEGAS (potencia, sonido, avisos, apps)
│    ├─ Inicio › bloque del juego ....... versión, actualización, «Gestionar»
│    └─ Más › Actividad ................. descargas y compilaciones de Forge en curso
└─ Forgeinator (app) .................... EL TALLER
     ├─ Taller ......................... qué necesita tu atención
     ├─ Explorar ....................... catálogo y búsqueda (ya existe)
     ├─ Descargas ...................... cola (ya existe)
     ├─ Ficha de juego ................. instalar, actualizar, compilar, archivos, probar
     └─ Ajustes ........................ cuentas, bibliotecas, complementos (ya existe)
```

Hoy Forgeinator tiene: Inicio, Explorar, Descargas y Ajustes. El cambio visible es que **Inicio pasa a Taller**.

### 3.1 Selector (Inicio)

Propósito: llegar a jugar en dos pulsaciones.

| Opción | Botón | Qué hace |
|---|---|---|
| Moverse | izquierda / derecha | en círculo |
| Jugar (o Instalar) | A | siempre por Steam |
| Ficha | X (como hoy) | la de Steam |
| Gestionar (solo Forge) | Y | abre Forgeinator en ese juego |

Cada foto de un juego de Forge lleva: etiqueta «Forge», nombre limpio, versión en la línea pequeña y un aviso si hay
versión nueva. No aparecen herramientas (benchmark, lanzadores).

### 3.2 Panel durante el juego

Solo lo que sirve sin salir: «Estás en X (Forge, v1.2)», «hay v1.3 · actualizar al salir», «Gestionar». Nada de
instalar ni compilar desde aquí.

### 3.3 Taller de Forgeinator

Propósito: responder «¿qué tengo pendiente?».

1. **Para actualizar**: juegos con versión nueva, con «Actualizar» y «Actualizar todo».
2. **En curso**: descargas y compilaciones con su progreso.
3. **A medias**: falta tu archivo del juego, falló al compilar, no arranca.
4. **Instalados**: la lista para gestionar (no para lanzar).

## 4. La ficha que comparten

Forgeinator escribe un archivo local (propuesta: `~/.local/share/forgeinator/juegos.json`), solo él; QAM Rail solo lo lee.

```json
{ "v": 1, "games": [ {
  "key": "forgeinator:tenkaichi3",
  "steam_appid": 0,
  "title": "Dragon Ball Z Budokai Tenkaichi 3",
  "variant": "USA original",
  "kind": "decomp",
  "installed_version": "1.2",
  "available_version": "1.3",
  "state": "ready",
  "art": { "portrait": "…", "hero": "…" }
} ] }
```

`key` ya existe (`qamlink.py`). `state`: `ready` · `updating` · `building` · `needs_file` · `broken`.
`kind`: `port` · `recomp` · `decomp` · `windows`. Sin claves, tokens ni rutas de tus archivos.

## 5. Recorridos

**Instalar un juego nuevo**
1. Forgeinator › Explorar › ficha › Instalar.
2. Pide tu archivo del juego si hace falta (selector o biblioteca).
3. Al terminar pide a QAM Rail el acceso de Steam (ya existe) con arte y colección.
4. Aparece en el selector. Aviso: «Listo para jugar».

**Jugar**
1. Encender → Inicio (selector) → A. No se pasa por Forgeinator.

**Jugar desde Forgeinator** (probar)
1. Ficha › Probar → `RunGame` por Steam (ya existe). Forgeinator se cierra si es un juego de Steam.

**Hay una versión nueva**
1. Forgeinator la detecta → la ficha cambia `available_version`.
2. El selector marca la foto; el panel avisa.
3. Y en el selector → Taller › Actualizar. **Nunca se actualiza solo ni con el juego abierto.**

**Actualización en curso y pulsas Jugar**
- El selector lo dice («actualizando, 60 %») y ofrece ver la descarga. No lanza.

**Algo falla al arrancar**
1. El juego se cierra en pocos segundos → el panel ofrece «Ver por qué en Forgeinator».
2. Forgeinator abre su registro de arranques (ya existe: `launchlog.py`, `diag.py`).

## 6. Escenarios límite

| Escenario | Qué pasa |
|---|---|
| Sin QAM Rail | Forgeinator conserva el Inicio actual, con Jugar |
| Sin Forgeinator | El selector es el de siempre, sin estante Forge |
| QAM Rail antiguo | Forgeinator avisa de la versión necesaria (ya existe) |
| Modo Escritorio | Forgeinator completo; no hay selector |
| Borras el acceso en Steam | Forgeinator lo vuelve a ofrecer, no lo recrea solo |
| Borras el juego en Forgeinator | Pide quitar el acceso; los archivos van a su papelera |
| Dos versiones del mismo juego (USA, mod) | Una foto con variantes: A juega la última usada; la ficha deja elegir |
| Sin internet | Todo lo instalado se juega; el taller muestra la última comprobación |
| Canales estable y dev | Cada canal su archivo de ficha; el selector lee el del canal instalado |
| Falta el archivo de la ficha o está roto | El selector ignora lo de Forge y sigue funcionando |

## 7. Aspecto

Forgeinator usa sus temas propios. Propuesta en dos pasos: (1) añadir Grafito y Verde como paletas de su tema «Tinta»;
(2) que lea el tono de QAM Rail de un archivo pequeño y lo siga, con opción de no hacerlo.

## 8. Por fases (cada una sirve sola)

| Fase | Qué | Dónde | Se nota |
|---|---|---|---|
| 1 | Ficha `juegos.json` | Forgeinator | nada todavía |
| 2 | Selector: nombres limpios, etiqueta, círculo, sin herramientas | QAM Rail | sí |
| 3 | Aviso de actualización y «Gestionar» (abrir en un juego) | ambos | sí |
| 4 | Inicio → Taller | Forgeinator | cambio grande |
| 5 | Variantes (y estantes, solo si hacen falta) | QAM Rail | sí |
| 6 | Tema compartido | ambos | estética |

## 9. Decidido (16-12-2026)

- **Forgeinator queda como taller** cuando hay QAM Rail: no es un segundo lanzador (queda «Probar» en la ficha).
- **El selector lleva una sola fila**, con Steam y Forge mezclados. Los estantes quedan para más adelante, si hacen falta.

### Por ver en el camino

- Dos versiones del mismo juego: ¿una foto o una por versión?
- ¿Qué lleva el Taller de los juegos sin nada pendiente? (propuesta: al final, plegados)
- ¿Entran en el selector juegos de Steam no instalados? (hoy entra lo jugado hace poco)

## Sin comprobar

- Si Steam guarda horas jugadas fiables para accesos que no son suyos.
- Cómo abrir Forgeinator directamente en la ficha de un juego (no existe hoy).
- El servicio de catálogo de Forgeinator usa el puerto 8765, igual que la web de pruebas de QAM Rail: hay que separarlos.

## 10. Interacción: por qué y a dónde abrir (propuesta, 16-12-2026)

Maqueta: `docs/maquetas/integracion.html`. Regla: se sale del Inicio solo cuando hay algo que hacer, se llega a la pantalla
de ese trabajo y B devuelve al Inicio. Orden: volver → destino exacto (juego y sección) → hoja de **Y** → estados (falta copia,
no arrancó, descargando) → tonos compartidos.

**Decidido (16-12-2026):** **Y** abre la hoja intermedia sobre el Inicio; no salta directo al siguiente paso.

## 11. Y para todos los juegos y dónde vive Forgeinator (en discusión, 16-12-2026)

- **Y** = hoja de opciones de cualquier juego (acciones de Steam); los de Forge llevan además su bloque. Nada implementado.
- Caminos: A) app aparte; B) páginas dentro de Steam con motor sin pantalla; C) mixto por pasos. **Elegido: C** (16-12-2026); en la hoja de Y van primero las acciones de Steam y después el bloque Forge.
- Dato: ~27 600 líneas en `hub/`; 10 de 103 módulos usan pygame (~13 400 líneas). Ya existe `forgeinatord` (solo descargas).
- Sin comprobar: qué acciones de Steam se pueden llamar desde el selector; coste real de una página dentro de Steam.

**Idea de Carlos (16-12-2026), para el bloque Forge:** un juego ya logrado casi no cambia (actualizar y jugar); uno en proceso
necesita versiones, copia, formas de abrirlo y registro. El bloque debe mostrar poco en el primero y todo en el segundo.

**Prueba del paso 3 (dev.248):** página de versiones dentro de Steam en 201 ms (una medida), sin arrancar la app. Memoria sin medir.

## 12. Rumbo decidido (16-12-2026): Forge dentro de Steam

- **Todas las funciones de Forgeinator pasan poco a poco a Steam**, con estilo de Steam (no Libreta), para que sea fluido.
- **Entrada propia «Forge» en el menú izquierdo de Steam, debajo de Biblioteca**, con sus herramientas dentro.
- **La app Forgeinator se queda como está**: se imita y se comparte su comportamiento (el motor es el mismo, `hub/`).
- Sin comprobar: que el menú principal de Steam admita una entrada nueva desde Decky.
