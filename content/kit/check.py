#!/usr/bin/env python3
"""Checks your practice work against the real answer. It says what is wrong, not how to fix it.

    python3 check.py daily     daily_sales(day, total_paise) in warehouse.duckdb          (Airflow)
    python3 check.py star      fact_sales + dim_product in warehouse.duckdb               (data modelling)
    python3 check.py dbt       active_customers(customer_id, last_order) in warehouse.duckdb
    python3 check.py quality   runs your checks.py FOLDER DAY on good and bad days        (data quality)
    python3 check.py api       calls your service on http://localhost:8000                (FastAPI)
    python3 check.py tests     runs your test_discount.py against right and wrong code    (pytest)

Needs: pip install duckdb pytest      Run it in the folder that holds your work.
"""
import collections, datetime as dt, json, os, pathlib, shutil, subprocess, sys, tempfile, urllib.error, urllib.request
import seed_data as seed

fails = []


def ok(cond, good, bad):
    print(("  ok    " if cond else "  FAIL  ") + (good if cond else bad))
    if not cond:
        fails.append(bad)
    return cond


def db():
    import duckdb
    if not os.path.exists("warehouse.duckdb"):
        sys.exit("No warehouse.duckdb here. Build your tables in that file first.")
    return duckdb.connect("warehouse.duckdb", read_only=True)


def ask(con, sql, what):
    try:
        return con.execute(sql).fetchall()
    except Exception as e:
        sys.exit(f"  FAIL  {what}: {str(e).splitlines()[0]}")


def daily():
    want = {d: sum(r[4] * r[5] for r in rows) for d, rows in seed.true_lines().items()}
    rows = ask(db(), "SELECT CAST(day AS DATE), CAST(total_paise AS BIGINT) FROM daily_sales", "daily_sales(day, total_paise)")
    count = collections.Counter(d for d, _ in rows)
    twice = [str(d) for d, n in count.items() if n > 1]
    ok(not twice, "each day appears once", f"days stored more than once: {', '.join(sorted(twice)[:5])}. A re-run must replace the day.")
    got = collections.defaultdict(int)
    for d, t in rows:
        got[d] += t
    missing = sorted(set(want) - set(got))
    ok(not missing, f"all {len(want)} days are present", f"{len(missing)} days missing, first {missing[0] if missing else ''}")
    for d in sorted(set(want) & set(got)):
        if got[d] != want[d]:
            ok(False, "", f"{d}: total is {got[d]}, should be {want[d]} ({'too high' if got[d] > want[d] else 'too low'}). Look closely at that day's file.")
    if not fails:
        ok(True, "every daily total is right", "")


def star():
    con = db()
    truth = [r for rows in seed.true_lines().values() for r in rows]
    n, distinct = ask(con, "SELECT count(*), count(DISTINCT (order_id, line_no)) FROM fact_sales", "fact_sales(order_id, line_no, ...)")[0]
    ok(n == distinct, "one row per order line", f"{n - distinct} repeated order lines: the grain is broken")
    ok(distinct == len(truth), f"all {len(truth)} order lines loaded", f"{distinct} distinct lines, should be {len(truth)}")
    want = collections.defaultdict(int)
    for r in truth:
        at = r[6][:10]
        cat = [p[2] for p in seed.PRODUCTS if p[0] == r[3] and p[3] <= at][-1]
        want[(cat, at[:7])] += r[4] * r[5]
    got = {(c, m): int(v) for c, m, v in ask(con, """SELECT p.category, strftime(CAST(f.sale_date AS DATE), '%Y-%m'), sum(f.amount_paise)
        FROM fact_sales f JOIN dim_product p USING (product_key) GROUP BY 1, 2""",
        "fact_sales(product_key, sale_date, amount_paise) joined to dim_product(product_key, category)")}
    for k in sorted(set(want) | set(got)):
        ok(got.get(k) == want.get(k), f"{k[0]:<10} {k[1]}  {want.get(k)}", f"{k[0]} {k[1]}: got {got.get(k)}, should be {want.get(k)}")


def dbt():
    last = {}
    for rows in seed.true_lines().values():
        for r in rows:
            last[r[2]] = max(last.get(r[2], ""), r[6][:10])
    want = {c: d for c, d in last.items() if d >= "2026-06-01"}
    rows = ask(db(), "SELECT customer_id, CAST(CAST(last_order AS DATE) AS VARCHAR) FROM active_customers", "active_customers(customer_id, last_order)")
    got = dict(rows)
    ok(len(rows) == len(got), "customer_id is unique", f"{len(rows) - len(got)} repeated customers")
    extra, missing = set(got) - set(want), set(want) - set(got)
    ok(not extra, "nobody extra", f"{len(extra)} customers who did not order on or after 2026-06-01")
    ok(not missing, f"all {len(want)} active customers found", f"{len(missing)} active customers missing. Was the late file loaded?")
    wrong = [c for c in set(got) & set(want) if got[c] != want[c]]
    ok(not wrong, "last_order dates are right", f"{len(wrong)} wrong last_order dates")


