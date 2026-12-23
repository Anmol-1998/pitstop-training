/* Lap: Windows for defenders (s2). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s2",track:"sec",name:"Windows for defenders",
goal:"Read the Windows Security event log like an analyst: logons (4624, 4625), process creation (4688) and account changes (4720 and friends), and know what normal looks like so abnormal stands out.",
res:[["Microsoft Learn: Event 4624, an account was successfully logged on","https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4624"],["Microsoft Learn: Event 4625, an account failed to log on","https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4625"],["Microsoft Learn: Event 4688, a new process has been created","https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4688"],["Microsoft Learn: advanced security audit policy settings","https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/advanced-security-audit-policy-settings"],["EVTX-ATTACK-SAMPLES (recorded attack event logs)","https://github.com/sbousseaden/EVTX-ATTACK-SAMPLES"],["Hayabusa: fast Windows event log timeline tool","https://github.com/Yamato-Security/hayabusa"],["Chainsaw: hunt through Windows event logs","https://github.com/WithSecureLabs/chainsaw"],["Videos: Windows security event logs for SOC analysts","https://www.youtube.com/results?search_query=windows+security+event+log+4624+4625+soc+analyst"]],
work:"With permission from your IT or security team, ask which Windows audit policies are enabled on company laptops and servers, whether process command lines are logged (4688 with command line, or Sysmon), and how long the Security log is kept before it rolls over. Read only; don't change any policy.",
cards:[
{id:"s2c1",hat:"s",t:"How Windows logs security events",
 pred:"An attacker on a Windows server runs 'wevtutil cl Security'. What do you lose, and what trace might still be left behind?",
 basics:`<p>Windows writes events into <b>logs</b> (also called channels), stored as <code>.evtx</code> files in <code>C:\\Windows\\System32\\winevt\\Logs</code>. The three classic ones are <b>Security</b> (logons, privilege use, account changes), <b>System</b> (services, drivers) and <b>Application</b>. Each event has an <b>Event ID</b> (a number like 4624), a time, a computer name and a block of named fields. You read them in <b>Event Viewer</b>, with PowerShell, or (in a SOC) in the SIEM after they are shipped there.</p>`,
 why:`<p>Most Windows attacks need to log on, start processes, or change accounts. All three can be recorded in the Security log, but <b>only if the audit policy turns them on</b>, and only for as long as the log is big enough to keep them. A generic but very common scenario (not a specific named incident): responders arrive after ransomware and find the Security log holds only the last few hours, because it was left at its default maximum size on a busy server and rolled over. The attacker's first logon, days earlier, is gone.</p><p>Knowing what is logged by default, what isn't, and how big the log is, is the first question an analyst asks on any Windows case.</p>`,
 how:`<p><b>Audit policy</b> decides what goes into the Security log. Modern Windows uses <b>Advanced Audit Policy</b> with about 60 subcategories, each set to Success, Failure, both, or none. Check with <code>auditpol /get /category:*</code>. On domains, policies are pushed by Group Policy.</p>
<p><b>Key events in this lap</b>:</p>
<table><tbody>
<tr><td>4624 / 4625</td><td>Logon success / failure</td><td>Subcategory "Logon"</td></tr>
<tr><td>4634 / 4647</td><td>Logoff / user-initiated logoff</td><td>"Logoff"</td></tr>
<tr><td>4672</td><td>Special privileges assigned to new logon (admin-equivalent)</td><td>"Special Logon"</td></tr>
<tr><td>4688</td><td>New process created (command line only if a separate setting is on)</td><td>"Process Creation", off by default on many builds</td></tr>
<tr><td>4720, 4722, 4724, 4726, 4738</td><td>User created, enabled, password reset, deleted, changed</td><td>"User Account Management"</td></tr>
<tr><td>4728 / 4732 / 4756</td><td>Member added to global / local / universal security group</td><td>"Security Group Management"</td></tr>
<tr><td>1102</td><td>Security log cleared (written even when the log is cleared)</td><td>always</td></tr>
<tr><td>7045 (System log)</td><td>A service was installed</td><td>always</td></tr>
</tbody></table>
<p><b>Log size</b>: the Security log has a maximum size and overwrites the oldest events when full. Check it with <code>wevtutil gl Security</code> (maxSize in bytes). SOCs ship events to a SIEM within seconds so local roll-over matters less, but the local log is still what you have if shipping broke.</p>
<p><b>Domain controllers</b> record authentication for domain accounts (Kerberos 4768/4769, NTLM 4776); member servers and workstations record the logons that happen on them. You often need both.</p>`,
 code:[{t:"Check what is being logged and how much is kept (PowerShell, as admin)",src:`auditpol /get /category:* | Select-String -Pattern 'Logon|Process Creation|User Account|Security Group'
wevtutil gl Security | Select-String 'maxSize|retention'
# is the command line included in 4688 events? (1 = yes)
Get-ItemProperty 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System\\Audit' -ErrorAction SilentlyContinue |
  Select-Object ProcessCreationIncludeCmdLine_Enabled
# oldest and newest event still in the log
Get-WinEvent -LogName Security -MaxEvents 1 -Oldest | Select-Object TimeCreated
Get-WinEvent -LogName Security -MaxEvents 1 | Select-Object TimeCreated
# was the log ever cleared?
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=1102} -ErrorAction SilentlyContinue | Select-Object TimeCreated, Message`,note:"The gap between the oldest event and now is how far back you can see on this machine. On a busy server it can be hours."},
 {t:"Lab only: turn on the auditing this lap needs",src:`auditpol /set /subcategory:"Logon" /success:enable /failure:enable
auditpol /set /subcategory:"Process Creation" /success:enable
auditpol /set /subcategory:"User Account Management" /success:enable /failure:enable
auditpol /set /subcategory:"Security Group Management" /success:enable
reg add "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System\\Audit" /v ProcessCreationIncludeCmdLine_Enabled /t REG_DWORD /d 1 /f
wevtutil sl Security /ms:1073741824      # 1 GB max size`,note:"On real machines this is done by Group Policy through change control, not by hand."}],
 breaks:[
 ["No 4688 events at all","Process Creation auditing is off","<code>auditpol /get /subcategory:\"Process Creation\"</code>; enable it via GPO"],
 ["4688 events have an empty Process Command Line","The separate command-line setting is off","Enable 'Include command line in process creation events' (registry value above or GPO)"],
 ["Logs only go back a few hours","Small maximum log size on a busy host","<code>wevtutil gl Security</code>; increase size and ship to a SIEM"],
 ["Event 1102 found","Someone cleared the Security log","Treat as suspicious until explained; check who (SubjectUserName) and what happened just before in other logs and the SIEM"],
 ["Can't find a domain user's logon on the workstation","You're looking for Kerberos events on the wrong machine","4768/4769 are on domain controllers; 4624 is on the machine logged into"]],
 prod:`<p>Teams set audit policy through Group Policy using a baseline such as Microsoft's security baselines or the CIS benchmarks, and forward events with Windows Event Forwarding, the Wazuh agent, Elastic Agent or the Splunk forwarder. Many add <b>Sysmon</b> (next laps) for richer process and network detail.</p><p>Trade-off: turning on everything floods the SIEM and costs money (most SIEMs bill by volume). Teams enable the subcategories their detections use and filter noisy ones (for example 4634 logoffs and 5156 firewall permits) at the source.</p>`,
 apply:`<p>On the lab Windows VM (or in the offline dataset), produce a one-paragraph "logging health" note: which of this lap's events are enabled, whether command lines are captured, the Security log's max size, and how many hours or days of history it currently holds.</p>`,
 quiz:[{q:"You see 4688 events but the command line field is empty. Why?",o:["The process had no arguments","The 'include command line' setting is off","4688 never records command lines","The log is corrupted"],a:1,w:"Process Creation auditing and command-line capture are two separate settings."},
  {q:"An attacker clears the Security log. Which event is still written to the new log?",o:["4624","1102","4720","7045"],a:1,w:"Event 1102 'The audit log was cleared' is written as the first entry of the cleared log, with the account that did it."},
  {q:"Where do you look for Kerberos ticket requests (4768, 4769) for domain users?",o:["On the user's workstation","On the domain controllers","On the file server","In the Application log"],a:1,w:"Domain controllers issue Kerberos tickets and log those events."}],
 watch:"windows advanced audit policy security event log explained"},

{id:"s2c2",hat:"s",t:"Logons: 4624, 4625, logon types and failure codes",
 pred:"You see 500 failed logons in 10 minutes. Describe how the pattern would differ between a brute-force attack, a password spray, and a user with an old password saved on their phone.",
 basics:`<p>Event <b>4624</b> means a logon succeeded; <b>4625</b> means it failed. Each has a <b>Logon Type</b> saying how the logon happened (at the keyboard, over the network, over RDP, as a service), the <b>account</b>, the <b>source IP and workstation</b>, and for failures a <b>status code</b> saying why it failed.</p>`,
 why:`<p><b>Microsoft, disclosed January 2024.</b> Microsoft reported that the group it calls Midnight Blizzard used a <b>password spray</b> attack to compromise a legacy, non-production test tenant account that did not have multi-factor authentication, and from there reached a small number of corporate email accounts, including senior leadership. Password spraying tries a few common passwords against many accounts, staying under lockout thresholds, so no single account looks attacked.</p><p>That case was in Microsoft's cloud identity platform, but the same pattern is the bread and butter of on-premises Windows triage: many 4625s across many accounts from one source, followed by a 4624 for one of them. Spotting that sequence is a core SOC skill.</p>`,
 how:`<p><b>Logon types</b> (field LogonType):</p>
<table><tbody>
<tr><td>2</td><td>Interactive (keyboard at the machine)</td></tr>
<tr><td>3</td><td>Network (file share, many admin tools; no desktop)</td></tr>
<tr><td>4 / 5</td><td>Batch (scheduled task) / Service</td></tr>
<tr><td>7</td><td>Unlock</td></tr>
<tr><td>8</td><td>NetworkCleartext (password sent in clear, e.g. IIS basic auth)</td></tr>
<tr><td>9</td><td>NewCredentials (runas /netonly)</td></tr>
<tr><td>10</td><td>RemoteInteractive (RDP)</td></tr>
<tr><td>11</td><td>CachedInteractive (domain logon with cached credentials, no DC reachable)</td></tr>
</tbody></table>
<p><b>Failure codes</b> (4625 Status / SubStatus):</p>
<table><tbody>
<tr><td>0xC000006A</td><td>Correct user, wrong password</td></tr>
<tr><td>0xC0000064</td><td>User name does not exist</td></tr>
<tr><td>0xC0000234</td><td>Account locked out</td></tr>
<tr><td>0xC0000072</td><td>Account disabled</td></tr>
<tr><td>0xC0000071 / 0xC0000193</td><td>Password expired / account expired</td></tr>
<tr><td>0xC000006F / 0xC0000070</td><td>Outside allowed hours / not allowed from this workstation</td></tr>
</tbody></table>
<p><b>Patterns</b>:</p>
<ul><li><b>Brute force</b>: one account, many passwords, one source. Many 0xC000006A, then lockout 0xC0000234.</li>
<li><b>Password spray</b>: many accounts, one or two attempts each, one source (or a few). Mix of 0xC000006A and 0xC0000064 (guessed names). Watch for a 4624 from the same IP afterwards.</li>
<li><b>Stale saved password</b>: one account, regular intervals (every few minutes), from the user's own device or a service. Usually ends in lockout; not an attack, but needs fixing.</li></ul>
<p><b>Normal</b> looks like: type 2/7/11 on workstations during working hours, type 3 from file servers and management tools, type 5 for services, type 10 only to servers by admins. <b>Abnormal</b>: type 10 to a workstation, type 3 with NTLM from a workstation to many others, a 4624 followed by 4672 (admin rights) for an account that is rarely used.</p>`,
 code:[{t:"Failed logons summarised by source IP and account (PowerShell)",src:`$ev = Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625; StartTime=(Get-Date).AddHours(-24)} -ErrorAction SilentlyContinue
$rows = $ev | ForEach-Object {
  $x = [xml]$_.ToXml(); $d = @{}
  $x.Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }
  [pscustomobject]@{ Time=$_.TimeCreated; User=$d.TargetUserName; Ip=$d.IpAddress; Type=$d.LogonType; Sub=$d.SubStatus }
}
# spray signal: one IP, many distinct users
$rows | Group-Object Ip | ForEach-Object {
  [pscustomobject]@{ Ip=$_.Name; Attempts=$_.Count; Users=($_.Group.User | Sort-Object -Unique).Count }
} | Sort-Object Users -Descending | Select-Object -First 10`,note:"Converting each event to XML gives fields by name, which is safer than counting positions in Properties."},
 {t:"Same question on exported EVTX files from Linux (offline triage)",src:`# Hayabusa: timeline of all detections, then just logon failures
./hayabusa csv-timeline -d ./evtx -o timeline.csv
./hayabusa search -d ./evtx -k "4625" | head
# Chainsaw: search event ID 4625 and print as JSON
./chainsaw search -t 'Event.System.EventID: =4625' ./evtx --json | jq -r '.[] | [.Event.EventData.IpAddress, .Event.EventData.TargetUserName, .Event.EventData.SubStatus] | @tsv' | sort | uniq -c | sort -rn | head`,note:"Both tools are free and read .evtx directly. Exact flags change between versions: check --help for the version the lab pins."}],
 breaks:[
 ["Thousands of 4625 from one internal IP, same user, every 5 minutes","Old password saved in a mapped drive, phone mail client or service","Find the source device (WorkstationName, IpAddress); not an attack, but fix it or it hides real attacks"],
 ["4625 IpAddress is '-'","Local logon, or the source wasn't recorded (some NTLM paths)","Check WorkstationName and the domain controller's 4776 events"],
 ["Spray not visible on any single host","Attempts spread across many servers, or against the DC","Aggregate in the SIEM by source IP across hosts and DCs, over a 1-hour window"],
 ["Many type 3 logons look alarming","Type 3 is normal for file shares, GPO, management tools","Baseline: which servers and accounts normally do type 3; alert on new pairs, not on volume alone"],
 ["RDP logon shows as type 3, not 10","Network Level Authentication logs a type 3 first, then type 10","Look for the paired type 10 on the target; don't assume type 3 means no RDP"]],
 prod:`<p>SIEM detections for spraying count distinct target accounts per source within a window (for example more than 10 users in 15 minutes) and raise severity if any succeeded. Domain controller events matter most, because domain authentication happens there. Identity tools (Microsoft Defender for Identity, Entra ID Protection) do this automatically for AD and cloud sign-ins.</p><p>Trade-off: thresholds trade missed slow sprays against noise from misconfigured services. Good teams keep an allow-list of known noisy service accounts with an owner and a review date, not a permanent silence.</p>`,
 apply:`<p>In the lab dataset, find the password spray: the source, the number of accounts tried, the failure codes seen, and whether any account then logged on successfully (and with which logon type). Write it as a three-line triage note.</p>`,
 quiz:[{q:"60 different accounts each get 1 or 2 failed logons from the same IP in 10 minutes, mostly 0xC000006A and some 0xC0000064. What is this?",o:["A user with a stale password","A password spray","Normal service traffic","An account lockout policy"],a:1,w:"Many accounts, few attempts each, one source: the signature of spraying. 0xC0000064 means some guessed names don't exist."},
  {q:"A 4624 with LogonType 10 on a finance user's laptop. What is it?",o:["A scheduled task","Someone logged into the laptop over RDP","A file share access","A cached logon"],a:1,w:"Type 10 is RemoteInteractive (RDP). RDP into ordinary workstations is unusual in most companies and worth checking."},
  {q:"What does SubStatus 0xC0000064 tell you?",o:["Wrong password for a real account","The user name does not exist","The account is locked","The password expired"],a:1,w:"0xC0000064 means no such user, a sign of guessing names (or a typo)."}],
 watch:"4624 4625 logon types password spraying detection windows event log"},

{id:"s2c3",hat:"s",t:"Process creation: 4688, command lines and living off the land",
 pred:"You see 'powershell.exe -nop -w hidden -enc SQBFAFgA...' started by a user. What do the flags mean, and what would you do with the long string?",
 basics:`<p>Event <b>4688</b> records every new process: the program (NewProcessName), its parent (ParentProcessName, on Windows 10 / Server 2016 and later), the user, and, if enabled, the full <b>command line</b>. Attackers often avoid bringing their own tools and instead use programs already on Windows (PowerShell, certutil, rundll32, mshta, wmic). This is called <b>living off the land</b>, and the command line is often the only clue.</p>`,
 why:`<p>A generic but realistic scenario (not a named incident): an alert fires for "encoded PowerShell". The analyst opens 4688 and sees <code>outlook.exe</code> started <code>cmd.exe</code>, which started <code>powershell.exe -enc ...</code>. Decoding the string shows a command that downloads a file from an unfamiliar domain. Without the command line, the event would only say "PowerShell ran", which happens thousands of times a day in a normal company.</p><p>This is why so many CISA advisories list living-off-the-land binaries, and why the command-line setting is one of the first things a SOC asks IT to switch on.</p>`,
 how:`<p><b>Read a 4688 in this order</b>: who (SubjectUserName), what (NewProcessName), started by what (ParentProcessName), with what arguments (CommandLine), how elevated (TokenElevationType: %%1936 full admin token, %%1937 elevated, %%1938 limited).</p>
<p><b>Common PowerShell flags in attacks</b>: <code>-nop</code> (no profile), <code>-w hidden</code> (hidden window), <code>-ep bypass</code> (ignore execution policy), <code>-enc</code> / <code>-e</code> (Base64 of a UTF-16LE command). Encoded commands are not always malicious (some admin tools use them), but they are always worth decoding.</p>
<p><b>Suspicious parent-child pairs</b>: Office apps (winword, excel, outlook) starting cmd, powershell, wscript, mshta; <code>w3wp.exe</code> (IIS) or <code>sqlservr.exe</code> starting a shell (web shell or SQL injection); <code>services.exe</code> starting something from a user folder.</p>
<p><b>Living-off-the-land examples</b> (see the LOLBAS project): <code>certutil -urlcache -f URL file</code> (download), <code>rundll32 file.dll,Entry</code>, <code>mshta http://...</code>, <code>regsvr32 /s /n /u /i:URL scrobj.dll</code>, <code>bitsadmin /transfer</code>, <code>wmic process call create</code>.</p>
<p><b>Discovery bursts</b>: <code>whoami /all</code>, <code>net user /domain</code>, <code>net group "domain admins" /domain</code>, <code>nltest /dclist:</code>, <code>ipconfig /all</code> within a minute from one user are a classic sign of a person, or a script, mapping the environment after getting in.</p>
<p><b>PowerShell's own logs</b> (Microsoft-Windows-PowerShell/Operational): 4104 Script Block Logging records the decoded script text, even for encoded commands. Turn it on alongside 4688.</p>`,
 code:[{t:"Decode an encoded PowerShell command safely (never run it)",src:`# Linux: Base64 decode, then convert UTF-16LE to readable text
echo 'SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACkA' | base64 -d | iconv -f UTF-16LE -t UTF-8; echo
# PowerShell: same, without executing anything
[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACkA'))`,note:"The sample decodes to the start of a classic download-and-run line (IEX (New-Object Net.WebClient)). Decoding is safe; only executing is dangerous. Do it on an analysis machine, not a production server."},
 {t:"Find suspicious parent-child pairs and discovery bursts in 4688 (PowerShell)",src:`$p = Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4688; StartTime=(Get-Date).AddDays(-1)} | ForEach-Object {
  $x = [xml]$_.ToXml(); $d=@{}; $x.Event.EventData.Data | ForEach-Object { $d[$_.Name]=$_.'#text' }
  [pscustomobject]@{ Time=$_.TimeCreated; User=$d.SubjectUserName; Parent=Split-Path $d.ParentProcessName -Leaf; Child=Split-Path $d.NewProcessName -Leaf; Cmd=$d.CommandLine }
}
$office = 'winword.exe','excel.exe','powerpnt.exe','outlook.exe','w3wp.exe'
$shell  = 'cmd.exe','powershell.exe','pwsh.exe','wscript.exe','cscript.exe','mshta.exe','rundll32.exe'
$p | Where-Object { $office -contains $_.Parent -and $shell -contains $_.Child }
$p | Where-Object { $_.Cmd -match 'whoami|net(1)?\\.exe.+(user|group)|nltest|-enc|-e |urlcache|bitsadmin' } | Sort-Object Time`,note:"In a SIEM the same logic becomes a rule. Here it shows exactly which fields the rule relies on."}],
 breaks:[
 ["ParentProcessName missing","Old Windows version (before Windows 10 / Server 2016)","Use Sysmon Event 1, which always records the parent"],
 ["Encoded command decodes to more Base64 or gzip","Layered obfuscation","Decode step by step (CyberChef is the standard tool); check 4104 script block logs, which show the final script"],
 ["Every PowerShell alert is an admin script","No baseline of normal admin activity","List known management tools and service accounts; alert on rare parent-child pairs and new users, not on PowerShell itself"],
 ["Attacker renamed powershell.exe to svchost.exe","Detection keyed on file name only","Check OriginalFileName (Sysmon) or the file hash; also check the path (real svchost is in System32)"]],
 prod:`<p>Most SOCs get process creation from an EDR or Sysmon rather than 4688, because those add hashes, parent command lines and process GUIDs. But 4688 is built in and free, so smaller shops and many SIEM labs rely on it. Detection rules for Office-spawning-shell and encoded PowerShell are among the most common in public rule sets (Sigma, Elastic, Microsoft).</p><p>Trade-off: command lines can contain secrets (passwords passed as arguments). Restrict SIEM access accordingly and teach admins not to pass secrets on the command line.</p>`,
 apply:`<p>In the lab, run the simulated "user opens a document" script that starts a harmless encoded PowerShell command. Find it in 4688, decode it, and write the parent-child chain and the decoded command in your notes. Then find the discovery burst that follows it and list each command with its time.</p>`,
 quiz:[{q:"4688 shows excel.exe as the parent of powershell.exe -w hidden -enc .... What's your first action?",o:["Ignore it, PowerShell is normal","Decode the command (without running it) and check what it did next on that host","Reimage every PC","Block Excel"],a:1,w:"Office spawning hidden encoded PowerShell is a strong signal. Decode it and follow the process and network activity that came after."},
  {q:"What encoding does PowerShell -EncodedCommand use?",o:["Base64 of UTF-8","Base64 of UTF-16LE","Hex","ROT13"],a:1,w:"PowerShell expects Base64 of a UTF-16LE string, which is why decoded text without conversion shows dots or nulls between letters."},
  {q:"A process named svchost.exe runs from C:\\Users\\Public\\. Why is that suspicious?",o:["svchost never runs","The real svchost.exe lives in C:\\Windows\\System32; a copy elsewhere is masquerading","Public folders are read-only","It isn't suspicious"],a:1,w:"Attackers name malware after system binaries. The path (and the hash or signature) gives it away."}],
 watch:"4688 process creation command line living off the land powershell encoded"},

{id:"s2c4",hat:"s",t:"Account and group changes: 4720, 4732 and the persistence trail",
 pred:"At 02:13 a new local user 'support$' is created and added to Administrators. Which events would you expect, and what would you check to decide whether IT did it?",
 basics:`<p>When an account is created, enabled, changed, reset or deleted, or added to a group, Windows writes an event naming <b>who did it</b> (Subject) and <b>to whom</b> (Target). Attackers create accounts or add themselves to admin groups so they can come back later. Admins do the same things legitimately every day, so the question is always: <b>was this expected?</b></p>`,
 why:`<p>CISA's #StopRansomware advisories repeatedly describe attackers creating new accounts or adding accounts to administrator groups after getting in, to keep access and to run their tools with full rights. The events that record this (4720, 4732, 4728) are on by default in most audit baselines and are cheap to alert on.</p><p>A generic scenario (not a named incident) that analysts see often: a new account is created at night by a helpdesk technician's account that is normally used only in office hours, added to a privileged group within a minute, and used for an RDP logon ten minutes later. Each event alone could be routine; the sequence is not.</p>`,
 how:`<p><b>The events</b>:</p>
<table><tbody>
<tr><td>4720</td><td>A user account was created</td></tr>
<tr><td>4722</td><td>A user account was enabled</td></tr>
<tr><td>4723 / 4724</td><td>User changed own password / an admin reset someone's password</td></tr>
<tr><td>4725 / 4726</td><td>Account disabled / deleted</td></tr>
<tr><td>4738</td><td>A user account was changed (e.g. 'password never expires' set)</td></tr>
<tr><td>4740</td><td>Account locked out (on the DC; shows the caller computer)</td></tr>
<tr><td>4728 / 4732 / 4756</td><td>Member added to a global / local / universal security group</td></tr>
<tr><td>4729 / 4733 / 4757</td><td>Member removed from those groups</td></tr>
</tbody></table>
<p>Domain accounts and domain groups are logged on <b>domain controllers</b>; local accounts and local groups (like the machine's Administrators) on <b>that machine</b>.</p>
<p><b>Five questions for every change</b>: Who did it (SubjectUserName, and their logon ID to link back to their 4624)? When (working hours? change window?)? From where (which host, which logon type)? Is there a ticket or change request? What happened next (logon with the new account, more group changes)?</p>
<p><b>High-value groups</b> to alert on: Domain Admins, Enterprise Admins, Schema Admins, Administrators (built-in and local), Backup Operators, Account Operators, DnsAdmins, and any group that controls your EDR or backups.</p>
<p><b>Linking events</b>: the SubjectLogonId in a 4720 matches the TargetLogonId in the 4624 when that admin logged on. Following it tells you how the actor got there (RDP from where? network logon from which IP?).</p>`,
 code:[{t:"Account and group changes in the last 7 days, with who did them (PowerShell)",src:`$ids = 4720,4722,4724,4726,4738,4728,4732,4756
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=$ids; StartTime=(Get-Date).AddDays(-7)} -ErrorAction SilentlyContinue |
ForEach-Object {
  $x=[xml]$_.ToXml(); $d=@{}; $x.Event.EventData.Data | ForEach-Object { $d[$_.Name]=$_.'#text' }
  [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; By=$d.SubjectUserName; LogonId=$d.SubjectLogonId;
    Target=$d.TargetUserName; Member=$d.MemberName; Group=$(if($_.Id -in 4728,4732,4756){$d.TargetUserName}) }
} | Sort-Object Time | Format-Table -AutoSize`,note:"For group events, TargetUserName is the group and MemberName (or MemberSid) is the account added."},
 {t:"Follow the actor back to their logon",src:`$logonId = '0x3e7a12'     # SubjectLogonId from the 4720
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4624} | Where-Object {
  ([xml]$_.ToXml()).Event.EventData.Data | Where-Object { $_.Name -eq 'TargetLogonId' -and $_.'#text' -eq $logonId }
} | Select-Object -First 1 | Format-List TimeCreated, Message`,note:"This tells you the logon type and source IP of the session that made the change: the next pivot in the investigation."}],
 breaks:[
 ["New account alert every morning","Onboarding by HR/IT is normal","Correlate with the HR feed or ticket system; alert on accounts created outside change windows or by unusual actors"],
 ["Group change not found on the workstation","It was a domain group, logged on the DC","Search the DC's Security log or the SIEM for 4728/4756"],
 ["MemberName shows a SID, not a name","Account deleted since, or a foreign security principal","Resolve the SID in AD (<code>Get-ADUser -Identity SID</code>) or search older events"],
 ["Attacker re-enables an old disabled account instead of creating one","Detection only watches 4720","Also alert on 4722 for accounts disabled more than 30 days, and on 4724 resets by unusual actors"]],
 prod:`<p>SOCs keep a list of privileged groups and alert on any membership change, with the change ticket checked during triage. Identity teams add privileged access management (just-in-time admin rights) so permanent membership of Domain Admins becomes rare and every addition is an anomaly. Microsoft Defender for Identity and similar tools flag these changes automatically.</p><p>Trade-off: alerting on every account change in a large company overwhelms tier 1. Focus on privileged groups, off-hours changes and unusual actors, and review the rest weekly as a report.</p>`,
 apply:`<p>In the lab, find every account and group change in the dataset. For each, answer the five questions. Mark one as the likely attacker action and justify it with the sequence of events before and after.</p>`,
 quiz:[{q:"You see 4732 with TargetUserName 'Administrators' and MemberName 'CN=temp1,...' on a workstation. What happened?",o:["temp1 was deleted","temp1 was added to the workstation's local Administrators group","Administrators was renamed","temp1 failed to log on"],a:1,w:"4732 is 'member added to a security-enabled local group'; for group events the target is the group."},
  {q:"A domain account is added to Domain Admins. Where is the event recorded?",o:["On the admin's laptop","On a domain controller (4728)","In the Application log","Nowhere by default"],a:1,w:"Domain group changes are logged by the DC that processed them."},
  {q:"Which field lets you link a 4720 to the logon session that performed it?",o:["EventRecordID","SubjectLogonId matched to TargetLogonId in a 4624","ProcessId","Keywords"],a:1,w:"Logon IDs tie actions to the session, which gives you the logon type and source."}],
 watch:"windows event 4720 4732 4728 account created added to admin group detection"}
],
lab:{t:"Generate, find and explain Windows attack traces",where:"~/pitstop-labs/sec/s2",
 pred:"Before starting: of the four activities you will generate (failed logons, an RDP logon, an encoded PowerShell command, a new admin account), which do you think will be easiest to miss, and why?",
 setupNote:`<p>Two ways to run this lab; <b>check.sh</b> works with either.</p><p><b>Full (needs about 16 GB RAM, 60 GB free disk):</b> <b>up.sh --vm</b> uses Vagrant to start one <b>Windows Server 2022 evaluation</b> VM (Microsoft's free 180-day evaluation image; the first download is several GB), named <code>win-srv</code>, on a host-only network 192.168.56.0/24 at 192.168.56.10. A provisioning script turns on the audit policy from card 1, sets a 1 GB Security log, creates five lab users (alice, bob, carol, dave, erin) with known passwords, and enables RDP. A second script, <code>simulate.ps1</code>, generates the lab activity on demand. You use the VM's console or RDP from your host.</p><p><b>Light (8 GB RAM, Docker only):</b> <b>up.sh</b> with no flag starts one container, <code>evtx</code>, with Hayabusa, Chainsaw, python-evtx and jq, and a folder of pre-recorded .evtx files: the same simulated activity captured from the VM, plus selected files from the public EVTX-ATTACK-SAMPLES repo. Work inside it with <code>docker compose exec evtx bash</code>.</p>`,
 setup:`cd ~/pitstop-labs/sec/s2 && ./up.sh          # light mode (Docker, recorded EVTX)
# or: cd ~/pitstop-labs/sec/s2 && ./up.sh --vm  # full mode (Windows Server eval VM, ~16 GB RAM)`,
 steps:[
 {s:"Logging health: on the VM run the card 1 checks (or in light mode read /lab/evtx/README for the recorded settings). Note which events are enabled, whether command lines are captured, and how far back the Security log goes.",ok:"A 4-line logging health note in out/notes.md.",h:["<code>auditpol /get /category:*</code>","<code>wevtutil gl Security</code>"]},
 {s:"Full mode: from your host, run the spray simulator (<code>./tools/spray.sh</code>, which tries two wrong passwords against all five users over SMB, then the right password for bob) and an RDP logon as carol. Light mode: use spray.evtx and rdp.evtx. Find the spray and the successful logon.",ok:"out/notes.md names the source IP, accounts tried, SubStatus codes seen, and the successful logon with its type.",h:["Group 4625 by IpAddress and count distinct TargetUserName.","bob's success is a type 3 logon; carol's RDP shows a type 3 then a type 10."]},
 {s:"Run <code>simulate.ps1 -Step doc</code> on the VM (or use doc.evtx). It starts a harmless encoded PowerShell command from a fake document opener, then a discovery burst. Find the chain, decode the command, and list the discovery commands with times.",ok:"The parent-child chain, the decoded command and the discovery commands are in out/notes.md.",h:["Filter 4688 by ParentProcessName; the decode one-liner is in card 3.","Discovery commands run within about 60 seconds of each other."]},
 {s:"Run <code>simulate.ps1 -Step persist</code> (or use persist.evtx). Find the new account, the group change, who made them, and the logon session that did it.",ok:"out/notes.md answers the five questions for the account and group change, including the actor's logon type and source.",h:["4720 then 4732; follow SubjectLogonId to the 4624."]},
 {s:"Build the full timeline with Hayabusa into out/timeline.csv, write out/report.md (verdict first: what happened, in order, with event IDs), and run ./check.sh.",ok:"./check.sh passes: notes contain the spray source, the decoded command, the new account name and the actor; timeline.csv exists; report.md has the required headings.",h:["<code>hayabusa csv-timeline -d EVTXDIR -o out/timeline.csv</code>","Check the timeline against your own notes; disagreements are interesting."]}
 ],
 accept:["out/notes.md with logging health, spray, process chain and account change findings","out/timeline.csv from Hayabusa","out/report.md, verdict first, a manager could read","./check.sh passing"],
 stretch:"Turn on PowerShell Script Block Logging (4104) on the VM, rerun the doc step, and compare what 4104 shows against the 4688 command line. Then pick three files from EVTX-ATTACK-SAMPLES you haven't seen and explain each in two sentences.",
 done:"Paste the spray summary, the decoded command, the account change finding, and the first ten lines of your report."},
boss:["Name the logon types 2, 3, 5, 10 and 11, and give one normal and one suspicious example of type 3 and type 10.","Given 200 failed logons, explain how you would tell a brute force from a password spray from a stale saved password, using fields and failure codes.","Explain why 4688 without command lines is weak evidence, and list four settings or log sources that make Windows process activity visible."]
});
