/* Lap l5 "See everything": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l5={
goal:"Know when something is wrong before users tell you: metrics, logs and traces, percentiles, alerts that matter, and audit logs that hold up.",
res:[["Google SRE book: monitoring distributed systems","https://sre.google/sre-book/monitoring-distributed-systems/"],["Google SRE workbook: alerting on SLOs","https://sre.google/workbook/alerting-on-slos/"],["Prometheus docs: histograms and summaries","https://prometheus.io/docs/practices/histograms/"],["OpenTelemetry for Go","https://opentelemetry.io/docs/languages/go/"],["Dean & Barroso: The Tail at Scale (CACM 2013)","https://cacm.acm.org/research/the-tail-at-scale/"],["OWASP Logging Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html"]],
cards:{
l5c1:{
 basics:`<p><b>Metrics</b> are numbers over time (requests per second, error rate). <b>Logs</b> are records of individual events. <b>Traces</b> follow one request through every component it touches. Together they're called <b>observability</b>: being able to answer new questions about your system from the outside.</p>`,
 why:`<p>On 2 July 2019, a new firewall rule with an inefficient regular expression pushed Cloudflare's CPUs to 100% worldwide and caused errors for about 27 minutes. It was found fast because CPU and error metrics spiked the instant the rule shipped and could be lined up against the deploy. Without metrics, the first signal is users complaining, and the first hour goes to working out what's even wrong.</p>
<p>Each signal answers a different question, and using the wrong one wastes time: searching logs to see whether errors are rising is slow; using metrics to see why one user's request failed is impossible.</p>`,
 how:`<p><b>Metrics</b>: cheap and aggregated. "Is something wrong, since when, how bad?" Counters (only go up: requests, errors), gauges (go up and down: connections in use), histograms (distribution of values: latency).</p>
<p><b>Logs</b>: detailed and per event. "What happened to this request or user?" Structured, with request ids.</p>
<p><b>Traces</b>: one request as a tree of timed <i>spans</i> across services and DB calls. "Where did the time go?" Propagated with the W3C <code>traceparent</code> header; OpenTelemetry is the standard SDK.</p>
<p><b>Two checklists</b>:</p>
<ul><li><b>RED</b> for every service: <b>R</b>ate (requests/s), <b>E</b>rrors (failed fraction), <b>D</b>uration (latency distribution).</li>
<li><b>USE</b> for every resource (CPU, memory, disk, DB pool): <b>U</b>tilisation, <b>S</b>aturation, <b>E</b>rrors.</li></ul>
<p><b>Labels and cardinality</b>: metrics are split by labels (route, method, status class). Each unique label combination is a separate time series. Labelling by user id or full URL creates millions of series and can take down the monitoring system, so use route templates (<code>/orders/{number}</code>), not raw paths.</p>
<p><b>The usual flow</b>: an alert fires on a metric → a dashboard narrows it (which route, since when, which instance) → traces show which span is slow → logs show the exact error.</p>`,
 code:[{t:"Go: RED metrics with prometheus/client_golang",src:`import (
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

var (
	reqs = promauto.NewCounterVec(prometheus.CounterOpts{
		Name: "http_requests_total", Help: "HTTP requests by route, method and status class.",
	}, []string{"route", "method", "code"})
	dur = promauto.NewHistogramVec(prometheus.HistogramOpts{
		Name: "http_request_duration_seconds", Help: "Request latency.",
		Buckets: []float64{.005, .01, .025, .05, .1, .25, .5, 1, 2.5, 5},
	}, []string{"route", "method"})
)

// route must be the pattern ("GET /orders/{number}"), never the raw URL, to keep cardinality low
func instrument(route string, h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rec := &statusRecorder{ResponseWriter: w, status: 200}
		h.ServeHTTP(rec, r)
		reqs.WithLabelValues(route, r.Method, fmt.Sprintf("%dxx", rec.status/100)).Inc()
		dur.WithLabelValues(route, r.Method).Observe(time.Since(start).Seconds())
	})
}

// mux.Handle("GET /metrics", promhttp.Handler())   // serve on an internal port or protect it`,note:"Go 1.22+'s ServeMux exposes the matched pattern as r.Pattern, which is a convenient low-cardinality route label."},
 {t:"PromQL: the RED questions",src:`# rate: requests per second by route
sum by (route) (rate(http_requests_total[5m]))
# errors: fraction of 5xx
sum(rate(http_requests_total{code="5xx"}[5m])) / sum(rate(http_requests_total[5m]))
# duration: p95 latency by route, from histogram buckets
histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))`}],
 breaks:[
 ["Monitoring system slows or crashes","High-cardinality labels (user id, raw URL, request id)","Use route patterns and bounded label values; drop offending labels"],
 ["Alert says errors are high but you can't tell where","Metrics without route/status labels","Add route and status-class labels"],
 ["Can't connect a slow request to its cause","No trace or request id across services and logs","Propagate traceparent; log the trace/request id"],
 ["Dashboards look fine while users suffer","Only averages and only server-side metrics","Percentiles; synthetic checks from outside"],
 ["/metrics exposes internal data publicly","Endpoint on the public port","Internal port, network policy, or auth"]],
 prod:`<p>A common open-source stack is Prometheus (or a hosted equivalent) for metrics, Grafana for dashboards, Loki or Elasticsearch for logs, and Tempo or Jaeger for traces, all fed by OpenTelemetry instrumentation. Commercial platforms (Datadog, New Relic, Grafana Cloud) bundle the same ideas. Teams standardise metric names and labels across services so one dashboard template works everywhere.</p>`,
 apply:`<p>Add RED metrics to your app (with client_golang, or by extending a hand-written /metrics if you want to avoid the dependency; write down which and why). Run Prometheus and Grafana locally via Docker, scrape the app, and build three panels: rate, error ratio and p95 by route.</p>`,
 quiz:[{q:"Which tells you the login error rate tripled at 14:05?",o:["A single log line","Metrics","A trace","A code review"],a:1,w:"Rates over time are a metric's job; then logs and traces explain why."},
  {q:"Why must the route label be '/orders/{number}' and not the raw URL?",o:["Style","Each distinct label value creates a new time series; raw URLs explode cardinality","Prometheus can't store slashes","Security"],a:1,w:"Unbounded labels can overload the monitoring system."},
  {q:"RED stands for…",o:["Read, Execute, Delete","Rate, Errors, Duration","Redundancy, Elasticity, Durability","Requests, Events, Dashboards"],a:1,w:"RED for request-driven services; USE for resources."}]
},
l5c2:{
 basics:`<p>A <b>percentile</b> says what fraction of requests were faster than a value: p50 (median) means half were faster; p99 means 99% were faster and 1% slower. The slow end of the distribution is called the <b>tail</b>.</p>`,
 why:`<p>Averages describe nobody. If 99 requests take 10 ms and one takes 2,000 ms, the average is about 30 ms, a number no request actually experienced. In Google's paper <i>The Tail at Scale</i>, Dean and Barroso showed why the tail dominates at scale: if each backend call is slow 1% of the time and a page calls 100 backends, then 1 − 0.99<sup>100</sup> ≈ 63% of page loads hit at least one slow call. The rare case becomes the common user experience.</p>`,
 how:`<p><b>Report p50, p95, p99</b> (and max for debugging) with the sample size and time window. "p99 = 1.1 s over 12,000 requests in 10 minutes" is a measurement; "the API is fast" isn't.</p>
<p><b>Why the tail is slow</b>: it's rarely random. Common causes:</p>
<ul><li>lock waits (hot inventory rows)</li>
<li>garbage collection pauses</li>
<li>connection pool waits</li>
<li>cold caches</li>
<li>CPU throttling in containers</li>
<li>a slow dependency</li>
<li>the biggest customers (largest carts, longest histories)</li></ul>
<p>The tail is where your interesting bugs live.</p>
<p><b>Histograms, not averages</b>: record latency into histogram buckets. You can add bucket counts from many instances and compute an accurate percentile across all of them. You can't combine per-instance averages or per-instance percentiles correctly ("average of p99s" is not the p99).</p>
<p><b>Bucket choice</b>: percentiles from histograms are estimates between bucket edges, so place bucket boundaries around your targets (if your goal is 300 ms, have edges at 250 and 500).</p>
<p><b>Coordinated omission</b>: a load tester that waits for each response before sending the next under-reports tail latency when the server stalls. Tools like wrk2 and k6's constant-arrival-rate mode fix the request rate instead.</p>`,
 code:[{t:"Compute percentiles yourself (to understand what tools do)",src:`// nearest-rank percentile on a sorted slice
func percentile(sorted []time.Duration, p float64) time.Duration {
	if len(sorted) == 0 {
		return 0
	}
	idx := int(math.Ceil(p/100*float64(len(sorted)))) - 1
	if idx < 0 {
		idx = 0
	}
	return sorted[idx]
}
// durations collected in a test or load run:
// sort.Slice(d, func(i, j int) bool { return d[i] < d[j] })
// fmt.Println("p50", percentile(d, 50), "p95", percentile(d, 95), "p99", percentile(d, 99), "n", len(d))`},
 {t:"Load test that doesn't hide the tail",src:`# k6 constant-arrival-rate: 50 requests/second regardless of how slow responses get
cat > login.js <<'EOF'
import http from 'k6/http';
export const options = {
  scenarios: { steady: { executor: 'constant-arrival-rate', rate: 50, timeUnit: '1s',
                         duration: '2m', preAllocatedVUs: 100 } },
  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],
};
export default function () {
  http.post('http://127.0.0.1:8080/login', { email: 'a@example.test', password: 'wrongpassword1' });
}
EOF
docker run --rm -i --network host grafana/k6 run - < login.js`,note:"Watch out: repeated failed logins from one IP will hit the login rate limiter and return fast 429s, which flatters the numbers. Use several test accounts or measure the limiter separately."}],
 breaks:[
 ["Dashboard average fine, users complain about slowness","Average hides the tail","Plot p95/p99 next to p50"],
 ["p99 across the fleet looks wrong","Averaged per-instance percentiles","Aggregate histogram buckets, then compute the quantile"],
 ["Load test says p99 is fine, production disagrees","Coordinated omission (closed-loop load tool)","Constant arrival rate (k6, wrk2), realistic data"],
 ["p99 jumps after raising the bcrypt cost","More CPU per login; requests queue under concurrency","Measure the trade-off under realistic concurrency; scale CPU or tune the cost"],
 ["Percentile values jump in steps","Histogram buckets too coarse around the target","Add bucket boundaries near your SLO threshold"]],
 prod:`<p>Production SLOs are written on percentiles ("99% of checkout requests under 800 ms"), measured from histograms at the load balancer or service. Teams track tail latency per endpoint and per dependency, and use hedged or tied requests (send a duplicate to another replica after a delay) for read paths where the tail hurts, as described in <i>The Tail at Scale</i>. Continuous profiling helps explain tail spikes (GC, lock contention).</p>`,
 apply:`<p>Run the k6 script against a page in your app at a fixed rate, record p50/p95/p99/max, then add CPU contention (stress-ng) or throttle the container and run again. Explain which percentile moved most and why.</p>`,
 quiz:[{q:"Why record latency as histograms rather than averages per instance?",o:["They use less memory","Histogram buckets can be summed across instances to compute accurate percentiles; averages can't","Averages are illegal","Dashboards need them"],a:1,w:"You can't recover a fleet-wide p99 from per-instance averages or p99s."},
  {q:"Each of 100 backend calls is slow 1% of the time. About what fraction of page loads hit at least one slow call?",o:["1%","10%","63%","99%"],a:2,w:"1 − 0.99^100 ≈ 0.63: fan-out turns rare tails into common experiences."},
  {q:"What is coordinated omission in load testing?",o:["Missing metrics labels","A load tool that waits for slow responses and so sends fewer requests during stalls, under-reporting tail latency","Dropping logs","A network bug"],a:1,w:"Use a constant arrival rate to measure what users would really see."}]
},
l5c3:{
 basics:`<p>An <b>alert</b> notifies a person when something needs attention. A <b>page</b> wakes someone up; a <b>ticket</b> waits for working hours. A <b>runbook</b> is a short document telling the responder what to check and do.</p>`,
 why:`<p>Alerts that fire constantly get ignored, and then the real one is missed. In the 2013 Target breach, Bloomberg Businessweek reported that Target's malware-detection tools raised alerts as attackers set up, but the alerts weren't acted on; about 40 million card numbers were stolen. Alert fatigue is a security failure, not just an operations annoyance.</p>
<p>In India, CERT-In's 2022 directions require organisations to report certain cyber incidents within 6 hours and keep logs for 180 days, so detecting incidents quickly is also a compliance requirement.</p>`,
 how:`<p><b>Good alerts</b>:</p>
<ul><li>fire on <b>symptoms users feel</b> (error rate, latency, failed checkouts), not on every cause (CPU at 80% may be fine)</li>
<li>are <b>actionable</b> (someone can do something now)</li>
<li>have a <b>duration</b> ("for 10 minutes") to skip blips</li>
<li>link to a <b>runbook</b></li>
<li>are routed by urgency (page vs ticket)</li></ul>
<p><b>Thresholds from baselines</b>: set them from measured normal behaviour and seasonality (the logs lap), then review: if an alert fired and nobody needed to act, change or delete it.</p>
<p><b>Security alerts worth having</b>:</p>
<ul><li>login failure rate and distinct failing accounts above baseline</li>
<li>login successes from new countries or ASNs for admin accounts</li>
<li>a new admin role granted</li>
<li>spikes of 401/403 on sensitive routes</li>
<li>unusual data export volume</li>
<li>audit log writes failing</li></ul>
<p><b>SLO burn-rate alerts</b> (covered in the cloud lap) page when you're spending your error budget too fast, which catches both sudden outages and slow degradation with few false alarms.</p>
<p><b>Runbook content</b>: what the alert means, the first three checks with exact commands or links, how to mitigate, who to escalate to.</p>`,
 code:[{t:"Prometheus alert rules: a symptom alert and a security alert",src:`groups:
- name: paperly
  rules:
  - alert: HighErrorRate
    expr: |
      sum(rate(http_requests_total{code="5xx"}[5m])) / sum(rate(http_requests_total[5m])) > 0.02
    for: 10m
    labels: { severity: page }
    annotations:
      summary: "More than 2% of requests failing for 10 minutes"
      runbook: "https://wiki.example/runbooks/high-error-rate"

  - alert: LoginFailureSpike
    expr: |
      sum(rate(login_attempts_total{result="bad_password"}[10m]))
        > 3 * sum(rate(login_attempts_total{result="bad_password"}[10m] offset 1w))
    for: 10m
    labels: { severity: ticket }
    annotations:
      summary: "Login failures over 3x the same time last week"
      runbook: "https://wiki.example/runbooks/login-failures"`,note:"The second rule compares with the same window a week earlier (offset 1w), which handles normal daily and weekly patterns."}],
 breaks:[
 ["Team ignores pages","Too many non-actionable alerts","Delete or downgrade alerts nobody acted on; review weekly"],
 ["Outage noticed by customers first","Alerts on causes (CPU) not symptoms (errors, latency)","Symptom-based alerts on RED metrics; synthetic checks"],
 ["Alert fires every Monday morning","Static threshold ignoring seasonality","Compare with the same time last week; use ratios"],
 ["Responder doesn't know what to do at 3 a.m.","No runbook","Runbook link in every alert, tested in drills"],
 ["Attack in progress, no alert","No security signals monitored","Alerts on login anomalies, privilege changes, export volume"]],
 prod:`<p>On-call teams track pages per week and the share that were actionable, and treat a noisy alert as a bug. Alertmanager (or PagerDuty, Opsgenie) handles routing, grouping, silencing during maintenance, and escalation. Security alerts often flow to a SIEM with their own triage process. Mature teams run "game days" where alerts are triggered on purpose to test detection and runbooks.</p>`,
 apply:`<p>Write two alert rules for your app (an error-rate symptom alert and a login-failure alert compared with a baseline) and a 10-line runbook for each. Run Prometheus locally with the rules, trigger each one deliberately, and confirm it fires and resolves.</p>`,
 quiz:[{q:"Which is the better alert?",o:["Any single 401","Login failure rate over 3x baseline for 10 minutes, with a runbook","CPU above 50%","Every request from abroad"],a:1,w:"Baseline-relative, sustained, actionable."},
  {q:"What's the main cost of too many alerts?",o:["Storage","People stop responding, and the real one gets missed","Network","None"],a:1,w:"Alert fatigue turns monitoring into noise."},
  {q:"Why does 'offset 1w' help a login alert?",o:["It's faster","It compares with the same hour last week, so normal weekly patterns don't trigger it","It hides errors","It's required by Prometheus"],a:1,w:"Seasonality-aware baselines cut false alarms."}]
},
l5c4:{
 basics:`<p>An <b>audit log</b> records who did what, to what, when, and from where, for actions that matter (logins, role changes, price edits, refunds, data exports). Unlike debug logs, it's business data that must be complete and hard to tamper with.</p>`,
 why:`<p>After an incident, the audit log answers the questions that decide everything: what did the attacker change, which accounts did they touch, can we prove what happened? Attackers with admin access try to delete their tracks, and regulators and customers ask for evidence. CERT-In's 2022 directions require organisations in India to keep logs for 180 days. An audit log the app itself can delete fails all of these.</p>`,
 how:`<p><b>What to record</b>: actor (user id, role), action, target (type and id), before/after values for changes, timestamp (UTC), source IP, user agent, request id, and outcome (success or denied: denied attempts are often the most interesting).</p>
<p><b>Same transaction</b>: write the audit row in the same database transaction as the change, so you never get a change without its record, or a record of a change that rolled back.</p>
<p><b>Append-only</b>: the app's database role can INSERT and SELECT but not UPDATE or DELETE audit rows (see the ship-safely lap). For stronger guarantees, ship audit events somewhere the app can't modify: a separate database, object storage with object lock, or a SIEM.</p>
<p><b>Tamper evidence</b>: hash-chaining (each row stores a hash of the previous row's hash plus its own content) makes edits detectable, because changing one row breaks every hash after it.</p>
<p><b>Privacy</b>: audit logs are full of personal data. Store ids rather than full details where possible, control who can read them, and define retention.</p>`,
 code:[{t:"Postgres + Go: audit in the same transaction, append-only for the app",src:`-- schema (Paperly has audit_events; this is the shape to aim for)
CREATE TABLE audit_events (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor_id bigint, actor_role text NOT NULL,
  action text NOT NULL, target_type text NOT NULL, target_id text NOT NULL,
  before jsonb, after jsonb,
  ip inet, request_id text, outcome text NOT NULL DEFAULT 'success'
);
REVOKE UPDATE, DELETE, TRUNCATE ON audit_events FROM paperly_app;

// Go: the change and its audit row commit or roll back together
err := pgx.BeginTxFunc(ctx, db, pgx.TxOptions{}, func(tx pgx.Tx) error {
	var oldPrice int64
	if err := tx.QueryRow(ctx, "SELECT price_minor FROM sku_prices WHERE sku_id=$1 AND valid_until IS NULL FOR UPDATE", sku).Scan(&oldPrice); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, "UPDATE sku_prices SET price_minor=$2 WHERE sku_id=$1 AND valid_until IS NULL", sku, newPrice); err != nil {
		return err
	}
	_, err := tx.Exec(ctx,
		"INSERT INTO audit_events (actor_id, actor_role, action, target_type, target_id, before, after, ip, request_id) "+
			"VALUES ($1, $2, 'price.update', 'sku', $3, $4, $5, $6, $7)",
		admin.ID, admin.Role, strconv.FormatInt(sku, 10),
		map[string]any{"price_minor": oldPrice}, map[string]any{"price_minor": newPrice}, ip, reqID)
	return err
})`,note:"Log denied attempts too (outcome 'denied'), for example a customer trying an admin route: that's often the earliest sign of someone probing."}],
 breaks:[
 ["Attacker removed their admin actions from the log","App role can UPDATE/DELETE audit rows","Revoke those privileges; ship events to an external store"],
 ["Change recorded but it actually rolled back (or vice versa)","Audit written outside the change's transaction","Same transaction for change and audit row"],
 ["Can't tell what a price was before an edit","Only 'who and when' recorded, no before/after","Store before/after values for changes"],
 ["Audit log has full addresses and phone numbers","Copying whole objects into the log","Store ids and changed fields; restrict read access"],
 ["Audit data gone after 30 days","Retention not defined","Set retention per policy and law (e.g. 180 days under CERT-In directions)"]],
 prod:`<p>Production audit trails are append-only, streamed to a separate store (a SIEM, a write-once bucket), searchable by actor and target, and covered by retention policies. Cloud providers keep their own audit logs (AWS CloudTrail, GCP Audit Logs), which should be enabled and protected in every account. Security teams alert on audit events directly: new admin, MFA disabled, bulk export, audit pipeline failure.</p>`,
 apply:`<p>Review your app's audit events: list which actions are recorded, check they're written in the same transaction as the change, add before/after values and denied attempts where missing, and revoke UPDATE/DELETE on the audit table for the app role. Write a test that a rolled-back change leaves no audit row.</p>`,
 quiz:[{q:"Why write the audit row in the same DB transaction as the change?",o:["Speed","So the change and its record commit or roll back together","Postgres requires it","To save disk"],a:1,w:"Otherwise a crash or rollback leaves the audit trail wrong."},
  {q:"What should the app's DB role be allowed to do on the audit table?",o:["Everything","INSERT and SELECT only","Nothing","DROP"],a:1,w:"Append-only for the app makes covering tracks much harder."},
  {q:"Why log denied attempts, not just successful actions?",o:["They're required by Postgres","They often reveal someone probing for access before they succeed","They're faster to store","They replace metrics"],a:1,w:"A burst of denied admin actions is an early warning."}]
}
},
lab:{
 setupNote:`<p>Paperly's /metrics deliberately exposes only a request total and uptime, without extra dependencies. You'll decide how to add proper RED metrics (the Prometheus client library vs a small hand-written histogram), run Prometheus and Grafana locally, and measure a real trade-off.</p>`,
 setup:`cd ~/stationery-commerce
curl -s http://127.0.0.1:8080/metrics
# local Prometheus + Grafana (scrape the host's port 8080)
mkdir -p ~/obs && cat > ~/obs/prometheus.yml <<'YAML'
global: { scrape_interval: 5s }
scrape_configs:
  - job_name: paperly
    static_configs: [{ targets: ['host.docker.internal:8080'] }]
YAML
docker run -d --name prom -p 127.0.0.1:9090:9090 --add-host=host.docker.internal:host-gateway \\
  -v ~/obs/prometheus.yml:/etc/prometheus/prometheus.yml prom/prometheus
docker run -d --name grafana -p 127.0.0.1:3000:3000 grafana/grafana`,
 steps:[
 {s:"Decide and record: add RED metrics with prometheus/client_golang, or extend the hand-written /metrics with per-route counters and a latency histogram. Write the trade-off (dependency, correctness, effort) in a short decision record.",ok:"A decision record with the choice, the alternative, and what would make you change your mind.",h:["The existing comment in observability.go explains why it avoided a dependency.","A hand-written histogram needs atomic counters per bucket per route; client_golang does this for you."]},
 {s:"Implement it: request counter by route pattern, method and status class; latency histogram by route; login attempts by result (ok, bad_password, unknown_user, rate_limited).",ok:"/metrics shows the new series; PromQL in Prometheus returns rate, error ratio and p95 by route.",h:["Use r.Pattern (Go 1.22+) or the pattern you registered as the route label.","Card 1 has the PromQL for each RED question."]},
 {s:"Measure a real trade-off: predict login p95 at bcrypt cost 10 vs 12 with 20 concurrent users, then measure with k6 at a constant arrival rate. Compare with your prediction.",ok:"A table of predicted vs measured p50/p95/p99 for both costs, with request counts and duration.",h:["Use several test accounts so the login rate limiter doesn't return fast 429s and flatter the numbers.","Card 2's k6 script is the starting point."]},
 {s:"Add two alert rules (5xx ratio and login failures vs last week) and a runbook for each. Trigger both on purpose and watch them fire and resolve in Prometheus.",ok:"Screenshots or output of both alerts firing and resolving, and the two runbooks.",h:["Load rules with a rule_files entry in prometheus.yml and restart the container.","Make a temporary endpoint return 500 to trigger the first; a failed-login loop for the second."]},
 {s:"Audit review: check which admin actions write audit_events, that each is in the same transaction as the change, that before/after values are stored, and whether the app role can delete audit rows.",ok:"A short table of audited actions with gaps fixed, and a test proving a rolled-back change leaves no audit row.",h:["grep -n 'audit_events' -r internal","Pair this with the database roles from the ship-safely lab."]}
 ],
 accept:["A recorded decision on how metrics are implemented.","RED metrics and login outcome metrics exposed and queried in Prometheus.","Measured bcrypt cost vs latency trade-off against your prediction.","Two working alerts with runbooks, triggered and resolved.","Audit coverage reviewed, gaps fixed, rollback test passing."],
 stretch:"Add OpenTelemetry tracing (HTTP server spans plus pgx query spans) exported to a local Jaeger or Tempo, and find the slowest span in a checkout request."
},
boss:["Explain RED and USE, and name one Paperly metric for each letter.","Why is the average misleading, and why does fan-out make the tail matter more? Give the numbers.","Write the runbook for 'login failures 3x last week' from memory: first three checks, mitigation, escalation."]
};
