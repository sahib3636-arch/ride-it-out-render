MAIN='web/main.js'
def replace(src,a,b,new):
 i=src.index(a);j=src.index(b,i);return src[:i]+new+src[j:]
src=open(MAIN).read()
world=open('web/world_onoda.inc').read().rstrip('\n')+'\n\n'
ws='function worldState(S, f) {\n'+open('web/world_onoda_worldstate.inc').read().rstrip('\n')+'\n}\n\n'
a='// ---- Demon core world ----' if '// ---- Demon core world ----' in src else '// ---- Hiroo Onoda world ----'
out=replace(src,a,'// ---------- cards ----------',world)
out=replace(out,'function worldState(S, f) {','function drawActors',ws)
open(MAIN,'w').write(out);print('spliced',MAIN)
