/* Lap: Your first SIEM (s5). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s5",track:"sec",name:"Your first SIEM",
goal:"Run Wazuh (or the free Elastic stack), ship Windows and Linux logs into it, search them confidently, and write and test a simple detection rule.",
res:[["Wazuh: deploy with Docker (single node)","https://documentation.wazuh.com/current/deployment-options/docker/wazuh-container.html"],["Wazuh: ruleset and custom rules","https://documentation.wazuh.com/current/user-manual/ruleset/index.html"],["Wazuh: testing rules with wazuh-logtest","https://documentation.wazuh.com/current/user-manual/ruleset/testing.html"],["Elastic Security documentation","https://www.elastic.co/guide/en/security/current/index.html"],["Elastic Common Schema (ECS) reference","https://www.elastic.co/guide/en/ecs/current/index.html"],["Kibana Query Language (KQL)","https://www.elastic.co/guide/en/kibana/current/kuery-query.html"],["US GAO report on the Equifax data breach (GAO-18-559)","https://www.gao.gov/products/gao-18-559"],["Videos: Wazuh SIEM home lab","https://www.youtube.com/results?search_query=wazuh+siem+home+lab+docker+tutorial"]],
work:"With permission, find out which SIEM or log platform your company uses (Splunk, Sentinel, Elastic, Wazuh, QRadar, a cloud provider's tool, or none), which systems send logs to it, and how long data is kept. If you have read access, run one search for your own logins over the last week and check that the times match what you remember.",
cards:[
{id:"s5c1",hat:"s",t:"What a SIEM does, and why it fails",
 pred:"A company collects every log into a SIEM, yet a breach goes unnoticed for months. Name three reasons that could happen even though the evidence was 'in the SIEM'.",
 basics:`<p>A <b>SIEM</b> (security information and event management) system <b>collects</b> logs from many machines, <b>parses</b> them into fields, <b>stores</b> them for searching, and runs <b>rules</b> that raise alerts. It gives a SOC one place to search everything and one queue of alerts. Examples: Splunk, Microsoft Sentinel, Elastic Security, Wazuh, IBM QRadar, Google SecOps.</p>`,
 why:`<p><b>Equifax, 2017.</b> Attackers exploited a known vulnerability in Apache Struts (CVE-2017-5638) in a public-facing dispute portal and stayed in the network for about 76 days, according to the US Government Accountability Office's 2018 report (GAO-18-559). Data on at least 145.5 million people was taken (GAO's figure; Equifax's later total was about 147 million). The suspicious traffic was noticed only after Equifax renewed an expired digital certificate on a device that inspected encrypted traffic; while the certificate was expired, that inspection wasn't happening.</p><p>The general lesson: monitoring that silently stops is worse than none, because everyone believes it is working. A SIEM is only as good as its <b>inputs</b> (are logs arriving?), <b>parsing</b> (are fields correct?), <b>rules</b> (do they fire on real attacks?) and <b>people</b> (does anyone act on alerts?).</p>`,
 how:`<p><b>The pipeline</b>:</p>
<ol><li><b>Collect</b>: agents (Wazuh agent, Elastic Agent, Splunk forwarder), syslog, cloud APIs.</li>
<li><b>Parse and normalise</b>: turn raw text into fields (source IP, user, event ID). Different sources use different names; schemas such as ECS (Elastic Common Schema) map them to common names like <code>source.ip</code> and <code>user.name</code>.</li>
<li><b>Enrich</b>: add GeoIP, asset owner, threat-intel matches.</li>
<li><b>Store and index</b>: hot storage for fast search (days to weeks), cheaper warm or cold storage for months.</li>
<li><b>Detect</b>: rules on single events ("4720 on a DC") or patterns over time ("10 failures then a success").</li>
<li><b>Alert and case</b>: send alerts to a queue or case tool for triage.</li></ol>
<p><b>Wazuh's architecture</b>: agents send events to the <b>Wazuh server</b> (manager), which decodes them and runs rules; alerts and archived events go to the <b>Wazuh indexer</b> (based on OpenSearch); the <b>Wazuh dashboard</b> (based on OpenSearch Dashboards) is the web UI. By default only events that match a rule at level 3 or above are stored as alerts; raw events are archived only if you turn archiving on.</p>
<p><b>Sizing</b>: SIEM cost is driven by volume (GB per day) and retention. A rough planning figure: a Windows workstation with Sysmon sends tens of MB a day, a busy domain controller or web server far more. Measure before buying.</p>
<p><b>Silent failures to watch</b>: an agent stops reporting; a log format changes after an update and parsing breaks; disk fills and indexing stops; time zones are wrong so events land hours away from where you search.</p>`,
 code:[{t:"Start a single-node Wazuh stack with Docker (lab)",src:`# Linux host prerequisite for the indexer (OpenSearch)
sudo sysctl -w vm.max_map_count=262144
git clone https://github.com/wazuh/wazuh-docker.git -b v4.9.2 --depth 1    # use the tag the lab pins
cd wazuh-docker/single-node
docker compose -f generate-indexer-certs.yml run --rm generator           # self-signed certs
docker compose up -d
docker compose ps                         # manager, indexer, dashboard should be Up (healthy)
# dashboard: https://localhost  (default user/password are in the Wazuh docs; change them)`,note:"The indexer wants several GB of RAM. On an 8 GB laptop, close other heavy apps; the lab's compose file sets a smaller Java heap."},
 {t:"Is data arriving? Quick health checks",src:`# agents and their last keep-alive
docker compose exec wazuh.manager /var/ossec/bin/agent_control -l
# alerts written in the last minute (manager side)
docker compose exec wazuh.manager tail -n 5 /var/ossec/logs/alerts/alerts.json
# indexer: how many alert documents today
curl -sk -u admin:CHANGE_ME "https://localhost:9200/wazuh-alerts-*/_count?q=timestamp:>now-1d"`,note:"Make 'is data arriving from every source?' a daily check, and later an alert of its own."}],
 breaks:[
 ["Indexer container exits at start","vm.max_map_count too low, or not enough RAM","<code>docker compose logs wazuh.indexer</code>; set the sysctl; lower the heap in the compose file"],
 ["Host is in the SIEM but its alerts stopped last Tuesday","Agent stopped, certificate expired, or network change","agent_control -l shows 'Disconnected'; alert on agents not seen for over an hour"],
 ["Events appear 5.5 hours in the future or past","Source logs in local time parsed as UTC (or the reverse)","Compare a known event's real time with its SIEM timestamp; fix the source's time zone or the parser"],
 ["Searches miss events you know happened","Event didn't match any rule, so Wazuh didn't store it as an alert","Enable archives (logall_json) in the lab, or write a rule; know what your SIEM keeps by default"]],
 prod:`<p>SOCs monitor the SIEM itself: ingestion volume per source per hour, agents not reporting, parsing errors and storage. A drop in a source's volume gets a ticket like any other alert. Retention is set by policy and law (for example CERT-In's 180-day log retention direction in India) and by cost; many teams keep 30 to 90 days hot and the rest in cheap storage.</p><p>Trade-off: collecting everything is expensive and slows searches; collecting too little leaves blind spots. Start from the detections and investigations you need, then choose sources.</p>`,
 apply:`<p>Start the lab's Wazuh stack, log in to the dashboard, and write a five-line health note: version, number of agents and their status, alerts in the last hour, the oldest data held, and one way the stack could fail silently.</p>`,
 quiz:[{q:"A Windows server's logs stopped reaching the SIEM three days ago and no one noticed. What should have caught it?",o:["The server's antivirus","A rule alerting on sources or agents that stop reporting","The user","Nothing can catch it"],a:1,w:"Missing data must be an alert. Silence looks like safety otherwise."},
  {q:"In Wazuh's default setup, an event that matches no rule (or only a level 0-2 rule) is...",o:["Stored as an alert anyway","Not stored in the alerts index unless archiving is enabled","Deleted from the source host","Sent to MITRE"],a:1,w:"Wazuh stores alerts at level 3 and above by default; full archives are optional and cost storage."},
  {q:"Why normalise fields to a schema like ECS?",o:["To compress data","So one query (e.g. source.ip) works across firewalls, Windows and Linux logs","For licensing","To encrypt logs"],a:1,w:"Without common field names, every search and rule must know every source's naming."}],
 watch:"what is a siem how it works soc wazuh architecture"},

