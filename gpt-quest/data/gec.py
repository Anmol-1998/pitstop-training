"""Shared helpers for the tutor correction dataset: tokenising, edit extraction, validation.

Language-agnostic on purpose. Tokens are runs of letters/digits/marks or single punctuation characters
(regex \\w+ in Unicode mode), which works for languages written with spaces between words. For languages
written without spaces (Chinese, Japanese, Thai) set "tok": "char" on the record and every non-space
character is one token.

Edits are found by aligning source and target tokens with difflib. ERRANT does the same job with
linguistic rules (lemmas, POS tags, merging), so scores from this aligner are NOT comparable with
published BEA-2019/CoNLL numbers. They are comparable with each other, which is what the course needs.
"""
import difflib, json, re, unicodedata

TAGS = {
    'DET': 'article or determiner (a/the/this; gendered articles)',
    'PREP': 'preposition or postposition',
    'VERB:TENSE': 'tense or aspect',
    'VERB:SVA': 'subject-verb agreement',
    'VERB:FORM': 'verb form (infinitive, participle, gerund)',
    'NOUN:NUM': 'singular/plural noun',
    'PRON': 'pronoun',
    'AGR': 'other agreement (adjective/noun gender, number)',
    'CASE': 'grammatical case',
    'ADJ': 'adjective or adverb form, comparison',
    'SPELL': 'spelling',
    'ORTH': 'capitalisation or spacing',
    'PUNCT': 'punctuation',
    'WO': 'word order',
    'WORD': 'wrong word choice (lexical)',
    'OTHER': 'anything else',
}
FIELDS = ('id', 'lang', 'source', 'target', 'tags', 'explanation', 'origin', 'licence')
TOKEN = re.compile(r'\w+|[^\w\s]', re.UNICODE)


def norm(s):
    return ' '.join(unicodedata.normalize('NFC', s).split())


def tokens(s, mode='word'):
    s = norm(s)
    return [c for c in s if not c.isspace()] if mode == 'char' else TOKEN.findall(s)


def edits(src, tgt, mode='word'):
    """Edits that turn src into tgt: list of (start, end, replacement) over source token indices."""
    a, b = tokens(src, mode), tokens(tgt, mode)
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    return [(i1, i2, ' '.join(b[j1:j2])) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != 'equal']


def op(e):
    i1, i2, rep = e
    return 'M' if i1 == i2 else 'U' if not rep else 'R'


def read_jsonl(path):
    out = []
    with open(path, encoding='utf-8') as f:
        for n, line in enumerate(f, 1):
            if line.strip():
                try: out.append(json.loads(line))
                except json.JSONDecodeError as e: raise ValueError(f'{path}:{n}: not valid JSON: {e}') from e
    return out


def validate(rec):
    """Raise ValueError if a record breaks the schema. Returns its edits."""
    rid = rec.get('id', '?')
    miss = [k for k in FIELDS if k not in rec]
    if miss: raise ValueError(f'{rid}: missing fields {miss}')
    if not isinstance(rec['tags'], list): raise ValueError(f'{rid}: tags must be a list')
    bad = [t for t in rec['tags'] if t not in TAGS]
    if bad: raise ValueError(f'{rid}: unknown tags {bad}; allowed: {sorted(TAGS)}')
    mode = rec.get('tok', 'word')
    es = edits(rec['source'], rec['target'], mode)
    if len(es) != len(rec['tags']):
        raise ValueError(f'{rid}: {len(es)} edits found {es} but {len(rec["tags"])} tags {rec["tags"]}: one tag per edit, in order')
    for alt in rec.get('alt_targets', []):
        if norm(alt) == norm(rec['target']): raise ValueError(f'{rid}: alt_targets repeats target')
    if not rec['explanation'].strip(): raise ValueError(f'{rid}: empty explanation')
    return es
