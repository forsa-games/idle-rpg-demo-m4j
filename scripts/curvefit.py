"""Junta as medições de scripts/curve.ts e escreve src/data/curve.ts.

  python3 scripts/curvefit.py [--tune]     (lê /tmp/curve-<classe>.jsonl e /tmp/econ/<classe>.jsonl)

--tune: em vez de aceitar a diferença entre as classes, corrige CLASS_TUNE para as três vencerem na mesma hora
(depois rode econ.ts, curve.ts e curvefit.py de novo).
"""
import json, math, os, re, sys
CLS = ['swordsman', 'mage', 'archer']
HERE = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'curve.ts')
rows = {c: [json.loads(l) for l in open(f'/tmp/curve-{c}.jsonl')] for c in CLS}
econ = {c: [json.loads(l) for l in open(f'/tmp/econ/{c}.jsonl')] for c in CLS}
gm = lambda xs: math.exp(sum(map(math.log, xs)) / len(xs))
src = open(HERE).read()
# folga: os grupos e o chefe da fase são medidos separados; juntos (e no 1º dia de cada ato) pesam mais
SEG, SB, AB, PROMO = 0.62, 0.8, 0.85, 0.5

# Ato I: quem acabou de criar o personagem não pode cair na 1ª fase (o alívio some até o Ato II)
EASE, EASE2 = 0.12, 0.7

act = {c: {r['a']: r for r in rows[c] if r['kind'] == 'act'} for c in CLS}
A = sorted(set.intersection(*[set(act[c]) for c in CLS]))
def smooth(ys, w=2):
    """média móvel local por reta (não achata a tendência)"""
    out = []
    for i in range(len(ys)):
        idx = [j for j in range(max(0, i - w), min(len(ys), i + w + 1))]
        X = [A[j] for j in idx]; Y = [ys[j] for j in idx]; W = [1 / (1 + abs(j - i)) for j in idx]
        sw = sum(W); mx = sum(w_ * x for w_, x in zip(W, X)) / sw; my = sum(w_ * y for w_, y in zip(W, Y)) / sw
        d = sum(w_ * (x - mx) ** 2 for w_, x in zip(W, X)); b = sum(w_ * (x - mx) * (y - my) for w_, x, y in zip(W, X, Y)) / d if d else 0
        out.append(my + b * (A[i] - mx))
    return out
# diferença entre as classes = ataque que cada uma aguenta ÷ média (média de grupos, chefe da fase e do ato)
def edge(c, a):
    ks = ['seg', 'sb'] + (['ab'] if a > 1 else [])
    return gm([act[c][a][k] / gm([act[x][a][k] for x in CLS]) for k in ks])

tune = {c: {k: [float(x) for x in re.search(c + r": \{ dmg: \[(.*?)\], hp: \[(.*?)\]", src).group(n).split(',')] for n, k in [(1, 'dmg'), (2, 'hp')]} for c in CLS}
TIER = [(0, 2.2), (2.2, 7.3), (7.3, 15.6), (15.6, 26), (26, 39.2), (39.2, 42)]
WANT = {'swordsman': 0.94, 'mage': 1.05, 'archer': 1.013}  # identidade: tanque bate menos, mago bate mais
print('classe: vantagem por tier (1,00 = igual) · dps ÷ média')
for c in CLS:
    ed, dp = [], []
    for t, (a0, a1) in enumerate(TIER):
        use = [a for a in A if a0 < a <= a1] or [A[-1]]
        e = gm([edge(c, a) for a in use]); d = gm([act[c][a]['dps'] / gm([act[x][a]['dps'] for x in CLS]) for a in use])
        ed.append(e); dp.append(d)
        if '--tune' in sys.argv:
            f = WANT[c] / d
            tune[c]['dmg'][t] = round(tune[c]['dmg'][t] * f, 3)
            # dano maior já encurta a luta (o ataque aguentado sobe junto); a vida corrige o resto
            tune[c]['hp'][t] = round(tune[c]['hp'][t] / (e * f), 3)
    print(f'  {c:10}', ' '.join(f'{x:.2f}' for x in ed), ' · ', ' '.join(f'{x:.2f}' for x in dp))

