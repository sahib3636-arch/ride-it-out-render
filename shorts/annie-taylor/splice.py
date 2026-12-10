MAIN='web/main.js'
def replace(src,a,b,new):
 i=src.index(a);j=src.index(b,i);return src[:i]+new+src[j:]
src=open(MAIN).read()
world=open('web/world_annie.inc').read().rstrip('\n')+'\n\n'
ws=open('web/world_annie_worldstate.inc').read().rstrip('\n')+'\n\n'
a='// ---- Annie Taylor world ----' if '// ---- Annie Taylor world ----' in src else '// ---- Violet Jessop world ----'
out=replace(src,a,'// ---------- cards ----------',world)
out=replace(out,'function worldState(S, f) {','function drawActors',ws)
open(MAIN,'w').write(out);print('spliced',MAIN)
