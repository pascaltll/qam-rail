// Aspecto de las páginas de Forge: el de Steam (fondo oscuro, su letra, foco claro).
export const STEAM_CSS = `
.sf{position:absolute;inset:0;overflow-y:auto;padding:56px 2.8vw 64px;box-sizing:border-box;color:#dcdedf;background:#0e141b;font-family:"Motiva Sans",sans-serif}
.sf-title{font-size:30px;font-weight:700;color:#fff}
.sf-note{font-size:14px;color:#8b929a;margin:6px 0 14px}
.sf-head{font-size:16px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;color:#8b929a;margin:20px 0 10px}
.sf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:14px}
.sf-tile{min-width:0;border-radius:3px;transition:transform .12s}
.sf-tile img,.sf-blank{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:2/3;object-fit:cover;background:#23262e;text-align:center;border-radius:3px}
.sf-tile.gpfocus{transform:scale(1.05)}.sf-tile.gpfocus img,.sf-tile.gpfocus .sf-blank{box-shadow:0 0 0 3px #fff}
.sf-name{font-size:14px;font-weight:600;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sf-sub{font-size:12px;color:#8b929a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sf-row{display:flex;justify-content:space-between;gap:12px;padding:12px 16px;margin-bottom:4px;background:#23262e;border-radius:2px;font-size:16px}
.sf-row.gpfocus{background:#fff}/* Repetido a propósito: el tema de los diálogos pinta el texto con !important y hay que ganarle. */
.sf-row.sf-row.sf-row.gpfocus.gpfocus,.sf-row.sf-row.sf-row.gpfocus.gpfocus *{color:#0e141b!important;-webkit-text-fill-color:#0e141b!important}
.sf-dl{flex:0 0 auto;width:100%;box-sizing:border-box;padding:0 2.8vw 6px;color:#dcdedf;font-family:"Motiva Sans",sans-serif}.sf-dl .sf-head{margin-top:8px}
.sf-item{justify-content:flex-start;align-items:center;gap:16px}.sf-item img,.sf-item>span{width:34px;height:51px;object-fit:cover;flex:0 0 auto}.sf-item>div{flex:1;min-width:0}.sf-item .sf-name{margin:0}.sf-item.gpfocus .sf-sub{color:#3d4450}
.sf-cats{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));column-gap:4px}
.sf-side{color:#8b929a;white-space:nowrap}
.sf-step{display:grid;grid-template-columns:26px 120px 1fr auto;align-items:center}.sf-n{width:20px;height:20px;border-radius:50%;border:2px solid #67707b;display:flex;align-items:center;justify-content:center;font-size:11px}.sf-ok .sf-n{background:#5ba32b;border-color:#5ba32b;color:#fff}
.sf-stepname{font-weight:600}.sf-steptext{color:#8b929a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sf-row.gpfocus .sf-steptext,.sf-row.gpfocus .sf-side{color:#3d4450}
.sf-acts{display:flex;gap:8px;margin-top:10px}.sf-main{background:#1a9fff;color:#fff;font-weight:600;justify-content:center;min-width:200px}.sf-off{opacity:.55}.sf-warn{color:#f0a35e;font-size:15px;margin-bottom:12px}
.sf-job{margin-bottom:14px;font-size:16px}.sf-bar{height:6px;margin-top:6px;background:#23262e;overflow:hidden}.sf-bar i{display:block;height:100%;background:#1a9fff}`;
