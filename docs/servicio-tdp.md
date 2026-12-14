# Servicio de potencia (TDP) propio

Estado: dev.197. Permite a QAM Rail fijar la potencia sin depender de Panel de Control.

## Qué hace
- **Sin juego abierto:** un solo valor (la «general»). No cambia al enchufar o desenchufar.
- **Con juego:** si mueves la barra dentro de un juego, ese juego gana un perfil, con un valor en batería y otro con cargador. Mientras solo haya uno, vale para los dos.
- **Juego sin perfil:** usa la general. «Como en Steam» borra el perfil.
- **Al abrir o cerrar un juego:** aplica su perfil o vuelve a la general.
- **Tras arrancar, suspender o cambiar el cargador:** vuelve a escribir el valor durante 4 ciclos de 2 s, porque el firmware mueve los límites.
- **Subidas temporales** (el impulso al abrir el menú): nunca se guardan, caducan a los 90 s sin renovar, y pedir un valor o cambiar de juego las quita.
- **Si cambia el perfil del sistema** (`platform_profile`): vuelve a escribir el valor.
- **Cada escritura se relee;** si un límite no se acepta, los tres quedan como estaban.
- **Si la interfaz calla 120 s** con un juego abierto, lo da por cerrado y vuelve a la general.
- **Historial:** `journalctl -u qam-tdp` anota pedidos, juego, motivos de reposición y fallos.
- **Si otro programa cambia el valor:** no pelea; el panel avisa (`external_change`).
- **Hasta que se pide un valor por primera vez, no toca nada.**
- «Eco / Balance / Máx»: 10 / 15 / 25 W; con cargador, «Máx» usa el máximo del equipo. Los mínimos y máximos se leen del kernel cada vez.

## Piezas
| Archivo | Qué es |
|---|---|
| `service/qam_tdpd.py` | Servicio (root). Instalado en `/usr/local/libexec/qam-tdpd.py` |
| `service/qam-tdp.service` | Unidad de systemd, sin red y con el sistema de archivos protegido |
| `service/instalar-tdp.sh` | `sudo sh service/instalar-tdp.sh` instala o actualiza; con `quitar`, lo elimina |
| `py_modules/qam_tdp_client.py` | Cliente; sin servicio responde «no disponible» |
| `main.py` `tdp_service` | Puente entre la interfaz y el cliente |
| `src/tdpSource.ts` | Elige servicio propio o Panel de Control y avisa del juego en marcha |
| `src/gameWatch.ts` | Lee el juego cada 2 s (`gameSync` reenvía cada 30 s) |

Estado guardado: `/var/lib/qam-tdp/state.json` → `{"watts": 28, "games": {"286690": {"bat": 15, "ac": 28}}}`.
La clave del juego es el appid, o `ns:<nombre>` en atajos no-Steam.

## Protocolo
Socket Unix `/run/qam-tdp/sock` (modo 0600; solo root y tu usuario). Una línea JSON de ida y otra de vuelta:
`state`, `set` (con `watts` y, opcional, `game`), `boost` (con `watts`; sin él, lo quita), `game`, `forget`, `release`.
No admite rutas ni órdenes. Máximo 512 bytes por petición y 500 juegos.

## Límites que escribe
`ppt_pl1_spl`, `ppt_pl2_sppt` y `ppt_pl3_fppt` de `/sys/class/firmware-attributes/*/`, los tres al mismo valor
(recortado al rango de cada uno). Al subir empieza por el pico; al bajar, por el sostenido.

## Instalar y diagnosticar
1. `sudo sh service/instalar-tdp.sh`
2. Desactivar el control de TDP en Panel de Control (si no, se pisan).
3. `systemctl status qam-tdp` y `python3 -c "import sys;sys.path.insert(0,'py_modules');import qam_tdp_client as c;print(c.call('state'))"`
4. Pruebas sin tocar el equipo: `python3 tests/py/test_tdpd.py` y `pnpm test` (`tests/tdpSource.test.ts`).

## Comprobado en la ROG Ally (14-dic)
- Escritura de los tres límites; 25 W de turbo; el valor seguía tras una suspensión de ~2 s.
- Perfil por juego (Metro 2033): se crea, al cerrar vuelve la general y al reabrir se aplica solo.
- Valor distinto en batería y con cargador dentro del juego (confirmado por Carlos).
- Impulso del menú como subida temporal (7 → 8 → 7 W) e historial en `journalctl` (dev.197).
- Suspensión de unas 4 h: el equipo conservó el valor (no hubo que reescribirlo).

## Sin confirmar
- Que se reponga el valor cuando el equipo lo pierde (reinicio, o una suspensión en la que el firmware lo cambie).
- «Como en Steam» en el equipo.
- Que sin juego el valor quede fijo al desenchufar (dev.195).
- Caducidad del juego, deshacer una escritura y reposición al cambiar el perfil del sistema.

## Limitaciones conocidas
- **El juego lo detecta la interfaz de QAM Rail.** Si el plugin está apagado, en pausa (canal estable) o caído, a los 120 s se da el juego por cerrado.
- La estable 0.54 no conoce el servicio: con el control de Panel apagado, su barra no manda.

## Condiciones que Panel de Control tiene y este servicio no
Comparado con Panel de Control 0.109.0 (GPL-3.0); aquí no se copia código.

| Prioridad | Condición | Qué hace Panel | Aquí hoy |
|---|---|---|---|
| 2 | Otros gestores (HHD, SteamOS) | Los detecta y pide permiso para tomar el control | Solo detecta el cambio de valor |
| 2 | Fallos repetidos | Bloqueo de seguridad: deja de escribir | Reintenta en cada evento |
| 2 | Devolver al quitar | Restaura o entrega al firmware | Deja la potencia como esté |
| 2 | Descargas de Steam | Mantiene un valor propio mientras descarga | Nada |
| 3 | Modos de pico | Estable, automático (1,2× y 1,4×) o a medida | Solo estable |
| 3 | TDP automático | Ajusta según carga y fps, con suelo al abrir el menú | Nada (fase 3) |
| 3 | Batería ≤20 % | Reafirma el valor en algunos modelos | Nada; en la Ally sin medir |
| 3 | Avisos de cargador inestable | Lo avisa | Nada |

Fuera del TDP, Panel también maneja núcleos, SMT, frecuencias de CPU y GPU, ventiladores y límite de carga;
no forman parte de este servicio.
