// 3-match 1974 Cup Tournament bracket (Quarterfinal -> Semifinal -> Cup Final) across the 4 clubs.
import { CLUBS } from './config.js';

export const CUP_ROUNDS = [
  { key: 'qf', short: 'QF', label: 'QUARTERFINAL' },
  { key: 'sf', short: 'SF', label: 'SEMIFINAL' },
  { key: 'final', short: 'FINAL', label: 'CUP FINAL' },
];

export class CupTournament {
  constructor(homeClubIndex = 0) {
    this.reset(homeClubIndex);
  }

  reset(homeClubIndex = 0) {
    this.homeClubIndex = homeClubIndex;
    this.roundIndex = 0; // 0: QF, 1: SF, 2: FINAL
    this.opponents = CLUBS
      .map((_, i) => i)
      .filter((i) => i !== homeClubIndex);
    // Order opponents so Azurri (index 1) is the dramatic Cup Final rival when playing Oranje (index 0)
    if (homeClubIndex === 0) {
      this.opponents = [2, 3, 1]; // KAISER -> SAMBA -> AZURRI
    }
    this.results = []; // { roundShort, oppCode, score: [h, a], won }
    this.cupWon = false;
    this.eliminated = false;
  }

  get currentRound() {
    return CUP_ROUNDS[Math.min(this.roundIndex, CUP_ROUNDS.length - 1)];
  }

  get currentOpponentIndex() {
    return this.opponents[Math.min(this.roundIndex, this.opponents.length - 1)] ?? 1;
  }

  recordMatchResult(score) {
    const won = score[0] >= score[1];
    const opp = CLUBS[this.currentOpponentIndex];
    this.results.push({
      roundShort: this.currentRound.short,
      oppCode: opp.code,
      score: [...score],
      won,
    });
    if (!won) {
      this.eliminated = true;
    } else if (this.roundIndex >= CUP_ROUNDS.length - 1) {
      this.cupWon = true;
    }
    return { won, cupWon: this.cupWon, eliminated: this.eliminated };
  }

  advanceOrRestart() {
    if (this.cupWon || this.eliminated) {
      this.reset(this.homeClubIndex);
      return 'restarted';
    }
    this.roundIndex = Math.min(CUP_ROUNDS.length - 1, this.roundIndex + 1);
    return 'advanced';
  }

  stageFinalVictoryShowcase() {
    this.reset(0);
    this.roundIndex = 2;
    this.results = [
      { roundShort: 'QF', oppCode: 'KAI', score: [2, 0], won: true },
      { roundShort: 'SF', oppCode: 'SAM', score: [3, 2], won: true },
      { roundShort: 'FINAL', oppCode: 'AZU', score: [3, 1], won: true },
    ];
    this.cupWon = true;
    this.eliminated = false;
  }
}
