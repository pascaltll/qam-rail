// Sección «Forge» en las Descargas de Steam. Sin nada que contar no aparece: la página queda como siempre.
import { useEffect, useRef, useState, type FC, type ReactNode } from "react";
import { Focusable } from "@decky/ui";
import { callable } from "@decky/api";
import { openForgePage } from "./ForgePage";
import { openForgeNew } from "./ForgeNew";
import { patchDownloads } from "./forgeDownloadsPatch";
import { downloadRows, type Job, type Row, type Saved } from "./forgeModel";
import { toGame, type ForgeCard, type SelectorStore } from "./selectorModel";
import { STEAM_CSS } from "./forgeStyle";

const forgeGames = callable<[], ForgeCard[]>("forge_games");
const forgeDownloads = callable<[], { saved: Saved[]; jobs: Job[] }>("forge_downloads");

function cover(appid: number): string | undefined {
  const store = (window as unknown as { appStore?: SelectorStore }).appStore;
  const a = store?.allApps?.find((x) => (x.appid ?? 0) >>> 0 === appid >>> 0);
  return a ? toGame(a, store!).covers[0] : undefined;
}

/** La sección, dentro de la lista de Steam. */
const ForgeSection: FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    let on = true, timer = 0;
    const tick = async () => {
      let next: Row[] = [];
      try {
        const [d, cards] = await Promise.all([forgeDownloads(), forgeGames()]);
        next = downloadRows(d?.saved ?? [], d?.jobs ?? [], cards ?? [], Date.now() / 1000);
      } catch { /* sin datos: la página de Steam, como siempre */ }
      if (!on) return;
      setRows(next);
      timer = window.setTimeout(() => void tick(), next.some((r) => r.kind === "active") ? 1500 : 6000);
    };
    void tick();
    return () => { on = false; window.clearTimeout(timer); };
  }, []);
  if (rows.length === 0) return null;
  return (
    <Focusable className="sf-dl" flow-children="column">
      <style>{STEAM_CSS}</style>
      <div className="sf-head">Forge ({rows.length})</div>
      {rows.map((r) => {
        const img = cover(r.appid);
        return (
          <Focusable key={r.id} noFocusRing className="sf-row sf-item" onActivate={() => (r.key.startsWith("new:") ? openForgeNew(r.key.slice(4), r.title) : r.key && openForgePage(r.key, r.title))} onOKActionDescription="Abrir">
            {img ? <img src={img} /> : <span />}
            <div>
              <div className="sf-name">{r.title}</div>
              <div className="sf-sub">{r.text}</div>
              {r.progress !== null && <div className="sf-bar"><i style={{ width: `${Math.round(r.progress * 100)}%` }} /></div>}
            </div>
          </Focusable>
        );
      })}
    </Focusable>
  );
};

/** Envuelve la ruta de Descargas sin cambiar su aspecto: solo espera a que la página exista para meter la sección. */
export const ForgeDownloads: FC<{ children?: ReactNode }> = ({ children }) => {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let timer = 0, tries = 0;
    const attempt = () => {
      try { if (host.current && patchDownloads(host.current, () => <ForgeSection key="qr-forge" /> as unknown as { key: string })) return; } catch { /* se reintenta */ }
      if (++tries < 20) timer = window.setTimeout(attempt, 300);
    };
    attempt();
    return () => window.clearTimeout(timer);
  }, []);
  return <div ref={host} style={{ display: "contents" }}>{children}</div>;
};
