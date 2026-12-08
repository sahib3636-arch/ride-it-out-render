#!/usr/bin/env python3
"""Re-splice world_stfrancis.inc + world_stfrancis_worldstate.inc into web/main.js.
Boundaries: world from '// ---------- St. Francis Dam world ----------' to '// ---------- cards ----------';
worldState from 'function worldState(S, f) {' to 'const helmetState'."""
MAIN = 'web/main.js'
def replace(src, a, b, new):
    i = src.index(a); j = src.index(b, i); return src[:i] + new + src[j:]
def main():
    src = open(MAIN).read()
    world = open('web/world_stfrancis.inc').read().rstrip('\n') + '\n\n'
    ws = open('web/world_stfrancis_worldstate.inc').read().rstrip('\n') + '\n\n'
    out = replace(src, '// ---------- St. Francis Dam world ----------', '// ---------- cards ----------', world)
    out = replace(out, 'function worldState(S, f) {', 'const helmetState', ws)
    open(MAIN, 'w').write(out); print('spliced', MAIN)
if __name__ == '__main__':
    main()
