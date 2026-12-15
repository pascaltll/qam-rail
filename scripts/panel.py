#!/usr/bin/env python3
"""Cuaderno de pruebas: una web local con lo que han medido las herramientas, ordenado por versión del código.

  panel.py                  sirve http://127.0.0.1:8765 (solo este equipo) y se refresca al recargar
  panel.py --red            también desde otros aparatos de tu red (enseña datos del equipo: solo en casa)
  panel.py --guardar x.html escribe la página en un archivo y termina

Lee ~/qam-tirones (resistencia-*, matriz-*, condiciones-*) y CHANGELOG.md. No envía nada fuera ni carga nada de internet."""
import argparse, base64, csv, glob, gzip, http.server, json, os, re, statistics, sys, time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATOS = os.path.expanduser("~/qam-tirones")
COPIAS = os.path.join(os.path.dirname(RAIZ), "backups")
INSTALADO = os.path.expanduser("~/homebrew/plugins/qam-rail-dev")
META_MS = 100     # por encima de esto la apertura se siente (docs/estudio-fluidez.md)
MARGEN = 0.15     # menos de un 15 % de diferencia no se cuenta como cambio
MIN_COMPARABLE = 10


def _leer(ruta):
    try:
        with open(ruta, encoding="utf-8") as f:
            return f.read()
    except OSError:
        return ""


# ---------------- puro (probado en tests/py/test_panel.py) ----------------
def parsear_informe(texto):
    """Lee el informe.md de resistencia.py (vale también para los antiguos)."""
    cab = re.search(r"(\d+) min · (\d+) vueltas · condiciones: (.+)", texto)
    if not cab:
        return None
    hora = re.search(r"# Prueba de resistencia · (.+)", texto)
    arreglar = texto.split("## Qué arreglar")[-1].split("##")[0]
    acciones = {m[1]: {"veces": int(m[2]), "mediana": int(m[3]), "peor": int(m[4])}
                for m in re.finditer(r"^\| ([^|\-][^|]*?) \| (\d+) \| (\d+) \| (\d+) \|$", texto, re.M)}
    salud = {m[1]: [int(m[2]), int(m[3])] for m in re.finditer(r"^- (\w+): (\d+) → (\d+) ", texto, re.M)}
    avisos = [x[2:] for x in arreglar.strip().splitlines() if x.startswith("- ") and "sin fallos" not in x]
    return {"cuando": hora[1] if hora else "", "minutos": int(cab[1]), "vueltas": int(cab[2]),
            "condiciones": [c.strip() for c in cab[3].split(",")], "avisos": avisos, "acciones": acciones, "salud": salud}


def comparable(a, b):
    """Dos pasadas se comparan solo con las mismas condiciones y una duración que diga algo."""
    return a["condiciones"] == b["condiciones"] and min(a["minutos"], b["minutos"]) >= MIN_COMPARABLE


TRAS_MENU = "abrir panel (tras el menú)"
MATRIZ_NATIVA = "matriz-20261215-02"  # las tandas anteriores medían nuestro panel como «QAM de Steam»


def renombrar(acciones, nativo):
    """En las medidas antiguas «QAM de Steam» era nuestro panel y «cerrar QAM de Steam» no cerraba nada."""
    if nativo:
        return acciones
    return {TRAS_MENU if a == "QAM de Steam" else a: v for a, v in acciones.items() if a != "cerrar QAM de Steam"}


def estado(antes, ahora, margen=MARGEN):
    if antes is None:
        return "sin referencia"
    if ahora < antes * (1 - margen):
        return "mejora"
    if ahora > antes * (1 + margen):
        return "empeora"
    return "igual"


def avance(pasadas):
    """La última pasada contra la anterior comparable, acción por acción."""
    if not pasadas:
        return {"actual": None, "referencia": None, "acciones": []}
    ult = pasadas[-1]
    ref = next((p for p in reversed(pasadas[:-1]) if comparable(p, ult)), None)
    # Con el mismo código, una diferencia es ruido de la medida, no un avance.
    mismo = bool(ref) and ref.get("version") not in (None, "?") and ref.get("version") == ult.get("version")
    out = []
    for nombre, v in sorted(ult["acciones"].items(), key=lambda x: -x[1]["mediana"]):
        antes = ref["acciones"].get(nombre, {}).get("mediana") if ref else None
        e = estado(antes, v["mediana"])
        out.append({"nombre": nombre, **v, "antes": antes, "estado": "variación" if mismo and e in ("mejora", "empeora") else e})
    return {"actual": ult["id"], "referencia": ref["id"] if ref else None, "acciones": out}


