"""Checks that the guides name real files and functions, so they cannot go out of date unseen.

Run from anywhere: python3 docs/check_guides.py
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GUIDES = ["AGENTS.md", "docs/FIND-YOUR-WAY.md", "docs/DEBUGGING.md"]
CODE = (".go", ".java", ".py", ".js", ".html", ".sql")
FILE = re.compile(r"[\w.*/-]+\.(?:go|java|py|js|css|html|sql|sh|md|ya?ml|json|toml|xml|csv|properties)|[\w.-]+(?:/[\w.-]+)*/")
LINK = re.compile(r"\]\(([^)\s]+)\)")


def problems():
    listed = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split("\n")
    files = {f for f in listed if f and (ROOT / f).exists()}
    names = {Path(f).name for f in files}
    code = "\n".join((ROOT / f).read_text(errors="replace") for f in files if f.endswith(CODE) and Path(f).name != "check_guides.py")
    for guide in GUIDES:
        text = (ROOT / guide).read_text()
        for target in LINK.findall(text):
            path = target.split("#")[0]
            if "://" not in target and path and not (ROOT / guide).parent.joinpath(path).exists():
                yield f"{guide}: the link {target} leads nowhere"
        # Commands are in fenced blocks and are examples, so only the text is checked.
        for word in re.findall(r"`([^`\n]+)`", re.sub(r"```.*?```", "", text, flags=re.S)):
            if FILE.fullmatch(word) and "*" not in word:
                known = (ROOT / word).exists() or word in names or any(f"/{word}" in f"/{f}" for f in files if "/" in word)
                if not known:
                    yield f"{guide}: there is no {word}"
            elif re.fullmatch(r"[\w.]+\(\)", word) and word != "breakpoint()":
                if not re.search(rf"\b{re.escape(word[:-2].split('.')[-1])}\s*\(", code):
                    yield f"{guide}: there is no function {word}"
            elif re.fullmatch(r"Test\w+", word) and word != "TestName":
                if not re.search(rf"\b{word}\b", code):
                    yield f"{guide}: there is no test {word}"


found = list(problems())
print("\n".join(found) or f"{len(GUIDES)} guides checked: every file, function and link they name is here")
sys.exit(bool(found))
