// 1974 editorial floating HUD controller (compact newsprint scoreboard, chain callout, goal banner,
// club kick-off card, Matchday Programme full-time card, bottom shot-power strip, and ARIA status).
import { CLUBS } from './config.js';

export class EditorialHUD {
  constructor(world, callbacks) {
    this.world = world;
    this.callbacks = callbacks;

    this.el = {
      homeSwatch: document.getElementById('sb-home-swatch'),
      awaySwatch: document.getElementById('sb-away-swatch'),
      homeCode: document.getElementById('sb-home-code'),
      awayCode: document.getElementById('sb-away-code'),
      homeScore: document.getElementById('sb-home-score'),
      awayScore: document.getElementById('sb-away-score'),
      clock: document.getElementById('sb-clock'),
      press: document.getElementById('sb-press'),
      chainCallout: document.getElementById('chain-callout'),
      chainText: document.getElementById('chain-text'),
      shootoutPill: document.getElementById('shootout-pill'),
      goalBanner: document.getElementById('goal-banner'),
      goalKicker: document.getElementById('goal-kicker'),
      goalTitle: document.getElementById('goal-title'),
      goalSub: document.getElementById('goal-sub'),
      titleCard: document.getElementById('title-card'),
      clubGrid: document.getElementById('club-grid'),
      kickoffBtn: document.getElementById('kickoff-btn'),
      fulltimeCard: document.getElementById('fulltime-card'),
      ftKicker: document.getElementById('ft-kicker'),
      ftHomeSwatch: document.getElementById('ft-home-swatch'),
      ftAwaySwatch: document.getElementById('ft-away-swatch'),
      ftHomeName: document.getElementById('ft-home-name'),
      ftAwayName: document.getElementById('ft-away-name'),
      ftScore: document.getElementById('ft-score'),
      ftStats: document.getElementById('ft-stats'),
      ftScorers: document.getElementById('ft-scorers'),
      playAgainBtn: document.getElementById('play-again-btn'),
      powerFill: document.getElementById('power-fill'),
      bottomStrip: document.getElementById('bottom-strip'),
      status: document.getElementById('status'),
    };

    this._buildClubButtons();
    this.el.kickoffBtn.addEventListener('click', () => this.callbacks.onStartMatch?.());
    this.el.playAgainBtn.addEventListener('click', () => this.callbacks.onStartMatch?.());
    this._lastStatus = '';
  }

  _buildClubButtons() {
    this.el.clubGrid.innerHTML = '';
    this.clubBtns = CLUBS.map((club, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'club-btn';
      btn.innerHTML = `
        <div class="club-swatch-bar" style="background:${club.primary}"></div>
        <div class="club-name">${club.name}</div>
        <div class="club-tag">${club.style}</div>
      `;
      btn.addEventListener('click', () => this.callbacks.onSelectClub?.(i));
      this.el.clubGrid.appendChild(btn);
      return btn;
    });
  }

