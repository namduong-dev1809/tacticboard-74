# TACTICBOARD '74

[![Competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/namduong-dev1809/tacticboard-74/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/namduong-dev1809/tacticboard-74/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

3D sunlit 1974 broadcast 7v7 soccer built with vendored Three.js: hand-chalked pass lanes, curved rising shots with altitude shadows, three tactical press modes, turf stamina rings, diving goalkeepers, vertex-deformable goal netting, 2,500+ animated terrace spectators, and a Cup shootout tiebreaker.

Built for [make.fun/bounty/best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600).

## Gameplay & Features

- **Sunlit 1974 3D Broadcast Stadium**: Golden-afternoon directional lighting with 2048x2048 soft shadows, procedural mowed-stripe turf with worn penalty-box dirt, four-sided concrete terraces, cantilevered roof canopy, vintage perimeter boards, and 2,500+ leaping instanced spectators with celebratory 3D confetti.
- **4 Classic 1974 Cup Clubs**: `ORANJE '74`, `AZURRI '74`, `KAISER '74`, and `SAMBA '74`, each with articulated 3D footballers, collared numbered jersey textures, and full 7-player matchday rosters.
- **True 3D Ball Physics & Chalk Tactics**: Elevation, gravity, turf bounce, Magnus lateral spin curve, goalpost/crossbar ricochets, bulging diamond goal nets, live chalk pass-chain trails (`CHAIN xN`), open pass-lane arrows, and curved rising shot ribbons with ground-shadow altitude markers.
- **Tactical Press & Stamina**: Cycle live between `LOW BLOCK`, `MID PRESS`, and `HIGH PRESS` with golden press-trigger rings and turf-level stamina arcs around each player.
- **Complete Cup Match Loop**: Two halves (`90:00` match clock), throw-ins, corners, goal kicks, Cup Penalty Shootout tiebreaker, procedural Web Audio stadium soundscape, and a 1974 Matchday Programme Full-Time report.

## Controls

| Action | Keys / Mouse |
| --- | --- |
| Move active player | `W A S D` or Arrow keys |
| Pass / Through ball (off-ball: Tackle) | `Space` or Left Click |
| Hold & release Curved Rising Shot | `Shift` / `X` or Right Click |
| Cycle Press Mode (`LOW / MID / HIGH`) | `E` |
| Switch nearest player | `Q` |
| Select Club on Title Card | `1` – `4` or Click |
| Mute / Unmute stadium audio | `M` |
| Restart match | `R` |

## Run Locally

```bash
node serve.ts
# Open http://localhost:8080
```
