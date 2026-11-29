#!/usr/bin/env python3
"""Start the isolated Docker demo, private Ollama bridge and browser. Ctrl+C stops this demo only."""
import argparse
import fcntl
import json
import os
from pathlib import Path
import signal
import subprocess
import tempfile
import time
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
MODEL = 'qwen3.5:9b-q4_K_M'

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--no-browser', action='store_true')
    p.add_argument('--no-build', action='store_true', help='Reuse the already built demo images')
    args = p.parse_args()
    # Isolate the demo from ambient Compose, hardware addresses and private dotenv files.
    env = {k:v for k,v in os.environ.items() if not k.startswith(('COMPOSE_', 'OLLAMA_'))}
    state = Path(tempfile.gettempdir()) / f'florasort-ai-{os.getuid()}'
    state.mkdir(mode=0o700, exist_ok=True)
    if state.is_symlink() or state.stat().st_uid != os.getuid() or state.stat().st_mode & 0o077:
        raise SystemExit('The demo state directory must be private and owned by the current user.')
    with (state / 'lock').open('w') as lock:
        try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError: raise SystemExit('FloraSort demo is already running.')
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open('http://127.0.0.1:11434/api/tags',timeout=5) as response:
                models=json.load(response)['models']
            if not any(m.get('name') == MODEL for m in models): raise ValueError('Required installed model missing')
        except Exception as e:
            raise SystemExit(f'Ollama must be running locally with {MODEL}; no models are downloaded. {e}')
        with tempfile.TemporaryDirectory(prefix='bridge-', dir=state) as directory:
            env.update(OLLAMA_SOCKET_DIR=directory, OLLAMA_BRIDGE_UID=str(os.getuid()), OLLAMA_BRIDGE_GID=str(os.getgid()),
                       OLLAMA_ENABLED='true', OLLAMA_MODEL=MODEL, OLLAMA_TIMEOUT='30s')
            bridge=subprocess.Popen(['python3',str(ROOT/'scripts/ollama-bridge.py'),'--socket',directory+'/ollama.sock'],cwd=ROOT)
            compose=['docker','compose','--env-file',os.devnull,'-p','florasort-ai-demo',
                     '-f',str(ROOT/'docker-compose.demo.yaml'),'-f',str(ROOT/'docker-compose.ollama-linux.yaml')]
            def run(extra, **kw): return subprocess.run(compose+extra,cwd=ROOT,env=env,check=True,**kw)
            def interrupt(*_): raise KeyboardInterrupt
            signal.signal(signal.SIGTERM,interrupt)
            started=False
            try:
                for _ in range(50):
                    if Path(directory+'/ollama.sock').exists(): break
                    if bridge.poll() is not None: raise RuntimeError('Ollama bridge failed')
                    time.sleep(.1)
                else: raise RuntimeError('Ollama bridge did not start')
                started=True
                run(['up','-d','--no-build' if args.no_build else '--build','--wait','--wait-timeout','180'])
                address=run(['port','web','8080'],capture_output=True,text=True).stdout.strip()
                url='http://'+address
                print(f'FLORASORT_URL={url}',flush=True)
                print('Demo con sensores simulados. Ctrl+C detiene solo esta demo; conserva sus mediciones.',flush=True)
                if not args.no_browser:
                    if not webbrowser.open(url): print(f'Abre el navegador en {url}',flush=True)
                while bridge.poll() is None: time.sleep(1)
                raise RuntimeError('Ollama bridge stopped unexpectedly')
            except KeyboardInterrupt:
                pass
            finally:
                if started:
                    subprocess.run(compose+['down'],cwd=ROOT,env=env,check=False)
                bridge.terminate()
                try: bridge.wait(timeout=5)
                except subprocess.TimeoutExpired: bridge.kill(); bridge.wait()

if __name__ == '__main__': main()
