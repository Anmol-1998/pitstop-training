/* Lap: Incident response drill (s15). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s15",track:"sec",name:"Incident response drill",
goal:"Run the first hours of a real incident: declare it, contain without destroying evidence, preserve and collect evidence, scope every affected system, and communicate clearly to people who need to decide.",
res:[["NIST SP 800-61 Rev. 3: incident response recommendations (2025)","https://csrc.nist.gov/pubs/sp/800/61/r3/final"],["RFC 3227: guidelines for evidence collection and archiving","https://www.rfc-editor.org/rfc/rfc3227"],["CISA: federal incident and vulnerability response playbooks","https://www.cisa.gov/resources-tools/resources/federal-government-cybersecurity-incident-and-vulnerability-response-playbooks"],["CERT-In (Indian Computer Emergency Response Team): incident reporting and the April 2022 directions","https://www.cert-in.org.in/"],["SANS: incident handler's handbook","https://www.sans.org/white-papers/33901/"],["Wired: The untold story of NotPetya (Maersk)","https://www.wired.com/story/notpetya-cyberattack-ukraine-russia-code-crashed-the-world/"],["Videos: incident response tabletop and first hour","https://www.youtube.com/results?search_query=incident+response+first+hour+containment+soc+analyst"]],
work:"With your lead's OK, find your company's incident response plan or security escalation page. Read it and write down, read-only: how an incident is declared, who the incident commander is out of hours, which channel is used if email or chat is compromised, and who decides on external reporting. If any of these is missing, that's a useful question to raise with your security team.",
cards:[
{id:"s15c1",hat:"s",t:"The first 30 minutes: declare, organise, decide",
 pred:"At 02:10 you find a web shell on a production server. Before touching the server, what are the first three things you do, and who do you call?",
 basics:`<p>An <b>incident</b> is a security event that harms or threatens systems or data and needs a coordinated response. <b>Declaring</b> it switches the team from normal tickets to an organised response with named roles: an <b>incident commander</b> (decides and coordinates), a <b>scribe</b> (keeps the timeline), <b>responders</b> (investigate and act), and a <b>communications</b> lead. Most companies follow NIST SP 800-61 (Revision 3 was published in 2025) or the SANS process.</p>`,
 why:`<p><b>A real case:</b> on 7 May 2021, Colonial Pipeline, which carries a large share of the fuel used on the US East Coast, found a ransomware note on its IT systems. The company shut down the pipeline itself as a precaution, because it couldn't yet be sure the attack hadn't reached the systems that control it. Its CEO told the US Senate in June 2021 that the attackers had entered through a legacy VPN account that didn't have multi-factor authentication. The first hours of an incident are full of decisions like that one: made with incomplete information, with large business consequences, and needing someone with authority to make them.</p>`,
 how:`<p><b>Minute 0-5: don't make it worse.</b> Don't log in to the suspect system with a privileged account if you can avoid it (credentials can be stolen), don't reboot or wipe it (memory evidence is lost), and don't tip off the attacker (no visible changes yet, no messages through possibly compromised email).</p>
<p><b>Minute 5-15: declare and staff.</b> Follow the plan's escalation path. Name the incident commander. Open a dedicated channel; if email, chat or identity systems may be compromised, use the <b>out-of-band</b> channel the plan names (a separate chat workspace, a phone bridge). Start the timeline document now: every observation and action with a UTC time and who did it.</p>
<p><b>Minute 15-30: first assessment.</b> Answer in writing:</p>
<table><tbody>
<tr><td>What do we know?</td><td>What was seen, where, when, by which detection</td></tr>
<tr><td>What's at risk?</td><td>The system's data and role; what it can reach</td></tr>
<tr><td>Is it ongoing?</td><td>Live attacker activity, data leaving, spreading?</td></tr>
<tr><td>Severity</td><td>From the plan's matrix, e.g. SEV1 (critical data or operations affected, active), SEV2 (confirmed compromise, contained scope), SEV3 (suspected, limited)</td></tr>
<tr><td>First decisions</td><td>Contain now or watch briefly? Who must be told (management, legal, privacy)?</td></tr>
</tbody></table>
<p><b>Contain now or watch?</b> Contain at once if data is leaving, the attacker is destroying things, or spreading fast. Watching briefly can help scope a careful intruder, but it's a management decision with legal input, not an analyst's choice.</p>
<p><b>Your role as a junior analyst:</b> escalate fast with evidence, be the scribe or collect evidence when asked, and never act alone on production systems during a declared incident.</p>`,
 code:[{t:"A timeline file you start in minute one",src:`# incidents/2026-12-23-web01/timeline.md   (all times UTC)
| time (UTC)        | who     | source        | entry |
|-------------------|---------|---------------|-------|
| 2026-12-23 02:04  | SIEM    | rule web_shell_write | alert: new .php file in /var/www/uploads on web01 |
| 2026-12-23 02:10  | analyst | web01 file listing (read-only) | confirmed shell.php, 1.2 KB, mtime 01:58 |
| 2026-12-23 02:14  | analyst | phone | escalated to on-call IC (name); SEV2 proposed |
| 2026-12-23 02:20  | IC      | bridge | incident declared, channel #inc-2026-12-23-web01 opened |
| 2026-12-23 02:22  | IC      | decision | collect volatile evidence first, then isolate web01 by 02:45 |
# rule: facts and actions only, with source; theories go in a separate 'hypotheses' list`,note:"A timeline written during the incident is worth ten reconstructed afterwards. Keep facts, sources and decisions apart from guesses."}],
 breaks:[
 ["Nobody knows who's in charge; three people make conflicting changes","No incident commander named","Name one IC at declaration; all production actions go through them"],
 ["Attacker read the response plan in the company chat","Responders used a compromised channel","Use the out-of-band channel when identity, mail or chat may be compromised"],
 ["Server rebooted 'to be safe'; memory evidence gone","Panic action before evidence collection","Collect volatile evidence first unless destruction is ongoing; then isolate rather than power off"],
 ["Timeline rebuilt from memory next week, full of gaps","No scribe","Assign a scribe at declaration; log with UTC times and sources"],
 ["Analyst contained alone, alerting the attacker before scope was known","Acted without IC decision","Escalate and wait for the containment decision, unless the plan authorises immediate action"]],
 prod:`<p>Companies keep an incident response plan, a severity matrix, contact lists that work without corporate email, and playbooks for common cases (ransomware, account compromise, data exposure). Many have a retainer with an outside IR firm and cyber insurance that names whom to call first. Practice happens in <b>tabletop exercises</b>: talking through a scenario with the real decision makers, which is where gaps in the plan are cheapest to find.</p>`,
 apply:`<p>Write a one-page "first 30 minutes" card for the lab company: escalation path, out-of-band channel, severity matrix with three levels, and the five first-assessment questions. You'll use it in the lab drill.</p>`,
 quiz:[{q:"You suspect email and chat are compromised. Where do responders coordinate?",o:["The usual team chat","A pre-agreed out-of-band channel such as a separate workspace or phone bridge","Email with encryption","Social media"],a:1,w:"An attacker in your collaboration tools would read your response."},
  {q:"Why shouldn't you reboot a suspected compromised server as a first step?",o:["It takes too long","Volatile evidence in memory (processes, connections, keys) is lost, and the attacker may notice","Reboots are forbidden","It fixes nothing ever"],a:1,w:"Collect volatile evidence first unless active destruction forces immediate action."},
  {q:"Who decides whether to contain immediately or watch the attacker briefly to scope?",o:["The first analyst who notices","The incident commander with management and legal input","The attacker","The vendor"],a:1,w:"It's a risk decision with business and legal consequences."}],
 watch:"incident response first hour incident commander roles nist 800-61"},

{id:"s15c2",hat:"s",t:"Contain without destroying evidence",
 pred:"You need to stop a compromised Linux server from talking to the attacker. Compare pulling the network cable, shutting it down, and isolating it with a firewall rule. Which keeps the most evidence?",
 basics:`<p><b>Containment</b> stops the damage spreading: isolate hosts, disable accounts, block attacker infrastructure. <b>Evidence preservation</b> keeps what you need to understand the attack and, if necessary, prove it later: memory, running processes, network connections, logs and disk. Order matters: the most <b>volatile</b> evidence disappears first (RFC 3227 lists the order of volatility), so collect it before or while you isolate.</p>`,
 why:`<p><b>A real case:</b> in June 2017 the NotPetya malware spread through the network of shipping company Maersk and wiped thousands of machines, including, as Wired later reported, every one of its domain controllers except one in Ghana, which happened to be offline because of a power outage. That single surviving copy let Maersk rebuild its Active Directory. Maersk estimated the attack cost it $250-300 million. Containment and recovery depend on having something clean and preserved that the attacker couldn't reach: isolated backups, offline copies and evidence taken before systems are wiped.</p>`,
 how:`<p><b>Order of volatility</b> (simplified from RFC 3227): CPU and memory → network connections, routing and ARP, running processes → temporary files → disk → remote logs → backups and archives.</p>
<p><b>Collect volatile evidence first</b> (quick, read-only, output to external or remote storage, not the suspect disk): running processes with command lines, network connections, logged-in users, scheduled tasks and cron, recently changed files, and, if the team has the tools, a memory image (AVML or LiME on Linux; WinPmem, Magnet RAM Capture or the EDR's own collection on Windows).</p>
<p><b>Then isolate, preferably without powering off:</b></p>
<table><tbody>
<tr><td>EDR network isolation</td><td>Best: one click, keeps the host running, still lets the EDR talk to its console for collection</td></tr>
<tr><td>Firewall or security group</td><td>Allow only the responders' IP; works for servers and cloud VMs (change the security group to an isolation group)</td></tr>
<tr><td>Switch port / VLAN</td><td>Move to a quarantine VLAN</td></tr>
<tr><td>Pull the cable / shut down</td><td>Last resort: active destruction (ransomware encrypting now) where speed beats evidence</td></tr>
</tbody></table>
<p><b>Contain identities and infrastructure too:</b> disable or reset compromised accounts and revoke their sessions (S9, S14), rotate secrets the host held (database passwords, API keys), block attacker IPs and domains at the edge, and snapshot cloud disks before changes.</p>
<p><b>Chain of custody:</b> for each item of evidence record what it is, where and how it was collected, by whom, when (UTC), its SHA-256 hash, and every hand-over. Hash at collection and before analysis to show it didn't change. Analyse copies, never originals.</p>
<p><b>Don't eradicate yet.</b> Deleting the web shell or killing the process before scoping removes evidence and warns the attacker, who may have other ways in. Eradication comes after scope is known (card 3).</p>`,
 code:[{t:"Collect volatile evidence from a Linux host to a remote collector (read-only on the host)",src:`#!/usr/bin/env bash
# run as root on the suspect host; output goes over ssh to the collector, not to local disk
set -euo pipefail
ssh collector@10.9.0.5 "mkdir -p /cases/2026-12-23-web01"
run() { echo "## $*"; "$@" 2>&1; }
{
  run date -u; run uptime; run who -a; run last -Faiw -n 50
  run ps auxwwf; run ss -tupanH; run ip addr; run ip route; run ip neigh
  run ls -la /tmp /var/tmp /dev/shm
  run crontab -l -u www-data; run ls -la /etc/cron.d /var/spool/cron/crontabs
  run find /var/www /tmp /etc /root /home -xdev -newermt "-2 days" -type f -printf "%TY-%Tm-%Td %TT %u %s %p\\n"
  run cat /root/.ssh/authorized_keys
  for p in $(pgrep -u www-data); do echo "## pid $p"; ls -l /proc/$p/exe /proc/$p/cwd; tr '\\0' ' ' < /proc/$p/cmdline; echo; done
} | ssh collector@10.9.0.5 "cat > /cases/2026-12-23-web01/volatile-$(hostname).txt"
ssh collector@10.9.0.5 "sha256sum /cases/2026-12-23-web01/volatile-$(hostname).txt"`,note:"Note the hash in the chain-of-custody record. Real teams use tools such as UAC (Unix-like Artifacts Collector) or Velociraptor for this."},
 {t:"Isolate a host with nftables, keeping a responder path open",src:`# on the host (or apply the same idea as a cloud security group)
nft add table inet ir
nft add chain inet ir in  '{ type filter hook input  priority -10; policy drop; }'
nft add chain inet ir out '{ type filter hook output priority -10; policy drop; }'
nft add rule inet ir in  ct state established,related accept
nft add rule inet ir out ct state established,related accept
nft add rule inet ir in  ip saddr 10.9.0.5 tcp dport 22 accept     # responder / collector only
nft add rule inet ir out ip daddr 10.9.0.5 accept
nft add rule inet ir in  iifname lo accept
nft add rule inet ir out oifname lo accept
nft list table inet ir
# record the change in the timeline with the time it took effect`,note:"The host stays up with memory intact, the attacker's connections are cut, and responders can still collect evidence."}],
 breaks:[
 ["Evidence written to the suspect disk overwrote deleted attacker files","Collection output saved locally","Stream output to a remote collector or external media"],
 ["Isolation also cut off the EDR and responders","Blocked everything","Allow the EDR cloud and the collector explicitly; prefer EDR isolation"],
 ["Attacker came back after the server was cleaned","Rotated nothing; attacker had other credentials or hosts","Rotate secrets the host held; scope before eradication"],
 ["Evidence challenged: 'how do you know it wasn't changed?'","No hashes or custody record","Hash at collection; log every hand-over; analyse copies"],
 ["Cloud VM terminated to contain; disk gone","Termination deletes ephemeral data and maybe the volume","Snapshot volumes and swap the security group instead of terminating"]],
 prod:`<p>Real teams use EDR isolation and collection (Defender for Endpoint live response, CrowdStrike RTR, SentinelOne), Velociraptor (open source) for collection at scale, cloud snapshots plus isolation security groups, and an evidence store with access control. The playbook says which actions an analyst may take immediately (often: isolate a workstation via EDR) and which need the IC (isolating a production server, disabling an executive's account).</p>`,
 apply:`<p>On the lab web server, collect volatile evidence to the collector, hash it and write a chain-of-custody entry. Then isolate the host with the nftables rules, confirm the attacker's connection dropped and you can still reach it from the collector.</p>`,
 quiz:[{q:"Which should you collect first on a running compromised host?",o:["A full disk image","Memory and live state (processes, network connections)","Backups","Old archived logs"],a:1,w:"Order of volatility: memory and live state vanish on reboot or isolation; disk and logs last longer."},
  {q:"Why isolate a server with a firewall rule instead of shutting it down?",o:["It's faster to restart later","The host keeps running, preserving memory and live evidence, while the attacker is cut off","Shutting down is impossible","Firewalls log more"],a:1,w:"Isolation contains without destroying volatile evidence."},
  {q:"What does a chain-of-custody record need?",o:["Only the file name","What, where, how, who, when (UTC), the hash, and every hand-over","The attacker's name","A screenshot"],a:1,w:"It shows the evidence is what you say it is and hasn't changed."}],
 watch:"incident response containment evidence collection order of volatility linux"},

{id:"s15c3",hat:"s",t:"Scope: from one host to every affected system",
 pred:"You've found one compromised web server. List four ways you'd find out whether the attacker reached anything else.",
 basics:`<p><b>Scoping</b> answers: how did they get in, when, what did they touch, where else did they go, and is anything still compromised? You take what you learned from the first host (<b>indicators</b>: IPs, file hashes, user accounts, tools, times) and search everywhere for them. You also look for <b>patient zero</b> (the first host) and the <b>initial access</b> method, because a fix that leaves the entry point open invites the attacker back.</p>`,
 why:`<p>Eradicating one host while the attacker holds three others is the most common way incidents drag on for weeks. Attackers reuse credentials found on the first host, so lateral movement often follows within hours.</p>
<p><b>A clearly generic scenario</b> (a common shape in public incident reports, not a specific named case): a team cleans a compromised web server and closes the incident. Two weeks later the database is encrypted. The investigation finds that the attacker read the database password from the web server's configuration on day one, and used a cron job on a second app server that nobody checked. A one-hour IOC sweep across all servers would have found both.</p>`,
 how:`<p><b>Build an indicator list from host one</b> (and keep adding as you learn):</p>
<table><tbody>
<tr><td>Network</td><td>Attacker IPs, domains, user agents, exfil destinations</td></tr>
<tr><td>Host</td><td>File names and hashes (web shell, tools), paths, cron entries, SSH keys, new users</td></tr>
<tr><td>Identity</td><td>Accounts used, credentials present on the host (config files, environment, history)</td></tr>
<tr><td>Time</td><td>First and last attacker activity: the window to search</td></tr>
</tbody></table>
<p><b>Sweep:</b> search the SIEM for the indicators across all logs in the window: web and proxy logs for the attacker IPs, auth logs for the accounts (SSH logins from the compromised host to others, S3/S10 events), DNS for the domains, EDR or Velociraptor for file hashes and paths on every host.</p>
<p><b>Follow credentials:</b> every secret on the compromised host is presumed stolen. Where is each one valid? Check those systems' logs for its use from unexpected sources.</p>
<p><b>Work backwards to initial access:</b> the earliest attacker event on host one (e.g. the first web request from the attacker IP, the upload that created the shell) and the vulnerability or account behind it.</p>
<p><b>Super-timeline:</b> merge events from every source into one UTC timeline sorted by time. Patterns appear: recon, exploit, shell, credential access, lateral movement, staging, exfiltration. Map them to ATT&CK (S1) to spot missing steps ("how did they get root?").</p>
<p><b>Data impact:</b> what data could they reach and what left? Outbound bytes to the exfil destination (Zeek/flow logs, S11), database query logs, archive files in temp folders. This decides legal notification (card 4).</p>`,
 code:[{t:"IOC sweep across lab logs and hosts",src:`cd ~/pitstop-labs/sec/s15
cat > iocs.txt <<'EOF'
203.0.113.77
198.51.100.23
shell.php
c.tgz
EOF
# 1) every log line mentioning any indicator, by source and host
grep -rFl -f iocs.txt logs/ | sort
grep -rhF -f iocs.txt logs/ | cut -c1-160 | sort | head -50
# 2) SSH logins between internal hosts in the window (lateral movement)
grep -H "Accepted" logs/*/auth.log | sed -E 's#logs/([^/]+)/auth.log:.*Accepted ([^ ]+) for ([^ ]+) from ([^ ]+).*#\\1: \\3 from \\4 via \\2#' | sort | uniq -c
# 3) is the attacker's file or persistence on other hosts? (read-only checks on each lab host)
for h in web01 app01 app02 db01; do
  echo "== $h"
  docker compose exec -T "$h" sh -c 'find / -xdev -name shell.php -o -name c.tgz 2>/dev/null; crontab -l -u www-data 2>/dev/null; cat /root/.ssh/authorized_keys 2>/dev/null | cut -c1-60'
