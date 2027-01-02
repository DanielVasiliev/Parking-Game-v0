# Features

Everything the game does today that can be tested: 337 features in 23 groups. Things that were removed are not listed.

Where an entry ends with **Test:**, an automatic test covers it, at least in part (189 features). `drive` means `node test/drive.js`, `page` means `node test/page.js`, `unsaved-score` means `node test/unsaved-score.js`, `server` means `cd server && npm test`, `match` means `node server/test/match.js`, and `two-phones` means `node server/test/two-phones.js`. Check the others by playing.

When a change adds, alters or removes a feature, update its line here in the same pull request. Add new ones at the end of their group, so that the numbers stay the same.

1. [Runs and scoring](#1-runs-and-scoring) (18)
2. [Routes and guidance](#2-routes-and-guidance) (7)
3. [Map](#3-map) (11)
4. [Controls and display](#4-controls-and-display) (18)
5. [Cameras](#5-cameras) (12)
6. [Driving physics](#6-driving-physics) (21)
7. [The player's car](#7-the-players-car) (12)
8. [The three-wheeled pickup](#8-the-three-wheeled-pickup) (7)
9. [The player's driver](#9-the-players-driver) (7)
10. [Horn](#10-horn) (6)
11. [Crashes and loose things](#11-crashes-and-loose-things) (20)
12. [Pedestrian rag dolls](#12-pedestrian-rag-dolls) (7)
13. [People on foot](#13-people-on-foot) (28)
14. [Other traffic](#14-other-traffic) (10)
15. [Events and characters](#15-events-and-characters) (21)
16. [The town](#16-the-town) (49)
17. [Weather and time of day](#17-weather-and-time-of-day) (10)
18. [Picture](#18-picture) (14)
19. [Sound](#19-sound) (17)
20. [Start screen and loading](#20-start-screen-and-loading) (9)
21. [Shared top 10](#21-shared-top-10) (13)
22. [Behind the scenes](#22-behind-the-scenes) (9)
23. [Multiplayer](#23-multiplayer) (10)

## 1. Runs and scoring

- **1.1 Two jobs.** "Home from work" and "Morning round". Each has its own car, route, parking bay, personal bests and top 10. Choosing the car chooses the job. **Test:** `drive`
- **1.2 Start at a red light.** The run begins at the lights. They turn green after a random 4 to 6 seconds.
- **1.3 Red light check.** Crossing the stop line before green costs 15 points.
- **1.4 Clock.** Counts from green, shown in tenths of a second.
- **1.5 Time limit.** Whoever has not parked 5 minutes after green has lost: the run ends with 0 points. A message comes one minute before. Replays and online matches have no limit. **Test:** `page`
- **1.6 Parking bay.** A dashed outline on the road that turns green when the car is inside and straight.
- **1.7 Parking with P.** Ends the run. Refused with a message while the car is rolling or not in the bay. **Test:** `page`
- **1.8 P button hint.** P lights up, and a message appears, once the car stands in the bay. **Test:** `page`
- **1.9 Parking score (40).** Falls with the distance from the middle, the angle, and any part of the car outside the bay. **Test:** `drive`
- **1.10 Clean driving score (30).** Loses points for hits (harder hits cost more), the red light, people hit, wheels on the sidewalk, and a lost box. **Test:** `drive`
- **1.11 Time score (20).** Full points under 60 seconds, falling to none at 90. **Test:** `drive`
- **1.12 Smooth ride score (10).** Falls with the time spent braking, turning or accelerating roughly. **Test:** `drive`
- **1.13 Quiet penalties.** Penalties are not announced while you drive. The result card explains them.
- **1.14 Result card.** Total, four bars, a sentence for each mistake, the time, and the buttons "Again" and "Change setup". **Test:** `page`
- **1.15 Personal bests.** The best run for each car, time of day and weather, kept in the browser. The start screen also shows the best of all and its conditions. **Test:** `bests`, `page`
- **1.16 Bests reset by route.** When a route changes, old bests are no longer compared with new ones. **Test:** `bests`
- **1.17 Stats after a drive.** Under the score: distance, top speed, average FPS, pedestrians scared and hit, car damage in percent, and city damage in lire with a list of what broke. They don't change the score. **Test:** `stats`, `page`
- **1.18 Ahead of the officer.** 5 points on top for parking at home before the parking officer gets off the scooter there, about 31 to 38 seconds after green. An officer who is held up counts until second 45. The result card shows a line for it, and the score can reach 105. **Test:** `officer-bonus`, `page`, `server`

## 2. Routes and guidance

- **2.1 Route home.** 310 m: up the winding alley, under the arch, past the church, through the upper town to the small square. **Test:** `drive`
- **2.2 Delivery route.** About 285 m: along the main street, past the bookshop and the wine shop, to the kerb in front of the grocer on the market square. **Test:** `drive`
- **2.3 Guide line.** One soft moving line on the road from the car to the bay. It bends to wherever the car is and fades out in the distance.
- **2.4 Free driving.** The whole town can be driven during a run, off the marked route too.
- **2.5 Direction signs.** Enamel signs at 21 corners point to the church, the bank and the station. The arrows are worked out from the street plan. **Test:** `signs`
- **2.6 Way back.** Off the marked route the guide line starts anew from the car, fainter, and again whenever you leave that one. Back on the route it is as bright as before. **Test:** `way-back`
- **2.7 Round signs.** Five enamel signs on the walls: no trucks, handcarts or horse carts into three narrow lanes, and a limit of 40 on the main street. They only set the scene, nobody loses points. None forbids the pickup its way. **Test:** `signs`

## 3. Map

- **3.1 Map button.** Opens a paper map of the town. M does the same on a keyboard; M, Escape or "Back to the car" closes it. **Test:** `page`
- **3.2 Time stops.** The game and its sounds pause while the map is open. **Test:** `page`
- **3.3 Drawn town.** Streets, houses, sidewalks, stairs, trees, market stalls and the fountain, drawn from the game's own street data.
- **3.4 Car location.** A blue marker at the car's place. The map opens centred on it.
- **3.5 Location indicator direction.** The marker is a triangle that points the way the car is heading.
- **3.6 Route on the map.** A red line along the whole route.
- **3.7 Bay on the map.** A dashed box at the parking spot, turned the way it lies.
- **3.8 Place names.** Church, bank, tax office, theatre, station, police, fire station, medical center, schools, daycares, gas station, tram, football ground and market, in the local language. The tax office appears when zoomed in.
- **3.9 Drag.** One finger or the mouse moves the map. It stops at the edges.
- **3.10 Zoom.** Pinch or mouse wheel, around the point under the fingers or cursor.
- **3.11 Trams on the map.** Their tracks as dark lines with ties, a dot at each stop, and both trams in green where they are right now. Once the one in the west has left town it is off the map.

## 4. Controls and display

- **4.1 Touch steering wheel.** Turned by dragging around it. It keeps its angle while held.
- **4.2 Self-centring steering.** Once let go, the wheels straighten as the car rolls.
- **4.3 Touch pedals.** Pressing higher on a pedal gives more gas or brake. The pedal tilts while pressed.
- **4.4 Several fingers at once.** Steering, pedals and horn work at the same time.
- **4.5 Keyboard driving.** Arrow keys or WASD, space to brake. Pedals and steering build up gradually. **Test:** `page`
- **4.6 Gear buttons.** P, R and D, with the active one highlighted. R on the keyboard switches between R and D. **Test:** `page`
- **4.7 Speedometer.** Speed in km/h. **Test:** `page`
- **4.8 Engine speed arc.** An arc around the speed that fills up to the engine's highest speed.
- **4.9 Gear display.** Shows the current gear, or R.
- **4.10 Tyre grip lights.** One light per wheel: green, yellow near the limit, red when sliding. Three lights for the pickup.
- **4.11 Opening hint.** A tip about the pedals on touch screens held upright, or about the keys otherwise.
- **4.12 Short messages.** Small notices such as "Green. Off you go" that fade by themselves. **Test:** `page`
- **4.13 Phone vibration.** A buzz for hits and potholes, on phones that support it.
- **4.14 Sound button.** Mutes and unmutes. The choice is remembered. Hidden on screens up to 400 pixels wide.
- **4.15 Back button.** Returns to the start screen during a run.
- **4.16 Portrait and landscape.** The camera and controls fit phones both ways round, and large screens.
- **4.17 Labels for screen readers.** Buttons, steering wheel, messages and progress have names that screen readers can say.
- **4.18 FPS counter.** Pictures drawn per second, at the top left under the bar, renewed twice a second. On until switched off in Settings. The choice is remembered. **Test:** `page`

## 5. Cameras

- **5.1 Follow camera.** Behind the car, swinging round gently as it turns.
- **5.2 Camera clear of walls.** Moves closer and higher when a house is in the way.
- **5.3 Camera near the bay.** Rises to show the parking spot.
- **5.4 Driver's seat camera.** Follows the steering wheel into a bend and back, softly, once the wheel is turned more than a quarter of the way. Taps and small corrections leave it at rest. A crash still shakes it. **Test:** `seat-look`
- **5.5 Looking back.** In reverse, the driver's seat camera looks out of the back. The small car has a rear bench, side panels, a shelf and a lined roof there, the pickup a panel round its rear window.
- **5.6 High camera.** Looks down on the car. The room over the arch is hidden when the car is under it.
- **5.7 Camera button.** Switches between the three. C on a keyboard. **Test:** `page`
- **5.8 Start screen camera.** A slowly moving view of the chosen car from the front, above the choices on a phone and to the right of them on a computer.
- **5.9 Replay.** "Replay" on the result card shows the drive again, with the same traffic and people. It closes by itself at the end. **Test:** `replay`, `recording`
- **5.10 Film cameras.** The replay cuts between cameras beside the street, high up, low by a wheel, in front of the car, and above the bay.
- **5.11 Slow motion.** Crashes run slowly in the replay, and the wait at the red light runs fast.
- **5.12 Replay buttons.** Camera (or C) switches between film cameras and the usual three, 1× doubles the speed, and the arrow (or Esc) closes it. **Test:** `replay`

## 6. Driving physics

- **6.1 Weight and momentum.** Each car has its own mass, balance and resistance to turning. **Test:** `drive`
- **6.2 Suspension.** A spring and damper at every wheel, with a stop at the end of the travel. The body dips and leans. **Test:** `drive`
- **6.3 Tyre grip.** Each tyre holds only so much force. Too much braking, gas or steering makes it slide. **Test:** `drive`
- **6.4 Grip by surface.** Cobbles, tar, gravel, sidewalk stones and iron caps all grip differently.
- **6.5 Grip by weather.** Every surface has its own grip in clear weather, fog, rain and snow. Wet cobbles hold about a fifth less than dry ones. Replays of older drives in the rain keep the slippery roads of their time. **Test:** `drive`, `recording`
- **6.6 Drag on gravel and in snow.** The wheels roll harder there.
- **6.7 Steering geometry.** The inner front wheel turns further than the outer one. The turning circle fits each car. **Test:** `drive`
- **6.8 Engine power.** Pulling power depends on engine speed. The car creeps when the brake is released. **Test:** `drive`
- **6.9 Automatic gearbox.** Shifts up and down by speed and pedal, with a short pause in the pull.
- **6.10 Engine braking.** The car slows when the gas is released.
- **6.11 Handbrake at the start.** The car stands still until the gas is pressed for the first time.
- **6.12 Hills.** Slopes pull on the car. The brakes hold it on a wet 17% hill. **Test:** `drive`
- **6.13 Uneven roads.** Stones, long dips and sunken patches move each wheel. Tar is smoother. **Test:** `drive`
- **6.14 Potholes.** 19 of them, felt through the springs.
- **6.15 Sewer caps.** 26 iron caps, slightly sunken and slippery.
- **6.16 Kerbs and sidewalks.** Raised sidewalks that a wheel climbs with a bump. They turn the corner with the house and end in a rounded kerb against its wall. **Test:** `town`
- **6.17 Drivable staircase.** Long, low steps in four flights between the fountain and the church, up or down.
- **6.18 R and D while rolling.** Accepted up to 10 km/h. The wheels turn against the car until it changes direction. **Test:** `drive`
- **6.19 Skid marks.** Sliding tyres leave dark marks on the road.
- **6.20 Wheels stay in their arches.** Over a curb or a deep hole the body rises once the springs are all the way in. **Test:** `props`
- **6.21 Broken kerbs.** Ten places across town where kerb stones are missing or leaning and the slabs have broken away. Wheels drop into the gap and roll over the rubble. **Test:** `town`

## 7. The player's car

- **7.1 Detailed body.** Chrome, lamps, number plates and hub caps.
- **7.2 See-through windows.** Seats and driver are visible, the driver's back in front of the backrest. The glass is clearest when seen straight on.
- **7.3 Window that winds down.** The driver's window slides down and up by itself for gestures in rain and snow. **Test:** `gesture`
- **7.4 Moving wheels.** They steer, spin and follow the road one by one.
- **7.5 Dashboard.** In the small car, a painted steel panel with a working speedometer, knobs and a glovebox.
- **7.6 Turning steering wheel.** The wheel inside the small car follows the player's steering.
- **7.7 Wipers.** Sweep in rain and, more slowly, in snow.
- **7.8 Headlights.** Lit at night, in fog and in rain. At night they light up the road, and nothing inside the car. **Test:** `page`
- **7.9 Tail and brake lights.** Brighter while braking.
- **7.10 Turn signals.** Blink by themselves before and during a turn into another street, or when the wheel is turned far. A bend does not count. **Test:** `signals`
- **7.11 Dashboard signal light.** A green light blinks along, with a click. **Test:** `signals`
- **7.12 Exhaust smoke.** Little on a dry day, thicker and longer-lasting in fog, rain and snow. More when pulling away.

## 8. The three-wheeled pickup

- **8.1 Three wheels.** One wheel in front, with its own balance and turning circle. **Test:** `drive`
- **8.2 Lifting a wheel.** It leans in bends and can lift a wheel, but does not fall over.
- **8.3 Handlebars.** Instead of a steering wheel, with a dial, a signal light and hands on the grips.
- **8.4 Own cab view.** The driver sits high in the middle, with a list and a small mirror in view.
- **8.5 Painted lettering.** The shop's name and trade, worn, on both sides of the bed.
- **8.6 Loose boxes.** Six boxes slide, tip and knock when it brakes, turns or hits a hole. **Test:** `cargo`
- **8.7 Losing the top box.** Only the top one can fall off. It then lies in the street and costs 10 points. **Test:** `cargo`

## 9. The player's driver

- **9.1 Hands on the wheel.** Both drivers have hands with real joints. The fingers close one by one round the rim, or round the handlebars of the pickup, the thumb goes round it from the other side to meet them, and the arms hang from them. Long turns go hand over hand. **Test:** `elbow`, `steering-grip`
- **9.2 Shifting by hand.** In the small car, the right hand goes to the gear stick for each gear.
- **9.3 Arm out of the window.** In dry weather, in the small car, the left arm rests on the door frame, the loose hand lies between the driver and the wheel, and the right hand steers alone. The left hand comes to help only when the right one passes 9 o'clock to the left or 5 o'clock to the right. **Test:** `elbow`
- **9.4 Hand gestures.** A button (or G) alternates between two: pinched fingers that shake quickly from the wrist, and an open palm that chops down. **Test:** `gesture`
- **9.5 Hand out of the window.** Gestures are made outside the car, never through closed glass. **Test:** `gesture`
- **9.6 Gesture at someone.** The driver looks at the nearest person or driver ahead while doing it.
- **9.7 Thrown about.** Braking, bends and crashes move the driver's back and head, and they sit up again afterwards. **Test:** `jolt`

## 10. Horn

- **10.1 Horn button.** Sounds for as long as it is held, or H on a keyboard. **Test:** `page`
- **10.2 People hurry.** Whoever is walking in front of the car speeds up. **Test:** `horn`
- **10.3 People get upset.** Up to three nearby people stop, face the car and complain with hands and words, then calm down. **Test:** `horn`
- **10.4 Drivers answer.** Other drivers honk back or shout. **Test:** `horn`
- **10.5 People turn to the horn.** They turn their head to the car, or the body first when facing away, and lean back. **Test:** `making-room`
- **10.6 A warning from behind.** Somebody with their back to the car backs off only once you honk. **Test:** `making-room`

## 11. Crashes and loose things

- **11.1 Hitting walls.** The car stops, scrapes or turns, depending on the angle. **Test:** `drive`
- **11.2 Parked cars move.** They slide, turn and tilt by weight and speed, and push the next car along. **Test:** `crash`, `drive`
- **11.3 Knocking things over.** Pots, tables, chairs, crates, benches, bins, bicycles, barriers and more tip, roll and slide. **Test:** `crash`
- **11.4 Parked scooters tip over.** They fall off their stand, slide and spin, and slow the car like a ridden one does. **Test:** `scooter`
- **11.5 Scooters bend.** The metal dents where it is squeezed, most of all against a wall. **Test:** `scooter`
- **11.6 Driving over a scooter.** With the foot down, the wheels climb over it and flatten it. **Test:** `scooter`
- **11.7 Traffic crashes.** Moving cars that are hit become loose. Their drivers recover and find their way back to the route. **Test:** `traffic`
- **11.8 Riders fall off.** A cyclist or scooter rider who is hit falls separately from the machine.
- **11.9 Play without the crash library.** If it does not load, simpler physics tips things over, pushes them along and stops them at walls. Settings then says "simple crashes". **Test:** `props`
- **11.10 Market stalls.** A stall holds against a nudge, slows the car and tips over in a hard hit. Its trays slide off and the produce scatters. **Test:** `market`
- **11.11 Everything back in place.** On the next run, whatever was knocked over stands where it was and can be hit again.
- **11.12 Nothing goes through the car.** Whatever is hit gives way, and what is caught against a wall stops the car. **Test:** `props`
- **11.13 Dents and scratches.** The front and back of your car give way where they are hit, in three levels, and the bumper comes off at one end. Hits add up. A new drive starts with a repaired car. The driving does not change. **Test:** `damage`
- **11.14 Bent doors.** The sides dent too. A door that was hit no longer sits flush, and after a hard hit it stands ajar and rocks. **Test:** `damage`
- **11.15 Cracked windows.** A star, a web, then a windscreen that is cracked all over, seen from inside too. Side and rear windows fall out as splinters, with a sound. **Test:** `damage`
- **11.16 Broken lamps.** Each headlight and tail light cracks, flickers and goes dark on its own, and so does its light on the street. **Test:** `damage`
- **11.17 Hanging mirrors.** A side mirror that hits something twists, then hangs on its cable and swings, then loses its glass. The pickup has only one, on the left. **Test:** `damage`
- **11.18 Dragging exhaust.** Hard curbs knock it loose: it rattles, hangs, then drags on the road with sparks and a scraping sound. Slowly up a curb does no harm. **Test:** `damage`
- **11.19 Damage in a match.** In an online match both phones show the damage to both cars. **Test:** `damage`
- **11.20 Broken turn signals.** Each of the four breaks on its own and no longer blinks. With both on a side broken, the light on the dashboard and the clicking stop too. **Test:** `damage`

## 12. Pedestrian rag dolls

- **12.1 Rag doll fall.** People who are hit fall as jointed bodies. Knees, elbows, neck and back bend only as far as real ones. **Test:** `people`
- **12.2 Rolling over the hood.** They collide with the outline of the car, the houses and the ground. **Test:** `people`
- **12.3 Driving over someone.** The car bumps over a person on the road, and its springs feel it. **Test:** `people`
- **12.4 Getting up.** After about 4 seconds they start to get up, in stages that depend on how they landed. **Test:** `people`
- **12.5 Crawling out.** Someone stuck under a standing car gets clear of it before standing up.
- **12.6 Carrying on.** Back on their feet, they continue to where they were going.
- **12.7 Penalty.** Each person hit costs 20 points, once per person. Frightening them costs nothing. **Test:** `drive`

## 13. People on foot

- **13.1 Different people.** Eight detailed figures with different clothes, sizes and ways of walking.
- **13.2 Walking.** Feet stay planted, arms swing, and turning takes a moment.
- **13.3 Waiting.** They shift their weight, fold their arms, put a hand in a pocket and look around.
- **13.4 Finding the way.** They prefer sidewalks and crossings, and walk around people, cars and things. **Test:** `town`
- **13.5 Crossing the road.** They stop at the edge, look, and go when there is time.
- **13.6 Shopping.** They open the door, go in, talk at the counter and carry the shopping away. **Test:** `town`
- **13.7 Going home.** They go through a front door and come out later.
- **13.8 Other errands.** Looking into windows, sitting on benches and café chairs, drinking at the fountain. **Test:** `town`
- **13.9 Meeting and chatting.** People who know each other greet or stop to talk.
- **13.10 Noticing cars.** They see what is in front of them or beside them, not a car that comes from behind. Fog, rain and snow make it harder. **Test:** `traffic`
- **13.11 Backing away from the car.** The closer it gets, the more people back off, until they stand flat against the wall. Nobody jumps. **Test:** `making-room`, `traffic`
- **13.12 Reactions to a crash.** Someone close by gasps.
- **13.13 Outdoor seats and rain.** Nobody chooses a bench or a café seat in rain and snow.
- **13.14 People coming home.** Now and then somebody near your way opens a house door inwards, goes in and shuts it. **Test:** `comings`
- **13.15 People going out.** Others step out of a house, shut the door and walk to a shop. **Test:** `comings`
- **13.16 Washing taken in.** Now and then a woman opens her window and takes the washing off the line, piece by piece. The cloth swings, folds and slides over the sill. **Test:** `sills`, `pulled-cloth`
- **13.17 Flowers watered.** Another waters the box outside her window with a tin can. **Test:** `sills`
- **13.18 Shutters.** Women push shutters open and look down the street, or pull them shut, with their hands on the wood. **Test:** `sills`, `shutters`
- **13.19 Fright.** With the car about to hit them, people turn sideways and curl up with a knee and both arms raised, spread their arms down along the wall, or lean back with both hands on their chest. They hold that pose, without turning after the car. **Test:** `making-room`
- **13.20 A fall from fright.** One in ten grabs their chest and falls flat on their back, then gets up slowly. **Test:** `making-room`
- **13.21 Hanging on to window bars.** At the last moment, about two in three of those with a barred window within reach and free hands grab the bars and pull their feet up on the sill. The car goes by below without hitting them, then they climb down. **Test:** `hanging-on`
- **13.22 Walking away from a crash.** Whoever sees the player damage the car, somebody's property or a person, and is within 10 metres, walks away and keeps looking back at the car. **Test:** `disbelief`
- **13.23 Disbelief.** From 10 metres on they turn to the car, point at it, put a hand on their head and throw both hands outwards from the temples. Then they go back to what they were doing. **Test:** `disbelief`
- **13.24 At the side of the street.** Where there is no sidewalk, people walk along the houses, not in the middle, and mostly on the side where the cars come towards them. **Test:** `road-sides`
- **13.25 Moving over early.** Whoever walks towards the car and sees it moves over to the houses and walks on there while it passes. **Test:** `road-sides`
- **13.26 Women at the windows.** Four women with faces of their own and black hair in four styles: a loose bun with locks round the face, a knot low in the nape, long over one shoulder, and swept high from a side parting with curls pinned at the back. **Test:** `window-women`
- **13.27 People who take the tram.** Eight people ride between the station and the market. They wait at the stop, get in at the rear door and out at the front, do something nearby, such as a shop or a bench, and go back to the stop. **Test:** `tram-loop`
- **13.28 A day of five minutes.** Everybody who walks about has a home with a door of their own. Once or twice in five minutes they go out, to a shop, a bench, the fountain or a shop window, and home again, and then the day begins anew at the same time. About 50 neighbours are at home when a drive begins. Together they spend more than half of the time indoors. **Test:** `town-rounds`

## 14. Other traffic

- **14.1 Cars, scooters and bicycles.** 29 cars, 5 scooters and 2 bicycles on ten loops through the town. At the start of a drive there is a car in every street and alley that cars can use. **Test:** `drive`, `more-cars`
- **14.2 Keeping distance.** They slow down for bends, cars and people ahead. **Test:** `traffic`
- **14.3 Traffic lights.** Three crossings have them: the one at the start, the eastern end of the main street, and the four-way south of the start. At the start the main street and the player's street take turns: green, then yellow beside green for about three seconds, then red. At the other two they change by the clock alone. Two posts at each crossing have a yellow head for each street, with deep visors and a larger red lamp. Drivers do not block the crossing. `test/lights.js`
- **14.4 Giving way.** They wait for a player who comes from the side.
- **14.5 Getting out of a jam.** A stuck driver steers around the obstacle, backing up if needed, then rejoins the route. **Test:** `traffic`
- **14.6 Impatient drivers.** They honk, then shout, when held up or cut off.
- **14.7 Steering, signals and lights.** Their front wheels steer, they blink before turns, and lights are on at night. **Test:** `town`, `signals`
- **14.8 Drivers inside.** Someone sits at every wheel and is thrown about in a crash.
- **14.9 Delivery trucks.** Five kinds stop beside shops: bread, fruit and vegetables, meat and fish, wine, and one with a canvas cover for the workshops. Each of 24 places has one in about every third drive, at night only where it is open. They are heavy and solid, block no door, lane or marked route, and a replay has the same ones again. **Test:** `deliveries`, `crash`
- **14.10 Mail vans.** Three small red vans drive rounds of their own by day, with 14 stops at the curb. At each the van signals and pulls over, two wheels on the sidewalk where the street is narrow, so that others can pass. The postman, in a gray uniform with a cap and a bag, gets out at the sliding door, puts letters in at a house door or a mailbox, gets back in, and the van waits for a gap. Knocked over or pushed, they carry on. No stop is near a marked route. **Test:** `mail-vans`, `rival`
- **14.11 Cars that come, park and go.** Seven cars drive from place to place, 20 places in all. Each signals and parks at the curb, its left door opens, the driver gets out, goes into a house, comes back later, gets in and waits for a gap to drive on. 37 cars are parked in the streets, and in six of them somebody sits at the wheel. People on foot walk round them. **Test:** `comings-by-car`, `rival`
- **14.12 Off the curb.** Everybody who drives stays on the road, round the end of the island at the market and in sharp bends too. Only who stops at the curb or squeezes past something puts a wheel on the sidewalk. **Test:** `curbs`

## 15. Events and characters

- **15.1 Parking officer arrives.** Rides in by scooter about half a minute into the run, and gets off near the bay. **Test:** `town`
- **15.2 Parking tickets.** The officer writes one, with the pen between thumb and forefinger. The pad is in the left hand, the thumb on the sheet and the fingers curled under it, and no part of a hand goes through it. The officer then puts the ticket under the wiper of a parked car. **Test:** `town`, `ticket`
- **15.3 Officer moves on.** Once the player is close, the officer rides to the fountain square and writes tickets there. **Test:** `town`
- **15.4 Protest at the bank.** Eleven people with signs, flags, a banner and a megaphone. Some stand, others walk in a ring. **Test:** `rally`
- **15.5 Call and answer.** One calls through the megaphone and the others answer. The horn sets them off. **Test:** `rally`
- **15.6 Protesters return.** Whoever is hit gets up and goes back to their place. **Test:** `rally`
- **15.7 Prosecco toasts.** At three tables, glasses meet with a clink and everyone drinks. Not in rain or snow, or after the table is hit. **Test:** `toasts`
- **15.8 Church bell.** Strikes the hour once in a run, when the player comes within 40 metres: 12 at noon, 6 at sunrise and sunset, 10 at night. Fades with distance, silent from 40 metres. The bell swings in the tower. **Test:** `bells`
- **15.9 Railcar.** Waits at the station until the player is near, then leaves through the tunnel and comes back. **Test:** `station`
- **15.10 Train passengers.** They board through open doors, and new ones wait for the next train. **Test:** `station`
- **15.11 Guard.** Calls people to board, and whistles before the train leaves. **Test:** `station`
- **15.12 Road works.** A trench with barriers, a warning sign, sand, and two workers. Traffic squeezes past. **Test:** `town`
- **15.13 Scaffolding.** A house under repair beside the church, with three masons at work by day. **Test:** `bells`
- **15.14 Main street through the whole map.** Tarred from end to end, past the small western square and round the market. It leaves town on both sides and bends out of sight. **Test:** `town`
- **15.15 Western end closed.** Road works with barriers, a steamroller, cement pipes, piles of gravel and two workers by day. No car fits past. **Test:** `town`
- **15.16 Eastern end closed.** A town bus stands across the street with a car in its side. The drivers argue, a few people watch, nobody is hurt. No car fits past. **Test:** `town`
- **15.17 Monastery.** Past the road works, where the street bends away: an old church with a porch, a brick bell tower and the monks' house. **Test:** `town`
- **15.18 Wall fountain.** Above the bus at the eastern end: three niches between columns, a bowl with running water, a Latin tablet and pines behind it. In snow the water is frozen. **Test:** `town`
- **15.19 Commuters.** At sunrise people come out of their houses and walk to the station, at sunset they come out of it and walk home: 22 in the whole town, and none sets out with another closer than 10 meters. Briefcases, lunch tied up in a cloth, a suitcase now and then. Not in online matches. **Test:** `commuters`
- **15.20 Longer train.** At sunrise and sunset the train has two cars with more people in them, and about twice as many on the platform. In the evening it comes in when the player is near. **Test:** `commuters`
- **15.21 Goodbyes on the platform.** At sunrise two people with suitcases leave for the week. Somebody has come along with each of them, stays behind and looks after the train. **Test:** `commuters`

## 16. The town

- **16.1 Town plan.** Winding streets and ten squares, with houses filling the space between them. Nearly every street leads into another.
- **16.2 Hills.** The church and the upper town stand on hills. The ground, houses and people follow the slope.
- **16.3 Foot alleys.** Six narrow alleys where no other traffic goes. A small car fits.
- **16.4 Arch.** A room built across the street, with a vault to drive under.
- **16.5 Districts.** Main street, church hill, upper town, market and workshops each have their own style of house.
- **16.6 Houses.** Varied height, colour, wear, windows, shutters, balconies, pipes and house numbers.
- **16.7 Roofs.** Whole tiled roofs that meet at corners.
- **16.8 Courtyards.** 13 archways, some with a gate standing half open, and a yard behind. **Test:** `town`
- **16.9 Church.** Coloured glass windows that glow at night, carved saints and a bell tower.
- **16.10 Tax office, bank and theatre.** Three large buildings, each with a front of its own.
- **16.11 Station building.** Waiting room, ticket window, clock, platform and fence.
- **16.12 Shops.** 256 shops of 40 trades, each with a sign, a furnished room and someone at work: from cafés, bakers and butchers to gelaterias, post offices, pharmacies, tobacconists, dry goods, hardware, appliances, suits, toys, stationery, watchmakers, cobblers, bicycle workshops and upholsterers. Over many doors hangs a boot, a key, a clock or a cone. `tools/shops.js` finds the places. Workshops, the garage, the winery and the barbers among the shacks stand open, the others have glass fronts.
- **16.13 Opening doors.** People push doors open with a hand on the handle and pull them shut on the way out. Shop doors, house doors and the plank doors of the huts swing inwards, and people walk on into the dark hall behind. The brass knob and the iron knocker of a house door swing along with it. **Test:** `open-doors`
- **16.14 Market.** 16 stalls with eight kinds of goods under striped cloth, on the southern half of the square. The main street goes round it in a bow, and an island with trees, benches and stone posts lies between them.
- **16.15 Fountain.** Falling water, rings on the surface and reflections.
- **16.16 Trattoria tables.** Tables, chairs, guests and umbrellas outdoors.
- **16.17 Street furniture.** Benches, bins, pots, bicycles, carts, trees, flower beds, cats and workshop goods.
- **16.18 Washing lines.** Cloth hung across alleys and at windows, moving in the wind.
- **16.19 Flags.** Eight flags on wall poles that move in the wind.
- **16.20 Road markings.** Zebra crossings, stop lines, middle lines, a broken yellow line where the main street passes a square, and parking spaces. The paint is worn by tyres, flaked, faded, grimy, painted over or almost gone, most where the traffic really drives. Rain darkens it and snow covers it. **Test:** `road-markings`
- **16.21 Clear doorways.** Nothing stands in front of a door, gate, shop entrance or courtyard, and climbing plants stay off them. Every house has the same doors in every weather. **Test:** `doors`
- **16.22 Newspapers in the wind.** Sixteen lie in the streets. From about 14 km/h a passing car stirs them, and a fast one lifts them. They stay put in rain and are gone in snow. **Test:** `props`
- **16.23 Rich and poor quarters.** Up the hill in the north: fresh plaster, stone door frames, green shutters, flowers. In the south: crumbling plaster, bare brick, boarded windows, tangled wires, more washing. It changes house by house in between.
- **16.24 Shacks.** One floor high, along the southern edge: planks, sheet metal and patched walls under roofing sheets held down with stones.
- **16.25 Neglected streets.** In the south stones are missing from the road, and rubble, paper and scraps lie along the walls. The scored routes stay clear of the bare ground.
- **16.26 Tenements behind the shacks.** Worn blocks of three to seven floors stand in two rows behind the southern edge, uneven in height, with gaps, washing and a few lit windows at night.
- **16.27 Yards and footpaths.** The row of shacks opens into small yards with washing, and into footpaths that curl out of sight. Neither car gets into a footpath, and both always back out. **Test:** `alleys`
- **16.28 Shops of the poor quarter.** A friggitoria, an osteria and a shop for bread and pasta in ordinary house fronts, with hand-painted signs.
- **16.29 People of the poor quarter.** Four people live in the south and go to these shops and about their day there.
- **16.30 Coffee shops.** On the last bend before the church, Romazza sells roasted coffee, and Daggia next door coffee machines. **Test:** `doors`
- **16.31 Pork butcher.** In the winding alley, across from the bakery: hams, salami and sausages hang in the window over marble. **Test:** `doors`
- **16.32 Police, fire station and medical center.** The police beside the theatre with a car in front, the fire station on the market square with an engine behind its open gate and a tower for the hoses, and the medical center on the small square by the home parking spot. People go in and out. **Test:** `doors`
- **16.33 Garage in the upper town.** Where the way home turns down to the small square: a red car up on the lift behind an open shutter, a workbench and tools. **Test:** `doors`
- **16.34 Winery.** On the last street of the delivery, before the market: barrels, a grape press and straw bottles behind an open wooden gate, and a green branch over it. **Test:** `doors`
- **16.35 People at work in the shops.** The mechanic tightens a wheel, looks through the tool trolley and files a part, the smith heats iron and hammers it, the baker fetches loaves. Each of the 40 trades has a round of its own, with tools in hand. **Test:** `shop-workers`
- **16.36 Gas station.** On a plot of its own between the houses, on the south side of the main street west of the small square: a kiosk with an attendant and shelves of oil cans, a roof over the pumps for super and normal, a small one that mixes fuel for scooters, air and water, and a tall sign with the prices beside the main street. Cars fit through on both sides of the pumps, and hitting them stops the car. The lamps are on at night. **Test:** `gas-station`
- **16.37 Hydrants, mailboxes and phone booths.** 26 cast-iron hydrants along the streets, 16 red mailboxes with two slots on the walls, and 8 phone booths of metal and glass on the squares, lit at night. They stop a car, and people walk round them. **Test:** `street-services`
- **16.38 Tram.** Two-tone green trams of the kind built from 1927 on, with a driver, a conductor and people inside. Rails in cobbles, overhead wires on cables between the houses and on poles, and stops with signs. Lit at night. In replays of older drives the one in the west still backs away from the road works. **Test:** `tram`
- **16.39 Barbers.** Two in the better streets, on the way home past the church square and in the upper town: a striped pole, a chair of enamel and leather, marble, mirrors and cologne, and a barber in a white jacket who cuts hair. Two among the shacks: a kitchen chair, a broken mirror and a razor sharpened on a strap, open to the street. Each has a customer in the chair and one who waits. **Test:** `shop-workers`, `doors`
- **16.40 Football ground.** Among the shacks in the south, at the end of the street that runs down from the start: a pitch of bare earth behind a wire fence, with goals, a hut to change in and a chained gate that stops the car. By day eleven youths practice shots at goal, passes, a run round bricks and keeping the ball in the air, and a coach watches. At night it is empty. **Test:** `training-ground`
- **16.41 Lanes to the gas station.** A tarred lane in from the main street and one out to it, with worn edges, arrows, a line to stop at and a small sign each. **Test:** `gas-station`
- **16.42 Gas station workers.** One wipes the pumps, looks out for customers and chats at the counter, one sweeps. They dodge the car, fall when hit, and go back to work. **Test:** `gas-station`
- **16.43 Electric cables.** Overhead cables on irons with insulators, from house to house across the main street in several places, and on two wooden poles to the gas station. **Test:** `cables`
- **16.44 Electricians on a lift truck.** In front of the theatre a truck lifts two of them in a basket up to the cables over the main street, and a third works the levers. At night the arm is folded. **Test:** `lift-truck`
- **16.45 Schools and daycares.** An elementary school along the whole east side of the square with the bank, with a flag, a notice board, one door for boys and one for girls, and hopscotch in chalk in front (not in rain or snow). A middle school on the main street before the market. A nursery on the small western square and a kindergarten on the way home, with the children's drawings and paper flowers in the windows. Each has a warning sign for drivers, and all are dark at night. There are no children in the streets. **Test:** `doors`
- **16.46 Tram between station and market.** A second tram runs in a loop: from a stop on the station square up the street, with a stop halfway beside the houses, to a stop at the market, past the eastern traffic lights and back down the street beside the railway. It waits at red lights and for whoever is in its way, rings its bell before it leaves, and cars queue behind it while people get in and out. It runs at night too. **Test:** `tram-loop`
- **16.47 Board with the trains.** On the front of the station: where the next trains go and when, and at sunset where they come from. It changes with the time of day.
- **16.48 Customers in the shops.** In about a third of the shops somebody stands at the counter, waits, points at what they want and may hold a paper bag. Every café has one or two, and at sunrise four who have a small coffee or read the paper before work. From noon on two people sit at a table in each trattoria and two on the bench in the tavern. They are seen through the window and stay inside. **Test:** `shop-workers`
- **16.49 Open church.** By day both leaves of the church door stand open, with a red leather curtain behind them. Eight people who live near by go in once a day and come out after a while. **Test:** `town-rounds`
- **16.50 Tram tracks across town.** Rails in cobbles and an overhead wire along the whole main street. They join the tracks at the market to those at the road works in the west. **Test:** `tram-link`
- **16.51 A tram across town.** Number 2147 comes in from the west, stops before the road works, goes through them on rails that lie on bare sleepers, along the whole main street past the traffic lights, down to the station, up again to the market, and back the same way. It stops four times, and people get in and out. Cars keep to the sides of the street to make room, and whoever stands in its way backs off. At the switch by the market one tram waits for the other. Cars can't follow it through the road works. **Test:** `town-tram`

## 17. Weather and time of day

- **17.1 Four times of day.** Sunrise, noon, sunset and night, each with its own sun, sky and colours.
- **17.2 Night.** Stars, street lamps, lit windows, and lights on every car on the move.
- **17.3 Clear.** Dry stones, with clouds in the sky.
- **17.4 Fog.** A short view, damp stones and drifting mist low over the ground, lit warm near street lamps. Not on Low graphics. **Test:** `misty-air`
- **17.5 Rain.** Falling drops, rings where they land, wet streets and water in every pothole.
- **17.6 Snow.** Falling flakes, white ground and frozen puddles.
- **17.7 Wind.** Leaves, washing and flags move in gusts, stronger in rain and snow.
- **17.8 Puddles.** Nine potholes hold water in dry weather too, with ripples when a wheel goes through.
- **17.9 Splashes.** Wheels of all cars throw up water and mist.
- **17.10 Closing time.** At night shops and workshops are dark and empty, with shutters down or a "CHIUSO" plate, and nobody sells at the market. The trattoria, the osteria, the bars, the gelaterias, police, fire station, medical center and gas station stay open. **Test:** `night`

## 18. Picture

- **18.1 Gloss and reflections.** Paint has a clear coat: it, chrome and car windows mirror a painted street that fits the time of day and weather, with bright bands that slide over the car as it or the camera moves. Light also slides over house and shop windows.
- **18.2 Sun glints.** Bright points on cars that stand in the light.
- **18.3 Glow.** A soft shine around headlights, tail lights, traffic lights and other bright spots.
- **18.4 Reflections on wet stones.** Street lamps, traffic lights and the player's tail lights draw streaks.
- **18.5 Shadows.** From the sun, plus soft dark patches under cars, people and things.
- **18.6 Light in narrow streets.** Alleys, corners and the arch are darker, with warm light off the walls.
- **18.7 Textured surfaces.** Cobbles, tar, plaster, wood, stone, metal and cloth, with wear, dirt and cracks.
- **18.8 Plants.** Climbing plants, trees and flowers made of drawn leaves.
- **18.9 Film look.** Faded, slightly yellow colours, fine grain and darker edges.
- **18.10 Graphics setting.** Auto, Low, Medium and High change sharpness, shadows, surface detail and film look.
- **18.11 Auto graphics.** Lowers the sharpness, then the detail, when the device is too slow.
- **18.12 Drawing only what is visible.** Whatever is hidden behind houses is not drawn, to save work.
- **18.13 Light beams.** At night in fog and rain, headlights and street lamps throw soft cones of light into the air. Not on Low graphics. **Test:** `misty-air`
- **18.14 Trees.** Planes with patches of pale bark, holm oaks, umbrella pines and cypresses. Each grows its own trunk, boughs and twigs, the wind moves the leaves, and the sun shines through them. Two cypresses stand in front of the church; more rise behind the houses, together with pines. **Test:** `trees`

## 19. Sound

- **19.1 Engine.** Recordings of real cars at ten speeds, blended by engine speed and pedal. **Test:** `motor`
- **19.2 Engine from inside.** More muffled from the driver's seat.
- **19.3 Tyre squeal.** Louder and higher the more the tyres slide.
- **19.4 Road noise.** Changes with speed and surface.
- **19.5 Potholes and caps.** A dull thump on the side of the wheel that hit.
- **19.6 Puddle splash.** A soft swell of water.
- **19.7 Crash sounds.** Louder for harder hits.
- **19.8 Recorded horns.** Different for each kind of vehicle. Bicycles ring a bell.
- **19.9 Voices on foot.** Quiet recorded phrases, words and sounds in the local language that fit the moment and the person. Frightened by the car, people cry out without words, seldom and low. Chats, greetings and remarks are very quiet, fade with the distance to the car and are silent from 10 metres. **Test:** `voices`
- **19.10 Drivers' voices.** Louder shouts from other cars.
- **19.11 Sound with a place.** Voices, horns, bells and the train come from their direction, fade with distance and echo.
- **19.12 Train and station sounds.** Diesel engine, rail joints, whistle and train horn.
- **19.13 Echo of the street.** Voices bounce off the houses: more in an alley than on a square, more from far away. A house in between muffles them. **Test:** `voices`
- **19.14 Voices from inside the car.** Softer through the open window, dull when it is shut in rain and snow.
- **19.15 City in the background.** A soft, even hum like a distant highway, and when it rains, soft recorded rain with single drops in the street. From the driver's seat it is drops on the roof, and the street is dull behind the shut windows. **Test:** `ambience`
- **19.16 More background sounds, switched off.** Swifts, crickets, dogs, market, bars, workshops and fountain can be added one by one with `SWITCHED_ON` in `js/sound/ambience.js`. **Test:** `ambience`
- **19.17 Tram sounds.** Motors that hum higher with speed, wheels on the rails, and the bell before it leaves and when it comes.

## 20. Start screen and loading

- **20.1 Setup choices.** Car, time of day and weather on the start screen, graphics in Settings, with short notes. All are remembered. **Test:** `page`
- **20.2 First loading screen.** Shows how much has loaded, in percent.
- **20.3 Loading bar.** A bar while the street is rebuilt. The page keeps responding.
- **20.4 Changing your mind.** Another choice, or Drive, can be pressed while it loads.
- **20.5 Version number.** At the end of Settings.
- **20.6 Always the newest version.** The website checks for a newer version on the start screen and reloads by itself.
- **20.7 Credits.** Names and licenses for the car model and voices, in Settings. **Test:** `page`
- **20.8 Settings.** A button on the start screen opens graphics, the FPS counter, the credits and the version. **Test:** `page`
- **20.9 Changelog.** A button on the start screen opens what is new in each version, the newest first. **Test:** `page`

## 21. Shared top 10

- **21.1 Top 10 screen.** Name, time and score for the best ten, one list per job. Opened from the start screen. **Test:** `server`
- **21.2 Posting a score.** A nickname box on the result card. The nickname is remembered. **Test:** `server`
- **21.3 Place in the list.** After posting, the player's place is shown and their row is highlighted. **Test:** `server`
- **21.4 One line per nickname.** Each nickname keeps its own best run. Another nickname on the same device gets a line of its own. Equal scores are ordered by time. **Test:** `server`
- **21.5 Nickname check.** 2 to 16 characters, no rude words. **Test:** `server`
- **21.6 Result check.** A signed start time, and points that have to fit the driving time and the job. **Test:** `server`
- **21.7 Robot check.** Cloudflare Turnstile, shown only when needed. **Test:** `server`
- **21.8 Limit on tries.** Too many requests in a minute are refused. **Test:** `server`
- **21.9 Clear error messages.** Says what went wrong, so the player can try again.
- **21.10 Hidden without the service.** Copies of the game on other addresses do not show the top 10.
- **21.11 Unsaved score.** Leaving the result with a top 10 score that is not saved opens a question with the nickname box, "Save" and "Leave without saving". **Test:** `unsaved-score`
- **21.12 Replays in the top 10.** A play button in a row shows that drive, with its own weather and time of day. Scores without a recording, or from streets that have changed since, have none. **Test:** `top-ten-replays`, `server`
- **21.13 Device icons.** A phone, tablet or computer next to the name, by the controls that were used most in the drive. **Test:** `top-ten-replays`, `server`

## 22. Behind the scenes

- **22.1 Automatic tests.** `sh test/all.sh` checks driving, crashes, people, traffic and events. Every car drives its route in every weather.
- **22.2 Automatic publishing.** Each change on `main` goes to the website, with a second try if that fails.
- **22.3 Automatic releases.** Release notes in `CHANGELOG.md` become a GitHub release. The badge and the latest updates in the README are kept current.
- **22.4 Town builder.** `tools/blocks.js` cuts the houses out of a street plan written by hand.
- **22.5 Map picture.** `tools/map.js` draws the README map from the game's data.
- **22.6 Zip package.** `tools/package.sh` packs the game for any web host.
- **22.7 Model, texture and sound tools.** Scripts in `tools/` that made the cars, people, surfaces, engines, horns, bells and voices.
- **22.8 Town in numbers.** `tools/stats.js` counts shops, homes, streets, people, cars and more, and writes the tables in `docs/STATS.md`.
- **22.9 Replays of older drives.** A drive is shown again with the traffic, people, grip and houses that the town had when it was recorded, so replays in the top 10 still fit after the town has changed. **Test:** `recording`, `gas-station`, `mail-vans`

## 23. Multiplayer

- **23.1 Multiplayer button.** Waits for another real person who taps it, then both drive at the same time. **Test:** `match`, `two-phones`
- **23.2 Invite a friend.** A link that opens the match for whoever gets it. The one who sent it may switch to another app meanwhile. **Test:** `match`, `two-phones`
- **23.3 Same round for both.** The same small car, street, weather, time of day and green light. Weather and time of day are left to chance. Nobody can leave before green. **Test:** `match`, `two-phones`
- **23.4 The other car.** Blue, beside yours at the light, with its steering, brake lights, horn and hand gestures. It fades where the two overlap, because they pass through each other. **Test:** `rival`
- **23.5 One town on two phones.** People, drivers and loose things react to both cars and are in the same place on both phones, also after somebody or something was hit. The phone whose car is nearest decides. **Test:** `rival`, `two-phones`
- **23.6 Distance to the opponent.** In the bar at the top, and a second arrow on the map. The match goes on while the map is open. **Test:** `two-phones`
- **23.7 First in the bay wins.** The whole car has to be inside the lines before P counts. In a photo finish the shorter time wins. **Test:** `match`, `two-phones`
- **23.8 Lost connections.** A phone can come back within about eight seconds; after that the other player wins. Leaving gives up the match. **Test:** `match`
- **23.9 Play again.** Another round in another town, if both want to. **Test:** `match`, `two-phones`
- **23.10 Hidden without the service.** Copies of the game on other addresses do not show the button.
