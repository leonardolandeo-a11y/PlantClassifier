import { iconPaths, type IconName } from '../../utils/iconPaths';
export type { IconName } from '../../utils/iconPaths';
export function Icon({name}: {name: IconName}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}
