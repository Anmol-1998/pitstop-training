/* Lap l1 "Read the logs": rich content merged onto the base lap by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l1={
goal:"Make logs worth reading, query gigabytes in seconds, and trace an attacker who rotates IPs.",
res:[["OWASP Logging Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html"],["OWASP Top 10 A09: logging and monitoring failures","https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/"],["jq manual","https://jqlang.org/manual/"],["OverTheWire Bandit: shell practice as a game","https://overthewire.org/wargames/bandit/"],["Go log/slog package","https://pkg.go.dev/log/slog"]],
cards:{
l1c1:{
 basics:`<p>An <b>access log</b> has one line per HTTP request: when, from where, what was asked, the result, how long it took. An <b>application log</b> records what the code decided. <b>Structured</b> logs are key/value (usually JSON) instead of free text, so tools can filter and count them reliably.</p>`,
 why:`<p>Logs are the only record of what happened after the fact. When they're missing the right fields, an investigation simply stops. "Security Logging and Monitoring Failures" is its own category in the OWASP Top 10 (A09:2021) because this is so common.</p>
<p>Breaches also tend to be discovered late. IBM's <i>Cost of a Data Breach</i> report for 2023 put the average time to identify a breach at about 200 days. Whatever your logs didn't capture during that time is gone for good.</p>
<p>When a company is attacked, its team can trace an attacker who rotates IPs and accounts. That is only possible because the logs held fields the attacker couldn't cheaply change. This card is about choosing those fields <i>before</i> you need them.</p>`,
 how:`<p>For each field, ask: <b>does the attacker control it cheaply?</b></p>
<table><tbody>
<tr><td><b>Cheap to change</b></td><td>IP (proxies, botnets, cloud VMs), user agent (one header), timing (a sleep)</td></tr>
<tr><td><b>Costly to change</b></td><td>target account or resource, request sequence (real users load the login page before posting it), session behaviour (no cookie, new cookie every time), client fingerprint (TLS or header order), network owner (ASN)</td></tr>
</tbody></table>
<p><b>The minimum useful request log</b>: timestamp in UTC with milliseconds, request id, method, path (without secrets), status, duration, response bytes, client IP (the real one, see the networking laps), user id or "-", a <i>hash</i> of the session id, and the user agent. Add the outcome for security events: login ok / bad password / unknown user / rate limited.</p>
<p><b>Never log</b>: passwords, raw session tokens or API keys, full card numbers, or request bodies wholesale. Hash or truncate identifiers when you only need to correlate.</p>
<p><b>Structured beats text</b>: <code>{"status":401,"user":"u_42"}</code> can't be misparsed. A free-text line with a user agent containing spaces breaks every <code>awk '{print $9}'</code>, and a user agent containing a newline can forge a fake log line (log injection). JSON encoding escapes both.</p>`,
 code:[{t:"Go: one structured log line per request (log/slog)",src:`package httpx

import (
	"crypto/sha256"
	"encoding/hex"
	"log/slog"
	"net/http"
	"time"
)

// statusRecorder captures the status code the handler wrote.
type statusRecorder struct {
	http.ResponseWriter
	status int
	bytes  int
}

func (r *statusRecorder) WriteHeader(code int) { r.status = code; r.ResponseWriter.WriteHeader(code) }
func (r *statusRecorder) Write(b []byte) (int, error) {
	if r.status == 0 {
		r.status = http.StatusOK
	}
	n, err := r.ResponseWriter.Write(b)
	r.bytes += n
	return n, err
}

// sessionHash lets you correlate requests from one session without logging the secret.
func sessionHash(r *http.Request) string {
	c, err := r.Cookie("session")
	if err != nil {
		return "-"
	}
	sum := sha256.Sum256([]byte(c.Value))
	return hex.EncodeToString(sum[:6]) // 12 hex chars is enough to correlate
}

func AccessLog(log *slog.Logger, userID func(*http.Request) string, clientIP func(*http.Request) string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			rec := &statusRecorder{ResponseWriter: w}
			next.ServeHTTP(rec, r)
			log.InfoContext(r.Context(), "http request",
				"request_id", w.Header().Get("X-Request-ID"),
				"method", r.Method,
				"path", r.URL.Path, // path only: query strings can carry tokens
				"status", rec.status,
				"bytes", rec.bytes,
				"duration_ms", time.Since(start).Milliseconds(),
				"ip", clientIP(r),
				"user", userID(r),
				"sid", sessionHash(r),
				"ua", r.UserAgent(),
			)
		})
	}
}`,note:"Output with <code>slog.NewJSONHandler</code>: <code>{\"time\":\"2026-12-22T08:31:07.412Z\",\"level\":\"INFO\",\"msg\":\"http request\",\"request_id\":\"9f2c…\",\"method\":\"POST\",\"path\":\"/login\",\"status\":401,…}</code>. Note: the user id must be read <i>after</i> the handler ran if the handler is what logs the user in."}],
 breaks:[
 ["Investigation stalls at 'many IPs, no pattern'","No user id or session field: nothing stable to pivot on","Add user and session-hash fields now; you can't add them retroactively"],
 ["A password appears in the logs","Request bodies or form values logged 'for debugging'","Search logs for the field name (grep -i password); remove the logging; rotate exposed credentials; add a test that fails if secrets appear"],
 ["Events from two servers can't be lined up","Local time without a zone, or clock drift","Log UTC in RFC 3339 with milliseconds; run NTP/chrony on every host"],
 ["awk counts are wrong for some lines","Free-text format with spaces in fields (user agent)","Switch to JSON and use jq; or parse with a real parser"],
 ["Fake log lines appear","Log injection: a newline in a header written into a text log","Structured (JSON) logging escapes control characters"],
 ["Logs vanish after a container restart","Logs written inside the container, not collected","Log to stdout; ship with the platform's collector (Docker logging driver, Fluent Bit, CloudWatch)"]],
 prod:`<p>Production systems centralise logs (Grafana Loki, Elasticsearch/OpenSearch, CloudWatch, Datadog) so one query covers every server. Typical setups keep 7–30 days "hot" and searchable and archive longer for compliance. Security-relevant logs are often shipped somewhere the application itself can't delete them.</p>
<p>Request ids are propagated across services (the W3C <code>traceparent</code> header), so one id finds a request in every system it touched. Teams agree on a field schema (for example OpenTelemetry semantic conventions or Elastic Common Schema) so <code>user.id</code> means the same thing everywhere.</p>
<p>Logs cost money by volume. Teams sample noisy, low-value debug logs, but never sample security events (logins, permission changes, admin actions).</p>`,
 apply:`<p>Add the middleware (or extend your app's existing request log) so every request produces one JSON line with all the fields above. Prove it: make a failed login and a successful one, then show both lines with <code>jq</code>. Add a test that sends a request with a password field and asserts the password string never appears in the captured log output.</p>`,
 quiz:[{q:"Which field is cheapest for an attacker to rotate?",o:["The account they're targeting","Their IP address","The order of requests their script makes","Their TLS client fingerprint"],a:1,w:"Residential proxies and cloud VMs make a new IP per request almost free. Goals, behaviour and fingerprints cost more to change."},
  {q:"You want to correlate a user's requests within one session without exposing the session token. What do you log?",o:["The raw cookie value","A truncated hash of the token","Nothing","The user's password hash"],a:1,w:"A hash is stable per session (good for correlation) but useless for hijacking."},
  {q:"Two servers' logs disagree by 3 minutes about when an attack started. The most likely cause?",o:["The attacker edited logs","Clock drift or mixed time zones","DNS","Log sampling"],a:1,w:"Log in UTC and keep clocks synced with NTP; otherwise timelines across systems can't be trusted."}]
},
l1c2:{
 basics:`<p>Unix tools are small programs you chain with <code>|</code> (a pipe): the output of one becomes the input of the next. <code>grep</code> filters lines, <code>awk</code> picks columns, <code>sort</code> orders, <code>uniq -c</code> counts repeats, <code>head</code> shows the top, <code>jq</code> does the same for JSON.</p>`,
 why:`<p>In an incident you have minutes, the logs are gigabytes, and the dashboards may not have the question you need. Engineers who can turn a question into a one-line pipeline answer in seconds what others spend an hour scrolling for. The same thinking (filter, extract, group, count, sort) is exactly what SIEM queries, LogQL and SQL do, so learning it once pays off everywhere.</p>`,
 how:`<p>Every log question has the same shape: <b>filter</b> the lines you care about → <b>extract</b> the field → <b>group and count</b> → <b>sort</b> → <b>top N</b>.</p>
<p><b>Why <code>sort</code> before <code>uniq -c</code></b>: uniq only collapses <i>adjacent</i> duplicates. Unsorted, one IP shows up in many separate runs and gets counted in pieces.</p>
<p><b>Single pass with awk</b>: <code>awk '{c[$1]++} END{for(k in c) print c[k], k}'</code> counts in one pass using a hash map; no sort of the whole file is needed, only of the (much smaller) result. Faster on huge files, but it holds every distinct key in memory.</p>
<p><b>Speed</b>: <code>LC_ALL=C</code> makes sort and grep compare bytes instead of locale rules, often several times faster. <code>zgrep</code>/<code>zcat</code> read rotated .gz logs without unpacking. <code>grep -F</code> treats the pattern as a fixed string (faster, no regex surprises).</p>
<p><b>Time buckets</b>: cut the timestamp to the minute or hour (<code>cut -c1-16</code> on ISO time) and count per bucket to see when something started.</p>`,
 code:[{t:"Text logs (combined format): the core one-liners",src:`# top 10 client IPs
awk '{print $1}' access.log | LC_ALL=C sort | uniq -c | sort -rn | head
# status code breakdown
awk '{print $9}' access.log | sort | uniq -c | sort -rn
# failed logins per minute (field 4 looks like [22/Dec/2026:08:31:07, so chars 2-18 = minute)
grep 'POST /login' access.log | awk '$9==401 {print substr($4,2,17)}' | uniq -c
# one pass, no big sort: requests per IP with awk
awk '{c[$1]++} END{for(ip in c) print c[ip], ip}' access.log | sort -rn | head
# rotated, compressed logs too
zcat -f access.log* | grep -F ' 401 ' | wc -l`,note:"Field numbers ($1, $9) assume the nginx/Apache combined format. Check one line first: <code>head -1 access.log | awk '{for(i=1;i<=NF;i++) print i, $i}'</code>."},
 {t:"JSON logs (Paperly, slog, most modern apps): the same questions with jq",src:`# Paperly prints JSON to stdout; save some:  docker compose logs web --no-log-prefix > web.log
jq -r 'select(.msg=="http request") | .path' web.log | sort | uniq -c | sort -rn | head
# failed logins per account, most first
jq -r 'select(.path=="/login" and .status==401) | .user' web.log | sort | uniq -c | sort -rn
# accounts with more than 5 failures
jq -r 'select(.path=="/login" and .status==401) | .user' web.log | sort | uniq -c | awk '$1>5'
# requests per minute
jq -r '.time[0:16]' web.log | uniq -c
# p95 duration for /login (sort numbers, pick the 95th percentile line)
jq -r 'select(.path=="/login") | .duration_ms' web.log | sort -n | awk '{a[NR]=$1} END{print "p95:", a[int((NR-1)*0.95)+1]}'`,note:"<code>-r</code> prints raw strings (no quotes). Lines that aren't valid JSON make jq stop; use <code>jq -R 'fromjson? | …'</code> to skip them."}],
 breaks:[
 ["Counts look split: the same IP appears several times","uniq without sort","Always <code>sort | uniq -c</code>, or count with awk's hash map"],
 ["grep for 10.0.0.1 also matches 10.0.0.10 and 10.0.0.100","Substring match","Anchor it: <code>grep -w</code>, or match the whole field with awk <code>$1==\"10.0.0.1\"</code>"],
 ["sort takes minutes on a big file","Locale-aware comparison, disk spills","<code>LC_ALL=C sort</code>, <code>-S 50%</code> for memory, or count with awk instead"],
 ["Wrong field values for some lines","Spaces inside quoted fields (user agent) shift awk columns","Use a field separator on quotes (<code>awk -F'\"'</code>) or switch to JSON logs"],
 ["jq stops with 'parse error'","A non-JSON line (startup banner, stack trace)","<code>jq -R 'fromjson? | select(…)'</code> skips bad lines"]],
 prod:`<p>The same pipeline exists in every log platform: LogQL in Loki (<code>sum by (status) (count_over_time({app="web"} | json [5m]))</code>), Elasticsearch aggregations, CloudWatch Logs Insights (<code>stats count(*) by status</code>), Splunk SPL. Write the question as filter → extract → group → count first, and the syntax follows.</p>
<p>Teams keep a shared file of incident one-liners and saved queries ("top IPs on login in the last hour", "failures per account") so nobody writes them from scratch at 2 a.m. During a real incident, copy the logs you query somewhere safe first: rotation can delete exactly the evidence you need.</p>`,
 apply:`<p>Collect at least 500 lines of your app's real logs (browse, fail some logins, log in, place orders). Write and save these as a script, <code>incident-queries.sh</code>: top paths, status breakdown, failures per account, requests per minute, and p95 duration per path. Run it and keep the output.</p>`,
 quiz:[{q:"Why must the input be sorted before uniq -c?",o:["uniq only compares neighbouring lines","uniq is faster on sorted input but works either way","sort removes blank lines","uniq needs numbers"],a:0,w:"uniq collapses adjacent repeats only. Unsorted, the same value appears in many separate runs and gets counted in pieces."},
  {q:"grep '10.0.0.1' access.log returns lines for 10.0.0.15. Best fix?",o:["Use egrep","grep -w or compare the exact field with awk","Sort first","Use uniq"],a:1,w:"grep matches substrings. -w requires whole-word matches; awk $1==\"10.0.0.1\" compares the exact field."},
  {q:"You need per-IP counts over a 40 GB file on a small machine. Which approach avoids sorting 40 GB?",o:["sort | uniq -c","awk with an associative array, then sort only the results","grep -c","less"],a:1,w:"awk counts in one pass in memory; only the small result needs sorting. The trade-off: memory grows with the number of distinct IPs."}]
},
l1c3:{
 basics:`<p>A <b>baseline</b> is what "normal" looks like for a metric: requests per minute, login failure rate, and so on, usually per hour of the week. An <b>anomaly</b> is a meaningful departure from that baseline. Without a baseline, every number is just a number.</p>`,
 why:`<p>Many serious attacks are quiet. In the 2023 23andMe breach, attackers used credential stuffing (passwords reused from other sites) to get into about 14,000 accounts, then reached data on roughly 6.9 million people through a relatives feature. Company filings put the activity at several months. Credential stuffing by design keeps each account's failures low, so a dashboard of <i>total</i> failures barely moves.</p>
<p>Teams that catch these attacks watch <b>shape</b>, not only volume: who is failing, how many distinct accounts per source, how many brand-new IPs, how the success rate changes. You can only see those shifts if you know the normal shape first.</p>`,
 how:`<p><b>Measure ratios and distinct counts, not just totals</b>:</p>
<ul><li>login failure <i>rate</i> (failures ÷ attempts), per hour of the week</li>
<li>distinct accounts failing per hour; distinct IPs per account; accounts per IP</li>
<li>share of requests from IPs never seen before</li>
<li>login success rate from new devices or networks</li>
<li>requests that skip expected steps (POST /login with no prior GET /login)</li></ul>
<p><b>Seasonality</b>: Monday 10:00 is not Sunday 03:00. Compare each hour with the same hour on previous weeks.</p>
<p><b>A simple, robust test</b>: median and MAD (median absolute deviation) for each hour slot. Flag values more than about 3–5 MADs from the median. Unlike mean and standard deviation, the median isn't dragged around by the spikes you're trying to detect.</p>
<p><b>Polluted baselines</b>: if an attack is already running while you compute "normal", it becomes normal. Exclude known incident windows, and sanity-check baselines against business knowledge.</p>`,
 code:[{t:"Hourly failure rate and distinct accounts from JSON logs",src:`# hour, attempts, failures, failure rate, distinct failing accounts
jq -r 'select(.path=="/login") | [.time[0:13], .status, .user] | @tsv' web.log |
awk -F'\\t' '{h=$1; n[h]++; if($2==401){f[h]++; k=h SUBSEP $3; if(!(k in seen)){seen[k]=1; d[h]++}}}
  END{for(h in n) printf "%s attempts=%d fail=%d rate=%.1f%% distinct_accts=%d\\n", h, n[h], f[h], 100*f[h]/n[h], d[h]}' | sort`,note:"Run this on a normal day and save it. That file is your first baseline."},
 {t:"Python: robust anomaly flag (median + MAD) per hour-of-week",src:`import json, statistics, sys
from collections import defaultdict
from datetime import datetime

fails = defaultdict(lambda: defaultdict(int))   # slot -> date -> count
for line in open(sys.argv[1]):
    try: e = json.loads(line)
    except ValueError: continue
    if e.get("path") != "/login" or e.get("status") != 401: continue
    t = datetime.fromisoformat(e["time"].replace("Z", "+00:00"))
    fails[(t.weekday(), t.hour)][t.date()] += 1

for slot, by_day in sorted(fails.items()):
    vals = list(by_day.values())
    if len(vals) < 3: continue
    med = statistics.median(vals)
    mad = statistics.median(abs(v - med) for v in vals) or 1
    latest_day = max(by_day); latest = by_day[latest_day]
    if (latest - med) / mad > 4:
        print(f"ANOMALY {slot}: {latest} failures on {latest_day} vs median {med} (MAD {mad})")`,note:"Needs a few weeks of history to be meaningful. On real systems this logic runs inside the monitoring tool; writing it once shows you what the tool is doing."}],
 breaks:[
 ["Slow credential stuffing never alerts","Alerting on total failures only","Add distinct-accounts-failing and new-IP ratio panels and alerts"],
 ["Alert fires every Monday morning","No seasonality in the baseline","Compare with the same hour on previous weeks"],
 ["Anomaly detection says everything is fine during an attack","Baseline computed while the attack was running","Exclude incident windows; compare against a known-good period"],
 ["Huge false-positive spike after a marketing email","Legitimate traffic change","Annotate dashboards with releases and campaigns; tie alerts to ratios, not volume"],
 ["Your own uptime monitor dominates the stats","Synthetic and bot traffic mixed with users","Tag and exclude monitoring traffic by user agent or IP"]],
 prod:`<p>Production teams build dashboards with week-over-week overlays and alert on ratios with a sustained duration ("failure rate above 3× baseline for 10 minutes"). Security teams write detection rules for patterns such as "more than 20 distinct accounts failing from one ASN in 10 minutes". Bot-management products (Cloudflare, Akamai, AWS WAF Bot Control) add device and behaviour signals on top.</p>
<p>Every alert has a false-positive cost. Mature teams track how often each alert was actionable and retire or retune the noisy ones.</p>`,
 apply:`<p>Generate a normal day of traffic in your app, compute the hourly baseline with the jq/awk script, then simulate a slow stuffing run: 1 attempt per account across 50 accounts over 30 minutes. Show that total failures barely change while distinct failing accounts jumps. Save both outputs.</p>`,
 quiz:[{q:"Which is the strongest sign of slow credential stuffing?",o:["Total traffic doubled","Many distinct accounts that rarely fail, each failing once or twice","One user failed five times","The homepage got slower"],a:1,w:"Stuffing spreads attempts across accounts. The total barely moves, but who is failing changes."},
  {q:"Why prefer median and MAD over mean and standard deviation for a baseline?",o:["They're faster","They aren't pulled around by the very spikes you want to detect","They need less data","Monitoring tools require them"],a:1,w:"One big spike inflates the mean and standard deviation and hides the next spike; the median barely moves."},
  {q:"Your alert fires every Monday at 10:00 and nobody acts. What's the fix?",o:["Delete the alert","Compare against the same hour on previous weeks (seasonality)","Lower the threshold","Page more people"],a:1,w:"Normal weekly patterns must be part of the baseline, or the alert trains people to ignore it."}]
},
l1c4:{
 basics:`<p>To <b>pivot</b> means: take one suspicious value, search everything for it, and use what you find (new IPs, accounts, tools) as the next search. A <b>timeline</b> puts every related event in time order so you can see what happened first, what worked, and what the attacker did next.</p>`,
 why:`<p>Blocking one IP at a time loses against an attacker with thousands of them. What finds them is noticing the things they <i>didn't</i> change. That's how incident teams trace an offender while the IPs and accounts keep rotating.</p>
<p>It works because disguise costs money and effort: residential proxies are paid by the gigabyte, realistic browser fingerprints need real browsers, and slow attacks take days. Attackers save money somewhere, and that leaves a value you can pivot on.</p>`,
 how:`<p><b>The pivot loop</b>:</p>
<ol><li><b>Seed</b>: one anomaly (a spike of 401s, a strange admin action, an odd path).</li>
<li><b>Find invariants</b> among the seed's events: target account, user agent, client fingerprint (JA3/JA4 for TLS), missing session cookie, exact timing interval, network (ASN or /24), request order.</li>
<li><b>Expand</b>: search all logs for each invariant. Every IP that shares it joins the cluster.</li>
<li><b>Check for success</b>: among the cluster, any 2xx/3xx on login, then what that session did next.</li>
<li><b>Timeline</b>: first seen, first success, data touched, last seen.</li>
<li><b>Repeat</b> with any new invariant you discover, until no new events join.</li></ol>
<p><b>Strength of a link</b>: a rare value (a specific script user agent, a unique fingerprint) links strongly. A common one (the latest Chrome user agent, a mobile carrier's NAT address shared by thousands) links weakly and creates false clusters. Weigh evidence; two weak links together can be strong.</p>
<p><b>Preserve evidence</b> before you change anything: copy the raw logs, note the hashes, and keep a running notes file with every query you ran.</p>`,
 code:[{t:"Pivot by hand with jq: seed → invariant → expand → success",src:`# 1. seed: failures on one account, which IPs and user agents?
jq -r 'select(.path=="/login" and .status==401 and .user=="neha30@mail.test") | [.ip,.ua,.sid] | @tsv' web.log | sort | uniq -c | sort -rn | head
# 2. invariant spotted: ua "python-requests/2.31" and sid "-". Expand across ALL logs:
jq -r 'select(.ua=="python-requests/2.31") | .ip' web.log | sort -u | wc -l      # how many IPs?
# 3. did any of them succeed, and what happened next?
jq -c 'select(.ua=="python-requests/2.31" and (.status<400))' web.log | head
# 4. timeline for that cluster, time-ordered
jq -r 'select(.ua=="python-requests/2.31") | [.time,.ip,.method,.path,.status,.user] | @tsv' web.log | sort > timeline.tsv`,note:"Write every query into your incident notes as you go. In a postmortem, \"how do we know?\" is answered by these commands."},
 {t:"Python: cluster IPs that share a strong invariant (union-find)",src:`import json, sys
from collections import defaultdict

parent = {}
def find(x):
    parent.setdefault(x, x)
    while parent[x] != x:
        parent[x] = parent[parent[x]]; x = parent[x]
    return x
def union(a, b): parent[find(a)] = find(b)

by_key = defaultdict(set)
for line in open(sys.argv[1]):
    try: e = json.loads(line)
    except ValueError: continue
    if e.get("path") != "/login": continue
    # strong-ish invariant: same target account AND same user agent
    by_key[(e.get("user"), e.get("ua"))].add(e["ip"])

for ips in by_key.values():
    ips = list(ips)
    for ip in ips[1:]: union(ips[0], ip)

clusters = defaultdict(set)
for ip in parent: clusters[find(ip)].add(ip)
for root, members in sorted(clusters.items(), key=lambda kv: -len(kv[1]))[:5]:
    print(len(members), "IPs linked, e.g.", sorted(members)[:5])`,note:"Choose the linking key carefully: (account, user agent) is reasonable for a targeted attack; linking on user agent alone would merge everyone using the same browser version."}],
 breaks:[
 ["Thousands of unrelated users end up in one cluster","Pivoted on a common value (popular browser UA, carrier NAT IP)","Require two independent invariants, or weight by rarity"],
 ["Attacker 'disappears' after blocking","They rotated the value you blocked, kept the rest","Block or challenge on the invariant (fingerprint, behaviour) and keep watching the cluster"],
 ["Evidence gone when you return to it","Log rotation or retention deleted it","Copy raw logs to a safe location at the start; record hashes (sha256sum)"],
 ["Timeline order looks impossible","Mixed time zones or clock drift between sources","Normalise to UTC before merging; note clock offsets per source"],
 ["You can't explain later why IP X was included","Queries weren't recorded","Keep a notes file with every query and its result count"]],
 prod:`<p>Security teams do this with SIEM tools (Splunk, Elastic Security, Microsoft Sentinel) that enrich each event with ASN, geolocation and threat-intel reputation, and with "entity" views that show every IP, account and device linked to one value. Bot and WAF products compute TLS fingerprints (JA3, and its successor JA4) and behaviour scores at the edge, which gives you strong invariants for free.</p>
<p>After the pivot comes response: contain the accounts touched (reset, revoke sessions), block or challenge on the invariant rather than IPs, and turn the pattern into a detection rule so the next attempt alerts automatically.</p>`,
 apply:`<p>Beat Log hunt levels 2–4. For each, write the pivot chain in one line ("seed → invariant → expansion → success found"). Then run the union-find script against your own app's logs after generating failures for 3 accounts from a script with a distinctive user agent, and show it groups them correctly.</p>`,
 quiz:[{q:"Twenty IPs each made three failed logins on the same account, all with user agent \"python-requests\". Best next step?",o:["Block the 20 IPs and close the ticket","Search all logs for that user agent and that account to find more IPs and any success","Reset every user's password","Turn off login"],a:1,w:"Pivoting on what stays the same finds the rest of the attacker's traffic, including whether any attempt succeeded."},
  {q:"Why is linking IPs only by 'same user agent' risky?",o:["User agents are encrypted","Popular browser user agents are shared by huge numbers of real users, creating false clusters","Attackers can't set user agents","It's too slow"],a:1,w:"Common values link weakly. Combine with another invariant or weight by rarity."},
  {q:"What should you do first when you start investigating an attack in logs?",o:["Delete the attacker's account","Copy the raw logs somewhere safe and start a notes file","Block all foreign IPs","Restart the servers"],a:1,w:"Rotation and well-meaning cleanups destroy evidence. Preserve first, then analyse."}]
}
},
lab:{
 setupNote:`<p>Run Paperly (or any web app that writes JSON logs) locally and capture its logs to a file. Paperly logs one JSON line per request to stdout through <code>log/slog</code>.</p>`,
 setup:`cd ~/stationery-commerce
docker compose up -d --build
# follow the web logs into a file (leave this running in a second terminal)
docker compose logs -f web --no-log-prefix > web.log
# generate traffic: browse, then failed logins on several accounts
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8080/ ; done
for u in a b c d e; do for i in 1 2 3; do
  curl -s -o /dev/null -A "lab-script/1.0" -d "email=$u@example.test&password=wrongpassword1" http://127.0.0.1:8080/login
done; done
tail -3 web.log | jq .`,
 steps:[
 {s:"Read Paperly's request logging (requestContext in internal/platform/httpserver/server.go) and list exactly which fields each request line has today. Compare with the minimum useful request log from card 1.",ok:"A two-column list: fields present, fields missing, and why each missing one matters for an investigation.",h:["Search: <code>grep -n 'http request' -r internal</code>.","Today it logs request_id, method, path and duration_ms. Which of status, ip, user, session hash and user agent would help trace an attacker who rotates IPs and accounts?"]},
 {s:"Extend the log line with status, client IP, user id (or -), a truncated hash of the session cookie, and the user agent. Capture the status with a ResponseWriter wrapper.",ok:"<code>jq</code> on a failed login line shows status 401, the IP, user \"-\" and the user agent; a logged-in request shows the user id and a 12-character sid hash.",h:["Card 1's statusRecorder is the pattern. Remember Flush and other interfaces if handlers use them.","The user is loaded by loadUser before requestContext runs? Check the middleware order in server.go: the wrapping order decides what the log can see.","Hash with sha256 and keep the first 6 bytes as hex."]},
 {s:"Write a test proving secrets never reach the logs: submit a login with a known password and assert the password, and the raw session cookie value, are absent from the captured log output.",ok:"go test passes; deliberately logging the password makes it fail.",h:["Create the server with a slog.Logger writing to a bytes.Buffer, run the request through httptest, then strings.Contains on the buffer.","Assert on behaviour (the secret is absent), not on the exact log format."]},
 {s:"Generate traffic with the setup script (plus a real login and an order), then answer with jq only: top paths, status breakdown, failed logins per account, requests per minute, p95 duration for /login.",ok:"Saved incident-queries.sh with five working queries and their output.",h:["Card 2's JSON section has each query shape.","Notice the 429s after 10 attempts from one IP: that's Paperly's login rate limiter, which you'll study in the login lap."]},
 {s:"Run a mini investigation: from a second script, make failed logins on one account with a distinctive user agent, and one 'successful' login with that user agent. Pivot from the failures to the success and build a timeline.",ok:"timeline.tsv with the attacker's requests in time order and a three-line summary: seed, invariant, what succeeded.",h:["Card 4's jq pivot is the template.","All your local requests share 127.0.0.1, so IP can't link anything here. That's exactly why the other fields matter."]}
 ],
 accept:["Every request produces one JSON line with status, ip, user, sid hash and ua, and no secrets.","A passing test that fails if a password or raw session token is logged.","incident-queries.sh with five queries, run against real captured logs.","A short investigation write-up: seed, invariant, expansion, success, timeline."],
 stretch:"Ship the logs to Grafana Loki with Docker (grafana/loki + promtail or the Docker Loki driver) and rewrite your five queries in LogQL. Then add an alert rule for distinct failing accounts per 10 minutes."
},
boss:["Explain, without notes, how you'd link 50 rotating IPs to one attacker. Name at least four kinds of evidence and which links are strong versus weak.","Write from memory the pipeline for 'accounts with more than 5 failed logins, most first', once for text logs and once for JSON logs with jq.","Design the request log line for a new service: list the fields, what must never be logged, and how you'd prove the second in a test."]
};
