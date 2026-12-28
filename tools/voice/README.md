# The narrator

Every lesson, lecture and GPT quest video is read by one deep, relaxed computer voice.

- **Model:** [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) by Kyutai, weights under CC BY 4.0, run with [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx).
- **Voice:** it follows `reference.wav`, which is itself a computer voice (Supertonic). It isn't a recording of a person.

Files:

- `jobs.json`: the words to read
- `lex7.py`: how to say technical words and numbers
- `render7.py`: makes the recordings. It listens to each piece with Whisper, and reads it again if words are missing
- `times.py`: writes `content/voice/times.js`

To record again, change `jobs.json` or `lex7.py` and push to the `voice` branch. GitHub records everything and puts the files on the `voice-output` branch.

`jobs.json` holds every lesson. `jobs-now.json` holds the ones to record on the next push, shared between the machines listed in `.github/workflows/voice.yaml`.
