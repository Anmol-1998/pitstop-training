/* Lap: Alert triage (s6). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s6",track:"sec",name:"Alert triage",
goal:"Work an alert queue like a tier-1 SOC analyst: decide true or false positive, set severity, gather evidence with a few fast pivots, and write an escalation note someone else can act on.",
res:[["NIST SP 800-61 Rev. 3: incident response recommendations","https://csrc.nist.gov/pubs/sp/800/61/r3/final"],["MITRE: 11 Strategies of a World-Class Cybersecurity Operations Center","https://www.mitre.org/news-insights/publication/11-strategies-world-class-cybersecurity-operations-center"],["Palantir: Alerting and Detection Strategy framework","https://github.com/palantir/alerting-detection-strategy-framework"],["TheHive (open-source case management)","https://docs.strangebee.com/thehive/"],["Videos: SOC analyst alert triage walkthrough","https://www.youtube.com/results?search_query=soc+analyst+alert+triage+walkthrough+true+positive+false+positive"]],
work:"With permission, ask a SOC analyst or your security team to show you (or describe) how one alert moves from the queue to closure: who looks first, what they check, what 'escalate' means there, and how long it usually takes. If your team has a triage template, read it and compare with this lap's.",
cards:[
{id:"s6c1",hat:"s",t:"The triage loop: true, false, or benign",
 pred:"An alert fires: 'PowerShell downloaded a file from the internet' on a developer's laptop. List the first three questions you'd answer before deciding anything.",
 basics:`<p><b>Triage</b> means quickly deciding what an alert is and what happens next. Every alert ends in one of these: <b>true positive</b> (real malicious or policy-breaking activity), <b>benign true positive</b> (the rule worked and the activity happened, but it was expected, like an authorised admin task or a pen test), or <b>false positive</b> (the rule fired on something that doesn't match what it was meant to catch). Then: close, escalate, or contain.</p>`,
 why:`<p><b>Target, 2013.</b> Bloomberg Businessweek reported in March 2014 that Target's malware-detection system (from FireEye) raised alerts when attackers installed data-exfiltration malware, that Target's security team in Bangalore flagged them, and that the team in Minneapolis did not act on them in time. About 40 million payment cards were later found to be stolen. Target disputed parts of the reporting, but the case became the standard example of <b>alerts that fired but were not triaged to action</b>.</p><p>The point for tier 1: the tool did its job. The decision, evidence and escalation that should follow an alert are the analyst's job, and they have to happen every time, including at 3 a.m. on a busy shift.</p>`,
 how:`<p><b>A repeatable loop for every alert</b> (aim for 10 to 20 minutes on most):</p>
<ol><li><b>Read the rule</b>: what is it meant to catch? What does a true positive look like? What are its known false positives? (Good rules document this.)</li>
<li><b>Five Ws</b>: <b>who</b> (user, and is it a human, service or admin account?), <b>what</b> (process, command, file, destination), <b>where</b> (host, its role and criticality), <b>when</b> (time, working hours, change window?), <b>why would this be normal</b> (ticket, known tool, the user's job).</li>
<li><b>Look around</b>: 15 to 30 minutes before and after on the same host and user. What started it? What happened next?</li>
<li><b>Decide</b> with a confidence level, and write down the evidence that decided it.</li>
<li><b>Act</b>: close with a reason, escalate with a note, or contain per playbook.</li></ol>
<p><b>Time-box</b>: if you can't decide within the time your SOC allows for tier 1 (often 15 to 30 minutes), escalate with what you have. Endless digging on one alert starves the rest of the queue.</p>
<p><b>Unsure is a valid state.</b> "Can't rule out malicious; escalating with evidence X and Y" is a good outcome. "Closed: looks fine" with no evidence is not.</p>`,
 code:[{t:"A triage worksheet (copy into every case)",src:`ALERT ......... rule name / ID / time (UTC) / severity from the tool
RULE INTENT ... what this rule is meant to catch; known false positives
WHO ........... account, type (human/service/admin), department, normal hours
WHAT .......... process + command line / file + hash / destination IP or domain
WHERE ......... host, role (laptop/server/DC), criticality (low/med/high)
WHEN .......... time; in a change window? ticket number?
BEFORE ........ what led to it (parent process, logon, email, download)
AFTER ......... what followed (network, new files, persistence, other hosts)
VERDICT ....... TP / benign TP / FP / undetermined   CONFIDENCE: low/med/high
EVIDENCE ...... the 2-3 facts that decided it (with links or event IDs)
ACTION ........ closed (reason) / escalated to ... / contained (what, when)`,note:"Filling every line, even with 'unknown', is what makes your work reviewable by the next shift and by your lead."}],
 breaks:[
 ["Analyst closes alerts by habit ('always noisy')","Alert fatigue; no evidence recorded","Require a reason and evidence on every closure; report noisy rules for tuning instead of ignoring them"],
 ["Pen test or admin activity escalated as an incident","No visibility of scheduled tests or changes","Check the change calendar and ticket system as part of 'why would this be normal'"],
 ["One alert takes two hours","No time-box; rabbit-holing","Escalate at the time limit with what you have"],
 ["Same activity closed as FP by one analyst and escalated by another","No shared definitions or playbooks","Write a short playbook per frequent rule; review disagreements in shift handover"]],
 prod:`<p>SOCs measure triage with <b>MTTA</b> (mean time to acknowledge), <b>MTTR</b> (mean time to respond or resolve), queue age, and the share of escalations that tier 2 confirms. Case tools (TheHive, DFIR-IRIS, ServiceNow SecOps, Jira) and SOAR platforms (Shuffle, Tines, XSOAR, Sentinel playbooks) pre-fill the worksheet with enrichment so analysts start from context, not a blank page.</p><p>Trade-off: speed against depth. Most SOCs accept that tier 1 escalates some false positives, because missing a real one costs far more.</p>`,
 apply:`<p>Take three alerts from the lab queue and fill the worksheet for each. Time yourself. Note which line took longest to fill and why.</p>`,
 quiz:[{q:"A rule for 'new local admin account' fires. It was created by IT under a change ticket for a new server. What's the verdict?",o:["False positive","Benign true positive","True positive, escalate","Undetermined"],a:1,w:"The rule worked and the activity happened, but it was authorised: a benign true positive. Record the ticket number."},
  {q:"After 25 minutes you can't tell if an encoded PowerShell command was malicious. Your SOC's tier-1 time-box is 20 minutes. What now?",o:["Keep going until certain","Close it as probably fine","Escalate with your evidence and what's still unknown","Reimage the host"],a:2,w:"Time-boxed escalation with evidence keeps the queue moving and gets a more experienced eye on it."},
  {q:"Which closure note is acceptable?",o:["'FP'","'Looks normal'","'Benign TP: backup agent (svc_backup) runs this script nightly per CHG-1182; same hash as last 30 days; no network to external IPs'","'Closed'"],a:2,w:"A closure must give the verdict and the evidence so someone else can check it."}],
 watch:"soc analyst alert triage process true positive false positive"},

{id:"s6c2",hat:"s",t:"Severity and priority: what to work first",
 pred:"Three alerts arrive together: (a) malware blocked on an intern's laptop, (b) a successful login to the domain controller from an unknown IP, (c) 300 failed logins on the public website. Order them and give one reason each.",
 basics:`<p><b>Severity</b> is how bad it would be if the alert is real. <b>Priority</b> is the order you work things in, which also considers how likely it is to be real and how fast it can get worse. Tools assign a default severity per rule; analysts adjust it with context, especially the <b>asset</b> (what machine) and the <b>identity</b> (what account) involved.</p>`,
 why:`<p>A generic but universal SOC situation (not a named incident): the queue shows 140 alerts, 30 of them marked "High" by the tool. Most "High" alerts are blocked malware on laptops and brute-force noise against the website. Somewhere in the "Medium" pile is a successful login to a domain controller from an IP no one recognises. If the analyst works strictly by the tool's label, that one waits an hour. Ranking by <b>asset, identity, outcome and spread</b> pulls it to the top.</p>`,
 how:`<p><b>Questions that raise priority</b>:</p>
<ul><li><b>Outcome</b>: did it succeed (logon succeeded, process ran, data left) or was it blocked or failed?</li>
<li><b>Asset criticality</b>: domain controllers, identity systems, backup servers, EDR/SIEM consoles, payment and customer-data systems first; then servers; then laptops.</li>
<li><b>Identity</b>: privileged accounts (domain admins, cloud global admins, service accounts with wide rights) outrank normal users.</li>
<li><b>Spread</b>: one host, or the same thing on many?</li>
<li><b>Stage</b>: later ATT&CK stages (credential access, lateral movement, exfiltration, impact) are more urgent than reconnaissance.</li>
<li><b>Confidence</b>: high-fidelity rules (EDR behavioural detections, canary tokens) over noisy ones.</li></ul>
<p><b>A simple scoring sketch</b> some teams use: severity = impact (1 to 4, from asset and identity) times confidence (1 to 3), with automatic P1 for any confirmed success on a critical asset or privileged account. Example SLAs: P1 acknowledge in 15 minutes, P2 in 1 hour, P3 in 4 hours, P4 next business day. The numbers vary by company; the idea of agreed targets doesn't.</p>
<p><b>Blocked is not the same as harmless</b>: malware blocked on a laptop tells you a delivery got through email or web filtering. Ask how it arrived and who else received it.</p>`,
 code:[{t:"Rank a queue export by context (Python, using the lab's alerts.json)",src:`#!/usr/bin/env python3
import json
CRIT = {"dc01": 4, "backup01": 4, "web01": 3, "fileserver": 3}          # asset criticality (default 1)
PRIV = {"administrator", "da-admin", "svc_backup"}                     # privileged identities
STAGE = {"credential-access": 2, "lateral-movement": 2, "exfiltration": 3, "impact": 3}
def score(a):
    s = CRIT.get(a["host"].lower(), 1)
    s += 2 if a.get("user", "").lower() in PRIV else 0
    s += 3 if a.get("outcome") == "success" else 0
    s += STAGE.get(a.get("tactic", ""), 0)
    s += {"high": 2, "medium": 1}.get(a.get("confidence", ""), 0)
    return s
alerts = json.load(open("alerts.json"))
for a in sorted(alerts, key=score, reverse=True)[:10]:
    print(score(a), a["id"], a["host"], a.get("user", "-"), a["rule"], a.get("outcome", "-"))`,note:"A toy model, not a product. Its value is forcing you to write down what makes an alert urgent; real SOAR platforms do the same with asset and identity databases."}],
 breaks:[
 ["Critical alert waits behind dozens of 'High' noise","Working by tool severity only","Add asset and identity context; review rule severities that are often wrong"],
 ["Everything is P1","Severity inflation","Agree definitions with examples; P1 means 'confirmed or likely, critical asset or privileged identity, or spreading'"],
 ["Analyst doesn't know which servers are critical","No asset inventory available in triage","Get a list (CMDB, spreadsheet, tags in the SIEM); until then, ask and record"],
 ["Blocked malware closed instantly","'Blocked' treated as 'done'","Check delivery path and other recipients; look for anything that ran before the block"]],
 prod:`<p>SOCs feed asset criticality and identity tiers into the SIEM so alerts arrive with context (for example a 'critical' tag on DCs, or Microsoft's privileged-identity flags). Service-level targets per priority are written into MSSP contracts; analysts' handling times are measured against them. Severity definitions are reviewed after incidents where something sat too long.</p><p>Trade-off: aggressive auto-prioritisation hides alerts the model scores low. Keep a regular sweep of low-priority alerts so a mis-scored real attack is found within the shift.</p>`,
 apply:`<p>Rank the lab queue's 20 alerts with your own judgement first, then with the script. Explain every place where you disagree with the script, and change the script's weights if you think you're right.</p>`,
 quiz:[{q:"Which should you work first?",o:["Malware blocked on a laptop","Successful login to a domain controller with a domain admin account from an IP never seen before","300 failed logins on the public website","A port scan from the internet"],a:1,w:"Success, a critical asset and a privileged identity together make it the top priority."},
  {q:"Malware was blocked on a laptop. Why not just close it?",o:["Blocked malware is always critical","It shows delivery got past email or web filters; others may have received it, and something may have run before the block","Policy says so","The laptop must be reimaged"],a:1,w:"The block is one point in a chain. Find how it arrived and whether it reached others."},
  {q:"What turns a tool's default severity into a useful priority?",o:["Its colour","Context: outcome, asset criticality, identity privilege, spread, attack stage, rule confidence","The time of day only","The analyst's mood"],a:1,w:"Default severity is per rule; priority depends on the specific asset, identity and outcome."}],
 watch:"soc alert prioritization severity asset criticality incident triage"},

{id:"s6c3",hat:"s",t:"Fast pivots: gathering evidence without drowning",
 pred:"You have one suspicious IP from an alert. List four searches you'd run with it, in order, and what each could tell you.",
 basics:`<p>A <b>pivot</b> is taking one fact from an alert (a user, host, IP, hash, domain, process) and searching for it elsewhere to find related activity. Good triage is a handful of well-chosen pivots, each answering a specific question, rather than reading every log.</p>`,
 why:`<p>A generic scenario (not a named incident): an alert shows a laptop connecting to an IP on a known-bad list. Pivot 1 on the IP across all hosts finds two other laptops connected to it in the last day. Pivot 2 on the process shows all three connections came from the same browser extension. Pivot 3 on the extension's ID shows it was pushed to the whole sales team last week. Three searches turned "one bad connection" into "a malicious extension on 40 machines", which is the scope the incident manager needs.</p>`,
 how:`<p><b>The core pivots</b>, each with a question:</p>
<table><tbody>
<tr><td><b>Host, ±30 min</b></td><td>What happened around the alert on this machine? (process tree, logons, network, file writes)</td></tr>
<tr><td><b>User, 24 h</b></td><td>Where else did this account log on, and from where? Any MFA failures, password resets, new devices?</td></tr>
<tr><td><b>Indicator, whole estate, 7 to 30 days</b></td><td>Did this IP, domain or hash appear on any other host? Since when? (scope)</td></tr>
<tr><td><b>Process or parent</b></td><td>Is this command or binary common here, or rare? (prevalence)</td></tr>
<tr><td><b>Email</b></td><td>If it started with a link or attachment: who else got the same email?</td></tr>
</tbody></table>
<p><b>Order</b>: host first (understand the event), then user and indicator (scope), then prevalence (is it normal?). Stop when you can make the decision; you don't need the whole story to escalate.</p>
<p><b>Context sources</b>: asset inventory (owner, role), identity directory (department, manager, privileged?), change and ticket systems, threat-intel enrichment (next lap), and EDR prevalence.</p>
<p><b>Don't tip off</b>: in a possible insider or active-attacker case, avoid actions the subject can see (messaging the user, locking the account) until the incident lead decides. Ask the user only when the playbook says it's safe.</p>
<p><b>Write as you go</b>: paste each query and its result count into the case. The next person shouldn't have to rerun your work.</p>`,
 code:[{t:"Core pivots as Wazuh dashboard (DQL) queries",src:`# 1. host, around the alert time (set the time picker to alert time -30m / +30m)
agent.name:"LAPTOP-042"
# 2. user across all hosts, last 24 h (Windows logons and failures)
data.win.eventdata.targetUserName:"j.rao" and data.win.system.eventID:(4624 or 4625 or 4648)
# 3. indicator across the estate, last 7 days
data.srcip:"203.0.113.77" or data.dstip:"203.0.113.77" or full_log:*203.0.113.77*
# 4. prevalence of a process image (Sysmon event 1), last 30 days: use the field sidebar to see host count
data.win.system.eventID:1 and data.win.eventdata.image:*\\\\AppData\\\\Local\\\\Temp\\\\*`,note:"full_log wildcard searches are slow; use them last and with a tight time range. Field names depend on the decoder: check one raw event."},
 {t:"Same pivots in Elastic KQL (ECS fields), for comparison",src:`host.name : "LAPTOP-042"
user.name : "j.rao" and event.category : "authentication"
source.ip : "203.0.113.77" or destination.ip : "203.0.113.77"
event.code : "1" and process.executable : *\\\\AppData\\\\Local\\\\Temp\\\\*`,note:"Once you think in pivots, translating them between SIEMs is mechanical."}],
 breaks:[
 ["Investigation sprawls for hours","Pivots without a question","Write the question before each search; stop when you can decide"],
 ["Scope underestimated","Searched only the alerting host","Always pivot the indicator across the estate and over days, not minutes"],
 ["User warned the attacker by accident","Analyst messaged a possibly compromised account","Follow the playbook; contact users through a separate channel, or let the incident lead decide"],
 ["Next shift repeats all the work","Queries and results not recorded","Paste each query, time range and result count into the case"]],
 prod:`<p>SOAR playbooks automate the first pivots: when an alert arrives, they enrich the IP and hash, pull the host's last hour of events and the user's recent logons, and attach it all to the case, so the analyst starts at step 4. Mature SOCs keep pivot "cheat sheets" per data source and run them as saved searches.</p><p>Trade-off: automated enrichment can leak data (sending internal hashes or URLs to public services). Decide which lookups are safe to automate (next lap).</p>`,
 apply:`<p>For the lab's "connection to known-bad IP" alert, run the four core pivots, record each query and result in the worksheet, and state the scope (hosts, users, first seen) in one sentence.</p>`,
 quiz:[{q:"You've confirmed one laptop contacted a malicious domain. Which pivot tells you the scope?",o:["Re-reading the alert","Searching that domain across all hosts' DNS and proxy logs over the last 7 to 30 days","Asking the user","Rebooting the laptop"],a:1,w:"Scope comes from searching the indicator across the estate and over time."},
  {q:"An alert suggests a possible insider copying files. What should you avoid at triage?",o:["Searching logs","Messaging the user to ask about it before the incident lead decides","Recording queries","Checking the asset owner"],a:1,w:"Contacting the subject can destroy evidence or prompt them to hide activity. Follow the playbook."},
  {q:"Why record each query and its result count in the case?",o:["For billing","So the next analyst can verify and continue without redoing it","SIEMs require it","To slow down"],a:1,w:"Reviewable, repeatable evidence is the core of good handover."}],
 watch:"soc investigation pivoting ip user host siem threat hunting basics"},

{id:"s6c4",hat:"s",t:"The escalation note, and feeding back to tuning",
 pred:"You need to wake up the on-call incident manager at 2 a.m. Write the first two sentences you'd send.",
 basics:`<p>An <b>escalation note</b> hands a case to someone with more authority or skill. It must let them act <b>without re-doing your work</b>: what happened, how sure you are, what's affected, what you've done, and what you recommend. After any alert closes, telling the detection owners whether the rule helped is <b>tuning feedback</b>, which makes tomorrow's queue better.</p>`,
 why:`<p>A generic but common failure (not a named incident): a tier-1 analyst escalates with "suspicious activity on server, please check". The tier-2 analyst spends 40 minutes rediscovering the host, the user, the time and the evidence. A good note would have saved that time, and in an active attack 40 minutes can be the difference between one encrypted server and fifty.</p><p>Writing clearly under pressure is one of the skills SOC interviewers test directly ("write an escalation for this alert"), and it's the one most technical courses skip.</p>`,
 how:`<p><b>Escalation note structure</b> (verdict first):</p>
<ol><li><b>Summary line</b>: what, where, how sure. "Likely compromise of j.rao: password spray success, then RDP to FS01 from 203.0.113.77. Confidence high."</li>
<li><b>Impact and scope</b>: hosts, users, data types, still active or not.</li>
<li><b>Evidence</b>: 3 to 6 bullets with times (UTC), event IDs or links.</li>
<li><b>Actions taken</b>: what you did and when (or "none yet").</li>
<li><b>Recommended next steps</b>: e.g. disable account, isolate FS01, block IP, check other spray targets.</li>
<li><b>Unknowns</b>: what you couldn't check and why.</li></ol>
<p><b>Channel</b>: follow the playbook (case tool plus a phone or pager call for P1). Don't put sensitive details in a general chat channel.</p>
<p><b>Tuning feedback</b> after closure: rule ID, verdict, why it was false or benign, and a precise suggested exclusion with an owner and expiry ("exclude svc_backup running backup.ps1 from BACKUP01 only; review in 90 days"). Never suggest broad exclusions like "exclude PowerShell".</p>
<p><b>Shift handover</b>: open cases, what's waiting on whom, and anything odd that didn't make an alert. Short, written, every shift.</p>`,
 code:[{t:"Escalation note template",src:`SUBJECT: [P1] Likely account compromise j.rao -> RDP to FS01  (case LAB-0142)

SUMMARY   Password spray from 203.0.113.77 succeeded for j.rao at 09:14 UTC, followed by RDP
          to FS01 and discovery commands. Confidence: high. Activity last seen 09:31 UTC.
SCOPE     Users: j.rao (finance). Hosts: FS01 (file server, high criticality). Other spray
          targets: 59 accounts, no other successes found. Data: finance shares on FS01.
EVIDENCE  - 09:02-09:12 4625 x340, 60 users, src 203.0.113.77 (dc01)
          - 09:14 4624 type 10 j.rao on FS01 from 203.0.113.77
          - 09:20 4688 whoami /groups; net group "domain admins" /domain (FS01)
          - 09:31 7045 new service UpdSvc, C:\\Users\\Public\\u.exe (FS01)
ACTIONS   None taken yet (playbook requires IR lead approval to isolate FS01).
RECOMMEND Disable j.rao and reset; isolate FS01; block 203.0.113.77 at the edge;
          hash and collect u.exe; check other hosts for UpdSvc.
UNKNOWN   No EDR on FS01; can't confirm whether u.exe ran successfully or what it contacted.`,note:"Read it as the receiver: could you act in two minutes without opening the SIEM? If not, rewrite."},
 {t:"Tuning feedback template",src:`RULE      100230 'Encoded PowerShell from non-admin user'
VERDICT   Benign TP, 14 times this week
CAUSE     IT inventory script (inv.ps1) run by svc_inventory via scheduled task on all laptops
EVIDENCE  same SHA-256 every time; parent taskeng/svchost; ticket CHG-1201
PROPOSAL  exclude user=svc_inventory AND parent=svchost.exe AND hash=<sha256>  (not all PowerShell)
OWNER     IT endpoint team     REVIEW BY  2027-03-31`,note:"Narrow, evidence-based exclusions with an owner and expiry keep the rule useful against real attacks."}],
 breaks:[
 ["Tier 2 asks the same questions every time","Notes lack summary, scope or evidence","Use the template; put the verdict and confidence in the first line"],
 ["Escalation arrives in a chat thread, not the case","No single source of truth","Case tool first, then notify; link the case in any message"],
 ["Rule tuned until it never fires","Broad exclusions added to silence noise","Require evidence, an owner and an expiry for each exclusion; review exclusions quarterly"],
 ["Handover forgets an open case","Verbal handover only","Written handover list of every open case and its next step"]],
 prod:`<p>SOCs review a sample of each analyst's closures and escalations weekly (quality assurance), track the share of escalations that tier 2 confirms, and run monthly tuning reviews per rule (volume, true-positive rate, time to triage). Detection engineers rely on tier-1 feedback to fix rules; without it, noise grows until people stop reading alerts.</p><p>Trade-off: every exclusion is a place an attacker could hide. The more specific the exclusion (user AND parent AND hash), the smaller that hiding place.</p>`,
 apply:`<p>Write an escalation note for the lab's highest-priority true positive and a tuning-feedback note for its noisiest false positive. Ask someone (a friend, or Claude acting as the incident manager) to act on your escalation note alone, and record what they had to ask you.</p>`,
 quiz:[{q:"What should the first line of an escalation note contain?",o:["Your name and shift","Verdict, affected user/host and confidence","A list of every query you ran","The rule's full XML"],a:1,w:"Verdict first lets the receiver decide urgency in seconds."},
  {q:"A rule fires daily on an approved inventory script. Which exclusion is best?",o:["Disable the rule","Exclude all PowerShell","Exclude that service account AND that parent process AND that script hash, with an owner and review date","Lower the rule to level 0"],a:2,w:"The narrowest exclusion that removes the known benign case keeps the rule effective."},
  {q:"Why include 'unknowns' in an escalation?",o:["To look modest","So the receiver knows what's unverified and where to look next","It's legally required","To fill space"],a:1,w:"Clear gaps stop false assumptions and direct the next steps."}],
 watch:"soc escalation note incident report writing analyst tips"}
],
lab:{t:"Work a 20-alert queue against the clock",where:"~/pitstop-labs/sec/s6",
 pred:"Before starting: of 20 mixed alerts in a small company's queue, how many do you expect to be true positives? Write your guess; you'll compare at the end.",
 setupNote:`<p><b>Needs 8 GB RAM.</b> Builds on lap s5: <b>up.sh</b> starts the same single-node Wazuh stack (manager, indexer, dashboard on <code>https://localhost</code>) and the web01, bastion and attacker containers, then replays a recorded scenario into the indexer: about one working day of events from a fictional 50-person company (a domain controller <b>dc01</b>, file server <b>fs01</b>, <b>web01</b>, <b>backup01</b> and eight laptops), including the noise of normal work. From it, 20 alerts are raised: a mix of true positives (one connected intrusion), benign true positives (IT changes with tickets, a scheduled pen test) and false positives. A small static <b>context</b> site on <code>http://localhost:8088</code> holds the asset list, user directory, change calendar and ticket list. No Windows VM is needed. <b>check.sh</b> reads your <code>triage.csv</code> and scores verdicts and priorities against the answer key (pass at 80% verdict accuracy), and checks that escalation.md and tuning.md exist with the required headings. <code>./up.sh --shuffle</code> draws a different scenario variant from the pool for a retake.</p>`,
 setup:`cd ~/pitstop-labs/sec/s6 && ./up.sh
# Wazuh dashboard: https://localhost   context site: http://localhost:8088
# fill in ~/pitstop-labs/sec/s6/triage.csv (template provided: id, verdict, priority, evidence, action)`,
 steps:[
 {s:"Before opening any alert, read the context site: critical assets, privileged accounts, today's changes and the pen-test window. Start a 90-minute timer.",ok:"You can name the three most critical assets and two privileged accounts without looking.",h:["The change calendar explains several alerts."]},
 {s:"Rank all 20 alerts by priority (card 2) using only the alert list. Record your initial ranking in triage.csv.",ok:"Every alert has an initial priority P1 to P4.",h:["Successful outcome + critical asset + privileged identity = top."]},
 {s:"Work the queue in priority order with the worksheet (card 1) and core pivots (card 3). For each alert record verdict, final priority, the deciding evidence and the action.",ok:"triage.csv complete for all 20 alerts within the time limit.",h:["Time-box each alert; mark 'undetermined, escalate' rather than overrunning.","Several alerts belong to the same intrusion: link them by user, IP and host."]},
 {s:"Write escalation.md for the intrusion (card 4 template) and tuning.md for the two noisiest false or benign alerts.",ok:"escalation.md has summary, scope, evidence, actions, recommendations, unknowns; tuning.md has two narrow proposals with owners and review dates.",h:["Verdict first.","Exclusions: user AND parent AND hash or path, not a whole tool."]},
 {s:"Run ./check.sh. For every alert you got wrong, write one line in out/review.md: what you missed and which pivot would have caught it.",ok:"./check.sh passes (at least 80% verdict accuracy, files present) and review.md lists your misses.",h:["If you score under 80%, run ./up.sh --shuffle and retake after reviewing."]}
 ],
 accept:["triage.csv with 20 verdicts, priorities, evidence and actions","escalation.md a manager could act on","tuning.md with two narrow, owned exclusions","out/review.md of your misses","./check.sh passing at 80% or better"],
 stretch:"Install TheHive (or DFIR-IRIS) with the lab's optional compose profile, create a case for the intrusion, attach observables, and send the escalation from there. Then retake the queue with --shuffle and compare your time.",
 done:"Paste your score, time taken, the escalation note's summary line, and your two biggest misses."},
boss:["Define true positive, benign true positive and false positive, with an example of each from a Windows environment.","Explain how you'd prioritise five simultaneous alerts, naming at least five factors that change priority.","Write, from memory, an escalation note for a successful password spray followed by RDP to a server, with all six sections."]
});
