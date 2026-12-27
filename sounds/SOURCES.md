# Sound sources

`it-drivers.mp3`: short Italian words called out in the street, from the
[Multilingual Spoken Words Corpus](https://mlcommons.org/en/multilingual-spoken-words) by Mazumder et al., MLCommons (2021),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), made from Mozilla Common Voice recordings by volunteers.
Changes: cut to the word, pitch raised, pressed louder. Built with `tools/voices.py`. The credit is on the start screen.
Do not try to find out who the speakers are.

`it-people.mp3`: what people on foot say ("Ehi!", "Ooh!", "Aspetta!", "Oddio!", "Mamma mia!", "Ma dai!", "Fermo!", "Che fai?").
Spoken by the [Kokoro](https://github.com/hexgrad/kokoro) speech model (Apache 2.0) through
[kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Built with `tools/expressions.py`; for another city, add its
language there and set `tongue` in `js/city.js`.

Everything else is generated while you play, see `js/sound.js`.
