// True 3D ball kinematics: gravity, turf bounce/friction, Magnus lateral curve spin,
// goalpost & crossbar ricochets, goal-line detection, and 3D chalk trail sampling.
import { PITCH } from './config.js';

export const GRAVITY = 22.0;

export function createBallState() {
  return {
    x: 0,
    y: PITCH.ballRadius,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinY: 0,        // lateral Magnus curl spin (rad/s)
    rotX: 0,
    rotZ: 0,
    ownerId: null,
    lastTouchTeam: 0,
    lastTouchPlayerId: null,
    isShot: false,
    trail: [],       // [{x, y, z, age}]
  };
}

export function kickBall(ball, { vx, vy = 0, vz, spinY = 0, isShot = false, player }) {
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.spinY = spinY;
  ball.isShot = isShot;
  ball.ownerId = null;
  if (player) {
    ball.lastTouchTeam = player.team;
    ball.lastTouchPlayerId = player.id;
  }
  if (isShot) {
    ball.trail = [{ x: ball.x, y: ball.y, z: ball.z, age: 0 }];
  }
}

export function stepBallPhysics(ball, dt, callbacks = {}) {
  const r = PITCH.ballRadius;

  // Age existing trail points
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].age += dt;
    if (ball.trail[i].age > 1.35) ball.trail.splice(i, 1);
  }

  if (ball.ownerId !== null) {
    return null;
  }

  // Magnus lateral curve force perpendicular to horizontal velocity
  const horizSpeed = Math.hypot(ball.vx, ball.vz);
  if (Math.abs(ball.spinY) > 0.05 && horizSpeed > 1.5) {
    const nx = -ball.vz / horizSpeed;
    const nz = ball.vx / horizSpeed;
    const magnus = ball.spinY * horizSpeed * 0.16;
    ball.vx += nx * magnus * dt;
    ball.vz += nz * magnus * dt;
    ball.spinY *= Math.max(0, 1 - dt * 0.55);
  }

  // Gravity & air drag
  ball.vy -= GRAVITY * dt;
  const airDrag = Math.max(0, 1 - dt * 0.24);
  ball.vx *= airDrag;
  ball.vz *= airDrag;

  // Integrate position
  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Visual rolling spin
  ball.rotZ -= (ball.vx * dt) / r;
  ball.rotX += (ball.vz * dt) / r;

  // Turf bounce & rolling friction
  if (ball.y <= r) {
    ball.y = r;
    if (ball.vy < -2.2) {
      ball.vy = -ball.vy * 0.56;
    } else {
      ball.vy = 0;
    }
    const turfFriction = Math.max(0, 1 - dt * 1.65);
    ball.vx *= turfFriction;
    ball.vz *= turfFriction;
    if (Math.hypot(ball.vx, ball.vz) < 0.2) {
      ball.vx = 0;
      ball.vz = 0;
      ball.isShot = false;
    }
  }

  // Record 3D chalk trajectory ribbon points for fast/airborne shots
  if (ball.isShot || ball.y > r + 0.35 || horizSpeed > 18) {
    const last = ball.trail[ball.trail.length - 1];
    if (!last || Math.hypot(ball.x - last.x, ball.y - last.y, ball.z - last.z) > 0.75) {
      ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, age: 0 });
      if (ball.trail.length > 36) ball.trail.shift();
    }
  }

  // Goalpost & crossbar ricochet checks at both ends
  const gHalfW = PITCH.goalHalfW;
  const gH = PITCH.goalHeight;
  const postRadius = 0.22;

  for (const side of [-1, 1]) {
    const goalX = side * PITCH.halfL;
    // Left & right upright posts
    for (const zSign of [-1, 1]) {
      const pz = zSign * gHalfW;
      const dx = ball.x - goalX;
      const dz = ball.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < r + postRadius && ball.y < gH + r) {
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        ball.x = goalX + nx * (r + postRadius);
        ball.z = pz + nz * (r + postRadius);
        const dot = ball.vx * nx + ball.vz * nz;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.76;
          ball.vz = (ball.vz - 2 * dot * nz) * 0.76;
          if (callbacks.onPostHit) callbacks.onPostHit();
        }
      }
    }

    // Crossbar check
    if (Math.abs(ball.z) < gHalfW + r) {
      const dx = ball.x - goalX;
      const dy = ball.y - gH;
      const dist = Math.hypot(dx, dy);
      if (dist < r + postRadius) {
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        ball.x = goalX + nx * (r + postRadius);
        ball.y = gH + ny * (r + postRadius);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.74;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.74;
          if (callbacks.onPostHit) callbacks.onPostHit();
        }
      }
    }

    // Goal-line crossing inside goal mouth
    const crossedGoal = side === 1
      ? (prevX <= goalX && ball.x > goalX) || ball.x > goalX + 0.35
      : (prevX >= goalX && ball.x < goalX) || ball.x < goalX - 0.35;

    if (crossedGoal && Math.abs(ball.z) < gHalfW - 0.15 && ball.y < gH - 0.1) {
      // Clamp ball inside back net & dampen
      const maxX = goalX + side * (PITCH.goalDepth - r * 0.7);
      if ((side === 1 && ball.x > maxX) || (side === -1 && ball.x < maxX)) {
        ball.x = maxX;
        ball.vx *= -0.18;
        ball.vz *= 0.35;
      }
      return {
        type: 'goal',
        scoringTeam: side === 1 ? 0 : 1,
        goalSide: side,
        impactY: ball.y,
        impactZ: ball.z,
      };
    }
  }

  // Out-of-bounds: touchlines (throw-in) or endlines (corner / goal kick)
  if (Math.abs(ball.z) > PITCH.halfW + r) {
    return {
      type: 'throwin',
      x: Math.max(-PITCH.halfL + 2, Math.min(PITCH.halfL - 2, ball.x)),
      z: Math.sign(ball.z) * (PITCH.halfW - 0.5),
      team: ball.lastTouchTeam === 0 ? 1 : 0,
    };
  }
  if (Math.abs(ball.x) > PITCH.halfL + r) {
    const side = Math.sign(ball.x);
    const defendingTeam = side === 1 ? 1 : 0;
    if (ball.lastTouchTeam === defendingTeam) {
      return {
        type: 'corner',
        x: side * (PITCH.halfL - 1.2),
        z: Math.sign(ball.z || 1) * (PITCH.halfW - 1.2),
        team: 1 - defendingTeam,
      };
    }
    return {
      type: 'goalkick',
      x: side * (PITCH.halfL - 4.5),
      z: 0,
      team: defendingTeam,
    };
  }

  return null;
}
