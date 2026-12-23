// Login diário: botão da HUD, calendário do mês (28 casas) e boas-vindas (7 casas, uma vez por conta).
import { useEffect, useRef, useState } from 'react';
import { CLASSES } from '../data/classes';
import { RARITY_INFO } from '../data/constants';
import { LOGIN_DAYS, LOGIN_REWARDS, LOGIN_SKINS, loginRarity, loginSkinMonth, loginText, monthName, WELCOME_DAYS, WELCOME_REWARDS } from '../data/dailyLogin';
import type { LoginReward, LoginTrack } from '../data/dailyLogin';
import { SKIN_BY_ID } from '../data/skins';
import { dayKey } from '../data/time';
import { characterPreviewURL } from '../renderer/sprites';
import { useAuth } from '../state/authStore';
import { useCloud } from '../state/cloudSync';
import { useGame } from '../state/gameStore';
import { canClaim, canClaimAny, loginBlock, showWelcome, useLogin } from '../state/loginStore';
import { ArtIcon } from './artIcons';
import { maxStage } from '../data/stages';
import { CoinArt, GemArt } from './icons';
import { Meter, SubTabs } from './menuKit';
import { useMenu } from './SidePanel';
import { infoTip } from './Tooltip';

const PREFIX = { swordsman: 'sw', mage: 'mg', archer: 'ar' } as const;

function RewardArt({ r, stage }: { r: LoginReward; stage: number }) {
  const color = r.kind === 'mats' || r.kind === 'item' ? RARITY_INFO[loginRarity(r.step, stage)].color : undefined;
  switch (r.kind) {
    case 'gold': return <CoinArt size={26} />;
    case 'xp': return <span className="text-[20px] leading-[26px] font-black text-violet-300">XP</span>;
    case 'mats': return <GemArt color={color!} size={26} />;
    case 'item': return <span className="rounded-md" style={{ boxShadow: `0 0 12px ${color}` }}><ArtIcon name="bag" size={26} /></span>;
    case 'daily': return <ArtIcon name="skull" size={26} />;
    case 'world': return <ArtIcon name="arenas" size={26} />;
  }
}

/** Botão ao lado dos recursos; avisa quando há recompensa. */
export function LoginButton() {
  const setOpen = useLogin((s) => s.setOpen);
  const hot = useLogin((s) => canClaimAny(s.data));
  return (
    <button className="ui-frame relative flex items-center px-2.5 py-1.5 text-[18px] leading-none" onClick={() => setOpen(true)}
      {...infoTip('Login diário', [hot ? 'Recompensa de hoje disponível!' : 'Uma recompensa por dia e uma skin no fim do mês.'], '#f2c35b', 'Login diário')}>
      📅{hot && <span className="ui-badge !-top-1 !-right-1">!</span>}
    </button>
  );
}

/** Abre sozinho uma vez por dia, quando há o que coletar e nada está na frente. */
function useAutoOpen() {
  const shown = useRef('');
  const hot = useLogin((s) => canClaimAny(s.data));
  const free = useGame((s) => !!s.snap?.save.profile.nickname && !s.offline && !s.snap.arena);
  const menu = useMenu((s) => s.tab);
  useEffect(() => {
    const today = dayKey();
    if (!hot || !free || menu || shown.current === today) return;
    shown.current = today;
    useLogin.getState().setOpen(true);
  }, [hot, free, menu]);
}

