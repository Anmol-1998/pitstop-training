"""Score tutor corrections against the shared eval set.

usage: python score.py GOLD.jsonl PRED.jsonl [--json OUT.json]
  GOLD: records in the dataset format (see README.md). PRED: one {"id": ..., "prediction": "..."} per line.
  Every gold id needs exactly one prediction; extra or missing ids stop the run.

Numbers reported
  exact match        prediction equals the target (or an alt_target) after whitespace/Unicode normalisation
  fixed              exact match on sentences that contain an error
  left unchanged     sentences without errors that the model did not change (over-correction check)
  P / R / F0.5       edit level, in the style of ERRANT/M2: an edit is (start, end, replacement) over source
                     tokens; a hypothesis edit counts only if the reference has the same edit. F0.5 weighs
                     precision twice as much as recall, because a wrong "correction" teaches a learner
                     something false. With several references the one giving the best running F0.5 is used.
  per-tag recall     share of reference edits of each tag that the prediction reproduced (primary target)
Edits come from a difflib alignment, not ERRANT's, so do not compare these numbers with published GEC results.
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gec import edits, norm, read_jsonl, validate

BETA = 0.5


def prf(tp, fp, fn, beta=BETA):
    p = tp / (tp + fp) if tp + fp else 1.0
    r = tp / (tp + fn) if tp + fn else 1.0
    b2 = beta * beta
    f = (1 + b2) * p * r / (b2 * p + r) if p + r else 0.0
    return p, r, f


def score(gold, pred):
    """gold: list of records; pred: dict id -> prediction string. Returns a dict of results."""
    ids = [g['id'] for g in gold]
    if len(set(ids)) != len(ids): raise ValueError('duplicate ids in gold')
    missing = [i for i in ids if i not in pred]
    extra = sorted(set(pred) - set(ids))
    if missing or extra: raise ValueError(f'prediction ids do not match gold: missing {missing[:5]}{"…" if len(missing) > 5 else ""}, extra {extra[:5]}')
    TP = FP = FN = 0
    em = err_n = err_fixed = ok_n = ok_kept = 0
    tag_hit, tag_all, rows = {}, {}, []
    for g in gold:
        validate(g)
        mode = g.get('tok', 'word')
        src, p = g['source'], pred[g['id']]
        if not isinstance(p, str): raise ValueError(f'{g["id"]}: prediction must be a string, got {type(p).__name__}')
        refs = [g['target']] + g.get('alt_targets', [])
        H = set(edits(src, p, mode))
        best = None
        for k, ref in enumerate(refs):
            R = set(edits(src, ref, mode))
            tp, fp, fn = len(H & R), len(H - R), len(R - H)
            key = (prf(TP + tp, FP + fp, FN + fn)[2], tp, -fp, -fn)
            if best is None or key > best[0]: best = (key, tp, fp, fn, k)
        _, tp, fp, fn, k = best
        TP, FP, FN = TP + tp, FP + fp, FN + fn
        hit = any(norm(p) == norm(r) for r in refs)
        em += hit
        has_err = norm(g['source']) != norm(g['target'])
        if has_err:
            err_n += 1; err_fixed += hit
        else:
            ok_n += 1; ok_kept += norm(p) == norm(src)
        for e, t in zip(edits(src, g['target'], mode), g['tags']):
            tag_all[t] = tag_all.get(t, 0) + 1
            tag_hit[t] = tag_hit.get(t, 0) + (e in H)
        rows.append({'id': g['id'], 'exact': hit, 'tp': tp, 'fp': fp, 'fn': fn, 'ref': k})
    P, R, F = prf(TP, FP, FN)
    n = len(gold)
    return {'n': n, 'exact_match': em / n, 'fixed': err_fixed / err_n if err_n else None, 'n_with_errors': err_n,
            'left_unchanged': ok_kept / ok_n if ok_n else None, 'n_correct': ok_n,
            'tp': TP, 'fp': FP, 'fn': FN, 'precision': P, 'recall': R, 'f0.5': F,
            'per_tag_recall': {t: [tag_hit[t], tag_all[t]] for t in sorted(tag_all)}, 'rows': rows}


def report(r):
    pct = lambda x: '—' if x is None else f'{100 * x:.1f}%'
    out = [f'sentences        {r["n"]}  ({r["n_with_errors"]} with errors, {r["n_correct"]} correct)',
           f'exact match      {pct(r["exact_match"])}',
           f'fixed            {pct(r["fixed"])}   (errors corrected exactly)',
           f'left unchanged   {pct(r["left_unchanged"])}   (correct sentences not touched)',
           f'edits            TP {r["tp"]}  FP {r["fp"]}  FN {r["fn"]}',
           f'P / R / F0.5     {r["precision"]:.3f} / {r["recall"]:.3f} / {r["f0.5"]:.3f}',
           'per-tag recall   ' + '  '.join(f'{t} {h}/{a}' for t, (h, a) in r['per_tag_recall'].items())]
    return '\n'.join(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('gold'); ap.add_argument('pred'); ap.add_argument('--json')
    a = ap.parse_args()
    gold = read_jsonl(a.gold)
    pred = {}
    for rec in read_jsonl(a.pred):
        if rec['id'] in pred: sys.exit(f'duplicate prediction for {rec["id"]}')
        pred[rec['id']] = rec['prediction']
    r = score(gold, pred)
    print(report(r))
    if a.json: json.dump(r, open(a.json, 'w'), indent=1)


if __name__ == '__main__':
    main()
