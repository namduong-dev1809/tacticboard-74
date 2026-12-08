// Core 1974 broadcast configuration, clubs, formations, pitch geometry, and deterministic PRNG.

export const PALETTE = {
  paper: '#F6F1E7',
  paperWarm: '#EFE7D6',
  ink: '#18221B',
  turfDark: '#2E7D47',
  turfLight: '#3B9356',
  dirt: '#8F744E',
  chalk: '#FCFBF5',
  gold: '#F0B429',
  skyTop: '#4A8ED4',
  skyMid: '#8CC4EE',
  skyHorizon: '#F4EAD2',
  sun: '#FFF3DC',
  concrete: '#C7C1B2',
  canopy: '#ECE7DB',
};

export const PITCH = {
  length: 68,          // X: -34 .. +34
  width: 44,           // Z: -22 .. +22
  halfL: 34,
  halfW: 22,
  penaltyDepth: 11.2,
  penaltyHalfW: 11.8,
  sixYardDepth: 4.0,
  sixYardHalfW: 5.8,
  penaltySpotDist: 8.2,
  centerRadius: 6.2,
  goalWidth: 8.2,      // Z: -4.1 .. +4.1
  goalHalfW: 4.1,
  goalHeight: 3.1,
  goalDepth: 2.6,
  ballRadius: 0.62,
  playerHeight: 2.65,
};

export const PRESS_MODES = [
  {
    id: 'low',
    label: 'LOW BLOCK',
    cssClass: 'mode-low',
    linePush: -5.5,
    pressRadius: 9.5,
    sprintBias: 0.68,
    staminaDrain: 0.55,
    tackleAggro: 0.85,
  },
  {
    id: 'mid',
    label: 'MID PRESS',
    cssClass: 'mode-mid',
    linePush: 0.0,
    pressRadius: 13.5,
    sprintBias: 0.86,
    staminaDrain: 0.9,
    tackleAggro: 1.0,
  },
  {
    id: 'high',
    label: 'HIGH PRESS',
    cssClass: 'mode-high',
    linePush: 6.5,
    pressRadius: 18.5,
    sprintBias: 1.06,
    staminaDrain: 1.35,
    tackleAggro: 1.25,
  },
];

