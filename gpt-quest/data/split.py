"""Split a dataset file into a fixed train set and a held-out eval set, and write SHA256SUMS.

usage: python split.py starter_en.jsonl            write train_en.jsonl, eval_en.jsonl, SHA256SUMS
       python split.py starter_en.jsonl --check    re-split in memory and stop if anything differs from disk

The split is deterministic: groups are sorted, then shuffled with random.Random(SEED). Records that share a
sentence (an error record whose target is another record's correct sentence) form one group and always land
on the same side, so the model never trains on the exact answer to an eval item.
"""
import hashlib, json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gec import norm, read_jsonl, validate

SEED = 20261223
EVAL_ERRORS, EVAL_CORRECT = 30, 12      # held-out sizes for the starter set
HERE = os.path.dirname(os.path.abspath(__file__))
SUMMED = ['gec.py', 'score.py', 'split.py']


def split(recs):
    for r in recs: validate(r)
    groups = {}
    for r in recs: groups.setdefault(norm(r['target']), []).append(r)
    keys = sorted(groups)
    random.Random(SEED).shuffle(keys)
    ev, tr, ne, nc = [], [], 0, 0
    for k in keys:
        g = groups[k]
        e = sum(norm(r['source']) != norm(r['target']) for r in g); c = len(g) - e
        if ne + e <= EVAL_ERRORS and nc + c <= EVAL_CORRECT and (ne < EVAL_ERRORS or nc < EVAL_CORRECT):
            ev += g; ne += e; nc += c
        else:
            tr += g
    order = {r['id']: i for i, r in enumerate(recs)}
    return sorted(tr, key=lambda r: order[r['id']]), sorted(ev, key=lambda r: order[r['id']]), ne, nc


def dump(recs):
    return ''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in recs).encode('utf-8')


def main():
    src = sys.argv[1]; check = '--check' in sys.argv
    stem = os.path.basename(src).replace('starter_', '').replace('.jsonl', '')
    tr, ev, ne, nc = split(read_jsonl(os.path.join(HERE, os.path.basename(src))))
    if ne != EVAL_ERRORS or nc != EVAL_CORRECT: sys.exit(f'eval split came out {ne} errors + {nc} correct, wanted {EVAL_ERRORS} + {EVAL_CORRECT}')
    files = {f'train_{stem}.jsonl': dump(tr), f'eval_{stem}.jsonl': dump(ev)}
    if check:
        for name, data in files.items():
            if open(os.path.join(HERE, name), 'rb').read() != data: sys.exit(f'{name} differs from a fresh split')
    else:
        for name, data in files.items(): open(os.path.join(HERE, name), 'wb').write(data)
    names = sorted(set([os.path.basename(src)] + list(files) + SUMMED))
    sums = ''.join(f'{hashlib.sha256(open(os.path.join(HERE, n), "rb").read()).hexdigest()}  {n}\n' for n in names)
    if check:
        if open(os.path.join(HERE, 'SHA256SUMS')).read() != sums: sys.exit('SHA256SUMS does not match the files')
        print('split and checksums match')
    else:
        open(os.path.join(HERE, 'SHA256SUMS'), 'w').write(sums)
        print(f'train {len(tr)}  eval {len(ev)} ({ne} with errors, {nc} correct)'); print(sums, end='')


if __name__ == '__main__':
    main()
