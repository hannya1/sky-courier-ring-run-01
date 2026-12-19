# Sky Courier: Ring Run

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/hannya1/sky-courier-ring-run-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/hannya1/sky-courier-ring-run-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original, complete flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
Fly the Kestrel K-2 "Postbird" over Kala Bay — patchwork fields, a river, a pine
ridge, Port Sable and Ferrywick, sailboats and the Kala Light lighthouse — thread
the courier rings, mind fuel, hull, stall and crosswind, then land on runway 09.

## Sorties

1. **Ring Run** — 8 rings over the bay and home down the valley.
2. **Lighthouse Post** — 6 low rings past Kala Light; drop the mail sack (Space)
   onto the lighthouse jetty.
3. **Dusk Delivery** — 10 golden-hour rings through the pine valley.

Centre a ring for 400 points, grease the landing for 600, and keep fuel and hull
in reserve for the bonus. A belly landing, a heavy arrival or the terrain itself
will end the sortie early.

## Controls

- **W / S** or mouse wheel — throttle; **Shift / Ctrl** also work
- **Arrow Up / Down** or mouse drag — pitch; **A / D** or **Arrow Left / Right** — bank
- **Q / E** rudder · **F** flaps · **G** gear · **B** brakes · **C** chase/cockpit camera
- **Space** drop mail sack · **P** pause · **R** restart · **1/2/3** pick sortie · **M** mute

The HUD always shows altitude, airspeed and heading, a compass tape, the next
ring's bearing and range, and a lit instrument panel: attitude, speed, altimeter,
throttle, fuel and hull gauges with gear/flap/brake/stall lamps. Engine and wind
sound are synthesised with WebAudio; there are no assets and no network requests.

## Run

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand-in (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to the output and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`. Screenshot scenes: `?shot=cover|rings|cockpit|dusk`.
MIT licensed.
