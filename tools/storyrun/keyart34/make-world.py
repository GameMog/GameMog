# make-world.py <built hotel-week world.json> <out world.json>: the C3.4 key-art world (M11 'keys' = keys-step.json, the goons
# as copies of Kessler's cast entry). Serve the out dir with bodies/, title/, voice/ linked from the hotel-week pack.
import json, copy, os, sys
K = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'keys-step.json')))
w = json.load(open(sys.argv[1]))
for n in K['goons']: c = copy.deepcopy(w['cast'][K['cast_from']]); c['role'] = 'the Goon Squad'; c.pop('byMission', None); w['cast'][n] = c
m = [m for m in w['missions'] if m['id'] == 'M11'][0]; i = [k for k, s in enumerate(m['steps']) if s['id'] == 'keys'][0]; m['steps'][i] = K['step']
json.dump(w, open(sys.argv[2], 'w'))
