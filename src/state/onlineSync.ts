// Ponte jogo ↔ serviço online (só modo Rápido):
// - publica o jogador (nick, classe, nível, Poder, ato, World Boss, bosses diários) a cada SYNC_MS;
// - fecha a semana do World Boss quando ela vira (o serviço calcula a posição) e libera o resgate;
// - envia o XP de guilda gerado por atividade (bosses) e mantém a cópia local da guilda (nível → bônus).
import { CLASSES } from '../data/classes';
import { maxUnlockedAct } from '../data/acts';
import type { GameEngine } from '../engine/GameEngine';
import { computeCombatPower } from '../engine/stats';
import { online } from '../services/onlineService';
import type { GuildDetail, OnlinePlayer } from '../services/onlineService';
import { friends } from '../services/friendService';
import type { PublicProfile } from '../services/friendService';
import { useFriends } from './friendsStore';
import { useAuth } from './authStore';

const SYNC_MS = 15_000;

export function toOnlinePlayer(e: GameEngine): OnlinePlayer {
  const s = e.save;
  return {
    id: s.profile.id, nickname: s.profile.nickname, classId: s.classId, base: CLASSES[s.classId].base, level: s.level,
    power: computeCombatPower(s), maxAct: maxUnlockedAct(s),
    wbWeek: s.worldBoss.week, wbDamage: Math.round(s.worldBoss.damage), wbBars: s.worldBoss.bars,
    day: s.daily.day, dailyGold: s.daily.best.gold, dailyXp: s.daily.best.xp,
  };
}

/** Perfil público para a lista de amigos. */
export function toPublicProfile(e: GameEngine): PublicProfile {
  const s = e.save;
  return {
    nickname: s.profile.nickname, classId: s.classId, level: s.level, power: computeCombatPower(s), maxAct: maxUnlockedAct(s),
    promotion: s.promotionRank ?? 0, guildTag: s.guild?.tag ?? null, guildColor: s.guild?.color ?? null,
  };
}

/** Copia a guilda do serviço para o save (nível, cargo). */
export const guildMirror = (g: GuildDetail | null, _playerId?: string) =>
  g ? { id: g.id, name: g.name, tag: g.tag, icon: g.icon, color: g.color, level: g.level, role: g.memberList.find((m) => m.isPlayer)?.role ?? 'member' } : null;

let busy = false;
/** Uma passada de sincronização. `dispatch` aplica mudanças no engine e salva. */
export async function syncOnline(getEngine: () => GameEngine | null, dispatch: (fn: (e: GameEngine) => void) => void) {
  const e = getEngine();
  if (!e || busy || e.save.mode !== 'fast') return;
  busy = true;
  try {
    // semana do World Boss virou? fecha a anterior no serviço
    let closed: ReturnType<GameEngine['rollWorldBossWeek']> = null;
    dispatch((en) => { closed = en.rollWorldBossWeek(); });
    const c = closed as ReturnType<GameEngine['rollWorldBossWeek']>;
    if (c) {
      const res = await online.closeWorldBossWeek(c.week, c.damage);
      dispatch((en) => en.setWorldBossResult(c.week, res.rank, res.total));
    }
    // sem conta no servidor de verdade não há o que publicar
    if (online.requiresAccount && !useAuth.getState().user) return;
    await online.syncPlayer(toOnlinePlayer(e));
    // XP de guilda por atividade
    if (e.guildActivity > 0 && e.save.guild) {
      const xp = e.guildActivity;
      e.guildActivity = 0;
      await online.contribute('activity', xp);
    }
    const g = await online.myGuild();
    const mirror = guildMirror(g, e.save.profile.id);
    const cur = e.save.guild;
    if (!mirror ? cur : !cur || cur.id !== mirror.id || cur.level !== mirror.level || cur.role !== mirror.role) dispatch((en) => en.setGuild(mirror));
    // amigos: publica o perfil (marca "online") e atualiza a lista
    try { await friends.publish(toPublicProfile(e)); } catch (err) { console.warn('[amigos] perfil', err); }
    void useFriends.getState().refresh();
  } finally {
    busy = false;
  }
}

export function startOnlineSync(getEngine: () => GameEngine | null, dispatch: (fn: (e: GameEngine) => void) => void) {
  void syncOnline(getEngine, dispatch);
  setInterval(() => void syncOnline(getEngine, dispatch), SYNC_MS);
}