{id:"s5c2",hat:"s",t:"Shipping Windows and Linux logs in",
 pred:"You install the Wazuh agent on a Linux server and a Windows VM. Which logs do you think arrive by default, and which do you have to add yourself?",
 basics:`<p>An <b>agent</b> is a small program on each host that reads logs and sends them to the SIEM, encrypted, retrying if the network drops. Where you can't install an agent (network devices, appliances), devices send <b>syslog</b> to a collector. Each source needs the right <b>format</b> setting so the SIEM can parse it.</p>`,
 why:`<p>A generic scenario that happens in almost every new SIEM project (not a named incident): the team installs agents everywhere, sees thousands of events, and declares victory. Months later, during an incident, they find that Sysmon logs were never collected (the channel wasn't configured), web servers sent only the error log, and the domain controllers' Security events were capped by a size filter. The SIEM looked busy, but the evidence that mattered wasn't there.</p><p>Every source needs a short test: generate a known event on the host, then find it in the SIEM with the right time and fields.</p>`,
 how:`<p><b>Wazuh agent defaults</b> (varies a little by version and OS):</p>
<ul><li><b>Windows</b>: Security, System and Application event channels; add Sysmon, PowerShell and others with <code>&lt;localfile&gt;</code> blocks using <code>log_format eventchannel</code>.</li>
<li><b>Linux</b>: common files such as <code>/var/log/auth.log</code> or <code>/var/log/secure</code>, syslog, dpkg/yum logs; add <code>/var/log/audit/audit.log</code> (<code>log_format audit</code>), nginx logs (<code>apache</code> or <code>syslog</code> format), or the journal (<code>log_format journald</code> in recent versions).</li></ul>
<p><b>Agent enrolment</b>: the agent registers with the manager (port 1515), then sends events on port 1514 (TCP by default in recent versions). Agents can be grouped (for example <code>windows-servers</code>, <code>linux-web</code>) and get shared config from the manager.</p>
<p><b>Syslog sources</b>: firewalls and switches send RFC 3164/5424 syslog on UDP or TCP 514 to a collector. UDP drops messages silently under load; prefer TCP or TLS where supported.</p>
<p><b>Time</b>: every host should sync with NTP. SIEMs record both the event's own time and the ingest time; a large gap between them means delays or wrong clocks.</p>
<p><b>Test every source</b>: Windows: a failed logon (4625). Linux: a failed SSH login, a sudo command. Web: a request for <code>/pitstop-test</code>. Then search for each and check the timestamp and parsed fields.</p>`,
 code:[{t:"Enrol a Linux agent and add audit and nginx logs",src:`# on the Linux host (Debian/Ubuntu), pointing at the manager's IP
WAZUH_MANAGER=192.168.56.1 WAZUH_AGENT_NAME=web01 WAZUH_AGENT_GROUP=linux-web \\
  sudo -E apt-get install -y wazuh-agent      # after adding the Wazuh apt repo per the docs
# extra sources: append inside <ossec_config> in /var/ossec/etc/ossec.conf
#   <localfile><log_format>audit</log_format><location>/var/log/audit/audit.log</location></localfile>
#   <localfile><log_format>apache</log_format><location>/var/log/nginx/access.log</location></localfile>
sudo systemctl enable --now wazuh-agent
sudo tail -f /var/ossec/logs/ossec.log      # look for 'Connected to the server' and 'Analyzing file'`,note:"The agent version must not be newer than the manager. Pin both to the lab's version."},
 {t:"Generate test events and confirm they arrived",src:`# Linux: a failed SSH login and a sudo command
ssh nosuchuser@localhost true 2>/dev/null; sudo -k; sudo true
curl -s http://localhost/pitstop-test >/dev/null
# Windows (PowerShell): a failed logon
runas /user:pitstop-nobody cmd     # type a wrong password when asked
# then in the Wazuh dashboard (Discover, index wazuh-alerts-*), last 15 minutes:
#   agent.name:web01 and rule.groups:authentication_failed
#   agent.name:win-srv and data.win.system.eventID:4625`,note:"Record each test as source, event, found yes/no, delay in seconds. That table is your source inventory."}],
 breaks:[
 ["Agent shows 'Never connected'","Firewall blocks 1514/1515, wrong manager IP, or enrolment failed","<code>nc -vz MANAGER 1514</code> and 1515; check ossec.log on the agent"],
 ["Sysmon events don't appear","No localfile block for the Sysmon channel","Add it (lap s4 card 4) and restart the agent"],
 ["nginx lines arrive but no fields","Wrong log_format for the file","Use the format matching the log (apache for combined); test with wazuh-logtest"],
 ["Agent version mismatch error","Agent newer than the manager","Install the agent version matching the manager"],
 ["Firewall syslog arrives in bursts or with gaps","UDP syslog dropping under load","Switch to TCP; monitor message rates per source"]],
 prod:`<p>Teams roll out agents with configuration management (Ansible, Intune, SCCM) and keep an inventory of expected sources so missing ones are noticed. Agent groups keep config consistent per server role. For cloud services (Microsoft 365, AWS CloudTrail, Okta), SIEMs pull logs by API rather than an agent.</p><p>Trade-off: agents give rich, reliable collection but are software to maintain on every host. Agentless collection (syslog, Windows Event Forwarding) is lighter but less reliable and less detailed.</p>`,
 apply:`<p>Enrol the lab's Linux container and (in full mode) the Windows VM. Add audit.log and nginx on Linux and Sysmon on Windows. Fill in a source inventory table: source, test event, found, fields parsed correctly, delay.</p>`,
 quiz:[{q:"You add a <localfile> for /var/log/nginx/access.log with log_format syslog, and fields like status and URL aren't parsed. Why?",o:["nginx is down","The format doesn't match; access logs need the apache (combined) format","Wazuh can't read nginx","The agent is offline"],a:1,w:"The log_format tells the manager which decoder family to use. Combined access logs use the apache format."},
  {q:"Which test best proves a Windows source is fully working?",o:["The agent icon is green","Generate a 4625 and find it in the SIEM with correct time and parsed user and IP","Restart the agent","Count total events"],a:1,w:"An end-to-end test with a known event checks collection, parsing and timing together."},
  {q:"Why prefer TCP over UDP for syslog from a firewall?",o:["It's encrypted","UDP drops messages silently when busy; TCP retransmits","UDP doesn't work","TCP is faster"],a:1,w:"UDP has no delivery guarantee. TCP (or TLS) avoids silent gaps."}],
 watch:"wazuh agent install windows linux sysmon localfile configuration"},

