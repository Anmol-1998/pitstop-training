/* Lap l8 "Database in production": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l8={
goal:"Read query plans, find the queries that actually hurt, size connection pools, keep Postgres healthy, and change schemas without downtime.",
res:[["Use The Index, Luke (free book on indexing)","https://use-the-index-luke.com/"],["PostgreSQL docs: using EXPLAIN","https://www.postgresql.org/docs/current/using-explain.html"],["PostgreSQL docs: pg_stat_statements","https://www.postgresql.org/docs/current/pgstatstatements.html"],["PostgreSQL docs: routine vacuuming","https://www.postgresql.org/docs/current/routine-vacuuming.html"],["pgx pool configuration","https://pkg.go.dev/github.com/jackc/pgx/v5/pgxpool#Config"],["explain.dalibo.com: visualise query plans","https://explain.dalibo.com/"]],
cards:{
l8c1:{
 basics:`<p>An <b>index</b> is a sorted structure (usually a B-tree) that lets the database find rows without reading the whole table, like a book's index. <b>EXPLAIN</b> shows the plan the database chose for a query; <b>EXPLAIN ANALYZE</b> runs it and shows real timings.</p>`,
 why:`<p>Most slow pages in a database-backed app come down to a query reading far more rows than it returns: a missing index, an index that can't be used, or a plan built on stale statistics. Reading a plan turns "the DB is slow, let's add Redis" into "this query scans 400,000 rows to return 20; here's the index". That's one of the most valuable backend skills, and it's tested in interviews.</p>`,
 how:`<p><b>B-tree basics</b>: a B-tree on millions of rows is only about 3–4 levels deep, so a lookup touches a handful of pages instead of the whole table. It serves equality, ranges, sorting and prefix matches (<code>LIKE 'abc%'</code>), but not <code>LIKE '%abc'</code> or functions on the column (<code>lower(email)</code> needs an expression index).</p>
<p><b>Composite indexes</b>: <code>(category_id, created_at)</code> serves "category X, newest first" (filter on the left column, sort by the next). It doesn't help "newest across all categories". Put equality columns first, then range or sort columns.</p>
<p><b>Reading EXPLAIN (ANALYZE, BUFFERS)</b>:</p>
<ul><li><b>Seq Scan</b>: read every row.</li>
<li><b>Index Scan</b>: walk the index, fetch rows.</li>
<li><b>Index Only Scan</b>: answer from the index alone.</li>
<li><b>Bitmap Heap Scan</b>: collect many matches, then read pages.</li>
<li>Compare <code>rows=</code> (estimated) with <code>actual rows</code>: a big gap means stale statistics (run ANALYZE).</li>
<li><code>Buffers: shared hit</code> is pages from memory, <code>read</code> is pages from disk.</li>
<li>Look for "Rows Removed by Filter": a large number means wasted work.</li></ul>
<p><b>Costs</b>: every index slows inserts and updates and uses disk. Indexes exist for real queries, verified with EXPLAIN, not "just in case". Partial indexes (<code>WHERE status = 'published'</code>) keep them small.</p>`,
 code:[{t:"Read a plan before and after an index",src:`EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name, price_minor FROM products
WHERE category_id = 7 AND status = 'published'
ORDER BY created_at DESC LIMIT 20;

-- before (illustrative):
-- Limit  (actual time=182.4..182.4 rows=20)
--   -> Sort  (Sort Key: created_at DESC)  Sort Method: top-N heapsort
--     -> Seq Scan on products  (rows=48210)  Rows Removed by Filter: 351790
--        Buffers: shared hit=2112 read=7310

CREATE INDEX CONCURRENTLY products_cat_pub_created
  ON products (category_id, created_at DESC) WHERE status = 'published';
ANALYZE products;

-- after:
-- Limit  (actual time=0.06..0.11 rows=20)
--   -> Index Scan using products_cat_pub_created on products  (rows=20)
--        Buffers: shared hit=24`,note:"The 'after' plan reads 20 rows in index order and stops: no sort, no filter waste. Paste real plans into explain.dalibo.com to see where time goes."}],
 breaks:[
 ["Query slow, plan shows Seq Scan with huge 'Rows Removed by Filter'","No usable index for the WHERE/ORDER BY","Add a matching (often composite or partial) index; verify with EXPLAIN ANALYZE"],
 ["Index exists but isn't used","Function on the column, wrong column order, type mismatch, or low selectivity","Expression index (lower(email)), reorder columns, fix types; sometimes a seq scan is genuinely cheaper"],
 ["Plan changed overnight and got slow","Statistics drifted after big data changes","ANALYZE; check autovacuum/analyze ran; consider extended statistics for correlated columns"],
 ["Inserts got slower over months","Too many indexes on a write-heavy table","Find unused indexes (pg_stat_user_indexes idx_scan = 0) and drop them"],
 ["CREATE INDEX blocked all writes","Plain CREATE INDEX takes a lock that blocks writes","Use CREATE INDEX CONCURRENTLY (outside a transaction)"]],
 prod:`<p>Production teams review plans for new queries on realistic data volumes (a plan on 100 rows tells you nothing), watch for unused and duplicate indexes, and track index bloat. Tools like pganalyze, auto_explain (logs plans of slow queries automatically) and explain visualisers make this routine. At scale, the questions are the same; only the number of rows makes mistakes more expensive.</p>`,
 apply:`<p>Pick your app's catalogue listing query (with the large seed data loaded). Capture EXPLAIN (ANALYZE, BUFFERS), design an index, create it CONCURRENTLY in a migration, and capture the plan again. Record execution time and buffers before and after.</p>`,
 quiz:[{q:"Index on (category_id, created_at). Which query benefits most?",o:["WHERE created_at > now() - interval '1 day'","WHERE category_id = 5 ORDER BY created_at DESC","WHERE name LIKE '%pen%'","SELECT count(*) FROM products"],a:1,w:"It matches the leftmost column and the sort order."},
  {q:"EXPLAIN ANALYZE shows estimated rows 10, actual 200,000. What's likely?",o:["The index is perfect","Stale or missing statistics are misleading the planner","The disk is full","Nothing"],a:1,w:"Bad estimates lead to bad plans; ANALYZE and check correlated columns."},
  {q:"Why might an index on email not be used by WHERE lower(email) = $1?",o:["Indexes can't hold text","The query applies a function, so it needs an index on lower(email)","Postgres ignores indexes on strings","It will be used"],a:1,w:"Index the expression you query by, or store a normalised column."}]
},
l8c2:{
 basics:`<p><b>pg_stat_statements</b> is a Postgres extension that records every query shape with how many times it ran and how long it took in total. <b>VACUUM</b> is Postgres's background cleanup that reclaims space from old row versions and keeps it healthy.</p>`,
 why:`<p>Optimising by guess wastes days. The query that feels slow is often not the one costing the most; the expensive one is usually a fast query called millions of times. And Postgres has a failure mode many teams only learn about in an outage: in 2015 Sentry's database stopped accepting writes for hours because of <b>transaction ID wraparound</b>, which happens when vacuum falls behind on a busy table. Knowing what to watch prevents both.</p>`,
 how:`<p><b>Measure first</b>: pg_stat_statements groups queries by shape (parameters removed) and records calls, total time and mean time. Sort by <b>total time</b>: a 4 ms query called 200,000 times a day (800 s) costs more than a 3 s report run 10 times (30 s).</p>
<p><b>N+1 queries</b>: a page runs 1 query for a list and then 1 per item. In pg_stat_statements it shows as one short query shape with a huge call count; in app logs, as many identical queries per request. Fix with a JOIN or one <code>WHERE id = ANY($1)</code>.</p>
<p><b>Slow query logging</b>: <code>log_min_duration_statement = 200ms</code> logs outliers; <code>auto_explain</code> logs their plans too. <code>statement_timeout</code> stops runaway queries.</p>
<p><b>MVCC and vacuum</b>: Postgres never updates in place. An UPDATE writes a new row version and the old one becomes dead. Autovacuum removes dead versions (otherwise tables bloat) and "freezes" old rows. Transaction ids are 32-bit; if old rows aren't frozen before about 2 billion transactions, Postgres stops accepting writes to protect data. Long-running transactions (including idle sessions left "idle in transaction") block cleanup.</p>`,
 code:[{t:"Find the queries that cost the most",src:`-- once: shared_preload_libraries = 'pg_stat_statements' in postgresql.conf, restart, then:
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

SELECT calls, round(total_exec_time) AS total_ms, round(mean_exec_time, 2) AS mean_ms,
       rows, left(query, 90) AS query
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;

SELECT pg_stat_statements_reset();   -- start a fresh measurement window`},
 {t:"Health checks: long transactions, bloat, wraparound",src:`-- sessions holding transactions open (block vacuum, hold locks)
SELECT pid, state, now() - xact_start AS xact_age, left(query, 60)
FROM pg_stat_activity WHERE xact_start IS NOT NULL ORDER BY xact_start LIMIT 10;

-- dead rows and last autovacuum per table
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum, last_autoanalyze
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;

-- how close each database is to transaction id wraparound (about 2.1 billion is the hard limit)
SELECT datname, age(datfrozenxid) AS xid_age FROM pg_database ORDER BY 2 DESC;`,note:"Alert well before trouble: for example when xid_age passes 500 million, or when any transaction has been open for more than a few minutes."},
 {t:"Go: catch N+1 in development",src:`// a pgx tracer that counts queries per request (development only)
type countTracer struct{ n atomic.Int64 }
func (t *countTracer) TraceQueryStart(ctx context.Context, _ *pgx.Conn, _ pgx.TraceQueryStartData) context.Context {
	t.n.Add(1); return ctx
}
func (t *countTracer) TraceQueryEnd(context.Context, *pgx.Conn, pgx.TraceQueryEndData) {}
// cfg.ConnConfig.Tracer = tracer; log tracer.n per request and alert yourself above ~10`}],
 breaks:[
 ["Optimised the 'slow' query, nothing improved","Optimised by feel, not by total time","Use pg_stat_statements sorted by total_exec_time"],
 ["Page runs hundreds of identical queries","N+1 in a loop","JOIN or WHERE id = ANY($1); count queries per request in dev"],
 ["Table and indexes keep growing, queries slow down","Bloat: vacuum can't keep up or is blocked","Find long transactions; tune autovacuum per table; check n_dead_tup"],
 ["'database is not accepting commands to avoid wraparound data loss'","Transaction id wraparound: freezing fell behind","Emergency vacuum (follow the official procedure); monitor xid age so it never happens"],
 ["Connections stuck 'idle in transaction'","App opened a transaction and didn't finish (error path, network call inside)","idle_in_transaction_session_timeout; always commit or roll back (defer tx.Rollback)"]],
 prod:`<p>Production Postgres is monitored for: top queries by total time, connections by state, longest transaction age, replication lag, dead tuples, autovacuum activity, and transaction id age. Managed services (RDS, Cloud SQL, Neon, Supabase) expose most of these, but nobody watches them unless you set alerts. Teams set statement and idle-in-transaction timeouts per role, and review new queries on production-sized data.</p>`,
 apply:`<p>Enable pg_stat_statements in your compose Postgres, load-test your app's main pages for 2 minutes, and list the top 5 queries by total time. Find (or create, then fix) one N+1 and show the call count drop. Run the three health queries and note anything unusual.</p>`,
 quiz:[{q:"Which query should you optimise first?",o:["3 s mean, 10 calls/day","4 ms mean, 200,000 calls/day","50 ms mean, 5 calls/day","The newest one"],a:1,w:"Total time: about 800 s/day vs 30 s/day. Frequency multiplies everything."},
  {q:"How does N+1 show up in pg_stat_statements?",o:["One huge query","One short query shape with an enormous call count","It doesn't","As an error"],a:1,w:"Same statement, different parameters, called once per item."},
  {q:"What can a session left 'idle in transaction' for hours cause?",o:["Nothing","It blocks vacuum from cleaning dead rows (bloat, wraparound risk) and may hold locks","Faster queries","Lost commits"],a:1,w:"Set idle_in_transaction_session_timeout and always end transactions."}]
},
l8c3:{
 basics:`<p>Opening a database connection is expensive, so apps keep a <b>pool</b> of open connections and lend them to requests. When every connection in the pool is busy, new requests wait for one to come back.</p>`,
 why:`<p>Pool exhaustion is one of the most common causes of "the whole site is down, but the database looks fine". A few slow queries hold every connection, and checkout, login and the homepage all queue behind them. It's confusing in the moment because CPU and DB metrics look healthy. Knowing how pools behave, and setting timeouts and limits deliberately, prevents a whole class of outages.</p>`,
 how:`<p><b>Why pools are small</b>: each Postgres connection is a separate server process with its own memory (several MB). <code>max_connections</code> defaults to 100. More connections than CPU cores mostly adds contention, not throughput. A common starting point for a pool is a small multiple of the DB server's cores, then measure.</p>
<p><b>pgxpool defaults</b>: <code>MaxConns</code> defaults to the larger of 4 and the number of CPUs <i>on the app machine</i>, which is often not what you want. Every app instance has its own pool, so 10 instances × 20 connections = 200 connections at the database.</p>
<p><b>The failure</b>: 10 connections, an admin report holding one for 30 s, then month-end and 10 admins run it. Every connection is held, and every other request waits until timeouts fire. To users, the site is down.</p>
<p><b>Defences</b>:</p>
<ul><li>a statement timeout and context deadlines on every query</li>
<li>short transactions with no network calls inside them</li>
<li>a separate, smaller pool (or a read replica) for heavy reports and batch jobs</li>
<li>pool wait time as a metric with an alert</li>
<li>PgBouncer (transaction pooling) when many app instances need to share few database connections</li></ul>`,
 code:[{t:"Go: configure pgxpool deliberately",src:`cfg, err := pgxpool.ParseConfig(os.Getenv("DATABASE_URL"))
if err != nil {
	return nil, err
}
cfg.MaxConns = 20                       // chosen from DB cores and instance count, not the default
cfg.MinConns = 2
cfg.MaxConnLifetime = 30 * time.Minute  // recycle (helps after failovers and DNS changes)
cfg.MaxConnIdleTime = 5 * time.Minute
cfg.HealthCheckPeriod = 30 * time.Second
// server-side limits for this app's sessions
cfg.ConnConfig.RuntimeParams["statement_timeout"] = "5000"                     // ms
cfg.ConnConfig.RuntimeParams["idle_in_transaction_session_timeout"] = "10000" // ms
pool, err := pgxpool.NewWithConfig(ctx, cfg)

// a separate small pool for reports so they can't starve web traffic
reportCfg := cfg.Copy()
reportCfg.MaxConns = 3
reportCfg.ConnConfig.RuntimeParams["statement_timeout"] = "60000"`},
 {t:"Watch the pool from the app and from Postgres",src:`// expose these as metrics (e.g. every 10 s)
s := pool.Stat()
log.Info("pool", "total", s.TotalConns(), "acquired", s.AcquiredConns(), "idle", s.IdleConns(),
	"waiting_total", s.EmptyAcquireCount(), "acquire_wait_ms", s.AcquireDuration().Milliseconds())

-- in Postgres: connections by state and app
SELECT application_name, state, count(*) FROM pg_stat_activity GROUP BY 1, 2 ORDER BY 3 DESC;`,note:"EmptyAcquireCount counts acquires that had to wait because the pool was empty. If it climbs, you're queueing for connections."}],
 breaks:[
 ["Whole site times out, DB CPU at 30%","Pool exhausted by slow queries or long transactions","pool.Stat() shows all acquired and waits climbing; add statement timeouts, split heavy work into its own pool"],
 ["'too many connections' after scaling out","Instances × MaxConns exceeds max_connections","Lower per-instance pool size or add PgBouncer"],
 ["Requests hang indefinitely","No context deadline: acquire or query waits forever","Pass r.Context() with a timeout to every DB call"],
 ["Pool full of 'idle in transaction' connections","Transactions left open on error paths or across HTTP calls","defer tx.Rollback(ctx); no network calls inside transactions; idle-in-transaction timeout"],
 ["Errors right after a database failover","Pool holds dead connections","MaxConnLifetime, health checks, retry on connection errors"]],
 prod:`<p>Production setups size pools from the database side (max_connections, cores) divided across instances, run PgBouncer or a managed equivalent (RDS Proxy) when instance counts grow, and monitor pool wait time alongside request latency. Heavy analytics move to read replicas or a separate warehouse. Timeouts are configured per role in the database itself (<code>ALTER ROLE app SET statement_timeout = '5s'</code>) so they apply to every client.</p>`,
 apply:`<p>Find your app's current pool size and make it explicit with a reason. Add the pool stats log. Then reproduce exhaustion: an endpoint running <code>SELECT pg_sleep(30)</code>, hit it MaxConns times, and measure what happens to a normal page. Fix it with a statement timeout and a separate pool, and measure again.</p>`,
 quiz:[{q:"All pool connections are busy with slow queries. What do new fast queries do?",o:["Run anyway","Wait for a free connection, and may time out","Open unlimited new connections","Go to cache"],a:1,w:"That's why one slow pattern can take down unrelated pages."},
  {q:"10 app instances each have MaxConns 20; Postgres max_connections is 100. What happens at peak?",o:["Nothing","Connection errors: up to 200 connections wanted, 100 allowed","Postgres raises the limit","Pools share automatically"],a:1,w:"Pools are per instance. Size them together, or add PgBouncer."},
  {q:"Why is calling a payment API inside a DB transaction dangerous?",o:["It's harder to read","It holds locks and a pool connection for the whole network call; if that's slow, the pool drains","Payment APIs forbid it","It isn't"],a:1,w:"Keep transactions short; do network calls before or after (or via an outbox)."}]
},
l8c4:{
 basics:`<p>A <b>migration</b> is a versioned script that changes the database schema (add a column, create an index). <b>Zero-downtime</b> migrations change the schema while the app keeps serving traffic, even while old and new versions of the app run side by side during a deploy.</p>`,
 why:`<p>Schema changes are a top cause of self-inflicted outages: a migration that locks a big table for minutes, or a rename that breaks the old code still running during the deploy. GitHub built its gh-ost tool specifically because table changes on busy production databases kept causing trouble. The techniques here are what make "we deploy many times a day" possible.</p>`,
 how:`<p><b>During a deploy, old and new code run at the same time</b>, so every schema change must work with both. Use <b>expand → migrate → contract</b>:</p>
<ol><li><b>Expand</b>: add the new column or table; new code writes to both old and new.</li>
<li><b>Backfill</b> existing rows in small batches (a few thousand at a time), not one giant UPDATE that locks and bloats the table.</li>
<li>Switch reads to the new column.</li>
<li><b>Contract</b>: once no running code uses the old column, drop it in a later deploy.</li></ol>
<p><b>Lock traps in Postgres</b>:</p>
<ul><li><code>CREATE INDEX</code> blocks writes, so use <code>CREATE INDEX CONCURRENTLY</code> (no transaction; in goose, <code>-- +goose NO TRANSACTION</code>).</li>
<li>Adding a column with a constant default is fast since Postgres 11, but a volatile default still rewrites the table.</li>
<li><code>SET NOT NULL</code> scans the whole table: add <code>CHECK (col IS NOT NULL) NOT VALID</code>, <code>VALIDATE</code> it later, then set NOT NULL cheaply.</li>
<li>Even a quick ALTER needs a brief exclusive lock. If it waits behind a long query, every new query queues behind <i>it</i>. Always set <code>lock_timeout</code> on migrations and retry.</li></ul>
<p><b>Renames</b> are expand/contract too: add the new column, dual-write, backfill, switch reads, then drop the old one. Never rename in place on a live system.</p>`,
 code:[{t:"goose migrations that don't lock production",src:`-- 00012_products_title.sql
-- +goose Up
SET lock_timeout = '3s';                 -- fail fast instead of queueing everyone behind us
ALTER TABLE products ADD COLUMN title text;   -- fast: no default, nullable
-- +goose Down
ALTER TABLE products DROP COLUMN title;

-- 00013_products_title_index.sql
-- +goose NO TRANSACTION
-- +goose Up
CREATE INDEX CONCURRENTLY IF NOT EXISTS products_title_idx ON products (title);
-- +goose Down
DROP INDEX CONCURRENTLY IF EXISTS products_title_idx;

-- 00014_products_title_not_null.sql (after the backfill has run)
-- +goose Up
ALTER TABLE products ADD CONSTRAINT products_title_nn CHECK (title IS NOT NULL) NOT VALID;
ALTER TABLE products VALIDATE CONSTRAINT products_title_nn;   -- scans without blocking writes`},
 {t:"Backfill in small batches from Go",src:`for {
	tag, err := db.Exec(ctx,
		"UPDATE products SET title = name "+
			"WHERE id IN (SELECT id FROM products WHERE title IS NULL ORDER BY id LIMIT 2000)")
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return nil // done
	}
	time.Sleep(100 * time.Millisecond) // let normal traffic and vacuum breathe
}`,note:"Small batches keep each transaction short, avoid long row locks and let autovacuum keep up."}],
 breaks:[
 ["Deploy causes errors for a few minutes","Old code still running hits a renamed or dropped column","Expand/contract across separate deploys"],
 ["Site freezes during a migration","ALTER waits for a lock and everything queues behind it","Set lock_timeout and retry; run during low traffic; kill the long query blocking it"],
 ["Writes blocked while an index builds","Plain CREATE INDEX","CREATE INDEX CONCURRENTLY outside a transaction"],
 ["Huge UPDATE runs for an hour, table bloats","Backfill in one statement","Batches of a few thousand rows with pauses"],
 ["CONCURRENTLY failed halfway, index marked INVALID","Build interrupted or a constraint violated","DROP INDEX CONCURRENTLY the invalid one and rebuild"]],
 prod:`<p>Teams run migrations as a separate deploy step (before the new code for expand, after it for contract), with lock_timeout set by default, reviewed by someone who knows the locking rules, and tested against a production-sized copy. Tools like gh-ost and pt-online-schema-change (MySQL) or pg-osc and pgroll (Postgres) automate large table changes. The habit that matters most: every migration is written assuming the previous app version is still running.</p>`,
 apply:`<p>Do a full zero-downtime rename on your app (for example products.name → products.title) across three migrations and two code changes, with a load test running throughout. Show zero errors in the load test output. Include a CONCURRENTLY index and a NOT VALID constraint.</p>`,
 quiz:[{q:"Why not just run ALTER TABLE … RENAME COLUMN during a deploy?",o:["It's slow","Old code still running will query the old name and fail","Postgres can't rename","It deletes data"],a:1,w:"Old and new versions overlap during a deploy; both must work against the schema."},
  {q:"Why set lock_timeout on migrations?",o:["To speed them up","So a migration waiting for a lock fails fast instead of making every other query queue behind it","It's required","For logging"],a:1,w:"A waiting ALTER blocks everything queued after it."},
  {q:"Which statement builds an index without blocking writes?",o:["CREATE INDEX","CREATE INDEX CONCURRENTLY","REINDEX","CLUSTER"],a:1,w:"It takes longer and can't run inside a transaction, but writes continue."}]
}
},
lab:{
 setupNote:`<p>Paperly ships large development catalogue seeds, which gives you realistic volumes for plans. You'll measure, change one thing at a time, and measure again.</p>`,
 setup:`cd ~/stationery-commerce
# enable pg_stat_statements: add to the postgres service in a compose override
cat > compose.pgstats.yaml <<'YAML'
services:
  postgres:
    command: ["postgres", "-c", "shared_preload_libraries=pg_stat_statements", "-c", "log_min_duration_statement=200"]
YAML
docker compose -f compose.yaml -f compose.pgstats.yaml up -d
docker compose exec postgres psql -U stationery -d stationery -c "CREATE EXTENSION IF NOT EXISTS pg_stat_statements;"
grep -n "ParseConfig\\|MaxConns" internal/platform/database/database.go`,
 steps:[
 {s:"Load-test catalogue, search and product pages for 2 minutes (hey or k6), then list the top 5 queries by total time with calls and mean. Predict the top one first.",ok:"A table of the top 5 query shapes (calls, total ms, mean ms) and whether your prediction was right.",h:["<code>hey -z 120s -c 20 http://127.0.0.1:8080/products</code> plus a few other URLs in parallel.","Reset the stats right before the test with pg_stat_statements_reset()."]},
 {s:"EXPLAIN (ANALYZE, BUFFERS) the worst query. Write down what the plan says, design an index, add it in a goose migration with CREATE INDEX CONCURRENTLY, and measure again.",ok:"Plans before and after, execution time and buffers, and the migration file.",h:["Check 'Rows Removed by Filter' and whether a Sort node appears.","Remember <code>-- +goose NO TRANSACTION</code> for CONCURRENTLY."]},
 {s:"Read internal/platform/database/database.go. What MaxConns does Paperly get today on your machine? Set it explicitly with a written reason, and add statement_timeout and idle_in_transaction_session_timeout.",ok:"An explicit pool config with a comment explaining the numbers, and a test or manual proof that a 10 s query is cancelled.",h:["pgxpool's default is max(4, runtime.NumCPU()).","RuntimeParams on ConnConfig set per-session server settings."]},
 {s:"Prove the pool failure: add a temporary endpoint that runs pg_sleep(30), hit it MaxConns times, and measure a normal page's latency meanwhile. Then fix it (timeout and a separate pool) and measure again.",ok:"Latency of a normal page during the outage and after the fix, plus pool.Stat() output during both.",h:["Remove the temporary endpoint afterwards, or guard it behind a development flag.","pg_stat_activity shows the sleeping queries holding connections."]},
 {s:"Run the database health queries (long transactions, dead tuples, xid age) and do one zero-downtime column change with expand/contract while a load test runs.",ok:"Health query output with notes, and a load test summary showing zero errors during the migration sequence.",h:["Card 4 has the migration shapes.","Keep each step a separate deploy/restart of the app to simulate a real rollout."]}
 ],
 accept:["Top queries by total time, measured, with one optimised and proven by plans.","An explicit, reasoned pool configuration with server-side timeouts.","Reproduced pool exhaustion and a measured fix.","A zero-downtime schema change with zero errors under load."],
 stretch:"Add auto_explain (auto_explain.log_min_duration = 200ms) and a pgx tracer that counts queries per request; fail a test if any page exceeds a query budget you choose."
},
boss:["Explain why sorting by total time beats sorting by mean when picking what to optimise, with numbers.","Walk through renaming a column with zero downtime, deploy by deploy, including what each app version reads and writes.","A slow report took the whole site down while DB CPU was 30%. Explain the mechanism and three fixes."]
};
