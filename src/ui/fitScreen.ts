// =====================================================================
//  Interface em telas estreitas (janela lateral, notebook pequeno).
//  As telas foram desenhadas para ~1230 px de largura. Abaixo disso:
//   - o menu aberto cobre o trilho da direita (as abas do topo têm os mesmos menus);
//   - a janela e a HUD encolhem por inteiro só o que faltar, sem quebrar o layout.
//  Só define variáveis de CSS; quem usa está em index.css.
// =====================================================================
/** Largura a partir da qual tudo cabe sem ajuste. */
const FULL_W = 1240;
/** Larguras mínimas de projeto: conteúdo da janela de menu e topo da HUD. */
const WINDOW_W = 1045;
const HUD_W = 972;
const MIN_ZOOM = 0.6;

export function fitScreen() {
  const apply = () => {
    const w = window.innerWidth;
    const root = document.documentElement;
    const narrow = w < FULL_W;
    const zoom = (have: number, need: number) => String(Math.round(Math.max(MIN_ZOOM, Math.min(1, have / need)) * 1000) / 1000);
    root.toggleAttribute('data-narrow', narrow);
    root.style.setProperty('--win-zoom', narrow ? zoom(w - 16, WINDOW_W) : '1');
    root.style.setProperty('--hud-zoom', zoom(w, HUD_W));
  };
  apply();
  window.addEventListener('resize', apply);
}
