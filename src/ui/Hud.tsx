import { OFFLINE_STAMINA_CAP } from '../data/constants';
import { fmtDur } from './OfflineModal';
import { CLASSES } from '../data/classes';
import { actDef, actProgress, shownRange } from '../data/acts';
import { RARITY_INFO } from '../data/constants';
import { DEFAULT_SKIN } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import { CHECKPOINTS, RARITIES } from '../types';
import { Bar, Gem } from './common';

export function Hud() {
  return (
    <>
      <PlayerFrame />
      <Controls />
      <JourneyBar />
      <Resources />
    </>
  );
}

/** Retrato + nível + vida + xp (canto superior esquerdo). */
function PlayerFrame() {
  const snap = useGame((s) => s.snap)!;
  const { save } = snap;
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const portrait = characterPreviewURL(save.classId, skin, activeCosmetic(save.wings, save)?.id ?? null);
  return (
    <div className="absolute top-3 left-3 g-panel g-panel-gold flex items-center gap-3 p-2.5 pr-4 g-anim-in" style={{ width: 330 }}>
      <div className="relative shrink-0">
        <div className="w-[78px] h-[78px] rounded-xl border-[3px] border-[#0d0912] overflow-hidden flex items-end justify-center"
          style={{ background: `radial-gradient(circle at 50% 40%, ${cls.color}55, #140d1c 75%)`, boxShadow: 'inset 0 0 0 2px #f5c451' }}>
          <img src={portrait} alt="" className="pixelated w-[150px] max-w-none" />
        </div>
        <div className="absolute -bottom-2 -left-2 w-9 h-9 rounded-full flex items-center justify-center font-bold text-[15px] text-amber-950 border-[3px] border-[#0d0912]"
          style={{ background: 'linear-gradient(#ffe08a,#d4931c)', boxShadow: '0 2px 0 #0d0912' }}>
          {save.level}
        </div>
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <span className="font-bold text-[18px] g-shadow-text" style={{ color: cls.color }}>{cls.name}</span>
          <span className="g-label">{cls.tier === 0 ? 'Classe base' : `Ascensão ${'I'.repeat(cls.tier)}`}</span>
        </div>
        <Bar value={snap.hp} max={snap.maxHp} from="#ff6b6b" to="#a3121c" h={22} label={`❤ ${Math.ceil(snap.hp)} / ${snap.maxHp}`} />
        <Bar value={save.xp} max={snap.xpToNext} from="#d8a6ff" to="#6d28d9" h={12} label={<span className="text-[9px]">XP {Math.floor((save.xp / snap.xpToNext) * 100)}%</span>} />
      </div>
    </div>
  );
}

/** Barra de jornada do Ato: cidade → checkpoints → boss. */
function JourneyBar() {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const { save } = snap;
  const act = actDef(save.currentAct, snap.biome);
  const ap = actProgress(save);
  return (
    <div onClick={() => dispatch((e) => e.requestRestart())} title="Clique para viajar (escolher checkpoint) — tecla M"
      className="absolute top-3 left-1/2 -translate-x-1/2 g-panel px-5 pt-2 pb-3 g-anim-in cursor-pointer hover:brightness-110 transition-[filter]" style={{ width: 'clamp(340px, calc(100vw - 900px), 560px)' }}>
      <div className="flex items-center justify-between mb-2">
        <span className="g-title text-[16px] truncate">{act.name} <span className="text-[11px] text-cyan-300 font-bold align-middle">🗺️ viajar</span></span>
        <span className="font-bold text-[15px] g-shadow-text">{snap.progress.toFixed(1)}%</span>
      </div>
      <div className="relative h-[18px] mx-3">
        <div className="g-bar absolute inset-0">
          <div className="g-fill" style={{ width: `${snap.progress}%`, background: 'linear-gradient(90deg, #3ddc84, #e8c547 60%, #ef4444)' }} />
        </div>
        <Marker pct={0} title={act.townName}><span className="text-[18px]">🏠</span></Marker>
        {CHECKPOINTS.map((cp) => {
          const on = ap.checkpointsUnlocked.includes(cp);
          return (
            <Marker key={cp} pct={cp} title={`Checkpoint ${cp}%`}>
              <span className="block w-4 h-4 rotate-45 border-2 border-[#0d0912]"
                style={{ background: on ? 'linear-gradient(#a5f3fc,#0891b2)' : '#3f3f46', boxShadow: on ? '0 0 8px #22d3ee' : 'none' }} />
            </Marker>
          );
        })}
        <Marker pct={100} title="Boss"><span className="text-[20px]">💀</span></Marker>
        <div className="absolute -top-3 transition-[left] duration-100" style={{ left: `calc(${snap.progress}% - 6px)` }}>
          <span className="block w-0 h-0 border-x-[6px] border-x-transparent border-t-[8px] border-t-white drop-shadow" />
        </div>
      </div>
      <div className="flex justify-between text-[11px] text-[#b9a6cc] mt-2 px-1">
        <span>Nv. monstros {shownRange(act)[0]}–{shownRange(act)[1]} · Recorde {ap.bestProgress}%</span>
        {ap.cleared ? <span className="text-amber-300 font-bold">✔ Concluído ×{ap.clears}</span> : <span>Derrote o Boss em 100%</span>}
      </div>
    </div>
  );
}

