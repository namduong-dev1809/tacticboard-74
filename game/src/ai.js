// 7v7 tactical AI: dynamic formation spacing, off-ball channel runs, 3 press modes (LOW/MID/HIGH),
// stamina-aware sprinting, and diving goalkeeper anticipation.
import { PITCH, PRESS_MODES } from './config.js';
import { getFormationCoords } from './tactics.js';

export function findBestPassTarget(world, passer, aimX = 0, aimZ = 0) {
  const mates = world.players.filter((p) => p.team === passer.team && p.id !== passer.id);
  const attackDir = passer.team === 0 ? 1 : -1;
  const hasAim = Math.hypot(aimX, aimZ) > 0.15;

  let best = null;
  let bestScore = -1e9;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dz = m.z - passer.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.2 || dist > 38) continue;

    const nx = dx / dist;
    const nz = dz / dist;
    let score = 0;

    if (hasAim) {
      const dot = nx * aimX + nz * aimZ;
      score += dot * 26;
    } else {
      score += nx * attackDir * 14;
    }

    // Prefer medium-range open passes
    score -= Math.abs(dist - 14) * 0.45;
    if (m.role === 'GK') score -= 12;

    // Penalize passing lanes blocked by opponents
    for (const opp of world.players) {
      if (opp.team === passer.team) continue;
      const t = ((opp.x - passer.x) * nx + (opp.z - passer.z) * nz);
      if (t > 1 && t < dist - 1) {
        const perp = Math.abs((opp.x - passer.x) * (-nz) + (opp.z - passer.z) * nx);
        if (perp < 2.6) score -= (2.6 - perp) * 9;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function updateTeamAI(world, dt, teamIndex, isHumanTeam, pressModeIndex, controlledPlayerId) {
  const press = PRESS_MODES[pressModeIndex] || PRESS_MODES[1];
  const teamPlayers = world.players.filter((p) => p.team === teamIndex);
  const ball = world.ball;
  const attackDir = teamIndex === 0 ? 1 : -1;
  const teamHasBall = ball.ownerId !== null && world.getPlayer(ball.ownerId)?.team === teamIndex;

  // Identify closest 2 outfield defenders to press the ball when defending
  const outfield = teamPlayers.filter((p) => p.role !== 'GK');
  const sortedByBall = [...outfield].sort(
    (a, b) => Math.hypot(a.x - ball.x, a.z - ball.z) - Math.hypot(b.x - ball.x, b.z - ball.z),
  );
  const pressersCount = press.id === 'high' ? 2 : 1;
  const presserIds = new Set(sortedByBall.slice(0, pressersCount).map((p) => p.id));

  for (const p of teamPlayers) {
    p.isPressing = false;
    if (isHumanTeam && p.id === controlledPlayerId) continue;

    if (p.role === 'GK') {
      updateGoalkeeperAI(world, p, dt);
      continue;
    }

    const formation = getFormationCoords(teamIndex === 0 ? (world.formationIndex || 0) : 0);
    const base = formation[p.slotIndex];
    const baseX = base.x * attackDir;
    const baseZ = base.z * (teamIndex === 0 ? 1 : -1);

    // Ball-following dynamic shape shift
    const ballShiftX = ball.x * 0.34;
    const ballShiftZ = ball.z * 0.28;
    const pushX = (teamHasBall ? 6.5 : press.linePush) * attackDir;

    let targetX = baseX + ballShiftX + pushX;
    let targetZ = baseZ + ballShiftZ;
    let wantSprint = false;

    if (ball.ownerId === p.id) {
      // AI ball carrier: advance toward goal, pass on pressure, or shoot in range
      const goalX = attackDir * PITCH.halfL;
      const distGoal = Math.hypot(goalX - p.x, -p.z);
      targetX = goalX - attackDir * 8;
      targetZ = p.z * 0.55;
      wantSprint = p.stamina > 0.35;

      p.aiDecisionTimer -= dt;
      if (p.aiDecisionTimer <= 0) {
        p.aiDecisionTimer = 0.55 + world.rng() * 0.45;
        if (distGoal < 23 && p.x * attackDir > 8) {
          // Take a curved rising shot!
          const aimZ = (world.rng() - 0.5) * (PITCH.goalWidth - 1.4);
          world.performShot(p, 0.72 + world.rng() * 0.24, goalX, aimZ);
          continue;
        }
        // Check if pressured by opponent
        let nearestOpp = 99;
        for (const opp of world.players) {
          if (opp.team !== p.team) {
            nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - p.x, opp.z - p.z));
          }
        }
        if (nearestOpp < 6.5 || world.rng() < 0.38) {
          const mate = findBestPassTarget(world, p, attackDir, 0);
          if (mate) {
            world.performPass(p, mate);
            continue;
          }
        }
      }
    } else if (!teamHasBall) {
      const distBall = Math.hypot(ball.x - p.x, ball.z - p.z);
      if (presserIds.has(p.id) && distBall < press.pressRadius + 8) {
        // Active pressing trigger!
        targetX = ball.x + (ball.vx * 0.16);
        targetZ = ball.z + (ball.vz * 0.16);
        wantSprint = p.stamina > 0.22;
        if (distBall < press.pressRadius) {
          p.isPressing = true;
        }
      }
    } else {
      // Attacking off-ball channel runs
      if (p.role === 'CF' || p.role === 'RW' || p.role === 'AM') {
        targetX += attackDir * 4.5;
        targetZ += Math.sin(world.timeSec * 1.4 + p.num) * 2.8;
      }
    }

    // Clamp to pitch bounds
    targetX = Math.max(-PITCH.halfL + 2.5, Math.min(PITCH.halfL - 2.5, targetX));
    targetZ = Math.max(-PITCH.halfW + 2.2, Math.min(PITCH.halfW - 2.2, targetZ));

    const dx = targetX - p.x;
    const dz = targetZ - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.65) {
      const sprintFactor = wantSprint && p.stamina > 0.18 ? press.sprintBias : 0.74;
      const maxSpd = p.baseSpeed * sprintFactor * (0.72 + 0.28 * p.stamina);
      const speed = Math.min(maxSpd, dist * 3.2);
      p.vx = (dx / dist) * speed;
      p.vz = (dz / dist) * speed;
      p.facing = Math.atan2(p.vx, p.vz);
      if (wantSprint && speed > 7.5) {
        p.stamina = Math.max(0.08, p.stamina - dt * 0.095 * press.staminaDrain);
      } else {
        p.stamina = Math.min(1, p.stamina + dt * 0.075);
      }
    } else {
      p.vx *= 0.8;
      p.vz *= 0.8;
      p.facing = Math.atan2(ball.x - p.x, ball.z - p.z);
      p.stamina = Math.min(1, p.stamina + dt * 0.1);
    }
  }
}

