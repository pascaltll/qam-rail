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
.sf-row.gpfocus{background:#fff;color:#0e141b}
.sf-job{margin-bottom:14px;font-size:16px}.sf-bar{height:6px;margin-top:6px;background:#23262e;overflow:hidden}.sf-bar i{display:block;height:100%;background:#1a9fff}`;
