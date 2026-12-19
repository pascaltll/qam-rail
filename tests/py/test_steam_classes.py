"""scripts/steam_classes.py: de un build de Steam saca solo los módulos que usa el plugin."""
import importlib.util
import pathlib

spec = importlib.util.spec_from_file_location("steam_classes", pathlib.Path(__file__).resolve().parents[2] / "scripts" / "steam_classes.py")
sc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sc)

HOME = '''export const PIECES = {
  home: ["RecentSection", "BackstackRootTest"],
  // comentario
  library: ["GamepadLibrary", "CollectionContents"],
  libre: ["GamepadLibrary", "CollectionContents"],
} as const;'''


def test_grupos_de_claves():
    sets = sc.key_sets(HOME)
    assert sets[:2] == [["RecentSection", "BackstackRootTest"], ["GamepadLibrary", "CollectionContents"]]
    assert sets.count(["GamepadLibrary", "CollectionContents"]) == 1            # sin repetir
    assert ["BasicFooter", "FooterLegend"] in sets and ["Header", "DashboardBar"] in sets


def test_tabla_con_los_modulos_que_casan():
    build = {"modules": {"a": {"classes": {"BasicFooter": "_f-", "FooterLegend": "l-", "BreakNarrow": "1158px", "duration": "800ms"}},
                         "b": {"classes": {"BasicFooter": "_g-"}},
                         "c": {"classes": {"BasicFooter": "_h-", "FooterLegend": "m-"}}}}
    t = sc.table(build, [["BasicFooter", "FooterLegend"], ["Nada"]])
    assert t["BasicFooter|FooterLegend"] == [{"BasicFooter": "_f-", "FooterLegend": "l-"}, {"BasicFooter": "_h-", "FooterLegend": "m-"}]
    assert t["Nada"] == []


if __name__ == "__main__":
    test_grupos_de_claves()
    test_tabla_con_los_modulos_que_casan()
    print("ok")
