// Menu Arenas: tudo que é luta cronometrada fora da jornada — Promoção, Bosses Diários e World Boss.
// Cada card mostra o que custa, o que rende e o Poder recomendado; nada aqui pune derrota.
import { useEffect, useState } from 'react';
import { RARITY_INFO } from '../data/constants';
import { BAR_REWARD_GROWTH, barUnits, DAILY_ATTEMPTS, DAILY_BOSSES, DAILY_GOLD_K, DAILY_KINDS, DAILY_TIME, DAILY_XP_K } from '../data/dailyBosses';
import type { DailyKind } from '../data/dailyBosses';
import { dayKey, devAdvance, devOffsetMs, devResetClock, fmtLeft, nextDayAt, nextWeekAt, now } from '../data/time';
import { WB_ATTEMPTS_PER_DAY, WB_MILESTONES, WB_RESET_WEEKDAY, WB_TIERS, WB_TIME, wbBossOf } from '../data/worldBoss';
import { canChallenge, currentPromotion, promoActLabel, MAX_PROMOTION, nextPromotion, PROMO_MULT, PROMO_TIME, PROMOTIONS, promotionMult, promotionRank, trialBoss, trialPower } from '../data/promotions';
import { powerRisk } from '../data/acts';
import { CORES_PER_PROMO, PERKS } from '../data/talents';
import { computeCombatPower } from '../engine/stats';
import { online } from '../services/onlineService';
import type { RankingPage } from '../services/onlineService';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { Gem, SectionTitle } from './common';
import { fmtPower } from './Hud';
import { Card, useResync, wbDevEnabled } from './SocialTab';

const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');
const bars = (v: number) => `x${v.toFixed(1).replace('.', ',')}`;

const x2 = (v: number) => `×${v.toFixed(2).replace('.', ',')}`;

