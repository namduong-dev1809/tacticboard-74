// Tactical formations, press-trap logic, and pass-chain shot bonuses for TACTICBOARD '74.

export const FORMATIONS = [
  {
    id: 'total-press',
    code: '2-3-1',
    name: 'TOTAL PRESS',
    tagline: 'High wingbacks · Central triangle',
    coords: [
      { role: 'GK', x: -31.8, z: 0.0 },
      { role: 'LB', x: -17.0, z: -11.2 },
      { role: 'RB', x: -17.0, z: 11.2 },
      { role: 'CM', x: -5.5, z: -1.5 },
      { role: 'AM', x: 6.5, z: -10.0 },
      { role: 'RW', x: 8.5, z: 10.8 },
      { role: 'CF', x: 18.5, z: 0.4 },
    ],
  },
  {
    id: 'counter',
    code: '3-2-1',
    name: 'COUNTER',
    tagline: 'Compact back three · Direct break',
    coords: [
      { role: 'GK', x: -32.0, z: 0.0 },
      { role: 'LB', x: -21.5, z: -11.8 },
      { role: 'RB', x: -21.5, z: 11.8 },
      { role: 'CM', x: -16.5, z: 0.0 },
      { role: 'AM', x: -1.5, z: -7.5 },
      { role: 'RW', x: 1.5, z: 8.5 },
      { role: 'CF', x: 17.0, z: 0.0 },
    ],
  },
  {
    id: 'wing-overload',
    code: '2-2-2',
    name: 'WING OVERLOAD',
    tagline: 'Twin wide forwards · Diagonal switches',
    coords: [
      { role: 'GK', x: -31.8, z: 0.0 },
      { role: 'LB', x: -18.5, z: -9.5 },
      { role: 'RB', x: -18.5, z: 9.5 },
      { role: 'CM', x: -4.0, z: -6.5 },
      { role: 'AM', x: -2.0, z: 6.5 },
      { role: 'RW', x: 14.5, z: 13.5 },
      { role: 'CF', x: 15.5, z: -11.5 },
    ],
  },
];

export function getFormationCoords(formationIndex = 0) {
  return FORMATIONS[formationIndex % FORMATIONS.length].coords;
}

export function getChainBonus(chainCount) {
  if (chainCount >= 4) return { curveMult: 1.35, paceMult: 1.16, label: 'TOTAL FOOTBALL +35% CURVE' };
  if (chainCount === 3) return { curveMult: 1.24, paceMult: 1.11, label: 'CHAIN ×3 · +24% CURVE' };
  if (chainCount === 2) return { curveMult: 1.12, paceMult: 1.06, label: 'CHAIN ×2 · +12% CURVE' };
  return { curveMult: 1.0, paceMult: 1.0, label: 'BUILD A PASS CHAIN' };
}

export function computeTeamStamina(players, team) {
  let sum = 0;
  let count = 0;
  for (const p of players) {
    if (p.team === team && p.role !== 'GK') {
      sum += p.stamina;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 1;
}

export function countActivePressers(players, team) {
  let n = 0;
  for (const p of players) {
    if (p.team === team && p.isPressing) n += 1;
  }
  return n;
}
