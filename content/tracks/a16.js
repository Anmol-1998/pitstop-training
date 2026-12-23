/* Lap: Monitoring and capacity (a16). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a16",track:"sys",name:"Monitoring and capacity",
goal:"Monitor a small fleet: collect host and service metrics, alert on disk, memory, service health and certificate expiry without drowning in noise, and forecast when a disk will fill.",
res:[["Prometheus: overview","https://prometheus.io/docs/introduction/overview/"],["Prometheus: query functions (predict_linear, rate)","https://prometheus.io/docs/prometheus/latest/querying/functions/"],["Prometheus: alerting rules","https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/"],["Prometheus blackbox_exporter","https://github.com/prometheus/blackbox_exporter"],["Google SRE book: Monitoring distributed systems","https://sre.google/sre-book/monitoring-distributed-systems/"],["Google SRE workbook: Alerting on SLOs","https://sre.google/workbook/alerting-on-slos/"],["Videos: Prometheus and Grafana for beginners","https://www.youtube.com/results?search_query=prometheus+grafana+node+exporter+alertmanager+tutorial"]],
work:"With your lead's OK, look at your team's monitoring read-only (Grafana, Datadog, Zabbix, CloudWatch or similar). Find the alert that fired most often last month, and ask whether anyone acted on it. Write down one alert you'd keep, one you'd remove, and why. Change nothing.",
cards:[
{id:"a16c1",hat:"p",t:"Metrics, exporters and what to watch on a server",
 pred:"You can monitor only five numbers on each server. Which five, and why those?",
 basics:`<p><b>Monitoring</b> means collecting numbers about your systems over time (<b>metrics</b>: CPU use, free disk, requests per second) and checking them automatically. <b>Prometheus</b> is the common open-source system: it <b>scrapes</b> (pulls) metrics over HTTP every 15 to 60 seconds from <b>exporters</b>, small programs that expose a machine's or service's numbers. <code>node_exporter</code> covers Linux hosts, <code>windows_exporter</code> Windows. <b>Grafana</b> draws the graphs. Zabbix, Nagios/Icinga, Datadog and cloud tools do the same jobs.</p>`,
 why:`<p>Without monitoring, users are your alerting system: you find out the disk is full when the app crashes. With it, you see the disk at 85% a week earlier. Junior sysadmin jobs ask for exactly this: set up monitoring, read dashboards, respond to alerts.</p>
<p><b>A useful method:</b> Brendan Gregg's <b>USE method</b> says, for every resource (CPU, memory, disk, network), check <b>U</b>tilisation, <b>S</b>aturation (work waiting) and <b>E</b>rrors. Google's SRE book adds the <b>four golden signals</b> for services: latency, traffic, errors and saturation.</p>`,
 how:`<p><b>A good first five per server:</b> disk space used per filesystem; memory available (not "free": Linux uses spare RAM for cache); CPU saturation (load average or run queue compared with core count, plus iowait); service up (is the process or port answering); and errors (disk I/O errors, NIC errors, failed systemd units).</p>
<p><b>Metric types:</b> a <b>gauge</b> goes up and down (free bytes, temperature); a <b>counter</b> only increases (bytes sent, errors). Never graph a raw counter: use <code>rate()</code> to get per-second change.</p>
<p><b>Labels:</b> each series has labels such as <code>instance="web1:9100"</code>, <code>mountpoint="/var"</code>. Queries filter and group by them.</p>
<p><b>Useful node_exporter queries:</b></p>
<table><tbody>
<tr><td>Disk used %</td><td><code>100 * (1 - node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"} / node_filesystem_size_bytes)</code></td></tr>
<tr><td>Memory available %</td><td><code>100 * node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes</code></td></tr>
<tr><td>CPU busy %</td><td><code>100 * (1 - avg by (instance)(rate(node_cpu_seconds_total{mode="idle"}[5m])))</code></td></tr>
<tr><td>Failed units</td><td><code>node_systemd_unit_state{state="failed"} == 1</code> (needs the systemd collector)</td></tr>
<tr><td>Target down</td><td><code>up == 0</code></td></tr>
</tbody></table>`,
 code:[{t:"Run node_exporter and look at raw metrics",src:`docker run -d --name node-exporter --net host --pid host -v /:/host:ro,rslave \\
  quay.io/prometheus/node-exporter:latest --path.rootfs=/host --collector.systemd
curl -s localhost:9100/metrics | grep -E '^node_filesystem_avail_bytes|^node_memory_MemAvailable_bytes|^node_load1 '`,note:"Each line is metric{labels} value. That plain text page is all Prometheus scrapes."},
 {t:"Minimal prometheus.yml",src:`global:
  scrape_interval: 30s
  evaluation_interval: 30s
rule_files: [ "rules/*.yml" ]
alerting:
  alertmanagers: [ { static_configs: [ { targets: [ "alertmanager:9093" ] } ] } ]
scrape_configs:
  - job_name: node
    static_configs:
      - targets: [ "web1:9100", "db1:9100" ]
  - job_name: blackbox-http
    metrics_path: /probe
    params: { module: [ http_2xx ] }
    static_configs: [ { targets: [ "https://web1.lab.test" ] } ]
    relabel_configs:
      - { source_labels: [__address__], target_label: __param_target }
      - { source_labels: [__param_target], target_label: instance }
      - { target_label: __address__, replacement: "blackbox:9115" }`,note:"The blackbox job probes a URL from outside, the way a user would. It reports success, latency and the certificate's expiry time."}],
 breaks:[
 ["Memory alert fires constantly at 95% used","Alert uses 'free' memory; Linux fills RAM with cache","Alert on MemAvailable instead; check swap activity and OOM kills"],
 ["Graph shows a line that only goes up","Graphing a counter without rate()","Use <code>rate(metric[5m])</code>"],
 ["Target shows up == 0","Exporter down, firewall, or wrong address","<code>curl host:9100/metrics</code> from the Prometheus host; Status > Targets page shows the error"],
 ["Disk alerts for /run and Docker overlays","Pseudo-filesystems included","Filter <code>fstype!~\"tmpfs|overlay|squashfs\"</code>"]],
 prod:`<p>Common stacks: Prometheus + Grafana + Alertmanager (often as kube-prometheus-stack in Kubernetes), Zabbix in many traditional IT shops, Datadog or New Relic as paid SaaS, cloud-native CloudWatch or Azure Monitor. Logs (Loki, Elastic) sit alongside metrics. Teams keep dashboards and alert rules in Git and review changes like code.</p>`,
 apply:`<p>For two lab servers, build a Grafana dashboard with the five numbers from this card, one row per server. Explain, under each panel, what value would worry you and why.</p>`,
 quiz:[{q:"Why alert on MemAvailable rather than MemFree on Linux?",o:["MemFree is deprecated","Linux uses spare RAM for cache, so MemFree looks low on healthy machines","MemAvailable is faster","No difference"],a:1,w:"MemAvailable estimates memory usable without swapping, counting reclaimable cache."},
  {q:"node_network_receive_errs_total is a counter. How do you graph errors per second?",o:["Graph it raw","rate(node_network_receive_errs_total[5m])","avg()","sum() only"],a:1,w:"rate() turns an ever-increasing counter into a per-second rate."},
  {q:"What does the USE method check for each resource?",o:["Uptime, speed, errors","Utilisation, saturation, errors","Users, sessions, events","Updates, security, encryption"],a:1,w:"USE = utilisation, saturation, errors, per resource."}],
 watch:"prometheus node exporter grafana dashboard beginner use method"},

{id:"a16c2",hat:"p",t:"Alerts that wake people for the right reasons",
 pred:"Your team gets 200 alerts a week and ignores most of them. One real outage was missed because its alert was lost in the noise. What three changes would you make?",
 basics:`<p>An <b>alert</b> is a rule that notifies a person when a condition holds: "disk over 90% for 10 minutes". <b>Alertmanager</b> (with Prometheus) groups, silences and routes alerts to email, chat or a paging tool such as PagerDuty or Opsgenie. A good alert is <b>actionable</b>: someone must do something, now or soon.</p>`,
 why:`<p>Too many alerts are as dangerous as too few. People learn to ignore a noisy channel, and the important alert is lost. Google's SRE book recommends that pages be urgent, actionable and about real or imminent user impact, and that everything else go to a ticket queue or dashboard.</p>
<p><b>A generic scenario (not a specific incident):</b> a team pages on "CPU above 80%" for every server. Batch jobs cause dozens of pages every night, all ignored. The night the database disk fills, its alert arrives among them and nobody reacts until users complain in the morning. Removing the CPU pages and adding a disk forecast (card 3) would have woken someone hours earlier.</p>`,
 how:`<p><b>Severity levels:</b> <i>page</i> (wake someone: service down, disk will fill within hours, certificate expires in under 7 days), <i>ticket</i> (fix in working hours: disk 80%, certificate under 30 days), <i>info</i> (dashboard only).</p>
<p><b>Rule design:</b> use <code>for:</code> so a brief spike doesn't fire (10 to 15 minutes for most resource alerts); alert on symptoms users feel (site down, errors high) more than causes (CPU high); include a <b>runbook link</b> and the current value in annotations; label severity and team for routing.</p>
<p><b>Alertmanager features:</b> <b>grouping</b> (one notification for 20 servers with the same problem), <b>inhibition</b> (if the whole site is down, suppress the 50 alerts it causes), <b>silences</b> (planned maintenance), repeat intervals.</p>
<p><b>Review regularly:</b> every alert that fired without action is a candidate to delete, tune or downgrade. Every incident nobody was alerted for needs a new alert.</p>`,
 code:[{t:"Alert rules with severities and runbooks",src:`groups:
- name: host
  rules:
  - alert: HostDown
    expr: up{job="node"} == 0
    for: 5m
    labels: { severity: page }
    annotations:
      summary: "{{ $labels.instance }} is not answering scrapes"
      runbook: "https://wiki.lab.test/runbooks/host-down"
  - alert: DiskAlmostFull
    expr: 100 * (1 - node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"} / node_filesystem_size_bytes) > 85
    for: 15m
    labels: { severity: ticket }
    annotations:
      summary: "{{ $labels.instance }} {{ $labels.mountpoint }} is {{ $value | humanize }}% full"
  - alert: SystemdUnitFailed
    expr: node_systemd_unit_state{state="failed"} == 1
    for: 5m
    labels: { severity: ticket }
    annotations:
      summary: "{{ $labels.name }} failed on {{ $labels.instance }}"`,note:"Check rules with <code>promtool check rules rules/host.yml</code> before reloading. The {{ }} placeholders fill in the instance and value in the notification."},
 {t:"Alertmanager routing, grouping and inhibition",src:`route:
  receiver: chat
  group_by: [ alertname, severity ]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: [ severity="page" ]
      receiver: pager
receivers:
  - name: chat
    webhook_configs: [ { url: "http://chat-bridge:8080/alert" } ]
  - name: pager
    webhook_configs: [ { url: "http://pager-mock:8080/page" } ]
inhibit_rules:
  - source_matchers: [ alertname="HostDown" ]
    target_matchers: [ severity="ticket" ]
    equal: [ instance ]
# silence planned work: amtool silence add instance="db1:9100" --duration=2h --comment="kernel patching"`,note:"The inhibit rule means: if a host is down, don't also send its disk or unit alerts, which would just be noise."}],
 breaks:[
 ["Alert fires and resolves every few minutes (flapping)","No <code>for:</code>, or threshold sits on the normal range","Add <code>for: 10m</code>; move the threshold; consider hysteresis via a lower resolve condition"],
 ["One outage produced 60 notifications","No grouping or inhibition","<code>group_by</code> alertname; inhibit dependent alerts when the host or site is down"],
 ["Alert never fired during a real outage","Expression wrong, or the metric disappeared (absent, not zero)","Test with <code>promtool test rules</code>; add <code>absent(up{job=\"node\"})</code> style alerts"],
 ["Pages during planned maintenance","No silence created","<code>amtool silence add</code> or the UI, as a standard step in the change plan"]],
 prod:`<p>Teams track alert volume per week and the share that led to action, keep runbooks next to the rules, and use an on-call rota with handovers. Paging tools (PagerDuty, Opsgenie, Grafana OnCall) handle escalation if nobody acknowledges. Many teams also alert on SLOs (error budget burn rate) for user-facing services, which ties pages directly to user impact.</p>`,
 apply:`<p>Take the 200-alerts-a-week scenario and write an alert policy: which alerts page, which create tickets, which become dashboard-only, the <code>for:</code> durations, the routing, and how you'll review alert quality monthly.</p>`,
 quiz:[{q:"What does 'for: 10m' in a Prometheus alert rule do?",o:["Repeats the alert every 10 minutes","The condition must hold for 10 minutes before the alert fires","Deletes the alert after 10 minutes","Scrapes every 10 minutes"],a:1,w:"Pending alerts only fire after the condition is continuously true for the duration."},
  {q:"A host goes down and you get its HostDown plus five disk and service alerts. Which Alertmanager feature removes the extra five?",o:["Silences","Inhibition rules","Grouping by instance","repeat_interval"],a:1,w:"Inhibition suppresses target alerts while a source alert for the same instance fires."},
  {q:"Which alert is best suited to page someone at 3 a.m.?",o:["CPU above 80% for 1 minute","Disk forecast to fill within 4 hours on the database server","A new package update is available","Memory cache at 90%"],a:1,w:"It is urgent, actionable and leads to user impact if ignored."}],
 watch:"prometheus alerting rules alertmanager grouping inhibition best practices"},

{id:"a16c3",hat:"p",t:"Forecast capacity: when will the disk fill?",
 pred:"A disk is 70% full and grows about 1% a day. Another is 92% full but hasn't grown in a month. Which one would you alert on, and how would you express that as a rule?",
 basics:`<p><b>Capacity planning</b> means predicting when a resource (disk, memory, licences, bandwidth) will run out, early enough to act. The simplest model is a straight line: look at how fast usage grew recently and extend the line to the limit. Prometheus has a function for this, <code>predict_linear</code>.</p>`,
 why:`<p>"Disk full" is one of the most common causes of outages for databases, log servers and mail servers, and it is almost always predictable. A static threshold (90%) is too late for a disk filling fast and too noisy for a big disk that sits at 91% for a year. Forecasting alerts on <b>time remaining</b>, which is what actually matters.</p>`,
 how:`<p><b>predict_linear(v[range], seconds):</b> fits a straight line through the samples in the range and returns the predicted value <i>seconds</i> into the future. Alert when free space is predicted to reach zero within some horizon:</p>
<p><code>predict_linear(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}[6h], 4*3600) &lt; 0</code> means "at the rate of the last 6 hours, this fills within 4 hours": a page.</p>
<p><code>predict_linear(node_filesystem_avail_bytes[7d], 14*86400) &lt; 0</code>: fills within 2 weeks at last week's rate: a ticket.</p>
<p><b>Choosing the window:</b> a short window (1 to 6 hours) reacts to sudden growth (runaway log) but is noisy; a long one (7 days) captures trends but misses spikes. Use both, at different severities. Combine with a minimum (e.g. only if used &gt; 50%) to avoid alerts on nearly empty disks during big copies.</p>
<p><b>Worked example:</b> a 500 GB disk with 150 GB free that loses 5 GB a day has 30 days left. If it starts losing 5 GB an hour (a debug log left on), it has 30 hours left: the short-window rule pages, the long one doesn't yet.</p>
<p><b>Beyond disks:</b> the same thinking applies to memory growth (leaks), inodes (<code>node_filesystem_files_free</code>, millions of small files can exhaust inodes with space left), certificate counts, and licence seats. Linear is a simplification; seasonal patterns need longer history.</p>`,
 code:[{t:"Forecast queries and alert rules",src:`# hours until full, per filesystem, at the last 24h rate (only those shrinking)
node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}
  / (-deriv(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}[24h]) > 0) / 3600

# rules/capacity.yml
groups:
- name: capacity
  rules:
  - alert: DiskWillFillSoon
    expr: predict_linear(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}[6h], 4*3600) < 0
    for: 15m
    labels: { severity: page }
    annotations: { summary: "{{ $labels.instance }} {{ $labels.mountpoint }} fills within 4h at current rate" }
  - alert: DiskWillFillThisFortnight
    expr: predict_linear(node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"}[7d], 14*86400) < 0
    for: 1h
    labels: { severity: ticket }
    annotations: { summary: "{{ $labels.instance }} {{ $labels.mountpoint }} fills within 14 days" }
  - alert: InodesLow
    expr: 100 * node_filesystem_files_free{fstype!~"tmpfs|overlay"} / node_filesystem_files < 10
    for: 30m
    labels: { severity: ticket }`,note:"deriv() gives the per-second slope; dividing free bytes by the negative slope gives seconds until empty. Grafana can graph this as 'hours left'."},
 {t:"On the box: what is eating the disk?",src:`df -h; df -i                                   # space and inodes
sudo du -xh --max-depth=1 /var | sort -h | tail  # biggest directories on this filesystem
sudo journalctl --disk-usage                     # systemd journal size
sudo find /var/log -type f -size +500M -printf '%s %p\\n' | sort -n | tail
sudo lsof +L1 | head                             # deleted files still held open (space not freed)`,note:"lsof +L1 finds files deleted while a process still has them open: df shows the space used, du can't find it. Restarting or signalling that process frees it."}],
 breaks:[
 ["Forecast alert fires during a one-off large copy","Short window sees a temporary steep slope","Require used % above a floor; longer <code>for:</code>; accept and silence for planned copies"],
 ["df says full, du finds much less","Deleted files still held open by a process","<code>lsof +L1</code>; restart or reload the process (e.g. logrotate with postrotate)"],
 ["'No space left' with free space shown","Inodes exhausted by many small files","<code>df -i</code>; find and clean the directory with millions of files"],
 ["Forecast never fires though disk filled","Growth came in sudden jumps (nightly dump)","Use a longer window or a static threshold as backup; alert on time-to-full after the jump"]],
 prod:`<p>Capacity reviews happen monthly or quarterly in most teams: graphs of disk, CPU, memory and licence usage, the forecast, and the purchase or cleanup lead time. Cloud teams also forecast cost. Common fixes are log rotation and retention (logrotate, journald <code>SystemMaxUse</code>), moving data to cheaper storage, growing an LVM volume online (lap A3), or adding disks before the forecast date.</p>`,
 apply:`<p>In the lab, run the filler at two different speeds. Record when each forecast rule fires compared with the moment the disk actually fills, and adjust windows and horizons until the page gives at least an hour's warning without false alarms during a one-off 200 MB copy.</p>`,
 quiz:[{q:"What does predict_linear(node_filesystem_avail_bytes[6h], 4*3600) < 0 mean?",o:["Disk is 6% full","At the last 6 hours' rate, free space reaches zero within 4 hours","Disk grew 4 GB in 6 hours","Disk is offline"],a:1,w:"It extrapolates the 6-hour trend 4 hours ahead and checks for exhaustion."},
  {q:"df shows / at 100% but du of / adds up to 60%. Most likely?",o:["du is broken","A deleted file is still held open by a running process","Inodes are full","RAID rebuild"],a:1,w:"Space isn't freed until the last process closes the deleted file; lsof +L1 finds it."},
  {q:"Why combine a short-window and a long-window forecast?",o:["To use more CPU","Short catches sudden runaway growth; long catches steady trends without noise","Prometheus requires two","For licences"],a:1,w:"Each window trades responsiveness against noise; two severities cover both cases."}],
 watch:"prometheus predict_linear disk full forecast capacity planning"},

{id:"a16c4",hat:"s",t:"Watch from outside: service checks and certificate expiry",
 pred:"Every server metric looks green, but customers can't load the website. How is that possible, and what kind of check would have caught it?",
 basics:`<p>Host metrics tell you a machine is healthy, not that the service works for users. <b>Black-box</b> (synthetic) monitoring checks from the outside, like a user: does the URL return 200 in under a second, does DNS resolve, does the TLS certificate verify, is port 25 answering? <code>blackbox_exporter</code> does this for Prometheus; Uptime Kuma, Pingdom and cloud uptime checks are alternatives.</p>`,
 why:`<p>Expired certificates are one of the most common avoidable outages. <b>Real cases:</b> on 3 February 2020 Microsoft Teams was down for many users for several hours because an authentication certificate had expired, which Microsoft acknowledged publicly. On 6 December 2018 an expired certificate in Ericsson software used by mobile operators caused a data outage for millions of O2 customers in the UK and SoftBank customers in Japan. In both, everything else was healthy; a check on certificate expiry dates would have warned weeks ahead. Lap A7 automates renewal; this card makes sure you notice when renewal fails.</p>`,
 how:`<p><b>What to probe:</b> each public URL (HTTP status, latency, expected text), DNS for your key names, TLS on every endpoint (including internal ones, SMTP with STARTTLS, LDAPS), and important TCP ports. Probe from outside your network too, if possible, so a broken firewall or DNS is caught.</p>
<p><b>Certificate expiry:</b> blackbox_exporter reports <code>probe_ssl_earliest_cert_expiry</code> (Unix time of the soonest expiring certificate in the chain). Alert at 30 days (ticket) and 7 days (page). With ACME automation renewing at about 30 days before expiry, a 21-day alert means "renewal has failed for over a week".</p>
<p><b>Inventory problem:</b> you can only alert on certificates you know about. Sources: your probes' target list, Certificate Transparency logs (crt.sh shows every public certificate issued for your domain), and scanning internal ranges.</p>
<p><b>Monitor the monitor:</b> if Prometheus or Alertmanager dies, nothing alerts. Use a "dead man's switch": an alert that always fires and an external service that pages if it stops arriving.</p>`,
 code:[{t:"blackbox_exporter modules and expiry alerts",src:`# blackbox.yml
modules:
  http_2xx:
    prober: http
    timeout: 5s
    http: { valid_status_codes: [200], fail_if_not_ssl: true }
  smtp_starttls:
    prober: tcp
    tcp:
      query_response:
        - expect: "^220"
        - send: "EHLO monitor"
        - expect: "^250-STARTTLS"
        - send: "STARTTLS"
        - expect: "^220"
        - starttls: true

# rules/certs.yml
groups:
- name: certs
  rules:
  - alert: SiteDown
    expr: probe_success{job=~"blackbox.*"} == 0
    for: 3m
    labels: { severity: page }
  - alert: CertExpiresSoon
    expr: (probe_ssl_earliest_cert_expiry - time()) / 86400 < 21
    for: 1h
    labels: { severity: ticket }
    annotations: { summary: "{{ $labels.instance }} certificate expires in {{ $value | humanize }} days" }
  - alert: CertExpiresVerySoon
    expr: (probe_ssl_earliest_cert_expiry - time()) / 86400 < 7
    labels: { severity: page }`,note:"21 days for the ticket, because ACME clients usually renew about 30 days before expiry: if it's under 21, automation has been failing for over a week."},
 {t:"Check certificates by hand",src:`echo | openssl s_client -connect web1.lab.test:443 -servername web1.lab.test 2>/dev/null | openssl x509 -noout -subject -issuer -enddate
echo | openssl s_client -starttls smtp -connect mail.lab.test:25 2>/dev/null | openssl x509 -noout -enddate
openssl x509 -in /etc/ssl/certs/site.pem -noout -checkend $((21*86400)) && echo "OK for 21 days" || echo "EXPIRES within 21 days"
curl -s "https://crt.sh/?q=example.com&output=json" | jq -r '.[] | [.not_after, .name_value] | @tsv' | sort -u | tail   # public certificates issued for a domain`,note:"-checkend returns non-zero if the certificate expires within the given seconds: handy in scripts and cron jobs where Prometheus isn't available."}],
 breaks:[
 ["All hosts green, users can't reach the site","Only host metrics monitored: DNS, firewall, load balancer or certificate broke","Add blackbox probes for the URL from outside the network"],
 ["Certificate expired despite auto-renewal","Renewal failed silently (DNS change, port 80 blocked, service not reloaded)","Alert on days-to-expiry; check the ACME client's logs and timer; reload the service after renewal"],
 ["Expiry alert shows the wrong date","Probe hits a different server or the default certificate (no SNI)","Set the server name (SNI) in the probe; compare with openssl s_client -servername"],
 ["Nothing alerted when Prometheus crashed","No monitoring of the monitoring","Dead man's switch alert to an external service; run two Prometheus instances"]],
 prod:`<p>Teams run black-box checks from at least two locations, keep a certificate inventory (or let a tool such as cert-manager, an ACME client with hooks, or a commercial platform do it), and treat any certificate under 21 days as a failed automation to fix. Status pages are often driven by the same probes. Post-incident reviews of expired-certificate outages almost always conclude: automate renewal and alert on expiry, because one without the other fails.</p>`,
 apply:`<p>Add blackbox probes for every lab endpoint (HTTPS site, SMTP STARTTLS), make the lab's short-lived certificate trigger the expiry ticket, then renew it and show the alert resolving. Write the certificate inventory for the lab as a table.</p>`,
 quiz:[{q:"Host metrics are green but users can't load the site. Which check catches this?",o:["CPU alert","A black-box HTTP probe from outside","Disk forecast","Memory alert"],a:1,w:"Synthetic probes test the service the way a user reaches it, including DNS, network and TLS."},
  {q:"ACME renews about 30 days before expiry. Why alert at 21 days?",o:["Browsers warn at 21","If a certificate is under 21 days, renewal has been failing for over a week","Let's Encrypt requires it","It's random"],a:1,w:"The alert catches failed automation with time left to fix it."},
  {q:"In the February 2020 Microsoft Teams outage, what was the cause Microsoft acknowledged?",o:["A DDoS attack","An expired authentication certificate","A disk failure","A fibre cut"],a:1,w:"Microsoft said an expired certificate caused the outage; expiry monitoring would have warned."}],
 watch:"blackbox exporter ssl certificate expiry monitoring prometheus"}
],
lab:{t:"Monitor a small fleet, then let it fail",where:"~/pitstop-labs/sys/a16",
 pred:"Before starting: the filler writes 5 MB a second into a 1 GB volume that is 40% full. How long until it's full, and how much warning do you expect your 4-hour forecast rule to give?",
 setupNote:`<p>Docker Compose, about 3 GB RAM. Containers: <b>prometheus</b> (with your <code>prometheus.yml</code> and <code>rules/</code> mounted from the lab folder), <b>alertmanager</b>, <b>grafana</b> (Prometheus data source pre-provisioned), <b>blackbox</b> (blackbox_exporter), <b>web1</b> (nginx serving https://web1.lab.test with a certificate from a small lab CA that expires in 10 days, plus node_exporter), <b>db1</b> (a container with node_exporter and a 1 GB loop-backed volume mounted at <code>/data</code>), <b>filler</b> (writes to db1's /data at a rate you set: <code>./fill.sh 5M</code>), <b>mail</b> (Postfix with STARTTLS), and <b>pager-mock</b> and <b>chat-bridge</b> (record every webhook Alertmanager sends, viewable at http://localhost:8099). Also <code>./renew.sh</code> reissues web1's certificate for 90 days. The db1 volume uses a loop device, so up.sh needs sudo once.</p>`,
 setup:`cd ~/pitstop-labs/sys/a16 && ./up.sh`,
 steps:[
 {s:"Open Prometheus (http://localhost:9090) and check Status > Targets: every target up. Build the five-number Grafana dashboard from card 1 for web1 and db1.",ok:"All targets UP; a dashboard with disk %, memory available %, CPU busy, failed units and up for both hosts.",h:["Grafana is at http://localhost:3000 (admin password in the README).","If a target is down, curl its /metrics from the prometheus container."]},
 {s:"Write rules/host.yml (card 2) and the Alertmanager routing with grouping and the HostDown inhibition. Stop db1's node_exporter and confirm you get exactly one page (HostDown) and no ticket alerts for db1. Start it again.",ok:"pager-mock shows one HostDown notification for db1 and chat-bridge shows no db1 disk or unit alerts during that time.",h:["<code>promtool check rules</code> inside the prometheus container.","Reload Prometheus with <code>curl -X POST localhost:9090/-/reload</code> (lifecycle API is enabled in the lab)."]},
 {s:"Add the capacity rules (card 3). Run ./fill.sh 5M and record: when DiskWillFillSoon fired, and when /data actually filled. Then tune the rule so it gives at least an hour of warning at 1M/s without firing for a one-off 200 MB copy (./fill.sh burst).",ok:"work/capacity.md has the timings for both rates, your tuned expressions, and evidence the burst didn't page.",h:["Rates in the lab are fast so you don't wait days; reason about the windows proportionally.","Use ./fill.sh stop and ./fill.sh clean between runs."]},
 {s:"Add blackbox probes for https://web1.lab.test and mail:25 (STARTTLS) with the expiry rules from card 4. See CertExpiresSoon fire for web1 (10 days left). Run ./renew.sh and watch it resolve.",ok:"chat-bridge shows CertExpiresSoon firing for web1 and later resolved; probe_ssl_earliest_cert_expiry shows about 90 days after renewal.",h:["The lab CA certificate is in ca/; mount it into blackbox or set insecure_skip_verify only for the TLS verify, not the expiry metric.","Check the date by hand with openssl s_client first."]},
 {s:"Run ./check.sh --plant: it breaks one thing at random (a failed systemd unit on web1, a held-open deleted file filling db1, a web1 certificate swap to a nearly expired one, or nginx stopped). Find it from alerts and dashboards only, fix it, and run ./check.sh.",ok:"work/incident.md names the alert that led you there, the cause and the fix, and ./check.sh passes every step.",h:["Start from what alerted, not from guessing.","For a full disk where du disagrees with df, think of lsof +L1."]}
 ],
 accept:["prometheus.yml, alert rules and Alertmanager config in your portfolio repo, with a short README explaining each alert's severity and runbook.","A screenshot or JSON export of your Grafana dashboard.","capacity.md with forecast timings and your tuning reasoning, and the planted-fault incident note."],
 stretch:"Add a dead man's switch: an always-firing Watchdog alert routed to a receiver, and a small script that alerts (prints and exits non-zero) if no Watchdog has arrived in 5 minutes. Stop Prometheus and show the script detects it.",
 done:"Paste your alert rules, the capacity timings, the certificate alert firing and resolving, and the check.sh output."},
boss:["Name the five things you'd monitor on every server and the exact metric or query for each, and explain why MemAvailable beats MemFree.","Design an alert policy for a 20-server team that pages only for urgent, actionable problems. Explain for:, grouping, inhibition and silences.","Explain how predict_linear works, how you'd choose the window and horizon, and how certificate-expiry monitoring would have prevented the Teams 2020 outage."]
});
