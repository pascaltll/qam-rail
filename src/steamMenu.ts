// «Libreta»: el menú izquierdo de Steam como hoja rayada. Es otra ventana; solo se le pone una hoja de estilo (se quita al
// apagarlo o cerrar el plugin). No cambia sus opciones. Si Steam renombra las piezas, no se toca nada.
import { findClassModule, getGamepadNavigationTrees } from "@decky/ui";
import { tableModule } from "./steamClassTable";

import handFont from "../assets/PatrickHand-Regular.ttf";
import titleFont from "../assets/Kalam-Bold.ttf";
import { INK, PAPER } from "./note";

export const MENU_ID = "qam-rail-menu";
export interface MenuClasses { Menu?: string; Item?: string; ItemOuter?: string; Active?: string; ActiveDot?: string }

const sel = (c: string) => c.trim().split(/\s+/).map((x) => `.${x}`).join("");

/** Puro (probado). */
export function menuCss(c: MenuClasses, roomy = false, full = false): string {
  if (!c.Menu || !c.Item || !c.ItemOuter) return "";
  const m = sel(c.Menu), i = `${m} ${sel(c.Item)}`;
  const out = [
    `@font-face{font-family:qrHand;src:url("${handFont}")}`, `@font-face{font-family:qrTitle;src:url("${titleFont}")}`,
    `${m}{border-radius:0 6px 6px 0!important;background-color:${PAPER}!important;background-image:linear-gradient(90deg,transparent 30px,rgba(196,68,68,.55) 30px,rgba(196,68,68,.55) 32px,transparent 32px),radial-gradient(circle at 15px 28px,#2b2e32 5.5px,transparent 6.5px)!important;background-size:100% 100%,32px 56px!important;background-repeat:no-repeat,repeat-y!important}`,
    `${m} ${sel(c.ItemOuter)}{border-bottom:1px solid #b9cbe0}`,
    `${i}{padding-left:44px!important;background:transparent!important;color:${INK}!important}`,
    `${i} *{color:${INK}!important;font-family:qrHand,sans-serif!important;letter-spacing:0!important;text-transform:none!important;line-height:1.4!important}`,
    // Donde está el mando: rotulador amarillo y letra de título.
    `${i}.gpfocus,${i}:focus,${i}:hover{background:linear-gradient(transparent 18%,#ffd630 18%,#ffd630 84%,transparent 84%)!important}`,
    `${i}.gpfocus *,${i}:focus *{font-family:qrTitle,qrHand,sans-serif!important}`,
  ];
  // La página en la que estás: subrayado a pluma, en el morado del panel.
  if (c.Active) out.push(`${i}${sel(c.Active)}{box-shadow:inset 0 -3px 0 #6a3fd6!important}`);
  // La marca de la página actual, en el morado del panel en vez del azul de Steam.
  if (c.ActiveDot) out.push(`${m} ${sel(c.ActiveDot)}{background:#6a3fd6!important}`);
  // Con la franja de botones arriba, abajo queda libre: el menú llega hasta el borde.
  if (full) out.push(`${m}{margin:0!important;height:100%!important;border-radius:0!important}`);
  else if (roomy) out.push(`${m}{margin-bottom:0!important;height:calc(100% - 40px)!important;border-radius:0 6px 0 0!important}`);
  return out.join("\n");
}

type Mod = Record<string, string>;
let classes: MenuClasses | null = null;
// Steam trae dos módulos con las mismas claves: vale el que aparece de verdad en el documento del menú.
export function menuClasses(doc: Document | null): MenuClasses {
  if (classes?.Menu) return classes;
  if (!doc) return {};
  try {
    const m = findClassModule((x: Mod) => !!(x.ItemOuter && x.ItemIcon && x.ActiveDot && x.Menu)
      && doc.getElementsByClassName(String(x.Menu).split(" ")[0]).length > 0) as Mod | undefined
      ?? tableModule(["ItemOuter", "ItemIcon", "ActiveDot", "Menu"], doc);
    classes = m ? { Menu: m.Menu, Item: m.Item, ItemOuter: m.ItemOuter, Active: m.Active, ActiveDot: m.ActiveDot } : {};
  } catch { classes = {}; }
  return classes;
}

export function menuDocument(): Document | null {
  try {
    const trees = getGamepadNavigationTrees() as Array<{ id?: unknown; m_ID?: unknown; m_Root?: { m_element?: Element | null } }> | undefined;
    const t = trees?.find((x) => String(x.id ?? x.m_ID).startsWith("MainNavMenu"));
    return t?.m_Root?.m_element?.ownerDocument ?? null;
  } catch { return null; }
}
