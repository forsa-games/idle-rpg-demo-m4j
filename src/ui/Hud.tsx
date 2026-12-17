// HUD flutuante sobre a cena (objective.png / objective2.png):
// card do jogador + sessão à esquerda, jornada no centro, recursos à direita, habilidades embaixo.
import { create } from 'zustand';
import { infoTip, tipIf } from './Tooltip';
import { ArtIcon, PassiveIcon, SkillIcon } from './artIcons';
import { CLASSES } from '../data/classes';
import { GRIT_PER, OFFLINE_CAP_SECS, OFFLINE_RATE_VIP, OFFLINE_RATE_WINDOW, offlineRate } from '../data/constants';
import { actDef, powerRisk, recommendedBoss, recommendedStage } from '../data/acts';
import { BIOME_BY_ID } from '../data/biomes';
import { actFirstStage, diffColor, diffName, roman, stageCleared, stageInfo, stageLabel, STAGES_PER_ACT } from '../data/stages';
import { RARITY_INFO } from '../data/constants';
import { PROMO_TIME, PROMOTIONS } from '../data/promotions';
import { DAILY_BOSSES, DAILY_TIME } from '../data/dailyBosses';
import { WB_TIME, wbBossOf } from '../data/worldBoss';
import { DEFAULT_SKIN } from '../data/skins';
import { activeCosmetic } from '../engine/GameEngine';
import { characterPreviewURL } from '../renderer/sprites';
import { useGame } from '../state/gameStore';
import { RARITIES } from '../types';
import { Bar } from './common';

import { fmtExact, fmtNum } from './format';
import { CoinArt, GemArt, Icon } from './icons';
import { fmtDur } from './OfflineModal';

/** Poder curto (compat): 12.345 · 1,2 mi · 3,4 bi · 5,6 tri */
export const fmtPower = (n: number) => fmtNum(n);

