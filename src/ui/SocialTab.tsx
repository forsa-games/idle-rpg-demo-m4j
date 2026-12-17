// Ranking e Guilda: dois menus próprios no trilho lateral. (Bosses Diários e World Boss ficam no menu Arenas.)
// Os dados de ranking e guilda vêm do serviço online (src/services/): Supabase com conta, ou local (só você).
import { ArtIcon, CoinIcon, GemIcon } from './artIcons';
import { Check, Empty, Meter, Panel, StatTile, SubTabs } from './menuKit';
import { infoTip } from './Tooltip';
import { GuildBadge, GuildInviteList } from './GuildInvites';
import { useFriends } from '../state/friendsStore';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { stageCompact } from '../data/stages';
import { BASE_CLASSES, CLASSES, classLine } from '../data/classes';
import { RARITY_INFO } from '../data/constants';
import { GUILD_BONUS_PER_LEVEL, GUILD_CHECKIN_XP, GUILD_COLORS, GUILD_CREATE_COST, GUILD_CREATE_LEVEL, GUILD_DONATE_GOLD_XP, GUILD_DONATE_MATS_N, GUILD_DONATE_MATS_XP, GUILD_DONATIONS_PER_DAY, GUILD_ICONS, ROLE_ICON, ROLE_LABEL } from '../data/guilds';
import { dayKey } from '../data/time';
import { online } from '../services/onlineService';
import type { GuildDetail, GuildRankEntry, GuildRankingCategory, GuildSummary, RankingCategory, RankingFilter, RankingPage } from '../services/onlineService';
import { useGame } from '../state/gameStore';
import { useAuth } from '../state/authStore';
import { guildMirror, syncOnline } from '../state/onlineSync';
import type { BaseClassId, ClassId, PlayerSaveState } from '../types';

import { fmtPower } from './Hud';

export type SocialSub = 'ranking' | 'guild';
export const useSocial = create<{ sub: SocialSub; set: (s: SocialSub) => void }>()((set) => ({ sub: 'ranking', set: (sub) => set({ sub }) }));

const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');
const bars = (v: number) => `x${v.toFixed(1).replace('.', ',')}`;
/** Ferramentas de teste do World Boss: em dev, ou com a flag ligada em Configurações. */
export const wbDevEnabled = () => import.meta.env.DEV || (() => { try { return localStorage.getItem('idle-roguelike-dev-tools') === '1'; } catch { return false; } })();

export function Card({ children, color }: { children: ReactNode; color?: string }) {
  return <div className="ui-card p-2.5 flex flex-col gap-2" style={color ? { boxShadow: `inset 0 0 0 2px ${color}` } : undefined}>{children}</div>;
}

/** Força uma sincronização e devolve o motor atualizado. */
export const useResync = () => {
  const dispatch = useGame((s) => s.dispatch);
  return useCallback(() => syncOnline(() => useGame.getState().engine, dispatch), [dispatch]);
};

// =====================================================================
//  Ranking
// =====================================================================
const CATS: { id: RankingCategory; label: string; icon: string }[] = [
  { id: 'power', label: 'Poder', icon: '⚡' },
  { id: 'level', label: 'Nível', icon: '⭐' },
  { id: 'act', label: 'Fase', icon: '🗺️' },
  { id: 'worldBoss', label: 'World Boss', icon: '🌍' },
  { id: 'dailyGold', label: 'Boss Ouro', icon: '💰' },
  { id: 'dailyXp', label: 'Boss XP', icon: '📚' },
];
const CAT_ART: Record<RankingCategory, string> = { power: 'power', level: 'xp', act: 'map', worldBoss: 'arenas', dailyGold: 'fortune', dailyXp: 'wisdom' };
const scoreText = (c: RankingCategory, v: number) =>
  c === 'power' || c === 'worldBoss' ? fmtPower(Math.round(v)) : c === 'level' ? `Nv ${v}` : c === 'act' ? stageCompact(v) : bars(v);

