#!/usr/bin/env python3
"""Checks your coding-pattern and SQL practice. It says what is wrong, not how to fix it.

    python3 check_code.py pairs      pair_for_budget(prices, budget)   -> (i, j) with i < j, or None
    python3 check_code.py window     longest_window(flags, k)          -> longest stretch with at most k ones
    python3 check_code.py search     min_capacity(parcels, days)       -> smallest truck; parcels stay in order
    python3 check_code.py tree       kth_smallest(tree, k)             -> tree is (value, left, right) or None
    python3 check_code.py graph      build_order(needs)                -> a valid order, or None if there is a loop
    python3 check_code.py intervals  merge_bookings(times)             -> list of [start, end], joined and sorted
    python3 check_code.py dp         fewest_notes(amount, notes)       -> number of notes, or -1
    python3 check_code.py sql        runs your top2.sql, running.sql and never.sql on the practice data

Put your functions in patterns.py in this folder. Large inputs have a time limit, so a slow method fails.
SQL needs: pip install duckdb, and seed_data.py in this folder. Your queries can use three tables:
    lines(order_id, line_no, customer_id, product_id, quantity, paise, day)     customers(id)
    orders(order_id, customer_id)   -- one order has no customer_id
"""
import multiprocessing as mp, os, random, sys

fails, LIMIT = [], 5


def ok(cond, good, bad):
    print(("  ok    " if cond else "  FAIL  ") + (good if cond else bad))
    if not cond:
        fails.append(bad)


def _work(q, name, args):
    try:
        sys.path.insert(0, os.getcwd())
        import patterns
        q.put(("value", getattr(patterns, name)(*args)))
    except BaseException as e:
        q.put(("error", f"{type(e).__name__}: {e}"))


def run(name, *args):
    q = mp.Queue()
    p = mp.Process(target=_work, args=(q, name, args))
    p.start()
    try:
        return q.get(timeout=LIMIT)
    except Exception:
        return "slow", f"took longer than {LIMIT} seconds"
    finally:
        p.terminate()


def case(what, want, name, *args):
    kind, got = run(name, *args)
    if kind == "value" and isinstance(want, tuple) and isinstance(got, list):
        got = tuple(got)
    ok(kind == "value" and got == want, what, f"{what}: " + (f"got {str(got)[:80]}, should be {str(want)[:80]}" if kind == "value" else got))


def pairs():
    case("finds a pair", (0, 2), "pair_for_budget", [320, 250, 180], 500)
    case("doesn't use one price twice", None, "pair_for_budget", [250, 100], 500)
    case("two equal prices", (0, 1), "pair_for_budget", [250, 250], 500)
    case("empty list", None, "pair_for_budget", [], 500)
    case("200,000 prices, quickly", None, "pair_for_budget", list(range(2, 400002, 2)), 1)


def window():
    case("short example", 3, "longest_window", [0, 1, 0, 1, 0], 1)
    case("no errors allowed", 2, "longest_window", [1, 0, 0, 1, 0], 0)
    case("all errors, none allowed", 0, "longest_window", [1, 1, 1], 0)
    case("everything fits", 4, "longest_window", [1, 0, 1, 0], 5)
    case("empty list", 0, "longest_window", [], 2)
    case("200,000 lines, quickly", 200000, "longest_window", [0] * 100000 + [1] + [0] * 99999, 1)


def search():
    case("short example", 6, "min_capacity", [3, 2, 2, 4, 1, 4], 3)
    case("one day takes everything", 16, "min_capacity", [3, 2, 2, 4, 1, 4], 1)
    case("a truck must hold the heaviest", 9, "min_capacity", [1, 9, 1], 3)
    case("more days than parcels", 5, "min_capacity", [5, 5], 10)
    case("large weights, quickly", 10 ** 9, "min_capacity", [10 ** 9] * 20000, 20000)


def tree():
    t = (6, (3, (1, None, None), (4, None, None)), (8, None, None))
    for k, v in ((1, 1), (3, 4), (5, 8)):
        case(f"number {k} of 5", v, "kth_smallest", t, k)
    case("one value", 7, "kth_smallest", (7, None, None), 1)
    line = None
    for v in range(1, 401):
        line = (v, line, None)
    case("a tree that is one long line", 200, "kth_smallest", line, 200)


