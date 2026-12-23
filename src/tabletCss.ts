// La «mesa» del modo tableta, con el estilo Libreta (docs/estilo-libreta.md). Se dibuja barata: fondo opaco, sin desenfoques, y solo se mueven transform y opacity.
import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";

/** Puro (probado). `plain`: colores del tema del panel cuando no se usa Libreta. */
export function tabletCss(plain?: { panel: string; card: string; track: string; text: string; muted: string; accent: string; onAccent: string }): string {
  const r = "[data-qmesa]";
  const v = plain
    ? `--paper:${plain.panel};--card:${plain.card};--side:${plain.track};--ink:${plain.text};--soft:${plain.muted};--mark:${plain.accent};--mark2:${plain.track};--onmark:${plain.onAccent};--dots:none;--line:transparent;--tape:transparent;--hand:inherit;--title:inherit;--rad:14px`
    : `--paper:#f6f1e4;--card:#fffdf7;--side:#efe8d6;--ink:#2a2621;--soft:#6c6458;--mark:#ffd630;--mark2:#fff3b8;--onmark:#2a2621;--dots:radial-gradient(#cdc3ac 1px, transparent 1.3px);--line:#2a2621;--tape:rgba(214,203,170,.82);--hand:qrHand,sans-serif;--title:qrTitle,qrHand,sans-serif;--rad:6px 9px 5px 8px`;
  return `
${plain ? "" : `@font-face{font-family:qrHand;src:url("${handFont}")}@font-face{font-family:qrTitle;src:url("${titleFont}")}`}
${r}{${v};position:absolute;inset:0;display:grid;grid-template:minmax(0,1fr)/138px minmax(0,1fr);background-color:var(--paper);background-image:var(--dots);background-size:16px 16px;color:var(--ink);font-family:var(--hand);opacity:0;transition:opacity 150ms ease-out;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
${r}[data-in]{opacity:1}
${r} [data-side]{transform:translate3d(-26px,0,0)}
${r} [data-body]{transform:translate3d(0,18px,0)}
${r} [data-side],${r} [data-body]{transition:transform 170ms cubic-bezier(.2,.8,.2,1)}
${r}[data-in] [data-side],${r}[data-in] [data-body]{transform:none}
${r}[data-bare]{display:block;background:none}
${r} [data-seed]{position:absolute;left:50%;top:50%;width:190px;height:107px;margin:-54px 0 0 -95px;visibility:hidden}
${r} *{font-family:inherit;box-sizing:border-box}
${r} [data-side]{display:flex;flex-direction:column;min-height:0;background:var(--side);border-right:2px solid var(--line)}
${r} [data-tabs]{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:8px 0;display:flex;flex-direction:column;gap:5px;scrollbar-width:none}
${r} [data-tab]{flex:none;min-height:44px;width:124px;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 10px;font-size:15px;border:2px solid var(--line);border-left:0;border-radius:0 12px 12px 0;background:var(--card)}
${r} [data-tab] span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
${r} [data-tab] span + span{color:var(--soft);font-size:12px}
${r} [data-tab][data-on]{width:138px;border-right-color:var(--paper);background:var(--mark2)}
${r} [data-dock]{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:7px;border-top:2px solid var(--line)}
${r} [data-btn]{min-height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:12px;border:2px solid var(--line);border-radius:var(--rad);background:var(--card)}
${r} [data-body]{min-width:0;min-height:0;display:flex;flex-direction:column}
${r} [data-strip]{flex:none;padding:0 14px;border-bottom:2px dashed var(--side)}
${r} [data-main]{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:10px 14px 20px;scrollbar-width:none}
${r} [data-main]::-webkit-scrollbar,${r} [data-tabs]::-webkit-scrollbar,${r} [data-open]::-webkit-scrollbar{display:none}
${r} h2{margin:12px 0 6px;font-family:var(--title);font-size:17px;line-height:1.2;font-weight:700}
${r} h2:first-child{margin-top:0}
${r} h2 span{background:linear-gradient(transparent 50%,var(--mark2) 50%,var(--mark2) 92%,transparent 92%);padding:0 6px}
${r} [data-open]{display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;touch-action:pan-x;padding:16px 2px 12px;scrollbar-width:none}
${r} [data-card]{position:relative;flex:none;width:178px;height:54px;display:flex;align-items:center;gap:9px;padding:4px 0 4px 10px;background:var(--card);border:2px solid var(--line);border-radius:3px;touch-action:pan-x;box-shadow:0 3px 7px rgba(0,0,0,.22)}
${r} [data-card]::before{content:"";position:absolute;left:50%;top:-8px;width:52px;height:14px;margin-left:-26px;background:var(--tape);transform:rotate(-3deg)}
${r} [data-card][data-on]::before{background:var(--mark)}
${r} [data-card][data-back]{transition:transform 160ms ease-out,opacity 160ms ease-out}
${r} [data-shut]{flex:none;align-self:stretch;width:42px;margin:-4px 0;display:flex;align-items:center;justify-content:center;border-left:2px dashed var(--side)}
${r} [data-shut]:active{background:var(--mark);color:var(--onmark)}
${r} [data-card][data-shutting]{opacity:.45}
${r} [data-app][data-off]{opacity:.5}
${r} [data-hint]{margin:0 0 8px;font-size:14px;color:var(--soft)}
${r} [data-ask]{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5)}
${r} [data-paper]{width:340px;max-height:92%;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:8px;background:var(--paper);border:2px solid var(--line);border-radius:var(--rad);box-shadow:0 6px 18px rgba(0,0,0,.35)}
${r} [data-paper] p{margin:0 0 4px;font-size:15px;line-height:1.3}
${r} [data-opt]{min-height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:16px;background:var(--card);border:2px solid var(--line);border-radius:var(--rad)}
${r} [data-main] [data-opt]{margin:14px 0 0;max-width:280px}
${r} [data-opt=main],${r} [data-opt]:active{background:var(--mark);color:var(--onmark)}
${r} [data-opt=main] [data-sub],${r} [data-opt]:active [data-sub]{color:inherit}
${r} [data-opt][data-focus]{box-shadow:0 0 0 3px var(--mark2),0 0 0 5px var(--line)}
${r} [data-name]{width:100%;font-size:14px;line-height:1.15;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
${r} [data-sub]{font-size:11px;color:var(--soft);line-height:1.1;text-align:center}
${r} [data-block]{content-visibility:auto;contain-intrinsic-size:auto 240px}
${r} [data-grid]{display:grid;grid-template-columns:repeat(auto-fill,minmax(94px,1fr));gap:6px}
${r} [data-app]{min-height:98px;display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 5px;border:2px solid transparent;border-radius:var(--rad);contain:content;touch-action:pan-y}
${r} [data-app] [data-name]{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
${r} [data-tab]:active,${r} [data-btn]:active,${r} [data-app]:active,${r} [data-app][data-busy]{background:var(--mark);color:var(--onmark)}
${r} [data-tab][data-focus],${r} [data-btn][data-focus],${r} [data-app][data-focus]{background:var(--mark2);border-color:var(--line)}
${r} [data-card][data-focus]{box-shadow:0 0 0 3px var(--mark),0 3px 7px rgba(0,0,0,.22)}
${r} [data-msg]{flex:none;margin:8px 14px 0;padding:7px 11px;font-size:14px;background:var(--mark2);border:2px solid var(--line);border-radius:var(--rad)}
${r} [data-card] [data-name]{text-align:left}
${r} [data-sheet]{position:absolute;inset:0;z-index:5;visibility:hidden;display:flex;align-items:center;justify-content:center;transform-origin:0 0;background:var(--paper);will-change:transform,opacity}
${r} [data-sheet] > div{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:80%}
${r} [data-sheet] [data-name]{font-family:var(--title);font-size:22px}
${r} [data-sheet] [data-sub]{font-size:14px}
@media (prefers-reduced-motion:reduce){${r},${r} [data-side],${r} [data-body],${r} [data-card][data-back]{transition:none}}`;
}
