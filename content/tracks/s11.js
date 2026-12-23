/* Lap: Network evidence (s11). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s11",track:"sec",name:"Network evidence",
goal:"Answer 'what did this host talk to?' from packet captures, Zeek logs and Suricata alerts, and tune a noisy IDS rule without blinding it.",
res:[["Wireshark User's Guide","https://www.wireshark.org/docs/wsug_html_chunked/"],["Wireshark display filter reference","https://www.wireshark.org/docs/dfref/"],["Zeek documentation: log files","https://docs.zeek.org/en/master/logs/index.html"],["Suricata documentation: rules","https://docs.suricata.io/en/latest/rules/index.html"],["Suricata: EVE JSON output","https://docs.suricata.io/en/latest/output/eve/eve-json-output.html"],["Malware-Traffic-Analysis.net: practice pcaps and exercises","https://www.malware-traffic-analysis.net/"],["Mandiant: SUNBURST backdoor analysis (December 2020)","https://cloud.google.com/blog/topics/threat-intelligence/evasive-attacker-leverages-solarwinds-supply-chain-compromises-with-sunburst-backdoor"],["Videos: Zeek and Suricata for SOC analysts","https://www.youtube.com/results?search_query=zeek+logs+suricata+alerts+soc+analyst+tutorial"]],
work:"With your lead's OK, find out what network evidence your company keeps: firewall logs, proxy logs, DNS logs, NetFlow or VPC flow logs, an IDS, or full packet capture, and for how long. Write down which questions each can answer (who, when, how much, what content). That map is what you'll reach for in your first real investigation.",
cards:[
{id:"s11c1",hat:"s",t:"Read a packet capture with Wireshark and tshark",
 pred:"You get a 400 MB pcap and one question: did host 10.5.0.23 download anything suspicious? What would you look at first, before reading a single packet?",
 basics:`<p>A <b>pcap</b> is a recording of packets. <b>Wireshark</b> shows them in a GUI; <b>tshark</b> is the same engine on the command line. A <b>capture filter</b> (BPF, e.g. <code>host 10.5.0.23</code>) decides what gets recorded; a <b>display filter</b> (e.g. <code>ip.addr==10.5.0.23 &amp;&amp; http</code>) decides what you see afterwards. Analysts start from summaries, not from packet one.</p>`,
 why:`<p>Logs say what a system chose to record. Packets are what actually crossed the wire. When an endpoint was wiped, or an attacker cleared logs, or a device has no agent (printers, cameras, OT), network evidence may be all you have.</p>
<p>Reading pcaps is a core skill in SOC interviews and in certifications such as BTL1 and CySA+. Public exercises built from real infections, such as Brad Duncan's Malware-Traffic-Analysis.net, are the standard way to practise.</p>`,
 how:`<p><b>Top-down, in this order:</b></p>
<table><tbody>
<tr><td>1. Shape</td><td>Time span, packet count, protocols</td><td><code>capinfos</code>, Statistics → Protocol Hierarchy (<code>-z io,phs</code>)</td></tr>
<tr><td>2. Who talked</td><td>Conversations sorted by bytes; endpoints</td><td>Statistics → Conversations (<code>-z conv,ip</code>, <code>-z conv,tcp</code>)</td></tr>
<tr><td>3. Names</td><td>Every DNS query and answer; TLS server names (SNI); HTTP hosts</td><td><code>dns.flags.response==0</code>, <code>tls.handshake.extensions_server_name</code>, <code>http.host</code></td></tr>
<tr><td>4. Content</td><td>HTTP requests, user agents, downloads</td><td><code>http.request</code>, Follow TCP Stream, File → Export Objects → HTTP</td></tr>
<tr><td>5. Oddities</td><td>Scans (many SYNs, no replies), unusual ports, regular beacons</td><td><code>tcp.flags.syn==1 &amp;&amp; tcp.flags.ack==0</code>, Statistics → I/O Graph</td></tr>
</tbody></table>
<p><b>Encrypted traffic</b> (most of it) still shows: DNS queries (unless DoH), the TLS server name in the ClientHello, certificate details in TLS 1.2, packet sizes, timing and volume. That is often enough to identify command-and-control or exfiltration without decrypting anything.</p>
<p><b>Handling:</b> pcaps from real networks contain passwords, cookies and personal data. Keep them in a restricted case folder, share filtered extracts only, and delete them when policy says.</p>`,
 code:[{t:"Summaries first, then drill down (tshark)",src:`capinfos lab-incident.pcap
tshark -r lab-incident.pcap -q -z io,phs | head -40            # protocol hierarchy
tshark -r lab-incident.pcap -q -z conv,ip | head -25           # top talkers by bytes
# every DNS question asked by the host
tshark -r lab-incident.pcap -Y 'ip.src==10.5.0.23 && dns.flags.response==0' -T fields -e frame.time -e dns.qry.name | sort -k4 | uniq -c -f3 | sort -rn | head
# TLS server names (SNI) the host connected to
tshark -r lab-incident.pcap -Y 'tls.handshake.type==1 && ip.src==10.5.0.23' -T fields -e ip.dst -e tls.handshake.extensions_server_name | sort | uniq -c | sort -rn
# HTTP requests with user agents
tshark -r lab-incident.pcap -Y http.request -T fields -e ip.src -e http.host -e http.request.uri -e http.user_agent
# carve downloaded files, then hash them
mkdir -p objects && tshark -r lab-incident.pcap -q --export-objects http,objects && sha256sum objects/*`,note:"Never open carved files on your own machine; hash them and analyse in the lab (S8)."}],
 breaks:[
 ["Display filter shows nothing","Used capture-filter syntax (host 1.2.3.4) in the display filter bar","Display filters use field names: <code>ip.addr==1.2.3.4</code>"],
 ["HTTP download missing from Export Objects","It was HTTPS, or HTTP on a non-standard port not decoded","Decode As → HTTP for that port; for HTTPS, use SNI, sizes and timing instead"],
 ["Wireshark freezes on a big pcap","Too large for the GUI","Filter first with tshark or <code>editcap</code>/<code>tcpdump -r big.pcap -w small.pcap host X</code>"],
 ["Lots of 'TCP checksum incorrect' warnings","Checksum offload: captured on the sending host before the NIC filled it in","Harmless; turn off checksum validation in preferences"],
 ["Timestamps don't match the SIEM","Pcap times are UTC epoch; display set to local time","View → Time Display Format → UTC; always write UTC in reports"]],
 prod:`<p>Full packet capture is expensive, so most companies keep it briefly (hours to days) at a few points, or not at all. Teams rely more on metadata: Zeek logs, NetFlow/IPFIX, firewall and proxy logs, VPC flow logs. When a capture is needed during an incident, it's taken on purpose: <code>tcpdump -i eth0 -w case.pcap host X</code>, rotated with <code>-C</code>/<code>-G</code>, with approval, because it may contain personal data. Tools such as Arkime (formerly Moloch) index large captures for search.</p>`,
 apply:`<p>On the lab pcap, answer for host 10.5.0.23: top 5 destinations by bytes, every domain it resolved, every TLS server name, every HTTP request, and any file it downloaded (with SHA-256). Put each answer next to the tshark command that produced it.</p>`,
 quiz:[{q:"Which Wireshark display filter shows only TCP connection attempts (first SYN packets)?",o:["tcp.port==80","tcp.flags.syn==1 && tcp.flags.ack==0","host 10.0.0.1","tcp.analysis.retransmission"],a:1,w:"The first packet of a handshake has SYN set and ACK clear. Many of these with no replies indicate a scan or blocked connections."},
  {q:"The traffic is all HTTPS. What can you still learn without decrypting?",o:["Nothing","Server names (SNI), DNS queries, IPs, timing, sizes and volume","The passwords","The HTML content"],a:1,w:"Metadata is often enough to identify beaconing, exfiltration or a known bad domain."},
  {q:"You need to share part of a pcap with another team. What should you do?",o:["Send the full pcap by email","Extract only the relevant flows and share through the case system, because pcaps can contain credentials and personal data","Post it to a public analysis site","Convert it to text"],a:1,w:"Minimise and protect captured data, like any other evidence with personal data in it."}],
 watch:"wireshark tutorial soc analyst pcap analysis malware traffic"},

{id:"s11c2",hat:"s",t:"Zeek logs: the network as searchable records",
 pred:"A host makes a 300-byte HTTPS connection to the same IP every 60 seconds, all night, when nobody is logged in. Which log fields would show this, and what could innocently cause it?",
 basics:`<p><b>Zeek</b> watches traffic (live or from a pcap) and writes one record per connection and per protocol event: <code>conn.log</code> (every connection: who, port, duration, bytes, state), <code>dns.log</code>, <code>http.log</code>, <code>ssl.log</code>, <code>files.log</code>, <code>x509.log</code> and more. Records share a <b>uid</b>, so you can join a connection to its DNS name, HTTP request and file.</p>`,
 why:`<p>Zeek logs are small (a few percent of the traffic size), searchable for months, and answer most investigation questions without full packets. They're the default network data source in many SOCs, often fed into the SIEM.</p>
<p><b>A real case:</b> in December 2020, FireEye (now Mandiant) disclosed the SUNBURST backdoor, hidden in signed updates of SolarWinds Orion software. SolarWinds said fewer than 18,000 customers installed the affected versions. The backdoor waited up to two weeks, then sent DNS queries to subdomains of <code>avsvmcloud.com</code> that encoded the victim's domain name. In DNS logs that looked like long random subdomains of one rare domain, coming from the Orion server: exactly the kind of pattern a <code>dns.log</code> search finds once you know what to ask.</p>`,
 how:`<p><b>conn.log fields to know:</b> <code>ts</code>, <code>uid</code>, <code>id.orig_h</code>/<code>id.orig_p</code> (client), <code>id.resp_h</code>/<code>id.resp_p</code> (server), <code>proto</code>, <code>service</code> (protocol Zeek recognised, regardless of port), <code>duration</code>, <code>orig_bytes</code>/<code>resp_bytes</code>, <code>conn_state</code>, <code>history</code>.</p>
<table><tbody>
<tr><td><code>S0</code></td><td>SYN sent, no reply: scans, blocked or dead hosts</td></tr>
<tr><td><code>REJ</code></td><td>Rejected (RST reply): port closed</td></tr>
<tr><td><code>SF</code></td><td>Normal setup and teardown</td></tr>
<tr><td><code>RSTO</code>/<code>RSTR</code></td><td>Reset by originator / responder after setup</td></tr>
<tr><td><code>OTH</code></td><td>No handshake seen (capture started mid-connection)</td></tr>
</tbody></table>
<p><b>Questions and where to answer them:</b> scanning → many <code>S0</code>/<code>REJ</code> from one source to many ports or hosts; exfiltration → large <code>orig_bytes</code> (client sent a lot) to a rare destination; protocol on the wrong port → <code>service</code> doesn't match the port (SSH on 443); C2 beaconing → regular intervals to one destination with similar sizes; DNS tunnelling → many unique long subdomains under one domain, often TXT queries.</p>
<p><b>Beaconing in practice:</b> group connections by (source, destination), sort by time, compute gaps. A real beacon has many connections, low variation in gap (often with 10-20% random jitter), and similar byte counts. Innocent beacons exist: update checks, telemetry, NTP, monitoring agents, cloud sync. The decision comes from the destination's reputation and the process on the host (EDR, S4), not from timing alone. RITA (from Active Countermeasures) automates this scoring on Zeek logs.</p>`,
 code:[{t:"Generate Zeek logs from a pcap and query them",src:`mkdir -p zeek && cd zeek
zeek -C -r ../lab-incident.pcap LogAscii::use_json=F     # -C ignores checksum errors
ls *.log
# scanners: sources with the most failed connection attempts
zeek-cut id.orig_h conn_state < conn.log | grep -E 'S0|REJ' | sort | uniq -c | sort -rn | head
# biggest uploads (client sent the most bytes)
zeek-cut id.orig_h id.resp_h id.resp_p orig_bytes < conn.log | sort -k4 -rn | head
# rare domains and long random-looking subdomains
zeek-cut query < dns.log | awk -F. '{print $(NF-1)"."$NF}' | sort | uniq -c | sort -n | head -20
zeek-cut query < dns.log | awk 'length($1) > 40' | head
# protocol on an unexpected port
zeek-cut id.resp_p service < conn.log | awk '$2=="ssh" && $1!=22' | sort | uniq -c
# join: what files came over HTTP, from where?
zeek-cut uid mime_type sha1 < files.log | head`,note:"zeek-cut picks columns by name from Zeek's TSV logs. In a SIEM the same fields become searchable columns."},
 {t:"Score beacons: interval regularity per (source, destination)",src:`zeek-cut ts id.orig_h id.resp_h < conn.log | sort -k2,2 -k3,3 -k1,1n |
awk '{k=$2" "$3; if (k==pk) {d=$1-pt; n[k]++; s[k]+=d; ss[k]+=d*d} pk=k; pt=$1}
     END {for (k in n) if (n[k]>=20) {m=s[k]/n[k]; v=ss[k]/n[k]-m*m; if (v<0) v=0;
          printf "%-35s n=%d mean=%.1fs sd=%.1fs\\n", k, n[k], m, sqrt(v)}}' | sort -t= -k4 -n | head`,note:"Low standard deviation relative to the mean, many connections, one destination: a beacon candidate. Then ask what process makes it and what the destination is."}],
 breaks:[
 ["conn.log full of OTH and odd states","Capture missed handshakes (asymmetric routing, started mid-session)","Check where the tap sits; both directions must be visible"],
 ["Every internal host flagged as beaconing","Update agents, NTP, monitoring and sync clients are regular too","Exclude known destinations with an owner; focus on rare destinations"],
 ["dns.log empty though hosts browse","Clients use DNS over HTTPS, or DNS goes via a resolver outside the tap","Capture at the resolver, or log at the resolver; block or manage DoH"],
 ["Zeek drops packets on a busy link","Not enough CPU workers","Check <code>capture_loss.log</code>; add workers or load balancing (AF_PACKET fanout)"],
 ["Exfil missed: 'small' uploads","Attacker sends data slowly in many small connections","Sum orig_bytes per destination per day, not per connection"]],
 prod:`<p>Zeek runs on sensors at network chokepoints (internet edge, data centre core, cloud traffic mirroring) and ships logs to the SIEM. Security Onion bundles Zeek, Suricata and a search UI for free. Corelight sells commercial Zeek sensors. Teams keep Zeek logs for 30 to 365 days because they're small, and full pcap for hours. Baselining "what's normal here" is ongoing work that makes every later hunt faster.</p>`,
 apply:`<p>Run Zeek on the lab pcap. Find: the scanning host and how many ports it tried, the beaconing pair with its interval and jitter, the DNS domain with suspicious long subdomains, and the largest upload. For each, write the log line (uid included) that proves it.</p>`,
 quiz:[{q:"A source has 4,000 conn.log entries with conn_state S0 to 1,000 ports on one host in two minutes. What is it?",o:["Normal browsing","A port scan: SYNs with no reply","A file download","DNS tunnelling"],a:1,w:"S0 means the SYN got no answer. Many ports, short time, one target: scanning."},
  {q:"Which conn.log fields best reveal a large upload?",o:["resp_bytes","orig_bytes, summed per destination","duration only","history"],a:1,w:"orig_bytes is what the client sent. Exfiltration shows high orig_bytes to an unusual destination."},
  {q:"Your beacon script flags a host that contacts one IP every 300 seconds with tiny jitter. What decides whether it's malicious?",o:["The interval alone","The destination's reputation and ownership, and which process on the host makes the connection","The port number","Whether it's TCP"],a:1,w:"Lots of legitimate software beacons. Timing finds candidates; context decides."}],
 watch:"zeek conn.log dns.log threat hunting beaconing tutorial"},

{id:"s11c3",hat:"s",t:"Suricata: signatures and the alerts they produce",
 pred:"Suricata fires 'ET EXPLOIT Apache log4j RCE Attempt' against your web server 500 times in an hour. Does that mean you're compromised? What would you check next?",
 basics:`<p><b>Suricata</b> is an open-source intrusion detection system (IDS). It inspects traffic against <b>rules</b> (signatures) and writes <b>alerts</b>, plus protocol logs similar to Zeek's, into <code>eve.json</code>. Free rule sets such as <b>ET Open</b> (Emerging Threats, from Proofpoint) cover tens of thousands of known patterns. An alert means "traffic matched a pattern", not "you are compromised".</p>`,
 why:`<p>IDS alerts are a large share of a SOC queue, and most are attempts, not successes. The analyst's skill is telling the difference.</p>
<p><b>A real case:</b> when the Log4Shell vulnerability (CVE-2021-44228) became public on 9-10 December 2021, mass scanning started within hours. Rule writers, including Emerging Threats, published signatures for the <code>&#36;{jndi:ldap://...}</code> lookup string almost immediately. Attackers then obfuscated it with nested lookups (for example writing parts of the word "jndi" through other lookup functions), which simple string rules missed, and rules had to be revised repeatedly. Meanwhile, most alerts were internet-wide scanning that hit servers which weren't vulnerable at all.</p>`,
 how:`<p><b>Rule anatomy:</b></p>
<pre>alert http $EXTERNAL_NET any -&gt; $HOME_NET any (msg:"LAB possible JNDI lookup in URI"; flow:established,to_server; http.uri; content:"jndi"; nocase; classtype:attempted-admin; sid:1000010; rev:1;)</pre>
<table><tbody>
<tr><td>Header</td><td>action (<code>alert</code>, or <code>drop</code> in IPS mode), protocol, source, direction, destination</td></tr>
<tr><td><code>flow</code></td><td>Only established sessions, direction to the server: cuts noise from half-open scans</td></tr>
<tr><td>Sticky buffers</td><td><code>http.uri</code>, <code>http.user_agent</code>, <code>dns.query</code>, <code>tls.sni</code>: match only inside that decoded field</td></tr>
<tr><td><code>content</code>, <code>pcre</code></td><td>The pattern; <code>content</code> is fast, <code>pcre</code> is flexible and slower</td></tr>
<tr><td><code>sid</code>, <code>rev</code></td><td>Unique id (1,000,000+ for local rules) and revision</td></tr>
</tbody></table>
<p><b>Triage an IDS alert in four questions:</b></p>
<ol><li><b>Did it reach the target?</b> Check the destination: is it the right host, is the port open, did the connection complete (Zeek conn_state SF)?</li>
<li><b>Is the target vulnerable?</b> Asset inventory or scanner results (S13): is that software and version even there?</li>
<li><b>What happened next?</b> The server's response code and size (Suricata's <code>http</code> event or Zeek <code>http.log</code>), and any outbound connection from the target soon after (for Log4Shell: an LDAP or HTTP callback to the attacker's server).</li>
<li><b>Is it one source or many?</b> Internet scanning hits everything; a targeted attempt is rarer and more worrying.</li></ol>
<p>An inbound exploit attempt, a 404 response and no outbound callback is usually "attempted, not successful": record and close, or tune. An outbound callback from the target is a possible compromise: escalate.</p>`,
 code:[{t:"Run Suricata on a pcap and read eve.json",src:`mkdir -p out
suricata -r lab-incident.pcap -S rules/local.rules -k none -l out/
# alert counts by signature
jq -r 'select(.event_type=="alert") | .alert.signature' out/eve.json | sort | uniq -c | sort -rn
# one alert in full, with the related flow id
jq 'select(.event_type=="alert")' out/eve.json | head -60
# what did the server answer for alerted flows? join on flow_id
jq -r 'select(.event_type=="alert") | .flow_id' out/eve.json | sort -u > alerted.txt
jq -r 'select(.event_type=="http") | [.flow_id, .http.hostname, .http.url, .http.status] | @tsv' out/eve.json | grep -Ff alerted.txt
# any outbound connection from the target right after? (Zeek conn.log from card 2)
zeek-cut ts id.orig_h id.resp_h id.resp_p service < zeek/conn.log | awk '$2=="10.5.0.10"'`,note:"-S loads only your rules file (exclusive). Use -s to add rules on top of the configured set. -k none ignores checksum errors in captured traffic."}],
 breaks:[
 ["Thousands of alerts, all from the internet, all 404","Mass scanning of a vulnerability you don't have","Confirm not vulnerable; then threshold or lower priority for unanswered attempts"],
 ["Rule never fires on a pcap that clearly has the string","HOME_NET doesn't include the lab subnet, or the rule's direction is wrong","Check <code>vars.address-groups.HOME_NET</code> in suricata.yaml; test with <code>-S</code> and one rule"],
 ["Rule fires on HTTPS traffic? Never","Payload is encrypted; http.uri can't see inside TLS","Inspect at a TLS-terminating proxy or load balancer, or use tls.sni/JA3/JA4 rules"],
 ["Obfuscated exploit missed","Rule matched one literal string; attacker encoded it","Use several content matches, decoded buffers, or behaviour (the outbound callback) instead"],
 ["Suricata drops packets","Too many rules for the CPU, or a slow pcre rule","<code>stats.log</code> capture.kernel_drops; rule profiling; disable rules for software you don't run"]],
 prod:`<p>Teams run Suricata on network sensors (often in Security Onion, or on firewalls such as OPNsense and pfSense), update rules daily with <code>suricata-update</code>, disable rule categories for technology they don't have, and send <code>eve.json</code> to the SIEM. Many SOCs auto-close or down-rank alerts where the target isn't vulnerable or the server returned an error, using asset data. The serious alerts are often outbound: internal hosts talking to known C2 or doing things servers shouldn't.</p>`,
 apply:`<p>Run Suricata with the lab's local.rules on the pcap. For each distinct alert, answer the four triage questions and give a verdict: attempted only, successful, or false positive. One alert in the lab pcap was followed by an outbound callback: find it.</p>`,
 quiz:[{q:"An exploit-attempt alert fired; the server replied 404 and made no outbound connections afterwards. Most likely?",o:["Compromised","Attempted, not successful; record it and confirm the target isn't vulnerable","False alarm from Suricata's bug","The IDS is down"],a:1,w:"Attempts are common. Success usually shows in the response or in follow-on traffic from the target."},
  {q:"What does flow:established,to_server add to a rule?",o:["Makes it match faster on UDP","Matches only traffic from client to server in completed TCP sessions, avoiding noise from scans","Enables IPS mode","Logs the full flow"],a:1,w:"It limits the rule to real sessions in one direction, which removes many false positives."},
  {q:"Why can't a Suricata http.uri rule see an attack against https://yourapp.com?",o:["Suricata doesn't support HTTP/2","The request is encrypted inside TLS, so the URI isn't visible to the sensor","http.uri only works on port 8080","It needs pcre"],a:1,w:"Inspect after TLS termination (load balancer, proxy, WAF) or rely on metadata."}],
 watch:"suricata rules tutorial eve json alert triage"},

{id:"s11c4",hat:"s",t:"Tune one noisy rule without blinding it",
 pred:"One Suricata rule fires 2,000 times a day, always from your own vulnerability scanner at 10.5.0.50. What are three ways to stop the noise, and which one keeps the most detection?",
 basics:`<p>A rule that fires too often trains analysts to ignore it, and then it misses the real one. <b>Tuning</b> makes a rule fire only when it matters. Options, from narrowest to bluntest: make the rule itself more specific, <b>suppress</b> it for a known source, <b>threshold</b> it (alert at most N times per period), or <b>disable</b> it. Every change is recorded with a reason, an owner and a review date.</p>`,
 why:`<p>Alert fatigue is a well-documented cause of missed breaches (S12 covers the Target case). Tuning is one of the most common real tasks given to junior analysts, and a good tuning change is easy to show in an interview: the before and after numbers, and proof the rule still fires on the attack.</p>
<p><b>A clearly generic scenario:</b> a rule for "possible SQL injection in URI" fires on a legitimate search page that accepts quotes. The team disables it. Months later a real SQL injection attempt against a different app goes unseen. The better change would have excluded only that one URL path on that one host, and kept the rule everywhere else.</p>`,
 how:`<p><b>1. Measure first:</b> count alerts by source, destination, URL or field for the last 7-30 days. Usually one or two values cause most of the noise.</p>
<p><b>2. Pick the narrowest fix:</b></p>
<table><tbody>
<tr><td>Make the rule specific</td><td>Add <code>flow:established</code>, restrict to the right buffer, add a second <code>content</code>, narrow ports or <code>$HTTP_SERVERS</code>. Best when the rule is generally too loose</td></tr>
<tr><td>Suppress</td><td><code>suppress gen_id 1, sig_id 2100498, track by_src, ip 10.5.0.50</code> in threshold.config: silence one rule for one known source. Best for scanners and known benign systems</td></tr>
<tr><td>Threshold</td><td><code>threshold: type limit, track by_src, count 1, seconds 3600;</code> one alert per source per hour. Keeps visibility, drops repeats</td></tr>
<tr><td>Disable</td><td>Only if the rule targets technology you don't have at all; done with <code>suricata-update</code>'s disable.conf so updates don't bring it back</td></tr>
</tbody></table>
<p><b>3. Prove it:</b> re-run on the same pcap (or a day of traffic): noise gone, and the rule <b>still fires on a true positive sample</b>. A tuning change that also kills the true positive is a broken detection.</p>
<p><b>4. Record it:</b> what changed, why, the numbers before and after, who approved, when to review. Put local rules and threshold.config in a git repo.</p>
<p>Be careful with suppressing <i>destinations</i>: suppressing your web server as a destination hides every attack against it.</p>`,
 code:[{t:"Measure, suppress, re-test (lab)",src:`# 1) who triggers the noisy rule?
jq -r 'select(.event_type=="alert" and .alert.signature_id==1000020) | .src_ip' out/eve.json | sort | uniq -c | sort -rn
# 2) suppress only the scanner for this rule
cat >> rules/threshold.config <<'EOF'
# 2026-12-23 lab: suppress sid 1000020 from internal scanner 10.5.0.50 (owner: you; review: 90 days)
suppress gen_id 1, sig_id 1000020, track by_src, ip 10.5.0.50
EOF
# 3) re-run with the threshold file and compare counts
suricata -r lab-incident.pcap -S rules/local.rules --set threshold-file=rules/threshold.config -k none -l out2/
for d in out out2; do echo -n "$d: "; jq -r 'select(.event_type=="alert" and .alert.signature_id==1000020)|.src_ip' $d/eve.json | wc -l; done
# 4) the true positive must still fire
suricata -r samples/true-positive.pcap -S rules/local.rules --set threshold-file=rules/threshold.config -k none -l out3/
jq -r 'select(.event_type=="alert") | .alert.signature_id' out3/eve.json | grep -c 1000020`,note:"The last number must be at least 1. If it is 0, your tuning removed the detection, not just the noise."},
 {t:"Make the rule itself narrower",src:`# before: matches the word anywhere in any direction
alert http any any -> any any (msg:"LAB admin path access"; content:"/admin"; sid:1000020; rev:1;)
# after: only completed sessions to our web servers, only in the URI, only from outside
alert http $EXTERNAL_NET any -> $HTTP_SERVERS any (msg:"LAB admin path access from outside"; flow:established,to_server; http.uri; content:"/admin"; startswith; sid:1000020; rev:2;)`,note:"Bump rev on every change so alerts show which version fired."}],
 breaks:[
 ["Alerts gone, and so is the real attack","Disabled or suppressed too broadly (by destination, or the whole rule)","Re-test with a true-positive pcap; narrow the change to the source or path"],
 ["Suppression has no effect","threshold.config not loaded, or wrong gen_id/sig_id","Check suricata.yaml <code>threshold-file</code>; gen_id is 1 for normal rules; reload rules"],
 ["Rule comes back after update","Edited the vendor rule file in place","Use disable.conf / modify.conf with suricata-update, keep local changes in local files"],
 ["Scanner moved to a new IP, noise returns","Suppression tied to one IP","Use an address group variable for scanners and maintain it"],
 ["Nobody knows why a rule was suppressed a year ago","No record","Comment each line with date, reason, owner and review date; keep it in git"]],
 prod:`<p>Mature teams treat detection changes like code: a pull request with before/after counts, a true-positive test, and a reviewer. They track the false-positive rate per rule and review the noisiest rules weekly. Suppressions get an expiry date. The same discipline applies to SIEM rules, EDR exclusions and Sigma rules in S12.</p>`,
 apply:`<p>The lab's local.rules has one deliberately noisy rule (sid 1000020). Measure its noise, choose and apply the narrowest fix, prove the noise dropped and the true-positive sample still alerts, and write a four-line change record. The lab check re-runs Suricata to verify both.</p>`,
 quiz:[{q:"Which change keeps the most detection when your own scanner triggers a rule?",o:["Disable the rule","Suppress the rule for the scanner's source IP only","Suppress the rule for your web server as destination","Lower its priority to zero"],a:1,w:"Source-specific suppression silences only the known benign case."},
  {q:"After tuning, what must you test besides 'the noise is gone'?",o:["That Suricata restarts","That the rule still fires on a true-positive sample","That eve.json is smaller","Nothing"],a:1,w:"A tuning change that removes the true positive breaks the detection."},
  {q:"Why record a review date on a suppression?",o:["Suricata requires it","Conditions change (scanner IP, systems retired); old suppressions become blind spots","For billing","To slow down changes"],a:1,w:"Temporary exceptions become permanent gaps unless someone revisits them."}],
 watch:"suricata threshold suppress tuning false positives"}
],
lab:{t:"Work a network incident from pcap to verdict",where:"~/pitstop-labs/sec/s11",
 pred:"Before starting: in a one-hour capture from a small office, what fraction of Suricata alerts do you expect to be real compromises?",
 setupNote:`<p>Docker only, about 2 GB RAM, no internet needed. Containers: <b>tools</b> (tshark, capinfos, editcap, zeek with zeek-cut, jq) and <b>suricata</b> (with a lab suricata.yaml where HOME_NET is 10.5.0.0/24, a rules/local.rules file of about 10 lab rules including one deliberately noisy rule, sid 1000020, and an empty threshold.config). Data: <b>pcaps/lab-incident.pcap</b>, generated in a closed lab network, about one hour with 6 hosts: normal browsing and DNS, a port scan from 10.5.0.66, a vulnerability scanner at 10.5.0.50 triggering the noisy rule, a JNDI-style exploit string sent to the web server 10.5.0.10 followed by an outbound callback to 10.5.0.99, a DNS beacon with long encoded subdomains from 10.5.0.23 every 60 s with jitter, and an HTTP download of a harmless test executable; plus <b>samples/true-positive.pcap</b> for tuning. Wireshark on the host is optional for the GUI parts. Optional extra practice: Malware-Traffic-Analysis.net exercises (password-protected real malware traffic; analyse only, never run carved files).</p>`,
 setup:`cd ~/pitstop-labs/sec/s11 && ./up.sh
docker compose exec tools bash     # pcaps/ rules/ samples/ are mounted here`,
 steps:[
 {s:"Shape and talkers: capinfos, protocol hierarchy, top conversations. List the six hosts and what each seems to do.",ok:"A host table with IP, role guess, and the top destination of each.",h:["Card 1's first three commands.","Name roles from evidence: DNS queries, HTTP hosts, server ports."]},
 {s:"Zeek: generate logs and find the scanner, the beacon (interval and jitter), the long-subdomain DNS domain, and the largest upload.",ok:"Four findings, each with a log line including the uid.",h:["Card 2's queries and beacon script.","Long subdomains: awk length on dns.log query."]},
 {s:"Suricata: run local.rules, list alerts by signature, and triage each distinct alert with the four questions.",ok:"A verdict per distinct alert: attempted, successful, or false positive, with evidence. The JNDI attempt against 10.5.0.10 is marked successful because of the outbound callback to 10.5.0.99.",h:["Join alert flow_id to http events for status codes.","Look in conn.log for connections from 10.5.0.10 to 10.5.0.99 shortly after."]},
 {s:"Carve and hash the downloaded file; extract the beacon's encoded subdomains and decode one (it is base32 of a lab hostname).",ok:"SHA-256 of the carved file matches samples/expected-hashes.txt; the decoded hostname is written down.",h:["<code>--export-objects http,objects</code>","Strip the domain, uppercase, add = padding, then <code>base32 -d</code>."]},
 {s:"Tune sid 1000020 with the narrowest fix, prove noise dropped and the true positive still fires, and write the change record. Then write report.md: a 10-line incident summary with a UTC timeline.",ok:"Alert count for sid 1000020 from 10.5.0.50 is zero, the true-positive pcap still alerts, report.md exists with timeline and verdicts, and ./check.sh passes.",h:["Card 4's commands.","The check re-runs Suricata with your threshold.config and rules."]}
 ],
 accept:["report.md: timeline in UTC, the compromised host, how you know, and what you would ask the endpoint team to check.","Your tuned rule or suppression with its change record, in your portfolio repo.","A one-page cheat sheet: five tshark commands, five zeek-cut queries, and the four IDS triage questions."],
 stretch:"Run RITA (Active Countermeasures) on the Zeek logs and compare its beacon score with your script. Then pick one Malware-Traffic-Analysis.net exercise and write its answers using only tshark and Zeek.",
 done:"Paste report.md, your change record for sid 1000020, and ./check.sh output."},
boss:["Without notes: list the order in which you summarise an unknown pcap, and the command or Wireshark menu for each step.","Explain Zeek conn_state S0, REJ and SF, and how you'd find a port scan and a large upload in conn.log.","An IDS alert says 'exploit attempt' against a web server. Walk through how you decide between attempted, successful and false positive."]
});
