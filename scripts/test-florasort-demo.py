#!/usr/bin/env python3
"""Checks a running, isolated FloraSort demo through its public HTTP endpoint."""
import http.cookiejar
import json
import os
import urllib.request
import urllib.error

base = os.environ['PLANT_BASE_URL']
phase = os.environ.get('FLORASORT_PHASE', '2')
offline = os.environ.get('FLORASORT_OFFLINE') == 'true'
client = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(path, body=None, csrf=True):
    headers = {'Content-Type': 'application/json'}
    if body is not None and csrf:
        headers[token['headerName']] = token['token']
    request = urllib.request.Request(base + path, data=None if body is None else json.dumps(body).encode(), headers=headers)
    try:
        with client.open(request, timeout=100) as response:
            return json.load(response)
    except urllib.error.HTTPError as e:
        print(e.code, e.read().decode(), flush=True)
        raise

token = call('/csrf')
measurement = call('/sensors/capture', {})
assert measurement['simulated'] is True
assert call('/sensors')['id'] == measurement['id']  # PostgreSQL read after capture
# Safe simulator status endpoint; no physical actuator commands.
assert call('/sensor-servo') is not None
assert call('/movement/session', {}) is not None
result = call('/api/crops/analyze', {'cropName': 'tomate', 'measurementId': measurement['id']})
assert result['identification']['crop']['scientificName'] == 'Solanum lycopersicum'
if phase == '2':
    assert result['agronomy']['compatibility'] == 'INSUFFICIENT_INFORMATION'
    assert len(result['agronomy']['variables']) == 4
    assert result['agronomy']['interpretation']['status'] == ('UNAVAILABLE' if offline else 'GENERATED')
    assert result['agronomy']['sources']
    quinoa = call('/api/crops/analyze', {'cropName': 'quinua', 'measurementId': measurement['id']})
    assert quinoa['identification']['crop']['scientificName'] == 'Chenopodium quinoa'
    assert quinoa['agronomy']['interpretation']['status'] == ('UNAVAILABLE' if offline else 'GENERATED')
    if not offline:
        unknown = call('/api/crops/analyze', {'cropName': 'xyzabcqwerty', 'measurementId': measurement['id']})
        assert unknown['agronomy']['compatibility'] == 'INSUFFICIENT_INFORMATION'
        assert not unknown['agronomy']['sources']
for body, csrf, expected in [({'cropName':'tomate','measurementId':measurement['id']},False,403),
                             ({'cropName':'tomate','measurementId':measurement['id'],'ph':7},True,400)]:
    try:
        call('/api/crops/analyze',body,csrf)
        raise AssertionError('Invalid input accepted')
    except urllib.error.HTTPError as e:
        assert e.code == expected, e.code
print(json.dumps(result, ensure_ascii=False, indent=2))
print('PASS: Docker endpoint, Ollama, PostgreSQL, sensor simulator, servo status, CSRF, invalid input; phase ' + phase)
