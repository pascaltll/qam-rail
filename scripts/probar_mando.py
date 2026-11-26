#!/usr/bin/env python3
"""Solo el paso «mando en el navegador» de la autoprueba, sin los otros 3 minutos.
Uso: scripts/probar_mando.py [segundos] [--no-abrir]   (abre una pestaña en Firefox; pulsa A o mueve un stick cuando la veas)."""
import asyncio, os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "py_modules"))
import qam_selftest as st


async def main(secs: float, abrir: bool) -> int:
    p = st.Probe()
    await p.start()
    p.cmd = {"n": 1, "scene": "mando"}
    url = f"http://127.0.0.1:{p.port}/"
    print(url, flush=True)
    if abrir:
        subprocess.Popen(["flatpak", "run", "org.mozilla.firefox", url], env=dict(os.environ, DISPLAY=os.environ.get("DISPLAY") or ":0"),
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    try:
        if not await p.wait(0, "ready", timeout=30.0):
            print("la página no llegó a cargar")
            return 2
        print("página cargada: pulsa A en el mando", flush=True)
        await p.wait(0, "gp", lambda d: d.get("api") is False or bool(d.get("p")) or bool(d.get("ax")), secs)
        await asyncio.sleep(1.0)
        ok, det = st.gamepad_result([e["d"] for e in p.since(0, "gp")])
        print(("OK: " if ok else "FALLA: ") + det.replace("en 12 s", f"en {secs:g} s"))
        return 0 if ok else 1
    finally:
        await p.stop()


if __name__ == "__main__":
    nums = [a for a in sys.argv[1:] if not a.startswith("--")]
    sys.exit(asyncio.run(main(float(nums[0]) if nums else 60.0, "--no-abrir" not in sys.argv)))
