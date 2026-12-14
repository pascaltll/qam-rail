import deckyPlugin from "@decky/rollup";
import { readFileSync } from "fs";
import { join } from "path";
import importAssets from "rollup-plugin-import-assets";

// El nombre del plugin (plugin.json) se incrusta en el bundle: @decky/api lo usa para conectar con el backend.
// La copia de desarrollo (package.sh --dev) lo compila con QAM_MANIFEST_DIR apuntando a un plugin.json con otro nombre.
const dir = process.env.QAM_MANIFEST_DIR || ".";
const { name } = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf-8"));
// Las letras del estilo «Libreta» van en dist/assets (Decky las sirve; el preset solo copia imágenes).
export default deckyPlugin({ plugins: [importAssets({ include: [/\.ttf$/], publicPath: `http://127.0.0.1:1337/plugins/${name}/` })] }, dir);
