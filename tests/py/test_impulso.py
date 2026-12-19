import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from impulso import resumen, vatios

assert [vatios(n, 10) for n in ("+0", "+3", "25", "8")] == [None, 13, 25, None]
assert vatios("+20", 15) == 30
assert resumen([100, 500, 300, 0]) == {"n": 4, "mediana": 300, "p75": 500, "lentas": 2} and resumen([]) == {"n": 0}
print("OK")