cols = {k: smooth([math.log(gm([act[c][A[1] if k == 'ab' and a == 1 else a][k] for c in CLS])) for a in A]) for k in ['hp', 'seg', 'sbHp', 'sb', 'abHp', 'ab']}
off = {'seg': SEG, 'sb': SB, 'ab': AB}
curve = [[a] + [round(cols[k][i] + math.log(off.get(k, 1)), 3) for k in ['hp', 'seg', 'sbHp', 'sb', 'abHp', 'ab']] for i, a in enumerate(A)]
for k in (2, 4): curve[0][k] = round(curve[0][k] + math.log(EASE), 3)
for k in (2, 4, 6): curve[1][k] = round(curve[1][k] + math.log(EASE2), 3)  # começo do Ato II e o primeiro chefe de ato
# Poder recomendado: o Poder da classe na chegada, corrigido por quanto ela está à frente/atrás das outras
# a folga vale só para quem está na hora certa: 100% = o Poder de quem chega no cronograma
rec = {c: [[a, round(v, 3)] for a, v in zip(A, smooth([math.log(act[c][a]['cp'] / math.sqrt(edge(c, a))) for a in A]))] for c in CLS}
for c in CLS: rec[c][0][1], rec[c][1][1] = round(rec[c][0][1] + math.log(EASE) / 2, 3), round(rec[c][1][1] + math.log(EASE2) / 2, 3)
promo = []
for r in range(1, 16):
    p = [next(x for x in rows[c] if x['kind'] == 'promo' and x['rank'] == r) for c in CLS]
    at = gm([x['atk'] for x in p])
    promo.append([round(math.log(p[0]['hp']), 3), round(math.log(at * PROMO), 3)] + [round(math.log(x['cp'] * math.sqrt(at / x['atk'])), 3) for x in p])
    print(f"  promo {r}: ataque aguentado ÷ média", ' '.join(f"{x['atk'] / at:.2f}" for x in p))
# XP por nível
xp = [(1, 0.0)] + [(gm([econ[c][i]['lv'] for c in CLS]), gm([econ[c][i]['xp'] for c in CLS])) for i in range(40)]
E = 1.15
l1, x1 = xp[1]
c0 = x1 / sum(l ** E for l in range(1, round(l1)))
knots = [[1, round(c0)], [round(l1), round(c0 * l1 ** E)]]
for i in range(2, 41):
    (la, xa), (lb, xb) = xp[i - 1], xp[i]
    knots.append([round((la + lb) / 2), (xb - xa) / (lb - la)])
# suaviza e deixa poucos pontos
sm = [knots[0], knots[1]] + [[knots[i][0], round(gm([knots[j][1] for j in range(max(2, i - 1), min(len(knots), i + 2))]))] for i in range(3, len(knots), 3)]
f = lambda rs: '[' + ', '.join('[' + ', '.join(str(x) for x in r) + ']' for r in rs) + ']'
arr = lambda v: '[' + ', '.join(str(round(x, 3)) for x in v) + ']'
open(HERE, 'w').write(f"""// GERADO por scripts/curvefit.py — não edite à mão. Como refazer: ver o topo de pace.ts.
import type {{ BaseClassId }} from '../types';
/** [ato global, ln vida, ln ataque (inimigo comum), ln vida, ln ataque (chefe da fase), ln vida, ln ataque (chefe do ato)] */
export const CURVE: number[][] = {f(curve)};
/** [ato global, ln Poder recomendado] por classe. */
export const REC: Record<BaseClassId, [number, number][]> = {{
""" + ''.join(f"  {c}: {f(rec[c])},\n" for c in CLS) + f"""}};
/** Por promoção: [ln vida, ln ataque do chefe, ln Poder recomendado do Espadachim, do Mago e do Arqueiro]. */
export const PROMO_BOSS: number[][] = {f(promo)};
/** [nível, XP para o próximo]. Entre os pontos, interpolação em log-log. */
export const XP_KNOTS: [number, number][] = {f(sm)};
/** Ajuste por tier (base, 1ª..5ª ascensão). */
export const CLASS_TUNE: Record<BaseClassId, {{ dmg: number[]; hp: number[] }}> = {{
""" + ''.join(f"  {c}: {{ dmg: {arr(tune[c]['dmg'])}, hp: {arr(tune[c]['hp'])} }},\n" for c in CLS) + "};\n")