{id:"s5c3",hat:"s",t:"Searching: queries, fields and time",
 pred:"You're asked: 'did anyone log in to any server from outside India last night?' Write the search you'd run, in words: which fields, which values, which time range.",
 basics:`<p>Searching a SIEM is filtering events by <b>field values</b> over a <b>time range</b>, then counting or grouping the results. Wazuh's dashboard and Kibana use <b>DQL/KQL</b> (field:value syntax) or <b>Lucene</b>. Splunk uses SPL, Sentinel uses KQL (a different language with the same name). The ideas transfer; the syntax changes.</p>`,
 why:`<p>Most triage time is spent searching: "what else did this user do?", "has this IP touched any other host?", "when did this start?". An analyst who can write a correct query in a minute closes alerts five times faster than one who scrolls. This course's <b>Log hunt</b> levels use the same Kibana-style query bar, so the habits carry over directly.</p><p>A generic example (not a named incident): an analyst searches <code>user.name:jsmith</code> and finds nothing, concludes the account was not used, and closes the alert. The Windows events actually store the name in <code>data.win.eventdata.targetUserName</code> as <code>JSmith</code>. Knowing your field names, and checking a raw event first, prevents false "nothing found" answers.</p>`,
 how:`<p><b>DQL/KQL basics</b> (Wazuh dashboard, Kibana):</p>
<table><tbody>
<tr><td><code>rule.level >= 10</code></td><td>Range</td></tr>
<tr><td><code>agent.name:web01 and rule.groups:authentication_failed</code></td><td>AND of two fields</td></tr>
<tr><td><code>data.srcip:(203.0.113.7 or 198.51.100.23)</code></td><td>OR on one field</td></tr>
<tr><td><code>not data.srcip:10.*</code></td><td>Negation with wildcard</td></tr>
<tr><td><code>data.win.eventdata.commandLine:*encodedcommand*</code></td><td>Wildcard in a value (can be slow; case-sensitivity depends on field type)</td></tr>
<tr><td><code>rule.mitre.id:T1110</code></td><td>Alerts Wazuh tagged with an ATT&CK technique</td></tr>
</tbody></table>
<p><b>Useful Wazuh alert fields</b>: <code>timestamp</code>, <code>agent.name</code>, <code>rule.id</code>, <code>rule.level</code>, <code>rule.description</code>, <code>rule.groups</code>, <code>rule.mitre.id</code>, <code>data.srcip</code>, <code>data.srcuser</code>, <code>data.dstuser</code>, <code>full_log</code> (the raw line), and for Windows <code>data.win.system.eventID</code> and <code>data.win.eventdata.*</code>.</p>
<p><b>Method</b>: (1) set the time range first; (2) open one raw event and read its field names; (3) filter broad, then narrow; (4) use a visualisation or the field sidebar to see top values (top source IPs, top users); (5) save useful searches with clear names.</p>
<p><b>Time</b>: the dashboard shows times in your browser's time zone; the data is stored in UTC. When you write a report, state the zone.</p>`,
 code:[{t:"Search the Wazuh indexer from the command line (OpenSearch query DSL)",src:`# failed logins per source IP over the last 24 hours, top 10
curl -sk -u admin:CHANGE_ME -H 'Content-Type: application/json' \\
  "https://localhost:9200/wazuh-alerts-*/_search?size=0" -d '{
  "query": { "bool": { "filter": [
    { "range": { "timestamp": { "gte": "now-24h" } } },
    { "term":  { "rule.groups": "authentication_failed" } } ] } },
  "aggs": { "by_ip": { "terms": { "field": "data.srcip", "size": 10 } } }
}' | jq '.aggregations.by_ip.buckets'`,note:"The dashboard builds queries like this behind the scenes. Scripting them is how SOCs automate reports and enrichment."},
 {t:"The same questions in other SIEM languages (for reference)",src:`# Kibana / Elastic KQL with ECS fields
event.category:authentication and event.outcome:failure and not source.ip:10.0.0.0/8
# Splunk SPL
index=wineventlog EventCode=4625 earliest=-24h | stats count dc(TargetUserName) as users by IpAddress | sort -users
# Microsoft Sentinel / Defender KQL
SecurityEvent | where TimeGenerated > ago(24h) and EventID == 4625 | summarize count(), users=dcount(TargetUserName) by IpAddress | order by users desc`,note:"Interviewers often ask how you'd search for something. Answer with the logic (filter, time, group, count) and give one syntax you know well."}],
 breaks:[
 ["Search returns nothing for an event you know exists","Wrong time range, wrong field name, or wrong case","Widen time; open a raw event and copy the exact field name and value"],
 ["Wildcard search is very slow or times out","Leading wildcards scan every value","Filter by time and agent first; use exact fields where possible"],
 ["Counts differ between dashboard and report","Different time zones or index patterns","Use UTC in reports; confirm the index pattern (wazuh-alerts-* vs wazuh-archives-*)"],
 ["Field shows in Discover but can't be aggregated","Mapped as text, not keyword","Use the .keyword variant if present, or fix the index template"]],
 prod:`<p>SOCs keep a library of saved searches and dashboards (failed logins by source, admin group changes, new services, rare processes) so tier 1 doesn't start from a blank bar. Query skills are tested in interviews and in vendor certifications (Splunk Core User, Microsoft SC-200 for Sentinel/Defender KQL).</p><p>Trade-off: dashboards answer known questions fast; investigations need ad-hoc queries. Learn both, and learn one query language well rather than several badly.</p>`,
 apply:`<p>In the lab Wazuh, write and save five searches: failed SSH logins by source IP; Windows 4625 by target user; successful logins after failures from the same IP; new Windows services (7045); alerts tagged with any ATT&CK credential-access technique. Note the field names each one needed.</p>`,
 quiz:[{q:"You search user.name:alice in Wazuh and find nothing, but alice failed to log in on Windows an hour ago. Most likely cause?",o:["Wazuh lost the event","The Windows alert stores the user in a different field (e.g. data.win.eventdata.targetUserName)","Alice doesn't exist","The dashboard is broken"],a:1,w:"Field names depend on the source and decoder. Check a raw event first."},
  {q:"What should you set first when starting a SIEM search?",o:["The colour theme","The time range","The number of results","The language"],a:1,w:"Time scopes everything: too short misses events, too long is slow and noisy."},
  {q:"Which query finds failed logins NOT from the internal 10.x network (KQL with ECS)?",o:["event.outcome:failure and source.ip:10.0.0.0/8","event.outcome:failure and not source.ip:10.0.0.0/8","not event.outcome:failure","source.ip:failure"],a:1,w:"Combine the outcome filter with a negated CIDR match on source.ip."}],
 watch:"wazuh dashboard discover search query dql kibana kql tutorial"},

