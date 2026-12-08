// Match telemetry recorder: shot map, expected goals (xG), 5-minute momentum timeline,
// press recoveries, live editorial commentary lines, and Matchday Programme grade & feats.
import { PITCH } from './config.js';

export class MatchTelemetry {
  constructor() {
    this.reset();
  }

  reset() {
    this.shots = [];
    this.momentumBins = new Array(18).fill(0); // 18 x 5-min bins across 0'–90'
    this.pressSteals = [0, 0];
    this.xg = [0, 0];
    this.commentary = "KICK-OFF IN MUNICH '74 — SHAPE THE MOVE WITH CHALK PASS LANES!";
    this.commentaryMinute = 0;
  }

  estimateShotXG(team, x, z, chainCount = 0) {
    const goalX = team === 0 ? PITCH.halfL : -PITCH.halfL;
    const dist = Math.hypot(goalX - x, z);
    const anglePenalty = Math.min(0.45, Math.abs(z) / 26);
    const base = Math.max(0.04, Math.min(0.72, 0.78 - dist * 0.022 - anglePenalty));
    const chainLift = Math.min(0.18, Math.max(0, chainCount - 1) * 0.06);
    return Number(Math.min(0.88, base + chainLift).toFixed(2));
  }

  recordShot({ team, x, z, minute, onTarget = false, goal = false, chain = 0, scorer = null }) {
    const xg = this.estimateShotXG(team, x, z, chain);
    this.xg[team] = Number((this.xg[team] + xg).toFixed(2));
    this.shots.push({ team, x, z, minute, onTarget, goal, chain, xg, scorer });
    this.addMomentum(minute, team === 0 ? (goal ? 3.0 : 1.1) : (goal ? -3.0 : -1.1));
    return xg;
  }

  markLastShotGoal(team, scorerName, minute) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      if (this.shots[i].team === team) {
        this.shots[i].goal = true;
        this.shots[i].onTarget = true;
        this.shots[i].scorer = scorerName;
        this.addMomentum(minute, team === 0 ? 2.5 : -2.5);
        return;
      }
    }
  }

  recordPressSteal(team, minute, playerName) {
    this.pressSteals[team] += 1;
    this.addMomentum(minute, team === 0 ? 0.85 : -0.85);
    this.setCommentary(minute, `PRESS TRAP! ${playerName} snaps the lane and turns play!`);
  }

  addMomentum(minute, delta) {
    const idx = Math.max(0, Math.min(17, Math.floor(minute / 5)));
    this.momentumBins[idx] = Math.max(-5, Math.min(5, this.momentumBins[idx] + delta));
  }

  setCommentary(minute, text) {
    this.commentaryMinute = minute;
    this.commentary = text;
  }

  computeMatchGrade(score, stats) {
    const gd = score[0] - score[1];
    const chain = stats.bestChain[0] || 0;
    const steals = this.pressSteals[0] || 0;
    const pts = (gd >= 2 ? 3 : gd >= 1 ? 2 : gd === 0 ? 1 : 0) + (chain >= 3 ? 2 : chain >= 2 ? 1 : 0) + (steals >= 3 ? 1 : 0);
    if (pts >= 5) return { grade: 'S', verdict: 'TOTAL FOOTBALL MASTERCLASS' };
    if (pts >= 3) return { grade: 'A', verdict: 'CLINICAL CUP VICTORY' };
    if (pts >= 2) return { grade: 'B', verdict: 'HARD-FOUGHT CONTEST' };
    return { grade: 'C', verdict: 'BACK TO THE CHALKBOARD' };
  }

  computeFeats(score, stats) {
    const feats = [];
    if (score[0] > score[1]) feats.push({ icon: '★', label: 'CUP WINNERS' });
    if ((stats.bestChain[0] || 0) >= 3) feats.push({ icon: '◈', label: `×${stats.bestChain[0]} TOTAL CHAIN` });
    if (this.shots.some((s) => s.team === 0 && s.goal && s.chain >= 2)) feats.push({ icon: '◠', label: 'TOP-BIN CURLER' });
    if (this.pressSteals[0] >= 3) feats.push({ icon: '⚡', label: `${this.pressSteals[0]} PRESS STEALS` });
    if (feats.length < 4) feats.push({ icon: '⚑', label: "MUNICH '74 FINAL" });
    return feats.slice(0, 4);
  }
}
