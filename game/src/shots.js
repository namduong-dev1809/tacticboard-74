// Deterministic 4-shot broadcast storyboard staging with dynamic camera variety for ?shot=cover|goal|tactics|fulltime&seed=1.
import * as THREE from '../vendor/three.module.min.js';
import { PITCH } from './config.js';

function placeTeam(world, team, coords) {
  const players = world.players.filter((p) => p.team === team);
  for (let i = 0; i < players.length && i < coords.length; i++) {
    const p = players[i];
    const c = coords[i];
    p.x = c.x;
    p.z = c.z;
    p.vx = c.vx ?? 0;
    p.vz = c.vz ?? 0;
    p.facing = c.facing ?? (team === 0 ? Math.PI / 2 : -Math.PI / 2);
    p.stamina = c.stamina ?? 0.85;
    p.animPhase = c.animPhase ?? (i * 0.9);
    p.kickTimer = c.kickTimer ?? 0;
    p.diveTimer = c.diveTimer ?? 0;
    p.diveProgress = c.diveProgress ?? 0;
    p.diveDir = c.diveDir ?? 1;
    p.sprawled = Boolean(c.sprawled);
    p.celebrating = Boolean(c.celebrating);
    p.applauding = Boolean(c.applauding);
    p.dejected = Boolean(c.dejected);
    p.isPressing = Boolean(c.isPressing);
  }
}

