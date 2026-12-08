import { useState } from 'react';
import { actDef, maxUnlockedAct } from '../data/acts';
import { BASE_CLASSES, CLASSES } from '../data/classes';
import { GAME_MODES, MODES } from '../data/modes';
import { useGame } from '../state/gameStore';
import { SectionTitle } from './common';

export function SettingsTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const wipe = useGame((s) => s.wipeSave);
  const mode = useGame((s) => s.mode);
  const switchMode = useGame((s) => s.switchMode);
  const { viewMode } = save.settings;
  const [confirmWipe, setConfirmWipe] = useState(false); // confirmação na própria página (confirm() é bloqueado em iframes)

  return (
    <div className="flex flex-col gap-2">
      <SectionTitle>Câmera</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {(['2d', '2.5d'] as const).map((m) => (
          <button key={m} className={`g-btn g-lg ${viewMode === m ? 'g-cyan' : 'g-dark'}`} onClick={() => dispatch((e) => e.setSettings({ viewMode: m }))}>
            {m === '2d' ? '2D' : '2.5D'}
            <div className="text-[11px] font-normal opacity-80">{m === '2d' ? 'Ortográfica (lado)' : 'Perspectiva'}</div>
          </button>
        ))}
      </div>
      <p className="text-[12px] text-[#b9a6cc]">Atalhos: <b>V</b> câmera · <b>M</b> viajar · <b>E P I F C K O</b> menus · <b>Esc</b> fecha.</p>

      <SectionTitle>Modo de jogo</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {GAME_MODES.map((m) => (
          <button key={m} className={`g-btn ${mode === m ? 'g-gold' : 'g-dark'} flex flex-col items-center leading-tight`}
            onClick={() => mode !== m && switchMode(m)}>
            <span>{MODES[m].icon} {MODES[m].name}{mode === m ? ' ✔' : ''}</span>
            <span className="text-[10px] font-normal opacity-80">{MODES[m].xpMult}x XP/ouro · Nv máx {Number.isFinite(MODES[m].levelCap) ? MODES[m].levelCap : '∞'}</span>
          </button>
        ))}
      </div>
      <p className="text-[11px] text-[#9d8ab3]">Cada modo tem o seu próprio save: trocar não apaga nada, só guarda este e abre o outro.</p>

      <SectionTitle>Modo idle (correr sem parar)</SectionTitle>
      {([
        ['autoRun', '♾ Correr sem parar (segue a rota automática)'],
        ['autoEquipOnRestart', '✨ Auto-equipar melhores itens a cada volta'],
        ['autoEquipAlways', '🛡 Sempre auto-equipar (na hora em que um item melhor aparece)'],
      ] as const).map(([k, label]) => (
        <button key={k} className="g-inset flex items-center justify-between px-3 py-2 text-left text-[14px] hover:brightness-125"
          onClick={() => dispatch((e) => e.setSettings({ [k]: !save.settings[k] }))}>
          <span>{label}</span>
          <span className={`w-11 h-6 rounded-full border-2 border-[#0d0912] relative transition-colors ${save.settings[k] ? 'bg-emerald-500' : 'bg-[#3b2d4a]'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${save.settings[k] ? 'left-5' : 'left-0.5'}`} />
          </span>
        </button>
      ))}
      <p className="text-[11px] text-[#9d8ab3]">Ao morrer ou terminar o mapa você volta ao <b>Ato I (grátis)</b>. Com um ponto de retorno definido, o jogo paga e leva você até ele; se faltar ouro, volta ao Ato I.</p>

      <SectionTitle>Debug (teste)</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <button className="g-btn g-blue" onClick={() => dispatch((e) => e.debugLevelUp())}>⬆ +1 Nível</button>
        <button className="g-btn g-blue" onClick={() => dispatch((e) => e.debugResources())}>🪙 +Gold / Materiais</button>
        <button className="g-btn g-blue col-span-2" onClick={() => dispatch((e) => e.debugUnlockSkins())}>✨ Liberar todos os visuais</button>
        <button className="g-btn g-blue col-span-2" onClick={() => dispatch((e) => e.debugUnlockActs())}>🗺️ Liberar todos os atos</button>
      </div>
      <div className="g-label mt-1">Trocar classe base</div>
      <div className="grid grid-cols-3 gap-2">
        {BASE_CLASSES.map((c) => (
          <button key={c} className="g-btn g-dark g-sm" style={{ color: CLASSES[c].color }} onClick={() => dispatch((e) => e.debugChangeClass(c))}>{CLASSES[c].name}</button>
        ))}
      </div>

      <SectionTitle>Estatísticas</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 text-[13px]">
        {[['⚔️ Abates', save.stats.kills], ['💀 Mortes', save.stats.deaths], ['🎁 Itens', save.stats.itemsLooted], ['🏆 Maior ato', actDef(maxUnlockedAct(save)).short], ['👑 Chefes vencidos', Object.values(save.acts).reduce((t, p) => t + p.clears, 0)]].map(([k, v]) => (
          <div key={k} className="g-inset flex justify-between px-2.5 py-1.5"><span className="text-[#b9a6cc]">{k}</span><b>{v}</b></div>
        ))}
      </div>

      <div className="mt-3">
        {confirmWipe ? (
          <div className="flex gap-2">
            <button className="g-btn g-red flex-1" onClick={wipe}>Sim, apagar tudo</button>
            <button className="g-btn g-dark flex-1" onClick={() => setConfirmWipe(false)}>Cancelar</button>
          </div>
        ) : (
          <button className="g-btn g-red w-full" onClick={() => setConfirmWipe(true)}>🗑 Apagar save do modo {MODES[mode].name}</button>
        )}
      </div>
    </div>
  );
}
