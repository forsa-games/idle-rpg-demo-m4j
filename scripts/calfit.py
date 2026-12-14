import json,glob,sys,math
rows=[json.loads(l) for f in glob.glob(sys.argv[1]) for l in open(f)]
for kind in ['boss','seg']:
    R=[r for r in rows if r['kind']==kind]
    print(f"== {kind}: n={len(R)} wins={sum(r['win'] for r in R)}")
    # win rate por faixa de ratio (log)
    bins={}
    for r in R:
        b=round(math.log2(max(r['ratio'],1e-3))*2)/2
        bins.setdefault(b,[0,0]); bins[b][0]+=1; bins[b][1]+=r['win']
    for b in sorted(bins): n,w=bins[b]; print(f"  ratio~{2**b:6.2f}: n={n:3d} vitória {w/n:4.0%}")
    # logística simples: acha r50 por busca
    best=None
    for k in [x/100 for x in range(5,2000)]:
        ll=sum(math.log(max(1e-9, (1/(1+(k/r['ratio'])**4)) if r['win'] else 1-1/(1+(k/r['ratio'])**4))) for r in R)
        if best is None or ll>best[0]: best=(ll,k)
    print("  r50 (50% de vitória) ≈", best[1])
    for a in sorted(set(r['act'] for r in R)):
        A=[r for r in R if r['act']==a]; print(f"   ato {a}: n={len(A)} vit={sum(x['win'] for x in A)/len(A):.0%} ratio médio vitórias={sum(x['ratio'] for x in A if x['win'])/max(1,sum(x['win'] for x in A)):.2f} derrotas={sum(x['ratio'] for x in A if not x['win'])/max(1,len(A)-sum(x['win'] for x in A)):.2f}")
