#!/usr/bin/env python3
"""Make the practice data: 28 days of orders for a small pen shop, with faults planted on purpose.

    python3 seed_data.py          writes raw/orders/<day>.csv, raw/products.csv and late/2026-06-10.csv

The data is made up and always the same. Amounts are integer paise. Look for the faults yourself first;
check.py tells you which rule you missed, not how to fix it.
"""
import csv, datetime as dt, pathlib, random

START, DAYS = dt.date(2026, 5, 18), 28
DUP_DAY, SHORT_DAY = dt.date(2026, 6, 3), dt.date(2026, 6, 10)
FIELDS = ["order_id", "line_no", "customer_id", "product_id", "quantity", "unit_price_paise", "ordered_at"]
# product_id, name, category, valid_from. Product 11 moves from Pens to Gifts on 1 June.
PRODUCTS = [(11, "Fountain pen", "Pens", "2025-01-01"), (11, "Fountain pen", "Gifts", "2026-06-01"),
            (12, "Gel pen", "Pens", "2025-01-01"), (13, "Notebook A5", "Notebooks", "2025-01-01"),
            (14, "Sketchbook", "Notebooks", "2025-01-01"), (15, "Desk set", "Gifts", "2025-01-01")]
PRICE = {11: 249900, 12: 4500, 13: 18000, 14: 32000, 15: 159900}


def days():
    return [START + dt.timedelta(n) for n in range(DAYS)]


def true_lines():
    """Every real order line, without the faults."""
    rng, order, out = random.Random(20261228), 1000, {}
    for d in days():
        rows = []
        for _ in range(rng.randint(180, 220)):
            order += 1
            at = dt.datetime.combine(d, dt.time(rng.randint(7, 22), rng.randint(0, 59), rng.randint(0, 59)))
            who = rng.randint(1, 900)
            for line, pid in enumerate(rng.sample(list(PRICE), rng.choice([1, 1, 2, 3])), 1):
                rows.append([order, line, who, pid, rng.randint(1, 4), PRICE[pid], at.isoformat()])
        out[d] = rows
    return out


def write(path, rows, head=FIELDS):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(head)
        w.writerows(rows)


def make(root="."):
    root = pathlib.Path(root)
    write(root / "raw/products.csv", PRODUCTS, ["product_id", "name", "category", "valid_from"])
    for d, rows in true_lines().items():
        if d == SHORT_DAY:
            write(root / f"late/{d}.csv", rows)
            rows = rows[: len(rows) // 2]
        elif d == DUP_DAY:
            rows = rows + rows[:40]
        write(root / f"raw/orders/{d}.csv", rows)


if __name__ == "__main__":
    make()
    print(f"wrote {DAYS} days to raw/orders/, products to raw/products.csv, and one late file to late/")
