// Explorar dentro de Steam: consolas, juegos y búsqueda del catálogo de Forgeinator, sin arrancar su app (`hub.explorar`).
// Un juego sin instalar lleva a su página de instalar (ForgeNew).
import { useEffect, useRef, useState, type FC } from "react";
import { ConfirmModal, Focusable, ModalRoot, Navigation, showModal, TextField } from "@decky/ui";
import { callable, toaster } from "@decky/api";
import { openForgePage } from "./ForgePage";
import { openForgeNew } from "./ForgeNew";
import { exploreSide, gameActions, visibleSections, type CatalogGame, type Port, type Section } from "./forgeModel";
import { STEAM_CSS } from "./forgeStyle";

export const FORGE_EXPLORE = "/qam-rail/forge-explore";

interface Cats { ok: boolean; error?: string; total?: number; installed?: number; platforms?: { name: string; n: number }[] }
interface Listing { ok: boolean; error?: string; total?: number; items?: CatalogGame[] }

const forgeCats = callable<[], Cats>("forge_cats");
const forgeList = callable<[platform: string, offset: number, query: string], Listing>("forge_list");
const forgePorts = callable<[game: string], Sections>("forge_ports");
interface Sections { ok: boolean; error?: string; sections?: Section[] }
const forgeMark = callable<[game: string, where: string], { ok: boolean; error?: string }>("forge_mark");
const forgeOpen = callable<[key: string], { ok: boolean }>("forge_open");

// Dónde estaba: al volver de un juego o de sus versiones se sigue en la misma lista.
let place = { platform: "", query: "" };

const open = (key: string) => void forgeOpen(key).then((r) => { if (!r?.ok) toaster.toast({ title: "Forge", body: "No se pudo abrir Forgeinator" }); });

