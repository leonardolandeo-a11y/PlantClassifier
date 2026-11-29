export type IconName = 'leaf' | 'sensors' | 'movement' | 'results' | 'robot' | 'temperature' | 'water' | 'soil' | 'ph' | 'moon' | 'sun';
const paths: Record<IconName, string> = {
  robot: 'M5 8h14v10H5zM8 8V5h8v3M3 10v6M21 10v6M8 18v3M16 18v3M8 12h2M14 12h2',
  temperature: 'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0ZM12 8v9',
  water: 'M12 3S5 11 5 15a7 7 0 0 0 14 0c0-4-7-12-7-12ZM8 15a4 4 0 0 0 4 4',
  soil: 'M3 17h18M3 21h18M12 14V7M12 10C5 11 5 4 5 4s7-1 7 6ZM12 8c0-6 7-5 7-5s0 6-7 5',
  ph: 'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7 15h10',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  sun: 'M12 3v2M12 19v2M3 12h2M19 12h2M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  leaf: 'M20 4C10 2 3 7 5 14c2 7 12 7 15-10ZM5 20l9-10',
  sensors: 'M4 7h16M4 17h16M8 4v6M16 14v6',
  movement: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  results: 'M5 20V10M12 20V4M19 20v-7',
};
export function Icon({name}: {name: IconName}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
