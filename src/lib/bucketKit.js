// The basketball build-screen figure's HOME (white "Association") kit trim, team by team, for the two trial trim
// styles drawn by components/bucketKitStyles.jsx. Stylized, never a replica: no logos, no fabric, only the trim
// pattern, the colours and the lettering colours, so the figure reads as "that team's home whites" at a glance.
//
// Style A (faithful trim) is live for every team (owner 11-29); kitStyle() below has the dev-only switch.
//
// Spec fields (widths are in figure units; the chest is ~165 units across, so 3 units is ~2% of the chest):
//   neck    'V' | 'crew'                        collar shape (the figure is cut as a V; crew is drawn over it)
//   collar  [[colour, width], ...]               collar bands, from the edge inward ('gap' = a white gap)
//   arm     [[colour, width], ...]               armhole bands (defaults to collar)
//   side    null | [[colour, width], ...]        jersey side stripe/panel bands, from the side seam inward
//   sideS   null | [[colour, width], ...]        shorts side stripe/panel bands, from the outer seam inward
//   hem     null | [[colour, width], ...]        shorts hem bands, from the leg opening up
//   waist   { fill, stripe? }                    waistband colour (null fill: white) and an optional centre stripe
//   pin     null | colour                        pinstripes (Hornets, Magic)
//   word    [fill, outline?, outline2?]          wordmark colours (outline null: none)
//   num     [fill, outline?, outline2?]          number colours
//   main / accent                                the two colours Style B (bold simple) is built from
//   src                                          where the trim was read from
//
// Sources: the team's Association kit as drawn in its Wikipedia infobox (Kit_body/Kit_shorts_<team>_association
// images, kept current by the uniform editors), the LockerVision "Association Edition story guide" text that
// Wikipedia quotes (lockervision.nba.com), and the team colour boxes Wikipedia cites to each NBA reproduction and
// usage guideline sheet. LockerVision and SportsLogos did not answer automated fetches (Nov 2026).
// No black lines unless the real home uniform has black trim (BKN, CHI, MIA, ORL, POR, SAS, SAC, TOR, UTA).

const W = 'gap'