  update(shotCharge = 0) {
    const w = this.world;
    const home = w.homeClub;
    const away = w.awayClub;

    this.el.homeSwatch.style.background = home.primary;
    this.el.awaySwatch.style.background = away.primary;
    this.el.homeCode.textContent = home.code;
    this.el.awayCode.textContent = away.code;
    this.el.homeScore.textContent = String(w.score[0]);
    this.el.awayScore.textContent = String(w.score[1]);
    this.el.clock.textContent = w.formatClock();

    const press = w.pressMode;
    this.el.press.textContent = press.label;
    this.el.press.className = `sb-press ${press.cssClass}`;

    // Shot power bar
    this.el.powerFill.style.width = `${Math.round(Math.min(1, Math.max(0, shotCharge)) * 100)}%`;

    // Chain callout badge (visible during play when pass chain >= 2)
    const showChain = w.phase === 'play' && w.passChain.count >= 2;
    this.el.chainCallout.classList.toggle('visible', showChain);
    if (showChain) {
      const teamCode = w.passChain.team === 0 ? home.code : away.code;
      this.el.chainText.textContent = `${teamCode} · CHAIN ×${w.passChain.count}`;
    }

    // Shootout pill
    this.el.shootoutPill.classList.toggle('visible', w.phase === 'shootout');
    if (w.phase === 'shootout') {
      this.el.shootoutPill.textContent = w.shootout.resultText;
    }

    // Non-dimming Goal banner
    const showGoal = w.phase === 'goal' && w.lastGoal;
    this.el.goalBanner.classList.toggle('visible', Boolean(showGoal));
    if (showGoal) {
      const g = w.lastGoal;
      this.el.goalKicker.textContent = `${g.clubName} · RISING CURVED FINISH`;
      this.el.goalTitle.textContent = `GOAL! #${g.num} ${g.name} · ${g.minute}'`;
      const chainText = g.chain >= 2 ? ` · ASSISTED ON CHAIN ×${g.chain}` : '';
      this.el.goalSub.textContent = `${home.code} ${w.score[0]} - ${w.score[1]} ${away.code}${chainText}`;
    }

    // Title kick-off card
    const showTitle = w.phase === 'title';
    this.el.titleCard.classList.toggle('visible', showTitle);
    if (showTitle) {
      this.clubBtns.forEach((btn, i) => btn.classList.toggle('active', i === w.homeClubIndex));
    }

    // Matchday Programme Full-Time card
    const showFT = w.phase === 'fulltime';
    this.el.fulltimeCard.classList.toggle('visible', showFT);
    if (showFT) {
      this.el.ftHomeSwatch.style.background = home.primary;
      this.el.ftAwaySwatch.style.background = away.primary;
      this.el.ftHomeName.textContent = home.name;
      this.el.ftAwayName.textContent = away.name;
      this.el.ftScore.textContent = `${w.score[0]} - ${w.score[1]}`;

      const totPoss = Math.max(0.01, w.stats.possessionSec[0] + w.stats.possessionSec[1]);
      const pHome = Math.round((w.stats.possessionSec[0] / totPoss) * 100);
      const pAway = 100 - pHome;

      this.el.ftStats.innerHTML = `
        <div class="ft-stat-l">${w.stats.shots[0]}</div>
        <div class="ft-stat-c">SHOTS</div>
        <div class="ft-stat-r">${w.stats.shots[1]}</div>
        <div class="ft-stat-l">${w.stats.onTarget[0]}</div>
        <div class="ft-stat-c">ON TARGET</div>
        <div class="ft-stat-r">${w.stats.onTarget[1]}</div>
        <div class="ft-stat-l">${pHome}%</div>
        <div class="ft-stat-c">POSSESSION</div>
        <div class="ft-stat-r">${pAway}%</div>
        <div class="ft-stat-l">×${w.stats.bestChain[0]}</div>
        <div class="ft-stat-c">BEST PASS CHAIN</div>
        <div class="ft-stat-r">×${w.stats.bestChain[1]}</div>
      `;

      const homeScorers = w.scorers
        .filter((s) => s.team === 0)
        .map((s) => `#${s.num} ${s.name} (${s.minute}')`)
        .join(', ');
      const awayScorers = w.scorers
        .filter((s) => s.team === 1)
        .map((s) => `#${s.num} ${s.name} (${s.minute}')`)
        .join(', ');
      this.el.ftScorers.innerHTML = `
        <div><strong>${home.code}:</strong> ${homeScorers || '—'}</div>
        <div><strong>${away.code}:</strong> ${awayScorers || '—'}</div>
      `;
    }

    // Bottom strip stays clean during play/goal, hidden on title/fulltime
    this.el.bottomStrip.style.display = (showTitle || showFT) ? 'none' : 'flex';

    // Accessible status line
    const statusText = `${home.code} ${w.score[0]} - ${w.score[1]} ${away.code}, ${w.formatClock()}, ${press.label}, phase ${w.phase}`;
    if (statusText !== this._lastStatus) {
      this._lastStatus = statusText;
      this.el.status.textContent = statusText;
    }
  }
}
