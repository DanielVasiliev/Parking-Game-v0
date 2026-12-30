# Model sources

| File | Original | Author | License |
| --- | --- | --- | --- |
| fiat500.json | [Fiat 500 - 1970 Model](https://sketchfab.com/3d-models/fiat-500-1970-model-213cd126fcd744809fb7996eb88366f5) | [Parsa Farvadian](https://sketchfab.com/parsafarvadian) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Changes to `fiat500.json`: far fewer triangles, badges and small hidden parts removed, plain tyres, own paint
and scale. A rear bench, side panels, shelf and roof lining were
added with `tools/cabins.py`, own work. Made with `tools/cars.mjs` from the unmodified copy in https://github.com/colossoi/tinyporto
(`assets/vehicles/fiat-500/source`). The author must be credited: the start screen does that.
The maker's name and shape belong to the maker, who has nothing to do with this game.

`people.json` and `../textures/people.webp`: eight people made with `tools/people.mjs` from the
[MakeHuman](https://github.com/makehumancommunity) base body, shape targets, skins, hair and clothes, all CC0
(public domain). Copies used: https://github.com/NastyFFM/HumanGenWeb (`data`) and
https://github.com/ffunch/vrm-avatar-maker (`web/assets`: dresses, shoes and hair by MRT (Toigo), CC0).
CC0 asks for no credit; thanks all the same.

## Own work

- `saloon.json`: the family saloon, sculpted in code by `tools/saloon.py` (with `tools/sculpt.py`). Not based on any downloaded model.
- `truck.json`: the three-wheeled pickup, sculpted in code by `tools/truck.py` (with `tools/sculpt.py`). Not based on any downloaded model.
- `scooter.json`: the scooters, sculpted in code by `tools/scooter.py`.

The tools write `.bin` files; `tools/pack.py` turns them into the `.json` files the game loads.