export const BUCKET_KITS = {
  ATL: { neck: 'crew', collar: [['#C8102E', 4.5], ['#FDB927', 2]], side: [['#C8102E', 4], ['#FDB927', 2.5]], sideS: [['#C8102E', 5], ['#FDB927', 3]], hem: null, waist: { fill: null, stripe: '#C8102E' },
    word: ['#C8102E', '#FDB927'], num: ['#C8102E', '#FDB927'], main: '#C8102E', accent: '#FDB927',
    src: 'Wikipedia kit _atlantahawks_association2021; LockerVision: red/yellow side inserts the length of jersey and short, lettering bordered in yellow' },
  BOS: { neck: 'crew', collar: [['#007A33', 5]], side: null, sideS: [['#007A33', 2], [W, 2], ['#007A33', 2]], hem: [['#007A33', 4]], waist: { fill: '#007A33' },
    word: ['#007A33', null], num: ['#007A33', null], main: '#007A33', accent: '#007A33',
    src: 'Wikipedia kit _bostonceltics_association: green collar/armholes, green waistband, green double side piping and hem on the shorts' },
  BKN: { neck: 'crew', collar: [['#000000', 5]], side: null, sideS: [['#000000', 3]], hem: [['#000000', 4]], waist: { fill: null, stripe: '#000000' },
    word: ['#000000', null], num: ['#000000', null], main: '#000000', accent: '#707271',
    src: 'Wikipedia kit _brooklynnets_association: black binding, black lettering, black shorts piping' },
  CHA: { neck: 'V', collar: [['#00788C', 5], ['#1D1160', 1.5]], side: null, sideS: [['#00788C', 6], ['#1D1160', 1.5]], hem: [['#00788C', 3.5]], waist: { fill: '#00788C' }, pin: '#8FD3DE',
    word: ['#00788C', '#1D1160'], num: ['#00788C', '#1D1160'], main: '#00788C', accent: '#1D1160',
    src: 'Wikipedia kit _charlottehornets_association2021: teal pinstripes, teal binding, teal waistband and side panel' },
  CHI: { neck: 'crew', collar: [['#CE1141', 3], ['#000000', 1.5], ['#CE1141', 2]], side: null, sideS: [['#CE1141', 2.5], ['#000000', 1.5], ['#CE1141', 2]], hem: [['#CE1141', 2.5], ['#000000', 1.5], ['#CE1141', 2]], waist: { fill: '#CE1141', stripe: '#000000' },
    word: ['#CE1141', '#000000'], num: ['#CE1141', '#000000'], main: '#CE1141', accent: '#000000',
    src: 'Wikipedia kit _chicagobulls_association: red-black-red binding, side stripe and hem stripes; red lettering in black' },
  CLE: { neck: 'V', collar: [['#860038', 4]], side: null, sideS: null, hem: null, waist: { fill: null, stripe: '#860038' },
    word: ['#860038', '#BC945C'], num: ['#860038', '#BC945C'], main: '#860038', accent: '#BC945C',
    src: "Wikipedia kit _'22_Cleveland_Cavaliers_association: a clean white set, wine lettering, almost no trim" },
  DAL: { neck: 'V', collar: [['#002B5E', 4], ['#0064B1', 2]], side: [['#002B5E', 4], [W, 1.5], ['#0064B1', 1.5]], sideS: [['#002B5E', 4], [W, 1.5], ['#0064B1', 1.5]], hem: null, waist: { fill: null, stripe: '#002B5E' },
    word: ['#002B5E', '#B8C4CA'], num: ['#002B5E', '#B8C4CA'], main: '#002B5E', accent: '#0064B1',
    src: 'Wikipedia kit _dallasmavericks_association: navy binding with a royal pipe, navy and royal side stripes' },
  DEN: { neck: 'V', collar: [['#FEC524', 4], ['#0E2240', 2]], side: null, sideS: [['#0E2240', 9]], hem: [['#0E2240', 4]], waist: { fill: '#0E2240', stripe: '#FFFFFF' },
    word: ['#FEC524', '#8B2131'], num: ['#0E2240', '#FEC524'], main: '#0E2240', accent: '#FEC524',
    src: 'Wikipedia kit _denvernuggets_association: gold collar on navy, navy waistband with a white stripe, navy panels low on the shorts' },
  DET: { neck: 'V', collar: [['#1D42BA', 4], ['#C8102E', 2]], side: [['#1D42BA', 6], ['#C8102E', 2]], sideS: [['#1D42BA', 7], ['#C8102E', 2]], hem: null, waist: { fill: null, stripe: '#1D42BA' },
    word: ['#C8102E', '#1D42BA'], num: ['#C8102E', '#1D42BA'], main: '#1D42BA', accent: '#C8102E',
    src: 'LockerVision (via Wikipedia): classic stripes on the side inserts of jersey and shorts; kit _detroitpistons_association' },
  GSW: { neck: 'crew', collar: [['#1D428A', 4], ['#FFC72C', 2]], side: [['#1D428A', 3]], sideS: [['#FFC72C', 5], ['#1D428A', 2]], hem: null, waist: { fill: null, stripe: '#FFC72C' },
    word: ['#1D428A', '#FFC72C'], num: ['#1D428A', '#FFC72C'], main: '#1D428A', accent: '#FFC72C',
    src: 'Wikipedia kit _gswarriors_association: blue binding, gold side panels on the shorts' },
  HOU: { neck: 'V', collar: [['#CE0E2D', 4], ['#FFD520', 2]], side: null, sideS: [['#CE0E2D', 5], ['#FFD520', 2]], hem: [['#CE0E2D', 4]], waist: { fill: null, stripe: '#CE0E2D' },
    word: ['#CE0E2D', '#FFD520'], num: ['#CE0E2D', '#FFD520'], main: '#CE0E2D', accent: '#FFD520',
    src: "Wikipedia kit _'26_Houston_Rockets_association: red binding with a yellow pipe, red/yellow shorts sides, red hem" },
  IND: { neck: 'V', collar: [['#002D62', 4], ['#FDBB30', 2]], side: [[W, 1.5], ['#FDBB30', 3]], sideS: [[W, 1.5], ['#FDBB30', 3]], hem: null, waist: { fill: null, stripe: '#002D62' },
    word: ['#002D62', '#FDBB30'], num: ['#002D62', '#FDBB30'], main: '#002D62', accent: '#FDBB30',
    src: 'Wikipedia kit _indianapacers_association: navy binding, gold pipe, gold accents down each side' },
  LAC: { neck: 'V', collar: [['#12173F', 3], ['#C8102E', 1.5], ['#4891CE', 1.5]], side: [['#4891CE', 3]], sideS: [['#12173F', 3], ['#C8102E', 1.5], ['#4891CE', 1.5]], hem: [['#12173F', 2.5], ['#C8102E', 1.5]], waist: { fill: '#12173F' },
    word: ['#12173F', null], num: ['#C8102E', '#12173F'], main: '#12173F', accent: '#C8102E',
    src: 'Wikipedia kit _laclippers_association_2425: navy-red-blue binding; navy script, red numbers' },
  LAL: { neck: 'V', collar: [['#552583', 4], ['#FDB927', 2]], side: null, sideS: [['#552583', 7], ['#FDB927', 2.5]], hem: null, waist: { fill: '#552583' },
    word: ['#552583', '#FDB927'], num: ['#552583', '#FDB927'], main: '#552583', accent: '#FDB927',
    src: "Wikipedia kit _'18_Los_Angeles_Lakers_association: purple binding, gold pipe, purple waistband and purple/gold shorts sides" },
  MEM: { neck: 'V', collar: [['#12173F', 4.5], ['#5D76A9', 2]], side: [['#12173F', 5], ['#5D76A9', 2]], sideS: [['#12173F', 5], ['#5D76A9', 2]], hem: [['#12173F', 3]], waist: { fill: null, stripe: '#12173F' },
    word: ['#12173F', null], num: ['#12173F', '#5D76A9'], main: '#12173F', accent: '#5D76A9',
    src: 'Wikipedia kit _memphisgrizzlies_association: navy binding and side panels piped in Beale Street blue' },
  MIA: { neck: 'V', collar: [['#000000', 4], ['#98002E', 2]], side: [['#98002E', 4], ['#000000', 1.5]], sideS: [['#98002E', 5], ['#000000', 1.5]], hem: [['#98002E', 4]], waist: { fill: null, stripe: '#98002E' },
    word: ['#98002E', '#000000', '#F9A01B'], num: ['#98002E', '#000000'], main: '#98002E', accent: '#000000',
    src: 'LockerVision (via Wikipedia): red, black and gold on a home white; kit _miamiheat_association' },
  MIL: { neck: 'V', collar: [['#00471B', 5.5]], side: [['#00471B', 3], ['#EEE1C6', 2.5], ['#00471B', 1]], sideS: [['#00471B', 4], ['#EEE1C6', 3], ['#00471B', 1]], hem: null, waist: { fill: null, stripe: '#00471B' },
    // (cream on the home white needs a thin green edge to read; the cream outline on the lettering doesn't read at all)
    word: ['#00471B', null], num: ['#00471B', null], main: '#00471B', accent: '#0077C0',
    src: 'Wikipedia kit _milwaukeebucks_association: green binding, green and cream sides' },
  MIN: { neck: 'V', collar: [['#009A44', 3], ['#1D428A', 3]], side: null, sideS: null, hem: [['#1D428A', 3], [W, 1.5], ['#009A44', 2]], waist: { fill: '#1D428A', stripe: '#009A44' },
    word: ['#1D428A', '#009A44'], num: ['#1D428A', '#009A44'], main: '#1D428A', accent: '#009A44',
    src: "Wikipedia kit _'26_Minnesota_Timberwolves_association: green and blue binding, blue and green hem stripes" },
  NOP: { neck: 'V', collar: [['#0C2340', 4], ['#B9975B', 2]], side: [['#0C2340', 4], ['#B9975B', 1.5], ['#C8102E', 1.5]], sideS: [['#0C2340', 4], ['#B9975B', 1.5], ['#C8102E', 1.5]], hem: null, waist: { fill: null, stripe: '#0C2340' },
    word: ['#0C2340', '#B9975B'], num: ['#0C2340', '#B9975B'], main: '#0C2340', accent: '#B9975B',
    src: 'Wikipedia kit _neworleanspelicans_association: navy binding with gold, navy/gold/red sides' },
  NYK: { neck: 'V', collar: [['#006BB6', 4.5], ['#F58426', 2]], side: null, sideS: null, hem: [['#F58426', 2], ['#006BB6', 2.5], ['#BEC0C2', 1.5]], waist: { fill: '#006BB6', stripe: '#F58426' },
    word: ['#F58426', '#006BB6', '#BEC0C2'], num: ['#F58426', '#006BB6', '#BEC0C2'], main: '#006BB6', accent: '#F58426',
    src: 'LockerVision (via Wikipedia): orange "New York" outlined in royal and gray; kit _\'17_New_York_Knicks_association: blue binding with orange, blue waistband' },
  OKC: { neck: 'crew', collar: [['#007AC1', 4], ['#EF3B24', 2]], side: [['#007AC1', 3], ['#EF3B24', 1.5]], sideS: [['#007AC1', 5], ['#EF3B24', 2]], hem: null, waist: { fill: null, stripe: '#007AC1' },
    word: ['#007AC1', '#002D62'], num: ['#007AC1', '#002D62'], main: '#007AC1', accent: '#EF3B24',
    src: 'Wikipedia kit _okcthunder_association: blue binding with a sunset pipe, blue/orange sides' },
  ORL: { neck: 'V', collar: [['#000000', 1.5], ['#0050B5', 4]], side: null, sideS: null, hem: [['#0050B5', 4], ['#000000', 1.5]], waist: { fill: '#000000', stripe: '#0050B5' }, pin: '#000000',
    word: ['#0050B5', '#000000'], num: ['#000000', '#0050B5'], main: '#0050B5', accent: '#000000',
    src: "Wikipedia kit _'25_Orlando_Magic: black pinstripes, blue binding edged in black, blue hem" },
  PHI: { neck: 'V', collar: [['#006BB6', 4], ['#ED174C', 2]], side: [['#002B5C', 8]], sideS: [['#002B5C', 8], ['#ED174C', 2]], hem: null, waist: { fill: null, stripe: '#006BB6' },
    word: ['#ED174C', '#006BB6'], num: ['#006BB6', '#ED174C'], main: '#006BB6', accent: '#ED174C',
    src: 'Wikipedia kit _philadelphia76ers_association: blue binding with red, navy side panels (stars left out)' },
  PHX: { neck: 'V', collar: [['#E56020', 4], ['#1D1160', 2]], side: null, sideS: [['#1D1160', 6], ['#E56020', 2.5]], hem: null, waist: { fill: null, stripe: '#E56020' },
    word: ['#1D1160', '#E56020'], num: ['#1D1160', '#E56020'], main: '#1D1160', accent: '#E56020',
    src: 'Wikipedia kit _phxsuns2024h: orange binding with purple, purple/orange streak on the shorts (drawn as a side panel)' },
  POR: { neck: 'V', collar: [['#000000', 4], ['#E03A3E', 2]], side: null, sideS: [['#000000', 4], ['#E03A3E', 2]], hem: null, waist: { fill: null, stripe: '#000000' },
    word: ['#000000', '#E03A3E'], num: ['#000000', '#E03A3E'], main: '#E03A3E', accent: '#000000',
    src: 'Wikipedia kit _portlandtrailblazers_association; team release: silver removed, black, red and white only (the chest pinwheel sash is left out)' },
  SAC: { neck: 'V', collar: [['#5A2D81', 5]], side: [['#5A2D81', 9]], sideS: [['#5A2D81', 9]], hem: null, waist: { fill: null, stripe: '#5A2D81' },
    word: ['#5A2D81', '#63727A'], num: ['#5A2D81', '#63727A'], main: '#5A2D81', accent: '#63727A',
    src: 'Wikipedia kit _sacramentokings_association2324: purple binding and wide purple side panels' },
  SAS: { neck: 'V', collar: [['#000000', 4], ['#C4CED4', 2]], side: [['#000000', 4], ['#C4CED4', 2.5]], sideS: [['#000000', 7], ['#C4CED4', 2]], hem: null, waist: { fill: null, stripe: '#000000' },
    word: ['#000000', '#C4CED4'], num: ['#000000', '#C4CED4'], main: '#000000', accent: '#C4CED4',
    src: 'Wikipedia kit _sanantoniospurs_association: black binding with silver, black/silver side panels' },
  TOR: { neck: 'V', collar: [['#000000', 4.5]], side: null, sideS: [['#CE1141', 6]], hem: null, waist: { fill: null, stripe: '#CE1141' },
    word: ['#CE1141', '#000000'], num: ['#CE1141', '#000000'], main: '#CE1141', accent: '#000000',
    src: 'Wikipedia kit _torontoraptors_association2021: black binding, red lettering trimmed black, red on the shorts (the chest chevron is left out)' },
  UTA: { neck: 'V', collar: [['#4E008E', 4.5], ['#000000', 1.5]], side: null, sideS: null, hem: [['#4E008E', 4]], waist: { fill: '#4E008E' },
    word: ['#4E008E', '#79A3DC'], num: ['#4E008E', '#79A3DC'], main: '#4E008E', accent: '#79A3DC',
    src: "Wikipedia kit _'25_Utah_Jazz_association: purple binding, purple waistband and hem" },
  WAS: { neck: 'V', collar: [['#002B5C', 3], ['#E31837', 3]], arm: [['#E31837', 4], ['#002B5C', 2]], side: null, sideS: [['#E31837', 3], [W, 1], ['#002B5C', 3]], hem: null, waist: { fill: null, stripe: '#002B5C' },
    word: ['#002B5C', '#E31837'], num: ['#002B5C', '#E31837'], main: '#002B5C', accent: '#E31837',
    src: "LockerVision (via Wikipedia): the shoulder-and-stripe design; kit _'17_Washington_Wizards_association: red shoulders on navy collar, red/navy shorts stripes" },
}

