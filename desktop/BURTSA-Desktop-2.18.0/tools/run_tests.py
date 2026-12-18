#!/usr/bin/env python3
"""Exercise all published web-model tests and the Linux equivalent of the desktop service."""
from pathlib import Path
import json
import subprocess
import sys
root = Path(__file__).resolve().parents[1]
test_worker = root / 'dist/server/index.js'
test_worker.parent.mkdir(parents=True, exist_ok=True)
assets = {'/' + p.name: p.read_text(encoding='utf-8') for p in (root / 'web').iterdir() if p.suffix in ('.js','.css','.html')}
test_worker.write_text('const ASSETS=' + json.dumps(assets, ensure_ascii=False) + ';\n' + (root / 'src/worker.js').read_text(encoding='utf-8'), encoding='utf-8')
subprocess.run([sys.executable, 'tools/build.py', '--linux'], cwd=root, check=True)
for path in sorted((root / 'tests').glob('*.test.*')):
    print(f'Running {path.name}', flush=True)
    subprocess.run(['node', str(path)], cwd=root, check=True)
