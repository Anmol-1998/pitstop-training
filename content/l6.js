/* Lap l6 "Scan, patch, respond": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l6={
goal:"Run authorized scans, triage what they find, patch and verify, and lead an incident from the first alert to the postmortem.",
res:[["OWASP ZAP: getting started","https://www.zaproxy.org/getting-started/"],["CISA Known Exploited Vulnerabilities catalog","https://www.cisa.gov/known-exploited-vulnerabilities-catalog"],["FIRST: EPSS (exploit prediction scores)","https://www.first.org/epss/"],["NIST SP 800-61 Rev. 3: incident response","https://csrc.nist.gov/pubs/sp/800/61/r3/final"],["Google SRE book: postmortem culture","https://sre.google/sre-book/postmortem-culture/"],["CERT-In: directions on incident reporting (2022)","https://www.cert-in.org.in/"]],
cards:{
l6c1:{
 basics:`<p>A <b>vulnerability scanner</b> looks for known weaknesses automatically. There are four kinds: reading source code (SAST), checking dependencies (SCA), attacking a running app from outside (DAST), and checking hosts and images (infrastructure scanning). Each finds different things, and all of them produce some false alarms.</p>`,
 why:`<p>When a company is attacked, its team often runs a large vulnerability scan and patches what it finds. Two things matter. Scanning finds weaknesses before attackers do, and scanning without authorization is itself an attack: it's illegal in most countries (in India, under the IT Act) and breaks most providers' terms.</p>
<p>Attackers scan constantly. In 2023 the Cl0p group mass-exploited a flaw in the MOVEit file-transfer product (CVE-2023-34362) across thousands of organisations within days, finding victims by scanning the internet for exposed servers.</p>`,
 how:`<table><tbody>
<tr><td><b>SAST</b></td><td>reads your code for risky patterns</td><td>gosec, Semgrep, staticcheck</td><td>finds: SQL built from strings, weak crypto, unchecked errors</td></tr>
<tr><td><b>SCA</b></td><td>matches dependencies to known CVEs</td><td>govulncheck, Trivy, Dependabot</td><td>finds: vulnerable library versions (with reachability for govulncheck)</td></tr>
<tr><td><b>DAST</b></td><td>attacks the running app over HTTP</td><td>OWASP ZAP, Burp Suite, nuclei</td><td>finds: missing headers, injection, XSS, misconfigurations</td></tr>
<tr><td><b>Infra</b></td><td>scans hosts, ports, images, cloud config</td><td>nmap, Trivy, Prowler, ScoutSuite</td><td>finds: open ports, outdated OS packages, public buckets</td></tr>
</tbody></table>
<p><b>Authorization and scope</b>: written permission from the system owner, an agreed list of targets, a time window, a contact during the scan, and agreed rate limits (active scans can break things or fill databases with junk). Scan staging before production. A DAST "active scan" submits forms and tries attacks; a "baseline/passive" scan only observes.</p>
<p><b>Working with AI tools on security</b>: state the context up front: "I'm on our incident response team, this is our own application at staging.example.com, I'm authorized to test it, here is the scan output." Tools and colleagues reasonably refuse unscoped requests; clear scope and ownership get you real help.</p>`,
 code:[{t:"Run each kind of scan against your own app",src:`# SAST: risky code patterns
go run github.com/securego/gosec/v2/cmd/gosec@latest ./...
# SCA: reachable vulnerable dependencies
go run golang.org/x/vuln/cmd/govulncheck@latest ./...
# DAST (passive baseline): ZAP spiders the app and reports issues without attacking
docker run --rm --network host -v "$PWD:/zap/wrk" ghcr.io/zaproxy/zaproxy:stable \\
  zap-baseline.py -t http://127.0.0.1:8080 -r zap-report.html
# Infra: what's listening on your own machine, and image CVEs
nmap -sT -p- 127.0.0.1
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image stationery-commerce-web`,note:"Point these only at systems you own or are authorized to test. zap-full-scan.py runs active attacks: use it on a local or staging copy with test data, never on production without explicit agreement."}],
 breaks:[
 ["Scan took the app down or filled the DB with junk","Active scan against production without limits","Scan staging with test data; rate-limit; agree a window"],
 ["Hundreds of findings, nothing gets fixed","No triage, no owners","Triage by real risk (next card), assign owners, fix the top few first"],
 ["Scanner says 'clean', breach happens anyway","Scanners miss logic flaws (IDOR, business rules)","Combine with manual testing, threat modeling and authorization tests"],
 ["Security team blocked by the provider or legal","Scanning without written authorization or outside scope","Written scope and permission before any scan"],
 ["Same finding reappears every quarter","Fixed by hand, no regression check","Add a test or CI rule for each fixed class of issue"]],
 prod:`<p>Production programs run SAST and SCA in CI on every change, DAST against staging on a schedule, external attack-surface monitoring (what's exposed to the internet), and periodic penetration tests by people. Results flow into one tracker with owners and deadlines by severity. Bug bounty programs (HackerOne, Bugcrowd, or a simple security.txt with a contact) catch what tools miss.</p>`,
 apply:`<p>Run all four scan types against your local app and image. Save each report, then write one line per finding: real or false positive, and why. Keep the reports for the triage card.</p>`,
 quiz:[{q:"Which tool attacks the running app from outside?",o:["govulncheck","gosec","OWASP ZAP","go vet"],a:2,w:"That's DAST. govulncheck is SCA, gosec is SAST."},
  {q:"What must exist before you scan a system?",o:["A fast laptop","Written authorization and an agreed scope","A VPN","A CVE list"],a:1,w:"Without permission it's an attack, whatever the intent."},
  {q:"Why do scanners rarely find IDOR bugs?",o:["IDOR isn't real","The app returns valid-looking data; only knowledge of who owns what reveals the flaw","Scanners are slow","IDOR only affects mobile apps"],a:1,w:"Logic flaws need authorization tests and manual review."}]
},
l6c2:{
 basics:`<p><b>Triage</b> means deciding what to fix first. <b>CVSS</b> is a 0–10 severity score for vulnerabilities. <b>Exploitability</b> is how likely an attacker can actually use it. <b>Exposure</b> is whether the vulnerable thing is reachable by attackers at all.</p>`,
 why:`<p>Every scanner produces more findings than a team can fix at once, and fixing in scanner order (by CVSS) wastes effort on things attackers can't reach while real risks wait. Equifax's 2017 breach came through a known, patchable Struts flaw on an internet-facing system: high severity, public exploit, exposed. That's the combination that must jump the queue. Prioritising well is what makes a security program effective rather than busy.</p>`,
 how:`<p><b>Priority = severity × exploitability × exposure</b>:</p>
<ul><li><b>Severity</b>: CVSS base score as a starting point; read the vector (network vs local, privileges and user interaction required, impact).</li>
<li><b>Exploitability</b>: is it on CISA's <b>KEV</b> (known exploited) list? Is there a public exploit? What's its <b>EPSS</b> score (the estimated probability of exploitation in the next 30 days)?</li>
<li><b>Exposure</b>: internet-facing or internal only? Behind login? Is the vulnerable code actually reachable (govulncheck call stacks)? Is the affected feature even enabled?</li></ul>
<p><b>Simple buckets</b>:</p>
<ul><li><b>Now</b> (hours to days): exposed + exploited/public exploit + high impact.</li>
<li><b>Next cycle</b> (weeks): real but internal, needs auth, or no known exploit.</li>
<li><b>Accept/defer</b>, with a written reason and a review date: not reachable, mitigated elsewhere, or a false positive.</li></ul>
<p><b>Mitigate while you patch</b>: a WAF rule, disabling a feature, or a network restriction can reduce risk within minutes when a patch takes longer.</p>
<p><b>Verify</b>: a finding is closed only when a rescan or test shows it's gone, plus a check (CI rule, test) so it can't quietly return.</p>`,
 code:[{t:"Enrich findings with KEV and EPSS before deciding",src:`CVE=CVE-2023-34362
# on CISA's Known Exploited Vulnerabilities list?
curl -s https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json |
  jq -r --arg c "$CVE" '.vulnerabilities[] | select(.cveID==$c) | "KEV: \\(.vulnerabilityName) (added \\(.dateAdded))"'
# probability of exploitation in the next 30 days (FIRST EPSS)
curl -s "https://api.first.org/data/v1/epss?cve=$CVE" | jq -r '.data[0] | "EPSS: \\(.epss)  percentile: \\(.percentile)"'`,note:"A finding that is on KEV and internet-facing goes to the top regardless of what else is in the queue."},
 {t:"A triage record per finding (keep it in the tracker)",src:`Finding:     Missing Content-Security-Policy header (ZAP 10038)
Asset:       storefront (internet-facing)          Reachable: yes
Severity:    Medium                                 Exploited (KEV): n/a (hardening)
Decision:    Next cycle (2 weeks)                   Owner: you
Mitigation:  html/template escaping already in place; add CSP Report-Only first
Verify:      rescan shows header present; test asserts header on GET /
---
Finding:     golang.org/x/net vuln in HTTP/2 handling (govulncheck, call stack present)
Asset:       web (internet-facing)                  Reachable: yes
Severity:    High                                   Exploited (KEV): check
Decision:    Now                                    Owner: you
Verify:      govulncheck clean; image rebuilt and deployed; version confirmed in /healthz`}],
 breaks:[
 ["Team fixes low-risk items while an exposed critical waits","Prioritising by CVSS or scanner order alone","Add exploitability (KEV/EPSS) and exposure to the decision"],
 ["'Fixed' finding is back next month","No verification or regression check","Rescan to close; add a test or CI rule"],
 ["Patch takes weeks, risk stays open","No interim mitigation","WAF rule, feature flag off, network restriction meanwhile"],
 ["Deferred items forgotten forever","No owner or review date","Every accepted risk has an owner, reason and date"],
 ["Patched in code, still vulnerable in production","Image not rebuilt or not deployed everywhere","Verify the running version on every instance"]],
 prod:`<p>Production vulnerability management sets SLAs by priority (for example: KEV and internet-facing within days, high within weeks), tracks them in one system with owners, and reports on overdue items. Many teams use risk-based tools that combine CVSS, EPSS, KEV and asset context automatically. For headline events like Log4Shell or MOVEit, a short-lived incident process takes over: inventory, mitigate, patch, verify.</p>`,
 apply:`<p>Take your scan results from card 1 and write a triage record for each real finding using the template, including KEV/EPSS where a CVE is involved. Fix the top two, rescan, and add a check so each can't return.</p>`,
 quiz:[{q:"Which goes first?",o:["CVSS 9 in an internal admin tool behind VPN, no known exploit","CVSS 7 on the public login page, listed on CISA KEV","CVSS 5 cosmetic header issue","All at once"],a:1,w:"Exposure and active exploitation beat the raw score."},
  {q:"You deployed a patch. What closes the finding?",o:["The deploy succeeded","A rescan or test shows it's gone, plus a check to stop it returning","A manager approves","48 hours pass"],a:1,w:"Verify, then prevent regression."},
  {q:"What does an EPSS score estimate?",o:["Severity of impact","Probability the CVE will be exploited in the next 30 days","How old the CVE is","How many systems are affected"],a:1,w:"It complements CVSS (impact) with likelihood."}]
},
l6c3:{
 basics:`<p>An <b>incident</b> is an event that hurts users or security and needs a coordinated response. <b>Incident response</b> is the process: detect it, contain the damage, remove the cause, recover, and learn from it. One person, the <b>incident lead</b>, coordinates.</p>`,
 why:`<p>In the first hour of an incident, order matters more than brilliance. Wipe a server before saving evidence and you may never know how the attacker got in. Block only the attacker's current IP and they're back in a minute. Rotate one password when the attacker had read a config file holding ten. A company's response to an attack (tracing the attacker through logs, scanning, patching) is this loop in action. Knowing the loop lets you take part in it, and eventually lead it.</p>
<p>In India, CERT-In's 2022 directions require many organisations to report specified cyber incidents within 6 hours of noticing them, so declaring and documenting early matters.</p>`,
 how:`<p><b>The loop</b> (NIST SP 800-61): Prepare → Detect and analyse → Contain → Eradicate → Recover → Post-incident activity.</p>
<p><b>First hour, in order</b>:</p>
<ol><li><b>Confirm and declare</b>: if you can't rule out a real incident in minutes, declare it. Name one lead, open one channel, start a timeline document.</li>
<li><b>Preserve evidence</b>: copy logs, snapshot disks and database audit tables, record hashes, <i>before</i> changing things.</li>
<li><b>Contain</b>: disable compromised accounts, revoke their sessions and API keys, block on what doesn't rotate (fingerprint, tool, target) rather than only IPs, isolate affected hosts (network-isolate rather than power off, so memory evidence survives).</li>
<li><b>Scope</b>: pivot through logs (the logs lap): first seen, what they touched, what else is linked.</li>
<li><b>Communicate</b>: regular updates to stakeholders; legal and compliance if personal data or reporting duties are involved.</li></ol>
<p><b>Eradicate</b>: close the entry point (patch, fix the bug), remove anything the attacker left (new users, keys, cron jobs, web shells), and rotate <i>every</i> credential they could have seen.</p>
<p><b>Recover</b>: restore from known-good backups if needed, bring services back, monitor closely for the same attacker returning.</p>`,
 code:[{t:"Preserve evidence before you touch anything",src:`CASE=incident-$(date -u +%Y%m%dT%H%MZ); mkdir -p ~/$CASE && cd ~/$CASE
# app and proxy logs (copy, don't move; rotation may delete originals)
docker compose -f ~/stationery-commerce/compose.yaml logs --no-color --timestamps > app-logs.txt
sudo journalctl --since "-3 days" -o short-iso-precise > journal.txt
sudo cp -a /var/log/nginx . 2>/dev/null || true
# database audit trail
docker compose -f ~/stationery-commerce/compose.yaml exec -T postgres pg_dump -U stationery -d stationery -t audit_events -t user_sessions > audit-and-sessions.sql
# what's running and connected right now
ps auxww > processes.txt; ss -tunap > connections.txt; docker ps -a > containers.txt
# integrity: hashes so you can prove later these files weren't altered
sha256sum * > SHA256SUMS
echo "$(date -u +%FT%TZ) evidence collected by $USER" >> timeline.md`,note:"Work on copies. Write every action into timeline.md with a UTC timestamp as you go: it becomes the postmortem's backbone."},
 {t:"Contain a compromised Paperly account",src:`-- revoke every session for the account (forces logout everywhere)
DELETE FROM user_sessions WHERE user_id = 42;
-- disable the account until investigated
UPDATE users SET is_active = false WHERE id = 42;
-- what did this account do recently?
SELECT at, action, target_type, target_id, ip FROM audit_events WHERE actor_id = 42 ORDER BY at DESC LIMIT 50;`}],
 breaks:[
 ["Can't tell how the attacker got in","Server wiped or rebuilt before evidence was saved","Preserve first: logs, snapshots, hashes"],
 ["Attacker back within minutes","Blocked only their current IP","Contain on invariants; revoke sessions and keys; fix the entry point"],
 ["Attacker returns days later with valid credentials","Rotated only the credential they used","Rotate everything they could have read"],
 ["Five people investigating, nobody deciding","No incident lead or single channel","Declare, name a lead, one channel, one timeline"],
 ["Regulatory deadline missed","Incident declared late, reporting duties unknown","Know your reporting obligations (e.g. CERT-In's 6 hours) in advance; declare early"]],
 prod:`<p>Organisations prepare before incidents: an incident response plan with roles, contact lists, access for responders, logging retention, runbooks for common scenarios (compromised account, leaked key, ransomware), and regular tabletop exercises. Large incidents add separate roles: incident commander, communications lead, scribe, and subject-matter experts. Legal and privacy teams decide on notifications to regulators and customers.</p>`,
 apply:`<p>Run a tabletop exercise with AI off: an admin account in your app is compromised at 02:00. Write your first hour minute by minute, then run the evidence-collection script and the containment SQL against your local app to check the commands actually work.</p>`,
 quiz:[{q:"An attacker is active on a server. You're about to reimage it. What first?",o:["Nothing, speed matters","Snapshot logs and disk (and network-isolate the host) to preserve evidence","Email all customers","Restart the database"],a:1,w:"Wiping destroys the evidence of how they got in and what they touched."},
  {q:"The attacker used a stolen API key. Eradication means…",o:["Blocking their current IP","Rotating that key and every credential it could reach, and fixing how it leaked","Restarting the app","Changing the domain"],a:1,w:"IPs rotate; credentials and root causes are what matter."},
  {q:"Why name one incident lead?",o:["Hierarchy","So decisions are made quickly and consistently instead of five people acting separately","For billing","It's required by NIST"],a:1,w:"Coordination failures make incidents longer and worse."}]
},
l6c4:{
 basics:`<p>A <b>postmortem</b> (also called an incident review) is a written account of an incident: what happened, why, what went well, and what will change. <b>Blameless</b> means it looks for the conditions in the system that allowed the failure, not for a person to punish.</p>`,
 why:`<p>Without a postmortem, the same incident happens again. With a blameful one, people hide mistakes and the next incident is worse. Public postmortems teach the whole industry: GitLab's 2017 database-loss write-up and Cloudflare's 2019 regex outage report are widely studied precisely because they explain the chain of conditions honestly. Writing a good postmortem is a senior skill, and a strong interview story.</p>`,
 how:`<p><b>Sections</b>:</p>
<ul><li><b>Summary</b>: two or three sentences.</li>
<li><b>Impact</b>: who and what was affected, for how long, in numbers.</li>
<li><b>Timeline</b>: UTC timestamps from first signal to resolution, including detection time.</li>
<li><b>Root cause and contributing factors</b>: usually several conditions together, not one.</li>
<li><b>What went well</b>.</li>
<li><b>Where we got lucky</b>: the near-misses.</li>
<li><b>Action items</b>: each with an owner, a due date and a ticket.</li></ul>
<p><b>Blameless in practice</b>: write "the deploy script allowed applying to production without review", not "Ravi deployed without review". Ask why the system made the mistake easy. People still own action items; the analysis focuses on systems.</p>
<p><b>Good action items</b> are specific and checkable ("add CI check that fails when actions aren't SHA-pinned"), prioritised (prevent > detect > mitigate), and tracked to completion. A postmortem whose actions never finish is just a story.</p>
<p><b>Five whys, carefully</b>: keep asking why until you reach conditions you can change. Stop when you hit something actionable, and don't force a single root cause when several factors combined.</p>`,
 code:[{t:"Postmortem template (docs/postmortems/YYYY-MM-DD-title.md)",src:`# 2026-12-14: Account takeover via credential stuffing on /login

## Summary
Attackers using a script tried leaked passwords against customer accounts from 34 rotating IPs.
One account was taken over and its saved addresses were viewed. Contained within 45 minutes.

## Impact
- 1 account compromised (addresses and order history viewed); ~120 accounts targeted
- No payment data exposed (not stored)
- Detection: 11 minutes after the first attempt

## Timeline (UTC)
- 10:41 first failed login from the script (python-requests user agent, no session cookie)
- 10:52 successful login on neha30@…, followed by GET /account/addresses
- 10:52 alert: distinct accounts failing > 3x baseline
- 11:03 incident declared, lead: you; evidence preserved
- 11:10 sessions revoked, account locked, user agent challenged at the edge
- 11:37 all linked IPs traced via shared user agent and target; no further successes

## Root cause and contributing factors
- Customer reused a password leaked elsewhere
- Login rate limit keyed only on IP; attacker rotated IPs
- No MFA option for customers; no breached-password check

## What went well / where we got lucky
- Structured logs with user and session fields made the pivot fast
- Lucky: the attacker stopped after one success

## Action items
| Action | Type | Owner | Due | Ticket |
|---|---|---|---|---|
| Per-account limiter with backoff | prevent | you | 12-20 | #41 |
| Pwned Passwords check at signup/change | prevent | you | 12-27 | #42 |
| Alert on success from new IP + failure spike | detect | you | 12-20 | #43 |`,note:"The example uses the Log hunt's scenario. Write yours from a real Log hunt level, or (with your team's agreement) about a real incident at your workplace, if you have one."}],
 breaks:[
 ["Same incident recurs","No postmortem, or actions never completed","Track action items to done; review overdue ones weekly"],
 ["People hide mistakes during incidents","Blame culture","Blameless reviews; leaders model it"],
 ["Postmortem is vague ('improve monitoring')","Actions not specific or checkable","Concrete actions with owners, dates and tickets"],
 ["Analysis stops at 'human error'","Stopping at the person, not the system","Ask why the system made the error easy and how it could catch it"],
 ["Nobody reads postmortems","Written and filed, never shared","Short summary, shared in a review meeting; searchable archive"]],
 prod:`<p>Mature organisations hold postmortems for every significant incident, share them widely, review action-item completion, and look for patterns across incidents (the same contributing factor appearing repeatedly is the real finding). Google's SRE book and Etsy's work on blameless culture shaped how much of the industry does this; many companies publish external postmortems for major outages to keep customers' trust.</p>`,
 apply:`<p>Write a full postmortem using the template for one Log hunt level (or a lab failure you caused on purpose), with real timestamps from the log, impact in numbers, contributing factors and at least three action items typed prevent/detect/mitigate. Then critique it as a stranger would, a day later, or ask a colleague: whether each action is specific and checkable.</p>`,
 quiz:[{q:"What does 'blameless' mean in practice?",o:["Nobody is responsible","Focus on the system conditions that allowed the failure, not on punishing people","Skip the root cause","Don't write anything down"],a:1,w:"People still own action items; the analysis looks at systems."},
  {q:"Which postmortem section most often gets skipped but matters?",o:["Title","Where we got lucky","Date","Attendee list"],a:1,w:"Luck hides near-misses that become future incidents."},
  {q:"Which is a good action item?",o:["Improve monitoring","Be more careful with deploys","Add an alert when login successes from new IPs exceed 3x baseline, owner: you, due 12-20","Look into security"],a:2,w:"Specific, checkable, owned, dated."}]
}
},
lab:{
 setupNote:`<p>Scan only your own local Paperly (you're authorized: it's yours). Use test data. The postmortem can use a Log hunt level as the incident story.</p>`,
 setup:`cd ~/stationery-commerce && docker compose up -d --build
docker run --rm --network host -v "$PWD:/zap/wrk" ghcr.io/zaproxy/zaproxy:stable \\
  zap-baseline.py -t http://127.0.0.1:8080 -r zap-report.html
xdg-open zap-report.html 2>/dev/null || echo "open zap-report.html in a browser"`,
 steps:[
 {s:"Predict ZAP's top three findings on Paperly (headers? cookies? information leaks?), then run the baseline scan from the setup and compare.",ok:"Your three predictions next to the actual top findings.",h:["Paperly already sets some security headers (look at securityHeaders in server.go). Predict which are still missing.","The baseline scan is passive; it won't submit forms."]},
 {s:"Triage every finding: real or false positive, then severity × exploitability × exposure. Write a triage record for the real ones and pick the top three.",ok:"A triage table with decisions, owners and verification steps.",h:["Card 2's template.","Informational findings can be accepted with a one-line reason."]},
 {s:"Fix the top three (for example CSP and security headers, cookie flags, information leaks) and add tests or checks so they stay fixed.",ok:"Code changes with tests asserting the headers or behaviour, all passing.",h:["Test the response headers on a GET of a normal page.","Start CSP in Report-Only if you're unsure what it will break."]},
 {s:"Rescan and compare before and after. Then run gosec and govulncheck too and add anything real to the triage table.",ok:"Before/after ZAP summaries showing the fixed items gone, and SAST/SCA results triaged.",h:["Keep both HTML reports.","govulncheck call stacks mean reachable."]},
 {s:"Run the evidence-collection script and the containment SQL from card 3 against your local stack, then write a blameless postmortem in docs/postmortems/ for a Log hunt incident using card 4's template.",ok:"An evidence folder with SHA256SUMS, working containment commands, and a complete postmortem with timeline, impact, contributing factors and typed action items.",h:["Use a Log hunt level's timestamps for the timeline.","Every action item: owner, date, prevent/detect/mitigate."]}
 ],
 accept:["Predictions vs actual ZAP findings.","A triage table with decisions for every real finding.","Top three fixed, with tests, and a clean rescan for them.","Evidence collection and containment commands tested.","A blameless postmortem with specific, owned action items."],
 stretch:"Run zap-full-scan.py (active) against a disposable local copy with test data, triage anything new, and compare what active scanning found versus your manual attack-surface lab."
},
boss:["Tabletop, AI off: an admin account is compromised at 02:00. Write your first hour, minute by minute.","Triage these and justify the order: a CVSS 7 flaw on the public login page listed on KEV, a CVSS 9 flaw in an internal admin tool behind VPN, and a missing security header.","Explain how a team finds an attacker who rotates IPs and accounts (the Log hunt scenario), as if presenting it at a blameless postmortem: timeline, contributing factors, actions."]
};