def quality():
    if not os.path.exists("checks.py"):
        sys.exit("No checks.py here. It takes a folder and a day, and exits 0 (publish) or 1 (stop).")
    with tempfile.TemporaryDirectory() as tmp:
        seed.make(tmp)
        bad = pathlib.Path(tmp, "raw/orders/2026-06-12.csv")
        lines = bad.read_text().splitlines()
        parts = [x.split(",") for x in lines]
        for p in parts[1:31]:
            p[2] = ""
        bad.write_text("\n".join(",".join(p) for p in parts) + "\n")
        for day, stop, why in [("2026-06-09", False, "a normal day"), ("2026-06-07", False, "a normal Sunday"),
                               ("2026-06-10", True, "half the rows are missing"), ("2026-06-03", True, "40 order lines are repeated"),
                               ("2026-06-12", True, "30 rows have no customer_id")]:
            r = subprocess.run([sys.executable, "checks.py", str(pathlib.Path(tmp, "raw/orders")), day], capture_output=True, text=True)
            if "Traceback" in r.stderr:
                ok(False, "", f"{day}: checks.py crashed: {r.stderr.strip().splitlines()[-1]}")
                continue
            ok((r.returncode != 0) == stop, f"{day} {'stopped' if stop else 'passed'}: {why}",
               f"{day} should {'stop' if stop else 'pass'}: {why}")


def call(method, path, body=None, headers=None):
    req = urllib.request.Request("http://localhost:8000" + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={"content-type": "application/json", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return e.code, None
    except OSError as e:
        sys.exit(f"  FAIL  no service on http://localhost:8000 ({e})")


def api():
    s, b = call("POST", "/orders", {"sku": "PEN-1", "quantity": 2})
    ok(s == 201 and isinstance(b, dict) and "id" in b, "a good order returns 201 and an id", f"good order: status {s}, body {b}")
    if isinstance(b, dict) and "id" in b:
        s, g = call("GET", f"/orders/{b['id']}")
        ok(s == 200 and (g or {}).get("quantity") == 2, "the order can be read back", f"GET /orders/{b['id']}: status {s}, body {g}")
    ok(call("POST", "/orders", {"sku": "PEN-1", "quantity": -5})[0] == 422, "quantity -5 returns 422", "quantity -5 was not refused with 422")
    ok(call("POST", "/orders", {"quantity": 1})[0] == 422, "a missing sku returns 422", "a missing sku was not refused with 422")
    ok(call("GET", "/orders/999999999")[0] == 404, "an unknown order returns 404", "an unknown order did not return 404")
    key = {"Idempotency-Key": f"check-{os.getpid()}-{dt.datetime.now().timestamp()}"}
    a, c = (call("POST", "/orders", {"sku": "PEN-1", "quantity": 1}, key)[1] or {} for _ in range(2))
    ok(a.get("id") is not None and a.get("id") == c.get("id"), "the same Idempotency-Key gives the same order", f"same key twice gave ids {a.get('id')} and {c.get('id')}")


RIGHT = """def apply_discount(total):
    if total < 0:
        raise ValueError("total")
    if total > 100000:
        return total - min(total // 10, 50000)
    return total
"""
WRONG = {"discount also given at exactly 100000": ("total > 100000", "total >= 100000"),
         "no upper limit on the discount": ("min(total // 10, 50000)", "total // 10"),
         "discount is 11 percent": ("total // 10", "total * 11 // 100"),
         "negative totals are accepted": ("total < 0", "False")}


def tests():
    if not os.path.exists("test_discount.py"):
        sys.exit("No test_discount.py here. It should do: from discount import apply_discount")

    def run(code):
        with tempfile.TemporaryDirectory() as tmp:
            pathlib.Path(tmp, "discount.py").write_text(code)
            shutil.copy("test_discount.py", tmp)
            return subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider"], cwd=tmp, capture_output=True, text=True).returncode
    ok(run(RIGHT) == 0, "your tests pass on correct code", "your tests fail on correct code (rule: 10% off above 100000 paise, at most 50000 off, negative raises ValueError)")
    for name, (a, b) in WRONG.items():
        ok(run(RIGHT.replace(a, b)) == 1, f"caught: {name}", f"not caught: {name}")


if __name__ == "__main__":
    jobs = dict(daily=daily, star=star, dbt=dbt, quality=quality, api=api, tests=tests)
    if len(sys.argv) != 2 or sys.argv[1] not in jobs:
        sys.exit(__doc__)
    jobs[sys.argv[1]]()
    print("\nAll checks passed." if not fails else f"\n{len(fails)} to fix.")
    sys.exit(bool(fails))
