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

`window-women.json` and `../textures/window-women.webp`: the four women at the windows, made with
`tools/window-women.mjs` from the same body, shape targets, skin, eyelashes, brows and clothes (all CC0). Their hair and make-up are own
work, drawn in code (`tools/hairstyles.mjs`). Photos of Italian women of the 1960s served as a reference for the style only: nobody is
portrayed and no picture was used.

`driver-arms.json` and `../textures/driver-arms.webp`: the arms and hands of the two drivers, made with `tools/driver-arms.mjs` from
the same body, shape targets, skins and skeleton (all CC0).

## Own work

- `saloon.json`: the family saloon, sculpted in code by `tools/saloon.py` (with `tools/sculpt.py`). Not based on any downloaded model.
- `truck.json`: the three-wheeled pickup, sculpted in code by `tools/truck.py` (with `tools/sculpt.py`). Not based on any downloaded model.
- `scooter.json`: the scooters, sculpted in code by `tools/scooter.py`.

The tools write `.bin` files; `tools/pack.py` turns them into the `.json` files the game loads.
