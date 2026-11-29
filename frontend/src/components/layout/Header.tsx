import { useEffect, useState } from 'react';
import { Icon } from './Icon';
export function Header({section}: {section: string}) {
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('florasort-theme') === 'dark'; } catch { return false; } });
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try { localStorage.setItem('florasort-theme', dark ? 'dark' : 'light'); } catch { /* Theme still works without storage. */ }
  }, [dark]);
  return <header className="header"><div><span className="breadcrumb">FloraSort</span><span className="breadcrumb-divider">/</span><span>{section}</span></div><button className="theme-toggle" onClick={() => setDark(!dark)} aria-label={dark ? 'Activar modo claro' : 'Activar modo oscuro'}><Icon name={dark ? 'sun' : 'moon'} /><span>{dark ? 'Modo claro' : 'Modo oscuro'}</span></button></header>;
}
