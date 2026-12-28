# Tutor dataset and eval set (Track B shared reference)

**The English set is a placeholder.** The tutor's first language is still an open decision. Everything here is
language-agnostic; when you pick a language, add `starter_<lang>.jsonl` in the same format and split it the same way.

## Files

| File | What |
|---|---|
| `starter_en.jsonl` | 123 hand-written English examples: 87 with errors, 36 correct (CC0, see `LICENSES.md`) |
| `train_en.jsonl` / `eval_en.jsonl` | The fixed split: 81 train, 42 held-out eval (30 with errors, 12 correct). **Never train on eval.** |
| `gec.py` | Tokeniser, edit extraction, record validation |
| `score.py` | Exact match, fixed / left-unchanged rates, edit-level P / R / F0.5, per-tag recall |
| `split.py` | Deterministic split (seed 20261223) and `SHA256SUMS` |
| `SHA256SUMS` | Checksums; `sha256sum -c SHA256SUMS` must pass before you report a number |

## Record format (one JSON object per line)

```json
{"id": "en-e002", "lang": "en", "source": "I have seen him yesterday.", "target": "I saw him yesterday.",
 "tags": ["VERB:TENSE"], "explanation": "A finished past time like 'yesterday' needs the past simple, not the present perfect.",
 "origin": "hand-written", "licence": "CC0-1.0"}
```

- `source`: the learner's sentence. `target`: the corrected sentence; equal to `source` when it is already correct (then `tags` is `[]`).
- `tags`: one tag per edit, in sentence order. Edits are what `gec.edits(source, target)` finds; `validate()` refuses a record whose tag count differs. Tag set in `gec.TAGS` (DET, PREP, VERB:TENSE, VERB:SVA, VERB:FORM, NOUN:NUM, PRON, AGR, CASE, ADJ, SPELL, ORTH, PUNCT, WO, WORD, OTHER); AGR and CASE exist for languages with gender and case.
- Optional: `alt_targets` (other equally right corrections; the scorer uses the best-matching one), `tok: "char"` for languages written without spaces, `level` (e.g. "A2").
- `origin`: `hand-written`, `generated-checked` (model-generated, checked by you) or the corpus name. `licence`: SPDX id.

## Scoring

```
python score.py eval_en.jsonl my_preds.jsonl      # my_preds: {"id": ..., "prediction": ...} per line
```

Copying the source unchanged scores: exact match 28.6%, fixed 0%, left unchanged 100%, F0.5 0.000. That is the floor.
The gold targets score 100% and F0.5 1.000. Your base model's numbers go between, and are the baseline for every later change.

Edits come from a difflib alignment of tokens, not ERRANT's linguistic alignment: a word-order fix counts as a
delete plus an insert, and adjacent changes can merge into one edit. So these numbers are only comparable with
other runs of this scorer on this eval file, not with published BEA-2019 or CoNLL-2014 results.

## Rules for adding data

1. Write or collect examples, run `python -c "from gec import *; [validate(r) for r in read_jsonl('starter_xx.jsonl')]"`.
2. Run `python split.py starter_xx.jsonl` once, commit the split and `SHA256SUMS`, and never re-split after you have reported a number: change the eval set only as a new, versioned file.
3. Your own extra training data must not contain any eval `source` or `target` (the tdata notebook checks this).
