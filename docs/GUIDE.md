# How the game fits together

This page is for whoever wants to change the game. It says what happens when it runs, which rules keep it working, and where to
go for the change you have in mind. What each folder holds is in the [README](../README.md#where-things-are).

## From opening the page to the score

1. `index.html` loads three.js and `js/game/game.js`. That file loads the textures, the cars, the people and the crash library.
2. `js/game/build-town.js` puts a town together. `js/town/city.js` works out the ground, the walls and everything a car can hit.
   `js/scenery/town-view.js` builds what you see of it. The start screen appears.
3. From then on, `frame` in `game.js` runs about 60 times a second. It calls two things:
   - `js/game/drive.js` moves the world on in steps of 1/300 second: first the car (`js/driving/vehicle.js`), then everybody else
     (`js/traffic/traffic.js`).
   - `js/game/draw.js` moves every picture to where that world says it is, and draws.
4. Parking, or running out of time, ends the run. `js/game/score.js` counts the points and `js/game/screens.js` shows them.

What is going on at the moment is in one object, `game` in `js/game/state.js`. Its comments say what each part of it is.

## Two halves

**The world** is `js/town`, `js/driving`, `js/traffic` and most of `js/people`. It knows where everything is and what happens. It
knows nothing of pictures, so the tests can run it without a browser.

**The picture** is `js/scenery` and `js/picture`, together with the files in `js/people` that draw. It reads the world and never
changes how a drive goes.

`js/game` sits on top and is the only folder that knows both.

## Rules that are easy to break

- **Chance comes from dice with a number.** Replays and the recorded test drives only work because the same seed gives the same
  drive. In the world, never call `Math.random()`. A new thing that needs chance gets dice of its own: `dice(seed)` in
  `js/numbers.js`. One extra throw from dice that others use changes everything that follows.
- **Old drives are replayed in the town of their time.** If traffic or people start to behave differently, raise `FORMAT` in
  `js/game/recording.js` and leave the change out for replays from before, as `leaveOutTownLights` in `js/traffic/traffic.js` does.
- **Houses have their own dice too.** Each part of a house starts with fresh dice (`startPart` in
  `js/scenery/houses/house-dice.js`), so a new flower box does not move a door on the next house.
- **Units** are metres, seconds, kilograms and radians. North is -z, east is +x, up is +y. A heading of 0 looks north and grows
  clockwise.
- **On a wall**, places are `[along, up, out]`: along the wall, up from the street, and out from the wall.
- **Points are checked twice.** The service in `server/worker.js` knows what score is possible. Change `js/game/score.js` and the
  service together.
- **The top 10 stays.** Never clear it, and keep its replays working: `node test/bests.js` says when a change to the streets would
  hide them.
- **Old scores stay fair.** If the route or the scoring changes, start a new board, see
  [the README](../README.md#the-shared-top-10).

## Where to change what

| I want to … | Go to |
|---|---|
| make a car faster, heavier or grippier | `js/driving/cars.js` |
| change how slippery rain or snow is, or the light at sunset | `js/driving/cars.js` |
| change how driving feels | `js/driving/vehicle.js`, `js/driving/engine.js` |
| move the start, or change the text or the time limit of a job | `SCENARIOS` in `js/town/city.js` |
| change the route or the parking bay | `js/town/driving-lines.js` |
| change the line on the road: when a new way is looked for, how faint it is | `js/game/guide.js`; how the way is found is in `js/town/way-back.js` |
| give points for something, or take them away | `js/game/score.js`, and `server/worker.js` |
| move a bench, a pot or a market stall | `js/town/town-things.js` |
| add a new kind of thing to the street | a function in `js/scenery/street-furniture.js` with the name of its `type`, then place it in `js/town/town-things.js` |
| add or move a street | `js/town/street-plan.js`, then `node tools/blocks.js` and `node tools/map.js` |
| add, move or swap a shop | `trades` in `js/town/street-plan.js`, then the same two tools |
| add a shop beside a scored route | `laterShops` in `js/town/street-plan.js`: it moves into a house, through its old door or in place of its ground floor windows, so replays in the top 10 still fit |
| make a part of town richer or poorer | `wealth` in `js/town/town.js`; what money does to a house is in `js/town/house-styles.js` |
| move a tree on a square, or make it another kind | `tree` and `bed` in `js/town/town-things.js`: plane, oak, pine or cypress |
| plant cypresses and pines behind the houses | `js/town/background-trees.js` |
| change how trees grow and look | `js/scenery/trees/`, one file for each kind; their leaves are drawn in `twig-pictures.js` |
| change what houses look like | `js/scenery/houses/`, one file for each part: `upper-windows.js`, `house-door.js`, `eaves.js` … |
| change how many small shops there are, or where | `TRADES` in `tools/shops.js`, then `node tools/shops.js`: it finds walls where nothing is in the way and writes `js/town/new-shops.js` |
| change what a shop sells or what its sign says | `js/scenery/shops/shop-kinds.js`, and the `rooms-` files beside it |
| change what the people in the shops do | `js/scenery/shops/shop-work.js`, a list of tasks for each trade, and `counter-work.js` for the newer ones; what they hold is in `shop-tools.js` |
| change what hangs over a shop door, such as the boot or the key | `js/scenery/shops/hanging-signs.js` |
| change who stands in the shops, or how many | `js/scenery/shops/counter-customers.js` |
| change the barbers, or who sits in their chairs | `js/scenery/shops/barber-work.js`, `rooms-of-barbers.js` and `shop-customers.js` |
| change where delivery trucks stop, how often, or what they bring | `js/town/deliveries.js`; what the trucks look like is in `js/picture/cars/truck-kinds.js` |
| change which cars come, park and go, or where cars are parked | `ROUNDS` in `js/town/comings-and-goings.js`, and `js/town/more-parked-cars.js`; the drivers are in `js/people/visitor.js`. Then run `node test/comings-by-car.js` |
| lead the traffic past a kerb | `BENDS` in `js/traffic/off-the-kerb.js`. Then run `node test/curbs.js` |
| change where the mail vans go and stop | `ROUNDS` in `js/town/mail-rounds.js`; how they drive is in `js/traffic/mail-van.js`, the postmen are in `js/people/postman.js`, the look of the van is in `js/picture/cars/mail-van-parts.js` |
| change which shops are open at night | `js/town/opening-hours.js` |
| change the police, the fire station, the medical center, the schools or the daycares | `js/scenery/public-buildings/`, one file for each, and `schools.js`, `daycares.js` and `children-things.js`; where they stand is `publicBuildings` in `js/town/street-plan.js` |
| move or change the gas station | `stationPlot` in `js/town/street-plan.js` for its plot, `js/town/gas-station.js` for where it stands, its lanes, what stops a car and what the workers do, `js/scenery/gas-station/` for its look; the prices are in `petrol-pumps.js` |
| hang electric cables somewhere, or move a pole | `js/town/cables.js`; the look is in `js/scenery/cables.js` |
| move the electricians' lift truck | `js/town/lift-truck.js`: where it stands, and where along which cables the basket hangs; the look and what they do are in `js/scenery/lift-truck.js` |
| give somebody a day's work at one place | a list of stops as in `stationWorkers` in `js/town/gas-station.js`; `js/people/routine.js` walks them through it, and work clothes are `UNIFORMS` in `js/people/looks.js` |
| change the tram across town | `js/town/tram-route.js` for its way, stops and the switch, `js/traffic/loop-tram.js` for how it drives, `js/traffic/beside-track.js` for the room that cars leave it, `js/town/road-closures.js` for the way through the road works |
| change the tracks at the road works or the look of the trams | `js/town/tram-line.js` for the track, wires and stop, `js/traffic/tram.js` for what the tram did there in older drives, `js/scenery/tram/` for its look, `js/sound/tram-sounds.js` for its sound |
| change the tram between the station and the market | `js/town/tram-loop.js` for its track, stops and wires, `js/traffic/loop-tram.js` for how it drives and how long it stops, `js/people/travellers.js` for the people who take it |
| change the tracks along the main street | `js/town/tram-link.js`; bends and the places that hold the wire are made in `js/town/tram-tracks.js` |
| add or move a hydrant, a mailbox or a phone booth | `PLACES` in `js/town/street-services.js`; what they look like is in `js/scenery/street-services/` |
| change the football ground or what the youths practice | `js/town/training-ground.js` for where it lies, `js/scenery/training-ground/` for its look; the practice is in `drills.js` |
| change the church, the bank or the station | `js/scenery/landmarks/`, one file for each |
| change who takes the train at sunrise and sunset | `js/people/commuters.js` for those in the streets, `js/traffic/rush-hour.js` for the platform and the longer train, `TRAINS` in `js/scenery/landmarks/station-signs.js` for the board |
| change the day of the people in the streets, or how many neighbours there are | `js/people/town-rounds.js`; the church door is in `js/scenery/landmarks/church-door.js` |
| add a person, or change where somebody stands | `js/town/town-people.js` |
| change what people do when they see a crash | `js/people/disbelief.js`; the gestures are in `disbelief-poses.js` |
| change what people do when the car comes close | `js/people/making-room.js`; its numbers are at the top |
| change where people walk in a street, or when they move over for the car | `SIDE` in `js/people/walking-map.js`; `moveOver` in `js/people/walking.js` |
| change the faces or the hair of the women at the windows | `tools/window-women.mjs` for faces, make-up and clothes, `tools/hairstyles.mjs` for the hair, then run it; who wears what is `AT_WINDOWS` in `js/people/looks.js` |
| change the drivers' arms and hands | `tools/driver-arms.mjs` for their shape and skin, then run it; `js/people/finger-poses.js` for how the fingers bend, `js/people/wheel-grip.js` for where the hand goes |
| change who hangs on to window bars, and how | `js/people/hanging-on.js`, the pose is in `hanging-pose.js`; `js/town/barred-windows.js` lists the windows |
| change how doors swing, or the hand on them | `js/scenery/moving-doors.js`, `js/people/hands-on-doors.js`; what people do at a door is in `js/people/doing.js` |
| add or move a round traffic sign | `PLACES` in `js/town/round-signs.js`; what is on it is in `js/scenery/round-sign-boards.js` |
| make the beams of light in fog and rain stronger or longer | the numbers at the top of `js/game/misty-air.js`; how they are drawn is in `js/picture/light-beams.js` |
| make the mist on the ground thicker or higher | `SHEETS` and `THICKNESS` in `js/scenery/ground-mist.js` |
| change the traffic lights at the start | `signals` in `js/town/town.js` for where they stand, `js/scenery/signal-lamps.js` for their look and color, `switchLights` in `js/traffic/traffic.js` for when they change |
| change the lights at another crossing, or add one | `js/town/town-lights.js`; when they change is in `js/traffic/town-lights.js` |
| add or move something painted on the road | `js/town/road-markings.js`; what worn paint looks like is `COLOR.paint` in `js/picture/shader-code.js`, the kinds are `COATS` in `js/scenery/road-paint.js` |
| change how other drivers behave | `js/traffic/rider.js`; for the horn `js/traffic/horns.js` |
| make something louder or quieter | the file of that sound in `js/sound/`; for the city in the background `LOUDNESS` in `ambience.js` |
| make paint and chrome more or less shiny | `GLOSS` in `js/picture/gloss.js` |
| change the cameras | `js/game/camera.js`; for replays `js/game/film-cameras.js`; when the view from the driver's seat turns, `js/game/seat-look.js` |
| change the online match | `js/game/match.js`; how the other car moves is in `js/driving/rival-car.js`, how the two towns stay the same in `js/traffic/same-town.js`, who wins in `server/match.js` |
| change the rear seat, side panels or roof lining you see in reverse | `tools/cabins.py`, then run it: it writes them into the car models |
| change what a crash does to the car | `js/driving/damage.js` for how hard a hit has to be, `js/picture/cars/car-damage.js` for what you see |
| change the numbers under the score | `js/game/drive-stats.js`; what broken things cost is in `js/game/city-bill.js` |
| change the start screen or Settings | `js/game/start-menu.js`, and the end of `style.css` |
| change how the changelog looks in the game | `js/game/changelog.js`; it shows `CHANGELOG.md` |
| change the FPS counter | `js/game/frame-counter.js` |
| change a button or a key | `js/game/buttons.js`, `js/game/controls.js`, and the page itself in `index.html` and `style.css` |

## Before you share a change

1. `npm run format`, then `npm run lint`.
2. Run the test that belongs to what you changed; the [README](../README.md#test-it) lists them. `sh test/all.sh` runs all that need
   no browser.
3. Did you only tidy up? Then `node test/compare.js` has to say that nothing changed: it compares every shape, movement, sound and
   picture with the version on `main`.
4. Did you mean to change how drives go? Record them anew: `node test/recorded-drives.js --record`.
5. Did you add or take away streets, shops, people, cars or things in the street? Then `node tools/stats.js` counts
   [the town in numbers](STATS.md) again.
6. Add a section to `CHANGELOG.md`, and update the line in `FEATURES.md` if a feature changed.

## How the code is written

- Names are whole words that say what a thing is: `position`, `isShut`, `heightAt`. Yes-or-no values begin with `is`, `has` or `can`.
- A function does one thing. Most fit on a screen.
- A comment says why, or explains what cannot be seen from the code. Each file begins with what it is for.
- A number with a meaning has a name at the top of the file, with its unit.
