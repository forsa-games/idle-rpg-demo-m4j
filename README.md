# Idle Roguelike — Protótipo jogável

Vite + React + TypeScript + Tailwind v4 + Zustand + Three.js.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + build
npm run sim mage   # simulação headless do Ato 1 (balanceamento): swordsman | mage | archer
```

## Arquitetura

```
src/
  types.ts          # TODA a arquitetura de dados (save, slots, raridades, classes, runtime)
  data/             # dados estáticos: classes, itens/afixos, monstros, constantes e tabelas de drop
  engine/           # simulação pura TS (sem React/Three)
    GameEngine.ts   #   loop de passo fixo, combate, spawns, checkpoints, ações (equip/salvage/craft/upgrade/ascend)
    items.ts        #   geração de itens, regra anti-gamba de raridade, custos
    stats.ts        #   cálculo de atributos, score de item, mitigação
    save.ts         #   save/load localStorage
  state/gameStore.ts# Zustand: ponte engine <-> UI (snapshot ~10x/s) + loop rAF + autosave (5s)
  renderer/         # Three.js: um canvas, OrthographicCamera (2D) <-> PerspectiveCamera (2.5D)
    pixel.ts        #   utilitários de pixel art procedural (canvas -> textura Nearest, contorno automático)
    textures.ts     #   chão, trilhas, paredes, fachadas, telhados, céu, montanhas (parallax)
    sprites.ts      #   personagens com skins, NPCs, monstros, props e FX (troque aqui pela arte final)
    world.ts        #   cenário: Vila Aurora, floresta por biomas, obeliscos de checkpoint, arena do boss
  ui/               # React: HUD, painéis (Equip, Mochila, Forja, Classe, Config), modal de checkpoints
scripts/sim.ts      # roda o Ato inteiro sem navegador e imprime tempos/mortes/níveis
```

Fluxo: **UI → `dispatch(e => e.acao())` → engine muta estado → snapshot → UI**.  
O renderer lê `engine.run` direto a cada frame (sem passar pelo React).

## Visual
Toda a arte é pixel art gerada em código (sem arquivos de imagem), o que permite publicar como página única.
Personagens/monstros são sprites "billboard" e funcionam igual no 2D e no 2.5D; casas e chão são 3D texturizados.
Para a arte final, substitua as funções de `renderer/sprites.ts`/`textures.ts` por spritesheets mantendo a mesma interface.

## Controles
- **1x / 5x**, **VIP** e **Reiniciar** no HUD (topo).
- **VISÃO 2D / 2.5D** no topo (também em Config e na tecla **V**).
- Aba **Skins**: 3 skins por classe (grátis / alcançar 60% / derrotar o Boss).
- **Config → Debug**: +1 nível, +gold/materiais, trocar classe base.

## Atos
Definidos em `src/data/acts.ts` (monstros, chefe, faixa de nível, multiplicador de dificuldade, tabelas de drop e tema visual).
- **Ato I — Bosque Sombrio** (Nv 1–10) · chefe Guardião do Bosque
- **Ato II — Pântano Maldito** (Nv 11–20) · chefe Lich do Pântano · desbloqueia ao vencer o Ato I
- **Ato III — Picos Gélidos** (Nv 21–32) · chefe Colosso de Gelo · desbloqueia ao vencer o Ato II
Cada ato começa na sua cidade/acampamento, tem checkpoints próprios e drops melhores. Chefes ficam **enfurecidos** após 120 s.
Para criar um Ato IV: adicione um objeto em `ACTS` (e, se quiser, monstros novos em `data/monsters.ts` + arte em `renderer/sprites.ts`).

## Regras implementadas
- Cada ato é contínuo 0–100% (~5 min a 1x), Boss em 100%; o ato só conclui matando o Boss.
- Checkpoints 20/40/60/80% grátis ao alcançar; ao morrer/reiniciar escolhe 0% ou checkpoint.
- 3 classes base + 1 ascensão (nível 8), 2 skills auto-cast + 1 passiva cada.
- 11 slots; raridades normal → legendary; **sem fusão**.
- Drop: 0–79% só normal/common; 80%+ libera rare 5% (epic 0,3%, legendary 0,05%); Boss dropa 3 itens (rare 70 / epic 25 / legendary 5).
- Salvage (item → material da mesma raridade), Craft (5 mat X → item X aleatório), Upgrade (+1 com Gold + mat da mesma raridade, máx +10).
- VIP: +20% XP e Gold. Save automático em localStorage.
