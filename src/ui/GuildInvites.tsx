// Convites de guilda: recebidos (lista com Entrar/Recusar) e o botão "Convidar para a guilda"
// do perfil do amigo. Usado no menu Amigos e no menu Guilda (quando você não tem guilda).
// Dados no friendsStore; regras no servidor (supabase/migrations/20261219000000_guild_invites.sql).
import { useState } from 'react';
import { online } from '../services/onlineService';
import type { GuildInvite } from '../services/onlineService';
import type { FriendProfile } from '../services/friendService';
import { useFriends } from '../state/friendsStore';
import { useGame } from '../state/gameStore';
import { guildMirror } from '../state/onlineSync';
import { infoTip } from './Tooltip';

export function GuildBadge({ g, size = 30 }: { g: { icon: string; color: string }; size?: number }) {
  return <span className="rounded-lg border-2 border-[var(--ui-line)] flex items-center justify-center shrink-0" style={{ width: size + 10, height: size + 10, fontSize: size * 0.7, background: `radial-gradient(circle, ${g.color}88, #140d1c 85%)` }}>{g.icon}</span>;
}

type Note = { ok: boolean; text: string } | null;

function ago(at: number) {
  const h = Math.max(0, Math.round((Date.now() - at) / 3_600_000));
  return h < 1 ? 'agora há pouco' : h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`;
}

/** Convites recebidos. `onJoined` roda depois de entrar (ex.: recarregar o menu Guilda). */
export function GuildInviteList({ onJoined, compact }: { onJoined?: () => void; compact?: boolean }) {
  const invites = useFriends((s) => s.invites);
  const refresh = useFriends((s) => s.refresh);
  const dispatch = useGame((s) => s.dispatch);
  const inGuild = useGame((s) => !!s.snap!.save.guild);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<Note>(null);

  const answer = async (inv: GuildInvite, accept: boolean) => {
    if (busy) return;
    setBusy(inv.guildId);
    try {
      const r = await online.answerInvite(inv.guildId, accept);
      if (r.status === 'joined') {
        dispatch((e) => e.setGuild(guildMirror(r.guild, e.save.profile.id)));
        setNote({ ok: true, text: `Você entrou na [${r.guild.tag}] ${r.guild.name}!` });
        onJoined?.();
      } else if (r.status === 'declined') setNote({ ok: true, text: 'Convite recusado.' });
      else setNote({ ok: false, text: r.reason });
      await refresh();
    } catch {
      setNote({ ok: false, text: 'Não deu certo. Tente de novo.' });
    } finally {
      setBusy(null);
    }
  };

  if (!invites.length && !note) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {note && <div role="status" className={`px-3 py-1.5 rounded-lg text-[12.5px] font-bold ui-anim-in ${note.ok ? 'bg-emerald-400/12 text-emerald-200' : 'bg-red-500/12 text-red-200'}`}>{note.text}</div>}
      {invites.map((inv) => {
        const full = inv.members >= inv.maxMembers;
        const dis = !!busy || inGuild || full;
        return (
          <div key={inv.guildId} className={`ui-card ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} flex items-center gap-3`} style={{ boxShadow: `inset 3px 0 0 ${inv.color}` }}>
            <GuildBadge g={inv} size={compact ? 22 : 28} />
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-black truncate"><span style={{ color: inv.color }}>[{inv.tag}]</span> {inv.name}</div>
              <div className="text-[11.5px] text-[var(--ui-dim)] truncate">
                <b className="text-[var(--ui-text)]">{inv.inviter}</b> te convidou · Nv {inv.level} · 👥 {inv.members}/{inv.maxMembers} · {ago(inv.at)}
              </div>
            </div>
            <span className="flex gap-1 shrink-0" {...(inGuild ? infoTip('Você já tem guilda', ['Saia da sua guilda para aceitar este convite.']) : full ? infoTip('Guilda cheia', ['Espere abrir uma vaga.']) : {})}>
              <button className="ui-btn ui-btn-primary ui-btn-sm" disabled={dis} onClick={() => answer(inv, true)}>{full ? 'Cheia' : 'Entrar'}</button>
              <button className="ui-btn ui-btn-ghost ui-btn-sm" disabled={!!busy} onClick={() => answer(inv, false)}>Recusar</button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Botão do perfil do amigo: convidar / convite enviado (cancelar) / já está numa guilda. */
export function InviteToGuildButton({ friend }: { friend: FriendProfile }) {
  const guild = useGame((s) => s.snap!.save.guild);
  const invited = useFriends((s) => s.invited.includes(friend.id));
  const refresh = useFriends((s) => s.refresh);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  if (!guild) return null;
  const run = async (fn: () => ReturnType<typeof online.inviteFriend>) => {
    setBusy(true);
    try {
      const r = await fn();
      setNote(r.ok ? { ok: true, text: r.info } : { ok: false, text: r.error });
      await refresh();
    } catch {
      setNote({ ok: false, text: 'Não deu certo. Tente de novo.' });
    } finally {
      setBusy(false);
    }
  };

  const inMine = friend.guildTag != null && friend.guildTag === guild.tag;
  let body;
  if (inMine) body = <div className="ui-chip justify-center text-emerald-300 font-black">✓ Na sua guilda</div>;
  else if (guild.role === 'member') body = <p className="text-[11.5px] text-[var(--ui-dim)] text-center">Só o líder e os oficiais da [{guild.tag}] podem convidar.</p>;
  else if (friend.guildTag) body = <button className="ui-btn ui-btn-ghost ui-btn-sm w-full" disabled>Já está na guilda [{friend.guildTag}]</button>;
  else if (invited) body = (
    <button className="ui-btn ui-btn-ghost ui-btn-sm w-full" disabled={busy} onClick={() => run(() => online.cancelInvite(friend.id))}
      {...infoTip('Convite enviado', ['Seu amigo vê o convite nos Pedidos do menu Amigos e no menu Guilda.', 'Clique para cancelar.'])}>
      ⏳ Convite enviado · cancelar
    </button>
  );
  else body = (
    <button className="ui-btn ui-btn-gold ui-btn-sm w-full" disabled={busy} onClick={() => run(() => online.inviteFriend(friend.id))}
      {...infoTip('Convidar para a guilda', [`${friend.nickname} entra na [${guild.tag}] com um clique, sem precisar de aprovação nem do nível mínimo.`, 'O convite vale 7 dias.'])}>
      <span style={{ color: guild.color }}>{guild.icon}</span> Convidar para a [{guild.tag}]
    </button>
  );
  return (
    <div className="flex flex-col gap-1">
      {body}
      {note && <div role="status" className={`text-[11.5px] font-bold text-center ui-anim-in ${note.ok ? 'text-emerald-300' : 'text-red-300'}`}>{note.text}</div>}
    </div>
  );
}