export const CLUBS = [
  {
    id: 'oranje',
    name: "ORANJE '74",
    code: 'ORA',
    style: 'Total Football',
    primary: '#E04A2B',
    secondary: '#18221B',
    collar: '#FCFBF5',
    shorts: '#18221B',
    socks: '#E04A2B',
    keeperPrimary: '#E8C547',
    keeperShorts: '#1F2A22',
    roster: [
      { num: 1, name: 'JONG', role: 'GK' },
      { num: 2, name: 'SUURBIER', role: 'LB' },
      { num: 5, name: 'KROL', role: 'RB' },
      { num: 6, name: 'JANSEN', role: 'CM' },
      { num: 14, name: 'VAN HOUT', role: 'AM' },
      { num: 7, name: 'REP', role: 'RW' },
      { num: 9, name: 'VAN DER KERK', role: 'CF' },
    ],
  },
  {
    id: 'azurri',
    name: "AZURRI '74",
    code: 'AZU',
    style: 'Catenaccio',
    primary: '#1D4E89',
    secondary: '#FCFBF5',
    collar: '#FCFBF5',
    shorts: '#FCFBF5',
    socks: '#1D4E89',
    keeperPrimary: '#526370',
    keeperShorts: '#1C2228',
    roster: [
      { num: 1, name: 'ZOFFI', role: 'GK' },
      { num: 3, name: 'FACCHETTI', role: 'LB' },
      { num: 4, name: 'BURGNICH', role: 'RB' },
      { num: 8, name: 'MAZZOLA', role: 'CM' },
      { num: 10, name: 'RIVERA', role: 'AM' },
      { num: 11, name: 'RIVA', role: 'RW' },
      { num: 9, name: 'BONINSEGNA', role: 'CF' },
    ],
  },
  {
    id: 'kaiser',
    name: "KAISER '74",
    code: 'KAI',
    style: 'Libero Press',
    primary: '#F3EFE6',
    secondary: '#18221B',
    collar: '#18221B',
    shorts: '#18221B',
    socks: '#F3EFE6',
    keeperPrimary: '#2E8B57',
    keeperShorts: '#18221B',
    roster: [
      { num: 1, name: 'MAIER', role: 'GK' },
      { num: 2, name: 'VOGTS', role: 'LB' },
      { num: 5, name: 'BECKEN', role: 'RB' },
      { num: 6, name: 'BREITNER', role: 'CM' },
      { num: 12, name: 'OVERATH', role: 'AM' },
      { num: 7, name: 'GRABOWSKI', role: 'RW' },
      { num: 13, name: 'MULLER', role: 'CF' },
    ],
  },
  {
    id: 'samba',
    name: "SAMBA '74",
    code: 'SAM',
    style: 'Ginga Flow',
    primary: '#EBB926',
    secondary: '#1F7A3F',
    collar: '#1F7A3F',
    shorts: '#1D4E89',
    socks: '#FCFBF5',
    keeperPrimary: '#7C3AED',
    keeperShorts: '#18221B',
    roster: [
      { num: 1, name: 'LEAO', role: 'GK' },
      { num: 2, name: 'MARINHO', role: 'LB' },
      { num: 4, name: 'PEREIRA', role: 'RB' },
      { num: 8, name: 'PIAZZA', role: 'CM' },
      { num: 10, name: 'RIVELINO', role: 'AM' },
      { num: 7, name: 'JAIR', role: 'RW' },
      { num: 9, name: 'VALDOMIRO', role: 'CF' },
    ],
  },
  {
    id: 'albicel',
    name: "ALBICEL '74",
    code: 'ALB',
    style: 'Tango Press',
    primary: '#4EA8DE',
    secondary: '#FCFBF5',
    collar: '#FCFBF5',
    shorts: '#18221B',
    socks: '#FCFBF5',
    keeperPrimary: '#2D6A4F',
    keeperShorts: '#18221B',
    roster: [
      { num: 1, name: 'CARNEVALI', role: 'GK' },
      { num: 2, name: 'WOLFF', role: 'LB' },
      { num: 4, name: 'PERFUMO', role: 'RB' },
      { num: 6, name: 'BRINDISI', role: 'CM' },
      { num: 10, name: 'KEMPES', role: 'AM' },
      { num: 7, name: 'HOUSEMAN', role: 'RW' },
      { num: 9, name: 'AYALA', role: 'CF' },
    ],
  },
  {
    id: 'polonia',
    name: "POLONIA '74",
    code: 'POL',
    style: 'Wing Blitz',
    primary: '#C92A2A',
    secondary: '#FCFBF5',
    collar: '#FCFBF5',
    shorts: '#FCFBF5',
    socks: '#C92A2A',
    keeperPrimary: '#E8C547',
    keeperShorts: '#18221B',
    roster: [
      { num: 1, name: 'TOMASZ', role: 'GK' },
      { num: 2, name: 'SZYMAN', role: 'LB' },
      { num: 5, name: 'ZMUDA', role: 'RB' },
      { num: 6, name: 'KASPER', role: 'CM' },
      { num: 12, name: 'DEYNA', role: 'AM' },
      { num: 16, name: 'LATO', role: 'RW' },
      { num: 17, name: 'SZARMACH', role: 'CF' },
    ],
  },
  {
    id: 'tartan',
    name: "TARTAN '74",
    code: 'TAR',
    style: 'Highland Grit',
    primary: '#1B365D',
    secondary: '#F0B429',
    collar: '#F0B429',
    shorts: '#FCFBF5',
    socks: '#C92A2A',
    keeperPrimary: '#D97706',
    keeperShorts: '#18221B',
    roster: [
      { num: 1, name: 'HARVEY', role: 'GK' },
      { num: 2, name: 'JARDINE', role: 'LB' },
      { num: 4, name: 'MCGRAIN', role: 'RB' },
      { num: 6, name: 'BREMNER', role: 'CM' },
      { num: 10, name: 'DALGLISH', role: 'AM' },
      { num: 7, name: 'LORIMER', role: 'RW' },
      { num: 9, name: 'JORDAN', role: 'CF' },
    ],
  },
  {
    id: 'bleus',
    name: "BLEUS '74",
    code: 'BLE',
    style: 'Square Midfield',
    primary: '#26469A',
    secondary: '#E04A2B',
    collar: '#FCFBF5',
    shorts: '#FCFBF5',
    socks: '#E04A2B',
    keeperPrimary: '#16A34A',
    keeperShorts: '#18221B',
    roster: [
      { num: 1, name: 'BARATELLI', role: 'GK' },
      { num: 2, name: 'TRESOR', role: 'LB' },
      { num: 5, name: 'JANVION', role: 'RB' },
      { num: 6, name: 'BATHE', role: 'CM' },
      { num: 10, name: 'PLATIN', role: 'AM' },
      { num: 7, name: 'ROCHET', role: 'RW' },
      { num: 9, name: 'LACOMBE', role: 'CF' },
    ],
  },
];

// 7v7 base formation coordinates for home team attacking +X (away team mirrors X).
export const FORMATION_7V7 = [
  { role: 'GK', x: -31.8, z: 0.0 },
  { role: 'LB', x: -18.5, z: -10.5 },
  { role: 'RB', x: -18.5, z: 10.5 },
  { role: 'CM', x: -6.5, z: -2.0 },
  { role: 'AM', x: 5.5, z: -9.5 },
  { role: 'RW', x: 7.5, z: 10.5 },
  { role: 'CF', x: 18.0, z: 0.5 },
];

export const MATCH = {
  realSecondsPerHalf: 60, // 2 minutes total real time => 90:00 match clock
  halfMinutes: 45,
  kickoffDelay: 1.0,
  goalCelebrationSec: 3.1,
  restartDelay: 0.9,
  maxShotCharge: 1.0,
};

export const AD_BOARDS = [
  { text: "MUNICH '74", bg: '#F6F1E7', fg: '#18221B', accent: '#E04A2B' },
  { text: "ORANJE '74", bg: '#E04A2B', fg: '#FCFBF5', accent: '#18221B' },
  { text: 'TOTAL FOOTBALL', bg: '#18221B', fg: '#F6F1E7', accent: '#F0B429' },
  { text: "TACTICBOARD '74", bg: '#F0B429', fg: '#18221B', accent: '#1D4E89' },
  { text: "AZURRI '74", bg: '#1D4E89', fg: '#FCFBF5', accent: '#F0B429' },
  { text: "CUP FINAL '74", bg: '#2B6E41', fg: '#FCFBF5', accent: '#F0B429' },
];

export function createRng(seed = 1) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