def versiones(changelog):
    """CHANGELOG → [{version, puntos}] de lo más nuevo a lo más viejo."""
    out = []
    for bloque in re.split(r"^## ", changelog, flags=re.M)[1:]:
        lineas = bloque.strip().splitlines()
        out.append({"version": lineas[0].strip(), "puntos": [x[2:] for x in lineas[1:] if x.startswith("- ")]})
    return out


def historia(copias, actual):
    """copias = [(n, hora, pesos)] de «antes-devN»: la hora es cuándo entró dev.N y los pesos son de la versión de ANTES.
    actual = pesos de lo instalado ahora. → [{version, desde, kb, kb_gz}] de vieja a nueva."""
    copias = sorted(copias)
    out = []
    for i, (n, hora, _) in enumerate(copias):
        pesos = copias[i + 1][2] if i + 1 < len(copias) else actual
        out.append({"version": f"dev.{n}", "desde": hora, **(pesos or {})})
    return out


def version_en(hora, hist):
    """La versión que estaba instalada en ese momento; vacío si es anterior a lo que se sabe."""
    previas = [h for h in hist if h["desde"] <= hora]
    return max(previas, key=lambda h: h["desde"])["version"] if previas else ""


def tiempos(hist, matriz_filas, pasadas_):
    """Medianas por versión y acción, sin mezclar formas de medir. matriz_filas = [(hora, menú, ms)]."""
    grupos = {}
    for hora, menu, ms in matriz_filas:
        v = version_en(hora, hist)
        if v:
            grupos.setdefault(v, {}).setdefault(menu, []).append(ms)
    out = []
    if grupos:
        out.append({"forma": "Menús con potencia y límite de FPS variados (matriz.py)",
                    "versiones": {v: {m: round(statistics.median(x)) for m, x in d.items()} for v, d in grupos.items()}})
    largas = {p["version"]: {a: x["mediana"] for a, x in p["acciones"].items()} for p in pasadas_ if p["minutos"] >= MIN_COMPARABLE}
    if largas:
        out.append({"forma": "Prueba de resistencia (última pasada larga de cada versión)", "versiones": largas})
    return out


def filas_condiciones(datos):
    """datos.json de condiciones.py → una fila por situación (y tema) con la mediana de cada acción."""
    return [{"id": c["id"], "nombre": c["nombre"], "tema": c.get("tema", ""), "completa": c.get("completa", True), "sistema": c.get("sistema", {}),
             "n": max((len(v) for v in c["acciones"].values()), default=0),
             "ms": renombrar({a: round(statistics.median(v)) for a, v in c["acciones"].items() if v}, datos.get("nativo"))} for c in datos.get("condiciones", [])]


def diferencia(a, b):
    """Entre dos medianas: solo se llama distinto si pasa el margen y además son 20 ms (por debajo no se nota)."""
    if abs(a - b) <= max(20, MARGEN * max(a, b)):
        return "igual"
    return "menos" if b < a else "más"


def comparar_temas(filas):
    """Por situación: cada acción con un tema y con el otro. «más» = el segundo tarda más que el primero."""
    out = []
    for sid in dict.fromkeys(f["id"] for f in filas):
        par = [f for f in filas if f["id"] == sid and f["tema"]]
        if len(par) == 2:
            x, y = par
            out.append({"nombre": x["nombre"], "temas": [x["tema"], y["tema"]], "n": x["n"], "completa": x["completa"] and y["completa"],
                        "acciones": [{"nombre": a, "a": x["ms"][a], "b": y["ms"][a], "dif": diferencia(x["ms"][a], y["ms"][a])} for a in x["ms"] if a in y["ms"]]})
    return out


def situacion_actual(ps, situaciones):
    """Por acción: todo lo medido junto, no solo lo último. Cada pasada pesa igual (mediana de medianas)."""
    vistas = {}
    for p in ps:
        for a, x in p["acciones"].items():
            vistas.setdefault(a, []).append((x["mediana"], x["peor"]))
    peores = {}
    for f in (situaciones or {}).get("filas", []):
        for a, v in f["ms"].items():
            if v > peores.get(a, (0, ""))[0]:
                peores[a] = (v, f["nombre"])
    out = []
    for a in dict.fromkeys([*vistas, *peores]):
        m = [x[0] for x in vistas.get(a, [])] or [peores[a][0]]
        tipica = round(statistics.median(m))
        out.append({"nombre": a, "tipica": tipica, "min": min(m), "max": max(m), "pasadas": len(vistas.get(a, [])),
                    "peor": max([x[1] for x in vistas.get(a, [])] + [0]) or None,
                    "dificil": list(peores[a]) if a in peores else None, "cumple": tipica <= META_MS})
    return sorted(out, key=lambda x: -x["tipica"])


