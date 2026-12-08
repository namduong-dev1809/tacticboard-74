// FC26-style Single-Player Pro Lock mode ([L]): lock control to one footballer (#9 CF by default),
// call for passes from AI teammates, track tactical role positioning, and compute live Match Rating (6.0–9.9).

export class ProLockController {
  constructor() {
    this.enabled = false;
    this.lockedSlot = 6; // #9 VAN DER KERK (CF)
    this.proCamera = false; // Optional behind-the-player action camera ([C])
    this.rating = 7.0;
    this.callPulse = 0;
    this.contributions = { passes: 0, assists: 0, goals: 0, tackles: 0 };
  }

  reset() {
    this.rating = 7.0;
    this.callPulse = 0;
    this.contributions = { passes: 0, assists: 0, goals: 0, tackles: 0 };
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  toggleCamera() {
    this.proCamera = !this.proCamera;
    return this.proCamera;
  }

  getLockedPlayer(world) {
    return world.players.find((p) => p.team === 0 && p.slotIndex === this.lockedSlot) || null;
  }

  recordEvent(kind) {
    if (kind === 'pass') {
      this.contributions.passes += 1;
      this.rating = Math.min(9.9, Number((this.rating + 0.15).toFixed(1)));
    } else if (kind === 'assist') {
      this.contributions.assists += 1;
      this.rating = Math.min(9.9, Number((this.rating + 0.6).toFixed(1)));
    } else if (kind === 'goal') {
      this.contributions.goals += 1;
      this.rating = Math.min(9.9, Number((this.rating + 1.1).toFixed(1)));
    } else if (kind === 'tackle') {
      this.contributions.tackles += 1;
      this.rating = Math.min(9.9, Number((this.rating + 0.35).toFixed(1)));
    }
  }

  // When locked player presses Space without the ball and a teammate owns it, call for a crisp pass!
  tryCallForPass(world) {
    if (!this.enabled) return false;
    const locked = this.getLockedPlayer(world);
    if (!locked || world.ball.ownerId === null || world.ball.ownerId === locked.id) return false;
    const owner = world.getPlayer(world.ball.ownerId);
    if (!owner || owner.team !== 0) return false;

    this.callPulse = 0.85;
    world.performPass(owner, locked);
    const min = Math.min(90, Math.max(1, Math.ceil(world.matchSeconds / 60)));
    world.telemetry.setCommentary(min, `PRO CALL! #${locked.num} ${locked.name} demands the ball from #${owner.num} ${owner.name}!`);
    return true;
  }

  update(dt, world) {
    if (this.callPulse > 0) this.callPulse = Math.max(0, this.callPulse - dt);
    if (this.enabled) {
      const locked = this.getLockedPlayer(world);
      if (locked) world.controlledPlayerId = locked.id;
    }
  }
}
