# Sound sources

`it-drivers.mp3` and `it-people.mp3` are short recordings of real people, one after the other. The `.json` beside each says where
every piece starts and when it is used. Two free collections:

- Words ("Attento!", "Piano!", "Ciao"): [Multilingual Spoken Words Corpus](https://mlcommons.org/en/multilingual-spoken-words) by
  Mazumder et al., MLCommons (2021), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), from Mozilla Common Voice
  recordings by volunteers.
- Sounds without words (a gasp, an "oh", a grumble, a laugh): [EmoGator](https://github.com/fredbuhl/emogator) by Fred Buhl,
  [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

Changes: cut to the word or sound and brought to one loudness. Built with `tools/voices.py`. The credits are on the start screen.
Do not try to find out who the speakers are. For another city, make files with its language and set `tongue` in `js/city.js`.

`bumps.mp3` is a wheel dropping into a hole, mixed by `tools/bumps.py` from two free recordings, both public domain (CC0), no
credit needed: "impactSoft_heavy" from [Impact Sounds](https://kenney.nl/assets/impact-sounds) by Kenney, and "Big Thump" (saved as
`toolbox.wav`) from Toolbox Rummaging by [Ben Burnes](https://abstractionmusic.com).

Everything else is generated while you play, see `js/sound.js`.
