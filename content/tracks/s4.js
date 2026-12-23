/* Lap: Endpoint telemetry and EDR (s4). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s4",track:"sec",name:"Endpoint telemetry and EDR",
goal:"Trace a process tree with Sysmon, work an alert in an EDR console, and know what a free agent like Wazuh can and cannot do compared with a commercial EDR.",
res:[["Microsoft Sysinternals: Sysmon","https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon"],["SwiftOnSecurity sysmon-config (well-known starter config)","https://github.com/SwiftOnSecurity/sysmon-config"],["Olaf Hartong sysmon-modular","https://github.com/olafhartong/sysmon-modular"],["Microsoft Learn: Defender for Endpoint documentation","https://learn.microsoft.com/en-us/defender-endpoint/"],["Microsoft Learn: advanced hunting schema (Device tables)","https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-schema-tables"],["Wazuh documentation: capabilities","https://documentation.wazuh.com/current/user-manual/capabilities/index.html"],["Atomic Red Team (safe attack simulations)","https://github.com/redcanaryco/atomic-red-team"],["OTRF Security Datasets (recorded Sysmon telemetry)","https://github.com/OTRF/Security-Datasets"],["Videos: Sysmon process tree investigation","https://www.youtube.com/results?search_query=sysmon+process+tree+investigation+soc"]],
work:"With permission, ask your IT or security team which endpoint agent runs on company laptops (an EDR, plain antivirus, Sysmon, or nothing), who watches its alerts, and what a responder can do remotely (isolate a laptop? collect files?). Read only; do not try to disable or test the agent.",
cards:[
{id:"s4c1",hat:"s",t:"Sysmon: the telemetry Windows doesn't log by default",
 pred:"Event 4688 tells you a process started. List three things you'd want to know about that process that 4688 doesn't record.",
 basics:`<p><b>Sysmon</b> (System Monitor) is a free Microsoft Sysinternals tool. It installs a driver and a service that log detailed activity to the <code>Microsoft-Windows-Sysmon/Operational</code> event log: process starts with <b>hashes</b> and the parent's command line, network connections <b>per process</b>, files created, registry changes, DNS queries and more. A <b>config file</b> (XML) decides what to include and exclude. It records; it does not block.</p>`,
 why:`<p><b>Emotet</b> was one of the most widespread malware families of the late 2010s, spread mainly through emails with Word documents. A typical infection chain, documented in many vendor and CISA write-ups: the user enables macros, <code>WINWORD.EXE</code> starts <code>powershell.exe</code> with an encoded command, PowerShell downloads a DLL from a compromised website, and <code>rundll32.exe</code> runs it. In January 2021 Europol announced a coordinated international action that disrupted Emotet's infrastructure.</p><p>In Sysmon, that whole chain is visible: Event 1 for each process with its parent, Event 3 for PowerShell's outbound connection, Event 22 for the DNS lookup, Event 11 for the dropped file. With only default Windows logs, most of it is missing. That is why Sysmon is the standard free upgrade for Windows visibility.</p>`,
 how:`<p><b>Sysmon events you will use most</b>:</p>
<table><tbody>
<tr><td>1</td><td>Process create: Image, CommandLine, ParentImage, ParentCommandLine, User, Hashes, ProcessGuid, ParentProcessGuid, OriginalFileName</td></tr>
<tr><td>3</td><td>Network connection: process, source and destination IP and port</td></tr>
<tr><td>7</td><td>Image loaded (DLL loads; noisy, usually filtered)</td></tr>
<tr><td>8 / 10</td><td>CreateRemoteThread / ProcessAccess (e.g. something opening lsass.exe to read credentials)</td></tr>
<tr><td>11</td><td>File created</td></tr>
<tr><td>12 / 13 / 14</td><td>Registry key create/delete, value set, rename (persistence in Run keys)</td></tr>
<tr><td>22</td><td>DNS query, with the process that made it</td></tr>
<tr><td>23 / 26</td><td>File delete (archived) / file delete detected</td></tr>
<tr><td>25</td><td>Process tampering (hollowing, herpaderping)</td></tr>
</tbody></table>
<p><b>ProcessGuid</b> is a unique ID per process instance. Process IDs (PIDs) are reused by Windows within minutes; GUIDs are not. Always link parent and child by ProcessGuid, not PID.</p>
<p><b>Config matters more than install.</b> With no config, Sysmon logs a few event types and is noisy where it matters least. Community configs (SwiftOnSecurity's, Olaf Hartong's sysmon-modular) exclude known-good noise and tag rules with ATT&CK IDs. Expect roughly a few thousand to tens of thousands of events per workstation per day with a tuned config; more on servers.</p>
<p>Sysmon also exists for Linux (Sysmon for Linux, eBPF-based), with a smaller set of events.</p>`,
 code:[{t:"Install Sysmon with a community config (lab VM, admin PowerShell)",src:`Invoke-WebRequest https://download.sysinternals.com/files/Sysmon.zip -OutFile Sysmon.zip
Expand-Archive Sysmon.zip -DestinationPath C:\\Tools\\Sysmon
Invoke-WebRequest https://raw.githubusercontent.com/SwiftOnSecurity/sysmon-config/master/sysmonconfig-export.xml -OutFile C:\\Tools\\Sysmon\\config.xml
C:\\Tools\\Sysmon\\Sysmon64.exe -accepteula -i C:\\Tools\\Sysmon\\config.xml
# later: update the config without reinstalling
C:\\Tools\\Sysmon\\Sysmon64.exe -c C:\\Tools\\Sysmon\\config.xml
# confirm events are flowing
Get-WinEvent -LogName 'Microsoft-Windows-Sysmon/Operational' -MaxEvents 5 | Format-Table TimeCreated, Id, Message -Wrap`,note:"In companies Sysmon is deployed by software distribution (Intune, SCCM, GPO) with a config kept in version control."},
 {t:"Pull process, network and DNS events for one suspicious process",src:`$log = 'Microsoft-Windows-Sysmon/Operational'
# all PowerShell starts in the last hour, with parent and command line
Get-WinEvent -FilterHashtable @{LogName=$log; Id=1; StartTime=(Get-Date).AddHours(-1)} |
  Where-Object { $_.Message -match 'Image: .*\\\\powershell\\.exe' } |
  ForEach-Object { $x=[xml]$_.ToXml(); $d=@{}; $x.Event.EventData.Data | ForEach-Object { $d[$_.Name]=$_.'#text' }
    [pscustomobject]@{ Time=$_.TimeCreated; Guid=$d.ProcessGuid; Parent=$d.ParentImage; Cmd=$d.CommandLine } }
# network connections and DNS by that process GUID
$g = '{8f2b...}'   # paste a ProcessGuid from above
Get-WinEvent -FilterHashtable @{LogName=$log; Id=3,22} | Where-Object { $_.Message -match [regex]::Escape($g) } |
  Format-Table TimeCreated, Id, Message -Wrap`,note:"In a SIEM the same pivot is one query: ProcessGuid equals X, across event IDs 1, 3, 11, 13 and 22."}],
 breaks:[
 ["Sysmon log fills in minutes","No config, or Event 7 (image load) and 3 enabled without filters","Start from a community config; exclude known-good paths; re-measure events per hour"],
 ["Parent and child don't match up","Linked by PID, which Windows reuses","Link by ProcessGuid and ParentProcessGuid"],
 ["Attacker's tool shows as 'svchost.exe'","Renamed binary","Compare Image with OriginalFileName and the hash"],
 ["Sysmon stopped logging after an incident","Attacker unloaded the driver or changed the config (Event 4 state change, Event 16 config change)","Alert on Sysmon service stops and Events 4/16; also alert when a host goes silent in the SIEM"]],
 prod:`<p>Teams that don't buy an EDR (or want vendor-independent data) deploy Sysmon to every Windows host and ship it to the SIEM (Wazuh, Elastic, Splunk, Sentinel). Teams with an EDR often skip Sysmon because the EDR records similar data, though some keep it for raw access and longer retention.</p><p>Trade-off: more events mean better investigations and higher SIEM cost. A typical compromise is full process (1), network (3) for non-browser processes, DNS (22), registry persistence keys (13), file creation in risky folders (11) and lsass access (10), with image loads mostly excluded.</p>`,
 apply:`<p>On the lab Windows VM, install Sysmon with the community config, run the Atomic Red Team test for PowerShell download (provided in the lab), and find its Event 1, 3 and 22 records linked by ProcessGuid.</p>`,
 quiz:[{q:"Why link parent and child processes by ProcessGuid rather than PID?",o:["GUIDs are shorter","PIDs are reused, so a PID can point to the wrong process later","PIDs are hidden","GUIDs are encrypted"],a:1,w:"Windows recycles process IDs quickly; the GUID is unique per process instance."},
  {q:"Which Sysmon event shows which process looked up a domain name?",o:["1","3","22","11"],a:2,w:"Event 22 is DNSQuery, with the image that made the query."},
  {q:"Sysmon Event 10 shows an unknown program opening lsass.exe with read access. What's the concern?",o:["Disk usage","Credential dumping (lsass holds credentials in memory)","DNS failure","Printer issue"],a:1,w:"Tools like Mimikatz read lsass memory to steal credentials (ATT&CK T1003.001)."}],
 watch:"sysmon tutorial event id 1 3 22 configuration swiftonsecurity"},

{id:"s4c2",hat:"s",t:"Reading a process tree",
 pred:"Draw what you think a normal process tree looks like on a Windows laptop: what starts explorer.exe, what starts svchost.exe, what starts Chrome?",
 basics:`<p>Every process (except the first few) is started by a parent. Lined up, they form a <b>tree</b>. Attackers can hide a file name, but it is much harder to hide <b>who started what</b>. Analysts learn what normal parents look like, so an odd parent stands out: a web server starting a command shell, or Word starting PowerShell.</p>`,
 why:`<p>SANS publishes a well-known "Hunt Evil" poster for Windows that lists the normal parent, path, number of instances and user for core system processes. Analysts use it because many attacks show up as a <b>wrong parent, wrong path or wrong count</b>: two lsass.exe processes, an svchost.exe not started by services.exe, a csrss.exe outside System32.</p><p>A generic scenario (not a named incident): an alert for "suspicious rundll32". The tree shows <code>outlook.exe</code> → <code>chrome.exe</code> (user clicked a link) → download, then <code>explorer.exe</code> → <code>invoice.js</code> run by <code>wscript.exe</code> → <code>powershell.exe</code> → <code>rundll32.exe</code> loading a DLL from AppData. Reading the tree tells you the entry point (an email link to a script file), which tells you who else may have received the same email.</p>`,
 how:`<p><b>Normal (Windows 10/11)</b>:</p>
<table><tbody>
<tr><td>smss.exe</td><td>Parent: System. One master instance</td></tr>
<tr><td>wininit.exe, csrss.exe, winlogon.exe</td><td>Started by smss child instances that then exit (so the parent often shows as non-existent)</td></tr>
<tr><td>services.exe, lsass.exe</td><td>Parent: wininit.exe. Exactly one lsass.exe, in System32</td></tr>
<tr><td>svchost.exe</td><td>Parent: services.exe; always with <code>-k GROUPNAME</code>; path System32</td></tr>
<tr><td>explorer.exe</td><td>Started by userinit.exe (which exits); one per logged-on user</td></tr>
<tr><td>User apps</td><td>Parent: explorer.exe (Start menu, desktop), or the app that opened them</td></tr>
</tbody></table>
<p><b>Suspicious patterns</b>:</p>
<ul><li>Office, PDF reader, browser or mail client → script hosts or shells (cmd, powershell, wscript, cscript, mshta).</li>
<li>Server processes → shells: <code>w3wp.exe</code> (IIS), <code>sqlservr.exe</code>, <code>java.exe</code> or <code>tomcat</code> starting cmd or powershell suggests a web shell or exploit.</li>
<li><code>rundll32.exe</code> with no arguments, or loading a DLL from a user folder.</li>
<li><code>wmiprvse.exe</code> → shell: remote execution through WMI (lateral movement).</li>
<li><code>services.exe</code> → a random-named binary in a temp folder: a malicious service (PsExec-style).</li></ul>
<p><b>Build the tree from events</b>: start at the alerting process, walk up by ParentProcessGuid to the root cause, then walk down to everything it started, and pull Events 3, 11, 13 and 22 for each node.</p>`,
 code:[{t:"Build a process tree from Sysmon Event 1 JSON (Python, offline)",src:`#!/usr/bin/env python3
# usage: python3 tree.py sysmon.json "{GUID-of-suspicious-process}"
import json, sys
from collections import defaultdict
ev = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
procs = {e["ProcessGuid"]: e for e in ev if str(e.get("EventID")) == "1"}
kids = defaultdict(list)
for g, e in procs.items():
    kids[e.get("ParentProcessGuid")].append(g)
def up(g):
    chain = []
    while g in procs:
        chain.append(g); g = procs[g].get("ParentProcessGuid")
    return list(reversed(chain))
def down(g, depth):
    e = procs[g]
    print("  " * depth + e["Image"].split("\\\\")[-1] + "  " + (e.get("CommandLine") or "")[:100])
    for k in sorted(kids[g], key=lambda k: procs[k]["UtcTime"]):
        down(k, depth + 1)
root = up(sys.argv[2])[0]
down(root, 0)`,note:"The Security Datasets JSON files use one event per line with Sysmon field names at the top level; check field names in your file and adjust."},
 {t:"Same question in a SIEM (Elastic KQL and Wazuh field names)",src:`# Elastic (Sysmon via Winlogbeat/Elastic Agent, ECS fields)
process.parent.name : ("winword.exe" or "excel.exe" or "outlook.exe") and process.name : ("powershell.exe" or "cmd.exe" or "wscript.exe" or "mshta.exe")
# Wazuh dashboard (Sysmon via the Wazuh agent's eventchannel)
data.win.system.eventID:1 and data.win.eventdata.parentImage:*WINWORD.EXE*`,note:"Field names depend on how logs were shipped. Look at one raw event before writing the query."}],
 breaks:[
 ["Parent shows as a process that no longer exists","Normal for some system processes (smss children exit) and for launchers","Note it, but check the grandparent from the earlier event or the ParentImage field"],
 ["Every rundll32 looks suspicious","rundll32 is used by Windows itself many times a day","Focus on DLLs in user-writable paths, missing arguments, or unusual parents"],
 ["Tree breaks in the middle","Process started before Sysmon was installed or before log retention","Note the gap; use EDR or memory data if available"],
 ["Attacker uses parent PID spoofing","Some tools set a fake parent","Sysmon and EDRs record the real creator in some fields; correlate with timing and the actual launching process"]],
 prod:`<p>EDR consoles draw the tree for you; SOC analysts spend much of each alert on that view. In SIEM-only shops, analysts build it with saved queries on ProcessGuid. Detection rule sets (Sigma, Elastic, Microsoft) contain dozens of parent-child rules, each with known false positives listed.</p><p>Trade-off: parent-child rules are robust and cheap, but some legitimate software (installers, IT tools, macros used by finance) behaves the same way. Each environment needs an exclusion list, reviewed so it doesn't become a hiding place.</p>`,
 apply:`<p>Using the lab's recorded Sysmon dataset, build the tree for the alerting rundll32.exe process back to its root. Write the chain, the entry point, every network destination and file written, and which other users might be affected.</p>`,
 quiz:[{q:"Which parent is normal for svchost.exe?",o:["explorer.exe","services.exe","winword.exe","cmd.exe"],a:1,w:"svchost.exe is started by services.exe with a -k group argument."},
  {q:"w3wp.exe (IIS worker) starts cmd.exe /c whoami. What does it suggest?",o:["Normal IIS behaviour","A web shell or exploited web application running commands","A Windows update","A user logging in"],a:1,w:"Web server processes should rarely start shells; whoami is a typical first command after exploitation."},
  {q:"You see two lsass.exe processes, one in C:\\Windows\\Temp. What is it?",o:["Normal on servers","Almost certainly malware masquerading as lsass","A second user's session","A Windows feature"],a:1,w:"There is exactly one lsass.exe, in System32, started by wininit.exe."}],
 watch:"windows process tree normal vs suspicious sans hunt evil"},

{id:"s4c3",hat:"s",t:"EDR: detection plus response, in a console",
 pred:"An EDR alert says a laptop is running ransomware right now. What would you want to be able to do from your desk in the next 60 seconds?",
 basics:`<p><b>EDR</b> (endpoint detection and response) is an agent on each laptop and server, plus a cloud console. It records process, file, network and registry activity (like Sysmon), detects suspicious <b>behaviour</b> (not just known-bad files), raises alerts grouped into incidents, and lets responders <b>act remotely</b>: isolate a device from the network, kill a process, quarantine a file, collect evidence, open a remote shell. Common products: Microsoft Defender for Endpoint (MDE), CrowdStrike Falcon, SentinelOne, Sophos, and others.</p>`,
 why:`<p><b>CrowdStrike, 19 July 2024.</b> A faulty content configuration update for CrowdStrike's Falcon sensor on Windows caused affected machines to crash and fail to boot. Microsoft estimated about 8.5 million Windows devices were affected; airlines, hospitals, banks and broadcasters were disrupted for days, and many machines needed manual recovery.</p><p>It was not an attack, but it showed what EDR is: software with <b>deep, kernel-level access on every machine</b>, updated centrally and often. That power is why EDR can stop an attack in seconds, and why its updates, permissions and console access need the same care as any critical system. A SOC analyst should understand both sides.</p>`,
 how:`<p><b>What a typical EDR alert page shows</b> (MDE as the example; others are similar):</p>
<ul><li><b>Incident</b> grouping related alerts across devices and users, with severity and ATT&CK tags.</li>
<li><b>Alert story / process tree</b>: the chain of processes, with files, network connections and registry changes inline.</li>
<li><b>Device timeline</b>: everything the device did around the alert time.</li>
<li><b>Evidence</b>: files (with hash, prevalence across the company, signer), IPs, URLs, users.</li></ul>
<p><b>Response actions</b> (names from MDE): <b>Isolate device</b> (cuts network except to the EDR cloud), <b>Restrict app execution</b>, <b>Run antivirus scan</b>, <b>Collect investigation package</b>, <b>Live response</b> (remote shell with a limited command set), <b>Stop and quarantine file</b>, add an indicator to block a hash, IP or URL across the fleet. Most SOCs let tier 1 isolate in clear cases and require approval for others, per the playbook.</p>
<p><b>Advanced hunting</b>: MDE stores about 30 days of raw events in tables (DeviceProcessEvents, DeviceNetworkEvents, DeviceFileEvents, DeviceRegistryEvents, DeviceLogonEvents) queried with <b>KQL</b>, the same language as Microsoft Sentinel.</p>
<p><b>Prevalence</b> is one of the most useful EDR facts: a file seen on 1 machine out of 5,000, first seen today, is far more interesting than one on 4,000 machines for a year.</p>
<p><b>Trial access</b>: Microsoft offers time-limited trials of its Defender products through a Microsoft 365 or Defender trial tenant. Terms change, so check the current offer before building on it; the lab works without it.</p>`,
 code:[{t:"Advanced hunting in MDE (KQL): Office starting script hosts in the last 7 days",src:`DeviceProcessEvents
| where Timestamp > ago(7d)
| where InitiatingProcessFileName in~ ("winword.exe", "excel.exe", "powerpnt.exe", "outlook.exe")
| where FileName in~ ("powershell.exe", "pwsh.exe", "cmd.exe", "wscript.exe", "cscript.exe", "mshta.exe", "rundll32.exe")
| project Timestamp, DeviceName, AccountName, InitiatingProcessFileName, FileName, ProcessCommandLine
| order by Timestamp desc`,note:"Run it in the Defender portal under Hunting. The same query becomes a custom detection rule with a schedule."},
 {t:"Pivot: where else did this file or domain appear?",src:`let h = "PASTE_SHA256";
DeviceFileEvents
| where Timestamp > ago(30d) and SHA256 == h
| summarize FirstSeen=min(Timestamp), LastSeen=max(Timestamp), Devices=dcount(DeviceName) by FileName, FolderPath
;
DeviceNetworkEvents
| where Timestamp > ago(7d) and RemoteUrl has "example-bad-domain.test"
| summarize Count=count(), Devices=make_set(DeviceName) by InitiatingProcessFileName`,note:"Scoping (how many devices, since when) is the question every incident manager asks first."}],
 breaks:[
 ["Analyst isolates a domain controller or a production database server","Playbook not followed; business impact not considered","Isolation of critical servers needs approval and a plan; use targeted actions (kill process, block indicator) first"],
 ["Alert closed as 'blocked, no action needed'","EDR stopped one file, but the attacker is still present","Ask what ran before the blocked file and whether it succeeded elsewhere; check the device timeline"],
 ["Device shows 'inactive' in the console","Agent offline, uninstalled or tampered with","Check tamper-protection alerts and the device's last seen time; an agent going quiet during an incident is itself a finding"],
 ["Trial tenant has no alerts to work","No activity on enrolled devices","Use Microsoft's built-in simulations or Atomic Red Team tests on a lab VM enrolled in the trial"]],
 prod:`<p>In most SOCs, EDR alerts are the highest-fidelity alert source and are worked first. MSSPs operate several EDR consoles for different clients, so analysts learn concepts (tree, timeline, prevalence, isolate) rather than one product's buttons. Microsoft Defender XDR combines MDE with email, identity and cloud-app alerts into a single incident queue.</p><p>Trade-offs: cost per endpoint, kernel-level risk (as July 2024 showed), staged update rings (pilot group first), and console access controls (an attacker with EDR console access can run commands on every machine, so it needs MFA and least privilege).</p>`,
 apply:`<p>If you set up the optional MDE trial: onboard the lab Windows VM, run the provided Atomic Red Team test, and in the console find the alert, the process tree, and the device timeline. Write which response action you would take and why. Without the trial, do the same steps on the lab's recorded "EDR alert export" JSON and the Sysmon data.</p>`,
 quiz:[{q:"Ransomware is actively encrypting files on one laptop. Which response is usually first?",o:["Email the user","Isolate the device from the network via the EDR","Wait for the scan to finish","Reinstall Windows immediately"],a:1,w:"Isolation stops spread and command and control while keeping the device reachable by the EDR for investigation."},
  {q:"A file was seen on 1 of 6,000 devices, first seen 20 minutes ago, unsigned. Why does that matter?",o:["Rare files are always malware","Low prevalence and recent first-seen make it unusual and worth investigating","It means the EDR is broken","It doesn't matter"],a:1,w:"Prevalence is context: rare, new, unsigned files deserve attention; common, old, signed ones usually less."},
  {q:"What did the July 2024 CrowdStrike outage show about EDR?",o:["EDR is useless","EDR runs with deep privileges on every host, so its updates and access need careful control","Only Linux is safe","Antivirus is better"],a:1,w:"The same access that makes EDR effective makes faulty updates or console misuse very damaging."}],
 watch:"microsoft defender for endpoint alert investigation device isolation advanced hunting"},

{id:"s4c4",hat:"s",t:"Wazuh as an endpoint agent: what it does and what it doesn't",
 pred:"A small company can't afford an EDR and uses the free Wazuh agent with Sysmon. Name two things that setup can do well and two things a commercial EDR would do that it can't.",
 basics:`<p><b>Wazuh</b> is a free, open-source security platform: an agent on each host sends data to a Wazuh server, which analyses it with rules and stores alerts in an OpenSearch-based indexer with a web dashboard. On endpoints it does <b>log collection</b> (including Sysmon and Windows events), <b>file integrity monitoring</b>, <b>configuration assessment</b>, <b>vulnerability detection</b> and scripted <b>active response</b>. It is often called a SIEM and XDR platform; it is not a full commercial EDR.</p>`,
 why:`<p>A generic but common scenario (not a named incident): a 200-person company runs Wazuh with Sysmon on all Windows laptops. An alert fires for Office starting PowerShell. The analyst sees the Sysmon events in the dashboard, confirms the download, and wants to contain the laptop. There is no built-in one-click "isolate device" button with a guaranteed channel back to the console; the team has to rely on a pre-written active-response script, a firewall change, or someone unplugging the laptop. Knowing that gap in advance, and planning for it, is part of running a free stack responsibly.</p>`,
 how:`<p><b>What Wazuh does well on endpoints</b>:</p>
<ul><li><b>Log analysis</b>: Windows event channels (Security, Sysmon, PowerShell), Linux logs, with decoders and thousands of built-in rules, many tagged with ATT&CK IDs.</li>
<li><b>File integrity monitoring</b> (syscheck): alerts when watched files or registry keys change, with optional who-data (which user and process) using auditd or Windows auditing.</li>
<li><b>Security configuration assessment</b>: CIS-style checks per host.</li>
<li><b>Vulnerability detection</b>: compares installed packages against vulnerability feeds.</li>
<li><b>Active response</b>: runs a script on the agent when a rule fires (for example block an IP with the host firewall, disable an account).</li></ul>
<p><b>What a commercial EDR typically adds</b>:</p>
<ul><li>A kernel-level sensor with <b>behavioural prevention</b>: blocking a malicious process tree before it finishes, ransomware protection, exploit mitigation.</li>
<li><b>One-click isolation</b> that keeps the device reachable only by the EDR cloud, plus a polished <b>live response</b> shell.</li>
<li><b>Tamper protection</b> that stops attackers or users from disabling the agent.</li>
<li><b>Fleet-wide prevalence</b> and a vendor cloud of reputation data and machine-learning verdicts.</li>
<li>Automatic <b>process tree and incident</b> correlation across devices, and often a vendor team watching (managed detection and response).</li></ul>
<p><b>Planning around the gaps</b>: pre-test active-response scripts for containment, document a manual isolation procedure (switch port, NAC, VPN account disable), keep Defender Antivirus (free with Windows) on for prevention, and practise the procedure before you need it.</p>`,
 code:[{t:"Wazuh agent: collect Sysmon and PowerShell logs (ossec.conf on the Windows agent)",src:`<ossec_config>
  <localfile>
    <location>Microsoft-Windows-Sysmon/Operational</location>
    <log_format>eventchannel</log_format>
  </localfile>
  <localfile>
    <location>Microsoft-Windows-PowerShell/Operational</location>
    <log_format>eventchannel</log_format>
  </localfile>
  <syscheck>
    <windows_registry arch="both">HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows\\CurrentVersion\\Run</windows_registry>
    <windows_registry arch="both">HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run</windows_registry>
  </syscheck>
</ossec_config>`,note:"Security, System and Application channels are collected by default. Restart the agent after editing (Restart-Service WazuhSvc). Many teams manage this centrally with agent groups and shared agent.conf."},
 {t:"Wazuh manager: a simple active response that blocks an IP when a rule fires (ossec.conf on the manager)",src:`<ossec_config>
  <active-response>
    <command>firewall-drop</command>
    <location>local</location>
    <rules_id>5763</rules_id>
    <timeout>600</timeout>
  </active-response>
</ossec_config>`,note:"firewall-drop is a built-in command for Linux agents (netsh for Windows exists too). 5763 is used here as an example SSH brute-force rule ID: confirm the rule ID in your Wazuh version's ruleset before using it. Test in the lab first: a bad rule can block your own admins."}],
 breaks:[
 ["Sysmon installed but no Sysmon alerts in Wazuh","Agent not collecting the Sysmon channel","Add the localfile block; check agent logs (ossec.log) for 'Analyzing event log'"],
 ["Active response blocks a legitimate admin","Rule too broad or threshold too low","Add an allow-list (white_list in the manager config), set a timeout, test with recorded data first"],
 ["Team assumes Wazuh will stop ransomware","Detection and scripted response confused with prevention","Keep Microsoft Defender Antivirus or another AV enabled; document manual containment"],
 ["Agent stopped by the attacker, nothing noticed","No tamper protection; no 'agent disconnected' alert","Alert on agent disconnects (Wazuh raises an alert when an agent stops reporting); watch for service stop events"]],
 prod:`<p>Wazuh is popular with small and mid-size companies, MSSPs and labs because it is free and covers log analysis, FIM, compliance checks and vulnerability detection in one place. Larger companies usually pair a commercial EDR with a SIEM, and use open tools like Wazuh or Sysmon where cost or independence matters.</p><p>When you choose tools in an interview answer, name the gap: "Wazuh plus Sysmon gives us visibility and detection; for prevention and reliable isolation we'd rely on Defender Antivirus and a documented manual procedure, or budget for EDR on critical hosts first."</p>`,
 apply:`<p>Write a one-page comparison for a fictional 200-person company: Wazuh plus Sysmon plus Defender Antivirus, versus a commercial EDR. Cover detection, response, prevention, cost drivers, people needed, and a containment plan for each. Mark every claim you couldn't verify in vendor docs.</p>`,
 quiz:[{q:"Which capability is built into Wazuh?",o:["Kernel-level ransomware rollback","File integrity monitoring of files and registry keys","Vendor-run managed detection","Guaranteed one-click device isolation with console access maintained"],a:1,w:"syscheck (FIM) is a core Wazuh feature. The others are typical of commercial EDR or MDR services."},
  {q:"An active-response rule blocks IPs after SSH brute-force alerts. What must you add before production?",o:["Nothing","An allow-list for trusted admin and monitoring IPs, and a timeout","A bigger server","A second rule"],a:1,w:"Otherwise a misconfigured script or a typo by an admin can lock out legitimate access."},
  {q:"A company runs only Wazuh and Sysmon. What should their incident plan say about containment?",o:["Wazuh isolates automatically","A tested manual or scripted procedure (switch port, NAC, firewall, account disable), practised in advance","Wait for the vendor","Containment isn't needed"],a:1,w:"Without EDR isolation, containment must be designed and rehearsed separately."}],
 watch:"wazuh sysmon integration windows agent active response tutorial"}
],
lab:{t:"Trace an attack chain with Sysmon, and work it like an EDR alert",where:"~/pitstop-labs/sec/s4",
 pred:"Before starting: the lab runs a simulated phishing chain (document, script, PowerShell download, rundll32, persistence). Which Sysmon event IDs do you expect to see, in what order?",
 setupNote:`<p>Two modes; <b>check.sh</b> works with either.</p><p><b>Full (about 16 GB RAM, 60 GB disk):</b> <b>up.sh --vm</b> starts a <b>Windows 11 Enterprise or Windows Server 2022 evaluation</b> VM named <code>win-ep</code> (Microsoft evaluation image via Vagrant) on host-only network 192.168.56.0/24 at 192.168.56.11, installs Sysmon with the SwiftOnSecurity config, Invoke-AtomicRedTeam, and a local web server container on the host (<code>payloads</code>, 192.168.56.1:8080) that serves harmless test payloads. <code>simulate.ps1</code> runs a fixed chain of Atomic Red Team tests (no real malware): a script started from a fake document opener, a PowerShell download from the local payloads server, rundll32 loading a test DLL, and a Run-key persistence entry. Microsoft Defender Antivirus may flag some tests; the README says how to allow them in the lab VM only.</p><p><b>Light (8 GB RAM, Docker only):</b> <b>up.sh</b> starts a <code>tele</code> container with Python, jq and the recorded Sysmon JSON of the same chain, plus an "EDR alert export" JSON shaped like an MDE alert.</p><p><b>Optional:</b> enrol the VM in a Microsoft Defender for Endpoint trial tenant you create yourself (check current trial terms). Nothing in the lab requires it.</p>`,
 setup:`cd ~/pitstop-labs/sec/s4 && ./up.sh          # light mode (recorded Sysmon JSON)
# or: cd ~/pitstop-labs/sec/s4 && ./up.sh --vm  # full mode (Windows eval VM with Sysmon, ~16 GB RAM)`,
 steps:[
 {s:"Full mode: run simulate.ps1 on the VM, then export the Sysmon log to JSON with the provided export script. Light mode: use /lab/data/chain.json. Count events by ID.",ok:"out/notes.md lists event counts per Sysmon ID and the time range.",h:["<code>jq -r '.EventID' chain.json | sort | uniq -c</code>"]},
 {s:"Start from the alerting rundll32.exe process and build the full tree to the root with tree.py (card 2). Write the chain.",ok:"The parent-to-child chain from the document opener to rundll32, linked by ProcessGuid, is in out/notes.md.",h:["Find rundll32's ProcessGuid first.","The chain has five levels."]},
 {s:"For every process in the chain, list network connections (3), DNS queries (22), files created (11) and registry values set (13).",ok:"A table per process with destinations, files and registry keys, including the Run-key persistence.",h:["Filter by ProcessGuid for each event ID.","Registry persistence is under ...\\CurrentVersion\\Run."]},
 {s:"Work it as an EDR alert: using the alert export (or the MDE console if you enrolled), write the response you'd take, in order, with reasons: isolate or not, what to block, what to collect, who to tell.",ok:"out/response.md with an ordered action list and the reason for each.",h:["Consider: is the device critical? Is the attacker still active? What's the blast radius?"]},
 {s:"Write out/wazuh-gaps.md: which of your response actions Wazuh alone could do, which it couldn't, and the workaround. Then run ./check.sh.",ok:"./check.sh passes (chain, persistence key, network destination and files found; response and gaps files present).",h:["Card 4 lists the capabilities; check the Wazuh docs for anything you're unsure of."]}
 ],
 accept:["out/notes.md with the process tree and per-process activity","out/response.md, ordered and reasoned","out/wazuh-gaps.md","./check.sh passing"],
 stretch:"Download one dataset from OTRF Security Datasets (for example a credential-access one), build its process tree, and map each step to ATT&CK. If you enrolled in an MDE trial, write one custom detection in KQL that would catch the lab chain at the earliest step.",
 done:"Paste the process chain, the persistence key you found, your first three response actions, and the main Wazuh gap."},
boss:["List eight Sysmon event IDs and what each records, and explain why ProcessGuid beats PID for building trees.","Describe the normal parent of svchost.exe, lsass.exe and explorer.exe, and three parent-child pairs that would make you open an investigation.","Explain what an EDR adds beyond Sysmon plus a SIEM, and how you would contain a compromised laptop if you only had Wazuh."]
});
