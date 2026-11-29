#!/usr/bin/env python3
"""Reproducible ECOCROP import. No model calls, interpolation, imputation or online runtime lookup."""
import argparse
import csv
import hashlib
import io
import json
import math
import re
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REVISION = 'f13577f4237604b15d85d8e43741714a2d1eb2d4'
URL = f'https://raw.githubusercontent.com/OpenCLIM/ecocrop/{REVISION}/EcoCrop_DB.csv'
SHA256 = '4187e8846336e185c4583165211c5981855e95adfbefd897bd2bd481de48d106'
DATA = ROOT / 'data/ecocrop'
OUTPUT = ROOT / 'src/main/resources/crops/catalog.json'

def safe_name(value):
    return 2 <= len(value) <= 100 and bool(re.fullmatch(r"[^\W\d_]+(?:[ .'-][^\W\d_]+)*", value, re.UNICODE))

def interval(row, columns, unit, source):
    try:
        low, high, absolute_low, absolute_high = [float(row[c]) for c in columns]
    except (ValueError, KeyError):
        return None
    if not all(math.isfinite(x) for x in [low, high, absolute_low, absolute_high]):
        return None
    if not absolute_low <= low <= high <= absolute_high or absolute_low == absolute_high:
        return None
    if unit == 'pH' and not 0 <= absolute_low <= absolute_high <= 14:
        return None
    return dict(optimalMin=low, optimalMax=high, absoluteMin=absolute_low, absoluteMax=absolute_high,
                unit=unit, scope=('Requisito térmico general de especie; lectura puntual solo orientativa, no serie climática.'
                                 if unit == '°C' else 'pH del suelo; requiere una medición de suelo calibrada y representativa.'), sourceId=source)

def convert(raw, curated):
    rows = list(csv.DictReader(io.StringIO(raw.decode('cp1252'))))
    if len(rows) != 2568:
        raise ValueError('Unexpected snapshot row count')
    entries, skipped, discarded = [], [], []
    curated_by_id = {e['sources'][0]['id'].removeprefix('fao-ecocrop-'): e for e in curated}
    seen = set()
    for row in rows:
        code, name = row['EcoPortCode'], row['ScientificName'].strip()
        if not code.isdigit() or not safe_name(name) or name.casefold() in seen:
            skipped.append(dict(id=code, reason='Unsupported or duplicate scientific name'))
            continue
        seen.add(name.casefold())
        sid = 'fao-ecocrop-' + code
        refs = {}
        for key, cols, unit in [('temperature', ['TOPMN', 'TOPMX', 'TMIN', 'TMAX'], '°C'),
                                ('ph', ['PHOPMN', 'PHOPMX', 'PHMIN', 'PHMAX'], 'pH')]:
            value = interval(row, cols, unit, sid)
            if value is not None:
                refs[key] = value
            else:
                discarded.append(dict(id=code, variable=key, reason='Missing, nonfinite, unordered or invalid interval'))
        if not refs:
            skipped.append(dict(id=code, reason='No complete reliable interval'))
            continue
        aliases = sorted(set(n.strip() for n in row['COMNAME'].split(',') if safe_name(n.strip())))
        # Keep synonym strings only when already valid names: never guess where authorship ends.
        aliases += [n.strip() for n in row['SYNO'].split(',') if safe_name(n.strip())]
        family = row['FAMNAME'].split(':')[-1].strip()
        description = 'Especie registrada en ECOCROP.' + (f' Familia consignada en la fuente: {family}.' if family else '')
        entry = dict(commonName=aliases[0] if aliases else name, scientificName=name, aliases=aliases,
                     description=description, references=refs, sources=[dict(id=sid, title='FAO ECOCROP — ' + name,
                     url=f'https://ecocrop.apps.fao.org/ecocrop/srv/en/dataSheet?id={code}',
                     section=f'Instantánea OpenCLIM {REVISION[:12]}, fila EcoPortCode={code}; TOPMN/TOPMX/TMIN/TMAX (°C), PHOPMN/PHOPMX/PHMIN/PHMAX (pH).',
                     accessedOn='2026-11-28')])
        if code in curated_by_id:
            local = curated_by_id[code]
            # Never silently replace previously verified numeric references with different data.
            for key, ref in local['references'].items():
                if any(ref[k] != refs.get(key, {}).get(k) for k in ['optimalMin','optimalMax','absoluteMin','absoluteMax']):
                    raise ValueError('Curated reference drift: ' + code)
            entry.update(commonName=local['commonName'],scientificName=local['scientificName'],description=local['description'])
            entry['aliases'] = sorted(set(aliases + local['aliases'] + [name]))
        entries.append(entry)
    return entries, dict(snapshotRows=len(rows), imported=len(entries), skipped=skipped, discardedIntervals=discarded)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--download', action='store_true', help='Download the pinned snapshot, verifying SHA-256 before saving')
    parser.add_argument('--check', action='store_true', help='Check generated artifacts without writing')
    args = parser.parse_args()
    raw = urllib.request.urlopen(URL, timeout=30).read() if args.download else (DATA / 'EcoCrop_DB.csv').read_bytes()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise SystemExit('Snapshot SHA-256 mismatch; refusing import')
    entries, report = convert(raw, json.loads((DATA / 'curated.json').read_text()))
    outputs = {OUTPUT: json.dumps(entries, ensure_ascii=False, indent=2) + '\n',
               DATA / 'import-report.json': json.dumps(report, ensure_ascii=False, indent=2) + '\n'}
    for path, value in outputs.items():
        if args.check:
            if not path.exists() or path.read_text() != value:
                raise SystemExit('Generated artifact differs: ' + str(path))
        else:
            path.write_text(value)
    if args.download and not args.check:
        (DATA / 'EcoCrop_DB.csv').write_bytes(raw)
    print(f"ECOCROP: {report['imported']} imported; {len(report['skipped'])} excluded; {len(report['discardedIntervals'])} intervals omitted")

if __name__ == '__main__':
    main()
