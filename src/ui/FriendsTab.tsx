// Menu Amigos: lista (online primeiro), pedidos recebidos/enviados e busca por nickname.
// Dados pelo serviço de amigos (src/services/friendService.ts): com o Supabase ligado,
// jogadores de verdade; sem ele, local (só você).
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CLASSES } from '../data/classes';
import { PROMOTIONS } from '../data/promotions';
import { stageCompact } from '../data/stages';
import { characterPreviewURL } from '../renderer/sprites';
import { MAX_FRIENDS, friends } from '../services/friendService';
import type { FriendProfile, FriendRelation, FriendResult, FriendSearchResult } from '../services/friendService';
import { useAuth } from '../state/authStore';
import { useFriends } from '../state/friendsStore';
import { useGame } from '../state/gameStore';
import { computeCombatPower } from '../engine/stats';
import { maxUnlockedAct } from '../data/acts';
import { fmtPower } from './Hud';
import { Empty, KV, Panel, SubTabs } from './menuKit';
import { infoTip } from './Tooltip';
import { GuildInviteList, InviteToGuildButton } from './GuildInvites';

type View = 'list' | 'requests' | 'add';

/** "online" · "há 5 min" · "há 3 h" · "há 2 dias" */
function seen(p: FriendProfile) {
  if (p.online) return 'online';
  const m = Math.max(1, Math.round((Date.now() - p.lastSeen) / 60_000));
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `há ${h} h`;
  return `há ${Math.round(h / 24)} dias`;
}
const promoName = (rank: number) => (rank > 0 ? PROMOTIONS[Math.min(rank, PROMOTIONS.length) - 1]?.name ?? '—' : 'Sem promoção');

function Dot({ online }: { online: boolean }) {
  return <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${online ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-white/20'}`} aria-label={online ? 'online' : 'offline'} />;
}

/** Linha de jogador: status, nome (+guilda), classe, nível, Poder, fase e ações à direita. */
function PlayerRow({ p, active, onClick, right, sub }: { p: FriendProfile; active?: boolean; onClick?: () => void; right?: ReactNode; sub?: ReactNode }) {
  const cls = CLASSES[p.classId];
  return (
    <div className={`grid items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] ${onClick ? 'cursor-pointer hover:bg-white/[0.06]' : ''} ${active ? 'bg-amber-400/12 ring-1 ring-amber-300/40' : 'odd:bg-white/[0.03]'}`}
      style={{ gridTemplateColumns: '14px minmax(0,1fr) 64px 84px auto' }} onClick={onClick}
      role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(); } : undefined}>
      <Dot online={p.online} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <b className="truncate">{p.nickname}</b>
          {p.guildTag && <span className="text-[11px] font-black shrink-0" style={{ color: p.guildColor ?? undefined }}>[{p.guildTag}]</span>}
        </div>
        <div className="text-[11px] text-[var(--ui-dim)] truncate">
          <span style={{ color: cls.color }}>{cls.name}</span> · {stageCompact(Math.max(1, p.maxAct))} · {sub ?? seen(p)}
        </div>
      </div>
      <span className="text-right tabular-nums">Nv {p.level}</span>
      <span className="text-right tabular-nums text-amber-200">⚡ {fmtPower(p.power)}</span>
      <span className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>{right}</span>
    </div>
  );
}