/** Card de Promoção: rank atual, próximo, bônus permanente e Poder recomendado do desafio. */
function PromotionCard() {
  const snap = useGame((s) => s.snap!);
  const dispatch = useGame((s) => s.dispatch);
  const { save } = snap;
  const rank = promotionRank(save);
  const cur = currentPromotion(save);
  const next = nextPromotion(save);
  const power = computeCombatPower(save);
  const rec = next ? trialPower(next) : 0;
  const rk = powerRisk(power, rec);
  const ok = canChallenge(save) && !snap.arena;
  return (
    <div className="ui-card p-3 flex flex-col gap-2" style={{ borderColor: `${(next ?? cur)?.color ?? '#4d3569'}88` }}>
      <div className="flex items-center gap-2">
        <span className="text-[30px]">{cur?.icon ?? '🪖'}</span>
        <div className="flex-1">
          <div className="ui-label">Promoção</div>
          <div className="text-[18px] font-black" style={{ color: cur?.color ?? '#d8c9e8' }}>{cur?.name ?? 'Recruta'} <span className="text-[12px] text-[var(--ui-dim)]">· rank {rank}/{MAX_PROMOTION}</span></div>
        </div>
        <div className="text-right">
          <div className="ui-label">Bônus permanente</div>
          <div className="text-[14px] font-black text-emerald-300">{x2(promotionMult(rank))} ATQ e Vida</div>
        </div>
      </div>
      <div className="flex gap-1 justify-center">
        {PROMOTIONS.map((p) => (
          <span key={p.rank} title={`${p.name} · Nv ${p.level}`} className="text-[16px]" style={{ opacity: p.rank <= rank ? 1 : 0.3, filter: p.rank <= rank ? undefined : 'grayscale(1)' }}>{p.icon}</span>
        ))}
      </div>
      {next ? (
        <>
          <div className="text-[12px] text-[var(--ui-text)] leading-snug">
            Próximo: <b style={{ color: next.color }}>{next.icon} {next.name}</b> · requer <b>Nv {next.level}</b> e <b>{promoActLabel(next)}</b> alcançado · derrote <b>{trialBoss(next).def.name}</b> em <b>{PROMO_TIME}s</b>.
            Perder não tem punição.
          </div>
          <div className="text-[12px] leading-snug flex flex-col gap-0.5">
            <div className="ui-label">Vencer libera</div>
            <div>⚔️ ATQ e Vida <b className="text-emerald-300">{x2(PROMO_MULT)}</b> <span className="text-[var(--ui-dim)]">(total {x2(promotionMult(rank + 1))})</span></div>
            <div>🔨 upgrade máx. <b className="text-emerald-300">+{Math.min(15, 6 + rank)}</b> · 🐾 pets até <b className="text-emerald-300">{Math.min(10, 2 + rank)}★</b></div>
            <div>🔷 <b className="text-sky-200">+{CORES_PER_PROMO} Núcleos de Perk</b></div>
            {PERKS.filter((pk) => pk.unlock.promo === rank + 1).map((pk) => <div key={pk.id}>🌟 Perk <b style={{ color: pk.color }}>{pk.icon} {pk.name}</b></div>)}
          </div>
          <div className="flex items-center gap-2 text-[12px] font-bold">
            <span className="text-amber-200">⚡ Seu Poder {fmtPower(power)}</span>
            <span className="text-[var(--ui-dim)]">· Recomendado {fmtPower(rec)}</span>
            <span className="ml-auto" style={{ color: rk.color }}>{rk.label}</span>
          </div>
          <button className={`ui-btn ui-btn-lg ${ok ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!ok} onClick={() => dispatch((e) => e.startPromotionTrial())}>
            {snap.arena ? '⏱ Arena em andamento…' : !canChallenge(save) ? `🔒 Requer Nv ${next.level} e ${promoActLabel(next)}` : `⚔️ Desafiar Promoção: ${next.name}`}
          </button>
        </>
      ) : (
        <div className="text-center text-amber-300 font-bold">🌌 Rank máximo alcançado!</div>
      )}
    </div>
  );
}

function DailyCard({ kind }: { kind: DailyKind }) {
  const snap = useGame((s) => s.snap!);
  const engine = useGame((s) => s.engine!);
  const dispatch = useGame((s) => s.dispatch);
  const def = DAILY_BOSSES[kind];
  const d = snap.save.daily;
  const sameDay = d.day === dayKey();
  const used = sameDay ? d.used[kind] : 0;
  const left = DAILY_ATTEMPTS - used;
  const per = kind === 'gold' ? `🪙 ~${fmt(DAILY_GOLD_K * engine.bossGoldUnit())}` : `✨ ~${fmt(DAILY_XP_K * engine.xpUnit())} XP`;
  return (
    <Card color={def.color}>
      <div className="flex items-center gap-2">
        <span className="text-[28px]">{def.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="font-black text-[15px]" style={{ color: def.color }}>{def.name}</div>
          <div className="text-[11px] text-[var(--ui-dim)] leading-snug">{def.desc} {DAILY_TIME}s, vida infinita: cada barra zerada abre outra mais forte.</div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 text-[11px] text-center">
        <div className="ui-chip justify-center py-1">🎟 {left}/{DAILY_ATTEMPTS} hoje</div>
        <div className="ui-chip justify-center py-1" title="Melhor avanço de hoje (barras)">🏁 {bars(sameDay ? d.best[kind] : 0)}</div>
        <div className="ui-chip justify-center py-1" title="Próximo reset (00:00 de Brasília)">⏳ {fmtLeft(nextDayAt() - now())}</div>
      </div>
      <div className="text-[11px] text-[var(--ui-dim)]">1ª barra ≈ {per} · cada barra seguinte vale ×{BAR_REWARD_GROWTH.toFixed(2).replace('.', ',')} · 3 barras ≈ {per.split(' ')[0]} ×{barUnits(3, 0).toFixed(1).replace('.', ',')}</div>
      <button className={`ui-btn ${left > 0 && !snap.arena ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={left <= 0 || !!snap.arena} onClick={() => dispatch((e) => e.startDailyBoss(kind))}>
        {snap.arena ? '⏱ Arena em andamento…' : left > 0 ? `⚔️ Desafiar (${left} restante${left === 1 ? '' : 's'})` : 'Volte amanhã'}
      </button>
    </Card>
  );
}

function WorldBossCard() {
  const snap = useGame((s) => s.snap!);
  const dispatch = useGame((s) => s.dispatch);
  const resync = useResync();
  const w = snap.save.worldBoss;
  const boss = wbBossOf(w.week);
  const sameDay = w.day === dayKey();
  const left = WB_ATTEMPTS_PER_DAY - (sameDay ? w.usedToday : 0);
  const [me, setMe] = useState<RankingPage['me']>(null);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let alive = true;
    online.getRanking({ category: 'worldBoss', base: 'all' }, 1).then((r) => { if (alive) { setMe(r.me); setTotal(r.total); } });
    return () => { alive = false; };
  }, [w.damage, w.week]);
  const next = WB_MILESTONES[w.milestones];
  const pend = w.pending;
  return (
    <Card color={boss.color}>
      <div className="flex items-center gap-2">
        <span className="text-[30px]">🌍</span>
        <div className="flex-1 min-w-0">
          <div className="ui-label">World Boss da semana</div>
          <div className="font-black text-[16px]" style={{ color: boss.color }}>{boss.name}</div>
          <div className="text-[11px] text-[var(--ui-dim)]">Vida infinita · {WB_TIME}s · {WB_ATTEMPTS_PER_DAY} tentativas por dia · reseta segunda 00:00 (em {fmtLeft(nextWeekAt(WB_RESET_WEEKDAY) - now())})</div>
        </div>
      </div>
      {pend && (
        <div className="ui-card p-2 flex items-center gap-2" style={{ boxShadow: `inset 0 0 0 2px ${WB_TIERS[pend.tier].color}` }}>
          <span className="text-[24px]">{WB_TIERS[pend.tier].icon}</span>
          <div className="flex-1 text-[12px]">Semana de {pend.week.split('-').reverse().join('/')}: você ficou em <b>{pend.rank}º</b> de {pend.total} · <b style={{ color: WB_TIERS[pend.tier].color }}>{WB_TIERS[pend.tier].label}</b></div>
          <button className="ui-btn ui-btn-gold ui-btn-sm" onClick={() => dispatch((e) => e.claimWorldBossReward())}>Resgatar</button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-1 text-[12px]">
        <div className="ui-chip py-1">💥 Dano na semana: <b className="ml-1">{fmtPower(Math.round(w.damage))}</b></div>
        <div className="ui-chip py-1">🏁 Barras somadas: <b className="ml-1">{w.bars}</b></div>
        <div className="ui-chip py-1">⭐ Melhor tentativa: <b className="ml-1">{bars(w.bestBars)}</b></div>
        <div className="ui-chip py-1">🏆 Posição: <b className="ml-1">{me ? `${me.rank}º de ${total}` : '—'}</b></div>
      </div>
      <div className="text-[12px]">
        <div className="ui-label mb-0.5">Marcos da semana ({w.milestones}/{WB_MILESTONES.length})</div>
        {next ? (
          <div className="flex items-center gap-2">
            <div className="ui-bar h-2.5 flex-1"><div className="ui-fill" style={{ width: `${Math.min(100, (w.bars / next.bars) * 100)}%`, background: 'linear-gradient(#93c5fd,#2563eb)' }} /></div>
            <span className="text-[11px] whitespace-nowrap">{w.bars}/{next.bars} barras → {next.mats.map((m) => <span key={m.rarity} className="inline-flex items-center gap-0.5 ml-1"><Gem color={RARITY_INFO[m.rarity].color} size={9} />{m.n}</span>)} + ouro/XP</span>
          </div>
        ) : <div className="text-amber-300 font-bold">Todos os marcos da semana concluídos!</div>}
      </div>
      <div className="text-[11px] text-[var(--ui-dim)]">Cada tentativa dá ouro e XP pelas barras tiradas. No reset: {(['top1', 'top10', 'top50', 'part'] as const).map((t) => `${WB_TIERS[t].icon} ${WB_TIERS[t].label}`).join(' · ')}.</div>
      <button className={`ui-btn ${left > 0 && !snap.arena ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={left <= 0 || !!snap.arena} onClick={() => dispatch((e) => e.startWorldBoss())}>
        {snap.arena ? '⏱ Arena em andamento…' : left > 0 ? `🌍 Enfrentar (${left}/${WB_ATTEMPTS_PER_DAY} hoje)` : `Volte amanhã (em ${fmtLeft(nextDayAt() - now())})`}
      </button>
      {wbDevEnabled() && (
        <div className="flex gap-1.5">
          <button className="ui-btn ui-btn-blue ui-btn-sm flex-1" title="Adianta o relógio do jogo até a próxima segunda 00:00 (teste)"
            onClick={async () => { devAdvance(nextWeekAt(WB_RESET_WEEKDAY) - now() + 1000); await resync(); }}>⏩ Simular fim da semana</button>
          <button className="ui-btn ui-btn-blue ui-btn-sm" title="Adianta 1 dia (novas tentativas)" onClick={async () => { devAdvance(nextDayAt() - now() + 1000); await resync(); }}>+1 dia</button>
          {devOffsetMs() !== 0 && <button className="ui-btn ui-btn-ghost ui-btn-sm" title={`Relógio adiantado ${fmtLeft(devOffsetMs())}`} onClick={async () => { devResetClock(); await resync(); }}>Relógio real</button>}
        </div>
      )}
    </Card>
  );
}


export function ArenasTab() {
  return (
    <div className="flex flex-col gap-2.5">
      <SectionTitle>Promoção</SectionTitle>
      <PromotionCard />
      <SectionTitle>Bosses Diários</SectionTitle>
      {DAILY_KINDS.map((k) => <DailyCard key={k} kind={k} />)}
      <SectionTitle>World Boss</SectionTitle>
      <WorldBossCard />
    </div>
  );
}

/** Badges do menu Arenas: promoção pronta, recompensa semanal e tentativas de hoje. */
export function arenaBadges(save: PlayerSaveState) {
  const today = dayKey();
  const d = save.daily;
  const dailyLeft = DAILY_KINDS.reduce((a, k) => a + DAILY_ATTEMPTS - (d.day === today ? d.used[k] : 0), 0);
  const w = save.worldBoss;
  const wbLeft = WB_ATTEMPTS_PER_DAY - (w.day === today ? w.usedToday : 0);
  const promo = canChallenge(save);
  return { promo, pending: !!w.pending, attempts: dailyLeft + wbLeft, label: promo || w.pending ? '!' : dailyLeft + wbLeft > 0 ? String(dailyLeft + wbLeft) : '' };
}
