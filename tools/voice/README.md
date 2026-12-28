# The narrator

Every lesson is read by one deep, calm voice: `am_onyx` from [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), an open speech model (Apache 2.0). It is a computer voice, not a recording of a person.

- `jobs.json`: the words to read, lesson by lesson
- `lex.py`: how to say technical words
- `render.py`: makes the recordings
- `check.py`: listens to each recording with Whisper and scores how much of the script it heard

To record again, change `jobs.json` or `lex.py` and push to the `voice` branch. GitHub records everything and puts the files on the `voice-output` branch.
