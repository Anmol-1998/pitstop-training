/* Lap: Troubleshooting method (f4). Shared foundation. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"f4",track:"core",name:"Troubleshooting method",
goal:"Fix unfamiliar faults with a repeatable method: define the symptom, ask what changed, form hypotheses, test one change at a time, and keep a written log that someone else can follow.",
res:[["Brendan Gregg: the USE method","https://www.brendangregg.com/usemethod.html"],["Cloudflare: details of the 2 July 2019 outage","https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/"],["GitHub: October 21 post-incident analysis (2018)","https://github.blog/2018-10-30-oct21-post-incident-analysis/"],["Google SRE book: Effective troubleshooting","https://sre.google/sre-book/effective-troubleshooting/"],["Julia Evans: debugging zines and posts","https://jvns.ca/#debugging"],["Arch Wiki: general troubleshooting","https://wiki.archlinux.org/title/General_troubleshooting"],["Videos: structured troubleshooting methodology","https://www.youtube.com/results?search_query=it+troubleshooting+methodology+comptia+steps"]],
work:"For the next problem you investigate at work (a failing test, a slow page, a broken build), keep a written troubleshooting log from the first minute: symptom, what changed, each hypothesis, each test and its result. With your lead's OK, share it in the ticket or PR. Compare how long it took with a similar problem you solved without a log.",
cards:[
{id:"f4c1",hat:"p",t:"Define the symptom and ask what changed",
 pred:"At 14:00 users report 'the website is down'. What five questions do you answer before touching anything, and which one usually finds the cause fastest?",
 basics:`<p><b>Troubleshooting</b> is finding why something does not work, using evidence instead of guesses. It starts before any fix: write down exactly what is wrong (the <b>symptom</b>), who and what is affected (the <b>scope</b>), when it started, and <b>what changed</b> just before. Most faults in working systems follow a change: a deploy, an update, a config edit, a new cable, an expired certificate.</p>`,
 why:`<p><b>A real case: Cloudflare, 2 July 2019.</b> At 13:42 UTC, Cloudflare's network started returning 502 errors for sites it protected, worldwide. Its public write-up explains that a new firewall (WAF) rule had just been deployed to every server at once. The rule contained a regular expression that backtracked badly and pushed CPU on the machines serving HTTP traffic to 100%. Engineers saw a global CPU spike and, because they knew what had just changed, disabled the WAF everywhere with a global kill switch. Traffic recovered about 27 minutes after the start.</p>
<p>The fix was not clever debugging of the regex. It was answering "what changed?" quickly and having a way to undo it. The detailed root cause came later, once users were working again.</p>`,
 how:`<p><b>Write a one-line problem statement</b> before acting: who, what, where, since when, how often. "Checkout returns HTTP 502 for all users in India since 14:02, every request" is workable. "Site broken" is not.</p>
<table><tbody>
<tr><td><b>What exactly?</b></td><td>The exact error text, code or screenshot. 'Slow' needs a number: 8 seconds instead of 300 ms.</td></tr>
<tr><td><b>Scope</b></td><td>Everyone or one user? One site, region, browser, device? All requests or some? Scope points at the shared component.</td></tr>
<tr><td><b>When</b></td><td>Exact start time. Match it against deploys, cron jobs, certificate expiry, traffic peaks.</td></tr>
<tr><td><b>What changed</b></td><td>Deploys, config changes, updates, new hardware, a vendor's status page. Ask: "what is different from yesterday, when it worked?"</td></tr>
<tr><td><b>Reproduce</b></td><td>Can you see it yourself? A fault you can trigger on demand is half solved.</td></tr>
</tbody></table>
<p><b>Is/is-not comparison</b> (from the Kepner-Tregoe method): list where the problem <b>is</b> and where it <b>could be but is not</b>. "Fails on Wi-Fi, works on the phone hotspot" or "fails on server 3, works on 1 and 2" narrows the search more than any amount of reading.</p>
<p><b>Mitigate first, diagnose second</b> when users are hurting: roll back the change, fail over, or switch the feature off. Keep evidence (logs, a copy of the bad config) so you can still find the root cause afterwards.</p>`,
 code:[{t:"What changed on this Linux box recently? (read-only)",src:`last -x | head -20                                  # reboots, shutdowns, logins
journalctl --since "-2 hours" -p warning --no-pager | tail -50
grep -E " (install|upgrade|remove) " /var/log/dpkg.log | tail -20   # package changes (Debian/Ubuntu)
find /etc -newermt "-1 day" -type f 2>/dev/null     # config files edited in the last day
systemctl list-units --state=failed                 # services that failed
docker ps --format "table {{.Names}}\\t{{.Image}}\\t{{.Status}}"   # containers recently restarted?
git -C /srv/app log --since="1 day ago" --oneline   # code deployed from a repo
echo | openssl s_client -connect example.com:443 2>/dev/null | openssl x509 -noout -enddate   # cert expiry`,note:"Start time plus this list answers 'what changed' in a few minutes on most machines."},
 {t:"Pin down the symptom with numbers",src:`# Is it every request or some? Measure, do not guess:
for i in $(seq 1 20); do
  curl -s -o /dev/null -m 10 -w "%{http_code} %{time_total}\\n" https://example.com/
done | sort | uniq -c
# Does it differ by path? By server behind the load balancer?
curl -s -o /dev/null -w "%{http_code} %{remote_ip}\\n" https://example.com/checkout`,note:"'18 of 20 return 200 in 0.3 s, 2 return 502' is a very different problem from '20 of 20 time out'."}],
 breaks:[
 ["Hours spent on the wrong component","Symptom never written down precisely; vague 'it is broken'","Write the one-line problem statement first; get the exact error and time"],
 ["Fix 'worked' but the problem returns","Fixed a symptom, not the cause; or the change was coincidence","Confirm with evidence that the cause explains the symptom; watch it for a while after the fix"],
 ["Cannot reproduce the user's problem","Different scope: their network, account, device or data","Collect is/is-not facts; ask for exact steps, time and a screenshot; try as their role"],
 ["'Nothing changed', yet it broke","Changes happen without a ticket: auto-updates, certificate expiry, data growth, a vendor","Check package logs, cert dates, disk growth, vendor status pages, scheduled jobs"],
 ["Users down for an hour while the team debugged","Diagnosing before mitigating","Roll back or fail over first when the change is known; keep evidence; investigate after"]],
 prod:`<p>Production teams make "what changed" fast to answer: every deploy and config change is recorded with a time (deploy markers on dashboards, a change calendar, Git history), so the first question in an incident is answered by looking, not asking around. Feature flags and one-click rollbacks make "mitigate first" cheap.</p>
<p>Incident channels usually open with a pinned problem statement and a start time, updated as scope becomes clear. The next lap shows how teams write those updates.</p>`,
 apply:`<p>Pick a problem you hit recently (at work or on your own PC). Write the one-line problem statement, an is/is-not table with at least four rows, and the list of what changed in the 24 hours before. Did the table point at the real cause?</p>`,
 quiz:[{q:"A web app starts failing at 14:02. A deploy went out at 14:00. Users are blocked. What is the best first action?",o:["Read the new code line by line","Roll back the deploy, keep logs, then investigate","Restart every server","Wait to see if it recovers"],a:1,w:"When a recent change is the likely cause and users are hurting, mitigate first by undoing it. Diagnose with the evidence afterwards."},
  {q:"Which problem statement is most useful?",o:["Email is broken","Some people say email is weird","Outlook on 12 laptops on floor 3 cannot send since 09:15; webmail works","Users are angry about email"],a:2,w:"It gives scope, time, and an is/is-not contrast (desktop client fails, webmail works)."},
  {q:"A fault appears only on server 3 of 3 behind a load balancer. What does the is/is-not comparison suggest?",o:["The database is down","Something differs on server 3: config, version, disk or hardware","DNS is broken","Users are wrong"],a:1,w:"Shared components would affect all three. Compare server 3 with a working one."}],
 watch:"troubleshooting methodology define problem what changed is is not analysis"},

{id:"f4c2",hat:"p",t:"Hypotheses, evidence and ruling things out",
 pred:"A home PC's wired network chip has frozen three times in a week. Turning off PCIe power saving did not stop it. What does that failed fix tell you, and what would you test next?",
 basics:`<p>A <b>hypothesis</b> is a specific, testable guess: "the cable has a damaged pair", not "something with the network". For each one, decide <b>what evidence would prove it wrong</b> before you test. Good troubleshooters try to disprove their favourite idea, because evidence that rules something out is as valuable as evidence that confirms it.</p>`,
 why:`<p><b>A real case, from a real home desktop PC</b>, also used in the networking track. A desktop's wired Ethernet (a Realtek chip, driver r8169) froze three times. The kernel log showed the chip stopped transmitting (<code>NETDEV WATCHDOG ... transmit queue 0 timed out</code>), the kernel tried to reset the PCI bus for about a minute, then gave up (<code>Can't reset secondary PCI bus, detach NIC</code>). Other evidence in the log: the link only ever negotiated <b>100 Mbps</b> on a gigabit chip, ran <b>half duplex</b> on one day, and flapped Down/Up about <b>25 times</b> before the last freeze.</p>
<p>First hypothesis: PCIe power saving (ASPM) was hanging the chip. Test: turn it off. Result: it froze again, so that hypothesis was weakened. That is progress, not failure. The remaining candidates are the cable, the router port, duplex negotiation, the driver and firmware, and the chip itself, and the 100 Mbps and flapping evidence points at the physical layer first. You will rank and plan these tests in the lab.</p>`,
 how:`<p><b>List hypotheses, then rank them</b> by two things: how likely the evidence makes them, and how cheap they are to test. Test cheap and likely first. Swapping a cable costs one minute; replacing a motherboard costs a day.</p>
<table><tbody>
<tr><td><b>Hypothesis</b></td><td><b>Supporting evidence</b></td><td><b>Test, and what would disprove it</b></td><td><b>Cost</b></td></tr>
<tr><td>Bad cable</td><td>100 Mbps only, flapping</td><td>New Cat5e/Cat6 cable; disproved if still 100 Mbps and flapping</td><td>1 min</td></tr>
<tr><td>Router port</td><td>Same as above</td><td>Another port, then the same cable on another device</td><td>2 min</td></tr>
<tr><td>Driver/firmware</td><td>Watchdog hang</td><td>Newer kernel or vendor driver; disproved if it hangs on known-good cable and port</td><td>30 min</td></tr>
<tr><td>Chip failing</td><td>Hangs, PCI reset fails</td><td>USB Ethernet adapter on the same cable and port; if stable, the onboard chip is the fault</td><td>cheap adapter</td></tr>
</tbody></table>
<p><b>Split the system in half</b> (binary search): pick a test that divides the possible fault locations into two groups. "Ping the gateway" splits "my PC to router" from "router to internet". Each test halves the search, so 16 suspects need only about 4 good tests.</p>
<p><b>Compare with known-good</b>: a working machine, a working config, last week's version. <code>diff</code> the two. Differences are your hypothesis list.</p>
<p><b>Correlation is not cause</b>: "it broke after the update" is a lead, not proof. The cause must explain all the evidence (here: the speed, the duplex, the flaps and the hangs), not just one piece.</p>`,
 code:[{t:"Turn evidence into numbers: the NIC case commands",src:`# negotiated speed and duplex, every time the link came up
journalctl _TRANSPORT=kernel --since "-14 days" -o short-iso --no-pager | grep "Link is Up"
# flaps per day
journalctl _TRANSPORT=kernel --since "-14 days" -o short-iso --no-pager | grep "Link is Down" | cut -c1-10 | uniq -c
# freezes (watchdog) and detaches
journalctl _TRANSPORT=kernel --since "-14 days" --no-pager | grep -E "WATCHDOG|detach NIC"
# is ASPM really off now?
cat /sys/module/pcie_aspm/parameters/policy; grep -o "pcie_aspm=[a-z]*" /proc/cmdline
sudo ethtool enp3s0 | grep -E "Speed|Duplex|Auto-negotiation"`,note:"Each line turns a vague impression ('it drops sometimes') into a count you can compare before and after a change."},
 {t:"Compare a broken system with a known-good one",src:`diff <(ssh web1 "sort /etc/nginx/nginx.conf") <(ssh web3 "sort /etc/nginx/nginx.conf")
diff <(ssh web1 "dpkg -l | awk '/^ii/{print \\$2, \\$3}'") <(ssh web3 "dpkg -l | awk '/^ii/{print \\$2, \\$3}'")
diff <(docker inspect app-good --format "{{json .Config.Env}}" | tr , "\\n") <(docker inspect app-bad --format "{{json .Config.Env}}" | tr , "\\n")`,note:"Process substitution <code>&lt;(...)</code> lets diff compare command outputs directly. Every line diff prints is a candidate hypothesis."}],
 breaks:[
 ["Team argues about the cause for hours","Hypotheses not written down, no agreed test","List hypotheses with evidence for and against; agree what result would disprove each; run the cheapest test"],
 ["Kept trying the same idea in slightly different ways","Confirmation bias: testing only to prove the favourite","Ask 'what would I expect to see if I am wrong?' and look for that"],
 ["Cause found, but it does not explain everything","Two problems at once, or the wrong cause","Check the cause against every symptom; leftover evidence means keep going"],
 ["Expensive part replaced, fault remains","Skipped cheap tests (cable, port, known-good swap)","Rank by likelihood and cost; swap known-good parts before ordering new ones"],
 ["Fault vanished on its own, no cause found","Intermittent fault; not enough evidence captured","Add logging or monitoring now, write down what you know, and set a trigger to capture evidence next time"]],
 prod:`<p>Google's SRE book describes troubleshooting as repeated hypothesis testing, and warns about classic traps: chasing symptoms that are not relevant, misreading what metrics mean, and assuming correlation is causation. Good incident channels keep a visible list of current hypotheses and who is testing which, so effort is not duplicated.</p>
<p>For intermittent hardware faults, real teams change one component at a time and then wait long enough to be sure: if the fault came every two days, a fix is not proven by one quiet afternoon.</p>`,
 apply:`<p>Using the NIC case evidence above, write a ranked hypothesis table for the next three tests (cable, port, driver, adapter, duplex settings), with for each: supporting evidence, the test, the result that would disprove it, and the cost. Say how long you would wait after each change before calling it fixed, and why.</p>`,
 quiz:[{q:"You turned off PCIe power saving and the network chip froze again. What is the right conclusion?",o:["Troubleshooting failed","Power saving is unlikely to be the main cause; move to the next hypothesis","Turn it back on and try again","The chip is definitely dead"],a:1,w:"A failed test rules something out. That narrows the search."},
  {q:"Five hypotheses: which do you test first?",o:["The most interesting one","The one that is both likely and cheap to test","The most expensive one","All at once"],a:1,w:"Ranking by likelihood and cost finds the fault fastest and spends the least."},
  {q:"Why compare a broken server with a working one?",o:["To copy the working one blindly","Differences between them are a short list of likely causes","It is required by policy","It speeds up the server"],a:1,w:"If they should be identical, every difference is a candidate hypothesis."}],
 watch:"hypothesis driven debugging binary search troubleshooting technique"},

{id:"f4c3",hat:"p",t:"One change at a time, and the written log",
 pred:"You change three settings at once and the problem goes away. Why is that a bad outcome, even though it 'works'?",
 basics:`<p>Change <b>one thing</b>, test, record the result, and undo it if it did not help, before changing the next. And write everything down as you go in a <b>troubleshooting log</b>: time, what you checked, what you saw, what you changed. The log is your memory under stress, the evidence for your conclusion, and the start of the postmortem.</p>`,
 why:`<p><b>A generic scenario</b> (not a specific incident), but one every support and ops team has lived. A service is slow. An engineer raises the connection pool size, restarts the database, clears a cache and upgrades a library in one go. It gets faster. A week later it is slow again, and nobody knows which of the four changes helped, which did nothing, and whether the library upgrade quietly broke something else. The team has to start from zero, now with four extra variables.</p>
<p>Compare the home NIC case in card 2: because power saving was changed alone, its failure to help was clear evidence. Changing it together with the cable would have taught nothing.</p>`,
 how:`<p><b>The loop</b>:</p>
<table><tbody>
<tr><td>1. Record baseline</td><td>Measure the symptom before touching anything (error rate, latency, link speed, flaps per day).</td></tr>
<tr><td>2. Predict</td><td>Write what you expect this change to do, and what result means 'no'.</td></tr>
<tr><td>3. Change one thing</td><td>Note exactly what, with the old value, so you can undo it.</td></tr>
<tr><td>4. Measure again</td><td>Same measurement, same conditions, for long enough. An intermittent fault needs a longer wait.</td></tr>
<tr><td>5. Keep or revert</td><td>If it did not help, put it back. Leftover changes become tomorrow's mystery.</td></tr>
</tbody></table>
<p><b>The written log</b>, a plain text or Markdown file with timestamps:</p>
<pre>14:05 SYMPTOM checkout 502 for all users since 14:02 (curl 20/20 fail)
14:07 CHANGED? deploy v412 at 14:00 (CI log)
14:08 HYPOTHESIS v412 broke the app. Predict: app logs show errors from 14:00
14:10 EVIDENCE app log: "connection refused db:5433" from 14:00:12
14:12 HYPOTHESIS wrong DB port in v412 config. Predict: config diff shows 5432 -> 5433
14:13 EVIDENCE confirmed in diff
14:14 ACTION rolled back to v411. 14:16 curl 20/20 OK
14:20 NEXT fix config in v413, add a startup check for DB connectivity</pre>
<p>Record <b>commands and their output</b>, not just conclusions. "Checked DNS, fine" is weaker than the actual <code>dig</code> output with a time. Tools like <code>script</code> (records a whole terminal session) and shell history with timestamps help.</p>
<p><b>Time box</b> each line of enquiry (for example 30 minutes). When it runs out, write what you know and decide: keep going, escalate, or switch hypotheses. Escalating with a good log saves the next person an hour.</p>`,
 code:[{t:"Record your session and timestamp your history",src:`export HISTTIMEFORMAT="%F %T  "          # history shows when each command ran
script -q -a ~/incident-$(date +%F).log  # records everything in this terminal until 'exit'
# ... work ...
exit
# make a log entry quickly from the shell:
note() { echo "$(date +%H:%M) $*" >> ~/incident-notes.md; }
note "HYPOTHESIS cable damaged. Predict: new cable negotiates 1000Mb/s Full"
note "RESULT new cable: 1000Mb/s Full, no flaps in 2 h. Keep change, watch 48 h"`,note:"The note function is a tiny habit that makes logging cheap enough to do under pressure."},
 {t:"Make every change reversible",src:`sudo cp -a /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak-$(date +%F-%H%M)   # backup first
sudo nano /etc/nginx/nginx.conf
sudo nginx -t && sudo systemctl reload nginx     # test config before applying
# didn't help? put it back exactly:
sudo cp -a /etc/nginx/nginx.conf.bak-2026-12-23-1405 /etc/nginx/nginx.conf && sudo systemctl reload nginx
# better still: keep /etc in Git (etckeeper) and see every change with git diff`,note:"<code>nginx -t</code>, <code>sshd -t</code>, <code>named-checkconf</code> and <code>visudo -c</code> validate a config before you apply it."}],
 breaks:[
 ["Problem gone, nobody knows why","Several changes made together","Revert all, re-apply one at a time with a measurement after each"],
 ["New problem appears days later","An unhelpful change was left in place","Revert every change that did not help; record final state in the log"],
 ["Can't explain to the lead what was tried","No written log","Keep a timestamped log from minute one; include commands and outputs"],
 ["'Fixed' intermittent fault returns","Not measured long enough after the change","Wait several times the usual gap between failures before declaring a fix"],
 ["Stuck for hours on one idea","No time box","Set a time box; when it ends, write the state and escalate or switch"]],
 prod:`<p>In incidents, many teams assign a <b>scribe</b> whose job is the timeline, so the people fixing things do not have to remember. Chat-based incident tools (PagerDuty, incident.io, FireHydrant, or just a Slack channel) timestamp every message, and the log becomes the postmortem's timeline.</p>
<p>In regulated environments (banks, healthcare), a change log is required: every production change needs a record of what, who, when and why, even during an emergency. Good habits during practice make that automatic.</p>`,
 apply:`<p>In the lab, keep a log for the whole session in the format above. Every change must have a prediction before it and a result after it, and anything that did not help must be reverted and marked as such. Hand your log to someone else, or read it yourself two days later: could they reproduce your fix from it alone.</p>`,
 quiz:[{q:"You changed one setting and the fault did not change. What next?",o:["Leave it and change another","Revert it, record the result, then test the next hypothesis","Change three more at once","Restart everything"],a:1,w:"Leftover changes add new variables. Revert, record, move on."},
  {q:"What makes a troubleshooting log entry strong evidence?",o:["A summary like 'DNS OK'","The time, the exact command and its actual output","A guess about the cause","The engineer's opinion"],a:1,w:"Raw output with a timestamp can be checked by someone else later."},
  {q:"A fault used to occur about every two days. After your change, it has been fine for three hours. Is it fixed?",o:["Yes","Not yet proven: watch for several times the usual interval","Yes, if the user is happy","No, it never is"],a:1,w:"Intermittent faults need a waiting period longer than the normal gap before you can call the fix proven."}],
 watch:"troubleshooting log change one variable at a time incident timeline"},

{id:"f4c4",hat:"p",t:"Work the stack: layers up, resources, outside in",
 pred:"A database outage lasted 24 hours, but the network problem that started it lasted under a minute. How can a cause be so much shorter than its effect?",
 basics:`<p>Systems are stacks: hardware, operating system, network, services, application. Three standard walks keep you from jumping around: <b>bottom-up</b> through network layers (from the cable to the application; the networking lap l12 goes deep on this), the <b>USE method</b> for a machine's resources, and <b>outside-in</b> for a service (from what the user sees, inward through each hop).</p>`,
 why:`<p><b>A real case: GitHub, 21 October 2018.</b> GitHub's post-incident analysis says routine maintenance on network equipment caused <b>43 seconds</b> of lost connectivity between its US East Coast network hub and its main East Coast data centre. In that window, its automated database failover promoted database servers on the West Coast to be primaries. When the network came back, some writes existed only in the East and some only in the West, and the West Coast primaries also added cross-country latency for the applications. GitHub ran in a degraded state for about <b>24 hours and 11 minutes</b> while it restored and reconciled data.</p>
<p>The symptoms users saw (stale data, delayed webhooks, slow pages) were far from the cause (a short network partition) and the amplifier (automatic failover). Walking the stack, layer by layer and hop by hop, is how you connect a symptom to a cause that small.</p>`,
 how:`<p><b>Bottom-up for networks</b> (detail in l12): link, address, route, gateway, internet, DNS, application. Stop at the first failure.</p>
<p><b>USE method for a machine</b> (Brendan Gregg): for every resource, check <b>U</b>tilisation (how busy), <b>S</b>aturation (how much work is queued) and <b>E</b>rrors.</p>
<table><tbody>
<tr><td><b>CPU</b></td><td>U: <code>mpstat -P ALL 1</code>, <code>top</code>. S: load average above core count, run queue in <code>vmstat 1</code> (column r). E: rare; check <code>journalctl -k</code> for MCE.</td></tr>
<tr><td><b>Memory</b></td><td>U: <code>free -h</code>. S: swapping (<code>vmstat 1</code> si/so), OOM kills (<code>journalctl -k | grep -i oom</code>). E: EDAC/MCE lines.</td></tr>
<tr><td><b>Disk</b></td><td>U: <code>iostat -xz 1</code> %util; space with <code>df -h</code> and inodes with <code>df -i</code>. S: aqu-sz and await rising. E: I/O errors in the kernel log, SMART.</td></tr>
<tr><td><b>Network</b></td><td>U: <code>sar -n DEV 1</code> versus link speed. S: drops, retransmits (<code>nstat | grep -i retrans</code>). E: <code>ip -s link</code> errors.</td></tr>
</tbody></table>
<p><b>Outside-in for a service</b>: start at the user's view (status code, time), then each hop inward: DNS, CDN or load balancer, reverse proxy, application, its dependencies (database, cache, other APIs). At each hop, ask "does a request arrive here, and does a good response leave?" Logs and timings at each hop answer it. The first hop where good input produces bad output contains the fault.</p>
<p><b>Know when to escalate</b>: when the evidence points into a component you do not own or cannot access (the ISP, a vendor, another team's service), hand over with your log and the exact boundary where it fails.</p>`,
 code:[{t:"USE checklist in sixty seconds (Linux, read-only)",src:`uptime                         # load averages versus core count (nproc)
dmesg -T | tail -20            # recent kernel errors: OOM, disk, NIC
vmstat 1 5                     # r = run queue, si/so = swapping, wa = waiting on disk
mpstat -P ALL 1 3              # per-CPU utilisation (package sysstat)
iostat -xz 1 3                 # disk %util, await, queue size
free -h; df -h; df -i          # memory, disk space, inodes
sar -n DEV 1 3                 # network throughput per interface
ss -s; nstat -az | grep -iE "retrans|drop" | head
top -b -n 1 | head -15         # who is using it all`,note:"Adapted from the well-known 'Linux performance analysis in 60 seconds' checklist from Netflix's performance team. Run it before forming a hypothesis about a slow machine."},
 {t:"Outside-in: time each hop of a request",src:`curl -s -o /dev/null -w "dns %{time_namelookup} connect %{time_connect} tls %{time_appconnect} ttfb %{time_starttransfer} total %{time_total} code %{http_code}\\n" https://app.lab/checkout
curl -s -o /dev/null -w "%{http_code} %{time_total}\\n" http://proxy:80/checkout     # skip DNS and TLS
curl -s -o /dev/null -w "%{http_code} %{time_total}\\n" http://app:8080/checkout     # skip the proxy
docker compose exec app sh -c "nc -zv db 5432"                                   # can the app reach its DB?
docker compose logs --since 10m proxy app | grep -E " 5[0-9]{2} |ERROR|refused|timeout"`,note:"If the proxy returns 502 but the app answers 200 directly, the fault is between them (wrong upstream port, name, or network), not in the app."}],
 breaks:[
 ["Jumping between layers, no progress","No order to the search","Pick one walk (bottom-up, USE, outside-in) and finish it before guessing"],
 ["Machine slow but CPU only 30%","Saturation elsewhere: disk queue, swapping, or one busy core","USE across every resource: <code>vmstat</code> wa and si/so, <code>iostat</code> await, <code>mpstat</code> per core"],
 ["Disk shows free space but writes fail","Out of inodes (many tiny files)","<code>df -i</code> at 100%; find the directory with millions of files and clean it"],
 ["502 from proxy, app seems fine","Proxy cannot reach the app: wrong upstream, port or network","Test each hop directly with curl; read the proxy error log for the upstream address"],
 ["Short network blip, long outage","Automation (failover, retries) amplified a small fault","Timeline every automatic action after the blip; look for failover, retry storms, cache stampedes"]],
 prod:`<p>Observability tools exist to make these walks fast: metrics dashboards organised by USE or by the RED method for services (Rate, Errors, Duration), distributed tracing (OpenTelemetry, Jaeger) that shows each hop's timing in one request, and centralised logs. The method is the same as with the command line; the tools just answer each question in seconds.</p>
<p>The GitHub case also shows a design lesson teams took to heart: automatic failover is powerful but must be designed for partitions, because a decision taken in 43 seconds may take a day to undo.</p>`,
 apply:`<p>On your own machine, run the 60-second USE checklist while it is idle and again while it is busy (a big build, a video export, or <code>stress-ng --cpu 4 --timeout 60</code>). Write which resource saturated first and which numbers show it.</p>`,
 quiz:[{q:"A server feels slow. CPU is 25%, but vmstat shows high wa and iostat shows await of 200 ms. Where is the bottleneck?",o:["CPU","Disk I/O","Network","DNS"],a:1,w:"Processes are waiting on disk. Utilisation of the CPU is low because it is idle waiting for I/O."},
  {q:"The proxy returns 502, but curl to the app directly returns 200. Where is the fault most likely?",o:["The app code","The link between proxy and app: upstream address, port or network","The user's browser","The database"],a:1,w:"Outside-in: good response from the app, bad from the proxy, so the problem is at that hop."},
  {q:"In the GitHub 2018 case, what turned a 43-second network problem into a day-long incident?",o:["A disk failure","Automatic database failover across coasts during the partition","A DNS typo","A DDoS attack"],a:1,w:"The failover moved primaries during the blip, leaving writes split between data centres that took hours to reconcile."}],
 watch:"use method brendan gregg linux performance analysis 60 seconds"}
],
lab:{t:"Planted faults: fix a three-tier service with a written log",where:"~/pitstop-labs/core/f4",
 pred:"Before starting: the service returns errors through a proxy, an app and a database. Which hop will you check first, and what would make you move on from it?",
 setupNote:`<p>Docker Compose (8 GB RAM, about 3 GB disk). Services on a private network: <b>proxy</b> (nginx, published on <code>localhost:8088</code> as <code>app.lab</code>), <b>app</b> (a small Python web service on port 8080 with a <code>/health</code> endpoint and a <code>/checkout</code> page that reads from the database), <b>db</b> (PostgreSQL 16) and <b>tools</b> (a shell with curl, dig, nc, tcpdump, sysstat and psql, reached with <code>docker compose exec tools bash</code>). Each <code>./up.sh</code> plants <b>three faults drawn at random</b> from a pool (for example: wrong upstream port, app bound to 127.0.0.1, wrong DB host or password, a database volume that fills up, a firewall rule dropping traffic to the database, a config file with the wrong permissions, a CPU hog on the app). It also copies the home NIC case kernel log into <code>./case/kernel.log</code>. Your log template is <code>./log/troubleshooting-log.md</code>.</p>`,
 setup:`cd ~/pitstop-labs/core/f4 && ./up.sh
curl -s -o /dev/null -w "%{http_code}\\n" http://localhost:8088/checkout   # the symptom
docker compose exec tools bash`,
 steps:[
 {s:"Define: write the one-line problem statement in your log, with exact status codes and timings from 20 requests. Then list what changed (the lab writes a fake deploy and change history to ./log/changes.txt).",ok:"The log opens with a measured symptom (for example '20/20 returned 502 in 0.01 s') and a what-changed list.",h:["Use the measurement loop from card 1.","Read ./log/changes.txt and match times."]},
 {s:"Walk outside-in: test each hop (proxy, app, db) directly from the tools container. Name the first hop where good input gives bad output, with evidence.",ok:"Your log shows one curl or nc result per hop and names the failing hop.",h:["<code>curl -s http://app:8080/health</code>, <code>nc -zv db 5432</code>.","<code>docker compose logs proxy</code> often names the upstream it tried."]},
 {s:"Fix the three planted faults one at a time. Before each change write a hypothesis and prediction; after it, measure; revert anything that did not help.",ok:"/checkout returns 200 for 20 of 20 requests, and every change in the log has a prediction, a result and a keep or revert decision.",h:["Back up any config before editing (cp -a).","Some faults hide behind others: after fixing one, measure again from the outside.","A filling database volume: <code>docker compose exec db df -h /var/lib/postgresql/data</code>."]},
 {s:"USE: one fault slows the app without breaking it. Run the 60-second checklist inside the app container and identify the saturated resource and the process responsible.",ok:"Your log names the resource (CPU, memory, disk or network), the numbers that show it, and the process.",h:["<code>docker stats</code> from the host shows per-container CPU and memory.","Inside: <code>top -b -n1</code>, <code>vmstat 1 5</code>."]},
 {s:"Case study: read ./case/kernel.log (the home NIC freeze). Write a ranked hypothesis table for the next three tests with predicted results, and say what you would conclude from each outcome. Then run ./check.sh.",ok:"A ranked table with evidence, test, disproving result and cost for at least four hypotheses, and ./check.sh shows PASS for every step.",h:["Count Link is Up lines by speed and duplex, and Link is Down lines per day.","Remember ASPM off was already tried and did not help."]}
 ],
 accept:["A complete troubleshooting log: problem statement, what changed, each hypothesis with prediction and result, every change kept or reverted, and the final state.","./check.sh passing with all three planted faults fixed.","The NIC case hypothesis table, and a three-sentence summary a manager could read."],
 stretch:"Run ./up.sh --hard to draw five faults including two that interact (one hides the other). Time yourself against the 60-minute practical exam standard, and run it once with a friend watching your screen and asking 'why that test?'.",
 done:"Paste ./check.sh output, your problem statement, and the line from your log you are proudest of."},
boss:["Describe the full troubleshooting loop from first report to confirmed fix, and explain why 'what changed?' comes before any deep investigation.","Given the home NIC case evidence (watchdog hangs, 100 Mbps only, one day of half duplex, about 25 flaps, ASPM off did not help), rank your next three tests and say what each result would prove or rule out.","Explain the USE method and walk through how you would apply it to a slow Linux server, naming one command and one warning sign per resource."]
});