function Marker({ pct, title, children }: { pct: number; title: string; children: React.ReactNode }) {
  return (
    <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center" style={{ left: `${pct}%` }} title={title}>
      {children}
    </div>
  );
}

/** Ouro + materiais (canto superior direito). */
function Resources() {
  const save = useGame((s) => s.snap!.save);
  return (
    <div className="absolute top-3 right-3 g-panel flex items-center gap-2 px-3 py-2 g-anim-in">
      <span className="g-chip text-[17px] text-amber-300">
        <span className="w-6 h-6 rounded-full flex items-center justify-center text-[13px] border-2 border-[#0d0912]" style={{ background: 'linear-gradient(#ffe08a,#d4931c)' }}>🪙</span>
        {save.gold.toLocaleString('pt-BR')}
      </span>
      {RARITIES.map((r) => (
        <span key={r} className="g-chip text-[13px] pl-2" title={`Material ${RARITY_INFO[r].label}`}>
          <Gem color={RARITY_INFO[r].color} /> {save.materials[r]}
        </span>
      ))}
    </div>
  );
}

/** Aviso enquanto o jogo recupera o tempo em que a aba ficou em segundo plano. */
function CatchUpLine() {
  const left = useGame((s) => s.catchUp);
  if (left <= 0) return null;
  return (
    <div className="-mt-1 g-inset px-2 py-1 text-[12px] font-bold text-emerald-300 whitespace-nowrap">
      ⏩ Recuperando o tempo em segundo plano… faltam {fmtDur(left)}
    </div>
  );
}

/** Stamina offline: cada hora com o jogo aberto guarda 1 h de progresso para quando sair (máx. 12 h). */
function StaminaLine() {
  const st = useGame((s) => s.snap!.save.offline?.stamina ?? 0);
  const pct = (st / OFFLINE_STAMINA_CAP) * 100;
  return (
    <div className="-mt-1 g-inset px-2 py-1 flex items-center gap-2 text-[12px] font-bold text-[#d8c9e8] whitespace-nowrap"
      title="Stamina offline: cada hora com o jogo aberto guarda 1 hora de progresso para quando você fechar (máx. 12 h)">
      <span>🔋 Offline</span>
      <div className="g-bar h-2 flex-1 min-w-[60px]"><div className="g-fill" style={{ width: `${pct}%`, background: 'linear-gradient(#7dd3fc,#0369a1)', transition: 'none' }} /></div>
      <span className="text-sky-200">{fmtDur(st)}</span>
    </div>
  );
}

/** Resumo do modo idle (clique abre a tela de Viajar). */
function RouteLine() {
  const settings = useGame((s) => s.snap!.save.settings);
  const dispatch = useGame((s) => s.dispatch);
  const idle = settings.idle ?? { onBoss: 'advance', onDeath: 'actStart' };
  return (
    <button onClick={() => dispatch((e) => e.requestRestart())} title="Mudar na tela de Viajar"
      className="-mt-1 g-inset px-2 py-1 text-[12px] font-bold text-[#d8c9e8] flex items-center gap-2 whitespace-nowrap hover:brightness-125">
      <span>👑 {idle.onBoss === 'advance' ? '♾ Avançar atos' : '🔁 Farmar ato'}</span>
      <span className="text-[#7d6a92]">·</span>
      <span>💀 {idle.onDeath === 'checkpoint' ? '↩ Último checkpoint' : '🏠 Início do ato'}</span>
    </button>
  );
}

