// Menu Arenas: lutas cronometradas fora da jornada, uma sub-aba por modo (Promoção · Torre · Bosses Diários · World Boss).
// Cada modo mostra o que fazer agora, o que falta, o que custa e o que rende; detalhes de cálculo ficam nos balões.
import { ArtIcon, CoinIcon, PerkArt } from './artIcons';
import { Check, Empty, Meter, Panel, Reward, StatTile, SubTabs } from './menuKit';
import { infoTip } from './Tooltip';
import { globalActLabel, globalActReached } from '../data/stages';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { RARITY_INFO } from '../data/constants';
import { BAR_REWARD_GROWTH, barUnits, DAILY_ATTEMPTS, DAILY_BOSSES, DAILY_KINDS, DAILY_MAX_MINS, DAILY_TIME, dailyMins } from '../data/dailyBosses';
import type { DailyKind } from '../data/dailyBosses';
import { dayKey, devAdvance, devOffsetMs, devResetClock, fmtLeft, nextDayAt, nextWeekAt, now } from '../data/time';
import { WB_ATTEMPTS_PER_DAY, WB_MILESTONES, WB_RESET_WEEKDAY, WB_TIERS, WB_TIME, wbBossOf } from '../data/worldBoss';
import { CLASSES } from '../data/classes';
import { maxUpgrade } from '../engine/items';
import { petStarCap } from '../data/pets';
import { canChallenge, currentPromotion, promoActLabel, MAX_PROMOTION, nextPromotion, PROMO_MULTS, PROMO_TIME, PROMOTIONS, promotionMult, promotionRank, trialBoss, trialPower } from '../data/promotions';
import { powerRisk } from '../data/acts';
import { CORES_PER_PROMO, PERKS } from '../data/talents';
import { computeCombatPower } from '../engine/stats';
import { online } from '../services/onlineService';
import type { RankingPage } from '../services/onlineService';
import { useGame } from '../state/gameStore';
import type { PlayerSaveState } from '../types';
import { Gem } from './common';
import { fmtPower } from './Hud';
import { TowerView } from './TowerView';
import { useResync, wbDevEnabled } from './SocialTab';

const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');
const bars = (v: number) => `x${v.toFixed(1).replace('.', ',')}`;


/** Pontinhos de tentativas (cheio = disponível). */
function Pips({ left, total, color }: { left: number; total: number; color: string }) {
  return (
    <span className="inline-flex gap-1" aria-label={`${left} de ${total} tentativas`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="w-3 h-3 rounded-full border" style={{ background: i < left ? color : 'transparent', borderColor: i < left ? color : 'rgba(255,255,255,.25)' }} />
      ))}
    </span>
  );
}

