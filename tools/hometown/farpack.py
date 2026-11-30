# tools/hometown/farpack.py: a bundle's far tiles in ONE file (phone-ready story worlds, Workstream C3). A town's far
# field is ~150 far tiles (far.py), each its own request by store key (cities/pkg/js/pkg-far.js); the pack holds the
# same bodies (each the gzip of its SFB1 file, as stored) behind an index, so the engine asks once:
#   data/far-pack.bin   b'HFP1' + uint32 LE n + n bytes of JSON (padded with spaces to 4) + the bodies, back to back
#                       JSON { format: 'hometown-far-pack', version: 1, tiles: [{ key, off, len }] } (off from the first
#                       body; key the tile's store key as PKG.far.tiles lists it)
#   PKG.far.pack        { url: 'data/far-pack.bin', bytes, sha256, tiles }   (the engine falls back to the keys without it)
# GameMog writes the same layout (lib/hometown-tiles/farpack.ts) for bundles made before it.
import hashlib
import json
import struct

PACK_FILE = 'data/far-pack.bin'


def far_pack(entries):
    """[(key, body bytes)] in PKG.far.tiles order -> (pack bytes, PKG.far.pack)"""
    idx, off = [], 0
    for key, body in entries:
        idx.append({'key': key, 'off': off, 'len': len(body)})
        off += len(body)
    js = json.dumps({'format': 'hometown-far-pack', 'version': 1, 'tiles': idx}, sort_keys=True, separators=(',', ':')).encode()
    pad = (4 - len(js) % 4) % 4
    b = b'HFP1' + struct.pack('<I', len(js) + pad) + js + b' ' * pad + b''.join(body for _, body in entries)
    return b, {'url': PACK_FILE, 'bytes': len(b), 'sha256': hashlib.sha256(b).hexdigest(), 'tiles': len(idx)}
