// Panel mínimo (experimento para juegos exigentes): Inicio dibuja solo lo que se toca mientras se juega.
// Apagado por defecto; se enciende con localStorage «qam-rail:lite» = «on».

export const litePanel = (): boolean => { try { return window.localStorage?.getItem("qam-rail:lite") === "on"; } catch { return false; } };
