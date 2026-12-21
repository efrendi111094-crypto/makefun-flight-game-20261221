# Sundara Sky Mail

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/efrendi111094-crypto/makefun-flight-game-20261221/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/efrendi111094-crypto/makefun-flight-game-20261221/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

An original archipelago mail-plane flight game for the make.fun
**best-flight-game-20261220-1200** bounty. Fly the post across six islands:
thread the golden rings in order, drop the parcel on the raft target, then
land on the destination strip — gear down, flaps set, into the wind.

## What's inside

- **6 missions** (sunset, night harbour, rain squall, dawn volcano, fog bank,
  the long golden hour) with **45 rings** in total
- Chase **and** cockpit cameras, lit instruments, compass tape, attitude ball,
  throttle / fuel / hull bars and a live archipelago chart
- Flight that rewards discipline: throttle, stall, crosswind, fuel burn,
  gear and flap drag, parcel-drop physics and a judged landing
- A recognisable world: harbour city with lit windows, volcano, river,
  rice terraces, palm islands, boats, cranes, windmills and a lighthouse
- Procedural WebAudio engine, wind, ring chimes and fanfare — no assets,
  no network, plain static files under `game/`

## Controls

| Input | Action |
| --- | --- |
| W / S or mouse wheel | Throttle |
| ↑ / ↓ | Pitch (climb / dive) |
| ← / → or A / D | Bank and turn |
| Q / E | Rudder |
| Hold mouse (T latches) | Steer with the pointer |
| G / F / X / L / C | Gear · flaps · drop parcel · lights · camera |
| P / M / R / 1–6 / Enter | Pause · mute · restart · mission · fly |

## Run it

```sh
node serve.ts          # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Repository: `makefun-flight-game-20261221` · referral `tzrh51cg` · MIT licensed.
