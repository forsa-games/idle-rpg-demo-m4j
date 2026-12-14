// Ranking e Guilda: dois menus próprios no trilho lateral. (Bosses Diários e World Boss ficam no menu Arenas.)
// Os dados de ranking e guilda vêm do serviço online (src/services/), hoje local com bots.
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { stageCompact } from '../data/stages';
import { BASE_CLASSES, CLASSES, classLine } from '../data/classes';
import { RARITY_INFO } from '../data/constants';
import {
  GUILD_BONUS_PER_LEVEL, GUILD_COLORS, GUILD_CREATE_COST, GUILD_CREATE_LEVEL, GUILD_DONATE_MATS_N, GUILD_DONATE_MATS_XP, GUILD_DONATIONS_PER_DAY, GUILD_ICONS,
  ROLE_ICON, ROLE_LABEL,
} from '../data/guilds';
import { dayKey } from '../data/time';
import { online } from '../services/onlineService';
import type { GuildDetail, GuildRankEntry, GuildRankingCategory, GuildSummary, RankingCategory, RankingFilter, RankingPage } from '../services/onlineService';
import { useGame } from '../state/gameStore';
import { guildMirror, syncOnline } from '../state/onlineSync';
import type { BaseClassId, ClassId, PlayerSaveState } from '../types';
import { SectionTitle } from './common';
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
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-1">
        {CATS.map((c) => (
          <button key={c.id} className={`ui-btn ui-btn-sm ${f.category === c.id ? 'ui-btn-gold' : 'ui-btn-ghost'}`} onClick={() => setF({ ...f, category: c.id })}>{c.icon} {c.label}</button>
        ))}
      </div>
      <div className="flex gap-1 flex-wrap">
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
      <div className="text-[11px] text-[var(--ui-dim)]">
        {f.category === 'worldBoss' ? 'Dano somado no World Boss desta semana.' : f.category === 'dailyGold' || f.category === 'dailyXp' ? 'Melhor avanço de hoje (barras de vida tiradas).' : 'Top 100.'} {page ? `${page.total} jogadores.` : 'Carregando…'}
      </div>
      <div className="flex flex-col gap-px">
        {page?.top.map((e) => <RankRow key={e.id} e={e} cat={f.category} />)}
        {page && page.top.length === 0 && <div className="ui-card p-3 text-center text-[var(--ui-dim)]">Ninguém pontuou ainda.</div>}
      </div>
      {page && !meInTop && (
        <div className="sticky bottom-0 pt-1 bg-[rgb(19,15,27)]">
          {page.me ? <RankRow e={page.me} cat={f.category} /> : <div className="ui-card p-2 text-center text-[12px] text-[var(--ui-dim)]">Você ainda não pontuou nesta categoria{f.classId || f.base !== 'all' ? ' / filtro' : ''}.</div>}
        </div>
      )}
    </div>
  );
}

