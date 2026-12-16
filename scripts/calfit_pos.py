"""Ajuste do Poder recomendado por classe e por posição (gera as tabelas REC_CAL de src/data/acts.ts).

Uso: python3 scripts/calfit_pos.py "/tmp/cal/*.jsonl"
Os arquivos vêm de `SIM_CAL=<arquivo> npx tsx scripts/sim.ts <classe> 40 <horas> --quiet`.
Para cada classe e faixa de posição acha o r50 (Poder/Poder-cru com 50% de vitória), por
máxima verossimilhança numa logística de inclinação 4 (a mesma de calfit.py).
"""
import glob, json, math, sys
from collections import defaultdict

rows = [json.loads(l) for f in glob.glob(sys.argv[1]) for l in open(f)]
EDGES = [1, 1.5, 2, 2.5, 3, 3.5, 4.2, 5, 6.5, 8, 9.5, 11, 12, 13, 14.5]


def r50(R):
    best = None
    for i in range(1, 600):
        k = 0.02 * 1.012 ** i * 10
        ll = 0
        for r in R:
            p = 1 / (1 + (k / max(r['ratio'], 1e-6)) ** 4)
            ll += math.log(max(1e-9, p if r['win'] else 1 - p))
        if best is None or ll > best[0]:
            best = (ll, k)
    return best[1]


out = defaultdict(dict)
for cls in sorted(set(r['cls'] for r in rows)):
    for kind in ['seg', 'boss']:
        pts = []
        for a, b in zip(EDGES, EDGES[1:]):
            R = [r for r in rows if r['cls'] == cls and r['kind'] == kind and a <= r['pos'] < b]
            w = sum(r['win'] for r in R)
            if len(R) < 12 or w == 0 or w == len(R):
                continue
            pos = sorted(r['pos'] for r in R)[len(R) // 2]
            pts.append((round(pos, 1), round(r50(R), 2), len(R), round(w / len(R), 2)))
        out[cls][kind] = pts
        print(cls, kind, ' '.join(f'[{p},{k}] (n={n},v={v:.0%})' for p, k, n, v in pts))

print()
for cls, d in out.items():
    seg = ', '.join(f'[{p}, {k}]' for p, k, *_ in d.get('seg', []))
    boss = ', '.join(f'[{p}, {k}]' for p, k, *_ in d.get('boss', []))
    print(f"  {cls}: {{ seg: [{seg}], boss: [{boss}] }},")
