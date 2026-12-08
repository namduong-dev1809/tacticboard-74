// Entry point: fixed-timestep 3D match loop, HiDPI resize, deterministic shot mode, and window.__game hook.
import { StadiumAudio } from './audio.js';
import { MatchWorld } from './world.js';
import { BroadcastRenderer3D } from './renderer.js';
import { EditorialHUD } from './hud.js';
import { InputController } from './input.js';
import { stageShotScene } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed')) || 1;

const canvas = document.getElementById('game');
const audio = new StadiumAudio();
const world = new MatchWorld(seed, audio);
const renderer = new BroadcastRenderer3D(canvas, world);

const hud = new EditorialHUD(world, {
  onSelectClub: (idx) => {
    audio.unlock();
    world.selectClub(idx);
    hud.update(0);
  },
  onStartMatch: () => {
    audio.unlock();
    world.startMatch();
    hud.update(0);
  },
  onNextCupOrRestart: () => {
    audio.unlock();
    world.advanceCupRound();
    hud.update(0);
  },
  onSelectFormation: (idx) => {
    world.setFormation(idx);
    hud.update(input.shotCharge);
  },
  onCyclePress: () => {
    world.cyclePressMode();
    hud.update(input.shotCharge);
  },
  onToggleProLock: () => {
    world.toggleProLock();
    hud.update(input.shotCharge);
  },
  onCycleWeather: () => {
    world.cycleWeather();
    hud.update(input.shotCharge);
  },
});

const input = new InputController(canvas, {
  onInteract: () => audio.unlock(),
  onPassOrTackle: () => world.handleHumanPassOrTackle(input.getMoveVector()),
  onReleaseShot: (power) => world.handleHumanShot(power, input.getMoveVector()),
  onCyclePress: () => { world.cyclePressMode(); hud.update(input.shotCharge); },
  onToggleTactics: () => { world.toggleTacticsOverlay(); hud.update(input.shotCharge); },
  onToggleProLock: () => { world.toggleProLock(); hud.update(input.shotCharge); },
  onToggleProCam: () => { world.toggleProCamera(); hud.update(input.shotCharge); },
  onCycleWeather: () => { world.cycleWeather(); hud.update(input.shotCharge); },
  onSwitchPlayer: () => world.switchToNearestPlayer(),
  onRestart: () => world.startMatch(),
  onToggleMute: () => audio.toggleMute(),
  onConfirm: () => {
    if (world.phase === 'title' || world.phase === 'fulltime') world.startMatch();
  },
  onDigit: (idx) => {
    if (world.phase === 'title') world.selectClub(idx);
    else if (idx < 3) world.setFormation(idx);
  },
});

window.addEventListener('resize', () => {
  renderer.resize(window.innerWidth, window.innerHeight);
});

// Expose deterministic inspection & fast-forward handle for automated playtesting
window.__game = {
  world,
  renderer,
  get state() {
    return {
      phase: world.phase,
      score: [...world.score],
      clock: world.formatClock(),
      press: world.pressMode.label,
      weather: world.weather.label,
      chain: world.passChain.count,
      ball: { x: world.ball.x, y: world.ball.y, z: world.ball.z },
      homeClub: world.homeClub.name,
      awayClub: world.awayClub.name,
    };
  },
  step(seconds) {
    const dt = 1 / 60;
    const steps = Math.max(1, Math.round(seconds / dt));
    for (let i = 0; i < steps; i++) {
      world.step(dt, input.getMoveVector());
    }
    renderer.render(dt);
    hud.update(input.shotCharge);
  },
};

if (shotName) {
  const { shotCharge } = stageShotScene(shotName, world, renderer);
  hud.update(shotCharge);
  renderer.render(1 / 60);
  // Render a second frame so shadows & instanced matrices are fully settled
  requestAnimationFrame(() => {
    hud.update(shotCharge);
    renderer.render(1 / 60);
  });
} else {
  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_DT = 1 / 60;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += elapsed;

    input.update(elapsed);
    while (accumulator >= FIXED_DT) {
      world.step(FIXED_DT, input.getMoveVector());
      accumulator -= FIXED_DT;
    }

    renderer.render(elapsed);
    hud.update(input.shotCharge);
    requestAnimationFrame(frame);
  }

  hud.update(0);
  renderer.render(1 / 60);
  requestAnimationFrame(frame);
}
