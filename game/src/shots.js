// Deterministic 4-shot broadcast storyboard staging for ?shot=cover|goal|tactics|fulltime&seed=1.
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
  world.pressModeIndex = 2; // HIGH PRESS
  world.timeSec = 12.4;
  world.ball.ownerId = null;
  world.passLanePreview = null;

  // Closer wide broadcast camera (~8% zoom): BOTH 3D goals, benches & skyline lamp banks framed cleanly
  renderer.cameraOverride = {
    pos: new THREE.Vector3(0, 31.8, 70.5),
    target: new THREE.Vector3(0, 0.9, -5.8),
  };

  if (shotName === 'cover') {
    // 1-cover.jpg: Peak climax — Telstar ball high in mid-air on curved chalk ribbon,
    // diving keeper, CHAIN x2 assist lane, golden HIGH PRESS ring, BOTH goals visible.
    world.phase = 'play';
    world.score = [2, 1];
    world.matchSeconds = 74 * 60 + 18;
    world.controlledPlayerId = 6; // #9 VAN DER KERK

    placeTeam(world, 0, [
      { x: -31.2, z: 0.4, facing: Math.PI / 2, stamina: 0.96 },
      { x: -12.5, z: -12.0, vx: 6, vz: 1, facing: 1.4, stamina: 0.78 },
      { x: -11.0, z: 11.2, vx: 7, vz: -1, facing: 1.7, stamina: 0.82 },
      { x: -2.0, z: -4.2, vx: 8, vz: 2, facing: 1.35, stamina: 0.71 },
      { x: 6.5, z: -12.2, vx: 7, vz: 4, facing: 1.15, stamina: 0.64 },
      { x: 11.5, z: 10.6, vx: 9, vz: -3, facing: 1.85, stamina: 0.56 },
      { x: 17.8, z: 3.4, vx: 6, vz: -2, facing: 1.82, stamina: 0.68, kickTimer: 0.14 }, // #9 striking curled shot!
    ]);

    placeTeam(world, 1, [
      { x: 32.4, z: -0.9, facing: -Math.PI / 2, stamina: 0.9, diveTimer: 0.36, diveProgress: 0.46, diveDir: -1 }, // Diving horizontally toward top corner!
      { x: 24.5, z: -7.6, vx: -7, vz: 2, facing: -1.3, stamina: 0.62 },
      { x: 20.6, z: 4.8, vx: -8, vz: -1, facing: -1.6, stamina: 0.48, isPressing: true }, // Golden HIGH PRESS ring!
      { x: 11.2, z: -2.5, vx: -7, vz: 1, facing: -1.45, stamina: 0.54, isPressing: true },
      { x: 2.5, z: 7.4, vx: -5, vz: -2, facing: -1.9, stamina: 0.72 },
      { x: -4.5, z: -8.6, vx: -4, vz: 1, facing: -1.4, stamina: 0.8 },
      { x: -14.8, z: 1.6, vx: -2, vz: 0, facing: -1.5, stamina: 0.88 },
    ]);

    // CHAIN x2 chalk assist buildup leading to #9
    world.passChain = {
      team: 0,
      count: 2,
      segments: [
        { x1: -2.0, z1: -4.2, x2: 6.5, z2: -12.2, age: 0.8 },
        { x1: 6.5, z1: -12.2, x2: 17.8, z2: 3.4, age: 0.3 },
      ],
    };

    // High airborne rising curved Telstar ball clearly separated from ground shadow!
    const trail = [];
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = 18.2 + t * 9.6;
      const y = 0.72 + Math.sin(t * Math.PI * 0.68) * 3.85;
      const z = 3.2 - t * 4.4 - Math.sin(t * Math.PI) * 2.15; // sweeping Magnus curve!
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

    return { shotCharge: 0.88 };
  }

  if (shotName === 'goal') {
    // 2-goal.jpg: Ball bulging right 3D net, keeper sprawled, #9 & teammates celebrating,
    // 2,600+ fans jumping with scarves + 460 3D confetti quads bursting across stadium!
    world.phase = 'goal';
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
      { x: 4.5, z: -3.2, facing: 1.4, stamina: 0.69, celebrating: true },
      { x: 14.5, z: -8.6, facing: 1.2, stamina: 0.64, celebrating: true },
      { x: 19.5, z: 7.4, facing: 2.0, stamina: 0.58, celebrating: true },
      { x: 24.8, z: 1.2, facing: 2.55, stamina: 0.62, celebrating: true }, // #9 leaping toward crowd!
    ]);

    placeTeam(world, 1, [
      { x: 33.1, z: -1.4, facing: -Math.PI / 2, stamina: 0.85, sprawled: true }, // Keeper sprawled on turf
      { x: 27.2, z: -6.8, facing: 1.4, stamina: 0.58 },
      { x: 25.4, z: 5.2, facing: 1.6, stamina: 0.45 },
      { x: 15.2, z: -1.8, facing: 1.5, stamina: 0.54 },
      { x: 5.0, z: 6.2, facing: 1.5, stamina: 0.7 },
      { x: -2.0, z: -7.5, facing: 1.5, stamina: 0.78 },
      { x: -12.0, z: 1.2, facing: 1.5, stamina: 0.86 },
    ]);

    // Ball lodged deep inside bulging right net!
    world.ball.x = PITCH.halfL + PITCH.goalDepth - 0.55;
    world.ball.y = 1.95;
    world.ball.z = -1.65;
    world.ball.isShot = false;
    world.ball.trail = [
      { x: 25.4, y: 2.8, z: 1.2, age: 0.5 },
      { x: 29.8, y: 2.5, z: -0.4, age: 0.3 },
      { x: 33.8, y: 2.15, z: -1.35, age: 0.15 },
      { x: world.ball.x, y: world.ball.y, z: world.ball.z, age: 0.0 },
    ];
    world.passChain = { team: 0, count: 0, segments: [] };

    // Deform right net dramatically & burst crowd + 3D confetti deterministically
    renderer.stadium.triggerGoalNetBulge(1, 1.95, -1.65, 1.85);
    renderer.stadium.update(0.05, world.timeSec);
    renderer.stadium.setDeterministicCelebration(world.timeSec, 1);

    return { shotCharge: 0 };
  }

  if (shotName === 'tactics') {
    // 3-tactics.jpg: Full 3D pitch showing 3-pass CHAIN x3 chalk buildup web,
    // wide wing pass-lane arrow, 2 defenders triggering golden HIGH PRESS rings, stamina rings, both goals.
    world.phase = 'play';
    world.score = [1, 1];
    world.matchSeconds = 58 * 60 + 42;
    world.controlledPlayerId = 4; // #14 VAN HOUT on left half-space

    placeTeam(world, 0, [
      { x: -31.0, z: 0.0, facing: Math.PI / 2, stamina: 0.97 },
      { x: -17.5, z: -11.4, vx: 4, vz: -1, facing: 1.35, stamina: 0.86 },
      { x: -14.2, z: 10.8, vx: 5, vz: 0, facing: 1.55, stamina: 0.88 },
      { x: -3.5, z: 3.4, vx: 6, vz: -2, facing: 1.2, stamina: 0.72 },
      { x: 4.8, z: -5.8, vx: 5, vz: 2, facing: 1.95, stamina: 0.79 },   // Ball carrier (#14)
      { x: 16.5, z: 12.6, vx: 9, vz: -1, facing: 1.65, stamina: 0.52 }, // Wide right wing target (#7 REP)
      { x: 19.2, z: -2.4, vx: 7, vz: 1, facing: 1.45, stamina: 0.44 },  // #9 pinning center backs
    ]);

    placeTeam(world, 1, [
      { x: 31.4, z: -0.4, facing: -Math.PI / 2, stamina: 0.94 },
      { x: 21.8, z: -7.2, vx: -5, vz: 1, facing: -1.4, stamina: 0.68 },
      { x: 20.5, z: 6.4, vx: -6, vz: 2, facing: -1.8, stamina: 0.61 },
      { x: 9.8, z: -7.8, vx: -8, vz: 2, facing: -1.25, stamina: 0.46, isPressing: true },  // Pressing #1
      { x: 8.6, z: -1.6, vx: -8, vz: -3, facing: -2.0, stamina: 0.32, isPressing: true },  // Pressing #2
      { x: -2.2, z: -11.0, vx: -5, vz: 2, facing: -1.3, stamina: 0.74 },
      { x: -10.5, z: 4.2, vx: -4, vz: -1, facing: -1.65, stamina: 0.82 },
    ]);

    world.ball.x = 5.9;
    world.ball.y = PITCH.ballRadius;
    world.ball.z = -5.2;
    world.ball.ownerId = 4;
    world.ball.trail = [];

    // 3-pass CHAIN x3 chalk buildup web across the pitch
    world.passChain = {
      team: 0,
      count: 3,
      segments: [
        { x1: -17.5, z1: -11.4, x2: -14.2, z2: 10.8, age: 1.6 },
        { x1: -14.2, z1: 10.8, x2: -3.5, z2: 3.4, age: 0.9 },
        { x1: -3.5, z1: 3.4, x2: 4.8, z2: -5.8, age: 0.2 },
      ],
    };

    // Bold diagonal chalk pass-lane arrow switching play to wide right wing #7 REP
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
    // 4-fulltime.jpg: Clean floating 1974 Matchday Programme Full-Time card over sunlit stadium
    // with players applauding the crowd.
    world.phase = 'fulltime';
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
      { team: 0, num: 7, name: 'REP', minute: 63, chain: 2 },
      { team: 0, num: 9, name: 'VAN DER KERK', minute: 75, chain: 2 },
    ];

    // Winning team (ORA) celebrates with raised arms; losing team (AZU) dejected hands-on-hips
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
