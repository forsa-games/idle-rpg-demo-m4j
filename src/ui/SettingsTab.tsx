import { useState } from 'react';
import { ACTS, actDef, checkpointCost, isPointUnlocked } from '../data/acts';
import { BASE_CLASSES, CLASSES } from '../data/classes';
import { useGame } from '../state/gameStore';
import { CHECKPOINTS } from '../types';
import type { StartPoint } from '../types';
import { SectionTitle } from './common';

export function SettingsTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const wipe = useGame((s) => s.wipeSave);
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

      <SectionTitle>Modo idle (correr sem parar)</SectionTitle>
      {([
        ['autoRun', '♾ Voltar sozinho ao morrer/terminar o mapa'],
        ['autoEquipOnRestart', '✨ Auto-equipar melhores itens a cada volta'],
      ] as const).map(([k, label]) => (
        <button key={k} className="g-inset flex items-center justify-between px-3 py-2 text-left text-[14px] hover:brightness-125"
          onClick={() => dispatch((e) => e.setSettings({ [k]: !save.settings[k] }))}>
          <span>{label}</span>
          <span className={`w-11 h-6 rounded-full border-2 border-[#0d0912] relative transition-colors ${save.settings[k] ? 'bg-emerald-500' : 'bg-[#3b2d4a]'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${save.settings[k] ? 'left-5' : 'left-0.5'}`} />
          </span>
        </button>
      ))}
      <RespawnPicker />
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
        {[['⚔️ Abates', save.stats.kills], ['💀 Mortes', save.stats.deaths], ['🎁 Itens', save.stats.itemsLooted], ...ACTS.map((a) => [`🏆 ${a.short}`, `${save.acts[a.id]?.clears ?? 0}x`])].map(([k, v]) => (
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
          <button className="g-btn g-red w-full" onClick={() => setConfirmWipe(true)}>🗑 Apagar save</button>
        )}
      </div>
    </div>
  );
}

/** Escolha do ponto de retorno (também dá para definir pela ⭐ na tela de reinício). */
function RespawnPicker() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const r = save.settings.respawn ?? { actId: 1, start: 0 };
  const options = ACTS.flatMap((a) => ([0, ...CHECKPOINTS] as StartPoint[])
    .filter((p) => isPointUnlocked(save, a.id, p))
    .map((p) => ({ key: `${a.id}:${p}`, actId: a.id, start: p, label: `${a.short} · ${p === 0 ? 'Início' : `${p}%`}`, cost: checkpointCost(a, p) })));
  const cur = checkpointCost(actDef(r.actId), r.start);
  return (
    <div className="g-inset px-3 py-2 flex items-center gap-2 text-[14px]">
      <span className="whitespace-nowrap">⭐ Ponto de retorno</span>
      <select value={`${r.actId}:${r.start}`}
        onChange={(e) => { const [a, p] = e.target.value.split(':').map(Number); dispatch((en) => en.setRespawn(a, p as StartPoint)); }}
        className="flex-1 bg-[#1a1225] border-2 border-[#0d0912] rounded-lg px-2 py-1 text-white outline-none">
        {options.map((o) => <option key={o.key} value={o.key}>{o.label} {o.cost ? `— 🪙 ${o.cost.toLocaleString('pt-BR')}` : '— grátis'}</option>)}
      </select>
      <span className={`text-[12px] whitespace-nowrap ${save.gold >= cur ? 'text-amber-200' : 'text-red-300'}`}>{cur ? `🪙 ${cur.toLocaleString('pt-BR')}` : 'grátis'}</span>
    </div>
  );
}