function updateGoalkeeperAI(world, gk, dt) {
  const ball = world.ball;
  const homeGoalX = gk.team === 0 ? -PITCH.halfL + 1.8 : PITCH.halfL - 1.8;

  if (gk.diveTimer > 0) {
    gk.diveTimer = Math.max(0, gk.diveTimer - dt);
    gk.diveProgress = 1 - gk.diveTimer / 0.65;
    gk.z += gk.diveDir * 8.2 * dt;
    gk.z = Math.max(-PITCH.goalHalfW - 0.5, Math.min(PITCH.goalHalfW + 0.5, gk.z));
    gk.vx = 0;
    gk.vz = 0;
    return;
  }

  // If keeper holds ball, distribute quickly to an open teammate
  if (ball.ownerId === gk.id) {
    gk.aiDecisionTimer -= dt;
    if (gk.aiDecisionTimer <= 0) {
      const mate = findBestPassTarget(world, gk, gk.team === 0 ? 1 : -1, 0);
      if (mate) world.performPass(gk, mate);
      gk.aiDecisionTimer = 0.7;
    }
    return;
  }

  // Anticipate incoming fast shots toward this goal and dive!
  const headingTowardGoal = gk.team === 0 ? ball.vx < -9.5 : ball.vx > 9.5;
  const distToGoalX = Math.abs(ball.x - homeGoalX);
  if (headingTowardGoal && distToGoalX < 19 && ball.ownerId === null) {
    const timeToLine = distToGoalX / Math.max(1, Math.abs(ball.vx));
    const predZ = ball.z + ball.vz * timeToLine;
    if (Math.abs(predZ) < PITCH.goalHalfW + 1.5 && Math.abs(predZ - gk.z) > 1.35) {
      gk.diveTimer = 0.65;
      gk.diveProgress = 0;
      gk.diveDir = Math.sign(predZ - gk.z) || 1;
      gk.facing = gk.team === 0 ? Math.PI / 2 : -Math.PI / 2;
      return;
    }
  }

  // Track ball angle along goalmouth
  const targetZ = Math.max(-PITCH.goalHalfW + 0.7, Math.min(PITCH.goalHalfW - 0.7, ball.z * 0.42));
  const targetX = homeGoalX + (gk.team === 0 ? 1 : -1) * (distToGoalX < 14 ? 1.4 : 0.2);

  const dx = targetX - gk.x;
  const dz = targetZ - gk.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.25) {
    const spd = Math.min(8.5, dist * 4.5);
    gk.vx = (dx / dist) * spd;
    gk.vz = (dz / dist) * spd;
  } else {
    gk.vx = 0;
    gk.vz = 0;
  }
  gk.facing = Math.atan2(ball.x - gk.x, ball.z - gk.z);
  gk.stamina = Math.min(1, gk.stamina + dt * 0.12);
}