export function LoginCalendar() {
  useAutoOpen();
  const { data, open, busy, failed, note, setOpen, claim, testNext } = useLogin();
  const classId = useGame((s) => s.snap!.save.classId);
  const stage = useGame((s) => maxStage(s.snap!.save));
  const user = useAuth((s) => s.user);
  const openLogin = useAuth((s) => s.openLogin);
  const cloud = useCloud((s) => s.status);
  const [track, setTrack] = useState<LoginTrack>('month');
  const { setState } = useLogin;
  // ao abrir: começa pelas boas-vindas, se houver o que coletar nelas
  const welcomeHot = canClaim(data, 'welcome');
  useEffect(() => { if (open) setTrack(canClaim(useLogin.getState().data, 'welcome') ? 'welcome' : 'month'); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, setOpen]);
  if (!open) return null;

  const block = loginBlock(!!user, cloud);
  const month = data?.month ?? dayKey().slice(0, 7);
  const welcome = !block && showWelcome(data);
  const tr: LoginTrack = welcome ? track : 'month';
  const isW = tr === 'welcome';
  const rewards = isW ? WELCOME_REWARDS : LOGIN_REWARDS;
  const days = isW ? WELCOME_DAYS : LOGIN_DAYS;
  const cur = isW ? data?.welcome : data;
  const count = cur?.count ?? 0;
  const hot = !block && canClaim(data, tr);
  const anyTest = data?.test && (data.claimed || data.welcome?.claimed);
  const sm = loginSkinMonth(month);
  const skin = sm ? SKIN_BY_ID[`${PREFIX[CLASSES[classId].base]}_${LOGIN_SKINS[sm]}`] : undefined;
  const thisMonth = sm === month;

  return (
    <div className="absolute inset-0 z-[47] flex items-center justify-center bg-black/65 p-3" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-label="Login diário" className="ui-panel ui-panel-gold p-4 w-[860px] max-w-full max-h-full overflow-y-auto ui-scroll flex flex-col gap-3 ui-anim-in">
        <div className="flex items-center gap-3">
          <span className="text-[32px] leading-none">{isW ? '🎁' : '📅'}</span>
          <div className="flex-1 min-w-0">
            <h2 className="text-[22px] font-black text-amber-200 leading-tight">{isW ? 'Boas-vindas' : `Login de ${monthName(month)}`}</h2>
            <div className="text-[12.5px] text-[var(--ui-dim)]">{isW ? 'Sete presentes para começar bem, um por dia. Faltar só atrasa.' : 'Uma recompensa por dia. Faltar não perde a recompensa, só atrasa. Recomeça no dia 1.'}</div>
          </div>
          <button className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setOpen(false)} aria-label="Fechar">✕</button>
        </div>
        {welcome && <SubTabs label="Calendários" value={tr} onChange={(t) => { setTrack(t); setState({ note: null }); }} items={[
          ['welcome', '🎁 Boas-vindas', undefined, welcomeHot ? '!' : undefined],
          ['month', `📅 ${monthName(month)[0].toUpperCase()}${monthName(month).slice(1)}`, undefined, canClaim(data, 'month') ? '!' : undefined],
        ]} />}
        <div className="flex gap-3">
          <div className="flex-1 min-w-0 grid grid-cols-7 gap-1.5" role="list" aria-label={isW ? 'Recompensas de boas-vindas' : 'Recompensas do mês'}>
            {rewards.map((r, i) => {
              const n = i + 1, got = n <= count, now = hot && n === count + 1, t = loginText(r, stage);
              const last = !isW && n === LOGIN_DAYS && thisMonth;
              const color = r.kind === 'item' || r.kind === 'mats' ? RARITY_INFO[loginRarity(r.step, stage)].color : undefined;
              return (
                <div key={n} role="listitem" aria-label={`Dia ${n}: ${t.full}${last ? ' e a skin do mês' : ''}${got ? ' (coletado)' : ''}`}
                  className={`relative min-w-0 rounded-lg border-2 px-1 pt-1 pb-1.5 ${isW ? 'h-[116px]' : 'h-[84px]'} flex flex-col items-center justify-between ${now ? 'border-amber-300 bg-amber-300/15 shadow-[0_0_14px_rgba(245,196,81,.5)]' : r.kind === 'item' ? 'border-[rgba(242,195,91,.4)] bg-white/[0.06]' : 'border-[var(--ui-line)] bg-black/25'}`}
                  {...infoTip(`Dia ${n}`, [t.full, last ? '+ a skin do mês, para as 3 classes' : null, got ? 'Coletado' : null], color)}>
                  <span className="self-start text-[10.5px] font-black text-[var(--ui-dim)] leading-none">{n}</span>
                  <span className={got ? 'opacity-30' : ''}><RewardArt r={r} stage={stage} /></span>
                  <span className={`text-[11px] font-bold leading-[1.1] text-center ${got ? 'opacity-40' : ''}`} style={{ color }}>{last ? `${t.short} + skin` : t.short}</span>
                  {got && <span className="absolute inset-0 flex items-center justify-center text-[28px] font-black text-emerald-300" aria-hidden>✓</span>}
                </div>
              );
            })}
          </div>
          {!isW && skin && sm && (
            <div className="w-[176px] shrink-0 ui-card p-2.5 flex flex-col items-center gap-1.5 text-center">
              <div className="ui-label">{thisMonth ? 'Skin do mês' : `Skin de ${monthName(sm)}`}</div>
              <div className="flex-1 min-h-0 w-full rounded-lg flex items-end justify-center overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 62%, rgba(242,195,91,.35), #0d0912 72%)' }}>
                <img src={characterPreviewURL(classId, skin.id)} alt="" className="w-[165px] ui-float" />
              </div>
              <div className="text-[14px] font-black text-amber-200 leading-tight">{skin.name}</div>
              <div className="text-[11px] text-[var(--ui-dim)] leading-snug">{thisMonth ? 'Complete os 28 dias. Vem para as 3 classes.' : `A primeira chega em ${monthName(sm)}. Vem para as 3 classes.`}</div>
            </div>
          )}
        </div>
        {!block && <Meter value={count} max={days} label={`${count}/${days} dias`} />}
        {note && <div role="status" className={`px-3 py-2 rounded-lg text-[13px] font-bold ${note.ok ? 'bg-emerald-400/12 text-emerald-200' : 'bg-red-500/12 text-red-200'}`}>{note.text}</div>}
        {block ? (
          <div className="flex items-center gap-3">
            <p className="flex-1 text-[13px] text-[var(--ui-dim)]">{block}</p>
            {!user && cloud === 'off' && <button className="ui-btn ui-btn-gold" onClick={() => { setOpen(false); openLogin(); }}>Entrar numa conta</button>}
          </div>
        ) : (
          <div className="flex gap-2">
            <button className="ui-btn ui-btn-gold ui-btn-lg flex-1" disabled={!hot || busy} onClick={() => void claim(tr)}>
              {busy ? 'Coletando…' : hot ? `Coletar o dia ${count + 1}` : !data ? (failed ? 'Sem conexão com o servidor' : 'Carregando…') : count >= days ? (isW ? 'Boas-vindas completas!' : 'Mês completo!') : 'Volte amanhã'}
            </button>
            {anyTest && <button className="ui-btn ui-btn-ghost" onClick={() => void testNext()}>🧪 Pular o dia</button>}
          </div>
        )}
      </div>
    </div>
  );
}
