// Elegir tu copia de un juego: la hoja con lo encontrado, buscar en otra carpeta y la pregunta cuando no se puede comprobar.
// La usan la página de instalar y la de un juego ya instalado. Comprueba y enlaza Forgeinator (`hub.nuevo`).
import type { FC } from "react";
import { ConfirmModal, Focusable, ModalRoot, showModal } from "@decky/ui";
import { callable, openFilePicker, toaster } from "@decky/api";
import { copyText, type Copy } from "./forgeModel";
import { STEAM_CSS } from "./forgeStyle";

const forgeUse = callable<[id: string, path: string, anyway: boolean], { ok: boolean; error?: string; ask?: boolean; placed?: boolean }>("forge_use");
const say = (body: string) => toaster.toast({ title: "Forge", body });

/** Hoja con una lista para elegir una fila. */
export const Pick: FC<{ closeModal?: () => void; title: string; rows: { key: string; a: string; b: string; off?: boolean; run: () => void }[] }> = ({ closeModal, title, rows }) => (
  <ModalRoot closeModal={closeModal}>
    <style>{STEAM_CSS}</style>
    <div className="sf-head">{title}</div>
    <Focusable flow-children="column">
      {rows.map((r, i) => (
        <Focusable key={r.key} noFocusRing preferredFocus={i === 0} className={r.off ? "sf-row sf-off" : "sf-row"} onActivate={() => { closeModal?.(); r.run(); }}>
          <span>{r.a}</span><span className="sf-side">{r.b}</span>
        </Focusable>
      ))}
    </Focusable>
  </ModalRoot>
);

export function chooseCopyFor(id: string, found: Copy[] | null, done: (path: string, placed: boolean) => void): void {
  const use = async (path: string, anyway: boolean): Promise<void> => {
    const r = await forgeUse(id, path, anyway).catch(() => ({ ok: false, error: "no respondió", ask: false, placed: false }));
    if (r.ok) { done(path, !!r.placed); return; }
    if (r.ask) {
      showModal(<ConfirmModal strTitle="No se puede comprobar" strDescription={`Este juego no publica datos para verificar ${path.split("/").pop()}. ¿Usarlo como tu copia?`}
        strOKButtonText="Usarlo" strCancelButtonText="Cancelar" onOK={() => void use(path, true)} />);
      return;
    }
    say(`Ese archivo no sirve: ${r.error}`);
  };
  const browse = () => void openFilePicker(0 as never, "/home", true, true).then((f: { path?: string; realpath?: string }) => use(f.realpath || f.path || "", false), () => undefined);
  showModal(<Pick title="Tu copia del juego" rows={[
    ...(found ?? []).map((c) => ({ key: c.path, a: c.name, b: copyText(c), off: c.v === "no", run: () => (c.v === "no" ? say(c.why) : void use(c.path, false)) })),
    { key: "browse", a: "Buscar en otra carpeta…", b: "explorador de archivos", run: browse },
  ]} />);
}
