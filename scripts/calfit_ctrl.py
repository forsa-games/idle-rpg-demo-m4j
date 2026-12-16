"""Tabelas REC_CAL a partir de scripts/calibrate.ts: `python3 scripts/calfit_ctrl.py /tmp/calib.jsonl`.

K por classe e tipo (seg = fase inteira, boss = chefe do ato), média geométrica em janelas de posição.
Também mostra o K por número da fase (1, 5, 9) para ver se sobra "serrote" dentro do ato.
"""
import json, math, sys
from collections import defaultdict

rows = [json.loads(l) for f in sys.argv[1:] for l in open(f)]
EDGES = [1, 1.6, 2.2, 2.8, 3.4, 4.1, 5, 6.2, 7.6, 9, 10.5, 11.6, 12.4, 13.2, 14.1]
gm = lambda xs: math.exp(sum(math.log(x) for x in xs) / len(xs))

tables = defaultdict(dict)
for cls in sorted(set(r['cls'] for r in rows)):
    for kind in ['seg', 'boss']:
        pts = []
        for a, b in zip(EDGES, EDGES[1:]):
            R = [r for r in rows if r['cls'] == cls and r['kind'] == kind and a <= r['pos'] < b]
            if not R:
                continue
            pos = gm([r['pos'] for r in R])
            pts.append((round(pos, 1), round(gm([r['K'] for r in R]), 2), len(R)))
        tables[cls][kind] = pts
        print(f'{cls:9s} {kind:4s}', ' '.join(f'{p}:{k}(n{n})' for p, k, n in pts))
    by_stage = defaultdict(list)
    for r in rows:
        if r['cls'] == cls and r['kind'] == 'seg':
            by_stage[r['stage']].append(r['K'])
    print(f'{cls:9s} por fase:', ' '.join(f'f{s}={gm(v):.2f}' for s, v in sorted(by_stage.items())))

print()
for cls, d in tables.items():
    f = lambda pts: ', '.join(f'[{p}, {k}]' for p, k, _ in pts)
    print(f"  {cls}: {{ seg: [{f(d['seg'])}], boss: [{f(d['boss'])}] }},")