export function FriendsTab() {
  const save = useGame((s) => s.snap!.save);
  const user = useAuth((s) => s.user);
  const openLogin = useAuth((s) => s.openLogin);
  const { data, invites, loaded, error, busy, refresh, act } = useFriends();
  const requestCount = data.incoming.length + invites.length;
  const [view, setView] = useState<View>('list');
  const [sel, setSel] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [msg, setMsg] = useState<FriendResult | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<FriendSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => { void refresh(); }, [refresh]);
  // aviso some sozinho
  useEffect(() => { if (!msg) return; const id = setTimeout(() => setMsg(null), 4000); return () => clearTimeout(id); }, [msg]);
  // busca com atraso (não dispara a cada letra)
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults(null); return; }
    setSearching(true);
    const id = setTimeout(() => {
      friends.search(term).then(setResults).catch(() => setResults([])).finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(id);
  }, [q, data]);

  const sorted = useMemo(() => [...data.friends].sort((a, b) => Number(b.online) - Number(a.online) || b.power - a.power), [data.friends]);
  const onlineCount = data.friends.filter((f) => f.online).length;
  const selected = data.friends.find((f) => f.id === sel) ?? null;

  if (friends.requiresAccount && !user) {
    return <Empty icon="friends" action={{ label: 'Entrar numa conta', onClick: openLogin }}>A lista de amigos fica guardada na sua conta. Entre para adicionar amigos.</Empty>;
  }

  const run = async (id: string, fn: () => Promise<FriendResult>) => { setMsg(await act(id, fn)); };
  const relationBtn = (p: FriendProfile, rel: FriendRelation) => {
    const dis = busy === p.id;
    if (rel === 'friend') return <span className="ui-chip text-emerald-300 font-black">✓ Amigo</span>;
    if (rel === 'outgoing') return <button className="ui-btn ui-btn-ghost ui-btn-sm" disabled={dis} onClick={() => run(p.id, () => friends.remove(p.id))} {...infoTip('Pedido enviado', ['Clique para cancelar o pedido.'])}>⏳ Enviado</button>;
    if (rel === 'incoming') return <button className="ui-btn ui-btn-primary ui-btn-sm" disabled={dis} onClick={() => run(p.id, () => friends.respond(p.id, true))}>Aceitar</button>;
    return <button className="ui-btn ui-btn-gold ui-btn-sm" disabled={dis || data.friends.length >= MAX_FRIENDS} onClick={() => run(p.id, () => friends.request(p.id))}>+ Adicionar</button>;
  };

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) 300px' }}>
      <div className="flex flex-col gap-3 min-h-0">
        <SubTabs value={view} onChange={setView} label="Amigos" items={[
          ['list', `Amigos · ${data.friends.length}/${MAX_FRIENDS}`, 'friends'],
          ['requests', 'Pedidos', 'chest', requestCount ? String(requestCount) : undefined],
          ['add', 'Adicionar', 'map'],
        ]} />
        {msg && (
          <div role="status" className={`shrink-0 px-3 py-2 rounded-lg text-[13px] font-bold ui-anim-in ${msg.ok ? 'bg-emerald-400/12 text-emerald-200' : 'bg-red-500/12 text-red-200'}`}>
            {msg.ok ? msg.info : msg.error}
          </div>
        )}
        {error && <div role="alert" className="shrink-0 px-3 py-2 rounded-lg text-[13px] bg-red-500/12 text-red-200">{error}</div>}

        {view === 'list' && (
          <Panel title={`Amigos · ${onlineCount} online`} icon="friends" scroll className="flex-1 min-h-0">
            {!loaded ? <Empty icon="friends">Carregando…</Empty>
              : sorted.length === 0 ? <Empty icon="friends" action={{ label: 'Procurar jogadores', onClick: () => setView('add') }}>Você ainda não tem amigos.</Empty>
              : (
                <div className="flex flex-col gap-px">
                  {sorted.map((f) => (
                    <PlayerRow key={f.id} p={f} active={sel === f.id} onClick={() => { setSel(f.id); setConfirmRemove(null); }} />
                  ))}
                </div>
              )}
          </Panel>
        )}

        {view === 'requests' && (
          <Panel title="Pedidos" icon="chest" scroll className="flex-1 min-h-0">
            {invites.length > 0 && <>
              <div className="ui-label mb-1">Convites de guilda · {invites.length}</div>
              <div className="mb-3"><GuildInviteList /></div>
            </>}
            <div className="ui-label mb-1">Pedidos de amizade · {data.incoming.length}</div>
            {data.incoming.length === 0 ? <div className="text-[12.5px] text-[var(--ui-dim)] px-1 pb-3">Nenhum pedido recebido.</div> : (
              <div className="flex flex-col gap-px mb-3">
                {data.incoming.map((r) => (
                  <PlayerRow key={r.profile.id} p={r.profile} right={<>
                    <button className="ui-btn ui-btn-primary ui-btn-sm" disabled={busy === r.profile.id} onClick={() => run(r.profile.id, () => friends.respond(r.profile.id, true))}>Aceitar</button>
                    <button className="ui-btn ui-btn-ghost ui-btn-sm" disabled={busy === r.profile.id} onClick={() => run(r.profile.id, () => friends.respond(r.profile.id, false))}>Recusar</button>
                  </>} />
                ))}
              </div>
            )}
            <div className="ui-label mb-1">Enviados · {data.outgoing.length}</div>
            {data.outgoing.length === 0 ? <div className="text-[12.5px] text-[var(--ui-dim)] px-1">Nenhum pedido esperando resposta.</div> : (
              <div className="flex flex-col gap-px">
                {data.outgoing.map((r) => (
                  <PlayerRow key={r.profile.id} p={r.profile} sub="esperando resposta" right={
                    <button className="ui-btn ui-btn-ghost ui-btn-sm" disabled={busy === r.profile.id} onClick={() => run(r.profile.id, () => friends.remove(r.profile.id))}>Cancelar</button>
                  } />
                ))}
              </div>
            )}
          </Panel>
        )}

        {view === 'add' && (
          <Panel title="Procurar jogador" icon="map" fill className="flex-1 min-h-0">
            <input autoFocus className="ui-card px-3 py-2 text-[14px] text-white placeholder:text-[var(--ui-dim)] outline-none focus:shadow-[0_0_0_2px_#f5c451] shrink-0"
              aria-label="Buscar jogador pelo nickname" placeholder="🔍 Nickname (mín. 2 letras)" value={q} maxLength={24} onChange={(e) => setQ(e.target.value)} />
            <div className="flex-1 min-h-0 overflow-y-auto ui-scroll mt-2">
              {q.trim().length < 2 ? <Empty icon="map">Digite parte do nickname do jogador.</Empty>
                : searching && !results ? <Empty icon="map">Procurando…</Empty>
                : results && results.length === 0 ? <Empty icon="map">Ninguém encontrado com esse nome.</Empty>
                : (
                  <div className="flex flex-col gap-px">
                    {(results ?? []).map((r) => <PlayerRow key={r.profile.id} p={r.profile} right={relationBtn(r.profile, r.relation)} />)}
                  </div>
                )}
            </div>
          </Panel>
        )}
      </div>

      {/* perfil do amigo selecionado (ou o seu, que é o que os outros veem) */}
      <Panel title={selected ? 'Perfil do amigo' : 'Seu perfil'} icon="class" scroll className="h-full">
        {(() => {
          const p: FriendProfile = selected ?? {
            id: 'me', nickname: save.profile.nickname || 'sem nick', classId: save.classId, level: save.level, power: computeCombatPower(save),
            maxAct: maxUnlockedAct(save), promotion: save.promotionRank ?? 0, guildTag: save.guild?.tag ?? null, guildColor: save.guild?.color ?? null,
            online: true, lastSeen: Date.now(),
          };
          const cls = CLASSES[p.classId];
          return (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col items-center gap-1 py-1">
                <img src={characterPreviewURL(p.classId)} alt="" className="w-[140px] max-w-none" style={{ imageRendering: 'pixelated' }} />
                <div className="flex items-center gap-1.5 text-[17px] font-black">
                  <Dot online={p.online} />{p.nickname}
                  {p.guildTag && <span className="text-[12px]" style={{ color: p.guildColor ?? undefined }}>[{p.guildTag}]</span>}
                </div>
                <div className="text-[12.5px]" style={{ color: cls.color }}>{cls.name}</div>
              </div>
              <div className="ui-card px-2.5 py-1">
                <KV k="Nível" v={p.level} />
                <KV k="Poder" v={`⚡ ${fmtPower(p.power)}`} color="#fde68a" />
                <KV k="Fase mais alta" v={stageCompact(Math.max(1, p.maxAct))} />
                <KV k="Promoção" v={promoName(p.promotion)} />
                <KV k={selected ? 'Visto' : 'Status'} v={seen(p)} color={p.online ? '#6ee7b7' : undefined} />
                {selected && <KV k="Amigos desde" v={new Date(selected.since).toLocaleDateString('pt-BR')} />}
              </div>
              {selected && <InviteToGuildButton key={selected.id} friend={selected} />}
              {selected ? (
                confirmRemove === selected.id ? (
                  <div className="flex items-center gap-1.5 justify-end ui-anim-in">
                    <span className="text-[12px] text-red-200 font-bold mr-auto">Remover {selected.nickname}?</span>
                    <button className="ui-btn ui-btn-danger ui-btn-sm" disabled={busy === selected.id} onClick={() => { void run(selected.id, () => friends.remove(selected.id)); setSel(null); setConfirmRemove(null); }}>Remover</button>
                    <button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setConfirmRemove(null)}>Cancelar</button>
                  </div>
                ) : (
                  <button className="text-[12px] text-[var(--ui-dim)] hover:text-red-300 hover:underline self-end" onClick={() => setConfirmRemove(selected.id)}>Remover amigo</button>
                )
              ) : (
                <p className="text-[12px] text-[var(--ui-dim)] text-center">É isso que os outros jogadores veem. Clique num amigo para ver o perfil dele.</p>
              )}
            </div>
          );
        })()}
      </Panel>
    </div>
  );
}

/** Badge do menu: pedidos de amizade e convites de guilda recebidos. */
export function useFriendBadge() {
  return useFriends((s) => s.data.incoming.length + s.invites.length);
}
