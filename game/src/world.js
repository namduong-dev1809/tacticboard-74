// Complete playable 7v7 Cup match simulation: two halves (90:00 clock), pass chains, chalk buildup web,
// throw-ins/corners/goal kicks, Cup Penalty Shootout tiebreaker, stats, scorers, and live attract mode.
import { CLUBS, FORMATION_7V7, MATCH, PITCH, PRESS_MODES, createRng } from './config.js';
import { createBallState, kickBall, stepBallPhysics } from './physics.js';
import { findBestPassTarget, updateTeamAI } from './ai.js';
import { FORMATIONS, getChainBonus } from './tactics.js';
import { MatchTelemetry } from './telemetry.js';
import { CupTournament } from './tournament.js';
import { ProLockController } from './prolock.js';
import { WEATHER_PRESETS, getWeatherPreset } from './weather.js';

export class MatchWorld {
  constructor(seed = 1, audio = null) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.audio = audio;

    this.homeClubIndex = 0; // ORANJE '74
    this.tournament = new CupTournament(0);
    this.awayClubIndex = this.tournament.currentOpponentIndex;
    this.pressModeIndex = 1; // MID PRESS
    this.awayPressIndex = 1;
    this.formationIndex = 0; // 2-3-1 TOTAL PRESS
    this.weatherIndex = 0; // 0: GOLDEN SUN, 1: FLOODLIT NIGHT, 2: NIGHT RAIN
    this.showTacticsOverlay = false;
    this.telemetry = new MatchTelemetry();
    this.proLock = new ProLockController();

    this.phase = 'title'; // 'title' | 'kickoff' | 'play' | 'goal' | 'restart' | 'shootout' | 'fulltime'
    this.half = 1;
    this.matchSeconds = 0; // 0 .. 5400 (90:00)
    this.timeSec = 0;
    this.phaseTimer = 0;

    this.score = [0, 0];
    this.stats = {
      shots: [0, 0],
      onTarget: [0, 0],
      possessionSec: [0.5, 0.5],
      bestChain: [0, 0],
      passes: [0, 0],
    };
    this.scorers = []; // { team, num, name, minute, chain }
    this.lastGoal = null;

    this.passChain = { team: -1, count: 0, segments: [] }; // segments: [{x1,z1,x2,z2,age}]
    this.passLanePreview = null; // { fromX, fromZ, toX, toZ, targetId }
    this.controlledPlayerId = 6; // Home CF by default
    this.pendingRestart = null;

    this.shootout = {
      active: false,
      round: 0,
      turnTeam: 0,
      scores: [0, 0],
      kicks: [0, 0],
      waitingShot: false,
      resultText: '',
    };