// =====================================================================
//  Topo (flutua sobre a cena, como em objective.png / objective2.png)
// =====================================================================
/** Card do jogador: retrato emoldurado com Lv, NOME do personagem, ⚡ Poder, HP e XP. */
export function PlayerCard({ compact = false }: { compact?: boolean }) {
  const snap = useGame((s) => s.snap)!;
  const { save } = snap;
  const cls = CLASSES[save.classId];
  const skin = save.skins[cls.base] ?? DEFAULT_SKIN[cls.base];
  const portrait = characterPreviewURL(save.classId, skin, activeCosmetic(save.wings, save)?.id ?? null);
  const name = save.profile?.nickname || 'Herói';
  return (
    <div className={`ui-frame flex items-center gap-3 pl-2 pr-3 py-2 ${compact ? 'w-[236px]' : 'w-[290px]'} pointer-events-auto`} {...infoTip(name, [`${cls.name} · Nv ${save.level}`], cls.color)}>
      <div className="relative shrink-0">
        <div className="w-[62px] h-[62px] rounded-md overflow-hidden flex items-start justify-center border-[1.5px] border-[rgba(242,195,91,.8)]"
          style={{ background: `radial-gradient(circle at 50% 35%, ${cls.color}66, #1a1326 78%)` }}>
          <img src={portrait} alt="" className="shrink-0 max-w-none" style={{ width: 150, marginTop: -26 }} />
        </div>
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 h-[18px] rounded-md text-[11px] font-black flex items-center whitespace-nowrap text-[#f2c35b] bg-[#120d1a] border border-[rgba(242,195,91,.8)]">Lv {save.level}</span>
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-black text-[15px] truncate leading-tight">{name}</span>
          {(save.grit ?? 0) > 0 && (
            <span className="text-[10.5px] font-black text-rose-300 whitespace-nowrap"
              {...infoTip(`Determinação +${Math.round(save.grit! * GRIT_PER * 100)}%`, ['Ataque e Vida extras por ter caído sem avançar.', 'Zera ao vencer uma fase nova.'], '#fca5a5')}>
              ▲{Math.round(save.grit! * GRIT_PER * 100)}%
            </span>
          )}
          <PowerChip />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-black text-[var(--ui-dim)] w-[16px]">HP</span>
          <div className="flex-1"><Bar value={snap.hp} max={snap.maxHp} from="#5ee86a" to="#1f9d3a" h={9} /></div>
        </div>
        <div className="flex items-center gap-1.5" {...infoTip('Experiência', [`${fmtExact(save.xp)} / ${fmtExact(snap.xpToNext)} para o Nv ${save.level + 1}`], '#a78bfa')}>
          <span className="text-[10px] font-black text-[var(--ui-dim)] w-[16px]">XP</span>
          <div className="flex-1"><Bar value={save.xp} max={snap.xpToNext} from="#6aa8ff" to="#3554d1" h={7} /></div>
        </div>
      </div>
    </div>
  );
}

/** Poder atual (cor = risco da fase atual). */
function PowerChip() {
  const snap = useGame((s) => s.snap)!;
  const act = actDef(snap.save.currentAct, snap.biome);
  const rec = recommendedStage(act, CLASSES[snap.save.classId].base);
  const rk = powerRisk(snap.power, rec);
  return (
    <span className="flex items-center gap-1 text-[13px] font-black tabular-nums text-[var(--ui-gold)]"
      {...infoTip('Poder', [`Seu: ${fmtExact(snap.power)}`, `Recomendado nesta fase: ${fmtExact(rec)}`, `${Math.round(rk.ratio * 100)}% · ${rk.label}`], rk.color)}>
      <Icon name="bolt" size={14} />{fmtNum(snap.power)}
    </span>
  );
}

/** Jornada: dificuldade · ato — cenário, fase atual, ⚡ atual / recomendado, Viajar e as 10 fases do ato (a 10ª é o chefe). */
export function Journey({ compact = false }: { compact?: boolean }) {
  const snap = useGame((s) => s.snap)!;
  const dispatch = useGame((s) => s.dispatch);
  const { save } = snap;
  const act = actDef(save.currentAct, snap.biome);
  const base = CLASSES[save.classId].base;
  const rec = recommendedStage(act, base);
  const rk = powerRisk(snap.power, rec);
  const bossRec = recommendedBoss(act, base);
  const first = actFirstStage(stageInfo(act.id).globalAct);
  const stages = Array.from({ length: STAGES_PER_ACT }, (_, i) => first + i);
  const fill = ((act.stage - 1) + Math.min(1, snap.progress / 100)) / (STAGES_PER_ACT - 1);
  return (
    <div className={`ui-frame ${compact ? 'w-[280px]' : 'w-[360px]'} px-4 pt-2.5 pb-3 flex flex-col gap-2 pointer-events-auto`}>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="font-black text-[15px] leading-tight truncate">
            <span style={{ color: diffColor(act.diff) }}>{diffName(act.diff)}</span> · Ato {roman(act.actNo)} — {BIOME_BY_ID[act.biome].name}
          </div>
          <div className="flex items-center gap-1.5 text-[12px] font-bold tabular-nums mt-0.5" {...infoTip(`${Math.round(rk.ratio * 100)}% · ${rk.label}`, [`Seu Poder: ${fmtExact(snap.power)}`, `Recomendado (fase inteira): ${fmtExact(rec)}`, `Só o chefe: ${fmtExact(bossRec)}`, '100% ≈ luta equilibrada'], rk.color)}>
            <span className="text-[var(--ui-dim)]">{act.isActBoss ? 'Chefe do ato' : `Fase ${act.stage}/10`}</span>
            <Icon name="bolt" size={13} className="text-[var(--ui-gold)]" />
            <span style={{ color: rk.color }}>{fmtNum(snap.power)}</span>
            <span className="text-[var(--ui-dim)]">/ {fmtNum(rec)}</span>
          </div>
        </div>
        <button className="ui-btn ui-btn-gold ui-btn-sm !px-4 !py-1.5 !text-[13px]" onClick={() => dispatch((e) => e.requestRestart())} {...infoTip('Viajar', ['Escolher dificuldade, ato e fase.', 'Atalho: M'])}>Viajar</button>
      </div>
      <div className="relative h-[12px] mx-1.5">
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[3px] rounded bg-[#3a3049]" />
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-[3px] rounded" style={{ width: `${Math.min(100, fill * 100)}%`, background: 'linear-gradient(90deg,#d79a2b,#ffe3a1)' }} />
        {stages.map((g, i) => {
          const done = stageCleared(save, g);
          const left = `${(i / (STAGES_PER_ACT - 1)) * 100}%`;
          const cur = g === act.id;
          const st = actDef(g);
          if (i === STAGES_PER_ACT - 1) {
            return <span key={g} className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2" style={{ left, color: done ? 'var(--ui-gold)' : '#f06b6b' }}
              {...infoTip(`${stageLabel(g)}`, ['Chefe do ato', `Recomendado: ⚡ ${fmtNum(recommendedStage(st, base))}`, done ? `Vencido ×${save.acts[g]?.clears ?? 0}` : 'Ainda não vencido'], '#f06b6b')}><ArtIcon name="skull" size={cur ? 22 : 19} /></span>;
          }
          return <span key={g} className={`ui-diamond absolute top-1/2 ${done || cur ? 'on' : ''}`}
            style={{ left, marginLeft: -5.5, marginTop: -5.5, outline: cur ? '2px solid #fff' : undefined, outlineOffset: 1 }}
            {...infoTip(stageLabel(g), [`Recomendado: ⚡ ${fmtNum(recommendedStage(st, base))}`, done ? '✓ Vencida' : cur ? 'Fase atual' : 'Ainda não vencida'])} />;
        })}
      </div>
    </div>
  );
}

/** Recursos: ouro e as 5 gemas de raridade (valor exato no tooltip). */
export function Resources({ compact = false }: { compact?: boolean }) {
  const save = useGame((s) => s.snap!.save);
  return (
    <div className="flex items-stretch gap-2 pointer-events-auto">
      <div className="ui-frame flex items-center gap-2 px-3 py-1.5" {...infoTip('Ouro', [fmtExact(save.gold)], '#facc15')}>
        <CoinArt size={22} />
        <span className="font-black text-[15px] tabular-nums">{fmtNum(save.gold)}</span>
      </div>
      {!compact && <div className="ui-frame flex items-center gap-2.5 px-3 py-1.5">
        {RARITIES.map((r) => (
          <span key={r} className="flex items-center gap-1 text-[13px] font-black tabular-nums" {...infoTip(`Material ${RARITY_INFO[r].label}`, [fmtExact(save.materials[r])], RARITY_INFO[r].color)}>
            <GemArt color={RARITY_INFO[r].color} size={17} />{fmtNum(save.materials[r])}
          </span>
        ))}
      </div>}
    </div>
  );
}

// =====================================================================
//  Dentro da arena
// =====================================================================
/** Faixa do topo da arena: chefe (vida) e/ou arena cronometrada (xN, dano, tempo). */
export function BossBar() {
  const boss = useGame((s) => s.snap?.boss);
  const arena = useGame((s) => s.snap?.arena);
  if (!boss && !arena) return null;
  return (
    <div className="ui-frame px-3 py-2 w-[360px] flex flex-col gap-1.5 ui-anim-in pointer-events-auto">
      <ArenaLine />
      {boss && (
        <>
          <div className="flex items-center justify-between text-[13px] font-black"><span className="flex items-center gap-1.5 text-rose-300"><Icon name="skull" size={14} />{boss.name}</span><span className="text-[11px] text-[var(--ui-dim)] tabular-nums">{fmtNum(Math.max(0, boss.hp))} / {fmtNum(boss.maxHp)}</span></div>
          <Bar value={boss.hp} max={boss.maxHp} from="#fb7185" to="#9f1239" h={10} />
        </>
      )}
    </div>
  );
}

function ArenaLine() {
  const arena = useGame((s) => s.snap!.arena);
  const week = useGame((s) => s.snap!.save.worldBoss.week);
  if (!arena) return null;
  const total = arena.kind === 'promo' ? PROMO_TIME : arena.kind === 'world' ? WB_TIME : DAILY_TIME;
  const info = arena.kind === 'promo' ? (() => { const p = PROMOTIONS[(arena.rank ?? 1) - 1]; return { color: p.color, title: `Promoção · ${p.name}` }; })()
    : arena.kind === 'world' ? (() => { const w = wbBossOf(week); return { color: w.color, title: `World Boss · ${w.name}` }; })()
    : (() => { const d = DAILY_BOSSES[arena.kind === 'dailyGold' ? 'gold' : 'xp']; return { color: d.color, title: `Boss Diário · ${d.name}` }; })();
  const left = Math.max(0, arena.left);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-[12.5px] font-black">
        <span style={{ color: info.color }} className="truncate">{info.title}</span>
        {arena.kind !== 'promo' && <span className="px-1.5 rounded bg-[rgba(242,195,91,.15)] text-[var(--ui-gold)] tabular-nums" {...tipIf('Barra de vida atual (vida infinita)')}>x{arena.bar}</span>}
        {arena.kind !== 'promo' && <span className="text-[var(--ui-dim)] tabular-nums" {...tipIf('Dano causado')}>{fmtNum(arena.damage)}</span>}
        <span className={`ml-auto flex items-center gap-1 tabular-nums ${left < 8 ? 'text-rose-300' : 'text-[var(--ui-text)]'}`}><Icon name="clock" size={13} />{left.toFixed(1).replace('.', ',')}s</span>
      </div>
      <div className="ui-bar h-1.5"><div className="ui-fill" style={{ width: `${(left / total) * 100}%`, background: left < 8 ? '#f06b6b' : 'var(--ui-gold)', transition: 'none' }} /></div>
    </div>
  );
}

/** Controles da sessão + telemetria (canto superior esquerdo da arena). */
/** Preferências só de interface da HUD (não vão para o save): painel da sessão recolhido. */
const HUD_PREFS_KEY = 'idle-roguelike:hud';
const useHudPrefs = create<{ sessionCollapsed: boolean }>()(() => {
  try { return { sessionCollapsed: !!JSON.parse(localStorage.getItem(HUD_PREFS_KEY) ?? '{}').sessionCollapsed }; } catch { return { sessionCollapsed: false }; }
});
const saveHudPrefs = () => { try { localStorage.setItem(HUD_PREFS_KEY, JSON.stringify(useHudPrefs.getState())); } catch { /* sem armazenamento */ } };

export function SessionPanel() {
  const save = useGame((s) => s.snap!.save);
  const catchUp = useGame((s) => s.catchUp);
  const dispatch = useGame((s) => s.dispatch);
  const { viewMode, autoRun, autoEquipAlways = false } = save.settings;
  const idle = save.settings.idle ?? { onBoss: 'advance', onDeath: 'actStart' };
  const r = save.offline?.rate;
  const perMin = (v: number) => (r && r.secs > 30 ? (v / r.secs) * 60 : 0);
  // função comum (não componente): evita remontar os toggles a cada quadro (cliques perdidos)
  const toggle = ({ on, label, title, onClick, icon }: { on: boolean; label: string; title: string; onClick: () => void; icon: Parameters<typeof Icon>[0]['name'] }) => (
    <button key={label} onClick={onClick} role="switch" aria-checked={on} {...infoTip(label, [title])} className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-[12px] font-bold text-left hover:bg-white/5">
      <Icon name={icon} size={15} className={on ? 'text-[var(--ui-green)]' : 'text-[var(--ui-dim)]'} />
      <span className="flex-1">{label}</span>
      <span className={`w-7 h-4 rounded-full relative transition-colors ${on ? 'bg-[var(--ui-green)]' : 'bg-white/15'}`}><span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${on ? 'left-3.5' : 'left-0.5'}`} /></span>
    </button>
  );
  const collapsed = useHudPrefs((p) => p.sessionCollapsed);
  const setCollapsed = (v: boolean) => { useHudPrefs.setState({ sessionCollapsed: v }); saveHudPrefs(); };
  if (collapsed) {
    return (
      <button className="ui-frame-soft px-2.5 py-1.5 w-[232px] flex items-center gap-2 pointer-events-auto text-[11.5px] font-bold tabular-nums hover:brightness-125"
        onClick={() => setCollapsed(false)} aria-expanded={false} aria-label="Mostrar painel da sessão">
        <span className={`w-2 h-2 rounded-full ${autoRun ? 'bg-[var(--ui-green)]' : 'bg-white/25'}`} {...infoTip(autoRun ? 'Correndo sem parar' : 'Parado ao cair/vencer')} />
        <span className="flex items-center gap-1 text-[var(--ui-gold)]"><Icon name="coin" size={12} />{fmtNum(perMin(r?.gold ?? 0))}/min</span>
        <span className="flex items-center gap-1 text-violet-300"><Icon name="star" size={12} />{fmtNum(perMin(r?.xp ?? 0))}/min</span>
        <span className="ml-auto text-[var(--ui-dim)]">▾</span>
      </button>
    );
  }
  return (
    <div className="ui-frame-soft p-1.5 w-[232px] flex flex-col gap-0.5 pointer-events-auto">
      <button className="flex items-center gap-2 px-2 pt-0.5 pb-1 text-[10.5px] font-black uppercase tracking-wide text-[var(--ui-dim)] hover:text-[var(--ui-text)]"
        onClick={() => setCollapsed(true)} aria-expanded aria-label="Recolher painel da sessão">
        <span className="flex-1 text-left">Sessão</span><span>▴</span>
      </button>
      {toggle({ on: autoRun, icon: "loop", label: "Correr sem parar", title: "Ao morrer ou vencer, recomeça sozinho pela rota", onClick: () => dispatch((e) => e.setSettings({ autoRun: !autoRun })) })}
      {toggle({ on: autoEquipAlways, icon: "shield", label: "Auto-equipar", title: "Equipa na hora qualquer item melhor", onClick: () => dispatch((e) => e.setSettings({ autoEquipAlways: !autoEquipAlways })) })}
      <button onClick={() => dispatch((e) => e.requestRestart())} {...infoTip('Rota idle', ['O que o jogo faz sozinho ao vencer e ao cair.', 'Mude na tela Viajar (M).'])} className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11.5px] font-bold text-[var(--ui-dim)] hover:bg-white/5 text-left">
        <Icon name="map" size={15} /><span className="truncate">{idle.onBoss === 'advance' ? 'Avança fases' : 'Farma a fase'} · {idle.onDeath === 'back' ? 'ao cair, volta 1' : 'ao cair, repete'}</span>
      </button>
      <div className="flex items-center gap-1 px-2 py-1">
        <Icon name="eye" size={15} className="text-[var(--ui-dim)]" />
        <div className="ui-tabs flex-1 !p-0.5">
          {(['2d', '2.5d'] as const).map((m) => (
            <button key={m} aria-pressed={viewMode === m} className={`ui-tab !py-0.5 ${viewMode === m ? 'active' : ''}`} onClick={() => dispatch((e) => e.setSettings({ viewMode: m }))} {...infoTip(`Câmera ${m.toUpperCase()}`, ['Atalho: V'])}>{m.toUpperCase()}</button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1 px-1 pt-1 border-t border-[var(--ui-line)] text-[11px] tabular-nums" {...infoTip('Ritmo', ['Ouro e XP por minuto, medidos na última hora de jogo.'])}>
        <span className="flex items-center gap-1 text-[var(--ui-gold)]"><Icon name="coin" size={13} />{fmtNum(perMin(r?.gold ?? 0))}/min</span>
        <span className="flex items-center gap-1 text-violet-300"><Icon name="star" size={13} />{fmtNum(perMin(r?.xp ?? 0))} XP/min</span>
      </div>
      <div className="flex items-center gap-1.5 px-2 pt-1.5 mt-0.5 border-t border-[var(--ui-line)] text-[11px] font-bold tabular-nums cursor-help"
        {...infoTip('🕒 Tempo jogado', ['Quanto tempo este personagem já jogou, com o jogo aberto (conta também a aba em segundo plano).', 'O tempo com o jogo fechado (offline) não entra aqui.'])}>
        <span className="text-amber-200">🕒 {fmtPlay(save.playSecs ?? 0)} jogadas</span>
      </div>
      <OfflineTimer secs={r?.secs ?? 0} vip={!!save.settings.vip} />
      {catchUp > 0 && <div className="px-2 pt-1 text-[11px] font-bold text-emerald-300">⏩ Recuperando segundo plano… {fmtDur(catchUp)}</div>}
    </div>
  );
}

/** Tempo curto com segundos: 36m 12s · 1h 05m · 45s */
const fmtClock = (sec: number) => {
  const t = Math.max(0, Math.ceil(sec));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  return m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
};

/** Tempo jogado: 34h 12m 05s · 12m 05s */
const fmtPlay = (sec: number) => {
  const t = Math.floor(Math.max(0, sec));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
  return h ? `${h}h ${mm}m ${ss}s` : `${m}m ${ss}s`;
};

/**
 * Timer do progresso offline: quanto o jogo rende fechado (até OFFLINE_CAP_SECS) e quanto
 * do ritmo da última hora já foi medido (enche jogando, até OFFLINE_RATE_WINDOW).
 */
function OfflineTimer({ secs, vip }: { secs: number; vip: boolean }) {
  const full = secs >= OFFLINE_RATE_WINDOW - 5;
  const ready = secs >= 60;
  const capH = OFFLINE_CAP_SECS / 3600;
  const pct = Math.round(offlineRate(vip) * 100);
  const status = full ? 'cheio ✓' : ready ? `cheio em ${fmtClock(OFFLINE_RATE_WINDOW - secs)}` : `ativa em ${fmtClock(60 - secs)}`;
  return (
    <div className="px-2 pt-1 pb-0.5 flex flex-col gap-1 cursor-help"
      {...infoTip('⏳ Progresso offline', [
        `Com o jogo fechado você continua ganhando ouro e XP por até ${capH} h (${pct}% do seu ritmo${vip ? ', VIP' : `; VIP: ${Math.round(OFFLINE_RATE_VIP * 100)}%`}).`,
        `O ritmo é medido na última hora de jogo: a barra enche enquanto você joga (com a fase rodando) e fica cheia em ${OFFLINE_RATE_WINDOW / 60} min.`,
        ready ? 'Mesmo com a barra incompleta o offline já vale, só que medido com menos tempo de jogo.' : 'Jogue pelo menos 1 min para o progresso offline começar a valer.',
        'Itens, pets, fases e chefes só com o jogo aberto.',
      ], '#93c5fd')}>
      <div className="text-[11px] font-bold tabular-nums">
        <span className={ready ? 'text-sky-300' : 'text-[var(--ui-dim)]'}>⏳ {ready ? `${capH}h de progresso offline` : 'Progresso offline inativo'}</span>
      </div>
      <Bar value={secs} max={OFFLINE_RATE_WINDOW} from={full ? '#6ee7b7' : '#93c5fd'} to={full ? '#059669' : '#2563eb'} h={14}
        label={<span className="text-[10px]">Ritmo {Math.floor(secs / 60)}/{OFFLINE_RATE_WINDOW / 60} min · {status}</span>} />
    </div>
  );
}

export function SkillBar() {
  const snap = useGame((s) => s.snap)!;
  const cls = CLASSES[snap.save.classId];
  return (
    <div className="ui-frame flex items-end gap-3 px-3 pt-2.5 pb-1.5 pointer-events-auto">
      {cls.skills.map((sk, i) => {
        const cd = Math.max(0, snap.skillCds[i]);
        const ready = cd <= 0;
        const pct = (cd / sk.cooldown) * 100;
        return (
          <div key={sk.id} className="flex flex-col items-center gap-1 w-[62px]" {...infoTip(sk.name, [sk.description, `Recarga: ${sk.cooldown}s · usa sozinha quando pronta`, ready ? '✓ Pronta' : `Pronta em ${cd.toFixed(1).replace('.', ',')}s`], sk.color)}>
            <div className={`ui-skill-slot ${ready ? 'ui-skill-ready' : ''}`} style={ready ? { boxShadow: `inset 0 0 0 1px rgba(0,0,0,.6), 0 0 12px ${sk.color}aa`, ['--skill-color' as string]: sk.color } : { filter: 'saturate(.55) brightness(.8)' }}>
              <SkillIcon id={sk.id} kind={sk.kind} color={sk.color} size={34} />
              {!ready && <div className="absolute inset-0 rounded-[6px] flex items-center justify-center font-black text-[17px] tabular-nums text-white"
                style={{ background: `conic-gradient(rgba(8,5,12,.78) ${pct}%, rgba(8,5,12,.45) 0)`, textShadow: '0 1px 2px #000' }}>{cd < 10 ? cd.toFixed(1).replace('.', ',') : Math.ceil(cd)}</div>}
              <span className="absolute -top-2 -left-2 w-[17px] h-[17px] rounded text-[10px] font-black flex items-center justify-center bg-[#120d1a] border border-[rgba(242,195,91,.7)] text-[#f2c35b]">{i + 1}</span>
            </div>
            <div className={`text-[11px] font-bold text-center leading-tight truncate w-full ${ready ? '' : 'text-[var(--ui-dim)]'}`}>{sk.name}</div>
          </div>
        );
      })}
      <div className="w-px self-stretch my-1 bg-[rgba(242,195,91,.35)]" />
      <div className="flex flex-col items-center gap-1 w-[62px]" {...infoTip(cls.passive.name, [cls.passive.description, 'Passiva: sempre ativa'], '#f2c35b')}>
        <div className="ui-skill-slot !border-[rgba(242,195,91,.95)]" style={{ background: 'radial-gradient(circle at 50% 35%, #3a2a12, #140d06 78%)' }}>
          <PassiveIcon color={cls.color} size={34} />
        </div>
        <div className="text-[11px] font-bold text-center leading-tight truncate w-full">{cls.passive.name}</div>
      </div>
    </div>
  );
}

const NO_LOG: never[] = [];
export function LootLog() {
  const log = useGame((s) => s.snap?.log ?? NO_LOG);
  return (
    <div className="w-[270px] flex flex-col gap-1 pointer-events-none" role="log" aria-live="polite" aria-label="Últimos acontecimentos">
      {log.slice(-5).map((l, i, arr) => (
        <div key={l.id} className="text-[12.5px] font-bold leading-snug px-2.5 py-1 rounded-md ui-anim-in line-clamp-2"
          style={{ color: l.color, background: 'rgba(12,8,18,.86)', boxShadow: `inset 3px 0 0 ${l.color}`, textShadow: '0 1px 1px #000', opacity: 0.55 + (i / Math.max(1, arr.length - 1)) * 0.45 }}>
          {l.text}
        </div>
      ))}
    </div>
  );
}
