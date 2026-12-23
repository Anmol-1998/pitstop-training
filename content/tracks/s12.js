/* Lap: Writing detections (s12). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s12",track:"sec",name:"Writing detections",
goal:"Turn an attack you understand into a Sigma rule, convert it for the SIEM, prove it fires on recorded attacks and stays quiet on normal days, and keep it in git.",
res:[["Sigma specification and rule format","https://sigmahq.io/docs/basics/rules.html"],["SigmaHQ rule repository","https://github.com/SigmaHQ/sigma"],["sigma-cli (pySigma command line)","https://github.com/SigmaHQ/sigma-cli"],["David Bianco: The Pyramid of Pain","https://detect-respond.blogspot.com/2013/03/the-pyramid-of-pain.html"],["Atomic Red Team (Red Canary)","https://github.com/redcanaryco/atomic-red-team"],["OTRF Security Datasets","https://github.com/OTRF/Security-Datasets"],["MITRE ATT&CK data sources","https://attack.mitre.org/datasources/"],["Videos: writing Sigma rules tutorial","https://www.youtube.com/results?search_query=writing+sigma+rules+tutorial+detection+engineering"]],
work:"With your lead's OK, look at how detection rules are managed at your company: who writes them, where they live (SIEM UI, git), whether they're tested, and how false positives get reported back. Pick one existing rule and, read-only, write down its data source, its logic in plain English, and one way an attacker could avoid it.",
cards:[
{id:"s12c1",hat:"s",t:"What makes a detection worth writing",
 pred:"You can alert on (a) the SHA-256 of a known credential-dumping tool, or (b) any process opening LSASS memory with read access. Which lasts longer against a real attacker, and which is noisier?",
 basics:`<p>A <b>detection</b> is a saved query that runs over logs and raises an alert when it matches. Each one needs four things: a <b>behaviour</b> to catch (mapped to a MITRE ATT&CK technique), a <b>data source</b> that records it (Sysmon process events, DC Security log, proxy logs), <b>logic</b> (the query), and a plan for <b>false positives</b> (legitimate activity that matches).</p>`,
 why:`<p>In 2013 David Bianco published the <b>Pyramid of Pain</b>, which ranks indicators by how much it costs the attacker when you detect them. At the bottom are file hashes and IP addresses: trivial for attackers to change (recompile, rent another server). Higher up are domain names, host and network artefacts, and tools. At the top are <b>TTPs</b> (tactics, techniques and procedures): the behaviour itself, such as "dump credentials from LSASS" or "request RC4 tickets for many SPNs". Changing behaviour is hard, so detections there last.</p>
<p>That's why entry-level detection work asks you to write behaviour rules, not paste indicator lists. An IOC list from threat intel (S7) is still useful, but it's a feed, not a detection programme.</p>`,
 how:`<p><b>Write a short detection requirement before any query:</b></p>
<table><tbody>
<tr><td>Behaviour</td><td>Attacker requests RC4 service tickets for user service accounts (Kerberoasting), T1558.003</td></tr>
<tr><td>Data source</td><td>DC Security log, event 4769, Kerberos Service Ticket Operations auditing on</td></tr>
<tr><td>Logic</td><td>EventID 4769, TicketEncryptionType 0x17, Status 0x0, ServiceName not ending in $ and not krbtgt</td></tr>
<tr><td>Known false positives</td><td>Legacy apps that only support RC4 (list them)</td></tr>
<tr><td>Severity and response</td><td>Medium; high if one requester asks for 3+ SPNs in 10 minutes. Analyst checks requester's host and recent logons</td></tr>
<tr><td>Test</td><td>Recorded Kerberoast dataset must match; a normal day's 4769 events must produce fewer than 5 alerts</td></tr>
</tbody></table>
<p><b>Precision vs recall:</b> a rule that catches every attack but fires 500 times a day will be ignored; a rule that never fires falsely but misses most variants gives false comfort. Aim for alerts an analyst can triage in minutes, and accept that one behaviour may need two rules: a precise high-severity one and a broad hunting query that runs weekly without alerting.</p>
<p><b>Check the data exists first.</b> Many detections fail because the log isn't collected or the field isn't parsed. Look at one raw event in the SIEM before writing logic.</p>`,
 code:[{t:"A detection requirement as a file you keep next to the rule",src:`# detections/kerberoast_rc4/README.md
behaviour: RC4 service ticket requests for user service accounts (Kerberoasting)
attack: T1558.003
data_source: windows security 4769 on all DCs (auditing: Kerberos Service Ticket Operations, success)
logic: EventID=4769 AND TicketEncryptionType=0x17 AND Status=0x0 AND NOT ServiceName endswith "$" AND ServiceName != "krbtgt"
false_positives: legacy RC4-only apps (see allowlist.yml, each entry has an owner)
severity: medium; high when one requester hits >= 3 SPNs in 10 minutes
response: check requester's source host, recent 4624s, whether a ticket exists for the activity
tests: tests/attack/kerberoast.json must match >= 1; tests/benign/day1.json must match <= 5`,note:"This is not a standard format; it's the habit that matters. SigmaHQ rules carry some of this inside the rule (description, falsepositives, level, tags)."}],
 breaks:[
 ["Rule deployed, never fires, even in the attack test","Data not collected or field not parsed","Search the raw event in the SIEM first; check the agent and audit policy"],
 ["Rule fires constantly","Logic matches normal admin or software behaviour","Measure top matching values; narrow logic; add filters with owners"],
 ["Hash-based rule stops working within a week","Attacker recompiled the tool","Move up the pyramid: detect the behaviour (LSASS access, command line pattern)"],
 ["Analyst doesn't know what to do with the alert","No response guidance","Every rule carries a short response note: what to check first"],
 ["Attack technique covered 'on paper' but missed","Coverage map counted a rule that doesn't actually work","Count a technique as covered only when a test proves the rule fires"]],
 prod:`<p>Detection engineering is now a role of its own in larger teams. They maintain a coverage map against ATT&CK (DeTT&CT or ATT&CK Navigator layers), a backlog prioritised by threat intel and incidents, and rules in git with tests. Entry-level analysts contribute by writing requirements from incidents they triage ("this would have been caught earlier if..."), which is exactly what the final project asks for.</p>`,
 apply:`<p>Write detection requirements (the six rows above) for the three behaviours you detected in S10: password spray, Kerberoasting, and privileged group change. Add two more from earlier laps: encoded PowerShell (S4) and a new scheduled task or Run key (S8).</p>`,
 quiz:[{q:"Why do detections based on TTPs last longer than hash-based ones?",o:["They're faster to run","Changing behaviour costs the attacker far more than changing a hash or IP","Hashes are not logged","TTPs are secret"],a:1,w:"Bianco's Pyramid of Pain: the higher the indicator, the more pain to evade it."},
  {q:"What should you check before writing a detection's logic?",o:["The rule's colour in the SIEM","That the data source is collected and the fields are parsed, by finding a raw event","That the attacker is active","The ATT&CK version"],a:1,w:"Logic on missing data silently never fires."},
  {q:"A rule catches every attack test but fires 400 times a day on normal activity. What is the main risk?",o:["The SIEM crashes","Analysts learn to ignore it, so real alerts are missed","It costs licences","Nothing, more is better"],a:1,w:"Alert fatigue turns a sensitive rule into an unseen one."}],
 watch:"detection engineering pyramid of pain ttp based detection"},

{id:"s12c2",hat:"s",t:"Sigma rules: one format for every SIEM",
 pred:"A Sigma rule says logsource category process_creation, product windows, and matches CommandLine containing ' -enc '. Which actual Windows events could feed it, and what would an attacker change to dodge it?",
 basics:`<p><b>Sigma</b> is an open, YAML-based format for detection rules, created in 2017 by Florian Roth and Thomas Patzke. You write the logic once; a converter turns it into a query for Splunk, Elastic, Microsoft Sentinel, OpenSearch and others. The SigmaHQ repository holds thousands of community rules you can read, reuse and learn from.</p>`,
 why:`<p>Without a common format, every SIEM migration means rewriting every rule, and rules can't be shared between teams. Sigma made detection rules portable and reviewable like code. Asking for "experience writing Sigma rules" is common in SOC and detection job ads, and a public repo of tested Sigma rules is one of the job-ready bar items for this track.</p>`,
 how:`<p><b>Anatomy:</b></p>
<table><tbody>
<tr><td><code>title</code>, <code>id</code> (UUID), <code>status</code></td><td>Name, permanent id, maturity (<code>experimental</code>, <code>test</code>, <code>stable</code>)</td></tr>
<tr><td><code>description</code>, <code>references</code>, <code>author</code>, <code>date</code></td><td>Why it exists, where the behaviour is described</td></tr>
<tr><td><code>tags</code></td><td>ATT&CK: <code>attack.execution</code>, <code>attack.t1059.001</code></td></tr>
<tr><td><code>logsource</code></td><td>What data: <code>category: process_creation</code> + <code>product: windows</code>, or <code>product: windows</code> + <code>service: security</code></td></tr>
<tr><td><code>detection</code></td><td>Named selections (maps of field: value) and a <code>condition</code> combining them</td></tr>
<tr><td><code>falsepositives</code>, <code>level</code></td><td>Known benign matches; <code>informational</code> to <code>critical</code></td></tr>
</tbody></table>
<p><b>Selection rules:</b> keys in one map are AND-ed; a list of values for one key is OR-ed. <b>Modifiers</b> change matching: <code>|contains</code>, <code>|startswith</code>, <code>|endswith</code>, <code>|all</code> (all list values must match), <code>|re</code> (regex), <code>|windash</code> (matches both <code>-</code> and <code>/</code> forms of a flag), <code>|cidr</code>.</p>
<p><b>Conditions:</b> <code>selection and not filter</code>, <code>1 of selection_*</code>, <code>all of them</code>. Put known benign cases in named <code>filter_</code> blocks so reviewers see each exception.</p>
<p><b>Generic categories</b> like <code>process_creation</code> work with Sysmon event 1 and Security event 4688 (with command-line auditing on) because a <b>processing pipeline</b> maps the generic field names (<code>Image</code>, <code>CommandLine</code>, <code>ParentImage</code>) to your SIEM's fields at conversion time.</p>
<p><b>Evasion to think about for every rule:</b> PowerShell accepts any unambiguous prefix of a parameter (<code>-e</code>, <code>-en</code>, <code>-enc</code>, <code>-EncodedCommand</code>), <code>/</code> instead of <code>-</code> in some tools, renamed binaries (match <code>OriginalFileName</code> as well as <code>Image</code>), and extra spaces or quotes.</p>`,
 code:[{t:"A process-creation rule: encoded PowerShell",src:`title: PowerShell Encoded Command Execution
id: 5b9f4c51-7f0e-4d8a-9f61-2c4f0f6a1b11
status: experimental
description: Detects powershell started with a base64-encoded command, common in phishing payloads and post-exploitation.
references:
  - https://attack.mitre.org/techniques/T1059/001/
author: your-name
date: 2026-12-23
tags:
  - attack.execution
  - attack.t1059.001
logsource:
  category: process_creation
  product: windows
detection:
  selection_img:
    - Image|endswith:
        - '\\powershell.exe'
        - '\\pwsh.exe'
    - OriginalFileName:
        - 'PowerShell.EXE'
        - 'pwsh.dll'
  selection_flag:
    CommandLine|contains|windash:
      - ' -e '
      - ' -en '
      - ' -enc '
      - ' -enco'
      - ' -encodedcommand '
  filter_sccm:
    ParentImage|endswith: '\\CcmExec.exe'
  condition: all of selection_* and not 1 of filter_*
falsepositives:
  - Management agents that run encoded scripts (list them in filters with an owner)
level: medium`,note:"Paths in Sigma YAML use single backslashes, as shown. Generate your own id with uuidgen."},
 {t:"A Security-log rule: Kerberoasting (from S10)",src:`title: Kerberos RC4 Service Ticket For User Account
id: 0f3c2a1e-6c55-4b7e-8a2d-91d3b7e4c210
status: experimental
description: RC4 service ticket requested for a user service account; typical of Kerberoasting.
tags:
  - attack.credential-access
  - attack.t1558.003
logsource:
  product: windows
  service: security
detection:
  selection:
    EventID: 4769
    TicketEncryptionType: '0x17'
    Status: '0x0'
  filter_machine:
    ServiceName|endswith: '$'
  filter_krbtgt:
    ServiceName: 'krbtgt'
  condition: selection and not 1 of filter_*
falsepositives:
  - Legacy applications limited to RC4
level: medium`,note:"Quote values like '0x17' so YAML keeps them as strings."}],
 breaks:[
 ["sigma check reports errors","Bad YAML indentation, missing id, invalid modifier","Run <code>sigma check rules/</code>; fix each message; use spaces, never tabs"],
 ["Rule matches nothing though the event is there","Value case or exact match: Image is a full path, you wrote 'powershell.exe' without endswith","Use <code>|endswith: '\\powershell.exe'</code>; check the raw event value"],
 ["Attacker evades with -EncodedCommand or /enc","Rule listed one spelling","Cover prefixes and use <code>|windash</code>; add OriginalFileName for renamed binaries"],
 ["Two selections combined wrongly","Expected OR, wrote one map (AND) or vice versa","Keys in one map are AND; list items OR; check the converted query"],
 ["Filter hides an attack","Filter too broad (e.g. any parent under Program Files)","Filter on exact paths and, where possible, signed parent plus command line"]],
 prod:`<p>Teams fork or vendor SigmaHQ rules, adapt filters to their environment, and keep their own rules in a git repo with CI that runs <code>sigma check</code> and conversion on every pull request. Some SIEMs import Sigma natively or through a plugin; others receive converted queries. Writing a rule is the easy half; tuning and testing it (card 4) is where the work is.</p>`,
 apply:`<p>Write Sigma rules for the five detection requirements from card 1. Run <code>sigma check</code> until clean. For each, add one line in the description saying what an attacker would change to evade it.</p>`,
 quiz:[{q:"In a Sigma selection, Image|endswith: '\\cmd.exe' and CommandLine|contains: 'whoami' are in the same map. What does it match?",o:["Either condition","Both conditions on the same event","Neither","Only Image"],a:1,w:"Keys within one selection map are combined with AND."},
  {q:"Why add OriginalFileName alongside Image for PowerShell?",o:["It's faster","An attacker can rename powershell.exe; OriginalFileName comes from the binary's metadata","Image is not logged","Sigma requires it"],a:1,w:"Renamed binaries keep their PE OriginalFileName, which Sysmon records."},
  {q:"What lets one Sigma process_creation rule run against both Sysmon event 1 and Security event 4688 data?",o:["The level field","A processing pipeline that maps generic fields to the SIEM's fields at conversion","The id field","YAML anchors"],a:1,w:"Pipelines map Image, CommandLine and others to each backend's field names."}],
 watch:"sigma rules explained writing first sigma rule"},

{id:"s12c3",hat:"s",t:"Convert and run: from YAML to a SIEM query",
 pred:"You convert a Sigma rule for Elastic and it returns zero hits on data you know contains the attack. Name two likely reasons that have nothing to do with the rule's logic.",
 basics:`<p><b>sigma-cli</b> converts Sigma rules into queries. You choose a <b>backend</b> (target query language, e.g. Lucene or ES|QL for Elastic, Splunk SPL, KQL for Sentinel) and a <b>pipeline</b> (field mapping for your data, e.g. <code>ecs_windows</code> for Elastic Common Schema Windows logs). The output is a query you paste into the SIEM or deploy as a scheduled rule.</p>`,
 why:`<p>Most "the rule doesn't work" problems are mapping problems: the converted query asks for <code>CommandLine</code> while the SIEM stores <code>process.command_line</code>, or asks for <code>EventID</code> while the index uses <code>event.code</code>, or the index pattern doesn't include the data. Knowing how to read the converted query and compare it with a raw event is what makes a detection engineer useful across SIEMs.</p>`,
 how:`<p><b>Install and convert:</b> <code>pip install sigma-cli</code>, then <code>sigma plugin install elasticsearch</code> (or splunk, microsoft365defender, etc.). <code>sigma list targets</code> and <code>sigma list pipelines</code> show what's available.</p>
<p><b>Read the output</b> before trusting it. For the PowerShell rule with <code>-t lucene -p ecs_windows</code> you should see fields like <code>process.executable</code>, <code>process.pe.original_file_name</code>, <code>process.command_line</code> and <code>process.parent.executable</code>, with wildcards for <code>endswith</code> and <code>contains</code>.</p>
<p><b>Then check against a raw event:</b> pick one known-bad event in the SIEM and compare field names and value formats (case, backslash escaping, whether <code>event.code</code> is a string). If your data isn't ECS-shaped (custom ingestion, Wazuh's own field names), write a small custom pipeline (YAML) that maps Sigma fields to yours, rather than editing every converted query by hand.</p>
<p><b>Run it as a rule:</b> paste the query into the SIEM's rule editor with a schedule (e.g. every 5 minutes over the last 6 minutes, so nothing falls in a gap), severity, and the response note. In Elastic Security that's a custom query rule; in Wazuh you'd translate the logic into a Wazuh rule or run the query in the OpenSearch-based dashboard as a monitor.</p>
<p><b>Performance:</b> leading wildcards (<code>*powershell.exe</code>) are slow on large indexes. Prefer keyword fields, narrow by <code>event.code</code> or <code>event.category</code> first, and keep regex for when nothing else works.</p>`,
 code:[{t:"Convert, inspect, and query Elasticsearch directly",src:`pip install sigma-cli
sigma plugin install elasticsearch
sigma list targets; sigma list pipelines
sigma check rules/
# Lucene query for Kibana / the _search API
sigma convert -t lucene -p ecs_windows rules/proc_powershell_encoded.yml
# ES|QL output, if your Elastic version supports it
sigma convert -t esql -p ecs_windows rules/proc_powershell_encoded.yml
# run the converted query against the lab index and count hits
Q=$(sigma convert -t lucene -p ecs_windows rules/proc_powershell_encoded.yml | tail -1)
curl -s -G "http://localhost:9200/attack-*/_count" --data-urlencode "q=$Q" | jq .count
curl -s -G "http://localhost:9200/benign-*/_count" --data-urlencode "q=$Q" | jq .count`,note:"The lab's Elasticsearch has security off for simplicity. A real SIEM needs authentication: never put credentials in scripts you commit."},
 {t:"A tiny custom pipeline when your fields aren't ECS",src:`# pipelines/lab_fields.yml
