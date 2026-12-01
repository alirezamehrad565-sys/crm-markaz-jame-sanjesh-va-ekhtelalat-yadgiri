const STATIONS = ['ready', 'hold', 'log', 'follow'];
const RAIL_KEYS = ['timeline', 'clinical', 'followups', 'narrative', 'snapshot', 'sessions', 'exercises', 'games', 'comms', 'info'];

const TAB_LANDING = {
  info: 'drawer',
  timeline: 'drawer',
  clinical: 'hub',
  narrative: 'drawer',
  snapshot: 'drawer',
  sessions: 'station',
  exercises: 'drawer',
  games: 'drawer',
  comms: 'drawer'
};

export function resolveWorkshopLanding({
  canSeeClinical = false,
  canSeeGames = false,
  query = {}
} = {}) {
  const rawTab = typeof query.tab === 'string' && query.tab ? query.tab : null;
  const tab = rawTab === 'followups' ? 'timeline' : rawTab;
  const section = typeof query.section === 'string' && query.section ? query.section : null;
  const stationParam = STATIONS.includes(query.station) ? query.station : null;
  const hub = canSeeClinical ? 'clinical' : 'today';

  if (tab && Object.prototype.hasOwnProperty.call(TAB_LANDING, tab)) {
    const where = TAB_LANDING[tab];
    if (where === 'hub') return { hub: canSeeClinical ? 'clinical' : 'today', drawer: null, station: stationParam };
    if (where === 'station') return { hub, drawer: null, station: stationParam ?? 'log' };
    if (tab === 'narrative' && !canSeeClinical) return { hub, drawer: null, station: stationParam };
    if (tab === 'games' && !canSeeGames) return { hub, drawer: null, station: stationParam };
    return { hub, drawer: tab, station: stationParam };
  }

  if (section && RAIL_KEYS.includes(section)) {
    if (section === 'clinical') return { hub: canSeeClinical ? 'clinical' : 'today', drawer: null, station: stationParam };
    if (section === 'narrative' && !canSeeClinical) return { hub, drawer: null, station: stationParam };
    if (section === 'games' && !canSeeGames) return { hub, drawer: null, station: stationParam };
    return { hub, drawer: section, station: stationParam };
  }

  return { hub, drawer: null, station: stationParam };
}