function RankRow({ e, cat }: { e: RankingPage['top'][number]; cat: RankingCategory }) {
  const c = CLASSES[e.classId];
  const medal = e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : `${e.rank}º`;
  return (
    <div className={`flex items-center gap-2 px-2 py-1 rounded-md text-[12px] ${e.isPlayer ? 'bg-amber-400/15' : 'odd:bg-white/[0.03]'}`} style={e.isPlayer ? { boxShadow: 'inset 0 0 0 1px #f5c451' } : undefined}>
      <span className="w-9 text-center font-black">{medal}</span>
      <div className="flex-1 min-w-0">
        <div className="font-bold truncate">
          {e.guildTag && <span className="text-[10px] font-black mr-1 px-1 rounded" style={{ background: `${e.guildColor}33`, color: e.guildColor ?? undefined }}>[{e.guildTag}]</span>}
          {e.nickname}{e.isPlayer && <span className="text-amber-300"> (você)</span>}
        </div>
        <div className="text-[10px] truncate" style={{ color: c.color }}>{c.name} · Nv {e.level}</div>
      </div>
      <span className="font-black text-amber-200 text-right">{scoreText(cat, e.score)}</span>
    </div>
  );
}

function Ranking() {
  const [f, setF] = useState<RankingFilter>({ category: 'power', base: 'all' });
  const [page, setPage] = useState<RankingPage | null>(null);
  const save = useGame((s) => s.snap!.save);
  useEffect(() => {
    let alive = true;
    online.getRanking(f, 100).then((p) => { if (alive) setPage(p); });
    const id = setInterval(() => online.getRanking(f, 100).then((p) => { if (alive) setPage(p); }), 15_000);
    return () => { alive = false; clearInterval(id); };
  }, [f, save.level]);
  const lineClasses: ClassId[] = f.base === 'all' ? [] : classLine(f.base).map((c) => c.id);
  const meInTop = page?.me && page.top.some((e) => e.isPlayer);
  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: '240px minmax(0,1fr)' }}>
    <div className="flex flex-col gap-3 min-h-0 overflow-y-auto ui-scroll">
      <div className="flex flex-col gap-1.5">
        {CATS.map((c) => (
          <button key={c.id} className={`ui-forge-mode !py-2 ${f.category === c.id ? 'on' : ''}`} onClick={() => setF({ ...f, category: c.id })}>
            <ArtIcon name={CAT_ART[c.id]} size={26} /><span className="text-[14px] font-black">{c.label}</span>
          </button>
        ))}
      </div>
      <Panel title="Filtrar por classe" icon="class">
      <div className="flex flex-col gap-1">
        {(['all', ...BASE_CLASSES] as (BaseClassId | 'all')[]).map((b) => (
          <button key={b} className={`ui-btn ui-btn-sm ${f.base === b && !f.classId ? 'ui-btn-cyan' : 'ui-btn-ghost'}`} onClick={() => setF({ ...f, base: b, classId: undefined })}
            style={b !== 'all' ? { color: f.base === b && !f.classId ? undefined : CLASSES[b].color } : undefined}>
            {b === 'all' ? 'Geral' : CLASSES[b].name}
          </button>
        ))}
        {lineClasses.length > 0 && (
          <select className="ui-chip text-[12px] px-2 py-1 bg-[var(--ui-raise)] text-[var(--ui-text)] rounded-md" value={f.classId ?? ''} onChange={(ev) => setF({ ...f, classId: (ev.target.value || undefined) as ClassId | undefined })}>
            <option value="">Toda a linha</option>
            {lineClasses.map((id) => <option key={id} value={id}>{CLASSES[id].name}</option>)}
          </select>
        )}
      </div>
      </Panel>
    </div>
    <Panel title={`Ranking · ${CATS.find((c) => c.id === f.category)?.label}`} icon="ranking" scroll className="h-full"
      right={<span className="text-[11px] text-[var(--ui-dim)]">{page ? `${page.total} jogadores` : 'carregando…'}</span>}>
    <div className="flex flex-col gap-2">
      <div className="text-[11px] text-[var(--ui-dim)]">
        {f.category === 'worldBoss' ? 'Dano somado no World Boss desta semana.' : f.category === 'dailyGold' || f.category === 'dailyXp' ? 'Melhor avanço de hoje (barras de vida tiradas).' : 'Top 100.'} {page ? `${page.total} jogadores.` : 'Carregando…'}
      </div>
      <div className="flex flex-col gap-px">
        {page?.top.map((e) => <RankRow key={e.id} e={e} cat={f.category} />)}
        {page && page.top.length === 0 && <div className="ui-card p-3 text-center text-[var(--ui-dim)]">Ninguém pontuou ainda.</div>}
      </div>
      {page && !meInTop && (
        <div className="sticky bottom-0 pt-1 bg-[rgb(26,20,36)]">
          {page.me ? <RankRow e={page.me} cat={f.category} /> : <div className="ui-card p-2 text-center text-[12px] text-[var(--ui-dim)]">Você ainda não pontuou nesta categoria{f.classId || f.base !== 'all' ? ' / filtro' : ''}.</div>}
        </div>
      )}
    </div>
    </Panel>
    </div>
  );
}

