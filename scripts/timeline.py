"""Linha do tempo das 3 classes a partir dos logs do simulador.

Uso: python3 scripts/timeline.py "/tmp/snap5-{cls}.log"
Mostra, por classe: chegada a cada ato global (hora e nível) e quando cada nível-alvo é atingido.
Os logs precisam de SIM_EVERY pequeno (ex.: 2) para a curva de nível ficar fina.
"""
import re, sys

pat = sys.argv[1]
CLS = ['swordsman', 'mage', 'archer']


def hours(s):
    h, m = re.match(r'(\d+)h(\d+)', s).groups()
    return int(h) + int(m) / 60


data = {}
for c in CLS:
    acts, lv = {}, []
    for line in open(pat.format(cls=c)):
        m = re.match(r'@@ ato=(\d+) t=(\S+) lv=(\d+)', line)
        if m:
            acts[int(m[1])] = (hours(m[2]), int(m[3]))
            lv.append((hours(m[2]), int(m[3])))
        m = re.match(r'~~ t=(\S+) lv=(\d+) fase=.*?\((\d+)\)', line)
        if m:
            lv.append((hours(m[1]), int(m[2])))
        m = re.search(r'promoção (\S+) \(Nv (\d+), (\d+)% do rec\.\): (\S+) t=(\S+)', line)
        if m:
            acts.setdefault('promo', []).append((m[1], hours(m[5]), int(m[2]), int(m[3]), m[4]))
    lv.sort()
    data[c] = (acts, lv)

print('ato  ' + '  '.join(f'{c[:5]:>14s}' for c in CLS))
for a in range(1, 41):
    row = []
    for c in CLS:
        v = data[c][0].get(a)
        row.append(f'{v[0]:6.1f}h lv{v[1]:<4d}' if v else ' ' * 14)
    print(f'{a:3d}  ' + '  '.join(row))

print('\nnível → hora')
for L in [100, 150, 200, 225, 250, 275, 300, 325, 350, 400, 450, 500]:
    row = []
    for c in CLS:
        t = next((t for t, l in data[c][1] if l >= L), None)
        row.append(f'{t:6.1f}h' if t is not None else '   -   ')
    print(f'{L:4d}  ' + '  '.join(row))

print('\npromoções')
for c in CLS:
    print(c, ' '.join(f'{n}@{t:.0f}h(lv{l},{r}%{"" if w == "VENCEU" else " X"})' for n, t, l, r, w in data[c][0].get('promo', [])))