done
# 4) how much went to the exfil destination?
zeek-cut id.orig_h id.resp_h orig_bytes < logs/zeek/conn.log | awk '$2=="198.51.100.23" {b[$1]+=$3} END {for (h in b) print h, b[h], "bytes"}'`,note:"The lab hosts let you run read-only checks with docker compose exec. In real work this is EDR, Velociraptor hunts, or SIEM queries."},
 {t:"Merge sources into one UTC super-timeline",src:`python3 - <<'EOF'
import json, re, glob, datetime as dt
rows = []
for f in glob.glob("logs/web01/access.log"):
    for l in open(f):
        m = re.match(r'(\\S+) \\S+ \\S+ \\[([^\\]]+)\\] "([^"]*)" (\\d+)', l)
        if m:
            t = dt.datetime.strptime(m[2], "%d/%b/%Y:%H:%M:%S %z").astimezone(dt.timezone.utc)
            rows.append((t, "web01/access", m[1] + " " + m[3] + " " + m[4]))
for f in glob.glob("logs/*/events.jsonl"):
    for l in open(f):
        e = json.loads(l)
        rows.append((dt.datetime.fromisoformat(e["time"].replace("Z", "+00:00")), f.split("/")[1] + "/events", e["msg"]))
for t, src, msg in sorted(rows):
    if any(x in msg for x in ("203.0.113.77", "shell.php", "c.tgz", "198.51.100.23", "Accepted")):
        print(t.strftime("%Y-%m-%d %H:%M:%S"), src.ljust(16), msg[:110])