export function stageShotScene(shotName, world, renderer) {
  world.homeClubIndex = 0; // ORANJE '74
  world.awayClubIndex = 1; // AZURRI '74
  world.tournament.reset(0);
  world.tournament.roundIndex = 2; // CUP FINAL
  renderer.rebuildPlayerRigs();
  world.pressModeIndex = 2; // HIGH PRESS
  world.formationIndex = 0; // 2-3-1 TOTAL PRESS
  world.weatherIndex = 0; // GOLDEN SUN default for bright sunlit Cover, Goal & Full-Time
  world.showTacticsOverlay = false;
  world.timeSec = 12.4;
  world.ball.ownerId = null;
  world.passLanePreview = null;

  // Edge-to-edge golden-hour broadcast camera: BOTH 3D goals framed 100% cleanly
  renderer.cameraOverride = {
    pos: new THREE.Vector3(0, 28.0, 64.2),
    target: new THREE.Vector3(0, 0.8, -3.2),
  };

  if (shotName === 'cover') {
    // 1-cover.jpg: Peak climax — Telstar ball high in mid-air on golden-ivory curved ribbon,
    // diving keeper mid-flight, CHAIN x2 assist lane, golden HIGH PRESS rings, BOTH goals visible.
    world.phase = 'play';
    world.score = [2, 1];
    world.matchSeconds = 74 * 60 + 18;
    world.controlledPlayerId = 6; // #9 VAN DER KERK
    world.telemetry.setCommentary(74, 'TIMED GREEN! #9 VAN DER KERK · 108 KM/H curler off CHAIN ×2 (xG 0.38)!');

    placeTeam(world, 0, [
      { x: -31.2, z: 0.4, facing: Math.PI / 2, stamina: 0.96 },
      { x: -12.5, z: -12.0, vx: 6, vz: 1, facing: 1.4, stamina: 0.78 },
      { x: -11.0, z: 11.2, vx: 7, vz: -1, facing: 1.7, stamina: 0.82 },
      { x: -2.0, z: -4.2, vx: 8, vz: 2, facing: 1.35, stamina: 0.71 },
      { x: 6.5, z: -12.2, vx: 7, vz: 4, facing: 1.15, stamina: 0.64 },
      { x: 11.5, z: 10.6, vx: 9, vz: -3, facing: 1.85, stamina: 0.56 },
      { x: 17.5, z: 3.4, vx: 6, vz: -2, facing: 1.82, stamina: 0.68, kickTimer: 0.14 }, // #9 striking curled shot!
    ]);

    placeTeam(world, 1, [
      { x: 32.2, z: -0.9, facing: -Math.PI / 2, stamina: 0.9, diveTimer: 0.36, diveProgress: 0.46, diveDir: -1 },
      { x: 24.5, z: -7.6, vx: -7, vz: 2, facing: -1.3, stamina: 0.62 },
      { x: 20.4, z: 4.8, vx: -8, vz: -1, facing: -1.6, stamina: 0.48, isPressing: true },
      { x: 11.2, z: -2.5, vx: -7, vz: 1, facing: -1.45, stamina: 0.54, isPressing: true },
      { x: 2.5, z: 7.4, vx: -5, vz: -2, facing: -1.9, stamina: 0.72 },
      { x: -4.5, z: -8.6, vx: -4, vz: 1, facing: -1.4, stamina: 0.8 },
      { x: -14.8, z: 1.6, vx: -2, vz: 0, facing: -1.5, stamina: 0.88 },
    ]);

    world.passChain = {
      team: 0,
      count: 2,
      segments: [
        { x1: -2.0, z1: -4.2, x2: 6.5, z2: -12.2, age: 0.8 },
        { x1: 6.5, z1: -12.2, x2: 17.5, z2: 3.4, age: 0.3 },
      ],
    };

    const trail = [];
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = 18.0 + t * 9.8;
      const y = 0.76 + Math.sin(t * Math.PI * 0.68) * 4.1;
      const z = 3.2 - t * 4.5 - Math.sin(t * Math.PI) * 2.25;
      trail.push({ x, y, z, age: (1 - t) * 0.45 });
    }
    const tip = trail[trail.length - 1];
    world.ball.x = tip.x;
    world.ball.y = tip.y;
    world.ball.z = tip.z;
    world.ball.vx = 28;
    world.ball.vy = 2.4;
    world.ball.vz = -7.5;
    world.ball.rotX = 1.4;
    world.ball.rotZ = -2.2;
    world.ball.isShot = true;
    world.ball.trail = trail;

    return { shotCharge: 0.82 }; // Right inside the Timed Finish green sweet-spot (74%-88%)!
  }

  if (shotName === 'goal') {
    // 2-goal.jpg: FC26-style Goal Pro-Cam right behind #9 VAN DER KERK looking into the bulging 3D net,
    // sprawled keeper, erupting stand with waving flags & confetti, and lower-third GOAL! graphic!
    renderer.cameraOverride = {
      pos: new THREE.Vector3(15.2, 9.8, 23.2),
      target: new THREE.Vector3(31.2, 2.4, -1.8),
    };

    world.phase = 'goal';
    world.proLock.rating = 9.2;
    world.score = [3, 1];
    world.matchSeconds = 75 * 60 + 2;
    world.lastGoal = {
      team: 0,
      clubName: "ORANJE '74",
      num: 9,
      name: 'VAN DER KERK',
      minute: 75,
      chain: 2,
    };

    placeTeam(world, 0, [
      { x: -30.5, z: 0.0, facing: Math.PI / 2, stamina: 0.96, celebrating: true },
      { x: -7.5, z: -10.5, facing: 1.5, stamina: 0.76, celebrating: true },
      { x: -6.0, z: 9.8, facing: 1.6, stamina: 0.8, celebrating: true },
      { x: 10.5, z: -3.2, facing: 1.4, stamina: 0.69, celebrating: true },
      { x: 18.5, z: -8.2, facing: 1.2, stamina: 0.64, celebrating: true },
      { x: 21.5, z: 6.4, facing: 2.1, stamina: 0.58, celebrating: true },
      { x: 24.4, z: 1.4, facing: 2.65, stamina: 0.62, celebrating: true }, // #9 leaping in foreground!
    ]);

    placeTeam(world, 1, [
      { x: 33.1, z: -1.4, facing: -Math.PI / 2, stamina: 0.85, sprawled: true },
      { x: 27.6, z: -6.8, facing: 1.4, stamina: 0.58, dejected: true },
      { x: 25.8, z: 5.8, facing: 1.6, stamina: 0.45, dejected: true },
      { x: 16.2, z: -1.8, facing: 1.5, stamina: 0.54, dejected: true },
      { x: 5.0, z: 6.2, facing: 1.5, stamina: 0.7 },
      { x: -2.0, z: -7.5, facing: 1.5, stamina: 0.78 },
      { x: -12.0, z: 1.2, facing: 1.5, stamina: 0.86 },
    ]);

    world.ball.x = PITCH.halfL + PITCH.goalDepth - 0.55;
    world.ball.y = 2.05;
    world.ball.z = -1.65;
    world.ball.isShot = false;
    world.ball.trail = [
      { x: 24.8, y: 2.9, z: 1.2, age: 0.5 },
      { x: 29.6, y: 2.6, z: -0.4, age: 0.3 },
      { x: 33.8, y: 2.25, z: -1.35, age: 0.15 },
      { x: world.ball.x, y: world.ball.y, z: world.ball.z, age: 0.0 },
    ];
    world.passChain = { team: 0, count: 0, segments: [] };

    renderer.stadium.triggerGoalNetBulge(1, 2.05, -1.65, 2.05);
    renderer.stadium.update(0.05, world.timeSec);
    renderer.stadium.setDeterministicCelebration(world.timeSec, 1);

    return { shotCharge: 0 };
  }

  if (shotName === 'tactics') {
    // 3-tactics.jpg: High tactical broadcast angle + floating 1974 Editorial Tactical Slate on right,
    // showing 3-pass CHAIN x3 web, diagonal wing switch arrow, 2 HIGH PRESS trap rings, stamina arcs & PRO LOCK mode.
    renderer.cameraOverride = {
      pos: new THREE.Vector3(-1.5, 29.0, 63.4),
      target: new THREE.Vector3(2.2, 0.7, -3.0),
    };

    world.phase = 'play';
    world.weatherIndex = 2; // FLOODLIT NIGHT RAIN showcase on Shot 3!
    world.showTacticsOverlay = true;
    world.proLock.enabled = true;
    world.proLock.rating = 9.2;
    world.score = [1, 1];
    world.matchSeconds = 58 * 60 + 42;
    world.controlledPlayerId = 4; // #14 VAN HOUT
    world.telemetry.setCommentary(58, 'NIGHT RAIN · +12% WET SKIM! #14 VAN HOUT switches CHAIN ×3 to #7 REP!');

    placeTeam(world, 0, [
      { x: -31.0, z: 0.0, facing: Math.PI / 2, stamina: 0.97 },
      { x: -17.5, z: -11.4, vx: 4, vz: -1, facing: 1.35, stamina: 0.86 },
      { x: -14.2, z: 10.8, vx: 5, vz: 0, facing: 1.55, stamina: 0.88 },
      { x: -3.5, z: 3.4, vx: 6, vz: -2, facing: 1.2, stamina: 0.72 },
      { x: 4.8, z: -5.8, vx: 5, vz: 2, facing: 1.95, stamina: 0.79 },
      { x: 16.5, z: 12.6, vx: 9, vz: -1, facing: 1.65, stamina: 0.52 },
      { x: 19.2, z: -2.4, vx: 7, vz: 1, facing: 1.45, stamina: 0.44 },
    ]);

    placeTeam(world, 1, [
      { x: 31.4, z: -0.4, facing: -Math.PI / 2, stamina: 0.94 },
      { x: 21.8, z: -7.2, vx: -5, vz: 1, facing: -1.4, stamina: 0.68 },
      { x: 20.5, z: 6.4, vx: -6, vz: 2, facing: -1.8, stamina: 0.61 },
      { x: 9.8, z: -7.8, vx: -8, vz: 2, facing: -1.25, stamina: 0.46, isPressing: true },
      { x: 8.6, z: -1.6, vx: -8, vz: -3, facing: -2.0, stamina: 0.32, isPressing: true },
      { x: -2.2, z: -11.0, vx: -5, vz: 2, facing: -1.3, stamina: 0.74 },
      { x: -10.5, z: 4.2, vx: -4, vz: -1, facing: -1.65, stamina: 0.82 },
    ]);

    world.ball.x = 5.9;
    world.ball.y = PITCH.ballRadius;
    world.ball.z = -5.2;
    world.ball.ownerId = 4;
    world.ball.trail = [];

    world.passChain = {
      team: 0,
      count: 3,
      segments: [
        { x1: -17.5, z1: -11.4, x2: -14.2, z2: 10.8, age: 1.6 },
        { x1: -14.2, z1: 10.8, x2: -3.5, z2: 3.4, age: 0.9 },
        { x1: -3.5, z1: 3.4, x2: 4.8, z2: -5.8, age: 0.2 },
      ],
    };

    world.passLanePreview = {
      fromX: 4.8,
      fromZ: -5.8,
      toX: 16.5,
      toZ: 12.6,
      targetId: 5,
    };

    return { shotCharge: 0 };
  }

  if (shotName === 'fulltime') {
    // 4-fulltime.jpg: 42-0 Matchday Programme Chronicle (S-Grade, 3-match Cup Bracket, 0'-90' momentum SVG, 2D shot map,
    // 6-row telemetry, scorers, illustrated Match Feats) over celebratory sunlit 3D stadium!
    world.phase = 'fulltime';
    world.tournament.stageFinalVictoryShowcase();
    world.score = [3, 1];
    world.matchSeconds = 5400;
    world.stats = {
      shots: [13, 8],
      onTarget: [8, 4],
      possessionSec: [61, 39],
      bestChain: [4, 2],
      passes: [34, 21],
    };
    world.scorers = [
      { team: 0, num: 14, name: 'VAN HOUT', minute: 22, chain: 3 },
      { team: 1, num: 11, name: 'RIVA', minute: 41, chain: 1 },
      { team: 0, num: 7, name: 'REP', minute: 63, chain: 4 },
      { team: 0, num: 9, name: 'VAN DER KERK', minute: 75, chain: 2 },
    ];

    world.telemetry.reset();
    world.telemetry.pressSteals = [5, 2];
    world.telemetry.xg = [2.42, 1.08];
    world.telemetry.momentumBins = [1.2, 2.1, 1.4, 3.8, 4.2, 0.8, -1.5, -2.2, -3.6, 1.4, 2.5, 3.1, 4.5, 2.2, 4.8, 3.4, 1.8, 2.6];
    world.telemetry.shots = [
      { team: 0, x: 18, z: -5, minute: 12, onTarget: true, goal: false, chain: 2, xg: 0.24 },
      { team: 0, x: 21, z: -2, minute: 22, onTarget: true, goal: true, chain: 3, xg: 0.42, scorer: 'VAN HOUT' },
      { team: 0, x: 14, z: 8, minute: 31, onTarget: false, goal: false, chain: 1, xg: 0.14 },
      { team: 1, x: -20, z: 4, minute: 41, onTarget: true, goal: true, chain: 1, xg: 0.36, scorer: 'RIVA' },
      { team: 1, x: -16, z: -7, minute: 49, onTarget: true, goal: false, chain: 1, xg: 0.19 },
      { team: 0, x: 24, z: 6, minute: 63, onTarget: true, goal: true, chain: 4, xg: 0.51, scorer: 'REP' },
      { team: 0, x: 16, z: -9, minute: 69, onTarget: true, goal: false, chain: 2, xg: 0.21 },
      { team: 0, x: 17.5, z: 3.4, minute: 75, onTarget: true, goal: true, chain: 2, xg: 0.38, scorer: 'VAN DER KERK' },
      { team: 1, x: -18, z: 9, minute: 82, onTarget: false, goal: false, chain: 1, xg: 0.12 },
      { team: 0, x: 22, z: -4, minute: 87, onTarget: true, goal: false, chain: 3, xg: 0.31 },
    ];

    placeTeam(world, 0, [
      { x: -24, z: -2, facing: Math.PI, stamina: 0.8, celebrating: true },
      { x: -19, z: -9, facing: Math.PI, stamina: 0.72, celebrating: true },
      { x: -16, z: 6, facing: Math.PI, stamina: 0.74, celebrating: true },
      { x: -13, z: -12, facing: Math.PI, stamina: 0.66, celebrating: true },
      { x: 16, z: -9, facing: Math.PI, stamina: 0.7, celebrating: true },
      { x: 20, z: 5, facing: Math.PI, stamina: 0.68, celebrating: true },
      { x: 24, z: -4, facing: Math.PI, stamina: 0.65, celebrating: true },
    ]);

    placeTeam(world, 1, [
      { x: 28, z: 1, facing: -Math.PI / 2, stamina: 0.82, dejected: true },
      { x: 22, z: 11, facing: -0.6, stamina: 0.64, dejected: true },
      { x: 17, z: -14, facing: 0.4, stamina: 0.6, dejected: true },
      { x: 14, z: 12, facing: -0.4, stamina: 0.58, dejected: true },
      { x: -14, z: 12, facing: 0.5, stamina: 0.62, dejected: true },
      { x: -20, z: 10, facing: 0.3, stamina: 0.66, dejected: true },
      { x: -25, z: -11, facing: 0.6, stamina: 0.7, dejected: true },
    ]);

    world.ball.x = 0;
    world.ball.y = PITCH.ballRadius;
    world.ball.z = 0;
    world.ball.trail = [];
    world.passChain = { team: 0, count: 0, segments: [] };
    renderer.stadium.setDeterministicCelebration(world.timeSec, 0);

    return { shotCharge: 0 };
  }

  return { shotCharge: 0 };
}
