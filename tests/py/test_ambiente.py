import os, random, sys, tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from ambiente import AUTOGUARDADO, MOMENTO, REAL, Ambiente, paquetes, proximo_tiron, tasas

# cada nivel pide más que el anterior en todo
for k in ("disco", "red", "subida", "cpu_ms"):
    assert tasas("bajo", "explorar")[k] < tasas("medio", "explorar")[k] < tasas("alto", "explorar")[k], k
for t in REAL.values():
    assert t["voces"] > 0 and t["guardado"] > 0
# cargar lee mucho más disco que combatir; en pausa casi nada
assert tasas("medio", "carga")["disco"] > 5 * tasas("medio", "combate")["disco"] > 0
assert tasas("alto", "pausa")["disco"] < tasas("alto", "explorar")["disco"] / 5
assert set(MOMENTO) >= {"explorar", "combate", "ciudad", "carga", "pausa"}
# tirones: la misma semilla da los mismos; más raros en bajo que en alto
a, b = random.Random(3), random.Random(3)
assert proximo_tiron(a, "medio", 0) == proximo_tiron(b, "medio", 0)
medias = {t: sum(proximo_tiron(random.Random(i), t, 0)[0] for i in range(200)) / 200 for t in REAL}
assert medias["bajo"] > medias["medio"] > medias["alto"]
# red: ráfagas con la tasa pedida (±50 %) y nunca vacías cuando hay tasa
az, deuda, n = random.Random(1), 0.0, 0
for _ in range(500):  # 10 s a 40 KB/s
    e, deuda = paquetes(deuda + 40 * 1024 * 0.02, az)
    n += e
assert 0.97 * 40 * 1024 * 10 < n <= 40 * 1024 * 10, n
# el ambiente arranca, imita y limpia (sin sonido ni pantalla)
carpeta = tempfile.mkdtemp()
amb = Ambiente("bajo", 5, carpeta, None, sonido=False, archivo_mb=4)
try:
    amb.momento("carga")
    assert amb.tasa["disco"].value > 0 and amb.disco_ok
    amb.cuando_tiron = 0
    amb.proximo_guardado = 0

    class Falsa:
        texturas = []
    amb.cuadro(Falsa(), 1.0, 0.016, False)
    c = amb.cuentas()
    assert c["tirones"] == 1 and c["guardados"] == 1 and c["guardado_mb"] == REAL["bajo"]["guardado"], c
finally:
    amb.cerrar()
assert not os.path.exists(os.path.join(carpeta, "tmp-juego"))
print("ok")