    this.events = []; // consumed by renderer (e.g. goal net bulge, celebration, club change)
    this.ball = createBallState();
    this.players = [];
    this._spawnPlayers();
    this._resetPositions(0);
  }

  get homeClub() {
    return CLUBS[this.homeClubIndex];
  }

  get awayClub() {
    return CLUBS[this.awayClubIndex];
  }

  get pressMode() {
    return PRESS_MODES[this.pressModeIndex];
  }

  get formation() {
    return FORMATIONS[this.formationIndex % FORMATIONS.length];
  }

  get weather() {
    return getWeatherPreset(this.weatherIndex);
  }

  cycleWeather() {
    this.weatherIndex = (this.weatherIndex + 1) % WEATHER_PRESETS.length;
    const min = Math.min(90, Math.floor(this.matchSeconds / 60));
    this.telemetry.setCommentary(min, `WEATHER SHIFT: ${this.weather.label} (${this.weather.turfNote}).`);
    return this.weather;
  }

  setFormation(index) {
    if (index < 0 || index >= FORMATIONS.length) return;
    this.formationIndex = index;
    const min = Math.min(90, Math.floor(this.matchSeconds / 60));
    this.telemetry.setCommentary(min, `TACTICAL SWITCH: ${this.homeClub.code} shifts to ${this.formation.code} ${this.formation.name}.`);
  }

  toggleTacticsOverlay() {
    this.showTacticsOverlay = !this.showTacticsOverlay;
    return this.showTacticsOverlay;
  }

  toggleProLock() {
    const on = this.proLock.toggle();
    const locked = this.proLock.getLockedPlayer(this);
    if (on && locked) this.controlledPlayerId = locked.id;
    const min = Math.min(90, Math.floor(this.matchSeconds / 60));
    this.telemetry.setCommentary(min, on
      ? `PRO LOCK ON: Controlling #${locked?.num ?? 9} ${locked?.name ?? 'VAN DER KERK'} (Space = Call for Pass, C = Pro Cam).`
      : 'TEAM 7v7 CONTROL: Auto-switching across the full Oranje XI.');
    return on;
  }

  toggleProCamera() {
    return this.proLock.toggleCamera();
  }

  getPlayer(id) {
    return this.players.find((p) => p.id === id) || null;
  }

  selectClub(index) {
    if (index < 0 || index >= CLUBS.length) return;
    this.homeClubIndex = index;
    this.tournament.reset(index);
    this.awayClubIndex = this.tournament.currentOpponentIndex;
    this._spawnPlayers();
    this._resetPositions(0);
    this.events.push({ type: 'clubsChanged' });
  }

  advanceCupRound() {
    this.tournament.advanceOrRestart();
    this.awayClubIndex = this.tournament.currentOpponentIndex;
    this._spawnPlayers();
    this.events.push({ type: 'clubsChanged' });
    this.startMatch();
  }

  cyclePressMode() {
    this.pressModeIndex = (this.pressModeIndex + 1) % PRESS_MODES.length;
    return this.pressMode;
  }

  startMatch() {
    this.rng = createRng(this.seed);
    this.phase = 'play';
    this.half = 1;
    this.matchSeconds = 0;
    this.score = [0, 0];
    this.stats = {
      shots: [0, 0],
      onTarget: [0, 0],
      possessionSec: [0.5, 0.5],
      bestChain: [0, 0],
      passes: [0, 0],
    };
    this.scorers = [];
    this.lastGoal = null;
    this.passChain = { team: -1, count: 0, segments: [] };
    this.shootout.active = false;
    this.showTacticsOverlay = false;
    this.telemetry.reset();
    this.proLock.reset();
    this._resetPositions(0);
    this.audio?.playWhistle(false);
  }

  _spawnPlayers() {
    this.players = [];
    let id = 0;
    const clubs = [this.homeClub, this.awayClub];
    for (let team = 0; team < 2; team++) {
      const club = clubs[team];
      for (let slot = 0; slot < 7; slot++) {
        const member = club.roster[slot];
        const base = FORMATION_7V7[slot];
        const dir = team === 0 ? 1 : -1;
        this.players.push({
          id: id++,
          team,
          slotIndex: slot,
          num: member.num,
          name: member.name,
          role: member.role,
          x: base.x * dir,
          z: base.z * (team === 0 ? 1 : -1),
          vx: 0,
          vz: 0,
          facing: team === 0 ? Math.PI / 2 : -Math.PI / 2,
          stamina: 0.92,
          baseSpeed: member.role === 'GK' ? 8.6 : (member.role === 'CF' || member.role === 'RW' ? 11.4 : 10.6),
          animPhase: slot * 1.1,
          kickTimer: 0,
          tackleCooldown: 0,
          stealCooldown: 0,
          diveTimer: 0,
          diveProgress: 0,
          diveDir: 1,
          sprawled: false,
          celebrating: false,
          applauding: false,
          isPressing: false,
          aiDecisionTimer: 0.4 + slot * 0.12,
        });
      }
    }
    this.controlledPlayerId = 6;
  }

  _resetPositions(kickoffTeam = 0) {
    for (const p of this.players) {
      const base = FORMATION_7V7[p.slotIndex];
      const dir = p.team === 0 ? 1 : -1;
      p.x = base.x * dir * 0.85;
      p.z = base.z * (p.team === 0 ? 1 : -1);
      if (p.role === 'CF') {
        p.x = p.team === kickoffTeam ? -dir * 1.4 : -dir * 6.5;
        p.z = 0;
      }
      p.vx = 0;
      p.vz = 0;
      p.facing = p.team === 0 ? Math.PI / 2 : -Math.PI / 2;
      p.diveTimer = 0;
      p.sprawled = false;
      p.celebrating = false;
      p.applauding = false;
      p.isPressing = false;
      p.kickTimer = 0;
    }

    this.ball.x = 0;
    this.ball.y = PITCH.ballRadius;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.spinY = 0;
    this.ball.isShot = false;
    this.ball.trail = [];

    const kicker = this.players.find((p) => p.team === kickoffTeam && p.role === 'CF');
    this.ball.ownerId = kicker ? kicker.id : null;
    this.ball.lastTouchTeam = kickoffTeam;
    this.ball.lastTouchPlayerId = kicker ? kicker.id : null;
    this.controlledPlayerId = 6;
  }

  switchToNearestPlayer() {
    const homeOutfield = this.players.filter((p) => p.team === 0 && p.role !== 'GK');
    homeOutfield.sort(
      (a, b) => Math.hypot(a.x - this.ball.x, a.z - this.ball.z) - Math.hypot(b.x - this.ball.x, b.z - this.ball.z),
    );
    if (homeOutfield.length > 0) {
      if (homeOutfield[0].id === this.controlledPlayerId && homeOutfield.length > 1) {
        this.controlledPlayerId = homeOutfield[1].id;
      } else {
        this.controlledPlayerId = homeOutfield[0].id;
      }
    }
  }

  performPass(passer, target) {
    if (!passer || !target) return;
    const dx = target.x + target.vx * 0.28 - passer.x;
    const dz = target.z + target.vz * 0.28 - passer.z;
    const dist = Math.hypot(dx, dz) || 1;
    const wetMult = this.weather ? this.weather.wetPassSpeedMult : 1.0;
    const speed = Math.min(34, Math.max(17, dist * 1.45 + 7) * wetMult);
    const lift = dist > 18 ? 4.4 : 1.1;

    passer.facing = Math.atan2(dx, dz);
    passer.kickTimer = 0.28;
    passer.stealCooldown = 0.35;

    // Record chalk pass chain segment
    if (this.passChain.team === passer.team) {
      this.passChain.count = Math.min(9, this.passChain.count + 1);
    } else {
      this.passChain.team = passer.team;
      this.passChain.count = 1;
      this.passChain.segments = [];
    }
    this.passChain.segments.push({
      x1: passer.x,
      z1: passer.z,
      x2: target.x,
      z2: target.z,
      age: 0,
    });
    if (this.passChain.segments.length > 5) this.passChain.segments.shift();
    this.stats.passes[passer.team] += 1;
    this.stats.bestChain[passer.team] = Math.max(this.stats.bestChain[passer.team], this.passChain.count);

    kickBall(this.ball, {
      vx: (dx / dist) * speed,
      vy: lift,
      vz: (dz / dist) * speed,
      spinY: 0,
      isShot: false,
      player: passer,
    });

    if (passer.team === 0 && target.role !== 'GK' && !this.proLock.enabled) {
      this.controlledPlayerId = target.id;
    }
    if (this.proLock.enabled && passer.slotIndex === this.proLock.lockedSlot && passer.team === 0) {
      this.proLock.recordEvent('pass');
    }
    this.audio?.playKick(0.55);
  }

  performShot(shooter, power = 0.8, aimX = null, aimZ = null) {
    if (!shooter) return;
    const attackDir = shooter.team === 0 ? 1 : -1;
    const targetX = aimX !== null ? aimX : attackDir * PITCH.halfL;
    const targetZ = aimZ !== null
      ? Math.max(-PITCH.goalHalfW + 0.4, Math.min(PITCH.goalHalfW - 0.4, aimZ))
      : (shooter.z > 0 ? -PITCH.goalHalfW * 0.62 : PITCH.goalHalfW * 0.62);

    const dx = targetX - shooter.x;
    const dz = targetZ - shooter.z;
    const dist = Math.hypot(dx, dz) || 1;
    const chainCount = this.passChain.team === shooter.team ? this.passChain.count : 0;
    const bonus = getChainBonus(chainCount);
    // FC26-style Timed Finishing green sweet-spot (74%–88% power -> +18% pace & curl)
    const timedGreen = power >= 0.74 && power <= 0.88;
    const timedMult = timedGreen ? 1.18 : 1.0;
    const speed = (25 + power * 18) * bonus.paceMult * timedMult;
    const vy = (4.6 + power * 5.8) * (1 + (bonus.curveMult - 1) * 0.35) * (timedGreen ? 1.08 : 1.0);
    const spinY = (shooter.z >= 0 ? -1 : 1) * (2.6 + power * 2.4) * bonus.curveMult * timedMult * attackDir;
    const kmh = Math.round(speed * 2.55);
    const apexM = Number((0.75 + (vy * vy) / (2 * 22)).toFixed(1));

    shooter.facing = Math.atan2(dx, dz);
    shooter.kickTimer = 0.34;
    shooter.stealCooldown = 0.4;

    this.stats.shots[shooter.team] += 1;
    const onTarget = Math.abs(targetZ) < PITCH.goalHalfW;
    if (onTarget) {
      this.stats.onTarget[shooter.team] += 1;
    }
    const min = Math.min(90, Math.max(1, Math.ceil(this.matchSeconds / 60)));
    const shotXg = this.telemetry.recordShot({
      team: shooter.team,
      x: shooter.x,
      z: shooter.z,
      minute: min,
      onTarget,
      goal: false,
      chain: chainCount,
      scorer: shooter.name,
    });
    this.lastShotMetrics = { kmh, apexM, xg: shotXg, timedGreen };
    const tag = timedGreen ? 'TIMED GREEN! ' : '';
    const chainNote = chainCount >= 2 ? ` off CHAIN ×${chainCount}` : '';
    this.telemetry.setCommentary(min, `${tag}#${shooter.num} ${shooter.name} · ${kmh} KM/H curler${chainNote} (xG ${shotXg.toFixed(2)})!`);

    kickBall(this.ball, {
      vx: (dx / dist) * speed,
      vy,
      vz: (dz / dist) * speed,
      spinY,
      isShot: true,
      player: shooter,
    });
    this.audio?.playKick(0.95);
  }

  handleHumanPassOrTackle(moveVec) {
    if (this.phase === 'title') {
      this.startMatch();
      return;
    }
    if (this.phase === 'fulltime') {
      this.startMatch();
      return;
    }
    if (this.phase === 'shootout') {
      this._shootoutHumanKick(0.72, moveVec.z);
      return;
    }
    if (this.phase !== 'play') return;

    const p = this.getPlayer(this.controlledPlayerId);
    if (!p) return;

    if (this.ball.ownerId === p.id) {
      const target = findBestPassTarget(this, p, moveVec.x, moveVec.z);
      if (target) this.performPass(p, target);
    } else if (this.proLock.tryCallForPass(this)) {
      return;
    } else {
      // Tactical standing tackle lunge toward ball
      if (p.tackleCooldown <= 0) {
        p.tackleCooldown = 0.55;
        p.kickTimer = 0.24;
        const dx = this.ball.x - p.x;
        const dz = this.ball.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.1 && this.ball.y < 1.8) {
          this.ball.ownerId = p.id;
          this.ball.lastTouchTeam = p.team;
          this.ball.lastTouchPlayerId = p.id;
          this.ball.isShot = false;
          this.passChain = { team: p.team, count: 0, segments: [] };
          const min = Math.min(90, Math.max(1, Math.ceil(this.matchSeconds / 60)));
          this.telemetry.recordPressSteal(p.team, min, `#${p.num} ${p.name}`);
          this.audio?.playKick(0.45);
        }
      }
    }
  }

  handleHumanShot(power, moveVec) {
    if (this.phase === 'shootout') {
      this._shootoutHumanKick(power, moveVec.z);
      return;
    }
    if (this.phase !== 'play') return;
    const p = this.getPlayer(this.controlledPlayerId);
    if (!p || this.ball.ownerId !== p.id) return;

    const aimZ = Math.abs(moveVec.z) > 0.1
      ? moveVec.z * (PITCH.goalHalfW - 0.55)
      : (p.z > 0 ? -PITCH.goalHalfW * 0.68 : PITCH.goalHalfW * 0.68);
    this.performShot(p, power, PITCH.halfL, aimZ);
  }

  _startShootout() {
    this.phase = 'shootout';
    this.shootout = {
      active: true,
      round: 1,
      turnTeam: 0,
      scores: [0, 0],
      kicks: [0, 0],
      waitingShot: true,
      resultText: 'CUP PENALTY SHOOTOUT · ROUND 1 — HOLD SHIFT/RMB TO SHOOT',
    };
    this._stagePenaltyKick(0);
    this.audio?.playWhistle(true);
  }

  _stagePenaltyKick(team) {
    this.ball.x = PITCH.halfL - PITCH.penaltySpotDist;
    this.ball.y = PITCH.ballRadius;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.trail = [];

    for (const p of this.players) {
      p.vx = 0;
      p.vz = 0;
      p.diveTimer = 0;
      p.sprawled = false;
      p.celebrating = false;
      p.x = -4 + (p.slotIndex - 3) * 1.8;
      p.z = p.team === 0 ? -7 : 7;
    }
    const shooter = this.players.find((p) => p.team === team && p.role === 'CF');
    const keeper = this.players.find((p) => p.team === 1 - team && p.role === 'GK');
    if (shooter) {
      shooter.x = PITCH.halfL - PITCH.penaltySpotDist - 2.2;
      shooter.z = 0;
      shooter.facing = Math.PI / 2;
      this.ball.ownerId = shooter.id;
      if (team === 0) this.controlledPlayerId = shooter.id;
    }
    if (keeper) {
      keeper.x = PITCH.halfL - 0.7;
      keeper.z = 0;
      keeper.facing = -Math.PI / 2;
    }
    this.shootout.waitingShot = true;
    this.phaseTimer = team === 1 ? 1.0 : 0;
  }

  _shootoutHumanKick(power, aimZNorm) {
    if (!this.shootout.waitingShot || this.shootout.turnTeam !== 0) return;
    const shooter = this.players.find((p) => p.team === 0 && p.role === 'CF');
    const aimZ = Math.abs(aimZNorm) > 0.1
      ? aimZNorm * (PITCH.goalHalfW - 0.6)
      : (this.rng() > 0.5 ? 1 : -1) * (PITCH.goalHalfW - 0.9);
    this.shootout.waitingShot = false;
    this.performShot(shooter, power, PITCH.halfL, aimZ);
    this.phaseTimer = 1.65;
  }

  _finishShootoutKick(scored) {
    const t = this.shootout.turnTeam;
    this.shootout.kicks[t] += 1;
    if (scored) {
      this.shootout.scores[t] += 1;
      this.score[t] += 1;
    }
    const doneEqual = this.shootout.kicks[0] === this.shootout.kicks[1];
    if (doneEqual && this.shootout.kicks[0] >= 3 && this.shootout.scores[0] !== this.shootout.scores[1]) {
      this._enterFullTime();
      return;
    }
    this.shootout.turnTeam = 1 - t;
    if (this.shootout.turnTeam === 0) this.shootout.round += 1;
    this.shootout.resultText = `PENALTIES ${this.homeClub.code} ${this.shootout.scores[0]} - ${this.shootout.scores[1]} ${this.awayClub.code} · ROUND ${this.shootout.round}`;
    this._stagePenaltyKick(this.shootout.turnTeam);
  }

  _enterFullTime() {
    this.phase = 'fulltime';
    this.matchSeconds = 5400;
    this.ball.ownerId = null;
    this.tournament.recordMatchResult(this.score);
    const winner = this.score[0] > this.score[1] ? 0 : (this.score[1] > this.score[0] ? 1 : -1);
    for (const p of this.players) {
      p.vx = 0;
      p.vz = 0;
      p.isPressing = false;
      p.sprawled = false;
      p.celebrating = p.team === winner;
      p.applauding = winner === -1;
      p.dejected = winner !== -1 && p.team !== winner;
      p.facing = Math.PI;
    }
    this.audio?.playWhistle(true);
  }

  step(dt, inputMove = { x: 0, z: 0 }) {
    this.timeSec += dt;
    this.proLock.update(dt, this);

    // Age chalk buildup segments
    for (let i = this.passChain.segments.length - 1; i >= 0; i--) {
      this.passChain.segments[i].age += dt;
      if (this.passChain.segments[i].age > 4.5) this.passChain.segments.splice(i, 1);
    }

    if (this.phase === 'fulltime') {
      return;
    }

    if (this.phase === 'goal') {
      this.phaseTimer -= dt;
      stepBallPhysics(this.ball, dt);
      for (const p of this.players) {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.vx *= 0.94;
        p.vz *= 0.94;
      }
      if (this.phaseTimer <= 0) {
        const concedingTeam = this.lastGoal ? 1 - this.lastGoal.team : 1;
        this._resetPositions(concedingTeam);
        this.phase = 'play';
        this.audio?.playWhistle(false);
      }
      return;
    }

    if (this.phase === 'restart') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0 && this.pendingRestart) {
        const r = this.pendingRestart;
        this.pendingRestart = null;
        this.ball.x = r.x;
        this.ball.y = PITCH.ballRadius;
        this.ball.z = r.z;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.ball.vz = 0;
        this.ball.trail = [];
        // Give ball to nearest player on restarting team
        const taker = this.players
          .filter((p) => p.team === r.team && (r.type === 'goalkick' ? p.role === 'GK' : p.role !== 'GK'))
          .sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z))[0];
        if (taker) {
          taker.x = r.x;
          taker.z = r.z;
          this.ball.ownerId = taker.id;
          if (r.team === 0 && taker.role !== 'GK') this.controlledPlayerId = taker.id;
        }
        this.phase = 'play';
      }
      return;
    }

    if (this.phase === 'shootout') {
      if (this.shootout.waitingShot && this.shootout.turnTeam === 1) {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          const shooter = this.players.find((p) => p.team === 1 && p.role === 'CF');
          const aimZ = (this.rng() - 0.5) * (PITCH.goalWidth - 1.2);
          this.shootout.waitingShot = false;
          this.performShot(shooter, 0.78, PITCH.halfL, aimZ);
          this.phaseTimer = 1.65;
        }
      } else if (!this.shootout.waitingShot) {
        const keeper = this.players.find((p) => p.team === 1 - this.shootout.turnTeam && p.role === 'GK');
        if (keeper) updateTeamAI(this, dt, keeper.team, false, 1, -1);
        const evt = stepBallPhysics(this.ball, dt, { onPostHit: () => this.audio?.playPostClang() });
        if (evt && evt.type === 'goal') {
          this.events.push({ type: 'goalNetBulge', side: evt.goalSide, impactY: evt.impactY, impactZ: evt.impactZ });
          this.events.push({ type: 'celebration', side: evt.goalSide });
          this.audio?.playGoalRoar();
          this._finishShootoutKick(true);
          return;
        }
        // Keeper save check in shootout
        if (keeper && Math.hypot(keeper.x - this.ball.x, keeper.z - this.ball.z) < 2.2 && this.ball.y < 2.6) {
          this.ball.vx = -Math.abs(this.ball.vx) * 0.45;
          this.ball.vz += (this.rng() - 0.5) * 6;
          this.audio?.playKick(0.6);
        }
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this._finishShootoutKick(false);
        }
      }
      return;
    }

    // Active play or live Title attract mode
    const isAttract = this.phase === 'title';

    if (!isAttract) {
      const clockScale = (MATCH.halfMinutes * 60) / MATCH.realSecondsPerHalf;
      this.matchSeconds += dt * clockScale;
      if (this.half === 1 && this.matchSeconds >= 2700) {
        this.half = 2;
        this.audio?.playWhistle(false);
      } else if (this.matchSeconds >= 5400) {
        if (this.score[0] === this.score[1]) {
          this._startShootout();
        } else {
          this._enterFullTime();
        }
        return;
      }
    }

    // Human controlled player movement
    if (!isAttract) {
      const ctrl = this.getPlayer(this.controlledPlayerId);
      if (ctrl) {
        const len = Math.hypot(inputMove.x, inputMove.z);
        if (len > 0.05) {
          const speed = ctrl.baseSpeed * (0.76 + 0.24 * ctrl.stamina) * (this.ball.ownerId === ctrl.id ? 0.94 : 1.04);
          ctrl.vx = (inputMove.x / len) * speed;
          ctrl.vz = (inputMove.z / len) * speed;
          ctrl.facing = Math.atan2(ctrl.vx, ctrl.vz);
          ctrl.stamina = Math.max(0.1, ctrl.stamina - dt * 0.07);
        } else {
          ctrl.vx *= 0.82;
          ctrl.vz *= 0.82;
          ctrl.stamina = Math.min(1, ctrl.stamina + dt * 0.11);
        }
      }
    }

    // AI for both teams (or non-controlled teammates)
    updateTeamAI(this, dt, 0, !isAttract, this.pressModeIndex, this.controlledPlayerId);
    updateTeamAI(this, dt, 1, false, this.awayPressIndex, -1);

    // Integrate players & check ball pickups/interceptions
    for (const p of this.players) {
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.x = Math.max(-PITCH.halfL - 0.5, Math.min(PITCH.halfL + 0.5, p.x));
      p.z = Math.max(-PITCH.halfW - 0.5, Math.min(PITCH.halfW + 0.5, p.z));

      const spd = Math.hypot(p.vx, p.vz);
      if (spd > 0.5) p.animPhase += dt * (4.5 + spd * 0.82);
      if (p.kickTimer > 0) p.kickTimer = Math.max(0, p.kickTimer - dt);
      if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      if (p.stealCooldown > 0) p.stealCooldown = Math.max(0, p.stealCooldown - dt);
    }

    // Ball carrying vs free-flight physics
    const owner = this.ball.ownerId !== null ? this.getPlayer(this.ball.ownerId) : null;
    if (owner) {
      const carryDist = 1.15;
      this.ball.x = owner.x + Math.sin(owner.facing) * carryDist;
      this.ball.z = owner.z + Math.cos(owner.facing) * carryDist;
      this.ball.y = PITCH.ballRadius;
      this.ball.vx = owner.vx;
      this.ball.vz = owner.vz;
      this.ball.vy = 0;
      this.ball.rotZ -= (owner.vx * dt) / PITCH.ballRadius;
      this.ball.rotX += (owner.vz * dt) / PITCH.ballRadius;
      this.stats.possessionSec[owner.team] += dt;

      // Opponent pressing dispossession check
      for (const opp of this.players) {
        if (opp.team === owner.team || opp.stealCooldown > 0) continue;
        const d = Math.hypot(opp.x - this.ball.x, opp.z - this.ball.z);
        if (d < 1.55) {
          this.ball.ownerId = opp.id;
          this.ball.lastTouchTeam = opp.team;
          this.ball.lastTouchPlayerId = opp.id;
          owner.stealCooldown = 0.65;
          opp.stealCooldown = 0.35;
          this.passChain = { team: opp.team, count: 0, segments: [] };
          if (opp.team === 0 && !isAttract && opp.role !== 'GK') {
            this.controlledPlayerId = opp.id;
          }
          break;
        }
      }
    } else {
      const evt = stepBallPhysics(this.ball, dt, {
        onPostHit: () => this.audio?.playPostClang(),
      });

      if (evt) {
        if (evt.type === 'goal') {
          if (isAttract) {
            this._resetPositions(1 - evt.scoringTeam);
          } else {
            this._handleGoal(evt);
          }
          return;
        } else {
          if (isAttract) {
            this._resetPositions(evt.team);
          } else {
            this.pendingRestart = evt;
            this.phase = 'restart';
            this.phaseTimer = MATCH.restartDelay;
            this.audio?.playWhistle(false);
          }
          return;
        }
      }

      // Free-ball pickup or goalkeeper parry
      for (const p of this.players) {
        if (p.stealCooldown > 0) continue;
        const reach = p.role === 'GK' ? (p.diveTimer > 0 ? 2.55 : 1.95) : 1.48;
        const maxH = p.role === 'GK' ? 2.85 : 1.65;
        const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
        if (d < reach && this.ball.y <= maxH) {
          if (p.role === 'GK' && this.ball.isShot && Math.hypot(this.ball.vx, this.ball.vz) > 22) {
            // Diving parry deflection!
            this.ball.vx = -this.ball.vx * 0.42;
            this.ball.vz += (this.rng() - 0.5) * 9;
            this.ball.vy = 4.2;
            this.ball.isShot = false;
            p.stealCooldown = 0.45;
            this.audio?.playKick(0.65);
          } else {
            this.ball.ownerId = p.id;
            this.ball.lastTouchTeam = p.team;
            this.ball.lastTouchPlayerId = p.id;
            this.ball.isShot = false;
            if (this.passChain.team !== p.team) {
              this.passChain = { team: p.team, count: 0, segments: [] };
            }
            if (p.team === 0 && !isAttract && p.role !== 'GK') {
              this.controlledPlayerId = p.id;
            }
          }
          break;
        }
      }
    }

    // Update live chalk pass-lane preview for human carrier
    const currentOwner = this.ball.ownerId !== null ? this.getPlayer(this.ball.ownerId) : null;
    if (currentOwner && currentOwner.team === 0 && !isAttract) {
      const target = findBestPassTarget(this, currentOwner, inputMove.x, inputMove.z);
      if (target) {
        this.passLanePreview = {
          fromX: currentOwner.x,
          fromZ: currentOwner.z,
          toX: target.x,
          toZ: target.z,
          targetId: target.id,
        };
      } else {
        this.passLanePreview = null;
      }
    } else {
      this.passLanePreview = null;
    }
  }

  _handleGoal(evt) {
    const team = evt.scoringTeam;
    this.score[team] += 1;
    const scorer = this.getPlayer(this.ball.lastTouchPlayerId) ||
      this.players.find((p) => p.team === team && p.role === 'CF');
    const minute = Math.min(90, Math.max(1, Math.ceil(this.matchSeconds / 60)));
    const chain = this.passChain.team === team ? this.passChain.count : 0;

    const record = {
      team,
      clubName: team === 0 ? this.homeClub.name : this.awayClub.name,
      num: scorer ? scorer.num : 9,
      name: scorer ? scorer.name : 'VAN DER KERK',
      minute,
      chain,
      kmh: this.lastShotMetrics?.kmh ?? 108,
      apexM: this.lastShotMetrics?.apexM ?? 3.9,
      xg: this.lastShotMetrics?.xg ?? 0.38,
    };
    this.scorers.push(record);
    this.lastGoal = record;
    this.telemetry.markLastShotGoal(team, record.name, minute);
    if (team === 0 && scorer && scorer.slotIndex === this.proLock.lockedSlot) {
      this.proLock.recordEvent('goal');
    }
    this.telemetry.setCommentary(minute, `GOAL! #${record.num} ${record.name} rifles it into the top corner!`);
    this.phase = 'goal';
    this.phaseTimer = MATCH.goalCelebrationSec;

    // Poses: scoring team celebrates, conceding keeper sprawls
    for (const p of this.players) {
      p.isPressing = false;
      if (p.team === team) {
        p.celebrating = true;
      } else if (p.role === 'GK') {
        p.sprawled = true;
      }
    }

    this.events.push({
      type: 'goalNetBulge',
      side: evt.goalSide,
      impactY: evt.impactY,
      impactZ: evt.impactZ,
    });
    this.events.push({ type: 'celebration', side: evt.goalSide });
    this.audio?.playGoalRoar();
  }

  formatClock() {
    const totalSec = Math.min(5400, Math.floor(this.matchSeconds));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}
