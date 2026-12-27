# Parking game

A 3D driving and parking game that runs in the browser, on phones and computers. Wait at the red light, drive a few turns
through old alleys and park at the marked spot. Each run is scored from 0 to 100.

Plain JavaScript files, no build step. [Three.js](https://threejs.org) r159 draws the picture (loaded from a CDN, so the page needs
the internet) and [Rapier](https://rapier.rs) moves things that are hit (in `lib/`). Car physics, traffic and people are our own.

## The town

![Map of the town seen from above: four quarters (fountain, church, market and workshops), and the route from the red light through the alleys to the parking spot on the church square](docs/map.png)

Drawn from the game's own street data. After changing `js/city.js` or `js/quarters.js`, draw it again with `node tools/map.js`
(needs `npm install playwright` for the picture).

## Run it

You need any small web server, because browsers do not load the models from a file opened directly. From this folder:

    python3 -m http.server 8000        # or: npx serve -l 8000

Then open <http://localhost:8000>. To play on a phone in the same Wi-Fi, open `http://<your computer's address>:8000` there.
Edit a file and reload the page to see the change.

| | Keyboard | Touch |
|---|---|---|
| Accelerate, brake | arrow up, arrow down (or W, S) | pedals |
| Steer | arrow left, arrow right (or A, D) | turn the wheel |
| Reverse and back to drive | R (up to 10 km/h) | R, D |
| Park, which ends the run | P | P |
| Camera | C | camera button |
| Hand gesture at whoever is in front (two take turns) | G | 🤌🏼 button |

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

All of them at once: `sh test/all.sh`

## Version number

The start screen shows how many commits the game has had. GitHub Pages counts them at each update. Before a commit, run
`sh tools/version.sh next` so that a copy run from the files shows the same number.

## Package it

    sh tools/package.sh

This writes `dist/parking-game.zip` with only what the game needs. Unpack it on any static web host (itch.io, GitHub Pages,
Netlify, your own server) with `index.html` at the top. Nothing runs on the server.

## Where things are

| | |
|---|---|
| `js/city.js` | the place as data: streets, houses, shops, traffic lines, parked cars, road works, flags, the bay |
| `js/quarters.js` | the same for the outer quarters: church, theatre, market, garages |
| `js/cars.js` | cars, weather and times of day |
| `js/physics.js`, `js/crash.js` | driving, and what happens after a hit |
| `js/traffic.js`, `js/errands.js`, `js/doll.js` | other drivers, where people go and how they move |
| `js/temper.js`, `js/crowd.js` | the driver's hand gestures, and drawing everyone |
| `js/world.js`, `js/facade.js`, `js/shops.js`, `js/street.js`, `js/landmark.js`, `js/goods.js` | builds the street you see |
| `js/surface.js`, `js/post.js` | materials, light and the film look |
| `js/sound.js`, `sounds/` | engine, road, horns and voices |
| `js/game.js`, `js/score.js` | the game itself: controls, cameras, menu, score |
| `tools/` | scripts that made the models, textures and voices. Only needed to make new ones |

Models, textures and recordings come from others under free licenses. Keep the credits on the start screen. Details:
[models](models/SOURCES.md), [textures](textures/SOURCES.md), [sounds](sounds/SOURCES.md).
