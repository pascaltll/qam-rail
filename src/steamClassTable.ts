// Clases de Steam desde la tabla de su versión (scripts/steam_classes.py). Desde diciembre de 2026 Steam compila con vite y no
// expone en ejecución las claves con nombre; siguen en su CSS, y la tabla dice a qué clase real corresponde cada una.
import table from "./steamClasses.json";

type Module = Record<string, string>;
const SETS = (table as { sets: Record<string, Module[]> }).sets;

/** Puro (probado): el módulo de la tabla que trae todas esas claves. Si hay varios, el que aparece de verdad en el documento. */
export function tableModule(keys: string[], doc?: Pick<Document, "getElementsByClassName"> | null, sets: Record<string, Module[]> = SETS): Module | undefined {
  const found = sets[keys.join("|")] ?? [];
  if (found.length < 2 || !doc) return found[0];
  const shown = (m: Module) => Object.values(m).some((v) => v.split(" ")[0] && doc.getElementsByClassName(v.split(" ")[0]).length > 0);
  return found.find(shown) ?? found[0];
}