// =====================================================================
//  Guilda
// =====================================================================
function GuildBadge({ g, size = 30 }: { g: { icon: string; color: string }; size?: number }) {
  return <span className="rounded-lg border-2 border-[var(--ui-line)] flex items-center justify-center shrink-0" style={{ width: size + 10, height: size + 10, fontSize: size * 0.7, background: `radial-gradient(circle, ${g.color}88, #140d1c 85%)` }}>{g.icon}</span>;
}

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
  const create = async () => {
    if (!okName || !okTag) return setErr('Nome com 3–24 letras e tag com 3–4 letras/números.');
    let paid = false;
    dispatch((e) => { paid = e.payGuildCreation(); });
    if (!paid) return setErr(`Requer Nv ${GUILD_CREATE_LEVEL} e ${fmt(GUILD_CREATE_COST)} de ouro.`);
    const g = await online.createGuild({ name, tag, icon, color, desc, minLevel, minPower: 0, approval });
    dispatch((e) => e.setGuild(guildMirror(g, e.save.profile.id)));
    onDone();
  };
  return (
    <Card color={color}>
      <div className="flex items-center gap-2"><GuildBadge g={{ icon, color }} /><div className="font-black text-[15px]">Criar guilda</div></div>
      <input className="ui-chip px-2 py-1.5 text-[13px] bg-[var(--ui-raise)] rounded-md" placeholder="Nome da guilda" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="flex gap-1.5">
        <input className="ui-chip px-2 py-1.5 text-[13px] bg-[var(--ui-raise)] rounded-md w-24 uppercase" placeholder="TAG" maxLength={4} value={tag} onChange={(e) => setTag(e.target.value.replace(/[^A-Za-z0-9]/g, ''))} />
        <input className="ui-chip px-2 py-1.5 text-[13px] bg-[var(--ui-raise)] rounded-md flex-1" placeholder="Descrição (opcional)" maxLength={80} value={desc} onChange={(e) => setDesc(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-1">{GUILD_ICONS.map((i) => <button key={i} className={`ui-btn ui-btn-sm ${icon === i ? 'ui-btn-gold' : 'ui-btn-ghost'} px-1.5`} onClick={() => setIcon(i)}>{i}</button>)}</div>
      <div className="flex flex-wrap gap-1">{GUILD_COLORS.map((c) => <button key={c} className="w-6 h-6 rounded-full border-2" style={{ background: c, borderColor: color === c ? '#fff' : '#0d0912' }} onClick={() => setColor(c)} />)}</div>
      <div className="flex items-center gap-2 text-[12px]">
        <span>Nível mínimo:</span>
        <input type="number" min={1} max={1000} className="ui-chip px-2 py-1 bg-[var(--ui-raise)] rounded-md w-20" value={minLevel} onChange={(e) => setMinLevel(Math.max(1, Number(e.target.value) || 1))} />
        <button className={`ui-btn ui-btn-sm ${approval ? 'ui-btn-cyan' : 'ui-btn-ghost'}`} onClick={() => setApproval(!approval)}>{approval ? '✔ Com aprovação' : 'Entrada livre'}</button>
      </div>
      {err && <div className="text-[12px] text-red-300">{err}</div>}
      <div className="flex gap-1.5">
        <button className={`ui-btn flex-1 ${canPay ? 'ui-btn-gold' : 'ui-btn-ghost'}`} disabled={!canPay} onClick={create}>🏰 Criar · 🪙 {fmt(GUILD_CREATE_COST)}</button>
        <button className="ui-btn ui-btn-ghost" onClick={onDone}>Cancelar</button>
      </div>
      {save.level < GUILD_CREATE_LEVEL && <div className="text-[11px] text-[var(--ui-dim)]">Criar guilda libera no Nv {GUILD_CREATE_LEVEL}. Entrar em uma guilda é livre.</div>}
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
    else if (r.status === 'requested') { setMsg(`Pedido enviado para ${g.name}. A resposta chega em alguns segundos.`); setPending(g.id); }
    else setMsg(r.reason);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <input className="ui-chip px-2 py-1.5 text-[13px] bg-[var(--ui-raise)] rounded-md" placeholder="🔍 Buscar por nome ou tag" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <div className="text-[12px] text-amber-200">{msg}</div>}
      {list.map((g) => {
        const full = g.members >= g.maxMembers;
        const ok = save.level >= g.minLevel && !full;
        return (
          <div key={g.id} className="ui-card p-2 flex items-center gap-2">
            <GuildBadge g={g} size={22} />
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-black truncate"><span style={{ color: g.color }}>[{g.tag}]</span> {g.name} <span className="text-[11px] text-amber-200">Nv {g.level}</span></div>
              <div className="text-[10px] text-[var(--ui-dim)] truncate">👥 {g.members}/{g.maxMembers} · ⚡ {fmtPower(g.totalPower)} · {g.minLevel > 1 ? `Nv ${g.minLevel}+` : 'sem requisito'} · {g.approval ? 'com aprovação' : 'entrada livre'}</div>
              <div className="text-[10px] text-[var(--ui-dim)] truncate">{g.desc}</div>
            </div>
            <button className={`ui-btn ui-btn-sm ${ok && !pending ? 'ui-btn-primary' : 'ui-btn-ghost'}`} disabled={!ok || !!pending} onClick={() => join(g)}
              title={full ? 'Guilda cheia' : save.level < g.minLevel ? `Requer Nv ${g.minLevel}` : ''}>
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

function MyGuild({ g, refresh }: { g: GuildDetail; refresh: (d?: GuildDetail | null) => void }) {
  const snap = useGame((s) => s.snap!);
  const engine = useGame((s) => s.engine!);
  const dispatch = useGame((s) => s.dispatch);
  const resync = useResync();
  const save = snap.save;
  const mg = save.guild;
  const myRole = g.memberList.find((m) => m.isPlayer)?.role ?? 'member';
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
  return (
    <div className="flex flex-col gap-2">
      <Card color={g.color}>
        <div className="flex items-center gap-2">
          <GuildBadge g={g} />
          <div className="flex-1 min-w-0">
            <div className="font-black text-[16px] truncate"><span style={{ color: g.color }}>[{g.tag}]</span> {g.name}</div>
            <div className="text-[11px] text-[var(--ui-dim)] truncate">{g.desc || 'Sem descrição.'}</div>
          </div>
          <div className="text-right">
            <div className="text-[18px] font-black text-amber-200">Nv {g.level}</div>
            <div className="text-[10px] text-[var(--ui-dim)]">👥 {g.members}/{g.maxMembers}</div>
          </div>
        </div>
        <div className="ui-bar h-2.5"><div className="ui-fill" style={{ width: `${Math.min(100, (g.xp / g.xpToNext) * 100)}%`, background: `linear-gradient(${g.color},#6d28d9)` }} /></div>
        <div className="text-[11px] text-[var(--ui-dim)]">XP da guilda {fmt(g.xp)}/{fmt(g.xpToNext)} · Bônus para todos: <b className="text-emerald-300">+{Math.round(g.level * b.gold * 100)}% ouro · +{(g.level * b.xp * 100).toFixed(1).replace('.', ',')}% XP · +{Math.round(g.level * b.bossDmg * 100)}% dano em chefes</b></div>
        <div className="text-[11px] text-[var(--ui-dim)]">🌍 Dano da guilda no World Boss desta semana: <b className="text-[var(--ui-text)]">{fmtPower(Math.round(g.wbDamage))}</b></div>
      </Card>

      <SectionTitle>Contribuição de hoje</SectionTitle>
      <div className="ui-tabs">
        <button className={`ui-btn ui-btn-sm flex flex-col leading-tight ${mg && !mg.checkedIn ? 'ui-btn-primary' : 'ui-btn-ghost'}`} disabled={!mg || mg.checkedIn} onClick={() => give('checkin')}>
          <span>✅ Check-in</span><span className="text-[10px]">{mg?.checkedIn ? 'feito' : 'grátis'}</span>
        </button>
        <button className={`ui-btn ui-btn-sm flex flex-col leading-tight ${mg && mg.donatedGold < GUILD_DONATIONS_PER_DAY && save.gold >= goldCost ? 'ui-btn-gold' : 'ui-btn-ghost'}`}
          disabled={!mg || mg.donatedGold >= GUILD_DONATIONS_PER_DAY || save.gold < goldCost} onClick={() => give('gold')}>
          <span>🪙 Doar ouro</span><span className="text-[10px]">{fmtPower(goldCost)} · {mg?.donatedGold ?? 0}/{GUILD_DONATIONS_PER_DAY}</span>
        </button>
        <div className="flex flex-col gap-1">
          <select className="ui-chip text-[11px] px-1 py-0.5 bg-[var(--ui-raise)] rounded" value={mat} onChange={(e) => setMat(e.target.value as typeof mat)}>
            {(Object.keys(GUILD_DONATE_MATS_XP) as (keyof typeof GUILD_DONATE_MATS_XP)[]).map((r) => <option key={r} value={r}>{RARITY_INFO[r].label} ({save.materials[r]})</option>)}
          </select>
          <button className="ui-btn ui-btn-sm ui-btn-ghost" disabled={!mg || mg.donatedMats >= GUILD_DONATIONS_PER_DAY || save.materials[mat] < GUILD_DONATE_MATS_N} onClick={() => give('mats')}>
            💎 Doar {GUILD_DONATE_MATS_N} · {mg?.donatedMats ?? 0}/{GUILD_DONATIONS_PER_DAY}
          </button>
        </div>
      </div>
      <div className="text-[11px] text-[var(--ui-dim)]">Bosses Diários e World Boss também dão XP para a guilda.</div>

      {g.requests.length > 0 && (
        <>
          <SectionTitle>Pedidos de entrada</SectionTitle>
          {g.requests.map((m) => (
            <div key={m.id} className="ui-card p-1.5 flex items-center gap-2 text-[12px]">
              <span className="flex-1 truncate"><b>{m.nickname}</b> <span style={{ color: CLASSES[m.classId].color }}>{CLASSES[m.classId].name}</span> · Nv {m.level} · ⚡ {fmtPower(m.power)}</span>
              <button className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => act(online.answerRequest(m.id, true))}>Aceitar</button>
              <button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => act(online.answerRequest(m.id, false))}>Recusar</button>
            </div>
          ))}
        </>
      )}

      <SectionTitle>Membros</SectionTitle>
      <div className="flex flex-col gap-px">
        {g.memberList.map((m) => (
          <div key={m.id} className={`flex items-center gap-2 px-2 py-1 rounded-md text-[12px] ${m.isPlayer ? 'bg-amber-400/15' : 'odd:bg-white/[0.03]'}`}>
            <span title={ROLE_LABEL[m.role]} className="w-5 text-center">{ROLE_ICON[m.role]}</span>
            <div className="flex-1 min-w-0">
              <div className="font-bold truncate">{m.nickname}{m.isPlayer && <span className="text-amber-300"> (você)</span>} <span className="text-[10px] text-[var(--ui-dim)]">{ROLE_LABEL[m.role]}</span></div>
              <div className="text-[10px] truncate" style={{ color: CLASSES[m.classId].color }}>{CLASSES[m.classId].name} · Nv {m.level} · ⚡ {fmtPower(m.power)} · 🤝 {fmt(m.contribution)}</div>
            </div>
            {!m.isPlayer && myRole === 'leader' && m.role === 'member' && <button className="ui-btn ui-btn-sm ui-btn-ghost" title="Promover a Oficial" onClick={() => act(online.setRole(m.id, 'officer'))}>⬆</button>}
            {!m.isPlayer && myRole === 'leader' && m.role === 'officer' && <button className="ui-btn ui-btn-sm ui-btn-ghost" title="Rebaixar a Membro" onClick={() => act(online.setRole(m.id, 'member'))}>⬇</button>}
            {!m.isPlayer && (myRole === 'leader' || (myRole === 'officer' && m.role === 'member')) && m.role !== 'leader' && <button className="ui-btn ui-btn-sm ui-btn-danger" title="Expulsar" onClick={() => act(online.kick(m.id))}>✖</button>}
          </div>
        ))}
      </div>

      <SectionTitle>Ranking de guildas</SectionTitle>
      <GuildRanking />

      <div className="mt-1">
        {confirmLeave ? (
          <div className="flex gap-2">
            <button className="ui-btn ui-btn-danger flex-1" onClick={async () => { await online.leaveGuild(); dispatch((e) => e.setGuild(null)); refresh(null); setConfirmLeave(false); }}>Sim, sair</button>
            <button className="ui-btn ui-btn-ghost flex-1" onClick={() => setConfirmLeave(false)}>Cancelar</button>
          </div>
        ) : <button className="ui-btn ui-btn-ghost w-full" onClick={() => setConfirmLeave(true)}>🚪 Sair da guilda{myRole === 'leader' ? ' (a liderança passa para outro membro)' : ''}</button>}
      </div>
    </div>
  );
}

function Guild() {
  const save = useGame((s) => s.snap!.save);
  const [g, setG] = useState<GuildDetail | null | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  const load = useCallback(() => online.myGuild().then(setG), []);
  useEffect(() => { void load(); const id = setInterval(load, 5000); return () => clearInterval(id); }, [load, save.guild?.id]);
  if (g === undefined) return <div className="text-[var(--ui-dim)]">Carregando…</div>;
  if (g) return <MyGuild g={g} refresh={(d) => (d === undefined ? load() : setG(d))} />;
  return (
    <div className="flex flex-col gap-2">
      <div className="ui-card p-2.5 text-[12px] text-[var(--ui-dim)] leading-snug">
        Guildas dão bônus para todos os membros (<b className="text-emerald-300">ouro, XP e dano em chefes</b>) que crescem com o nível da guilda. O nível sobe com check-in, doações e com os Bosses Diários e o World Boss de cada membro.
      </div>
      {creating ? <CreateGuild onDone={() => { setCreating(false); void load(); }} /> : <button className="ui-btn ui-btn-gold" onClick={() => setCreating(true)}>🏰 Criar guilda</button>}
      <SectionTitle>Guildas</SectionTitle>
      <GuildList onJoined={() => void load()} />
      <SectionTitle>Ranking de guildas</SectionTitle>
      <GuildRanking />
    </div>
  );
}

// =====================================================================
/** Menu Ranking (trilho lateral). */
export function RankingTab() {
  return <div className="flex flex-col gap-2.5"><Ranking /></div>;
}

/** Menu Guilda (trilho lateral). */
export function GuildTab() {
  return <div className="flex flex-col gap-2.5"><Guild /></div>;
}

/** Badge da Guilda: check-in pendente. */
export function socialBadges(save: PlayerSaveState) {
  const guild = save.guild && !(save.guild.day === dayKey() && save.guild.checkedIn) ? '•' : '';
  return { guild };
}
