/* Lap l7 "Data under pressure": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l7={
goal:"Keep data correct when requests race, retry, and fail halfway, and prove it with concurrent tests.",
res:[["PostgreSQL docs: transaction isolation","https://www.postgresql.org/docs/current/transaction-iso.html"],["PostgreSQL docs: explicit locking","https://www.postgresql.org/docs/current/explicit-locking.html"],["Stripe: designing robust APIs with idempotency","https://stripe.com/blog/idempotency"],["Martin Kleppmann: Designing Data-Intensive Applications (ch. 7, transactions)","https://dataintensive.net/"],["microservices.io: transactional outbox","https://microservices.io/patterns/data/transactional-outbox.html"]],
cards:{
l7c1:{
 basics:`<p>A <b>transaction</b> groups several database changes so they all happen or none do (BEGIN … COMMIT, or ROLLBACK). <b>Concurrency</b> means two requests running at the same moment. A <b>race condition</b> is a bug that only appears when their steps interleave in an unlucky order.</p>`,
 why:`<p>Race conditions corrupt money and stock silently: no error, no crash, just wrong numbers. In 2014 the bitcoin exchange Flexcoin shut down after attackers exploited a race in its withdrawal code, sending many simultaneous requests before balances updated, and took 896 BTC. In 2015 a researcher showed Starbucks gift cards could be "duplicated" by firing two balance transfers at the same time.</p>
<p>Any code that reads a value, decides, then writes (check stock, then sell; check balance, then withdraw) is exposed unless something stops two requests from interleaving.</p>`,
 how:`<p><b>ACID</b>: Atomic (all or nothing), Consistent (constraints hold), Isolated (concurrent transactions don't see each other's partial work, to a degree), Durable (committed means on disk).</p>
<p><b>Isolation levels in Postgres</b>:</p>
<ul><li><b>READ COMMITTED</b> (default): each statement sees data committed before that statement started. Two transactions can both read stock = 1, both decide "enough", and both write: a <b>lost update</b>, one pen sold twice.</li>
<li><b>REPEATABLE READ</b>: a snapshot for the whole transaction; a concurrent update to a row you also update makes you fail with a serialization error.</li>
<li><b>SERIALIZABLE</b>: Postgres guarantees the result equals <i>some</i> one-at-a-time order, aborting transactions (SQLSTATE 40001) when it can't. Your code <b>must retry</b> them.</li></ul>
<p><b>Write skew</b> is the subtle one: two transactions read the same rows, each writes a <i>different</i> row, and together they break a rule ("at least one doctor on call", "total reserved ≤ stock across two SKUs"). Row locks on the rows you write don't catch it; SERIALIZABLE or locking the rows you <i>read</i> does.</p>
<p>The habit: whenever code does <b>read → decide → write</b>, ask "what if another request does the same in between?", then choose a mechanism (next card).</p>`,
 code:[{t:"Go + pgx: a transaction with retry on serialization failure",src:`import (
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// WithSerializableRetry runs fn in a SERIALIZABLE transaction and retries on 40001/40P01.
func WithSerializableRetry(ctx context.Context, db *pgxpool.Pool, fn func(pgx.Tx) error) error {
	for attempt := 1; ; attempt++ {
		err := pgx.BeginTxFunc(ctx, db, pgx.TxOptions{IsoLevel: pgx.Serializable}, fn)
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && (pgErr.Code == "40001" || pgErr.Code == "40P01") && attempt < 5 {
			time.Sleep(time.Duration(attempt*attempt) * 10 * time.Millisecond) // simple backoff
			continue
		}
		return err
	}
}`,note:"<code>pgx.BeginTxFunc</code> commits if fn returns nil and rolls back otherwise. fn must be safe to run more than once: no emails or HTTP calls inside it."},
 {t:"See a lost update with two psql sessions (READ COMMITTED)",src:`-- setup
CREATE TABLE stock(sku int PRIMARY KEY, qty int NOT NULL);
INSERT INTO stock VALUES (1, 1);
-- session A                         -- session B
BEGIN;                               BEGIN;
SELECT qty FROM stock WHERE sku=1;   SELECT qty FROM stock WHERE sku=1;   -- both see 1
UPDATE stock SET qty=0 WHERE sku=1;
                                     UPDATE stock SET qty=0 WHERE sku=1;  -- waits for A's row lock
COMMIT;
                                     COMMIT;                               -- succeeds: 2 sales, qty 0`,note:"B's UPDATE waited for A's lock, then overwrote with a value computed from a stale read. The lock on write wasn't enough because the decision was made on the earlier read."}],
 breaks:[
 ["Stock goes negative or one item sold twice, rarely, under load","Read → decide → write without a lock or atomic statement","Reproduce with a concurrent test; use SELECT … FOR UPDATE or a conditional UPDATE"],
 ["Random 'could not serialize access' errors","SERIALIZABLE/REPEATABLE READ without retries","Wrap in a retry loop; keep transactions short"],
 ["Retried transaction sent two emails","Side effects inside the retried function","Move side effects after commit (outbox, card 4)"],
 ["Rule across several rows broken despite row locks","Write skew","Lock the rows you read (FOR UPDATE on all of them), use SERIALIZABLE, or enforce with a constraint"],
 ["Bug never appears in tests","Tests run requests one at a time","Fire N goroutines at a barrier and assert invariants (stock ≥ 0, one order)"]],
 prod:`<p>Most production Postgres systems stay on READ COMMITTED and prevent races explicitly: row locks on the hot path, atomic conditional updates, and unique or check constraints as the final guard (a <code>CHECK (qty >= 0)</code> turns a silent oversell into a loud error). Teams that use SERIALIZABLE wrap every transaction in a retry helper and monitor serialization failure rates. Concurrency tests run in CI against a real database (often with testcontainers), because mocks can't race.</p>`,
 apply:`<p>Reproduce the lost update with two psql sessions, then write a Go test that fires 50 goroutines at a naive read-then-write "buy" function and shows the oversell. Add <code>CHECK (qty >= 0)</code> and show the test now fails loudly instead of silently.</p>`,
 quiz:[{q:"Postgres's default isolation level is…",o:["SERIALIZABLE","REPEATABLE READ","READ COMMITTED","READ UNCOMMITTED"],a:2,w:"READ COMMITTED: each statement sees what was committed before it began, so read-then-write races are possible."},
  {q:"Under SERIALIZABLE a transaction fails with SQLSTATE 40001. What should the app do?",o:["Show a 500","Retry the whole transaction","Ignore it","Lower the isolation level"],a:1,w:"Serializable trades blocking for aborts; correct code retries."},
  {q:"Two transactions each read both doctors' on-call rows, then each takes a different doctor off call. Both commit, nobody's on call. What anomaly is this?",o:["Dirty read","Lost update","Write skew","Phantom deadlock"],a:2,w:"They wrote different rows based on the same read, so row locks on the writes didn't conflict."}]
},
l7c2:{
 basics:`<p>A <b>lock</b> makes other transactions wait before touching the same rows. <b>Pessimistic</b> locking takes the lock up front; <b>optimistic</b> locking lets everyone proceed and detects conflicts at write time. A <b>deadlock</b> is two transactions each waiting for a lock the other holds.</p>`,
 why:`<p>Choosing the wrong mechanism costs you either correctness (oversells) or throughput (everyone queued behind one lock), and deadlocks show up as random failed requests under load. Checkout, inventory, wallets, seat booking and job queues all live or die on this.</p>`,
 how:`<p><b>1. Pessimistic: SELECT … FOR UPDATE</b>. Lock the rows, check, write, commit. The second buyer waits, then sees the updated value. It's simple and correct; under heavy contention on one hot row (a flash sale), requests queue and latency grows.</p>
<p><b>2. Atomic conditional update</b>. One statement checks and writes:</p>
<pre>UPDATE inventory SET reserved = reserved + $2
 WHERE sku_id = $1 AND on_hand - reserved >= $2;
-- 0 rows affected → not enough stock</pre>
<p>There's no separate read and no gap. It's often the fastest correct option for a single row.</p>
<p><b>3. Optimistic: version column</b>. <code>UPDATE … SET …, version = version + 1 WHERE id = $1 AND version = $2</code>; 0 rows means someone else changed it, so reload and retry or report a conflict. Good for low contention and long user edits (an admin editing a product).</p>
<p><b>Deadlocks</b>: A locks pen then notebook, B locks notebook then pen, and each waits forever. Postgres detects the cycle after <code>deadlock_timeout</code> (1 s by default) and aborts one with SQLSTATE 40P01. Prevent it by always locking in a consistent order (<code>ORDER BY id FOR UPDATE</code>, as Paperly's checkout does), and keep transactions short.</p>
<p><b>Useful variants</b>: <code>FOR UPDATE NOWAIT</code> (fail instead of waiting), <code>FOR UPDATE SKIP LOCKED</code> (skip rows others hold, ideal for job queues), <code>lock_timeout</code> (cap the wait).</p>`,
 code:[{t:"Go + pgx: the three approaches",src:`// 1. pessimistic: lock rows in a consistent order, then check and write
rows, _ := tx.Query(ctx, "SELECT sku_id, on_hand - reserved FROM inventory WHERE sku_id = ANY($1) ORDER BY sku_id FOR UPDATE", skuIDs)

// 2. atomic conditional update: check-and-write in one statement
tag, err := tx.Exec(ctx, "UPDATE inventory SET reserved = reserved + $2 WHERE sku_id = $1 AND on_hand - reserved >= $2", sku, qty)
if err != nil { return err }
if tag.RowsAffected() == 0 { return ErrOutOfStock }

// 3. optimistic: version check
tag, err = db.Exec(ctx, "UPDATE products SET description = $3, version = version + 1 WHERE id = $1 AND version = $2", id, version, desc)
if err != nil { return err }
if tag.RowsAffected() == 0 { return ErrEditConflict } // someone saved first: reload and show a diff

// job queue: each worker claims different rows, nobody waits
rows, _ = tx.Query(ctx, "SELECT id FROM jobs WHERE status = 'pending' ORDER BY id LIMIT 10 FOR UPDATE SKIP LOCKED")`},
 {t:"See who is waiting on whom (during an incident)",src:`SELECT blocked.pid AS blocked_pid, left(blocked.query, 60) AS blocked_query,
       blocking.pid AS blocking_pid, left(blocking.query, 60) AS blocking_query,
       now() - blocked.query_start AS waiting_for
FROM pg_stat_activity blocked
JOIN pg_stat_activity blocking ON blocking.pid = ANY(pg_blocking_pids(blocked.pid));
-- deadlocks so far, per database:
SELECT datname, deadlocks FROM pg_stat_database;`}],
 breaks:[
 ["Random 'deadlock detected' errors under load","Rows locked in different orders by different code paths","Lock in a consistent order (ORDER BY id); keep transactions short; retry 40P01"],
 ["Flash sale: latency climbs, throughput flat","Everyone queued on one hot row's lock","Conditional UPDATE, short transactions, or split stock across rows (counters per shard)"],
 ["Admin edits silently overwrite each other","Last write wins, no version check","Optimistic locking with a version column; show conflicts"],
 ["Job processed twice by two workers","Workers select pending jobs without locking","FOR UPDATE SKIP LOCKED inside a transaction, or an atomic status update"],
 ["Request hangs forever waiting for a lock","No lock_timeout, long transaction elsewhere","SET lock_timeout; find the holder with pg_blocking_pids"]],
 prod:`<p>Teams pick per use case: conditional updates for counters and stock, row locks for multi-row business rules, optimistic versions for human edits, SKIP LOCKED for queues. They set statement and lock timeouts, log and alert on deadlock counts, and review any code that holds a transaction open across a network call. Constraints (CHECK, UNIQUE, foreign keys) are the safety net that turns a missed race into an error instead of bad data.</p>`,
 apply:`<p>Implement a "reserve stock" function three ways (FOR UPDATE, conditional UPDATE, version column). Hit each with 50 concurrent buyers for 10 units and assert exactly 10 succeed, then compare p50/p95 latency of the three. Then write two code paths that lock two SKUs in opposite orders and reproduce a deadlock; fix it with ordering.</p>`,
 quiz:[{q:"Two transactions lock the same two rows in opposite orders. What can happen?",o:["Nothing","A deadlock: Postgres aborts one of them","Both commit twice","Rows are duplicated"],a:1,w:"Consistent lock ordering prevents this class of deadlock."},
  {q:"An optimistic-lock UPDATE affects 0 rows. What does that mean?",o:["Success","Someone changed the row since you read it","The table is empty","Postgres is down"],a:1,w:"Reload, re-check and retry, or show the conflict."},
  {q:"Which clause lets several workers each take different pending jobs without waiting on each other?",o:["FOR SHARE","FOR UPDATE NOWAIT","FOR UPDATE SKIP LOCKED","LOCK TABLE"],a:2,w:"SKIP LOCKED skips rows others hold, so workers spread out."}]
},
l7c3:{
 basics:`<p>An operation is <b>idempotent</b> if doing it twice has the same effect as doing it once. An <b>idempotency key</b> is a unique id the client sends with a request so the server can recognise a repeat and return the first result instead of acting again.</p>`,
 why:`<p>Networks fail <i>after</i> the server did the work: the response is lost, the client times out, the user taps again, a mobile app retries automatically. Without protection that means two orders and two charges, which is the most common class of real payment bug. Stripe built idempotency keys into its whole API for exactly this reason, and payment gateways used in India expect merchants to handle duplicate callbacks safely.</p>`,
 how:`<p><b>The pattern</b>: the client generates a key per intended action (a UUID when the checkout page renders; Paperly puts one in the checkout form). The server stores the key together with the result, under a <b>unique constraint</b> scoped to the user. A repeat with the same key returns the stored result.</p>
<p><b>Why the database constraint matters</b>: two retries can arrive in the same millisecond. "SELECT to see if the key exists, then INSERT" is itself a race; both see nothing and both insert. A UNIQUE constraint makes one INSERT fail, and that request then looks up and returns the winner's result.</p>
<p><b>Keys need care</b>: the same key with a <i>different</i> request body should be rejected (409), not silently answered with the old result; keys expire (Stripe keeps them for 24 hours); store the response status and body if clients need the exact original reply.</p>
<p><b>Retry rules</b>: retry only idempotent operations (GET, or POST with a key); use exponential backoff with <b>jitter</b> (randomised delays) so thousands of clients don't retry in lockstep; cap attempts and total time; respect Retry-After. Webhooks and payment callbacks are retried by the sender, so handlers must dedupe by event id.</p>`,
 code:[{t:"Go + pgx: idempotent order creation",src:`-- schema
ALTER TABLE orders ADD COLUMN idempotency_key text;
CREATE UNIQUE INDEX orders_user_idem ON orders(user_id, idempotency_key);

// handler logic (inside one transaction with the stock reservation)
var orderID int64
err := tx.QueryRow(ctx,
	"INSERT INTO orders (user_id, idempotency_key, total_minor) VALUES ($1, $2, $3) "+
	"ON CONFLICT (user_id, idempotency_key) DO NOTHING RETURNING id",
	userID, key, total).Scan(&orderID)
if errors.Is(err, pgx.ErrNoRows) {
	// a request with this key already won: return its order, do nothing else
	tx.Rollback(ctx)
	return db.QueryRow(ctx, "SELECT id FROM orders WHERE user_id=$1 AND idempotency_key=$2", userID, key).Scan(&orderID)
}`,note:"ON CONFLICT DO NOTHING returns no row on a duplicate, so the code knows it lost the race without an error being raised mid-transaction."},
 {t:"Go: retries with exponential backoff and full jitter",src:`func Retry(ctx context.Context, attempts int, base, max time.Duration, fn func() error) error {
	var err error
	for i := 0; i < attempts; i++ {
		if err = fn(); err == nil || !retryable(err) {
			return err
		}
		backoff := base << i // base, 2x, 4x, …
		if backoff > max {
			backoff = max
		}
		sleep := time.Duration(rand.Int63n(int64(backoff))) // full jitter: random in [0, backoff)
		select {
		case <-time.After(sleep):
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return err
}`,note:"<code>retryable</code> should return true only for timeouts, 429, 502/503/504 and connection resets, never for 400/401/409."}],
 breaks:[
 ["Duplicate orders after a timeout","No idempotency key, or key checked in code only","UNIQUE constraint on (user, key); ON CONFLICT handling"],
 ["Same key reused for a different cart returns the old order","No check that the request matches the original","Store a hash of the request; reject mismatches with 409"],
 ["Payment webhook processed twice, stock reduced twice","Provider retried; handler not deduplicated","Store processed event ids with a unique constraint"],
 ["Outage gets worse after recovery starts","Clients retry in sync without jitter","Exponential backoff with full jitter, retry budgets, honour Retry-After"],
 ["Retries pile up behind a dead dependency","Unbounded retries","Cap attempts and total time; circuit breaker"]],
 prod:`<p>Payment APIs (Stripe, Razorpay and others) accept idempotency keys or ask merchants to dedupe on their own order ids, and send webhooks at least once. Production systems store idempotency records with a TTL, log key reuse with a different payload, and make every message consumer idempotent. AWS's guidance on "exponential backoff and jitter" is the standard reference for retry behaviour.</p>`,
 apply:`<p>Add an idempotency key to your checkout and write a test that fires the same key 20 times concurrently: exactly one order, all 20 responses point to it. Add a second test: the same key with a different cart returns 409. Then write a fake flaky dependency and show your Retry helper's delays are randomised and capped.</p>`,
 quiz:[{q:"Why enforce the idempotency key with a unique constraint rather than only an 'if exists' check in code?",o:["It's faster","Two simultaneous retries can both pass the check; only the database constraint is atomic","Go requires it","It isn't needed"],a:1,w:"Check-then-insert is itself a race. Let the database arbitrate."},
  {q:"Why add jitter to retry backoff?",o:["To look random","So clients that failed together don't retry together and hammer the recovering service","To save memory","For logging"],a:1,w:"Synchronised retries cause repeated waves of overload."},
  {q:"A client reuses an idempotency key with a different cart. Best response?",o:["Create a new order","Return the original order silently","Reject with 409 Conflict","Delete the original order"],a:2,w:"Silently returning the old result hides a client bug and can confuse users."}]
},
l7c4:{
 basics:`<p>A <b>cache</b> keeps a copy of data somewhere faster (memory, Redis) to avoid recomputing or re-reading it. <b>Background work</b> is anything done after the request returns: emails, webhooks, search indexing. Both introduce copies of data that can fall out of sync with the database.</p>`,
 why:`<p>Caches and background jobs are where systems get fast, and where they get subtly wrong. On 23 September 2010, Facebook was down for about 2.5 hours after an automated system meant to fix invalid configuration values reacted to a bad value by flooding its databases with queries, a feedback loop between cache and database. Lost confirmation emails, doubled webhooks and stale prices at checkout are the everyday versions.</p>`,
 how:`<p><b>Cache-aside</b>: read the cache; on a miss, read the DB and store the result with a TTL; on writes, update the DB, then delete the cache key.</p>
<p>The hard parts:</p>
<ul><li><b>Invalidation</b>: a stale price after an edit.</li>
<li><b>Stampede</b>: a hot key expires and 1,000 requests miss at once and hit the DB. Fix it with request coalescing (<code>singleflight</code> in Go), early refresh, or jittered TTLs.</li>
<li><b>What not to cache</b>: stock and prices used to charge money must come from the source of truth inside the transaction.</li></ul>
<p>Add a cache only after measuring the problem it solves.</p>
<p><b>The dual-write problem</b>: you can't commit a DB transaction and send an email (or publish a message, or call a webhook) as one atomic step. Send inside the transaction and the commit can still fail (an email for an order that doesn't exist). Send after it and the process can crash in between (the order exists, the email is never sent).</p>
<p><b>Transactional outbox</b>: in the <i>same</i> transaction as the order, insert a row into an <code>outbox</code> table. A worker claims pending rows (FOR UPDATE SKIP LOCKED), sends, marks them sent, and retries failures with backoff. Delivery becomes <b>at least once</b>, so receivers must dedupe (by an event id). This needs only Postgres; no message broker is required until volume demands one.</p>`,
 code:[{t:"Go: cache-aside with stampede protection",src:`import "golang.org/x/sync/singleflight"

var group singleflight.Group

func GetProduct(ctx context.Context, id int64) (Product, error) {
	key := fmt.Sprintf("product:%d", id)
	if p, ok := cache.Get(key); ok {
		return p.(Product), nil
	}
	// concurrent misses for the same key share one DB query
	v, err, _ := group.Do(key, func() (any, error) {
		p, err := loadProductFromDB(ctx, id)
		if err == nil {
			ttl := 5*time.Minute + time.Duration(rand.Intn(60))*time.Second // jittered TTL
			cache.Set(key, p, ttl)
		}
		return p, err
	})
	if err != nil {
		return Product{}, err
	}
	return v.(Product), nil
}

// on update: write DB first, then invalidate
func UpdateProduct(ctx context.Context, p Product) error {
	if err := saveProduct(ctx, p); err != nil {
		return err
	}
	cache.Delete(fmt.Sprintf("product:%d", p.ID))
	return nil
}`},
 {t:"Go + pgx: transactional outbox and its worker",src:`-- CREATE TABLE outbox (id bigserial PRIMARY KEY, kind text NOT NULL, payload jsonb NOT NULL,
--   attempts int NOT NULL DEFAULT 0, next_try timestamptz NOT NULL DEFAULT now(), sent_at timestamptz);

// in the checkout transaction, next to the order insert:
tx.Exec(ctx, "INSERT INTO outbox (kind, payload) VALUES ('order_confirmation', $1)", payloadJSON)

// worker loop (runs in its own goroutine or process)
func drainOutbox(ctx context.Context, db *pgxpool.Pool) error {
	return pgx.BeginTxFunc(ctx, db, pgx.TxOptions{}, func(tx pgx.Tx) error {
		rows, err := tx.Query(ctx, "SELECT id, kind, payload, attempts FROM outbox "+
			"WHERE sent_at IS NULL AND next_try <= now() ORDER BY id LIMIT 20 FOR UPDATE SKIP LOCKED")
		if err != nil {
			return err
		}
		jobs, err := pgx.CollectRows(rows, pgx.RowToStructByPos[outboxJob])
		if err != nil {
			return err
		}
		for _, j := range jobs {
			if err := send(ctx, j); err != nil { // email, webhook…; receiver dedupes by j.ID
				backoff := time.Duration(1<<min(j.Attempts, 10)) * time.Second
				tx.Exec(ctx, "UPDATE outbox SET attempts = attempts + 1, next_try = now() + $2 WHERE id = $1", j.ID, backoff)
				continue
			}
			tx.Exec(ctx, "UPDATE outbox SET sent_at = now() WHERE id = $1", j.ID)
		}
		return nil
	})
}`,note:"If send succeeds but the transaction then fails to commit, the job is sent again later. That's 'at least once', and why each message carries a stable id the receiver can dedupe on."}],
 breaks:[
 ["Customer charged the old price after an edit","Price read from cache at checkout","Read money values from the DB inside the transaction"],
 ["DB overwhelmed when a popular item's cache expires","Cache stampede","singleflight, jittered TTLs, early refresh"],
 ["Order placed, no confirmation email","Email sent after commit and the process crashed in between","Outbox row in the same transaction; worker retries"],
 ["Customer gets two confirmation emails","At-least-once delivery without dedupe","Stable message id; receiver or provider dedupes"],
 ["Outbox table grows forever","Sent rows never cleaned","Delete or archive sent rows after N days; index on (sent_at, next_try)"]],
 prod:`<p>Production caches are measured (hit rate, latency saved) and have explicit invalidation rules per key. Many systems start with in-process caches and Postgres, and add Redis only when several instances need to share cached data or counters. Outboxes feed message brokers (Kafka, SQS, NATS) at higher volume, often via change-data-capture (Debezium); smaller systems run a simple worker like the one above. Every consumer is idempotent, because every serious delivery system is at-least-once.</p>`,
 apply:`<p>Add an outbox to your checkout for the confirmation email (log it instead of sending). Kill the worker mid-run and show nothing is lost; make the "send" fail randomly and show retries with backoff; send the same message twice and show the receiver ignores the duplicate. Then add singleflight to a product read and prove with a counter that 100 concurrent misses cause one DB query.</p>`,
 quiz:[{q:"Which should NOT be served from a cache at checkout?",o:["Category names","Product images","Current stock and the price you'll charge","The site logo"],a:2,w:"Money and stock decisions come from the source of truth inside the transaction."},
  {q:"What does the outbox pattern guarantee?",o:["Exactly-once delivery","The message is recorded atomically with the data and delivered at least once","No database needed","Instant delivery"],a:1,w:"At least once, so consumers must be idempotent."},
  {q:"A popular product's cache entry expires and the database spikes. What's the fix?",o:["Longer timeouts","Request coalescing (singleflight) and jittered TTLs","Disable the cache","More database connections"],a:1,w:"Make concurrent misses share one load, and stagger expiries."}]
}
},
lab:{
 setupNote:`<p>Paperly's checkout already locks inventory and uses idempotency keys. You'll prove those guarantees with concurrent tests, break them on purpose, and measure the cost.</p>`,
 setup:`cd ~/stationery-commerce
docker compose up -d postgres migrate           # dev Postgres on 127.0.0.1:5433, migrated
export DATABASE_URL='postgres://stationery:change-me@127.0.0.1:5433/stationery?sslmode=disable'
grep -n "FOR UPDATE\\|idempotency" internal/platform/httpserver/commerce.go | head
grep -n "func newCommerceIntegrationFixture" -A 15 internal/platform/httpserver/commerce_integration_test.go
go test ./internal/platform/httpserver/ -run Commerce -count=1 -v | tail -20`,
 steps:[
 {s:"Read the checkout transaction in internal/platform/httpserver/commerce.go. Mark each read → decide → write step, the lock statement and its ORDER BY, and the idempotency handling. Predict: 50 buyers, 1 pen, how many orders succeed and what do the rest see?",ok:"An annotated list of the steps with line numbers, and a written prediction.",h:["Look for <code>FOR UPDATE OF i</code> and the <code>ORDER BY s.id</code> before it.","Where is the idempotency key checked, and what enforces it at the database level?"]},
 {s:"Using newCommerceIntegrationFixture with stock 1, write a test that fires 50 concurrent checkouts from 50 users. Assert exactly one order and stock never below zero.",ok:"The test passes reliably (run it with -count=20).",h:["Start goroutines that wait on a shared channel, then close it so they all go at once.","Collect results in a mutex-protected slice; assert counts after wg.Wait()."]},
 {s:"On a throwaway branch, remove FOR UPDATE and rerun until you see an oversell. Record how often it happened over 20 runs, then delete the branch.",ok:"Evidence of the oversell (counts per run) and a one-line explanation of the interleaving.",h:["Run with <code>-count=20</code> and print the order count per run.","If it rarely fails, add a tiny sleep between the read and the write to widen the window (only on the throwaway branch)."]},
 {s:"Fire the same idempotency key from one user 20 times at the same moment. Assert one order and that every response points to it. Then try the same key with a different cart.",ok:"One order for 20 concurrent repeats; a documented behaviour (and ideally 409) for a reused key with a different cart.",h:["Check what the handler does when the unique constraint fires mid-transaction.","Compare with card 3's ON CONFLICT approach."]},
 {s:"Measure checkout p50/p95 with 1 buyer versus 50 buyers contending for the same SKU, and versus 50 buyers on 50 different SKUs. Explain the differences using locks.",ok:"A small table of latencies for the three scenarios and a two-sentence explanation.",h:["Record each goroutine's duration in the test and compute percentiles.","Contention on one row serialises the transactions; different rows don't."]}
 ],
 accept:["A concurrent test proving one order for one unit under 50 buyers, stable over 20 runs.","Evidence of the oversell without the lock, and why it happens.","A concurrent idempotency test, and a decision on reused keys with different payloads.","Latency numbers for contended vs uncontended checkout with an explanation."],
 stretch:"Add a transactional outbox for order confirmation with a worker using FOR UPDATE SKIP LOCKED, and a test that kills the worker mid-batch and shows every message is still delivered exactly once to a deduplicating receiver."
},
boss:["Explain a lost update with a two-transaction timeline, and three ways to prevent it with their trade-offs.","Why does locking rows in a consistent order prevent deadlocks? Use Paperly's checkout as the example.","Design Paperly's order confirmation email so it's never lost and never sent twice. Explain what happens if the process crashes at each step."]
};