const Ports: FC<{ closeModal?: () => void; game: CatalogGame }> = ({ closeModal, game }) => {
  const [data, setData] = useState<Sections | null>(null);
  const [others, setOthers] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const load = () => void forgePorts(game.id).then(setData, () => setData({ ok: false, error: "Forgeinator no respondió" }));
  useEffect(load, []);
  const move = (p: Port, where: string) => void forgeMark(p.id, where).then((r) => { if (r?.ok) load(); else toaster.toast({ title: "Forge", body: r?.error ?? "No se pudo mover" }); });
  useEffect(() => {
    if (!data) return;
    const t = window.setTimeout(() => root.current?.querySelector<HTMLElement>(".sf-row")?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [data]);
  const pick = (p: Port) => { closeModal?.(); window.setTimeout(() => showGame({ ...p, ports: [] }), 200); };
  // Sin respuesta (o fallo), la lista sin apartados que ya venía con el juego: se puede elegir igual.
  const sections: Section[] = data?.sections ?? (data ? [{ key: "sin", items: game.ports ?? [] }] : []);
  return (
    <ModalRoot closeModal={closeModal} onCancel={closeModal}>
      <style>{STEAM_CSS}</style>
      <div ref={root}>
        <div className="sf-head">{game.name} · {game.ports?.length} proyectos</div>
        {!data && <div className="sf-note">Comprobando descargas…</div>}
        {data?.error && <div className="sf-note">{data.error}</div>}
        {data?.sections && <div className="sf-note">Y mueve un proyecto a «otros» o lo devuelve.</div>}
        <Focusable flow-children="column">
          {visibleSections(sections, others).map((s) => (
            <Focusable key={s.key} flow-children="column">
              <div className="sf-note">{s.title}</div>
              {s.items.map((p) => (
                <Focusable key={p.id} noFocusRing className="sf-row" onActivate={() => pick(p)}
                  onOptionsButton={() => move(p, s.key === "otros" ? "juego" : "otros")} onOptionsActionDescription={s.key === "otros" ? "Devolver" : "Mover a otros"}>
                  <span>{p.port}</span><span className="sf-side">{[p.about, p.installed ? "instalado" : ""].filter(Boolean).join(" · ")}</span>
                </Focusable>
              ))}
              {s.folded && (
                <Focusable noFocusRing className="sf-row" onActivate={() => setOthers(true)}><span>Mostrar</span><span className="sf-side">{sections.find((x) => x.key === "otros")?.items.length}</span></Focusable>
              )}
            </Focusable>
          ))}
        </Focusable>
      </div>
    </ModalRoot>
  );
};

function showGame(g: CatalogGame): void {
  if (g.ports?.length) { showModal(<Ports game={g} />); return; }
  const a = gameActions(g);
  const run = (x: (typeof a)[number]) => (x.id === "versions" ? openForgePage(x.key, g.name) : x.id === "new" ? openForgeNew(x.key, g.name) : open(x.key));
  showModal(<ConfirmModal strTitle={g.name} strDescription={<div style={{ whiteSpace: "pre-line" }}>{[[g.platform, g.installed ? `instalado ${g.version}` : ""].filter(Boolean).join(" · "), g.repo, g.notes].filter(Boolean).join("\n")}</div>}
    strOKButtonText={a[0].label} onOK={() => run(a[0])} strMiddleButtonText={a[1]?.label} onMiddleButton={a[1] ? () => run(a[1]) : undefined} strCancelButtonText="Cerrar" />);
}

const Search: FC<{ closeModal?: () => void; start: string; go: (q: string) => void }> = ({ closeModal, start, go }) => {
  const [text, setText] = useState(start);
  return (
    <ConfirmModal strTitle="Buscar juego" strOKButtonText="Buscar" strCancelButtonText="Cancelar" closeModal={closeModal} onOK={() => go(text.trim())}>
      <TextField focusOnMount value={text} onChange={(e) => setText(e.target.value)} />
    </ConfirmModal>
  );
};

export const ForgeExplore: FC = () => {
  const [at, setAt] = useState(place);
  const [cats, setCats] = useState<Cats | null>(null);
  const [list, setList] = useState<Listing | null>(null);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const turn = useRef(0);
  const go = (platform: string, query = "") => { place = { platform, query }; setAt(place); };

  useEffect(() => { void forgeCats().then(setCats, () => setCats({ ok: false, error: "Forgeinator no respondió" })); }, []);
  useEffect(() => {
    const me = ++turn.current;
    setList(null);
    if (!at.platform) return;
    void forgeList(at.platform, 0, at.query).then((r) => { if (me === turn.current) setList(r); }, () => { if (me === turn.current) setList({ ok: false, error: "Forgeinator no respondió" }); });
  }, [at]);
  const ready = at.platform ? !!list : !!cats;
  // Lo enfocable llega después de pintar la página.
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => root.current?.querySelector<HTMLElement>(".sf-pick")?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [ready, at]);

  const more = async () => {
    if (busy || !list?.items) return;
    setBusy(true);
    const me = turn.current;
    const r = await forgeList(at.platform, list.items.length, at.query).catch(() => null);
    if (me === turn.current && r?.items) setList({ ...list, items: [...list.items, ...r.items] });
    setBusy(false);
  };
  const search = () => showModal(<Search start={at.query} go={(q) => go(at.platform || "Todos", q)} />);
  const back = () => (at.platform ? go("") : Navigation.NavigateBack());

  const title = !at.platform ? "Explorar" : at.query ? `«${at.query}»` : at.platform === "Todos" ? "Todos los juegos" : at.platform;
  const error = (at.platform ? list?.error : cats?.error) ?? "";
  const items = list?.items ?? [];
  return (
    <div className="sf" ref={root}>
      <style>{STEAM_CSS}</style>
      <div className="sf-title">{title}</div>
      <div className="sf-note">{error || (!ready ? "Cargando…" : at.platform ? `${list?.total ?? 0} juegos` : `${cats?.total ?? 0} en el catálogo · ${cats?.installed ?? 0} instalados`)}</div>
      <Focusable flow-children="column" onCancelButton={back} onSecondaryButton={search} onSecondaryActionDescription="Buscar">
        <Focusable noFocusRing className="sf-row sf-pick" onActivate={search}><span>Buscar un juego…</span><span>X</span></Focusable>
        {!at.platform && cats?.ok && (
          <Focusable className="sf-cats" flow-children="grid">
            {[{ name: "Todos", n: cats.total ?? 0 }, { name: "Instalados", n: cats.installed ?? 0 }, ...(cats.platforms ?? [])].map((p) => (
              <Focusable key={p.name} noFocusRing className="sf-row sf-pick" onActivate={() => go(p.name)}><span>{p.name}</span><span>{p.n}</span></Focusable>
            ))}
          </Focusable>
        )}
        {at.platform && items.map((g) => (
          <Focusable key={g.id} noFocusRing className="sf-row sf-pick" onActivate={() => showGame(g)}>
            <span>{g.name}</span><span className="sf-side">{exploreSide(g, at.platform === "Todos" || at.platform === "Instalados")}</span>
          </Focusable>
        ))}
        {at.platform && items.length < (list?.total ?? 0) && (
          <Focusable noFocusRing className="sf-row" onActivate={() => void more()}><span>{busy ? "Cargando…" : "Ver más"}</span><span>{items.length} de {list?.total}</span></Focusable>
        )}
      </Focusable>
    </div>
  );
};
