// 1974 editorial floating HUD controller: compact newsprint scoreboard, chain callout, lower-third goal banner,
// live commentary ticker, floating Tactical Slate, Matchday Programme 2-column chronicle (momentum + shot map + grade + feats).
import { CLUBS, PITCH } from './config.js';
import { FORMATIONS, computeTeamStamina, getChainBonus } from './tactics.js';

function buildMomentumSVG(bins, scorers, homeColor, awayColor) {
  const w = 320;
  const h = 84;
  const midY = 42;
  const barW = 14;
  const gap = 3;
  const startX = 8;

  let bars = '';
  for (let i = 0; i < 18; i++) {
    const val = bins[i] || 0;
    const x = startX + i * (barW + gap);
    const mag = Math.min(24, Math.abs(val) * 5.2);
    if (val >= 0) {
      bars += `<rect x="${x}" y="${midY - mag}" width="${barW}" height="${Math.max(2, mag)}" fill="${homeColor}" stroke="#18221B" stroke-width="0.9"/>`;
    } else {
      bars += `<rect x="${x}" y="${midY}" width="${barW}" height="${Math.max(2, mag)}" fill="${awayColor}" stroke="#18221B" stroke-width="0.9"/>`;
    }
  }

  let goalPins = '';
  for (const s of scorers) {
    const gx = startX + (Math.min(90, s.minute) / 90) * (18 * (barW + gap) - gap);
    const gy = s.team === 0 ? 10 : h - 14;
    const fill = s.team === 0 ? '#F0B429' : '#FCFBF5';
    goalPins += `<circle cx="${gx.toFixed(1)}" cy="${gy}" r="6.2" fill="${fill}" stroke="#18221B" stroke-width="1.3"/>`;
    goalPins += `<text x="${gx.toFixed(1)}" y="${gy + 2.6}" text-anchor="middle" font-size="7" font-weight="900" fill="#18221B">${s.minute}'</text>`;
  }

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="78" xmlns="http://www.w3.org/2000/svg">
    <rect width="${w}" height="${h}" fill="#FFFDF8"/>
    <line x1="6" y1="${midY}" x2="${w - 6}" y2="${midY}" stroke="#18221B" stroke-width="1.2" stroke-dasharray="3,2"/>
    <line x1="${w / 2}" y1="4" x2="${w / 2}" y2="${h - 4}" stroke="#B8B09E" stroke-width="1"/>
    ${bars}
    ${goalPins}
    <text x="8" y="${h - 3}" font-size="7.5" font-weight="800" fill="#46544A">0'</text>
    <text x="${w / 2}" y="${h - 3}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#46544A">45'</text>
    <text x="${w - 8}" y="${h - 3}" text-anchor="end" font-size="7.5" font-weight="800" fill="#46544A">90'</text>
  </svg>`;
}

function buildShotMapSVG(shots, homeColor, awayColor) {
  const w = 320;
  const h = 112;
  const pad = 8;
  const pw = w - pad * 2;
  const ph = h - pad * 2;

  const mapX = (x) => pad + ((x + PITCH.halfL) / PITCH.length) * pw;
  const mapY = (z) => pad + ((z + PITCH.halfW) / PITCH.width) * ph;

  let marks = '';
  for (const s of shots) {
    const cx = mapX(s.x);
    const cy = mapY(s.z);
    const color = s.team === 0 ? homeColor : awayColor;
    if (s.goal) {
      const gx = s.team === 0 ? w - pad : pad;
      const gy = h / 2 + (s.z * 0.25);
      marks += `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${gx.toFixed(1)}" y2="${gy.toFixed(1)}" stroke="#F0B429" stroke-width="1.6" stroke-dasharray="3,2"/>`;
      marks += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6.5" fill="${color}" stroke="#18221B" stroke-width="1.5"/>`;
      marks += `<text x="${cx.toFixed(1)}" y="${(cy + 3.2).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="900" fill="#FFFDF8">★</text>`;
    } else {
      const r = s.onTarget ? 4.2 : 3.2;
      marks += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${s.onTarget ? color : '#FCFBF5'}" stroke="#18221B" stroke-width="1.2" opacity="0.92"/>`;
    }
  }

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="106" xmlns="http://www.w3.org/2000/svg">
    <rect x="${pad}" y="${pad}" width="${pw}" height="${ph}" fill="#2E7D47" stroke="#FCFBF5" stroke-width="1.5"/>
    <rect x="${pad + pw * 0.125}" y="${pad}" width="${pw * 0.125}" height="${ph}" fill="#358C51" opacity="0.7"/>
    <rect x="${pad + pw * 0.375}" y="${pad}" width="${pw * 0.125}" height="${ph}" fill="#358C51" opacity="0.7"/>
    <rect x="${pad + pw * 0.625}" y="${pad}" width="${pw * 0.125}" height="${ph}" fill="#358C51" opacity="0.7"/>
    <rect x="${pad + pw * 0.875}" y="${pad}" width="${pw * 0.125}" height="${ph}" fill="#358C51" opacity="0.7"/>
    <line x1="${w / 2}" y1="${pad}" x2="${w / 2}" y2="${h - pad}" stroke="#FCFBF5" stroke-width="1.2"/>
    <circle cx="${w / 2}" cy="${h / 2}" r="14" fill="none" stroke="#FCFBF5" stroke-width="1.2"/>
    <rect x="${pad}" y="${h / 2 - 24}" width="38" height="48" fill="none" stroke="#FCFBF5" stroke-width="1.2"/>
    <rect x="${w - pad - 38}" y="${h / 2 - 24}" width="38" height="48" fill="none" stroke="#FCFBF5" stroke-width="1.2"/>
    ${marks}
  </svg>`;
}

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
      stage: document.getElementById('sb-stage'),
      clock: document.getElementById('sb-clock'),
      press: document.getElementById('sb-press'),
      chainCallout: document.getElementById('chain-callout'),
      chainText: document.getElementById('chain-text'),
      shootoutPill: document.getElementById('shootout-pill'),
      procamPill: document.getElementById('procam-pill'),
      procamText: document.getElementById('procam-text'),
      goalBanner: document.getElementById('goal-banner'),
      goalKicker: document.getElementById('goal-kicker'),
      goalTitle: document.getElementById('goal-title'),
      goalSub: document.getElementById('goal-sub'),
      commentaryPill: document.getElementById('commentary-pill'),
      commMin: document.getElementById('comm-min'),
      commText: document.getElementById('comm-text'),
      tacticsSlate: document.getElementById('tactics-slate'),
      tsFormList: document.getElementById('ts-form-list'),
      tsBonusBox: document.getElementById('ts-bonus-box'),
      tsHomeCode: document.getElementById('ts-home-code'),
      tsAwayCode: document.getElementById('ts-away-code'),
      tsHomeStam: document.getElementById('ts-home-stam'),
      tsAwayStam: document.getElementById('ts-away-stam'),
      tsHomePct: document.getElementById('ts-home-pct'),
      tsAwayPct: document.getElementById('ts-away-pct'),
      tsProLockBtn: document.getElementById('ts-prolock-btn'),
      tsProLockLabel: document.getElementById('ts-prolock-label'),
      tsProLockBadge: document.getElementById('ts-prolock-badge'),
      tsWeatherBtn: document.getElementById('ts-weather-btn'),
      tsWeatherLabel: document.getElementById('ts-weather-label'),
      tsWeatherBadge: document.getElementById('ts-weather-badge'),
      titleCard: document.getElementById('title-card'),
      clubGrid: document.getElementById('club-grid'),
      kickoffBtn: document.getElementById('kickoff-btn'),
      fulltimeCard: document.getElementById('fulltime-card'),
      ftKicker: document.getElementById('ft-kicker'),
      ftGrade: document.getElementById('ft-grade'),
      ftVerdict: document.getElementById('ft-verdict'),
      ftHomeSwatch: document.getElementById('ft-home-swatch'),
      ftAwaySwatch: document.getElementById('ft-away-swatch'),
      ftHomeName: document.getElementById('ft-home-name'),
      ftAwayName: document.getElementById('ft-away-name'),
      ftScore: document.getElementById('ft-score'),
      ftBracket: document.getElementById('ft-bracket'),
      ftMomentumSvg: document.getElementById('ft-momentum-svg'),
      ftShotmapSvg: document.getElementById('ft-shotmap-svg'),
      ftStats: document.getElementById('ft-stats'),
      ftScorers: document.getElementById('ft-scorers'),
      ftFeats: document.getElementById('ft-feats'),
      playAgainBtn: document.getElementById('play-again-btn'),
      powerFill: document.getElementById('power-fill'),
      bottomStrip: document.getElementById('bottom-strip'),
      status: document.getElementById('status'),
    };

    this._buildClubButtons();
    this._buildFormationButtons();
    this.el.kickoffBtn.addEventListener('click', () => this.callbacks.onStartMatch?.());
    this.el.playAgainBtn.addEventListener('click', () => this.callbacks.onNextCupOrRestart?.());
    this.el.press.addEventListener('click', () => this.callbacks.onCyclePress?.());
    this.el.tsProLockBtn?.addEventListener('click', () => this.callbacks.onToggleProLock?.());
    this.el.tsWeatherBtn?.addEventListener('click', () => this.callbacks.onCycleWeather?.());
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

  _buildFormationButtons() {
    this.el.tsFormList.innerHTML = '';
    this.formBtns = FORMATIONS.map((f, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ts-form-btn';
      btn.innerHTML = `<span>[${i + 1}] ${f.code} ${f.name}</span><span style="opacity:0.75;font-size:9.5px">${f.id === 'total-press' ? 'PRESS' : f.id === 'counter' ? 'BREAK' : 'WIDE'}</span>`;
      btn.addEventListener('click', () => this.callbacks.onSelectFormation?.(i));
      this.el.tsFormList.appendChild(btn);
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
    if (this.el.stage) this.el.stage.textContent = w.tournament.currentRound.short;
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
      const bonus = getChainBonus(w.passChain.count);
      this.el.chainText.textContent = `${teamCode} · ${bonus.label}`;
    }

    // Live commentary ticker (visible during play when not blocked by goal/title/fulltime)
    const showComm = w.phase === 'play' && Boolean(w.telemetry.commentary);
    this.el.commentaryPill.classList.toggle('visible', showComm);
    if (showComm) {
      this.el.commMin.textContent = `${w.telemetry.commentaryMinute}'`;
      this.el.commText.textContent = w.telemetry.commentary;
    }

    // Floating Tactical Slate (toggled via T or staged in Shot 3)
    const showTactics = w.phase === 'play' && Boolean(w.showTacticsOverlay);
    this.el.tacticsSlate.classList.toggle('visible', showTactics);
    if (showTactics) {
      this.formBtns.forEach((btn, i) => btn.classList.toggle('active', i === w.formationIndex));
      const bonus = getChainBonus(w.passChain.team === 0 ? w.passChain.count : 0);
      this.el.tsBonusBox.textContent = bonus.label;
      const hStam = Math.round(computeTeamStamina(w.players, 0) * 100);
      const aStam = Math.round(computeTeamStamina(w.players, 1) * 100);
      this.el.tsHomeCode.textContent = home.code;
      this.el.tsAwayCode.textContent = away.code;
      this.el.tsHomeStam.style.width = `${hStam}%`;
      this.el.tsHomeStam.style.background = home.primary;
      this.el.tsAwayStam.style.width = `${aStam}%`;
      this.el.tsAwayStam.style.background = away.primary;
      this.el.tsHomePct.textContent = `${hStam}%`;
      this.el.tsAwayPct.textContent = `${aStam}%`;
      if (this.el.tsProLockBtn) {
        const on = Boolean(w.proLock?.enabled);
        this.el.tsProLockBtn.classList.toggle('active', on);
        this.el.tsProLockLabel.textContent = on
          ? `PRO LOCK #9 · RATING ${w.proLock.rating.toFixed(1)}`
          : 'TEAM 7v7 · SWITCH [Q]';
        this.el.tsProLockBadge.textContent = on ? 'ACTIVE' : 'PRO [L]';
      }
      if (this.el.tsWeatherBtn && w.weather) {
        this.el.tsWeatherBtn.classList.toggle('active', w.weather.id !== 'golden');
        this.el.tsWeatherLabel.textContent = `${w.weather.label} · ${w.weather.id === 'rain' ? '+12% SKIM' : w.weather.id === 'night' ? '+6% PACE' : 'DRY TURF'}`;
        this.el.tsWeatherBadge.textContent = `${w.weather.short} [V]`;
      }
    }

    // Shootout pill
    this.el.shootoutPill.classList.toggle('visible', w.phase === 'shootout');
    if (w.phase === 'shootout') {
      this.el.shootoutPill.textContent = w.shootout.resultText;
    }

    // Goal Pro-Cam / Player-Cam indicator pill (appears on goal or when Pro-Cam is toggled)
    const showProCam = (w.phase === 'goal' && Boolean(w.lastGoal)) || (w.phase === 'play' && w.proLock?.enabled && w.proLock?.proCamera);
    if (this.el.procamPill) {
      this.el.procamPill.classList.toggle('visible', showProCam);
      if (showProCam) {
        if (w.phase === 'goal' && w.lastGoal) {
          this.el.procamText.textContent = `GOAL PRO-CAM · #${w.lastGoal.num} ${w.lastGoal.name} · ${w.proLock.rating.toFixed(1)}`;
        } else {
          const lp = w.proLock.getLockedPlayer(w);
          this.el.procamText.textContent = `PRO-CAM · #${lp?.num ?? 9} ${lp?.name ?? 'VAN DER KERK'} · ${w.proLock.rating.toFixed(1)}`;
        }
      }
    }

    // Non-dimming lower-third Goal banner
    const showGoal = w.phase === 'goal' && w.lastGoal;
    this.el.goalBanner.classList.toggle('visible', Boolean(showGoal));
    if (showGoal) {
      const g = w.lastGoal;
      const kmh = g.kmh ?? 108;
      const apex = g.apexM ?? 3.9;
      const xg = (g.xg ?? 0.38).toFixed(2);
      this.el.goalKicker.textContent = `${g.clubName} · TIMED GREEN CURVED FINISH · ${kmh} KM/H · ${apex}M APEX · xG ${xg}`;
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

    // 42-0 Matchday Programme Full-Time Chronicle Card
    const showFT = w.phase === 'fulltime';
    this.el.fulltimeCard.classList.toggle('visible', showFT);
    if (showFT) {
      this.el.ftHomeSwatch.style.background = home.primary;
      this.el.ftAwaySwatch.style.background = away.primary;
      this.el.ftHomeName.textContent = home.name;
      this.el.ftAwayName.textContent = away.name;
      this.el.ftScore.textContent = `${w.score[0]} - ${w.score[1]}`;
      if (this.el.ftBracket) {
        const res = w.tournament.results;
        const labels = ['QF', 'SF', 'FINAL'];
        this.el.ftBracket.innerHTML = labels.map((lbl, idx) => {
          const r = res[idx];
          const arrow = idx > 0 ? '<span class="ft-round-arrow">→</span>' : '';
          if (r) {
            const cls = idx === 2 && r.won ? 'ft-round-pill champ' : (r.won ? 'ft-round-pill won' : 'ft-round-pill');
            const icon = idx === 2 && r.won ? '★' : (r.won ? '✓' : '✕');
            return `${arrow}<span class="${cls}">${lbl} ${r.score[0]}-${r.score[1]} ${r.oppCode} ${icon}</span>`;
          }
          return `${arrow}<span class="ft-round-pill">${lbl} · UPCOMING</span>`;
        }).join('');
      }
      this.el.playAgainBtn.textContent = (w.tournament.cupWon || w.tournament.eliminated)
        ? 'NEW 1974 CUP TOURNAMENT'
        : `NEXT CUP ROUND · ${w.tournament.roundIndex === 0 ? 'SEMIFINAL' : 'CUP FINAL'}`;

      const { grade, verdict } = w.telemetry.computeMatchGrade(w.score, w.stats);
      this.el.ftGrade.textContent = grade;
      this.el.ftVerdict.textContent = verdict;

      this.el.ftMomentumSvg.innerHTML = buildMomentumSVG(
        w.telemetry.momentumBins,
        w.scorers,
        home.primary,
        away.primary,
      );
      this.el.ftShotmapSvg.innerHTML = buildShotMapSVG(
        w.telemetry.shots,
        home.primary,
        away.primary,
      );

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
        <div class="ft-stat-l">${w.telemetry.xg[0].toFixed(2)}</div>
        <div class="ft-stat-c">EXPECTED GOALS (xG)</div>
        <div class="ft-stat-r">${w.telemetry.xg[1].toFixed(2)}</div>
        <div class="ft-stat-l">${pHome}%</div>
        <div class="ft-stat-c">POSSESSION</div>
        <div class="ft-stat-r">${pAway}%</div>
        <div class="ft-stat-l">×${w.stats.bestChain[0]}</div>
        <div class="ft-stat-c">BEST PASS CHAIN</div>
        <div class="ft-stat-r">×${w.stats.bestChain[1]}</div>
        <div class="ft-stat-l">${w.telemetry.pressSteals[0]}</div>
        <div class="ft-stat-c">PRESS STEALS</div>
        <div class="ft-stat-r">${w.telemetry.pressSteals[1]}</div>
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

      const feats = w.telemetry.computeFeats(w.score, w.stats);
      this.el.ftFeats.innerHTML = feats
        .map((f) => `<div class="ft-feat-badge"><span class="ft-feat-icon">${f.icon}</span><span>${f.label}</span></div>`)
        .join('');
    }

    // Bottom strip stays clean during play/goal, hidden on title/fulltime
    this.el.bottomStrip.style.display = (showTitle || showFT) ? 'none' : 'flex';

    // Accessible status line
    const statusText = `${home.code} ${w.score[0]} - ${w.score[1]} ${away.code}, ${w.formatClock()}, ${press.label}, ${w.formation.code}, phase ${w.phase}`;
    if (statusText !== this._lastStatus) {
      this._lastStatus = statusText;
      this.el.status.textContent = statusText;
    }
  }
}