def graph():
    kind, got = run("build_order", {"a": ["b"], "b": ["c"], "c": [], "d": ["c"]})
    good = kind == "value" and got and sorted(got) == list("abcd") and got.index("c") < got.index("b") < got.index("a") and got.index("c") < got.index("d")
    ok(good, "everything starts after what it needs", f"not a valid order: {got}")
    case("a loop", None, "build_order", {"a": ["b"], "b": ["c"], "c": ["a"]})
    case("a loop beside a good part", None, "build_order", {"a": [], "b": ["c"], "c": ["b"]})
    case("nothing to start", [], "build_order", {})
    n = 100000
    kind, got = run("build_order", {i: ([i - 1] if i else []) for i in range(n)})
    ok(kind == "value" and got == list(range(n)), "a chain of 100,000, quickly", f"a chain of 100,000: {got if kind != 'value' else 'wrong order'}")


def intervals():
    case("joins overlapping times", [[9, 12], [14, 15]], "merge_bookings", [[14, 15], [9, 11], [10, 12]])
    case("one inside another", [[9, 12]], "merge_bookings", [[9, 12], [10, 11]])
    case("touching times join", [[9, 11]], "merge_bookings", [[9, 10], [10, 11]])
    case("empty list", [], "merge_bookings", [])


def dp():
    case("biggest first is wrong here", 2, "fewest_notes", 6, [1, 3, 4])
    case("impossible", -1, "fewest_notes", 3, [2])
    case("nothing to pay", 0, "fewest_notes", 0, [5])
    case("large amount, quickly", 5000, "fewest_notes", 100000, [7, 13, 20])


def sql():
    import duckdb
    import seed_data as seed
    con = duckdb.connect()
    con.execute("CREATE TABLE lines(order_id INT, line_no INT, customer_id INT, product_id INT, quantity INT, paise BIGINT, day DATE)")
    rows = [(r[0], r[1], r[2], r[3], r[4], r[4] * r[5], r[6][:10]) for d in seed.true_lines().values() for r in d]
    con.executemany("INSERT INTO lines VALUES (?,?,?,?,?,?,?)", rows[:3000])
    con.execute("CREATE TABLE customers AS SELECT i::INT AS id FROM range(1, 1001) t(i)")
    con.execute("CREATE TABLE orders AS SELECT DISTINCT order_id, customer_id FROM lines UNION ALL SELECT 1, NULL")
    want = {
        "top2.sql": ("(day, product_id, total): the 2 best products of each day by sum(paise); on a tie, the lower product_id",
                     "WITH s AS (SELECT day, product_id, sum(paise) AS t FROM lines GROUP BY 1, 2) SELECT day, product_id, t FROM s QUALIFY row_number() OVER (PARTITION BY day ORDER BY t DESC, product_id) <= 2"),
        "running.sql": ("(day, total, so_far): sales per day and the total so far",
                        "WITH s AS (SELECT day, sum(paise) AS t FROM lines GROUP BY 1) SELECT day, t, sum(t) OVER (ORDER BY day) FROM s"),
        "never.sql": ("(id): customers with no order at all",
                      "SELECT id FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)")}
    for f, (what, answer) in want.items():
        if not os.path.exists(f):
            ok(False, "", f"{f} is missing. It should return {what}")
            continue
        try:
            got = con.execute(open(f).read().strip().rstrip(";")).fetchall()
        except Exception as e:
            ok(False, "", f"{f}: {str(e).splitlines()[0]}")
            continue
        right = con.execute(answer).fetchall()
        key = lambda r: tuple(map(str, r))
        same = sorted(map(key, got)) == sorted(map(key, right))
        ok(same, f"{f}: {len(got)} rows", f"{f}: got {len(got)} rows, should be {len(right)}" + ("" if len(got) != len(right) else ", but the values differ") + f". It should return {what}")


if __name__ == "__main__":
    jobs = dict(pairs=pairs, window=window, search=search, tree=tree, graph=graph, intervals=intervals, dp=dp, sql=sql)
    if len(sys.argv) != 2 or sys.argv[1] not in jobs:
        sys.exit(__doc__)
    if sys.argv[1] != "sql" and not os.path.exists("patterns.py"):
        sys.exit("No patterns.py here. Put your functions in it first.")
    jobs[sys.argv[1]]()
    print("\nAll checks passed." if not fails else f"\n{len(fails)} to fix.")
    sys.exit(bool(fails))