/** Botão de ação principal das arenas (texto muda com o estado). */
export function ActionBtn({ ok, arena, onClick, children, locked }: { ok: boolean; arena: boolean; onClick: () => void; children: ReactNode; locked?: ReactNode }) {
  return (
    <button className={`ui-btn ui-btn-lg w-full ${ok && !arena ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!ok || arena} onClick={onClick}>
      {arena ? '⏱ Arena em andamento…' : ok ? children : locked}
    </button>
  );
}

// ---------------------------------------------------------------------
//  Promoção
// ---------------------------------------------------------------------
function PromotionView() {
  const snap = useGame((s) => s.snap!);
  const dispatch = useGame((s) => s.dispatch);
  const { save } = snap;
  const rank = promotionRank(save);
  const cur = currentPromotion(save);
  const next = nextPromotion(save);
  const power = computeCombatPower(save);
  const rec = next ? trialPower(next, CLASSES[save.classId].base) : 0;
  const rk = powerRisk(power, rec);
  const ga = globalActReached(save);
  const lvOk = !!next && save.level >= next.level;
  const actOk = !!next && ga >= next.act;

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}>
      <Panel title="Próxima promoção" icon="crown" scroll className="h-full" accent={(next ?? cur)?.color}>
        {/* rank atual → próximo */}
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-center w-[110px] shrink-0">
            <span className="text-[40px] leading-none">{cur?.icon ?? '🪖'}</span>
            <span className="font-black text-[15px] mt-1" style={{ color: cur?.color ?? 'var(--ui-text)' }}>{cur?.name ?? 'Recruta'}</span>
            <span className="text-[11px] text-[var(--ui-dim)]">atual</span>
          </div>
          <div className="flex-1 flex flex-col gap-1.5">
            <Meter value={rank} max={MAX_PROMOTION} color={(next ?? cur)?.color ?? '#f2c35b'} height={10} label={`${rank}/${MAX_PROMOTION}`} />
            <div className="flex justify-center"><span className="ui-chip text-emerald-300 font-black" {...infoTip('Bônus permanente', ['Multiplica ATQ e Vida. Cada promoção soma um degrau.'])}>×{fmtX(promotionMult(rank))} ATQ e Vida</span></div>
          </div>
          <div className="flex flex-col items-center w-[110px] shrink-0">
            <span className="text-[40px] leading-none" style={{ filter: next ? undefined : 'grayscale(1)' }}>{next?.icon ?? '🌌'}</span>
            <span className="font-black text-[15px] mt-1" style={{ color: next?.color ?? 'var(--ui-dim)' }}>{next?.name ?? 'Máximo'}</span>
            <span className="text-[11px] text-[var(--ui-dim)]">{next ? 'próxima' : '—'}</span>
          </div>
        </div>

        {next ? (
          <div className="flex flex-col gap-3 mt-4">
            <div>
              <div className="ui-label mb-1.5">Requisitos</div>
              <div className="flex flex-col gap-1.5">
                <Check ok={lvOk} detail={`${save.level} / ${next.level}`}>Nível {next.level}</Check>
                <Check ok={actOk} detail={actOk ? 'alcançado' : `você: ${globalActLabel(ga)}`}>{promoActLabel(next)}</Check>
              </div>
            </div>
            <div>
              <div className="ui-label mb-1.5">Desafio</div>
              <div className="ui-card p-2.5 flex items-center gap-3">
                <ArtIcon name="skull" size={36} />
                <div className="flex-1 min-w-0">
                  <div className="font-black text-[15px] truncate">{trialBoss(next).def.name}</div>
                  <div className="text-[12px] text-[var(--ui-dim)]">derrote em {PROMO_TIME}s · perder não tem punição</div>
                </div>
                <div className="text-right" {...infoTip('Poder no desafio', [`Seu Poder: ${fmtPower(power)}`, `Recomendado: ${fmtPower(rec)}`, '100% ≈ luta equilibrada.'], rk.color)}>
                  <div className="text-[12px] font-black tabular-nums" style={{ color: rk.color }}>{Math.round(rk.ratio * 100)}% · {rk.label}</div>
                  <div className="text-[11px] tabular-nums text-[var(--ui-dim)]">⚡ {fmtPower(power)} / {fmtPower(rec)}</div>
                </div>
              </div>
            </div>
            <ActionBtn ok={canChallenge(save)} arena={!!snap.arena} onClick={() => dispatch((e) => e.startPromotionTrial())}
              locked={`🔒 Falta: ${[!lvOk && `Nv ${next.level}`, !actOk && promoActLabel(next)].filter(Boolean).join(' e ')}`}>
              ⚔️ Desafiar: {next.name}
            </ActionBtn>
          </div>
        ) : (
          <Empty icon="crown">Você chegou ao rank máximo.</Empty>
        )}
      </Panel>

      <div className="flex flex-col gap-3 min-h-0">
        {next && (
          <Panel title="Ao vencer" icon="chest" accent="#86efac">
            <Reward icon={<ArtIcon name="power" size={20} />}>ATQ e Vida ×{fmtX(PROMO_MULTS[rank] ?? PROMO_MULTS[PROMO_MULTS.length - 1])}</Reward>
            <Reward icon={<ArtIcon name="core" size={20} />} color="#7dd3fc">+{CORES_PER_PROMO} Núcleos de Perk</Reward>
            <Reward icon={<ArtIcon name="forge" size={20} />}>Upgrade máx. +{maxUpgrade({ ...save, promotionRank: rank + 1 })}</Reward>
            <Reward icon={<ArtIcon name="pets" size={20} />}>Pets até {petStarCap({ ...save, promotionRank: rank + 1 })}★</Reward>
            {PERKS.filter((pk) => pk.unlock.promo === rank + 1).map((pk) => (
              <Reward key={pk.id} icon={<PerkArt id={pk.id} size={20} />} color={pk.color}>Perk {pk.name}</Reward>
            ))}
          </Panel>
        )}
        <Panel title="Todas as promoções" icon="ranking" scroll className="flex-1">
          <div className="flex flex-col gap-0.5">
            {PROMOTIONS.map((p) => {
              const done = p.rank <= rank;
              const isNext = next?.rank === p.rank;
              return (
                <div key={p.rank} className={`flex items-center gap-2 px-2 py-1 rounded-lg text-[12.5px] ${isNext ? 'bg-amber-300/10 ring-1 ring-amber-300/40' : ''}`}
                  style={{ opacity: done || isNext ? 1 : 0.6 }}>
                  <span className="w-6 text-center text-[16px]" style={{ filter: done || isNext ? undefined : 'grayscale(1)' }}>{p.icon}</span>
                  <span className="flex-1 font-black truncate" style={{ color: done || isNext ? p.color : undefined }}>{p.name}</span>
                  <span className="tabular-nums text-[11.5px] text-[var(--ui-dim)]">Nv {p.level} · {globalActLabel(p.act).replace(' · Ato ', ' ')}</span>
                  <span className="w-4 text-center text-emerald-300 font-black">{done ? '✓' : ''}</span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
//  Bosses diários
// ---------------------------------------------------------------------
function DailyCard({ kind }: { kind: DailyKind }) {
  const snap = useGame((s) => s.snap!);
  const engine = useGame((s) => s.engine!);
  const dispatch = useGame((s) => s.dispatch);
  const def = DAILY_BOSSES[kind];
  const d = snap.save.daily;
  const sameDay = d.day === dayKey();
  const used = sameDay ? d.used[kind] : 0;
  const left = DAILY_ATTEMPTS - used;
  const val = (b: number) => { const m = dailyMins(barUnits(b, 0)); return kind === 'gold' ? engine.goldFor(m) : engine.xpFor(m); };
  const what = kind === 'gold' ? 'ouro' : 'XP';
  return (
    <Panel title={def.name} accent={def.color} className="h-full" fill>
      <div className="flex flex-col gap-3 flex-1 justify-center">
        <div className="flex items-center gap-3">
          <span className="text-[48px] leading-none">{def.icon}</span>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-black" style={{ color: def.color }}>Só dá {kind === 'gold' ? 'OURO' : 'XP'}</div>
            <div className="text-[12px] text-[var(--ui-dim)]">{DAILY_TIME}s · cada barra zerada vale mais</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Tentativas" value={<Pips left={left} total={Math.max(left, DAILY_ATTEMPTS)} color={def.color} />} sub={`${left}/${DAILY_ATTEMPTS} hoje`} />
          <StatTile label="Melhor hoje" value={bars(sameDay ? d.best[kind] : 0)} sub="barras" />
          <StatTile label="Reset" value={fmtLeft(nextDayAt() - now())} sub="00:00" />
        </div>
        <div className="ui-card px-3 py-2 flex items-center gap-2 text-[13px]"
          {...infoTip('Recompensa', [`1ª barra ≈ ${fmt(val(1))} de ${what}.`, `Cada barra seguinte vale ×${BAR_REWARD_GROWTH.toFixed(2).replace('.', ',')} da anterior.`, `Uma tentativa vale até ${DAILY_MAX_MINS} min de farm na sua fase.`], def.color)}>
          {kind === 'gold' ? <CoinIcon size={22} /> : <ArtIcon name="xp" size={22} />}
          <span className="flex-1">3 barras ≈ <b className="tabular-nums" style={{ color: def.color }}>{fmt(val(3))}</b> de {what}</span>
          <span className="text-[var(--ui-dim)] text-[11px]">ⓘ</span>
        </div>
        <div className="mt-2">
          <ActionBtn ok={left > 0} arena={!!snap.arena} onClick={() => dispatch((e) => e.startDailyBoss(kind))} locked={`Volte em ${fmtLeft(nextDayAt() - now())}`}>
            ⚔️ Desafiar ({left} restante{left === 1 ? '' : 's'})
          </ActionBtn>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------
//  World Boss
// ---------------------------------------------------------------------
function WorldBossView() {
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
  const pend = w.pending;
  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
      <Panel title="Boss da semana" icon="arenas" accent={boss.color} className="h-full" fill>
        <div className="flex flex-col gap-3 flex-1">
          {pend && (
            <div className="ui-card p-2.5 flex items-center gap-2.5 ui-anim-in" style={{ boxShadow: `inset 0 0 0 2px ${WB_TIERS[pend.tier].color}` }}>
              <span className="text-[30px]">{WB_TIERS[pend.tier].icon}</span>
              <div className="flex-1 text-[13px]"><b style={{ color: WB_TIERS[pend.tier].color }}>{WB_TIERS[pend.tier].label}</b> na semana passada · {pend.rank}º de {pend.total}</div>
              <button className="ui-btn ui-btn-gold" onClick={() => dispatch((e) => e.claimWorldBossReward())}>Resgatar</button>
            </div>
          )}
          <div className="flex items-center gap-3">
            <span className="text-[52px] leading-none">🌍</span>
            <div className="flex-1 min-w-0">
              <div className="font-black text-[22px] truncate" style={{ color: boss.color }}>{boss.name}</div>
              <div className="text-[12px] text-[var(--ui-dim)]">vida infinita · {WB_TIME}s por tentativa</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <StatTile label="Tentativas hoje" value={<Pips left={left} total={Math.max(left, WB_ATTEMPTS_PER_DAY)} color={boss.color} />} sub={`${left}/${WB_ATTEMPTS_PER_DAY}`} />
            <StatTile label="Nova semana em" value={fmtLeft(nextWeekAt(WB_RESET_WEEKDAY) - now())} sub="segunda 00:00" />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap text-[12px]" {...infoTip('Prêmios do fim da semana', (['top1', 'top10', 'top50', 'part'] as const).map((t) => `${WB_TIERS[t].icon} ${WB_TIERS[t].label}: ouro, XP e materiais`), '#93c5fd')}>
            <span className="ui-label">Prêmio semanal</span>
            {(['top1', 'top10', 'top50', 'part'] as const).map((t) => <span key={t} className="ui-chip">{WB_TIERS[t].icon} {WB_TIERS[t].label}</span>)}
          </div>
          <div className="mt-auto flex flex-col gap-1.5">
            <ActionBtn ok={left > 0} arena={!!snap.arena} onClick={() => dispatch((e) => e.startWorldBoss())} locked={`Volte em ${fmtLeft(nextDayAt() - now())}`}>
              🌍 Enfrentar ({left}/{WB_ATTEMPTS_PER_DAY} hoje)
            </ActionBtn>
            {wbDevEnabled() && (
              <div className="flex gap-1.5 opacity-70 hover:opacity-100">
                <button className="ui-btn ui-btn-ghost ui-btn-sm flex-1" {...infoTip('Teste', ['Adianta o relógio do jogo até a próxima segunda 00:00.'])}
                  onClick={async () => { devAdvance(nextWeekAt(WB_RESET_WEEKDAY) - now() + 1000); await resync(); }}>⏩ fim da semana</button>
                <button className="ui-btn ui-btn-ghost ui-btn-sm" {...infoTip('Teste', ['Adianta 1 dia (novas tentativas).'])} onClick={async () => { devAdvance(nextDayAt() - now() + 1000); await resync(); }}>+1 dia</button>
                {devOffsetMs() !== 0 && <button className="ui-btn ui-btn-ghost ui-btn-sm" {...infoTip('Teste', [`Relógio adiantado ${fmtLeft(devOffsetMs())}.`])} onClick={async () => { devResetClock(); await resync(); }}>relógio real</button>}
              </div>
            )}
          </div>
        </div>
      </Panel>

      <div className="flex flex-col gap-3 min-h-0">
        <Panel title="Sua semana" icon="ranking">
          <div className="grid grid-cols-2 gap-2">
            <StatTile icon="frenzy" label="Dano" value={fmtPower(Math.round(w.damage))} />
            <StatTile icon="ranking" label="Posição" value={me ? `${me.rank}º` : '—'} sub={me ? `de ${total}` : undefined} />
            <StatTile icon="arenas" label="Barras somadas" value={w.bars} />
            <StatTile icon="perks" label="Melhor tentativa" value={bars(w.bestBars)} />
          </div>
        </Panel>
        <Panel title={`Marcos da semana · ${w.milestones}/${WB_MILESTONES.length}`} icon="chest" scroll className="flex-1" accent="#93c5fd">
          <div className="flex flex-col gap-1">
            {WB_MILESTONES.map((m, i) => {
              const done = i < w.milestones;
              const cur = i === w.milestones;
              return (
                <div key={i} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${cur ? 'bg-sky-400/10 ring-1 ring-sky-300/40' : ''}`} style={{ opacity: done || cur ? 1 : 0.55 }}>
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${done ? 'bg-emerald-400 text-[#06281a]' : 'bg-white/10 text-[var(--ui-dim)]'}`}>{done ? '✓' : i + 1}</span>
                  <span className="w-[72px] text-[12.5px] font-black tabular-nums shrink-0">{m.bars} barras</span>
                  <span className="flex-1 min-w-0">{cur ? <Meter value={w.bars} max={m.bars} color="#60a5fa" height={6} /> : null}</span>
                  <span className="flex items-center gap-1.5 text-[12px] shrink-0">
                    {m.mats.map((x) => <span key={x.rarity} className="inline-flex items-center gap-0.5 tabular-nums"><Gem color={RARITY_INFO[x.rarity].color} size={10} />{x.n}</span>)}
                    <CoinIcon size={13} />
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}

const fmtX = (v: number) => v.toFixed(2).replace('.', ',');

export function ArenasTab() {
  const save = useGame((s) => s.snap!.save);
  const today = dayKey();
  const dailyLeft = DAILY_KINDS.reduce((a, k) => a + DAILY_ATTEMPTS - (save.daily.day === today ? save.daily.used[k] : 0), 0);
  const wbLeft = WB_ATTEMPTS_PER_DAY - (save.worldBoss.day === today ? save.worldBoss.usedToday : 0);
  const [view, setView] = useState<'promo' | 'tower' | 'daily' | 'wb'>(() => (canChallenge(save) ? 'promo' : save.worldBoss.pending ? 'wb' : dailyLeft > 0 ? 'daily' : 'promo'));
  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      <SubTabs value={view} onChange={setView} label="Modos de arena" items={[
        ['promo', 'Promoção', 'crown', canChallenge(save) ? '!' : undefined],
        ['tower', 'Torre', 'tower'],
        ['daily', 'Bosses diários', 'skull', dailyLeft > 0 ? String(dailyLeft) : undefined],
        ['wb', 'World Boss', 'arenas', save.worldBoss.pending ? '!' : wbLeft > 0 ? String(wbLeft) : undefined],
      ]} />
      <div className="flex-1 min-h-0">
        {view === 'promo' && <PromotionView />}
        {view === 'tower' && <TowerView />}
        {view === 'daily' && (
          <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
            {DAILY_KINDS.map((k) => <DailyCard key={k} kind={k} />)}
          </div>
        )}
        {view === 'wb' && <WorldBossView />}
      </div>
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