// =====================================================================
//  Guilda
// =====================================================================
function CreateGuild({ onDone }: { onDone: () => void }) {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [icon, setIcon] = useState(GUILD_ICONS[0]);
  const [color, setColor] = useState(GUILD_COLORS[0]);
  const [desc, setDesc] = useState('');
  const [minLevel, setMinLevel] = useState(1);
  const [approval, setApproval] = useState(false);
  const [err, setErr] = useState('');
  const okName = name.trim().length >= 3 && name.trim().length <= 24;
  const okTag = /^[A-Za-z0-9]{3,4}$/.test(tag.trim());
  const canPay = save.level >= GUILD_CREATE_LEVEL && save.gold >= GUILD_CREATE_COST;
  const [creating, setCreating] = useState(false);
  const create = async () => {
    if (!okName || !okTag) return setErr('Nome com 3–24 letras e tag com 3–4 letras/números.');
    if (!canPay) return setErr(`Requer Nv ${GUILD_CREATE_LEVEL} e ${fmt(GUILD_CREATE_COST)} de ouro.`);
    setCreating(true); setErr('');
    try {
      // cria no servidor primeiro: o ouro só sai se a guilda for criada (nome/tag livres etc.)
      const g = await online.createGuild({ name, tag, icon, color, desc, minLevel, minPower: 0, approval });
      dispatch((e) => { e.payGuildCreation(); e.setGuild(guildMirror(g)); });
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Não deu para criar a guilda.');
    } finally {
      setCreating(false);
    }
  };
  return (
    <Card color={color}>
      <div className="ui-label">Requisitos</div>
      <div className="grid grid-cols-2 gap-1.5">
        <Check ok={save.level >= GUILD_CREATE_LEVEL} detail={`${save.level} / ${GUILD_CREATE_LEVEL}`}>Nível {GUILD_CREATE_LEVEL}</Check>
        <Check ok={save.gold >= GUILD_CREATE_COST} detail={`${fmtPower(save.gold)} / ${fmtPower(GUILD_CREATE_COST)}`}>Ouro para criar</Check>
      </div>
      <div className="flex items-center gap-2 mt-1"><GuildBadge g={{ icon, color }} /><div className="font-black text-[15px] truncate" style={{ color }}>{tag ? `[${tag.toUpperCase()}] ` : ''}{name || 'Sua guilda'}</div></div>
      <input className="ui-chip px-2 py-1.5 text-[13px] bg-[var(--ui-raise)] rounded-md" placeholder="Nome da guilda" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="flex gap-1.5">
        <input className="ui-chip px-2 py-1.5 text-[13px] bg-[var(--ui-raise)] rounded-md w-24 uppercase" placeholder="TAG" maxLength={4} value={tag} onChange={(e) => setTag(e.target.value.replace(/[^A-Za-z0-9]/g, ''))} />
        <input className="ui-chip px-2 py-1.5 text-[13px] bg-[var(--ui-raise)] rounded-md flex-1" placeholder="Descrição (opcional)" maxLength={80} value={desc} onChange={(e) => setDesc(e.target.value)} />
      </div>
      <div className="ui-label">Emblema</div>
      <div className="flex flex-wrap gap-1">{GUILD_ICONS.map((i) => <button key={i} aria-label={`Emblema ${i}`} aria-pressed={icon === i} className={`ui-btn ui-btn-sm ${icon === i ? 'ui-btn-gold' : 'ui-btn-ghost'} px-1.5`} onClick={() => setIcon(i)}>{i}</button>)}</div>
      <div className="ui-label">Cor</div>
      <div className="flex flex-wrap gap-1.5">{GUILD_COLORS.map((c) => <button key={c} aria-label={`Cor ${c}`} aria-pressed={color === c} className="w-7 h-7 rounded-full border-2" style={{ background: c, borderColor: color === c ? '#fff' : '#0d0912' }} onClick={() => setColor(c)} />)}</div>
      <div className="flex items-center gap-2 text-[12px]">
        <span>Nível mínimo:</span>
        <input type="number" min={1} max={1000} className="ui-chip px-2 py-1 bg-[var(--ui-raise)] rounded-md w-20" value={minLevel} onChange={(e) => setMinLevel(Math.max(1, Number(e.target.value) || 1))} />
        <button className={`ui-btn ui-btn-sm ${approval ? 'ui-btn-cyan' : 'ui-btn-ghost'}`} onClick={() => setApproval(!approval)}>{approval ? '✔ Com aprovação' : 'Entrada livre'}</button>
      </div>
      {err && <div className="text-[12px] text-red-300">{err}</div>}
      <div className="flex gap-1.5">
        <button className={`ui-btn flex-1 ${canPay ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!canPay || creating} onClick={create}>🏰 Criar · {fmtPower(GUILD_CREATE_COST)} de ouro</button>
      </div>
    </Card>
  );
}

function GuildList({ onJoined }: { onJoined: () => void }) {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const [q, setQ] = useState('');
  const [list, setList] = useState<GuildSummary[]>([]);
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => { online.listGuilds(q).then((l) => alive && setList(l)); online.pendingRequest().then((p) => alive && setPending(p)); };
    load();
    const id = setInterval(load, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [q]);
  const join = async (g: GuildSummary) => {
    const r = await online.joinGuild(g.id);
    if (r.status === 'joined') { dispatch((e) => e.setGuild(guildMirror(r.guild, e.save.profile.id))); onJoined(); }
    else if (r.status === 'requested') { setMsg(`Pedido enviado para ${g.name}. O líder ou um oficial vai responder.`); setPending(g.id); }
    else setMsg(r.reason);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <input className="ui-card px-3 py-2 text-[14px] text-white placeholder:text-[var(--ui-dim)] outline-none focus:shadow-[0_0_0_2px_#f5c451]" aria-label="Buscar guilda" placeholder="🔍 Buscar por nome ou tag" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <div className="text-[12px] text-amber-200">{msg}</div>}
      {list.length === 0 && <Empty icon="guild">Nenhuma guilda encontrada.</Empty>}
      {list.map((g) => {
        const full = g.members >= g.maxMembers;
        const ok = save.level >= g.minLevel && !full;
        return (
          <div key={g.id} className="ui-card px-3 py-2 flex items-center gap-3" {...(g.desc ? infoTip(`[${g.tag}] ${g.name}`, [g.desc], g.color) : {})}>
            <GuildBadge g={g} size={28} />
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-black truncate"><span style={{ color: g.color }}>[{g.tag}]</span> {g.name}</div>
              <div className="flex gap-1.5 mt-0.5 text-[11px] tabular-nums">
                <span className="ui-chip !py-0">Nv {g.level}</span>
                <span className="ui-chip !py-0">👥 {g.members}/{g.maxMembers}</span>
                <span className="ui-chip !py-0">⚡ {fmtPower(g.totalPower)}</span>
                {g.minLevel > 1 && <span className={`ui-chip !py-0 ${save.level < g.minLevel ? 'text-red-300' : ''}`}>Nv {g.minLevel}+</span>}
                {g.approval && <span className="ui-chip !py-0">aprovação</span>}
              </div>
            </div>
            <button className={`ui-btn ui-btn-sm shrink-0 ${ok && !pending ? 'ui-btn-primary' : 'ui-btn-ghost'}`} disabled={!ok || !!pending} onClick={() => join(g)}>
              {pending === g.id ? '⏳ Pedido' : full ? 'Cheia' : save.level < g.minLevel ? `Nv ${g.minLevel}` : g.approval ? 'Pedir' : 'Entrar'}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function GuildRanking() {
  const [cat, setCat] = useState<GuildRankingCategory>('level');
  const [list, setList] = useState<GuildRankEntry[]>([]);
  useEffect(() => { let a = true; online.guildRanking(cat, 30).then((l) => a && setList(l)); return () => { a = false; }; }, [cat]);
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-3 gap-1">
        {([['level', '⭐ Nível'], ['power', '⚡ Poder'], ['worldBoss', '🌍 World Boss']] as [GuildRankingCategory, string][]).map(([c, l]) => (
          <button key={c} className={`ui-btn ui-btn-sm ${cat === c ? 'ui-btn-gold' : 'ui-btn-ghost'}`} onClick={() => setCat(c)}>{l}</button>
        ))}
      </div>
      {list.map((e) => (
        <div key={e.guild.id} className={`flex items-center gap-2 px-2 py-1 rounded-md text-[12px] ${e.isMine ? 'bg-amber-400/15' : 'odd:bg-white/[0.03]'}`}>
          <span className="w-8 text-center font-black">{e.rank <= 3 ? ['🥇', '🥈', '🥉'][e.rank - 1] : `${e.rank}º`}</span>
          <span>{e.guild.icon}</span>
          <span className="flex-1 truncate font-bold"><span style={{ color: e.guild.color }}>[{e.guild.tag}]</span> {e.guild.name}</span>
          <span className="font-black text-amber-200">{cat === 'level' ? `Nv ${e.guild.level}` : fmtPower(Math.round(e.score))}</span>
        </div>
      ))}
    </div>
  );
}

/** Cartão de ação diária da guilda: ícone, título, custo, XP para a guilda, tentativas e botão. */
function DailyAction({ icon, title, cost, xp, done, total, ok, onClick, label, children }: {
  icon: ReactNode; title: string; cost: ReactNode; xp: number; done: number; total: number; ok: boolean; onClick: () => void; label: string; children?: ReactNode;
}) {
  const finished = done >= total;
  return (
    <div className="ui-card p-3 flex flex-col gap-2.5 items-stretch min-w-0">
      <div className="flex items-center gap-2.5">
        <span className="w-11 h-11 rounded-xl flex items-center justify-center bg-black/25 border border-white/10 shrink-0">{icon}</span>
        <div className="flex-1 min-w-0">
          <div className="font-black text-[15px]">{title}</div>
          <div className="text-[12px] text-[var(--ui-dim)] flex items-center gap-1 tabular-nums flex-wrap">{cost}</div>
          <div className="text-[12.5px] font-black text-emerald-300 tabular-nums">+{xp} XP p/ guilda</div>
        </div>
      </div>
      {children}
      <div className="flex items-center gap-2 mt-auto">
        <span className="inline-flex gap-1" aria-label={`${done} de ${total} hoje`}>
          {Array.from({ length: total }, (_, i) => <span key={i} className="w-2.5 h-2.5 rounded-full" style={{ background: i < done ? '#4ade80' : 'rgba(255,255,255,.15)' }} />)}
        </span>
        <span className="text-[11.5px] text-[var(--ui-dim)] tabular-nums">{done}/{total} hoje</span>
        <button className={`ui-btn ui-btn-sm ml-auto ${ok ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!ok} onClick={onClick}>{finished ? '✓ Feito' : label}</button>
      </div>
    </div>
  );
}

function MyGuild({ g, refresh }: { g: GuildDetail; refresh: (d?: GuildDetail | null) => void }) {
  const snap = useGame((s) => s.snap!);
  const engine = useGame((s) => s.engine!);
  const dispatch = useGame((s) => s.dispatch);
  const resync = useResync();
  const save = snap.save;
  const mg = save.guild;
  const myRole = g.memberList.find((m) => m.isPlayer)?.role ?? 'member';
  const [view, setView] = useState<'home' | 'members' | 'ranking'>('home');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [mat, setMat] = useState<keyof typeof GUILD_DONATE_MATS_XP>('uncommon');
  const give = async (kind: 'checkin' | 'gold' | 'mats') => {
    let xp = 0;
    dispatch((e) => { xp = kind === 'checkin' ? e.guildCheckIn() : kind === 'gold' ? e.guildDonateGold() : e.guildDonateMats(mat); });
    if (xp > 0) { const d = await online.contribute(kind, xp); refresh(d); dispatch((e) => e.setGuild(guildMirror(d, e.save.profile.id))); }
  };
  const act = async (p: Promise<GuildDetail | null>) => { refresh(await p); await resync(); };
  const goldCost = engine.guildDonateGoldCost();
  const b = GUILD_BONUS_PER_LEVEL;
  const pct = (v: number) => `${(v * 100).toFixed(v * 100 < 10 ? 1 : 0).replace('.', ',')}%`;

  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      {/* cabeçalho: emblema, nome, nível, XP e bônus ativos */}
      <div className="ui-pane p-3 flex items-center gap-4 shrink-0" style={{ boxShadow: `inset 4px 0 0 ${g.color}` }}>
        <GuildBadge g={g} size={46} />
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-black text-[20px] truncate"><span style={{ color: g.color }}>[{g.tag}]</span> {g.name}</span>
            <span className="text-[14px] font-black text-amber-200 shrink-0">Nv {g.level}</span>
            <span className="text-[12px] text-[var(--ui-dim)] shrink-0 tabular-nums">👥 {g.members}/{g.maxMembers}</span>
          </div>
          <Meter value={g.xp} max={g.xpToNext} color={g.color} label={`${fmt(g.xp)} / ${fmt(g.xpToNext)} XP`} />
        </div>
        <div className="flex flex-col gap-1 items-end shrink-0">
          <div className="flex gap-1.5" {...infoTip('Bônus da guilda', ['Valem para todos os membros e crescem com o nível da guilda.'], '#86efac')}>
            <span className="ui-chip font-black text-amber-200"><CoinIcon size={14} /> +{pct(g.level * b.gold)}</span>
            <span className="ui-chip font-black text-violet-200"><ArtIcon name="xp" size={14} /> +{pct(g.level * b.xp)}</span>
            <span className="ui-chip font-black text-rose-200"><ArtIcon name="skull" size={14} /> +{pct(g.level * b.bossDmg)}</span>
          </div>
          {confirmLeave ? (
            <div className="flex items-center gap-1.5 ui-anim-in">
              <span className="text-[11.5px] text-red-200 font-bold">{myRole === 'leader' ? (g.members > 1 ? 'A liderança passa para outro membro. ' : 'A guilda será desfeita. ') : ''}Sair?</span>
              <button className="ui-btn ui-btn-danger ui-btn-sm" onClick={async () => { await online.leaveGuild(); dispatch((e) => e.setGuild(null)); refresh(null); setConfirmLeave(false); }}>Sair</button>
              <button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setConfirmLeave(false)}>Cancelar</button>
            </div>
          ) : (
            <button className="text-[11.5px] text-[var(--ui-dim)] hover:text-red-300 underline-offset-2 hover:underline" onClick={() => setConfirmLeave(true)}>🚪 Sair da guilda</button>
          )}
        </div>
      </div>

      <SubTabs value={view} onChange={setView} label="Guilda" items={[
        ['home', 'Minha guilda', 'guild', mg && !mg.checkedIn ? '•' : undefined],
        ['members', `Membros · ${g.members}`, 'class', g.requests.length ? String(g.requests.length) : undefined],
        ['ranking', 'Ranking de guildas', 'ranking'],
      ]} />

      <div className="flex-1 min-h-0">
        {view === 'home' && (
          <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) 250px' }}>
            <Panel title="Ações diárias" icon="chest" scroll className="h-full" right={<span className="text-[11px] text-[var(--ui-dim)]">sobem o nível da guilda</span>}>
              <div className="grid gap-2.5 items-stretch" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                <DailyAction icon={<ArtIcon name="map" size={28} />} title="Check-in" cost="grátis" xp={GUILD_CHECKIN_XP}
                  done={mg?.checkedIn ? 1 : 0} total={1} ok={!!mg && !mg.checkedIn} onClick={() => give('checkin')} label="Fazer check-in" />
                <DailyAction icon={<CoinIcon size={28} />} title="Doar ouro" cost={<><CoinIcon size={13} />{fmtPower(goldCost)}</>} xp={GUILD_DONATE_GOLD_XP}
                  done={mg?.donatedGold ?? 0} total={GUILD_DONATIONS_PER_DAY} ok={!!mg && mg.donatedGold < GUILD_DONATIONS_PER_DAY && save.gold >= goldCost}
                  onClick={() => give('gold')} label={save.gold < goldCost ? 'Sem ouro' : 'Doar'} />
                <DailyAction icon={<GemIcon color={RARITY_INFO[mat].color} size={28} />} title="Doar materiais" cost={<>{GUILD_DONATE_MATS_N} × <GemIcon color={RARITY_INFO[mat].color} size={13} /> {RARITY_INFO[mat].label}</>} xp={GUILD_DONATE_MATS_XP[mat]}
                  done={mg?.donatedMats ?? 0} total={GUILD_DONATIONS_PER_DAY} ok={!!mg && mg.donatedMats < GUILD_DONATIONS_PER_DAY && save.materials[mat] >= GUILD_DONATE_MATS_N}
                  onClick={() => give('mats')} label={save.materials[mat] < GUILD_DONATE_MATS_N ? 'Sem material' : 'Doar'}>
                  <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Material para doar">
                    {(Object.keys(GUILD_DONATE_MATS_XP) as (keyof typeof GUILD_DONATE_MATS_XP)[]).map((r) => (
                      <button key={r} role="radio" aria-checked={mat === r} onClick={() => setMat(r)}
                        className="rounded-lg border py-1 flex flex-col items-center gap-0.5 text-[10.5px] font-bold tabular-nums"
                        style={{ borderColor: mat === r ? RARITY_INFO[r].color : 'rgba(255,255,255,.1)', background: mat === r ? `${RARITY_INFO[r].color}22` : 'transparent' }}
                        {...infoTip(RARITY_INFO[r].label, [`Você tem ${save.materials[r]}`, `Doação: ${GUILD_DONATE_MATS_N} → +${GUILD_DONATE_MATS_XP[r]} XP para a guilda`], RARITY_INFO[r].color)}>
                        <GemIcon color={RARITY_INFO[r].color} size={16} />{save.materials[r]}
                      </button>
                    ))}
                  </div>
                </DailyAction>
              </div>
            </Panel>
            <Panel title="Esta semana" icon="arenas" className="h-full" scroll>
              <StatTile icon="arenas" label="Dano no World Boss" value={fmtPower(Math.round(g.wbDamage))} sub="soma da guilda" />
              <div className="text-[11.5px] text-[var(--ui-dim)] mt-2.5 flex items-center gap-1.5"><ArtIcon name="skull" size={16} /> Bosses diários e World Boss também dão XP para a guilda.</div>
              {g.desc && <div className="text-[12px] text-[var(--ui-text)] mt-2.5 italic">“{g.desc}”</div>}
            </Panel>
          </div>
        )}
        {view === 'members' && (
          <Panel title={`Membros · ${g.members}/${g.maxMembers}`} icon="class" scroll className="h-full">
            {g.requests.length > 0 && (
              <div className="flex flex-col gap-1.5 mb-3">
                <div className="ui-label">Pedidos de entrada</div>
                {g.requests.map((m) => (
                  <div key={m.id} className="ui-card px-2.5 py-1.5 flex items-center gap-2 text-[13px]">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: CLASSES[m.classId].color }} />
                    <b className="truncate">{m.nickname}</b>
                    <span className="text-[12px] text-[var(--ui-dim)] tabular-nums">Nv {m.level} · ⚡ {fmtPower(m.power)}</span>
                    <span className="ml-auto flex gap-1">
                      <button className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => act(online.answerRequest(m.id, true))}>Aceitar</button>
                      <button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => act(online.answerRequest(m.id, false))}>Recusar</button>
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="grid text-[11px] font-black uppercase tracking-wide text-[var(--ui-dim)] px-2 pb-1" style={{ gridTemplateColumns: '28px minmax(0,1fr) 70px 90px 90px 84px' }}>
              <span /><span>Membro</span><span className="text-right">Nível</span><span className="text-right">Poder</span><span className="text-right">Contrib.</span><span />
            </div>
            <div className="flex flex-col gap-px">
              {g.memberList.map((m) => {
                const canPromote = !m.isPlayer && myRole === 'leader' && m.role === 'member';
                const canDemote = !m.isPlayer && myRole === 'leader' && m.role === 'officer';
                const canKick = !m.isPlayer && m.role !== 'leader' && (myRole === 'leader' || (myRole === 'officer' && m.role === 'member'));
                return (
                  <div key={m.id} className={`grid items-center gap-1 px-2 py-1.5 rounded-lg text-[13px] ${m.isPlayer ? 'bg-amber-400/12 ring-1 ring-amber-300/30' : 'odd:bg-white/[0.03]'}`}
                    style={{ gridTemplateColumns: '28px minmax(0,1fr) 70px 90px 90px 84px' }}>
                    <span className="text-center" {...infoTip(ROLE_LABEL[m.role])}>{ROLE_ICON[m.role]}</span>
                    <span className="min-w-0 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: CLASSES[m.classId].color }} {...infoTip(CLASSES[m.classId].name, [], CLASSES[m.classId].color)} />
                      <b className="truncate">{m.nickname}</b>{m.isPlayer && <span className="text-[11px] text-amber-300 shrink-0">você</span>}
                    </span>
                    <span className="text-right tabular-nums">{m.level}</span>
                    <span className="text-right tabular-nums text-amber-200">{fmtPower(m.power)}</span>
                    <span className="text-right tabular-nums text-emerald-300">{fmt(m.contribution)}</span>
                    <span className="flex justify-end gap-1">
                      {canPromote && <button className="ui-btn ui-btn-sm ui-btn-ghost !px-2" aria-label={`Promover ${m.nickname} a Oficial`} {...infoTip('Promover a Oficial')} onClick={() => act(online.setRole(m.id, 'officer'))}>⬆</button>}
                      {canDemote && <button className="ui-btn ui-btn-sm ui-btn-ghost !px-2" aria-label={`Rebaixar ${m.nickname} a Membro`} {...infoTip('Rebaixar a Membro')} onClick={() => act(online.setRole(m.id, 'member'))}>⬇</button>}
                      {canKick && <button className="ui-btn ui-btn-sm ui-btn-danger !px-2" aria-label={`Expulsar ${m.nickname}`} {...infoTip('Expulsar da guilda', [], '#f87171')} onClick={() => act(online.kick(m.id))}>✕</button>}
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>
        )}
        {view === 'ranking' && (
          <Panel title="Ranking de guildas" icon="ranking" scroll className="h-full"><GuildRanking /></Panel>
        )}
      </div>
    </div>
  );
}

function Guild() {
  const save = useGame((s) => s.snap!.save);
  const [g, setG] = useState<GuildDetail | null | undefined>(undefined);
  const [view, setView] = useState<'join' | 'create' | 'ranking'>('join');
  const load = useCallback(() => online.myGuild().then(setG), []);
  const hasInvites = useFriends((s) => s.invites.length > 0);
  useEffect(() => { void load(); const id = setInterval(load, 5000); return () => clearInterval(id); }, [load, save.guild?.id]);
  useEffect(() => { if (!save.guild) void useFriends.getState().refresh(); }, [save.guild]);
  if (g === undefined) return <Empty icon="guild">Carregando…</Empty>;
  if (g) return <MyGuild g={g} refresh={(d) => (d === undefined ? load() : setG(d))} />;
  const canCreate = save.level >= GUILD_CREATE_LEVEL;
  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex-1 text-[13px] text-[var(--ui-text)]">
          Você não está em uma guilda. Guildas dão <b className="text-emerald-300">+ouro, +XP e +dano em chefes</b> para todos os membros.
        </div>
      </div>
      {hasInvites && (
        <Panel title="Convites de amigos" icon="friends" className="shrink-0 max-h-[40%]" scroll>
          <GuildInviteList compact onJoined={() => void load()} />
        </Panel>
      )}
      <SubTabs value={view} onChange={setView} label="Guilda" items={[
        ['join', 'Entrar em uma guilda', 'map'],
        ['create', canCreate ? 'Criar guilda' : `Criar guilda · Nv ${GUILD_CREATE_LEVEL}`, 'forge'],
        ['ranking', 'Ranking de guildas', 'ranking'],
      ]} />
      <div className="flex-1 min-h-0">
        {view === 'join' && <Panel title="Guildas abertas" icon="map" scroll className="h-full"><GuildList onJoined={() => void load()} /></Panel>}
        {view === 'create' && (
          <Panel title="Criar guilda" icon="forge" scroll className="h-full">
            <div className="max-w-[560px] mx-auto"><CreateGuild onDone={() => { setView('join'); void load(); }} /></div>
          </Panel>
        )}
        {view === 'ranking' && <Panel title="Ranking de guildas" icon="ranking" scroll className="h-full"><GuildRanking /></Panel>}
      </div>
    </div>
  );
}

// =====================================================================
/** Menu Ranking (trilho lateral). */
/** Servidor de verdade exige conta: sem login mostra o convite para entrar. */
function NeedAccount({ icon, children }: { icon: string; children: ReactNode }) {
  const openLogin = useAuth((s) => s.openLogin);
  return <Empty icon={icon} action={{ label: 'Entrar numa conta', onClick: openLogin }}>{children}</Empty>;
}
export function RankingTab() {
  const user = useAuth((s) => s.user);
  if (online.requiresAccount && !user) return <NeedAccount icon="ranking">O ranking é com os outros jogadores. Entre numa conta para aparecer nele.</NeedAccount>;
  return <div className="flex flex-col gap-2.5"><Ranking /></div>;
}

/** Menu Guilda (trilho lateral). */
export function GuildTab() {
  const user = useAuth((s) => s.user);
  if (online.requiresAccount && !user) return <NeedAccount icon="guild">Guildas são com outros jogadores. Entre numa conta para entrar ou criar uma.</NeedAccount>;
  return <Guild />;
}

/** Badge da Guilda: check-in pendente. */
export function socialBadges(save: PlayerSaveState) {
  const guild = save.guild && !(save.guild.day === dayKey() && save.guild.checkedIn) ? '•' : '';
  return { guild };
}