{id:"s5c4",hat:"s",t:"Rules and alerts: from event to detection",
 pred:"Wazuh already has thousands of rules. Give one reason you'd still write your own, and one way your rule could cause more harm than good.",
 basics:`<p>A <b>rule</b> says "when an event looks like this, raise an alert at this level". Wazuh rules are XML: each has an ID, a <b>level</b> from 0 (ignore) to 15 (critical), conditions (match text, field values, a parent rule), and a description. <b>Decoders</b> run first and extract fields from raw log lines. Your own rules go in <code>local_rules.xml</code> with IDs from 100000 up.</p>`,
 why:`<p>Built-in rules know about generic attacks; they don't know your environment. A generic example (not a named incident): an organisation's only path for admins into production is a bastion host at 10.20.0.5. Built-in rules alert on SSH brute force, but say nothing about a <b>successful</b> SSH login to a production server from anywhere else, which in that company is never legitimate. A five-line custom rule turns that local knowledge into a high-confidence alert.</p><p>Writing rules, and proving they fire, is the start of detection engineering, covered in depth with Sigma in a later lap.</p>`,
 how:`<p><b>Wazuh rule anatomy</b>:</p>
<ul><li><code>id</code> (100000 to 120000 for custom), <code>level</code> (0 to 15).</li>
<li><code>if_sid</code>: only consider events that already matched this parent rule (for example 5715, the built-in "sshd: authentication success").</li>
<li><code>if_group</code>, <code>match</code> / <code>regex</code> (text in the log), <code>field name="..."</code> (decoded field value), <code>srcip</code> (with CIDR and negation).</li>
<li><code>frequency</code> and <code>timeframe</code> with <code>if_matched_sid</code>: fire when the parent matched N times in T seconds (optionally <code>same_srcip</code>).</li>
<li><code>mitre</code> block for ATT&CK IDs, <code>group</code> for categories.</li></ul>
<p><b>Levels</b> drive the queue. A common local convention: 3 to 6 informational, 7 to 9 review in the shift, 10 to 12 triage now, 13 to 15 page someone. Agree it with the team and stick to it.</p>
<p><b>Test before deploy</b>: <code>wazuh-logtest</code> reads a log line from you and shows which decoder and rules matched. Paste a real line, check the result, then deploy and generate the event for real.</p>
<p><b>Every rule needs</b>: a description that says what and why, an ATT&CK tag, a known false-positive list, and a test event you keep with it.</p>`,
 code:[{t:"Two custom rules (manager: /var/ossec/etc/rules/local_rules.xml)",src:`<group name="local,sshd,">
  <!-- successful SSH login to a production server from anywhere except the bastion -->
  <rule id="100100" level="12">
    <if_sid>5715</if_sid>
    <srcip>!10.20.0.5</srcip>
    <description>SSH login not via bastion: $(srcuser) from $(srcip)</description>
    <mitre><id>T1078</id><id>T1021.004</id></mitre>
    <group>pitstop,</group>
  </rule>
  <!-- 8 failed logins from one source in 120 s: likely brute force -->
  <rule id="100101" level="13" frequency="8" timeframe="120">
    <if_matched_sid>5716</if_matched_sid>
    <same_srcip />
    <description>Possible brute-force: 8 SSH failures from $(srcip) in 2 minutes</description>
    <mitre><id>T1110</id></mitre>
  </rule>
</group>`,note:"5715 and 5716 are the built-in sshd success and failure rules in current Wazuh rulesets; confirm IDs in your version with wazuh-logtest. Restart the manager after editing (docker compose restart wazuh.manager)."},
 {t:"Test a rule with wazuh-logtest, then for real",src:`docker compose exec wazuh.manager /var/ossec/bin/wazuh-logtest
# paste a line like this and press Enter:
# Dec 20 04:12:09 web01 sshd[2211]: Accepted password for deploy from 198.51.100.23 port 51514 ssh2
# expect: Phase 2 decoder 'sshd', Phase 3 rule 100100 level 12 'SSH login not via bastion'
# then generate it for real from a non-bastion address and search:
#   rule.id:100100`,note:"Keep the test line in a file next to the rule. When you change the rule later, rerun the test: that is a regression test for detections."}],
 breaks:[
 ["Rule never fires","Parent if_sid wrong for this log, or decoder didn't extract srcip","wazuh-logtest shows which rule matched; adjust if_sid or use the right field"],
 ["Manager won't restart after editing","XML error or duplicate rule ID","<code>docker compose logs wazuh.manager</code> names the line; validate XML; use unique IDs"],
 ["New rule floods the queue","Condition too broad (missed an allow-list)","Add exclusions with owners and review dates; lower the level until tuned"],
 ["Frequency rule misses slow attacks","Timeframe shorter than the attack's spacing","Add a second rule over a longer window at a lower level, or detect in the SIEM with an aggregation query"]],
 prod:`<p>Mature teams store rules in Git, review them like code, test them against recorded attack data in CI, and track each rule's alert volume and true-positive rate. Sigma (a later lap) lets the same rule be converted for Wazuh, Elastic, Splunk or Sentinel. Rule changes that raise volume go through the same change process as any production change.</p><p>Trade-off: high-level rules catch attacks but wake people at night; low-level rules are cheap but ignored. Every rule should have a reason to exist and an owner.</p>`,
 apply:`<p>Write rule 100100 (adapted to the lab's bastion address) and rule 100101, test both with wazuh-logtest, deploy them, and trigger each one from the lab's attacker container. Keep the test lines and a screenshot of each alert.</p>`,
 quiz:[{q:"What does <if_sid>5715</if_sid> do in a custom rule?",o:["Disables rule 5715","Only evaluates events that already matched rule 5715","Sets the level to 5715","Sends the alert to agent 5715"],a:1,w:"if_sid makes your rule a child of another rule, inheriting its decoding and match."},
  {q:"Before deploying a new rule, what is the fastest way to check it matches a sample log line?",o:["Deploy and wait for an attack","Run the line through wazuh-logtest","Restart the indexer","Ask the vendor"],a:1,w:"wazuh-logtest shows the decoder and rule chain for a pasted line without affecting production."},
  {q:"A new rule produces 4,000 alerts a day, all from a backup job. What do you do?",o:["Delete the rule","Add a documented exclusion for that job (with an owner and review date) and keep the rule","Raise the level","Ignore the alerts"],a:1,w:"Tune with narrow, documented exclusions so the rule still catches real attacks."}],
 watch:"wazuh custom rules local_rules.xml wazuh-logtest tutorial"}
],
lab:{t:"Build a SIEM, feed it, search it, write a rule",where:"~/pitstop-labs/sec/s5",
 pred:"Before starting: after you enrol a Linux host and run the attacker script, which three alerts do you expect to see first, and at what Wazuh levels?",
 setupNote:`<p><b>Needs at least 8 GB RAM</b> (16 GB if you also run the Windows VM). <b>up.sh</b> sets <code>vm.max_map_count</code>, then starts with Docker Compose: <b>wazuh.manager</b>, <b>wazuh.indexer</b> and <b>wazuh.dashboard</b> (single-node Wazuh, version pinned by the lab, dashboard on <code>https://localhost</code>), plus two lab containers on a private Docker network 172.30.0.0/24: <b>web01</b> (Ubuntu with sshd, nginx and the Wazuh agent preinstalled but not yet enrolled) at 172.30.0.20, a <b>bastion</b> container at 172.30.0.5, and an <b>attacker</b> container at 172.30.0.66 with scripts that run SSH brute force, a successful login, and web scans against web01 only. With <b>up.sh --vm</b>, it also starts the Windows Server evaluation VM from lap s2 (Vagrant, host-only network) so you can enrol a Windows agent. <b>check.sh</b> queries the indexer to confirm web01 (and win-srv if present) is active and sending, that your custom rules 100100 and 100101 exist and have fired, and that your saved searches exist.</p>`,
 setup:`cd ~/pitstop-labs/sec/s5 && ./up.sh          # Wazuh + web01 + bastion + attacker (8 GB RAM)
# optional Windows agent: ./up.sh --vm           (adds the Windows eval VM, ~16 GB RAM total)
# dashboard: https://localhost  (credentials in README.md; accept the self-signed certificate)`,
 steps:[
 {s:"Health: log in, confirm the three Wazuh services are healthy, and write the health note from card 1.",ok:"out/health.md with version, agents, alerts/hour, oldest data and a silent-failure risk.",h:["<code>docker compose ps</code>","Agents page in the dashboard, or agent_control -l"]},
 {s:"Enrol web01 (and win-srv in full mode). Add audit.log and nginx on web01, Sysmon on Windows if installed. Fill the source inventory table using test events.",ok:"out/sources.md: each source, test event, found, fields parsed, delay.",h:["<code>docker compose exec web01 bash</code> then edit /var/ossec/etc/ossec.conf","Enrolment: set the manager address to wazuh.manager in the agent config, then start the agent."]},
 {s:"Run <code>docker compose exec attacker ./run-all.sh</code>. Using searches only (no rules yet), find: the brute-force source, any successful login, and the web scan paths.",ok:"Findings in out/notes.md with the exact query used for each answer.",h:["rule.groups:authentication_failed","agent.name:web01 and rule.groups:web"]},
 {s:"Save the five searches from card 3 in the dashboard with names starting 'pitstop-'.",ok:"Five saved searches visible in the dashboard.",h:["Discover, then Save, with a clear name."]},
 {s:"Write rules 100100 (login not via 172.30.0.5) and 100101 (8 failures in 120 s), test with wazuh-logtest, deploy, rerun the attacker script, confirm both fire. Run ./check.sh.",ok:"./check.sh passes: agents active, sources sending, both custom rules present and fired, saved searches found.",h:["Restart the manager after editing local_rules.xml.","Log in to web01 once from the bastion container to prove 100100 stays quiet for it."]}
 ],
 accept:["out/health.md and out/sources.md","out/notes.md with queries and answers","Two custom rules with test lines, both proven to fire (and 100100 proven quiet for the bastion)","./check.sh passing"],
 stretch:"Stand up the free Elastic stack instead (Elastic's start-local script or the lab's elastic profile), ship the same web01 logs with Elastic Agent, and repeat the five searches in KQL with ECS fields. Write half a page comparing the two.",
 done:"Paste your source inventory table, the query that found the successful login, and the two rules."},
boss:["Draw the path of one failed SSH login from the server's log file to an alert in the Wazuh dashboard, naming each component and port.","Name four ways a SIEM can fail silently and how you would detect each.","Write, from memory, a Wazuh rule that alerts on a successful SSH login from outside a trusted IP, and explain how you'd test it before deploying."]
});