def pendientes(texto):
    return [x[2:] for x in texto.splitlines() if x.startswith("- ")]


# ---------------- lectura ----------------
def _pesos(carpeta):
    for raiz, _, nombres in os.walk(carpeta):
        if "index.js" in nombres:
            with open(os.path.join(raiz, "index.js"), "rb") as f:
                b = f.read()
            return {"kb": round(len(b) / 1024, 1), "kb_gz": round(len(gzip.compress(b)) / 1024, 1)}
    return None


def versiones_instaladas():
    copias = []
    for d in glob.glob(f"{COPIAS}/qam-rail-dev-antes-dev*"):
        m = re.search(r"dev(\d+)$", d)
        if m:
            copias.append((int(m[1]), os.path.getmtime(d), _pesos(d)))
    return historia(copias, _pesos(f"{INSTALADO}/dist"))


def filas_matriz():
    out = []
    for f in glob.glob(f"{DATOS}/matriz-*/menus.csv"):
        try:
            with open(f) as fh:
                viejo = os.path.basename(os.path.dirname(f)) < MATRIZ_NATIVA
                out += [(time.mktime(time.strptime(x["cuando"], "%Y-%m-%d %H:%M:%S")), TRAS_MENU if viejo and x["menu"] == "QAM de Steam" else x["menu"], float(x["peor"])) for x in csv.DictReader(fh)]
        except (OSError, KeyError, ValueError):
            pass
    return out


def pasadas():
    out = []
    for d in sorted(glob.glob(f"{DATOS}/resistencia-*")):
        p = parsear_informe(_leer(f"{d}/informe.md"))
        if not p:
            continue
        try:
            meta = json.loads(_leer(f"{d}/meta.json"))
        except ValueError:
            meta = {}
        vueltas = [json.loads(x) for x in _leer(f"{d}/registro.jsonl").splitlines() if '"salud"' in x]
        out.append({**p, "acciones": renombrar(p["acciones"], meta.get("nativo")), "id": os.path.basename(d), "version": meta.get("version") or "?", "commit": meta.get("commit", ""),
                    "nota": meta.get("nota", ""), "serie": [{"mem": v.get("memoria_mb"), "arboles": v.get("arboles")} for v in vueltas]})
    return out


def matrices():
    """Potencia × límite de FPS (menús) y rendimiento por potencia (rampa), de la tanda válida más reciente de cada cosa."""
    menus, rampas = None, None
    for d in sorted(glob.glob(f"{DATOS}/matriz-*")):
        nombre = os.path.basename(d)
        try:
            with open(f"{d}/menus.csv") as f:
                filas = list(csv.DictReader(f))
            celdas = {}
            for x in filas:
                celdas.setdefault((int(x["tdp_w"]), int(x["etiqueta"].replace("fps", ""))), []).append(float(x["peor"]))
            menus = {"de": nombre, "celdas": [{"w": w, "fps": l, "n": len(v), "pct": round(100 * sum(p > META_MS for p in v) / len(v)),
                                               "mediana": round(statistics.median(v))} for (w, l), v in sorted(celdas.items())]}
        except (OSError, KeyError, ValueError):
            pass
        try:
            with open(f"{d}/rampas.csv") as f:
                filas = [x for x in csv.DictReader(f) if x["fase"] == "gráfica"]
            # Con el límite de Steam activo la rampa no dice nada: todo sale clavado en el límite.
            if filas and max(float(x["fps"]) for x in filas) > 90:
                rampas = {"de": nombre, "puntos": [{"w": int(x["tdp_w_pedido"]), "nivel": int(x["nivel"]), "fps": float(x["fps"])} for x in filas]}
        except (OSError, KeyError, ValueError):
            pass
    return {"menus": menus, "rampas": rampas}