name: lab field mapping
priority: 100
transformations:
  - id: lab_field_names
    type: field_name_mapping
    mapping:
      CommandLine: cmdline
      Image: proc_path
      ParentImage: parent_path
      EventID: event_id
# use it together with (or instead of) a built-in pipeline:
# sigma convert -t lucene -p pipelines/lab_fields.yml rules/proc_powershell_encoded.yml`,note:"Mapping once in a pipeline keeps every rule portable. Hand-editing converted queries creates drift you will forget."}],
 breaks:[
 ["Converted query returns 0 hits on known-bad data","Field names don't match the index (no pipeline or wrong one)","Compare a raw event's fields with the query; pick the right pipeline or write a mapping"],
 ["Query works in Kibana, rule never alerts","Rule's index pattern or time window wrong; gaps between runs","Check the rule's indices and look-back; set look-back slightly longer than the interval"],
 ["Backslashes break the query","Escaping differs between YAML, Lucene and JSON","Inspect the converted output; test with one known path; let the backend escape"],
 ["sigma convert errors: no pipeline for category","Backend needs a pipeline to know how process_creation maps","Add <code>-p ecs_windows</code> (or your SIEM's pipeline); <code>sigma list pipelines</code>"],
 ["Rule is slow and times out","Leading wildcards and regex on huge text fields","Narrow first by event.code/category; use keyword fields; avoid leading wildcards where possible"]],
 prod:`<p>Teams automate conversion in CI and deploy rules through the SIEM's API (Elastic detection rules API, Splunk saved searches, Sentinel analytics rules via ARM/Bicep or Terraform). The rule source of truth is the git repo, not the SIEM UI. Many also use vendor content (Elastic's prebuilt rules, Sentinel's content hub) and keep Sigma for their own rules.</p>`,
 apply:`<p>Convert your five rules with the lab pipeline, run each against the attack and benign indexes, and record hit counts. For any rule with zero attack hits, find out whether it's logic or mapping, fix it, and note which it was.</p>`,
 quiz:[{q:"What does the -p ecs_windows option do in sigma convert?",o:["Picks the output language","Maps Sigma's generic field names to Elastic Common Schema fields","Enables Windows Defender","Sets the severity"],a:1,w:"The pipeline handles field mapping; -t chooses the target query language."},
  {q:"A converted query asks for CommandLine but the index stores process.command_line. What's the best fix?",o:["Edit every query by hand","Use or write a pipeline that maps the field","Rename the index","Remove the field from the rule"],a:1,w:"Fix mapping once in a pipeline so every rule benefits."},
  {q:"A rule runs every 5 minutes with a 5-minute look-back. What can go wrong?",o:["Nothing","Events arriving late (ingest delay) fall into gaps and are never checked","It alerts twice","It uses too much disk"],a:1,w:"Use a slightly longer look-back than the interval to cover ingest delay; dedupe if needed."}],
 watch:"sigma cli convert elasticsearch splunk pipeline tutorial"},

