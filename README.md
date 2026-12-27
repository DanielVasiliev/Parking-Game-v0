# Parking game

**Play it: <https://danielvasiliev.github.io/Parking-Game-v0/>**

A 3D driving and parking game that runs in the browser, on phones and computers. Wait at the red light, drive up through the
old alleys, past the fountain, and park at the marked spot on the church square. A run takes about a minute, in one of two small
cars, at four times of day and in clear weather, fog, rain or snow. It runs smoothly on a Pixel 11.

Each run is scored from 0 to 100: parking 40, clean driving 30, time 20 (full points under 60 seconds) and a smooth ride 10.
The game keeps your best run for each car, time of day and weather in your own browser.

Plain JavaScript files, no build step. [Three.js](https://threejs.org) r159 draws the picture (loaded from a CDN, so the page needs
the internet) and [Rapier](https://rapier.rs) moves things that are hit (in `lib/`). Car physics, traffic and people are our own.

## The town

![Map of the town seen from above: four quarters (fountain, church, market and workshops), and the route from the red light through the alleys to the parking spot on the church square](docs/map.png)

The town has four quarters. Its streets wind, curve and cut across the blocks, and lead back into one another. Narrow alleys are
for people on foot, but a small car fits through, and one street is a staircase that you can drive.

- **Old town:** the start, the alleys, the fountain, shops, the restaurant with its terrace, and the theatre
- **Church hill:** the hill with the church and its square, where the run ends
- **Market:** rows of stalls, with food shops around them
- **Workshops:** garages, a tire shop, a carpenter and a blacksmith

The marked route is about 280 meters. You can also ignore it and drive around the whole town: a run ends after 10 minutes at the
latest. Other cars, scooters and people on foot go about their day, and a parking officer rides in to write a ticket.

The map is drawn from the game's own street data. After changing `js/city.js` or `js/quarters.js`, draw it again with `node tools/map.js`
(needs `npm install playwright` for the picture).

## Versions

The number on the start screen counts the changes on `main`. Each version since 40 is a [release](https://github.com/DanielVasiliev/Parking-Game-v0/releases) with notes,
which come from [CHANGELOG.md](CHANGELOG.md).

| Version | Date | What is new |
|---|---|---|
| 43 | 2026-12-27 | [Releases with notes for every change, and this list](https://github.com/DanielVasiliev/Parking-Game-v0/releases/tag/v43) |
| 42 | 2026-12-27 | [Turn signals](https://github.com/DanielVasiliev/Parking-Game-v0/releases/tag/v42) |
| 41 | 2026-12-27 | [A horn, and people who get upset by it](https://github.com/DanielVasiliev/Parking-Game-v0/releases/tag/v41) |
| 40 | 2026-12-27 | [Winding streets, alleys for people on foot and a staircase](https://github.com/DanielVasiliev/Parking-Game-v0/releases/tag/v40) |
| 39 | 2026-12-27 | Labels in the top 10, nickname box easier to see |
| 38 | 2026-12-27 | No messages about knocks and red lights while you drive |
| 37 | 2026-12-27 | Your best runs are kept in the browser, more grip in snow |

<details><summary>Older versions</summary>

| Version | Date | What is new |
|---|---|---|
| 36 | 2026-12-27 | Copies of the game without the score service hide the top 10 |
| 35 | 2026-12-27 | Shared top 10 on the start screen and after each drive |
| 34 | 2026-12-27 | Town four times larger, route twice as long |
| 33 | 2026-12-27 | The score service goes online |
| 32 | 2026-12-27 | Shared top 10 prepared |
| 31 | 2026-12-27 | The parking officer waits for you and rides on, version number on the start screen |
| 29 | 2026-12-27 | Elbow out of the window, hand gestures from a button |
| 28 | 2026-12-27 | Softer potholes and puddles, map in the README |
| 27 | 2026-12-27 | People run errands, road works, flags, a parking officer, recorded voices |
| 26 | 2026-12-27 | The game is on GitHub Pages |
| 25 | 2026-12-27 | Drivers are thrown about in a crash, wind in the leaves |
| 24 | 2026-12-27 | Streets joined into a loop, an arch |
| 23 | 2026-12-27 | Driver seated properly, dashboard closed |
| 22 | 2026-12-27 | Water in some potholes |
| 21 | 2026-12-27 | Wheels no longer missing on phones |
| 20 | 2026-12-27 | Better plants, glass, car paint, wet and snowy streets |
| 19 | 2026-12-27 | Rebuilt houses, saloon, scooters, fountain and weather |
| 18 | 2026-12-27 | Quiet voices of people on foot |
| 17 | 2026-12-27 | Real textures, drawn leaves, film look |
| 16 | 2026-12-27 | Horns and shouts of other drivers |
| 15 | 2026-12-27 | One soft line leads to the parking spot |
| 14 | 2026-12-27 | People notice cars, traffic finds its way out of jams |
| 13 | 2026-12-27 | Shops with rooms behind glass, street patio |
| 12 | 2026-12-27 | R and D while rolling |
| 11 | 2026-12-27 | Driver steers and shifts by hand, exhaust smoke, wipers |
| 10 | 2026-12-27 | See-through windows, people get up again |
| 9 | 2026-12-27 | Detailed people who fall like rag dolls |
| 8 | 2026-12-26 | Detailed small car |
| 7 | 2026-12-26 | Cars and props that move when hit |
| 6 | 2026-12-26 | Photo surfaces, better light, graphics setting |
| 5 | 2026-12-26 | Traffic and people on foot |
| 4 | 2026-12-26 | Sidewalks, sewer caps, potholes, rougher roads |
| 3 | 2026-12-26 | The game becomes 3D, in old cobbled alleys |
| 2 | 2026-12-26 | First playable version, seen from above |

</details>

## Run it

You need any small web server, because browsers do not load the models from a file opened directly. From this folder:

    python3 -m http.server 8000        # or: npx serve -l 8000

Then open <http://localhost:8000>. To play on a phone in the same Wi-Fi, open `http://<your computer's address>:8000` there.
Edit a file and reload the page to see the change. Every update of the `main` branch goes to the live site by itself.

| | Keyboard | Touch |
|---|---|---|
| Accelerate, brake | arrow up, arrow down (or W, S) | pedals |
| Steer | arrow left, arrow right (or A, D) | turn the wheel |
| Reverse and back to drive | R (up to 10 km/h) | R, D |
| Park, which ends the run | P | P |
| Camera | C | camera button |
| Hand gesture at whoever is in front (two take turns) | G | 🤌🏼 button |
| Horn, for as long as it is held (people do not like it) | H | Horn button |

## Test it

The tests need [Node.js](https://nodejs.org) 18 or later and nothing else. They print what they check and stop with an error if
something is wrong. Each takes from a few seconds to a few minutes.

    node test/drive.js        # physics, then every car in every weather along the route
    node test/crash.js        # parked cars, pots and scooters after a hit
    node test/jolt.js         # how the driver is thrown about in a crash
    node test/traffic.js      # do people notice cars, do other cars get out of a jam
    node test/people.js 1     # people who are hit fall, are driven over and get up again
    node test/people.js 2     # the same, second half
    node test/town.js         # errands, road works, flags and the parking officer's timing
    node test/bests.js        # which of your runs are kept as your best
    node test/signals.js      # who blinks when, and that a bend in the street is not a turn
    node test/horn.js         # what your horn does to people and to other drivers

All of them at once: `sh test/all.sh`

## The shared top 10

GitHub Pages only serves files, so scores live in a small [Cloudflare Worker](https://developers.cloudflare.com/workers/) with a
D1 database: `server/worker.js` and `server/schema.sql`. It keeps each player's best run under a nickname and checks that a result
is possible: a signed start time, points that fit the driving time, and Turnstile's check for robots. A browser game cannot rule
out cheating completely. Test it with `cd server && npm install && npm test`.

The service's address and the public Turnstile key are at the top of `js/leaderboard.js`. With an empty address the game hides the
top 10. The two secrets, `TICKET_KEY` and `TURNSTILE_SECRET`, are stored at Cloudflare and never in this repository.
**When the route or the scoring changes**, add a new board in `server/worker.js` (with its `par`, `limit` and `fastest` time), put
the worker online again, then name the new board in `js/leaderboard.js`. Old and new scores then stay apart.

## Version number

The start screen shows how many commits the game has had. GitHub Pages counts them at each update. Before a commit, run
`sh tools/version.sh next` so that a copy run from the files shows the same number.

Each version has a section in `CHANGELOG.md` and a line in the list of versions above. `sh tools/release.sh check` says whether the one
you are about to commit has both. Once it is on `main`, GitHub makes the release by itself.

## Package it

    sh tools/package.sh

This writes `dist/parking-game.zip` with only what the game needs. Unpack it on any static web host (itch.io, GitHub Pages,
Netlify, your own server) with `index.html` at the top. Nothing runs on the server.

## Where things are

| | |
|---|---|
| `js/city.js` | the place as data: streets, houses, shops, traffic lines, parked cars, road works, flags, the bay |
| `js/quarters.js` | the same for the outer quarters: church, theatre, market, garages |
| `js/layout.js` | tools that bend streets and cut new ones through the blocks |
| `js/cars.js` | cars, weather and times of day |
| `js/physics.js`, `js/crash.js` | driving, and what happens after a hit |
| `js/traffic.js`, `js/errands.js`, `js/doll.js` | other drivers, where people go and how they move |
| `js/signals.js` | turn signals: when a car blinks, and the relay |
| `js/temper.js`, `js/crowd.js` | the driver's hand gestures, and drawing everyone |
| `js/world.js`, `js/facade.js`, `js/shops.js`, `js/street.js`, `js/landmark.js`, `js/goods.js` | builds the street you see |
| `js/surface.js`, `js/post.js` | materials, light and the film look |
| `js/sound.js`, `sounds/` | engine, road, horns and voices |
| `js/game.js`, `js/score.js`, `js/bests.js` | the game itself: controls, cameras, menu, score, the player's own best runs (kept in the browser) |
| `js/leaderboard.js`, `server/` | the shared top 10, and the small online service that keeps it |
| `tools/` | scripts that made the models, textures and voices. Only needed to make new ones |

Models, textures and recordings come from others under free licenses. Keep the credits on the start screen. Details:
[models](models/SOURCES.md), [textures](textures/SOURCES.md), [sounds](sounds/SOURCES.md).
