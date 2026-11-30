"""dev.149: la pantalla completa pedida con el teclado abierto se atiende al momento. python3 tests/py/test_fs_teclado.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_pad as q


async def go():
    r = q.PadRunner(lambda: set(), None, lambda *a: None, lambda: True)
    polls = []
    r._fs_poll = lambda now: polls.append(now)

    async def watch(): return None
    r._watch = watch
    r.is_active = False          # teclado o panel delante
    t = asyncio.ensure_future(r.run())
    await asyncio.sleep(0.35)
    r._stop = True
    await t
    assert len(polls) >= 2, polls


asyncio.run(go())
print("OK")
