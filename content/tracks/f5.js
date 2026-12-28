/* Lap: Working in a team: tickets, changes, handovers, incidents (f5). Shared foundation. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"f5",track:"core",name:"Working in a team: tickets, changes, handovers and incidents",
goal:"Turn repeated faults into problem records, make a production change with a plan and a rollback, hand work over between shifts without losing anything, and write a clear incident update and a blameless postmortem.",
res:[["Google SRE book: Postmortem culture","https://sre.google/sre-book/postmortem-culture/"],["Google SRE book: Managing incidents","https://sre.google/sre-book/managing-incidents/"],["Atlassian: post-incident review of the April 2022 outage","https://www.atlassian.com/engineering/post-incident-review-april-2022-outage"],["Atlassian incident handbook","https://www.atlassian.com/incident-management/handbook"],["GitLab: postmortem of the 31 January 2017 database outage","https://about.gitlab.com/blog/2017/02/10/postmortem-of-database-outage-of-january-31/"],["UK HSE: Piper Alpha public inquiry (Cullen report)","https://www.hse.gov.uk/offshore/piper-alpha-disaster-public-inquiry.htm"],["PagerDuty incident response documentation (open source)","https://response.pagerduty.com/"]],
work:"With your lead's OK, read the last two postmortems or incident reports your team wrote (or a public one from a company you admire). For each, note the timeline, the trigger, what made it worse, and the action items, and check whether the action items were done. Next time you make a production change, write a short change plan with a rollback step first, even if your team does not require one.",
cards:[
{id:"f5c1",hat:"p",t:"Tickets, problems and the queue",
 pred:"The helpdesk has closed the same 'VPN drops every afternoon' ticket 40 times this month, each time by asking the user to reconnect. What is missing, and what record would you open?",
 basics:`<p>Teams track work in a <b>ticketing system</b> (ServiceNow, Jira, Freshservice, GLPI). ITIL, the common vocabulary, separates four record types: an <b>incident</b> (something broke, restore it), a <b>service request</b> (something wanted, like access or a laptop), a <b>problem</b> (the unknown cause behind one or more incidents) and a <b>change</b> (a planned modification). Using the right type decides who works on it and how.</p>`,
 why:`<p><b>A generic scenario</b> (not a specific incident), extremely common in support teams: an office's VPN drops every afternoon. Each call is logged as a new incident and closed in five minutes with "reconnected, working". The metrics look great: fast resolution, high closure rate. Nobody links the tickets, so nobody notices 40 of them share a time window and a site. A month later the same office loses a client call during a demo, and only then does someone open a <b>problem</b>, find that a scheduled backup saturates the office's uplink at 15:00, and move it to the night.</p>
<p>Incidents restore service; problems remove causes. A team that only closes incidents keeps paying for the same fault.</p>`,
 how:`<p><b>Ticket lifecycle</b>: New, then Assigned (one named owner), In progress, Waiting (on the user, a vendor or another team, with the reason), Resolved (fix applied, user confirms), Closed. A ticket stuck in Waiting needs a follow-up date.</p>
<p><b>Link and spot patterns</b>: link duplicates to one parent; tag tickets by service, site and category so reports can show "VPN, Mumbai office, 40 tickets, mostly 15:00 to 16:00". Many tools can raise an alert when a category spikes.</p>
<p><b>Problem management</b>:</p>
<table><tbody>
<tr><td>Open a problem</td><td>When an incident repeats, has no known cause, or was severe.</td></tr>
<tr><td>Known error</td><td>Cause found but not yet fixed. Record the <b>workaround</b> so tier 1 applies it in one call.</td></tr>
<tr><td>Root cause and fix</td><td>Fix through a change request (card 2). Link all related incidents.</td></tr>
<tr><td>Close</td><td>Only when the incidents stop. Check the ticket counts after the fix.</td></tr>
</tbody></table>
<p><b>Engineering tickets</b> (bugs, tasks) need the same clarity: steps to reproduce, expected versus actual result, environment and version, evidence (logs, screenshots), and <b>acceptance criteria</b>: how anyone will know it is done.</p>
<p><b>The queue as a team</b>: pick up the oldest high-priority ticket, not the easiest one; never hold tickets you are not working; and reassign with a note saying what you already tried.</p>`,
 code:[{t:"A problem record template",src:`Problem:      PRB-0142  VPN disconnects for Mumbai office users, weekdays 15:00-16:00
Linked:       40 incidents (INC-8812 ... INC-9301), since 2026-11-24
Impact:       ~60 users lose VPN for 1-5 min daily; one client call dropped (INC-9290)
Evidence:     tickets cluster 15:00-16:00, Mumbai only; uplink graph at 95-100% 15:00-15:50
Workaround:   reconnect VPN; avoid large uploads 15:00-16:00 (KB-311)
Root cause:   nightly-style backup job scheduled at 15:00 IST saturates the 100 Mbps uplink
Fix:          CHG-2207 move job to 01:00 and cap its bandwidth at 40 Mbps
Verification: zero VPN incidents from Mumbai for 10 working days after CHG-2207
Owner:        network team (A. Rao)   Status: Known error -> Fix scheduled`,note:"The verification line says how you will know the problem is really gone, in numbers, before anyone closes it."},
 {t:"Find the pattern: count tickets from an export",src:`# tickets.csv exported from the ticket tool: id,opened,category,site,summary
awk -F, 'NR>1 {print $3 "," $4}' tickets.csv | sort | uniq -c | sort -rn | head
# by hour of day, for one category (opened like 2026-12-01T15:07:00)
awk -F, '$3=="VPN" {print substr($2,12,2)}' tickets.csv | sort | uniq -c`,note:"A spike in one category, at one site, at one time of day is the start of a problem record."}],
 breaks:[
 ["Same incident fixed again and again","No problem record; tickets not linked","Link duplicates; open a problem when an incident repeats; track the count after the fix"],
 ["Ticket sits for a week with no update","No owner, or Waiting with no follow-up date","One named owner per ticket; Waiting needs a reason and a date"],
 ["Work done twice by two people","Ticket not assigned before starting","Assign to yourself before you begin; announce in the team channel for urgent ones"],
 ["Bug ticket bounced back 'cannot reproduce'","Missing steps, version or evidence","Write steps, expected vs actual, environment, logs; reproduce it yourself first"],
 ["Great metrics, unhappy users","Measuring closure speed, not whether faults stop","Add repeat-incident counts and satisfaction surveys to the team's metrics"]],
 prod:`<p>Mature service desks report on top repeat categories every week and run problem reviews, often with the engineering teams who own the services. Knowledge-base articles for known errors let tier 1 close most tickets in one call. On engineering teams, the same discipline appears as linking bugs to incidents and tracking "escaped defects".</p>
<p>Ticket text can be read by users, auditors and future colleagues. Write facts, keep personal data to what is needed, and never paste passwords or secrets into a ticket.</p>`,
 apply:`<p>Take the lab's ticket export (or 20 tickets from your own life or work, made anonymous) and find the biggest repeat pattern with the awk commands. Write a problem record for it using the template, including a workaround, a suspected root cause and a numeric verification line.</p>`,
 quiz:[{q:"Twenty incidents this week share one symptom at one site. What should happen?",o:["Keep closing them quickly","Open a problem record, link the incidents, and look for the root cause","Ignore them; they are resolved","Delete the duplicates"],a:1,w:"Repeated incidents point to an underlying cause. A problem record makes someone responsible for removing it."},
  {q:"What is a 'known error'?",o:["A bug in the ticket tool","A problem whose cause is known, with a documented workaround, not yet fixed","An error the user made","A closed incident"],a:1,w:"It lets tier 1 apply the workaround fast while the permanent fix is scheduled."},
  {q:"Which bug ticket is most useful?",o:["Login broken","Login fails sometimes, please fix","Login returns 500 for users with an apostrophe in the email, v2.3.1, steps attached, expected 200","Users angry about login"],a:2,w:"It has a reproducible condition, version, steps and expected result."}],
 watch:"itil incident vs problem vs change management explained service desk"},

{id:"f5c2",hat:"p",t:"Change requests and rollbacks",
 pred:"You must run a script that deletes old data for 'about 30 customer apps' in production. List what you would put in the change plan before running it, and what you would do if the first batch goes wrong.",
 basics:`<p>A <b>change request</b> (CR) is a written plan for modifying a production system, reviewed before it happens. It says what will change, why, when, the risk, how you will test it worked, and how you will <b>roll back</b> (undo it) if it does not. ITIL names three kinds: <b>standard</b> (pre-approved, low risk, routine), <b>normal</b> (reviewed, sometimes by a change advisory board, CAB), and <b>emergency</b> (to fix an active incident, reviewed afterwards).</p>`,
 why:`<p><b>A real case: Atlassian, April 2022.</b> According to Atlassian's own post-incident review, a team was running a script to delete a legacy app's data from customer sites. Because of a communication gap, the script was given the IDs of the <b>entire customer sites</b> instead of the IDs of the app, and it ran in a mode that deleted permanently rather than recoverably. About 775 customers lost access to their Atlassian cloud products. Restoring them took up to 14 days for some, because the restore process had been designed for single sites, not hundreds at once.</p>
<p>Every safeguard in this card would have helped: a reviewed list of exactly what will be deleted, a small first batch with a check, a recoverable delete mode, and a tested rollback for that many sites. Atlassian's review lists improvements along those lines.</p>`,
 how:`<p><b>A change request, section by section:</b></p>
<table><tbody>
<tr><td><b>What and why</b></td><td>One paragraph a non-expert can follow, and the ticket or problem it solves.</td></tr>
<tr><td><b>Scope</b></td><td>Exact systems, items and counts ("deletes app data for 31 app IDs listed in the attached file", not "about 30 apps").</td></tr>
<tr><td><b>Risk and impact</b></td><td>What could go wrong, who would notice, worst case. Downtime expected?</td></tr>
<tr><td><b>Pre-checks</b></td><td>Backups verified, monitoring green, the list re-checked by a second person, dry-run output attached.</td></tr>
<tr><td><b>Steps</b></td><td>Numbered, copy-pasteable commands, in batches: 1 item, check; 5 items, check; then the rest.</td></tr>
<tr><td><b>Verification</b></td><td>How you prove success (a health check, a test login, a metric back to baseline).</td></tr>
<tr><td><b>Rollback</b></td><td>Exact steps to undo, how long they take, and the trigger ("if error rate passes 1% or any check fails, roll back").</td></tr>
<tr><td><b>Window and people</b></td><td>When (outside peak hours), who executes, who reviews, who is on call, how users are told.</td></tr>
</tbody></table>
<p><b>Rollback versus roll-forward</b>: rolling back restores the previous state; rolling forward ships a quick fix. Rollback is usually safer when it is tested. Some changes cannot be rolled back cleanly (a data deletion, a database schema change that drops a column), so they need a <b>restore plan</b> and much more care, or a design that makes them reversible (soft delete first, permanent delete days later).</p>
<p><b>Freeze periods</b>: many teams stop non-urgent changes during peak business times (sales events, month-end, holidays).</p>`,
 code:[{t:"A change request you can copy",src:`CR:          CHG-2207  Move Mumbai backup job to 01:00 and cap bandwidth at 40 Mbps
Why:         Fixes PRB-0142 (VPN drops 15:00-16:00, 40 incidents in a month)
Type:        Normal   Risk: Low   Downtime: none
Scope:       backup-agent on host bkp-mum-01 only; schedule and bandwidth settings
Pre-checks:  last backup succeeded (log attached); uplink graph baseline saved; config backed up to /root/backup-agent.conf.2026-12-23
Steps:       1. Edit schedule 15:00 -> 01:00   2. Set bandwidth_limit=40Mbit   3. Restart agent   4. Trigger a 1 GB test backup
Verify:      test backup completes; uplink peak during test under 45 Mbps; tonight's 01:00 run succeeds
Rollback:    restore backup-agent.conf from step 0, restart agent (2 min). Trigger: test backup fails or agent will not start
Window:      2026-12-24 18:30-19:00 IST   Executor: A. Rao   Reviewer: S. Iyer   Users told: not needed (no impact)`,note:"Every line can be checked by a reviewer. 'Rollback: restore config' is not enough; say exactly how and how long."},
 {t:"Reversible by design: deploy, check, roll back",src:`# keep the previous release, switch a symlink, check health, switch back if needed
cd /srv/app
ln -sfn releases/v413 current.new && mv -T current.new current   # atomic switch
sudo systemctl restart app
for i in $(seq 1 10); do curl -fs -o /dev/null http://localhost:8080/health || { echo "health failed"; FAIL=1; break; }; sleep 3; done
if [ "$FAIL" = "1" ]; then
  ln -sfn releases/v412 current.new && mv -T current.new current
  sudo systemctl restart app
  echo "ROLLED BACK to v412"
fi`,note:"Rollback is fast because the old release is still on disk and the switch is one atomic rename. Test the rollback path in staging before you need it."}],
 breaks:[
 ["Change deleted or broke far more than planned","Scope described loosely; input list never reviewed","Exact item list attached and checked by a second person; dry run output reviewed; small first batch"],
 ["Rollback did not work when needed","Rollback never tested, or the change was one-way","Test rollback in staging; for one-way changes, plan a restore and prefer soft deletes"],
 ["Users surprised by downtime","No communication in the plan","Add who is affected and how they are told; use a status page for customer-facing changes"],
 ["Change approved but nobody knew it ran","No record of execution","Log start, each step and finish in the CR; link the deploy marker on dashboards"],
 ["Emergency change caused a second incident","Rushed, no review, no verification","Even emergency changes get a quick second pair of eyes and a verification step; review fully afterwards"]],
 prod:`<p>Modern teams replace much of the CAB paperwork with automation: code review on every change, CI tests, deploys through pipelines, feature flags, canary releases (a small percentage of traffic first) and automatic rollback on error-rate alerts. The DORA research programme tracks "change failure rate" and "time to restore" as key delivery metrics. The goals stay the same as a written CR: a small blast radius, a known way back, and a record.</p>
<p>Infrastructure and network teams still often use formal change windows and CABs, because a router or firewall change can cut off the very tools you would use to fix it. Network engineers use features like Juniper's <code>commit confirmed</code>, which rolls a change back automatically unless you confirm it within a few minutes.</p>`,
 apply:`<p>Write a full change request for a change you might really make (rotate a certificate, upgrade a package on a server, change a firewall rule) using the template. Then find three weaknesses in it yourself, as a strict reviewer would, or ask a colleague, and fix them.</p>`,
 quiz:[{q:"What is the most important property of a rollback plan?",o:["It is long","It has been tested and has a clear trigger","It needs a CAB","It is written after the change"],a:1,w:"An untested rollback is a hope. The trigger decides when to use it without debate."},
  {q:"A change deletes data for '30 apps'. What should the scope section contain?",o:["About 30 apps","The exact list of IDs, checked by a second person, with a dry-run count","Nothing; trust the script","The script's source code only"],a:1,w:"Exact, reviewed inputs prevent the Atlassian-style error of deleting the wrong kind of object."},
  {q:"Why do many teams run destructive changes in small batches?",o:["It is faster","A mistake hits only the first batch, and checks between batches catch it","Policy requires it","It uses less memory"],a:1,w:"Batches limit the blast radius and give natural checkpoints."}],
 watch:"change management change request rollback plan itil cab explained"},

{id:"f5c3",hat:"p",t:"Handovers, shifts and on-call",
 pred:"You are ending a night shift. A server patch is half finished and one alert is still open. What must the morning shift know, and how do you make sure they actually know it?",
 basics:`<p>Many first jobs in IT are <b>shift-based</b>: SOC analysts, NOC engineers and helpdesk staff often work rotating shifts, and many sysadmins join an <b>on-call</b> rota (reachable out of hours for alerts). Work does not stop at the end of a shift, so it must be <b>handed over</b>: what is open, what is in progress, what is risky, and who owns what next.</p>`,
 why:`<p><b>A real case from industrial safety: Piper Alpha, North Sea, 6 July 1988.</b> 167 people died when the oil platform was destroyed by explosions and fire. The public inquiry led by Lord Cullen found that during the day shift a pressure safety valve had been removed from a condensate pump for maintenance and a blank cover fitted in its place, and the paperwork (the permit-to-work) did not effectively reach the night shift. When the other pump failed that evening, the night crew started the pump without knowing its valve was missing. Gas leaked and ignited. The inquiry criticised the permit-to-work system and shift handover practices, and its findings reshaped offshore safety regulation.</p>
<p>IT handovers rarely cost lives, but the failure is the same shape: work in an unsafe, half-finished state, and the next shift unaware of it. A half-applied firewall change or a disabled alert is a missing valve.</p>`,
 how:`<p><b>A handover note</b> covers, in this order:</p>
<table><tbody>
<tr><td><b>Unsafe or unusual states</b></td><td>Anything half done, disabled or temporary: "alerting for db-02 silenced until 08:00", "patch applied to web-1 and web-2, not web-3". First, because it is the most dangerous to miss.</td></tr>
<tr><td><b>Active incidents</b></td><td>Status, current hypothesis, next step, who is involved, when the next update is due.</td></tr>
<tr><td><b>Open tickets needing action</b></td><td>With owners and deadlines (SLA breach times).</td></tr>
<tr><td><b>Scheduled work</b></td><td>Changes in the next shift's window, maintenance by vendors.</td></tr>
<tr><td><b>Watch items</b></td><td>"Disk on log-01 at 82%, rising 2% per hour."</td></tr>
</tbody></table>
<p><b>Written and spoken</b>: write the note, then talk through it for a few minutes. The incoming person reads it back or asks questions. Written alone gets skimmed; spoken alone gets forgotten.</p>
<p><b>Runbooks</b> make shifts safer: a step-by-step page for a known alert ("disk above 90% on log servers: check, clean, escalate if"). A good runbook lets a tired person at 03:00 act correctly.</p>
<p><b>On-call basics</b>: acknowledge the page quickly (often within 5 to 15 minutes), assess impact, follow the runbook, escalate early if out of your depth, and write what you did in the ticket. Healthy rotas limit how often one person is paged and give time off after a bad night; Google's SRE book suggests a cap on incidents per shift so on-call stays sustainable.</p>`,
 code:[{t:"A shift handover note",src:`HANDOVER  NOC night -> day   2026-12-24 07:00 IST   From: P. Nair   To: K. Menon
UNSAFE/TEMPORARY
  - Kernel patch CHG-2214: web-1, web-2 done and healthy; web-3 NOT done (drained from LB, do not re-add until patched)
  - Alert 'db-02 replication lag' silenced until 08:00 for CHG-2214; re-check it is active at 08:00
ACTIVE INCIDENTS
  - INC-9402 (P3): intermittent 502 on /reports, ~1% of requests since 04:10. Hypothesis: web-3 drain shifted load. Next: check after web-3 returns. Update due 09:00
OPEN TICKETS
  - INC-9398 user VPN cert expired, waiting for user call-back 10:00 (SLA breach 12:00)
SCHEDULED
  - 11:00 ISP maintenance on backup link (no impact expected; primary unaffected)
WATCH
  - log-01 disk 82%, +2%/h; runbook RB-07 says clean at 90%
Talked through with K. Menon at 07:05; questions answered.`,note:"Unsafe and temporary states come first, in capitals, because they are the ones that hurt when missed."},
 {t:"A runbook entry (Markdown)",src:"# RB-07  Disk above 90% on log servers\n\n**Alert:** node_filesystem_avail_bytes below 10% on log-*\n**Impact:** log ingestion stops at 100%; security monitoring loses data\n\n1. Confirm: ssh log-01 'df -h /var/log; df -i /var/log'\n2. Find growth: sudo du -xh /var/log --max-depth=2 | sort -h | tail\n3. Safe to remove: rotated *.gz older than 7 days in /var/log/archive\n   sudo find /var/log/archive -name '*.gz' -mtime +7 -print -delete\n4. Never delete: active files in /var/log/ingest (truncate is not safe here)\n5. Still above 85%? Escalate to platform on-call with the du output.\n6. Note actions and before/after df in the ticket.",note:"Clear actions, a 'never do' line, and an escalation trigger. Written for someone who is tired and has never seen this alert."}],
 breaks:[
 ["Morning shift re-enabled something unsafe","Half-finished state not in the handover","Unsafe and temporary states first in every note; read it back verbally"],
 ["Silenced alert forgotten for days","Silence with no expiry or owner","Always set an expiry on silences; list every active silence in the handover"],
 ["Incident stalled across a shift change","No current hypothesis or next step written","Every active incident in the note has status, hypothesis, next step, owner and next update time"],
 ["On-call engineer froze at 03:00","No runbook, unclear escalation","Write runbooks for every paging alert; give a clear 'escalate if' line and contact list"],
 ["On-call burnout, people leave","Too many pages, many not actionable","Review every page weekly; delete or fix alerts nobody acts on; limit pages per shift"]],
 prod:`<p>SOCs and NOCs at managed service providers (MSSPs and MSPs) often run 24x7 with structured handovers at each shift change, sometimes recorded in the ticket tool itself. Alerting tools (Alertmanager, PagerDuty, Opsgenie) handle on-call rotas, escalation policies and silences with expiry times.</p>
<p>Good teams review their alerts regularly and treat a page that needed no action as a bug: either fix the alert or delete it. Fewer, better pages keep on-call sustainable and keep people paying attention to the ones that matter.</p>`,
 apply:`<p>At the end of the lab (or your next working day), write a handover note in the format above, as if a stranger takes over tomorrow. Then write one runbook entry for a fault you have fixed in this foundation (a full disk, a stuck print queue, a 502 from the proxy) with steps, a 'never do' line and an escalation trigger.</p>`,
 quiz:[{q:"What belongs first in a handover note?",o:["Tickets closed this shift","Unsafe, half-finished or temporary states","The weather","Team news"],a:1,w:"The items most dangerous to miss go first. Piper Alpha shows what happens when they are lost."},
  {q:"You silence a noisy alert during a change. What must you also do?",o:["Nothing","Set an expiry on the silence and list it in the handover","Delete the alert","Tell no one"],a:1,w:"Silences without expiry or a record are how real outages go unnoticed."},
  {q:"An on-call engineer is paged 30 times a night, mostly for alerts that need no action. What is the fix?",o:["Hire more people","Review and remove or fix non-actionable alerts","Turn off on-call","Ignore pages"],a:1,w:"Non-actionable pages cause fatigue and missed real alerts. Each page should need a human."}],
 watch:"shift handover best practices noc soc on call runbook"},

{id:"f5c4",hat:"p",t:"Incident updates and blameless postmortems",
 pred:"During an outage, a manager asks for an update every five minutes and the engineers keep stopping to answer. How would you organise the people and the updates so the fix goes faster?",
 basics:`<p>An <b>incident</b> is an unplanned interruption that needs coordinated work to fix. Teams give people clear <b>roles</b> so fixing and communicating do not get in each other's way. Afterwards they write a <b>postmortem</b> (also called a post-incident review): what happened, why, and what will change. <b>Blameless</b> means the review looks at systems and conditions, not at punishing the person who typed the command.</p>`,
 why:`<p><b>A real case: GitLab, 31 January 2017</b> (the same database deletion described in the Zero lap). During the recovery GitLab kept a public Google Doc of what it knew, live-streamed engineers working on the restore, and gave regular updates on social media. Afterwards it published a detailed postmortem that did not single out the engineer, and focused instead on why its backup and replication methods had all failed and nobody had noticed. Its improvement list included backup monitoring and regular restore testing.</p>
<p>Not every company should live-stream an outage, but the pattern is a good model: regular, honest updates during the incident, and a review afterwards that fixes the system. People who fear blame hide mistakes, and hidden mistakes become the next outage.</p>`,
 how:`<p><b>Incident roles</b> (from incident command systems, widely used in tech):</p>
<table><tbody>
<tr><td><b>Incident commander</b></td><td>Coordinates, decides, keeps the big picture. Does not debug.</td></tr>
<tr><td><b>Operations / responders</b></td><td>Investigate and fix.</td></tr>
<tr><td><b>Communications</b></td><td>Writes updates for users, managers and support on a fixed schedule, so nobody interrupts responders.</td></tr>
<tr><td><b>Scribe</b></td><td>Keeps the timeline (often the commander in small teams).</td></tr>
</tbody></table>
<p><b>An incident update</b>, every 15 to 30 minutes for a major incident even if nothing changed: what is affected (in user terms), current status, what we are doing, workaround if any, time of the next update. Say what you know; do not guess causes or promise fix times you cannot keep.</p>
<p><b>A blameless postmortem</b>:</p>
<table><tbody>
<tr><td>Summary</td><td>Three sentences: what, impact (users, duration, data), root cause.</td></tr>
<tr><td>Timeline</td><td>Timestamped facts from detection to resolution, including when each person learned what.</td></tr>
<tr><td>Contributing factors</td><td>Usually several: a missing guard rail, an alert that did not fire, an unclear runbook. Ask "why was that possible?" repeatedly, but note that real causes branch; a single chain of five whys can oversimplify.</td></tr>
<tr><td>What went well</td><td>So it is kept.</td></tr>
<tr><td>Action items</td><td>Specific, owned, with dates and ticket links. "Be more careful" is not an action item; "the delete tool refuses more than 10 items without a second approver" is.</td></tr>
</tbody></table>
<p>Write <b>"the command was run on the primary"</b>, not "Ravi ran the command on the primary". The question is why the system let a tired person at midnight make that mistake.</p>`,
 code:[{t:"Incident update template",src:`[UPDATE 3]  2026-12-24 14:45 IST   Incident INC-9420 (SEV-2)
Impact:     Checkout fails for about 40% of customers in India since 14:02. Browsing works.
Status:     Cause identified: a configuration change at 14:00. Rollback in progress.
Workaround: None for customers. Support: tell callers we are fixing it; no need to retry orders.
Next update: 15:15 IST or sooner if resolved.
Commander:  S. Iyer    Comms: P. Nair    Channel: #inc-9420`,note:"Plain words, user impact first, no blame, a promised next update time. The same format goes to the status page with internal names removed."},
 {t:"Blameless postmortem skeleton (Markdown)",src:"# Postmortem: INC-9420 checkout failures, 2026-12-24\n\n**Summary:** From 14:02 to 14:31 IST about 40% of checkout requests in India failed (HTTP 502). A configuration change pointed the app at the wrong database port. Rolled back at 14:29.\n\n**Impact:** ~1,900 failed checkouts; no data loss; 29 minutes.\n\n## Timeline (IST)\n- 14:00 config change CHG-2219 deployed by pipeline\n- 14:04 error-rate alert fired; on-call acknowledged 14:06\n- 14:12 incident declared, commander assigned\n- 14:19 config diff showed port 5432 -> 5433\n- 14:29 rollback complete; 14:31 error rate normal\n\n## Contributing factors\n- The config change was not covered by any automated test\n- The app started successfully even though it could not reach the database\n- Deploys go to all regions at once\n\n## What went well\n- Alert fired within 2 minutes; rollback took 10 minutes\n\n## Action items\n| Action | Owner | Due | Ticket |\n|---|---|---|---|\n| App fails health check if DB unreachable | backend | 2027-01-10 | ENG-512 |\n| Config changes deploy to one region first | platform | 2027-01-20 | ENG-513 |",note:"No names in the causes, numbers for impact, and action items that change the system, each with an owner and a date."}],
 breaks:[
 ["Engineers interrupted constantly for updates","No communications role or update schedule","Assign comms; publish updates on a fixed cadence in one channel"],
 ["Updates promised a fix time that slipped","Guessing under pressure","State what is known and the next update time, not a fix time you cannot control"],
 ["Postmortem blamed a person; same incident again","Blame stops people reporting and stops system fixes","Rewrite causes as conditions; ask what made the mistake possible and easy"],
 ["Action items never done","No owner, date or ticket","Each action has an owner, due date and linked ticket; review open actions monthly"],
 ["Postmortem written weeks later, details lost","No timeline captured during the incident","Scribe keeps the timeline live; draft the postmortem within a few working days"]],
 prod:`<p>Companies such as Google, Atlassian and PagerDuty publish their incident practices: severity levels (SEV-1 to SEV-4), named commanders, status pages, and blameless reviews for every major incident. Many publish customer-facing summaries too (Cloudflare, GitHub, AWS), which is why this course can use real cases.</p>
<p>For an entry-level engineer, two habits stand out in interviews: writing a calm, factual update under pressure, and turning a mistake into a postmortem with useful action items. Both are skills the practical exams in each track ask you to show.</p>`,
 apply:`<p>Using your troubleshooting log from the previous lap's lab (or the lab in this lap), write two incident updates (one early, one at resolution) and a full blameless postmortem using the skeleton. Ask a reviewer to check: is any sentence blaming a person, and is every action item specific, owned and dated?</p>`,
 quiz:[{q:"What does the incident commander mainly do?",o:["Debug the hardest part","Coordinate people and decisions and keep the overall picture","Write the code fix","Talk to the press"],a:1,w:"The commander frees responders to fix and makes decisions. Debugging would pull them out of that role."},
  {q:"Which is a good postmortem action item?",o:["Be more careful with production","Ravi must double-check next time","The delete tool requires a second approver for more than 10 items (owner: platform, due 10 Jan, ENG-520)","Have fewer incidents"],a:2,w:"Specific, owned, dated and tracked, and it changes the system rather than asking people to try harder."},
  {q:"Why are postmortems blameless?",o:["To protect managers","So people report mistakes openly and the team fixes the conditions that allowed them","Because nobody is ever responsible","It is a legal requirement"],a:1,w:"Blame makes people hide information. The system that allowed the mistake is what can be fixed."}],
 watch:"blameless postmortem incident commander incident communication sre"}
],
lab:{t:"Run a change, survive the incident, write it up",where:"~/pitstop-labs/core/f5",
 pred:"Before starting: your planned change has a hidden fault. How quickly do you expect to notice, and what will tell you first: the probe, the logs, or a user ticket?",
 setupNote:`<p>Docker Compose (8 GB RAM, about 1 GB disk). Services: <b>web</b> (nginx serving a small site, version v1, with config kept in a local Git repo at <code>./config</code>), <b>probe</b> (a container that requests three pages on web every 2 seconds and writes results to <code>./status/probe.log</code>; it also serves a simple status page at <code>http://localhost:8099</code>), and <b>tickets</b> (a folder <code>./tickets</code> with an export <code>tickets.csv</code> of 300 synthetic tickets containing one hidden repeat pattern). Templates for a change request, incident update, handover and postmortem are in <code>./templates</code>. <code>./deploy.sh VERSION</code> deploys a config version from the Git repo. The v2 change contains one fault drawn at random from a pool on each <code>./up.sh</code>.</p>`,
 setup:`cd ~/pitstop-labs/core/f5 && ./up.sh
tail -f status/probe.log      # leave this running in a second terminal
ls templates tickets`,
 steps:[
 {s:"Problem record: find the biggest repeat pattern in tickets/tickets.csv and write a problem record in ./work/problem.md using the card 1 template, with a numeric verification line.",ok:"problem.md names the pattern (category, site, time window) with counts; check.sh confirms you found the planted pattern.",h:["Count by category and site, then by hour, with awk, sort and uniq -c.","The verification line should say what count, over what period, proves the fix."]},
 {s:"Change request: the v2 config (in ./config, branch v2) fixes the problem. Write ./work/change.md using the template: exact scope (git diff v1 v2), pre-checks, numbered steps, verification, rollback with a trigger, and a window. Review it a day later as if someone else wrote it, or ask a friend, and fix the weaknesses found.",ok:"change.md has every section filled, includes the diff summary, and a rollback with a measurable trigger.",h:["<code>git -C config diff v1 v2</code>.","A trigger like 'any probe failure for more than 10 seconds' is measurable."]},
 {s:"Execute: run the pre-checks, deploy v2 with ./deploy.sh v2, verify using the probe. When the hidden fault appears, roll back per your plan and record times. Post incident updates in ./work/updates.md at detection and at recovery.",ok:"probe.log shows the failure and recovery; web is back on v1 (or on a fixed v2); updates.md has at least two updates in the template format.",h:["Watch the probe log for non-200 codes right after deploy.","Do not debug first: your plan says roll back on the trigger.","Record the exact times from probe.log in your updates."]},
 {s:"Fix forward: find the fault in v2 using the troubleshooting method (log it), fix it in a new commit on a branch v2-fixed, and deploy it as a normal change with an updated change request.",ok:"web serves v2-fixed with no probe failures for 2 minutes; your change.md has an addendum for the fix.",h:["<code>docker compose logs web</code> and <code>nginx -t</code> inside the container.","Diff v2 against v1 again: the fault is in that diff."]},
 {s:"Write up: a handover note for the next shift (./work/handover.md) and a blameless postmortem (./work/postmortem.md) with timeline, contributing factors, what went well, and owned, dated action items. Then run ./check.sh.",ok:"Both files follow the templates, the postmortem names no person as a cause, and ./check.sh shows PASS for every step.",h:["Take timeline times from probe.log and your updates.","At least one action item should stop the same class of fault (for example a config test before deploy)."]}
 ],
 accept:["problem.md, change.md, updates.md, handover.md and postmortem.md in ./work, and ./check.sh passing.","A reviewer's comments on your change request and how you addressed them.","A postmortem another engineer could read without context and understand what happened and what will change."],
 stretch:"Run the lab as a team of three with roles (commander, responder, comms): one person deploys, one watches the probe, one writes updates every 2 minutes. Swap roles and repeat with a new random fault, then compare the two postmortems.",
 done:"Paste ./check.sh output, your rollback trigger, and your postmortem's action items."},
boss:["Explain the difference between an incident, a problem and a change, and walk through how a repeated incident becomes a problem record and then a change.","List the sections of a good change request and explain, using the Atlassian 2022 case, which sections would have limited the damage.","Write, from memory, the structure of an incident update and of a blameless postmortem, and explain why postmortems avoid naming people as causes."]
});