{id:"s12c4",hat:"s",t:"Test against recorded attacks, then tune and maintain",
 pred:"Your rule fires on the recorded Kerberoast dataset. Is it done? What two more tests would you want before calling it stable?",
 basics:`<p>A detection is tested like code: it must <b>fire on the attack</b> (true positive), <b>stay quiet on normal activity</b> (false positive rate), and keep working when data or software changes. Test data comes from <b>recorded attacks</b> (OTRF Security Datasets, Splunk Attack Data) or from <b>running safe attack simulations</b> in your own lab (Atomic Red Team), plus a <b>benign baseline</b> of normal days.</p>`,
 why:`<p>A rule that fires and is ignored is as bad as no rule. <b>A real case:</b> in the 2013 Target breach, attackers entered through credentials stolen from a refrigeration and HVAC contractor and installed malware on point-of-sale systems; around 40 million payment cards were affected. As reported by Bloomberg Businessweek in 2014 and summarised in a US Senate Commerce Committee staff report, Target's FireEye malware detection raised alerts during the intrusion, and its security team was notified, but the alerts were not acted on in time. Detection existed; triage and trust in the alerts failed.</p>
<p>Testing and tuning are how a team earns that trust: every alert should be worth an analyst's time.</p>`,
 how:`<p><b>Three tests per rule:</b></p>
<table><tbody>
<tr><td>True positive</td><td>Run against the recorded attack (or a fresh Atomic Red Team run in the lab). Must match at least once</td></tr>
<tr><td>Benign baseline</td><td>Run against one or more normal days. Count matches; each one is either a filter to add or a known, accepted false positive</td></tr>
<tr><td>Variant</td><td>Change the attack slightly (another flag spelling, renamed binary, AES instead of RC4). Does it still fire? If not, note the gap honestly in the rule description</td></tr>
</tbody></table>
<p><b>Atomic Red Team</b> (Red Canary, open source) has small, documented tests per ATT&CK technique, e.g. <code>Invoke-AtomicTest T1059.001 -TestNumbers 1</code>. Run them only in a lab VM you own; some tests change system settings, so read each test and run its cleanup.</p>
<p><b>Tuning loop:</b> top matching values on the baseline → filter the specific benign case (exact path, signed parent, service account) with an owner → re-run all three tests. Promote <code>status</code> from <code>experimental</code> to <code>test</code> after a clean baseline, to <code>stable</code> after weeks in production with acceptable noise.</p>
<p><b>Maintain:</b> rules rot when logging changes (an agent update renames a field), software changes, or filters outlive their reason. Re-run the test suite on a schedule and on every SIEM or agent upgrade. Track per rule: alerts per week, true-positive rate, time to triage.</p>
<p><b>Correlation:</b> some behaviours only look bad together (many failures then one success; a group add then removal). Sigma has correlation rules for counts and sequences; many SIEMs have their own (EQL sequences in Elastic). Use them sparingly; they're harder to test.</p>`,
 code:[{t:"A test harness: every rule must hit the attack data and stay under budget on benign data",src:`#!/usr/bin/env bash
# tests/run.sh  usage: ./tests/run.sh   (exit code 1 if any rule fails)
set -euo pipefail
ES=http://localhost:9200; fail=0
for r in rules/*.yml; do
  q=$(sigma convert -t lucene -p ecs_windows "$r" | tail -1)
  tp=$(curl -s -G "$ES/attack-*/_count" --data-urlencode "q=$q" | jq .count)
  fp=$(curl -s -G "$ES/benign-*/_count" --data-urlencode "q=$q" | jq .count)
  budget=$(yq '.fp_budget // 5' "$r")
  status=OK
  if [ "$tp" -lt 1 ]; then status="FAIL no true positive"; fail=1; fi
  if [ "$fp" -gt "$budget" ]; then status="FAIL $fp benign hits > budget $budget"; fail=1; fi
  printf "%-45s tp=%-4s fp=%-4s %s\\n" "$(basename "$r")" "$tp" "$fp" "$status"
done
exit $fail`,note:"fp_budget is a top-level custom attribute you add to your own rules; Sigma tolerates custom attributes. set -e makes a failed curl or conversion stop the run instead of reporting a fake pass."},
 {t:"Find what's noisy on the benign baseline",src:`Q=$(sigma convert -t lucene -p ecs_windows rules/proc_powershell_encoded.yml | tail -1)
curl -s "http://localhost:9200/benign-*/_search" -H 'Content-Type: application/json' -d @- <<EOF | jq '.aggregations.parents.buckets'
{ "size": 0,
  "query": { "query_string": { "query": $(jq -Rn --arg q "$Q" '$q') } },
  "aggs": { "parents": { "terms": { "field": "process.parent.executable", "size": 10 } } } }
EOF`,note:"Group benign matches by parent process, user or host. The top bucket is usually the one filter you need, with an owner who confirms it's legitimate."}],
 breaks:[
 ["Test passes in the lab, rule silent in production","Production data differs: field names, missing audit setting, a different agent","Run the rule against a sample of production raw events; check the data source per host"],
 ["Baseline 'clean' because the baseline day had no admins working","Unrepresentative benign data","Use several weekdays, including patch day and month-end"],
 ["Rule stopped firing after an agent upgrade","Field renamed or event format changed","Scheduled test runs catch it; pin agent versions; update the pipeline"],
 ["Atomic test left the lab VM changed","Didn't run the cleanup command","<code>Invoke-AtomicTest T#### -Cleanup</code>; snapshot VMs before tests"],
 ["Filters grew until the rule matches nothing","Every complaint became a filter","Review filters quarterly with owners; delete ones without a current reason"]],
 prod:`<p>Detection-as-code is common practice now: rules, tests and test data in git; CI converts and validates rules; a scheduled job replays attack data or runs simulations (Atomic Red Team, Caldera, commercial breach-and-attack simulation) to prove coverage; dashboards show rule health. Even small SOCs benefit from the simplest version: the harness above, run before every rule change.</p>`,
 apply:`<p>Put your five rules, their requirement files, and the test harness in a git repo. Make all five pass: true positive on the attack index, under budget on the benign index. Write one variant test per rule and record honestly which variants each rule misses.</p>`,
 quiz:[{q:"Which three tests should a new detection pass?",o:["Syntax, colour, speed","Fires on attack data, stays under a false-positive budget on normal data, and its behaviour on a variant is known","Runs in Splunk, Elastic and Sentinel","Peer approval only"],a:1,w:"True positive, benign baseline and variant cover the main ways rules fail."},
  {q:"What does the 2013 Target breach show about detection?",o:["Tools always fail","Alerts that aren't triaged and trusted don't stop attacks, even when the tool works","Malware can't be detected","Small companies are safer"],a:1,w:"Detection raised alerts; the response didn't happen in time."},
  {q:"A rule broke silently after an agent update. What would have caught it?",o:["More alerts","Scheduled re-runs of the rule's test suite against fresh or replayed data","A longer look-back","A higher severity"],a:1,w:"Rules rot with data changes; only regular testing notices."}],
 watch:"detection as code testing sigma atomic red team"}
],
lab:{t:"Build a tested detection repo of five Sigma rules",where:"~/pitstop-labs/sec/s12",
 pred:"Before starting: of your five rules, which do you expect to be noisiest on a normal day, and which easiest to evade?",
 setupNote:`<p>Docker only, about 4 GB RAM (Elasticsearch is the heavy part), no internet after the first image pull. Containers: <b>elasticsearch</b> (single node, security off, lab only, at http://localhost:9200), <b>kibana</b> (http://localhost:5601), and <b>sigma</b> (Python with sigma-cli, the elasticsearch backend plugin, jq and yq). <b>./load.sh</b> fills two index families with Windows events in Elastic Common Schema (Winlogbeat-style) form: <b>attack-*</b> (recorded attacks from OTRF Security Datasets plus lab recordings from S10: encoded PowerShell, Kerberoasting, password spray, privileged group change, scheduled task persistence, LSASS access) and <b>benign-*</b> (several normal workdays from the lab domain, including admin activity and a patch run). An empty <b>rules/</b>, <b>tests/run.sh</b> from card 4, and <b>pipelines/</b> are provided. Optional: the S10 VMs to run Atomic Red Team tests live and ship the results in.</p>`,
 setup:`cd ~/pitstop-labs/sec/s12 && ./up.sh && ./load.sh
docker compose exec sigma bash      # rules/ tests/ pipelines/ are mounted
# Kibana: http://localhost:5601 (Discover, data views attack-* and benign-*)`,
 steps:[
 {s:"Explore: in Kibana Discover, find one raw event for each of the five behaviours in attack-* and note the exact field names and values that identify it.",ok:"A table: behaviour, event.code or category, the identifying fields and values, one event id each.",h:["Filter attack-* by event.code (4769, 4771, 4728) or by process.name.","Note how backslashes and case appear in process.executable."]},
 {s:"Write: five Sigma rules from your card 1 requirements (encoded PowerShell, Kerberoast RC4, password spray source, privileged group add, new scheduled task or Run key). sigma check must be clean.",ok:"Five .yml files in rules/ with ids, ATT&CK tags, filters as named blocks, falsepositives and level; sigma check reports no errors.",h:["Spray needs a count across accounts: write the base rule for 4771 0x18 and describe the aggregation, or try a Sigma correlation rule.","Copy structure from card 2."]},
 {s:"Convert and run: convert each rule, run against attack-* and benign-*, and record counts. Fix any zero-hit rule and note whether the cause was logic or mapping.",ok:"Counts for all five; every rule has at least one attack hit; causes of any fixes written down.",h:["Card 3's commands.","Compare the converted field names with the raw event from step 1."]},
 {s:"Tune: for any rule over its false-positive budget on benign-*, find the top benign source with an aggregation and add the narrowest filter. Re-run.",ok:"Every rule within budget, each filter commented with reason and owner.",h:["Card 4's aggregation query.","Filter on exact paths or accounts, never on whole folders."]},
 {s:"Prove and publish: run tests/run.sh until it exits 0, write one variant test result per rule, and commit everything to a git repo with a README listing coverage and known gaps.",ok:"tests/run.sh exits 0; README lists each rule, its ATT&CK technique, and the variants it misses; ./check.sh passes.",h:["The check runs tests/run.sh itself and validates rules with sigma check.","Honest gaps are a strength in an interview."]}
 ],
 accept:["A public git repo with five tested Sigma rules, their requirement notes, the test harness and a coverage README (this is a job-ready bar item).","For each rule: true-positive count, benign count and budget, and its known evasions.","One paragraph on which rule you'd trust most in production and why."],
 stretch:"Add Atomic Red Team runs from the S10 lab (T1059.001, T1053.005) as fresh attack data and confirm your rules catch them. Then write a GitHub Actions workflow that runs sigma check on every push.",
 done:"Paste your repo link or tree, tests/run.sh output, and ./check.sh output."},
boss:["Without notes: write a Sigma rule skeleton from memory with every top-level key, and explain AND vs OR inside a selection.","A converted rule returns zero hits on data that contains the attack. List, in order, what you'd check.","Explain the Pyramid of Pain and use it to argue why your Kerberoast rule is better than blocking the attacker's IP."]
});