EOF`,note:"Normalise every time to UTC before merging. Mixed time zones are the most common timeline error."}],
 breaks:[
 ["Incident 'closed', attacker back two weeks later","Scope stopped at the first host","Sweep all hosts for every indicator; follow every credential the host held"],
 ["Timeline events out of order","Mixed time zones or unsynced clocks","Convert everything to UTC; note clock offsets per source"],
 ["Can't tell what data left","No egress or database logging","Say so; estimate from what was reachable and staged; improve logging after"],
 ["Initial access unknown","Logs rotated or never collected","Check the earliest attacker activity you have; widen the window; check backups of logs"],
 ["IOC sweep found nothing, but the attacker changed tools on each host","Relied on hashes only","Search behaviours (new cron, new keys, odd parent-child processes) as well as exact IOCs"]],
 prod:`<p>Responders run hunts at scale with EDR queries, Velociraptor or osquery, and the SIEM. Timelines are kept in shared tools (Timesketch, a spreadsheet, the case system). IR firms use the same approach in larger form. A habit worth copying: keep the indicator list in a machine-readable file (or a MISP event) so it can be fed to blocking and detection at once.</p>`,
 apply:`<p>In the lab, build the indicator list from web01, sweep logs and all hosts, and produce a UTC super-timeline from initial access to exfiltration. Identify every affected host, every account used, and the bytes sent to the exfil destination.</p>`,
 quiz:[{q:"The web server's config file held a database password. What should scoping assume?",o:["The password is safe if encrypted at rest","It's stolen: check where it's valid and look for its use from unexpected sources, then rotate it","Only the web server matters","Change it next quarter"],a:1,w:"Any secret on a compromised host is presumed compromised."},
  {q:"Why find the initial access method before eradicating?",o:["For the report only","If the entry point (vulnerability or account) stays open, the attacker returns after cleanup","It's required by law","It makes the timeline shorter"],a:1,w:"Cleanup without closing the door is temporary."},
  {q:"Two log sources disagree by exactly 5 hours 30 minutes. What's the likely cause?",o:["Two attackers","One source logs in IST, the other in UTC","Clock drift","Packet loss"],a:1,w:"IST is UTC+5:30. Convert everything to UTC before building a timeline."}],
 watch:"incident response scoping lateral movement ioc sweep timeline"},

{id:"s15c4",hat:"s",t:"Communicate, report and hand over",
 pred:"Your manager asks for a status update for leadership one hour into the incident. What five things must it say, and what must it not say?",
 basics:`<p>During an incident, people outside the response team need to make decisions: leadership (business impact, money, customers), legal and privacy (notification duties), IT (changes), and sometimes regulators, customers and police. Good updates are short, factual, regular, and clear about what is known, what is not, and what's next. After the incident, a <b>report</b> records what happened, and a <b>post-incident review</b> turns it into improvements.</p>`,
 why:`<p><b>A real case of communication going wrong:</b> in 2016 attackers stole data on about 57 million Uber riders and drivers and demanded money. Uber paid them $100,000 through its bug bounty programme and did not disclose the breach until November 2017. Its former chief security officer was convicted in October 2022 of obstructing a federal investigation and concealing a felony. Concealing or delaying required notification can turn a security incident into a legal one.</p>
<p>Deadlines are short. India's CERT-In directions of April 2022 require reporting listed incident types to CERT-In within <b>6 hours</b> of noticing them. The EU GDPR requires notifying the data protection authority within <b>72 hours</b> of becoming aware of a personal data breach, where it poses a risk. US-listed companies must file a Form 8-K within <b>four business days</b> of deciding an incident is material. India's Digital Personal Data Protection Act adds its own breach notification duties: check the current rules. Analysts don't decide these, but they must escalate early enough for those who do.</p>`,
 how:`<p><b>A status update (every 1-2 hours for SEV1, or as agreed):</b></p>
<table><tbody>
<tr><td>Status</td><td>Investigating / Contained / Eradicating / Recovering, and severity</td></tr>
<tr><td>Impact</td><td>Which systems and data, which customers or users; what's down</td></tr>
<tr><td>What we know</td><td>Facts with confidence: "confirmed", "likely", "not yet known"</td></tr>
<tr><td>Actions taken</td><td>Since last update</td></tr>
<tr><td>Next steps and decisions needed</td><td>With owners and times; next update at HH:MM UTC</td></tr>
</tbody></table>
<p><b>Must not:</b> guess attribution ("it was a nation state"), speculate as fact, include secrets or full indicators in wide-distribution emails, or blame people. Say "not yet known" rather than fill gaps.</p>
<p><b>Escalate to legal and privacy early</b> when personal data may be involved: they need time to assess notification duties. Mark legal communications as the plan says (some companies route investigation under legal privilege).</p>
<p><b>Incident report</b> (for management, at close): summary in plain language; timeline (UTC); root cause and initial access; scope and data impact; actions taken; what worked and what didn't; recommendations with owners and dates. A manager should understand the first paragraph without security knowledge.</p>
<p><b>Post-incident review:</b> blameless, within two weeks, focused on why the conditions allowed it (missing MFA, no alert, slow patch) rather than who clicked. Every finding becomes a tracked action: new detections (S12), hardening, logging gaps, playbook changes.</p>
<p><b>Handover:</b> at shift change during a long incident, hand over the timeline, open questions, pending actions and the next decision. Write it down; never hand over by memory alone.</p>`,
 code:[{t:"Status update template (paste into the incident channel)",src:`INCIDENT 2026-12-23-web01   SEV2   Status: CONTAINED   Update #3   2026-12-23 04:30 UTC
Impact: web01 (customer portal) isolated, portal in maintenance mode since 03:05 UTC.
        Customer table on db01 was queried by the attacker (confirmed); export of ~2 MB sent to an external IP (likely contains customer emails and phone numbers).
Known:  entry via file upload flaw on /upload at 01:52 UTC (confirmed). Attacker also logged in to app02 with a stolen key (confirmed). No evidence yet on db01 host compromise.
Done:   volatile evidence collected (web01, app02), hosts isolated, attacker IPs blocked at edge, DB password rotated 04:10.
Next:   04:30-06:00 sweep remaining servers for indicators (owner: A). Privacy/legal assessing CERT-In and customer notification (owner: legal, decision needed by 06:30). Portal restore plan (owner: web team).
Next update: 06:00 UTC`,note:"Facts carry 'confirmed' or 'likely'. Decisions needed have an owner and a time. Nothing in it helps an attacker who reads it."},
 {t:"Incident report skeleton",src:`# Incident report: customer portal compromise (2026-12-23)
## Summary (for leadership, 5 lines, no jargon)
## Timeline (UTC)
## How the attacker got in (root cause)
## What was affected (systems, data, people) and how we know
## What we did (containment, eradication, recovery)
## What worked / what didn't
## Actions (owner, due date): detections, hardening, logging, process
## Evidence index (item, hash, location, custody)`,note:"Keep the evidence index even when no legal action is expected; you can't create it later."}],
 breaks:[
 ["Leadership heard about the breach from a journalist","No regular internal updates","Set an update cadence at declaration and keep it, even when nothing changed"],
 ["Notification deadline missed","Legal/privacy told late","Escalate to legal as soon as personal data may be involved; note the time you became aware"],
 ["Update caused panic: 'all customer data stolen'","Speculation reported as fact","Use confirmed / likely / not yet known; correct promptly if wrong"],
 ["Same failure happens again next year","Review produced no tracked actions","Each finding gets an owner and date; review progress monthly"],
 ["Night shift repeated day shift's work","Verbal handover only","Written handover: timeline, open questions, pending actions, next decision"]],
 prod:`<p>Companies run incidents with templates for updates, a communications lead who drafts external messages with legal and PR, and pre-approved holding statements. Regulated sectors (banking under RBI, telecom, health) have extra reporting rules. After the incident, the review and its action list are often the most valuable output, and also great interview material for the analysts who took part.</p>`,
 apply:`<p>For the lab drill, write two status updates (at 30 minutes and at the end), the incident report using the skeleton, and three recommendations with owners. Note the time when legal would have needed to be told and why.</p>`,
 quiz:[{q:"Within how many hours do CERT-In's April 2022 directions require reporting listed incidents?",o:["72","24","6","1"],a:2,w:"Six hours from noticing the incident (or being told of it)."},
  {q:"Which line belongs in a leadership status update?",o:["'It was definitely a Chinese APT'","'Customer table queried by the attacker (confirmed); whether data left is not yet known; next update 06:00 UTC'","The full list of attacker IPs and our firewall rules","'Ravi clicked a link, it's his fault'"],a:1,w:"Facts with confidence levels, unknowns stated, next update time. No attribution guesses, sensitive details or blame."},
  {q:"What made the 2016 Uber breach a legal case beyond the hack itself?",o:["The attack used malware","The breach was concealed: attackers were paid through a bug bounty and disclosure came a year later","Uber reported too quickly","Data was encrypted"],a:1,w:"Concealing a breach from investigators and the public led to a criminal conviction of the former CSO."}],
 watch:"incident response communication status update post incident review"}
],
lab:{t:"Two-hour drill: work a live intrusion from alert to report",where:"~/pitstop-labs/sec/s15",
 pred:"Before starting: how many hosts do you think the attacker will have touched, and what will be the first indicator that leads you to the second host?",
 setupNote:`<p>Docker only, about 6-8 GB RAM (the SIEM is the heavy part). A small company network: <b>web01</b> (Linux, nginx and a PHP customer portal with a file upload flaw), <b>app01</b> and <b>app02</b> (Linux app servers reachable over SSH from web01), <b>db01</b> (PostgreSQL with a fake customer table), <b>collector</b> (10.9.0.5, an evidence store reachable over SSH), and the <b>SIEM</b> from S5 (Wazuh single-node; ./up.sh --elastic uses the S12 Elasticsearch instead) receiving each host's logs. On start, ./up.sh replays a scripted intrusion from attacker 203.0.113.77 against the lab only: upload of a web shell to web01, reading the DB password from the portal config, a customer table dump staged as /tmp/.cache/c.tgz and sent to 198.51.100.23 (a lab sink), a cron job and an SSH key for persistence on web01, and an SSH login to app02 with a key found on web01 plus a cron entry there. The attacker connection on web01 stays open so you can see it cut on isolation. Logs (web, auth, Zeek, Postgres) are also in logs/. All data is fake. This lap is the two-hour practice version; the track's final project is a four-hour version on the VM lab with Windows hosts.</p>`,
 setup:`cd ~/pitstop-labs/sec/s15 && ./up.sh
# SIEM: Wazuh dashboard at https://localhost (as in S5); with --elastic, Kibana at http://localhost:5601
# hosts: docker compose exec web01 bash   (likewise app01 app02 db01 collector)
# start a timer: the drill is 2 hours`,
 steps:[
 {s:"Minute 0-15: the SIEM shows a 'new PHP file in uploads' alert on web01. Declare the incident using your first-30-minutes card, start timeline.md, and write the first assessment.",ok:"timeline.md started with UTC entries, a severity with reason, and the five first-assessment answers.",h:["Card 1's template.","Don't touch web01 yet beyond read-only checks."]},
 {s:"Minute 15-40: collect volatile evidence from web01 to the collector, hash it, record custody, then isolate web01 with nftables leaving only the collector path.",ok:"Evidence file on the collector with SHA-256 in custody.md; the attacker connection from 203.0.113.77 is gone in ss output; collector can still SSH in.",h:["Card 2's scripts.","Run ss -tnp before and after isolation and paste both."]},
 {s:"Minute 40-80: scope. Build iocs.txt, sweep logs and hosts, find initial access, every affected host, every account and key used, and how much data went to 198.51.100.23.",ok:"A list of affected hosts (web01 and app02), initial access (the upload request), credentials exposed (DB password, the SSH key), and exfil bytes.",h:["Card 3's sweep.","Auth logs on app02 show the key login from web01."]},
 {s:"Minute 80-100: contain and eradicate with IC approval: isolate app02, block both attacker IPs, rotate the DB password, remove persistence (cron, SSH keys, web shell) after preserving copies in evidence, and fix the upload flaw (./fix-upload.sh).",ok:"Persistence removed on web01 and app02 with preserved, hashed copies on the collector; DB password rotated; attacker IPs blocked.",h:["Preserve then delete: copy to the collector, hash, then remove.","<code>ALTER ROLE portal WITH PASSWORD '...'</code> on db01 and update the portal config."]},
 {s:"Minute 100-120: write two status updates and the incident report with recommendations; complete the timeline.",ok:"report.md, two updates and a complete timeline; ./check.sh passes (it verifies isolation, removed persistence, preserved hashes, rotated password, and key facts in report.md).",h:["Card 4's templates.","The check compares your evidence hashes with the files on the collector."]}
 ],
 accept:["timeline.md, custody.md and report.md from the drill, written so a manager could follow them.","Three new detection ideas that would have caught this earlier, ready for your S12 repo.","A short blameless review: what slowed you down in the drill and what you would change in your first-30-minutes card."],
 stretch:"Run the drill again with ./up.sh --random, which changes attacker IPs, file names and the second host, and beat your first time. Then run a 30-minute tabletop with a friend or colleague playing leadership, using your status updates.",
 done:"Paste your report summary, the timeline, custody.md, your drill time, and ./check.sh output."},
boss:["Without notes: list the roles in an incident and what each does, and explain when and why to use an out-of-band channel.","Explain the order of volatility and how you'd contain a compromised Linux server while preserving evidence, step by step.","Write, from memory, a five-part status update for an incident where customer data may have left, and name the reporting deadlines that legal will ask about."]
});