/** Controles grandes: câmera 2D/2.5D, velocidade, VIP, reiniciar (abaixo do retrato). */
function Controls() {
  const settings = useGame((s) => s.snap!.save.settings);
  const dispatch = useGame((s) => s.dispatch);
  const { speed, vip, viewMode, autoRun } = settings;
  return (
    <div className="absolute left-3 top-[122px] g-panel p-2.5 flex flex-col gap-2 g-anim-in" style={{ width: 330 }}>
      <button className={`g-btn g-lg flex items-center justify-center gap-2 ${autoRun ? 'g-green' : 'g-dark'}`}
        title="Modo idle: ao morrer ou vencer, recomeça sozinho (do checkpoint mais longe / próximo ato)"
        onClick={() => dispatch((e) => e.setSettings({ autoRun: !autoRun }))}>
        <span className={autoRun ? 'inline-block animate-spin [animation-duration:3s]' : ''}>♾</span>
        Correr sem parar: {autoRun ? 'ON' : 'OFF'}
      </button>
      <RouteLine />
      <StaminaLine />
      <CatchUpLine />
      <div className="flex items-center rounded-[11px] border-[3px] border-[#0d0912] bg-[#0b2a33] p-1 shadow-[0_3px_0_#0d0912]" title="Alternar câmera (tecla V)">
        <span className="px-2 text-[12px] font-bold text-cyan-200 uppercase tracking-wider whitespace-nowrap">🎥 Visão</span>
        {(['2d', '2.5d'] as const).map((m) => (
          <button key={m} onClick={() => dispatch((e) => e.setSettings({ viewMode: m }))}
            className={`flex-1 py-1.5 rounded-lg text-[17px] font-bold transition-colors ${viewMode === m ? 'bg-gradient-to-b from-cyan-200 to-cyan-500 text-cyan-950 shadow-[inset_0_2px_0_rgba(255,255,255,.6),0_2px_0_#0d0912]' : 'text-cyan-200 hover:bg-cyan-900/60'}`}>
            {m.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className={`g-btn flex-1 ${speed === 5 ? 'g-gold' : 'g-dark'}`} title="Velocidade (debug)"
          onClick={() => dispatch((e) => e.setSettings({ speed: speed === 5 ? 1 : 5 }))}>
          ⏩ {speed}x
        </button>
        <button className={`g-btn flex-1 ${vip ? 'g-gold' : 'g-dark'}`} title="VIP de teste: +20% XP e +20% Gold"
          onClick={() => dispatch((e) => e.setSettings({ vip: !vip }))}>
          👑 VIP {vip ? 'ON' : 'OFF'}
        </button>
        <button className="g-btn g-blue flex-1" title="Viajar para qualquer ponto já alcançado (tecla M)" onClick={() => dispatch((e) => e.requestRestart())}>🗺️ Viajar</button>
      </div>
    </div>
  );
}

export function BossBar() {
  const boss = useGame((s) => s.snap?.boss);
  if (!boss) return null;
  return (
    <div className="absolute top-[118px] left-1/2 -translate-x-1/2 g-panel g-panel-gold px-4 py-2.5 g-anim-in" style={{ width: 480 }}>
      <div className="text-center font-bold text-[18px] text-rose-300 g-shadow-text mb-1.5">💀 {boss.name}</div>
      <Bar value={boss.hp} max={boss.maxHp} from="#ff5d7a" to="#7f0d24" h={22} label={`${Math.ceil(boss.hp)} / ${Math.ceil(boss.maxHp)}`} />
    </div>
  );
}

export function SkillBar() {
  const snap = useGame((s) => s.snap)!;
  const cls = CLASSES[snap.save.classId];
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 g-panel flex items-end gap-3 px-4 pt-2 pb-2.5">
      {cls.skills.map((sk, i) => {
        const cd = Math.max(0, snap.skillCds[i]);
        const ready = cd <= 0;
        const pct = (cd / sk.cooldown) * 100;
        return (
          <div key={sk.id} className="flex flex-col items-center gap-1 w-[92px]" title={sk.description}>
            <div className={`g-slot ${ready ? 'glow' : ''}`} style={{ width: 60, height: 60, ['--rc' as string]: sk.color }}>
              <span className="text-[28px]" style={{ filter: 'drop-shadow(0 2px 0 #000)' }}>{SKILL_ICON[sk.kind]}</span>
              {!ready && (
                <div className="absolute inset-0 rounded-[7px] flex items-center justify-center font-bold text-[17px] g-shadow-text"
                  style={{ background: `conic-gradient(rgba(5,3,8,.72) ${pct}%, transparent 0)` }}>
                  {cd.toFixed(1)}
                </div>
              )}
              <span className="absolute -top-2 -left-2 w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center bg-[#2e2040] border-2 border-[#0d0912]">{i + 1}</span>
            </div>
            <div className="text-[12px] font-bold text-center leading-tight g-shadow-text truncate w-full" style={{ color: sk.color }}>{sk.name}</div>
          </div>
        );
      })}
      <div className="w-px self-stretch bg-[#7a5a9e66] mx-1" />
      <div className="flex flex-col items-center gap-1 w-[92px]" title={cls.passive.description}>
        <div className="g-slot" style={{ width: 52, height: 52, borderRadius: 999, ['--rc' as string]: '#f5c451' }}>
          <span className="text-[24px]">🌟</span>
        </div>
        <div className="text-[12px] font-bold text-center leading-tight text-amber-200 g-shadow-text truncate w-full">{cls.passive.name}</div>
      </div>
      <div className="absolute -top-3 left-4 g-label bg-[#1d1428] px-2 rounded border-2 border-[#0d0912]">auto-cast</div>
    </div>
  );
}

const SKILL_ICON = { strike: '💥', aoe: '🌀', buff: '🔥' } as const;

const NO_LOG: never[] = [];
export function LootLog() {
  const log = useGame((s) => s.snap?.log ?? NO_LOG);
  return (
    <div className="absolute bottom-3 left-3 w-80 flex flex-col gap-1 pointer-events-none">
      {log.map((l, i) => (
        <div key={l.id} className="text-[13px] font-bold px-3 py-1 rounded-lg border-2 border-[#0d0912] g-shadow-text g-anim-in"
          style={{ color: l.color, background: 'linear-gradient(90deg, rgba(20,13,28,.9), rgba(20,13,28,.55))', boxShadow: `inset 3px 0 0 ${l.color}`, opacity: 0.45 + (i / Math.max(1, log.length - 1)) * 0.55 }}>
          {l.text}
        </div>
      ))}
    </div>
  );
}
