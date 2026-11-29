#!/usr/bin/env python3
"""Read-only Compose regression: adding Ollama cannot change existing service routing."""
import json
import os
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
env = {k: v for k, v in os.environ.items() if not k.startswith(('COMPOSE_', 'OLLAMA_'))}
env.update(OLLAMA_SOCKET_DIR='/tmp/florasort-config-validation-only', POSTGRES_USER='test',
           POSTGRES_PASSWORD='test', DEVICE_TOKEN='test-only-token-32-characters-long',
           ESP32_URL='http://sensor-simulator:8081', MOVEMENT_ESP32_URL='http://simulator:8081',
           APP_BIND_ADDRESS='192.168.1.50', MQTT_PASSWORD='test-only')
def config(files):
    args = ['docker', 'compose', '--env-file', '/dev/null']
    for file in files:
        args += ['-f', file]
    return json.loads(subprocess.check_output(args + ['config', '--format', 'json'], env=env, cwd=root))
for files in [['docker-compose.yaml'], ['docker-compose.yaml', 'docker-compose.simulation.yaml'],
              ['docker-compose.yaml', 'docker-compose.mqtt.yaml'], ['docker-compose.demo.yaml']]:
    before, after = config(files), config(files + ['docker-compose.ollama-linux.yaml'])
    for name, service in before['services'].items():
        for key in ['ports', 'networks', 'network_mode', 'healthcheck', 'depends_on']:
            assert service.get(key) == after['services'][name].get(key), (files, name, key)
        for key, value in service.get('environment', {}).items():
            assert after['services'][name]['environment'][key] == value, (files, name, key)
    bridge = after['services']['ollama-bridge']
    assert not bridge.get('ports') and bridge.get('network_mode') != 'host'
    assert bridge['read_only'] and bridge['cap_drop'] == ['ALL']
    print('PASS:', ', '.join(files), '+ Ollama; routes and Wi-Fi binding unchanged')
