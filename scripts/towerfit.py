# Tabelas TOWER_CAL a partir de scripts/towercal.ts: python3 scripts/towerfit.py a.jsonl b.jsonl c.jsonl
# Meça com TOWER_CAL = 1 (ver tower.ts): o K que sai daqui e a tabela nova. Mediana por faixa de posicao.
import json, sys, statistics as st
rows = [json.loads(l) for f in sys.argv[1:] for l in open(f)]
RAW = {False: float(1), True: float(1)}
edges = [1, 4, 7, 11, 15, 20, 25, 30, 36, 42]
for boss in (False, True):
    for c in ('swordsman', 'mage', 'archer'):
        r = [x for x in rows if x['base'] == c and x['boss'] == boss and x['ratio'] > 0.55]
        t = []
        for a, b in zip(edges, edges[1:]):
            v = [x for x in r if a <= x['pos'] < b]
            if v: t.append([round(st.mean(x['pos'] for x in v), 1), round(st.median(x['K'] for x in v), 2), round(st.mean(x['secs'] for x in v))])
        print('boss' if boss else 'wave', c, t)
