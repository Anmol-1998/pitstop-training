# Licences of the tutor data

Checked on 2026-12-23 against each source's own licence text (quoted below). Nothing from the corpora in the
second table is copied into this folder.

## In this folder

| File | Origin | Licence |
|---|---|---|
| `starter_en.jsonl`, `train_en.jsonl`, `eval_en.jsonl` | Hand-written for this course (123 sentences: 87 with one or more errors, 36 correct). No corpus text. | CC0-1.0 (public domain dedication) |
| `gec.py`, `score.py`, `split.py` | Written for this course | CC0-1.0 |

## Corpora you may download yourself (not included)

| Corpus | Licence (from the source) | What it allows | Where checked |
|---|---|---|---|
| **JFLEG** (fluency-corrected learner English: dev 754 + test 747 sentences, 4 references each) | CC BY-NC-SA 4.0 | Use, change and share with attribution, **non-commercial only**, derivatives under the same licence. Fine for personal study; not for a tutor you sell. | `README.md` of github.com/keisks/jfleg; Hugging Face `jhu-clsp/jfleg` card tag `cc-by-nc-sa-4.0` |
| **W&I** (Cambridge English Write & Improve, BEA-2019) | "Cambridge English Write & Improve (CEWI) Dataset Licence Agreement" | Non-exclusive, non-transferable right for **non-commercial research and educational purposes**. Clause 4: no use "for or as part of a product or service which is sold, offered for sale, licensed, leased or rented". Excerpts under 100 words may be published. Cite Yannakoudakis et al. 2018. | `licence.wi.txt` inside `wi+locness_v2.1.bea19.tar.gz` from cl.cam.ac.uk/research/nl/bea2019st/ |
| **LOCNESS** (native essays, ships with W&I) | "LOCNESS Dataset Licence Agreement" | **Non-commercial only**; **no part may be given to a third party** without authorisation from CECL (UCLouvain); use limited to the licensee and close collaborators; credit CECL in publications. | `license.locness.txt` in the same archive |
| **FCE** (Cambridge Learner Corpus subset, 1,244 exam scripts) | "CLC FCE Dataset Licence Agreement" | Same terms as W&I: non-commercial research and education, excerpts under 100 words. Cite Yannakoudakis et al. 2011. | `licence.txt` inside `fce_v2.1.bea19.tar.gz` |
| **BEA-2019 shared task** (the package of FCE, Lang-8, NUCLE, W&I+LOCNESS) | Per corpus | The task page: "All corpora are subject to similar licences and may only be used for non-commercial purposes." Lang-8 and NUCLE need a request form. | cl.cam.ac.uk/research/nl/bea2019st/ |
| **cLang-8** (English 2.37M, German, Russian pairs) | CC BY-NC-SA 4.0 | "distributed for research and educational purposes only". Targets only; the source sentences come from the NAIST Lang-8 corpus, which you request separately under its own terms. | `README.md` of github.com/google-research-datasets/clang8 |
| **Tatoeba** (sentences in many languages, not error-annotated) | CC BY 2.0 FR by default; a sentence can carry another licence (e.g. CC0), shown per sentence | Commercial use, changes and sharing allowed **with attribution** (author name). Useful for correct sentences in your language. | tatoeba.org/en/terms_of_use, section 6.2 |
| **CoEdIT** (`grammarly/coedit`, instruction-style edits incl. GEC) | Card says Apache-2.0 | As tagged, permissive. Not verified here: where its GEC rows come from, and whether upstream terms carry over. Check before reuse. | Hugging Face card tag `license:apache-2.0` |
| **ERRANT** (the toolkit, not data) | MIT | Free use including commercial. | github.com/chrisjbryant/errant `LICENSE.md` |

## What this means for the tutor

- Learning and private experiments: all of the above can be used, under each licence's attribution terms.
- Anything sold, licensed or offered as a paid service: JFLEG, W&I, LOCNESS, FCE, cLang-8 and Lang-8 are out,
  and so is a model trained on them if the licence covers derived information (W&I and FCE clause 4 does).
  Use your own writing, Tatoeba (with attribution), and data you generate and check yourself.
- Never redistribute LOCNESS text at all, even non-commercially.