// A team without a spec (an old franchise, a college side) is drawn from its two card colours
export function bucketKit(team, color, color2) {
  const k = BUCKET_KITS[team]
  if (k) return k
  const c = color && color !== 'transparent' ? color : '#1D428A'
  const c2 = color2 && color2 !== 'transparent' ? color2 : c
  return { neck: 'V', collar: [[c, 4.5], [c2, 2]], side: null, sideS: [[c, 5], [c2, 2]], hem: null, waist: { fill: null, stripe: c },
    word: [c, c2], num: [c, c2], main: c, accent: c2, src: 'card colours' }
}

// The style: 'a' (faithful trim), the owner's pick for every team (11-29). On the dev server only, ?kit=0 / ?kit=b
// shows the old trim or bold simple to compare (remembered in localStorage 'bap-kit-style'; ?kit=a clears it).
const KEY = 'bap-kit-style'
let cached
export function kitStyle() {
  if (cached !== undefined) return cached
  // (owner 12-01: off. Its trim copied each team's real home uniform (the Hornets' pinstripes); the figure wears the
  // cards' kit instead, BucketFigureOverlay.jsx figureMarks)
  cached = 0
  if (!import.meta.env?.DEV) return cached
  try {
    const q = new URLSearchParams(window.location.search).get('kit')
    let v = q != null ? q.toLowerCase() : localStorage.getItem(KEY)
    if (q != null) { if (v === '0' || v === 'b') localStorage.setItem(KEY, v); else localStorage.removeItem(KEY) }
    if (v === '0') cached = 0
    else if (v === 'b') cached = 'b'
  } catch {}
  return cached
}
