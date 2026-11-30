"""La Tienda no ofrece como app los zips de un plugin de Decky."""
import os
import sys
import tempfile
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_apps  # noqa: E402


def make(d, name, files):
    p = os.path.join(d, name)
    with zipfile.ZipFile(p, "w") as z:
        for f, body in files.items():
            z.writestr(f, body)
    return p


def test_plugin_is_not_an_app():
    with tempfile.TemporaryDirectory() as d:
        plugin = make(d, "qam-rail-dev-1.zip", {"qam-rail-dev/plugin.json": "{}", "qam-rail-dev/informe.sh": "", "qam-rail-dev/package.json": '{"version":"1"}'})
        app = make(d, "mi-app-1.zip", {"mi-app/qam-app.json": '{"id":"mi-app","name":"Mi App"}', "mi-app/run.sh": ""})
        assert qam_apps.peek_zip(plugin) is None
        assert qam_apps.peek_zip(app)["id"] == "mi-app"
        assert [z["id"] for z in qam_apps.find_zips([d])] == ["mi-app"]


if __name__ == "__main__":
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("ok", k)
    print("TODO OK")