def condiciones():
    """La tanda más reciente de situaciones y la más reciente de temas."""
    situaciones, temas, por_id = None, None, {}
    for d in sorted(glob.glob(f"{DATOS}/condiciones-*")):
        try:
            x = json.loads(_leer(f"{d}/datos.json"))
        except ValueError:
            continue
        filas = filas_condiciones(x)
        cab = {"cuando": x.get("cuando", ""), "version": x.get("version", ""), "vatios": x.get("vatios", "")}
        if any(f["tema"] for f in filas):
            temas = {**cab, "grupos": comparar_temas(filas)}
        else:  # cada situación enseña su última medida, aunque se repitiera sola
            for f in filas:
                por_id[f["id"]] = f
            situaciones = {**cab, "vatios": cab["vatios"] if len(filas) > 2 else (situaciones or cab)["vatios"], "filas": list(por_id.values())}
    return {"situaciones": situaciones, "temas": temas}


def balance(entradas):
    """docs/balance.json (escrito a mano con lo medido) → cada área con su estado. Menos es mejor."""
    nombre = {"menos": "mejora", "más": "peor", "igual": "igual"}
    out = []
    for e in entradas:
        estado_ = e.get("estado") or (nombre[diferencia(e["antes"], e["ahora"])] if "antes" in e and "ahora" in e else "sin medir")
        out.append({**e, "estado": estado_, "unidad": e.get("unidad", "ms")})
    return out


def frente():
    """Nuestro panel frente al QAM de Steam, de la tanda más reciente: mediana del peor parón al abrir."""
    for d in sorted(glob.glob(f"{DATOS}/frente-*"), reverse=True):
        grupos = {}
        for linea in _leer(f"{d}/frente.jsonl").splitlines():
            try:
                x = json.loads(linea)
                grupos.setdefault(x["etiqueta"], {}).setdefault(x["menu"], []).append(x["peor"])
            except (ValueError, KeyError):
                pass
        if grupos:
            return {"cuando": os.path.basename(d)[7:], "filas": [{"situacion": s, **{m: round(statistics.median(v)) for m, v in g.items()}} for s, g in grupos.items()]}
    return None


def leer_balance():
    try:
        return balance(json.loads(_leer(f"{RAIZ}/docs/balance.json")))
    except ValueError:
        return []


def impulso():
    """La última prueba de niveles de subida de potencia."""
    for d in sorted(glob.glob(f"{DATOS}/impulso-*"), reverse=True):
        try:
            x = json.loads(_leer(f"{d}/datos.json"))
        except ValueError:
            continue
        return {"cuando": x.get("cuando", ""), "version": x.get("version", ""), "filas": [{k: v for k, v in f.items() if k != "ms"} for f in x.get("filas", [])]}
    return None


def datos():
    ps = pasadas()
    hist = versiones_instaladas()
    cond = condiciones()
    return {"actual": situacion_actual(ps, cond["situaciones"]), "falta": pendientes(_leer(f"{RAIZ}/docs/falta-medir.md")), "meta_ms": META_MS, "pasadas": ps, "avance": avance(ps), "versiones": versiones(_leer(f"{RAIZ}/CHANGELOG.md")),
            "historia": hist, "tiempos": tiempos(hist, filas_matriz(), ps), **cond, "impulso": impulso(), "balance": leer_balance(), "frente": frente(), **matrices()}


def pagina():
    def letra(nombre):
        with open(f"{RAIZ}/assets/{nombre}", "rb") as f:
            return base64.b64encode(f.read()).decode()

    html = _leer(f"{RAIZ}/scripts/panel.html")
    cuerpo = json.dumps(datos(), ensure_ascii=False).replace("</", "<\\/")
    return (html.replace("__MANO__", letra("PatrickHand-Regular.ttf")).replace("__TITULO__", letra("Kalam-Bold.ttf"))
            .replace("__DATOS__", cuerpo))


class Servir(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] != "/":
            self.send_error(404)
            return
        b = pagina().encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--puerto", type=int, default=8765)
    ap.add_argument("--red", action="store_true")
    ap.add_argument("--guardar", default="")
    a = ap.parse_args()
    if a.guardar:
        with open(a.guardar, "w", encoding="utf-8") as f:
            f.write(pagina())
        return
    host = "0.0.0.0" if a.red else "127.0.0.1"
    print(f"Cuaderno de pruebas en http://127.0.0.1:{a.puerto}  (Ctrl+C para cerrar)")
    try:
        http.server.ThreadingHTTPServer((host, a.puerto), Servir).serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
