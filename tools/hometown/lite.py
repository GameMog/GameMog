# tools/hometown/lite.py: the LITE bundle of a town (phone-ready story worlds, Workstream C2): the whole town ('full')
# at half the ground resolution, for phones. Made from the full bundle's own files, never recompiled, so the two agree
# by construction (same frame, spawns, places, buildings, roads, far field; only the two grids change):
#   data/terrain.bin.gz      every other post of the full bundle's (2 m posts -> 4 m: grid.POST * 2 grid-m, the hg1
#                            lattice's even posts, so every L0 tile edge still lands on a post); header.cell doubled
#   data/groundmask.bin.gz   1 m cells -> 2 m: each 2 x 2 block is asphalt (0) when any of its four is (the roadway
#                            never loses a cell to the curb islands' land, which the engine draws over it anyway:
#                            sf-ground.js), else its most common class (a tie: the lowest class number); header.cell doubled
#   geodata.json             PKG.variant and PKG.window.variant 'lite', PKG.lite { terrainCell, maskCell, of: 'full' };
#                            PKG.window.full stays true (the whole town: wagmi/world/growing.js stays inert)
#   lock.json, data/buildings.bin.gz, data/far/*  as the full bundle's (byte for byte)
#   manifest.json, bundle.json  rewritten for the lite files (variant 'lite'; bundle.json last, as assemble writes it)
# GameMog derives the same bundle in TypeScript where no compiler runs (lib/hometown-tiles/lite.ts); test_lite.py and
# its twin hold the two to the same bytes once decompressed.
#   python3 tools/hometown/compile.py --lite-from <full bundle dir> --out <empty dir>   (or lite.py <full> <out>: numpy alone)
import gzip
import hashlib
import io
import json
import os
import struct

import numpy as np

LITE = 'lite'
MASK_ASPHALT = 0


def read_sfb1(b):
    if b[:4] != b'SFB1':
        raise ValueError('not an SFB1 file')
    n = struct.unpack('<I', b[4:8])[0]
    return json.loads(b[8:8 + n].decode()), b[8 + n:]


def write_sfb1(header, payload):
    js = json.dumps(header, sort_keys=True, separators=(',', ':')).encode()
    pad = (4 - len(js) % 4) % 4
    return b'SFB1' + struct.pack('<I', len(js) + pad) + js + b' ' * pad + payload


def gz(b):
    # (the compiler's own gzip, compile.py gz: no name, mtime 0, so a bundle is the same bytes every time)
    bio = io.BytesIO()
    with gzip.GzipFile(fileobj=bio, mode='wb', compresslevel=9, mtime=0, filename='') as g:
        g.write(b)
    return bio.getvalue()


def lite_terrain(header, payload):
    w, h = header['w'], header['h']
    if (w - 1) % 2 or (h - 1) % 2:
        raise ValueError('terrain %d x %d posts: not an even lattice' % (w, h))
    q = np.frombuffer(payload, dtype='<u2', count=w * h).reshape(h, w)
    q2 = np.ascontiguousarray(q[::2, ::2])
    hd = dict(header, cell=header['cell'] * 2, w=q2.shape[1], h=q2.shape[0])
    return hd, q2.astype('<u2').tobytes()


def lite_mask(header, payload):
    w, h = header['w'], header['h']
    if w % 2 or h % 2:
        raise ValueError('mask %d x %d cells: odd' % (w, h))
    m = np.frombuffer(payload, dtype=np.uint8, count=w * h).reshape(h // 2, 2, w // 2, 2).transpose(0, 2, 1, 3).reshape(h // 2, w // 2, 4)
    n = int(m.max()) + 1 if m.size else 1
    counts = np.stack([(m == k).sum(axis=2) for k in range(n)], axis=2)   # (h/2, w/2, classes)
    out = counts.argmax(axis=2).astype(np.uint8)                          # (argmax: the first, the lowest class, on a tie)
    out[counts[:, :, MASK_ASPHALT] > 0] = MASK_ASPHALT
    hd = dict(header, cell=header['cell'] * 2, w=w // 2, h=h // 2)
    return hd, np.ascontiguousarray(out).tobytes()


def lite_bundle(src, out):
    """A full bundle directory (bundle.json, geodata.json, data/...) -> its lite bundle in `out` (a fresh directory)."""
    with open(os.path.join(src, 'bundle.json')) as f:
        bj = json.load(f)
    if bj.get('variant') != 'full':
        raise SystemExit('--lite-from %s: a %s bundle (a lite bundle is made from the whole town, variant full)' % (src, bj.get('variant')))
    if os.path.isdir(out) and os.listdir(out):
        raise SystemExit('--lite-from --out %s: not empty' % out)
    files = {}
    for k in bj['files']:
        if k in ('bundle.json', 'manifest.json'):
            continue
        with open(os.path.join(src, k), 'rb') as f:
            files[k] = f.read()
    th, tp = read_sfb1(gzip.decompress(files['data/terrain.bin.gz']))
    mh, mp = read_sfb1(gzip.decompress(files['data/groundmask.bin.gz']))
    th2, tp2 = lite_terrain(th, tp)
    mh2, mp2 = lite_mask(mh, mp)
    files['data/terrain.bin.gz'] = gz(write_sfb1(th2, tp2))
    files['data/groundmask.bin.gz'] = gz(write_sfb1(mh2, mp2))
    g = json.loads(files['geodata.json'])
    pkg = g['PKG']
    pkg['variant'] = LITE
    pkg['window'] = dict(pkg['window'], variant=LITE, full=True)
    pkg['lite'] = {'of': 'full', 'terrainCell': th2['cell'], 'maskCell': mh2['cell']}
    files['geodata.json'] = (json.dumps(g, separators=(',', ':'), sort_keys=True) + '\n').encode()
    if 'geodata.js' in files:
        del files['geodata.js']   # (the legacy package's script: a bundle plays from geodata.json)
    os.makedirs(os.path.join(out, 'data'), exist_ok=True)
    with open(os.path.join(src, 'manifest.json')) as f:
        manifest = json.load(f)
    manifest.update(variant=LITE, window=pkg['window'], files={})
    for k, b in sorted(files.items()):
        os.makedirs(os.path.dirname(os.path.join(out, k)), exist_ok=True)
        with open(os.path.join(out, k), 'wb') as f:
            f.write(b)
        manifest['files'][k] = {'bytes': len(b), 'sha256': hashlib.sha256(b).hexdigest()}
    with open(os.path.join(out, 'manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=1, sort_keys=True)
        f.write('\n')
    bj2 = dict(bj, variant=LITE, files=dict(manifest['files']))
    mb = open(os.path.join(out, 'manifest.json'), 'rb').read()
    bj2['files']['manifest.json'] = {'bytes': len(mb), 'sha256': hashlib.sha256(mb).hexdigest()}
    with open(os.path.join(out, 'bundle.json'), 'w') as f:
        json.dump(bj2, f, indent=1, sort_keys=True)
        f.write('\n')
    return {'variant': LITE, 'terrain': [th['w'], th['h'], th2['w'], th2['h']], 'mask': [mh['w'], mh['h'], mh2['w'], mh2['h']],
            'bytes': {k: len(v) for k, v in files.items() if k.startswith('data/') and not k.startswith('data/far/')}}


if __name__ == '__main__':
    # (on its own, with numpy alone: python3 tools/hometown/lite.py <full bundle dir> <empty out dir>)
    import sys
    if len(sys.argv) != 3:
        raise SystemExit('usage: lite.py <full bundle dir> <out dir>')
    print(json.dumps(lite_bundle(sys.argv[1], sys.argv[2]), sort_keys=True), flush=True)
