#!/usr/bin/env python3
"""Relay Ollama over a private Unix socket; never opens a host TCP listener."""
import argparse
import asyncio
import os
from pathlib import Path

async def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--socket', required=True)
    p.add_argument('--container', action='store_true')
    args = p.parse_args()
    slots = asyncio.Semaphore(8)

    async def relay(reader, writer):
        if slots.locked():
            writer.close()
            return
        async with slots:
            remote = None
            try:
                async with asyncio.timeout(125):
                    if args.container:
                        incoming, remote = await asyncio.open_unix_connection(args.socket)
                        # Ollama's local-only host check must see its actual loopback authority.
                        # One request per connection; no Origin/CORS allowlist is broadened.
                        header = await reader.readuntil(b'\r\n\r\n')
                        lines = header.split(b'\r\n')
                        lines = [line for line in lines[1:] if line and line.split(b':', 1)[0].lower()
                                 not in (b'host', b'connection', b'upgrade', b'http2-settings')]
                        remote.write(header.split(b'\r\n', 1)[0] + b'\r\n' + b'\r\n'.join(lines)
                                     + b'\r\nHost: localhost:11434\r\nConnection: close\r\n\r\n')
                        await remote.drain()
                    else:
                        incoming, remote = await asyncio.open_connection('127.0.0.1', 11434)
                    async def copy(source, destination):
                        while chunk := await source.read(65536):
                            destination.write(chunk)
                            await destination.drain()
                        destination.close()
                    await asyncio.gather(copy(reader, remote), copy(incoming, writer))
            except (OSError, TimeoutError, asyncio.IncompleteReadError, asyncio.LimitOverrunError):
                pass
            finally:
                writer.close()
                if remote:
                    remote.close()
    if args.container:
        server = await asyncio.start_server(relay, '0.0.0.0', 11434)
    else:
        path = Path(args.socket)
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        # Refuse to remove an existing socket; avoid disrupting another bridge.
        if path.exists():
            raise SystemExit('Socket already exists; stop its owner before removing it.')
        server = await asyncio.start_unix_server(relay, path=str(path))
        os.chmod(path, 0o600)
    async with server:
        await server.serve_forever()

if __name__ == '__main__':
    asyncio.run(main())
