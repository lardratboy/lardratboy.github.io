"""Refresh offline play from the current GLB files, keeping any hand edits."""
from pathlib import Path
import base64
import gzip
import json

def pack(folder):
    folder = Path(folder)
    names = ['vault', 'ember', 'hoard', 'briar', 'hollow', 'tide', 'silk', 'cinder', 'rime', 'root', 'relics', 'coffer', 'kingdoms', 'underkingdom', 'below', 'cathedral']
    packed = {}
    for name in names:
        model = (folder / (name + '.glb')).read_bytes()
        packed[name] = base64.b64encode(gzip.compress(model, mtime=0)).decode()
    (folder / 'offline.js').write_text('window.vaultPack=' + json.dumps(packed) + ';\n')

if __name__ == '__main__':
    pack(Path(__file__).resolve().parents[1] / 'models')
