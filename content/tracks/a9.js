/* Lap: Group Policy and Windows operations (a9). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a9",track:"sys",name:"Group Policy and Windows operations",
goal:"Push settings to many Windows machines with Group Policy, prove they applied, read the Windows event logs, and keep the fleet patched.",
res:[["Microsoft Learn: gpresult command","https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/gpresult"],["Microsoft Learn: Events to monitor in Active Directory","https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/appendix-l--events-to-monitor"],["Microsoft Learn: Manage updates with WSUS","https://learn.microsoft.com/en-us/windows/deployment/update/waas-manage-updates-wsus"],["Microsoft security bulletin MS16-072 (Group Policy change)","https://learn.microsoft.com/en-us/security-updates/securitybulletins/2016/ms16-072"],["Microsoft security bulletin MS17-010 (the SMB patch WannaCry used)","https://learn.microsoft.com/en-us/security-updates/securitybulletins/2017/ms17-010"],["Videos: Group Policy explained","https://www.youtube.com/results?search_query=group+policy+explained+windows+server+gpo+tutorial"]],
work:"With your lead's OK, ask for read-only access to the Group Policy Management console (or ask an admin to show you). Pick one GPO that applies to your own laptop, run gpresult /r on your laptop, and write down which GPOs applied, which were filtered out and why. Do not edit any policy.",
cards:[
{id:"a9c1",hat:"p",t:"How Group Policy reaches a machine",
 pred:"You link a new GPO to the OU that holds the Sales laptops. One Sales laptop never gets the setting. Name three different reasons that could happen.",
 basics:`<p>A <b>Group Policy Object (GPO)</b> is a bundle of settings (password rules, a mapped drive, a firewall rule, a desktop wallpaper) stored on the domain controllers. You <b>link</b> a GPO to a site, the domain, or an <b>OU</b> (organisational unit, a folder of users or computers in Active Directory). Every computer and user under that link pulls the settings and applies them.</p>`,
 why:`<p>One admin cannot click through settings on 500 machines. Group Policy is how Windows estates have been managed for over twenty years, and "why didn't my policy apply?" is one of the most common tickets a junior Windows admin gets.</p>
<p><b>A real case:</b> in June 2016 Microsoft released security update <b>MS16-072</b>. It changed how user policies are fetched: the computer account, not just the user, now had to be able to read the GPO. Many organisations had removed <i>Authenticated Users</i> from a GPO's permissions to target it at one group (security filtering). After the patch, those user GPOs silently stopped applying across their estates: drive maps and settings vanished. The fix was to give <i>Domain Computers</i> (or Authenticated Users) read permission on the GPO. The lesson: you must understand filtering and permissions, not only links.</p>`,
 how:`<p><b>Order of application: LSDOU.</b> Local policy, then Site, then Domain, then OU (parent OU, then child OU). Later wins, so the GPO closest to the object wins on a conflict. Two exceptions: <b>Enforced</b> on a link makes it win against lower links, and <b>Block inheritance</b> on an OU stops higher links (except Enforced ones).</p>
<p><b>Computer vs user settings.</b> Computer settings apply at boot and refresh; user settings apply at logon and refresh. A GPO linked to an OU of <i>computers</i> does nothing with its <i>user</i> half unless you use loopback processing.</p>
<p><b>Filtering.</b> Security filtering: the computer or user must have <i>Read</i> and <i>Apply group policy</i> on the GPO. WMI filtering: a query such as "only Windows 11" must return true.</p>
<p><b>Refresh.</b> Background refresh every <b>90 minutes plus a random 0 to 30 minutes</b> on members; every 5 minutes on domain controllers. <code>gpupdate /force</code> refreshes now. Some settings (software install, folder redirection) only apply at boot or logon.</p>
<p><b>Where it lives.</b> The GPO's settings are files in <code>\\\\domain\\SYSVOL\\domain\\Policies\\{GUID}</code>, replicated between domain controllers by DFSR. If SYSVOL replication is broken, different DCs hand out different versions.</p>`,
 code:[{t:"See what applied, and why something didn't (on the client)",src:`gpresult /r                        # summary: applied and filtered GPOs for computer and user
gpresult /scope computer /v        # verbose computer side, including denied GPOs and reasons
gpresult /h C:\\Temp\\gp.html /f     # full HTML report; open it in a browser
gpupdate /force                    # refresh now (some settings need a reboot or logoff)
# PowerShell, on a machine with RSAT:
Get-GPResultantSetOfPolicy -ReportType Html -Path C:\\Temp\\rsop.html -Computer WS1`,note:"In the gpresult output, look at 'Applied Group Policy Objects' and 'The following GPOs were not applied because they were filtered out' with the reason (Denied (Security), WMI filter, Empty)."},
 {t:"Create, link and inspect a GPO from PowerShell (on the DC)",src:`Import-Module GroupPolicy
New-GPO -Name "Sales - screen lock" | New-GPLink -Target "OU=Sales,DC=lab,DC=local"
Set-GPRegistryValue -Name "Sales - screen lock" -Key "HKCU\\Software\\Policies\\Microsoft\\Windows\\Control Panel\\Desktop" -ValueName ScreenSaveTimeOut -Type String -Value 600
Get-GPInheritance -Target "OU=Sales,DC=lab,DC=local"     # which GPOs reach this OU, in order
Get-GPPermission -Name "Sales - screen lock" -All          # security filtering
Backup-GPO -Name "Sales - screen lock" -Path C:\\GPOBackups # always back up before editing`,note:"This GPO sets a user (HKCU) value but is linked to an OU. It only takes effect for users in that OU, or for users on computers in it if loopback is on."}],
 breaks:[
 ["GPO shows 'Denied (Security)' in gpresult","Security filtering: the computer or user lacks Read/Apply","<code>Get-GPPermission -All</code>; add the group, and make sure Domain Computers can Read (the MS16-072 rule)"],
 ["User settings ignored on a computer OU","User half of a GPO only applies to user objects under the link","Move the link to the users' OU, or enable loopback processing (Merge or Replace) deliberately"],
 ["Works on one DC's clients, not another's","SYSVOL not replicated between DCs","<code>dcdiag /test:sysvolcheck</code> and DFSR events (Event Viewer: DFS Replication); compare GPO version numbers per DC"],
 ["Setting reverts after a few hours","Another GPO with higher precedence sets the opposite","HTML gpresult shows the 'Winning GPO' per setting; fix the order or remove the duplicate"],
 ["Policy applied but app ignores it","Setting needs a reboot or logoff, or the app reads a different key","Check the setting's help text in the editor; reboot; check the registry key the app reads"]],
 prod:`<p>Real estates keep GPOs few and named by purpose ("Baseline - Workstations", "Sales - drive maps"), back them up before changes, and test a change on a pilot OU first. Microsoft's <b>Security Compliance Toolkit</b> ships baseline GPOs you import and then adjust. Larger teams track GPO changes through change requests, and many now move device settings to <b>Intune</b> configuration profiles for laptops that are rarely on the office network. Both often run side by side for years.</p>`,
 apply:`<p>In the lab, create two GPOs that set opposite wallpapers: one linked to the domain, one to the Sales OU. Predict which wins on a Sales computer, check with <code>gpresult /h</code>, then set Enforced on the domain link and predict again.</p>`,
 quiz:[{q:"A GPO linked at the domain sets screen lock to 15 minutes. A GPO linked to the Sales OU sets 5 minutes. Neither is Enforced. What does a Sales laptop get?",o:["15 minutes","5 minutes","Whichever was created last","Neither; conflict means no setting"],a:1,w:"LSDOU: the OU link is processed last, so it wins unless the domain link is Enforced."},
  {q:"gpresult lists your GPO under 'filtered out: Denied (Security)'. What is the first thing to check?",o:["The WMI filter","The GPO's permissions (security filtering)","DNS","The OU link order"],a:1,w:"Denied (Security) means the object lacks Read or Apply group policy on the GPO."},
  {q:"After a monthly patch, user drive maps from a GPO filtered to 'Sales Users' stop applying. Computers can't read the GPO. What fixes it?",o:["Re-link the GPO","Give Domain Computers (or Authenticated Users) Read on the GPO","Run gpupdate on the DC","Disable the patch"],a:1,w:"Since MS16-072, user policy is fetched in the computer's context, so the computer needs Read."}],
 watch:"group policy processing order lsdou gpresult troubleshooting"},

{id:"a9c2",hat:"p",t:"Read the Windows event logs",
 pred:"A user says their account keeps locking every morning. Which log would you open, on which machine, and what event would you search for?",
 basics:`<p>Windows records what happens in <b>event logs</b>. The main ones are <b>System</b> (drivers, services, shutdowns), <b>Application</b> (programs), and <b>Security</b> (logons, account changes; needs auditing turned on). Each entry has a source, an <b>event ID</b> (a number for that kind of event), a level (Information, Warning, Error), a time and details. You read them in Event Viewer or with PowerShell.</p>`,
 why:`<p>Most Windows problems leave a trace in the event log before anyone opens a ticket: a service that crashed, a disk that reported errors, a password that was typed wrong 50 times. Admins who can search the logs answer "what happened at 09:12?" in minutes.</p>
<p><b>A generic scenario (not a specific incident):</b> a user's account locks every morning at 09:00. The cause is almost always an old password saved somewhere: a phone's mail app, a mapped drive with stored credentials, a scheduled task. The domain controller's Security log records event <b>4740</b> (account locked out) with the <i>Caller Computer Name</i>, which points straight at the device sending the bad password.</p>`,
 how:`<p><b>Event IDs worth knowing by heart:</b></p>
<table><tbody>
<tr><td>4624 / 4625</td><td>Logon success / failure (Security). Logon type 2 = at the keyboard, 3 = network, 10 = Remote Desktop</td></tr>
<tr><td>4740</td><td>Account locked out (on the DC holding the PDC emulator role)</td></tr>
<tr><td>4720 / 4728 / 4732</td><td>User created / added to a global group / added to a local group</td></tr>
<tr><td>1074 / 6008</td><td>Planned shutdown with who and why / unexpected shutdown (System)</td></tr>
<tr><td>7034 / 7036</td><td>Service crashed / service changed state (System)</td></tr>
<tr><td>1502 / 1085 / 1129</td><td>Group Policy processing results and failures (System, source GroupPolicy)</td></tr>
<tr><td>153 / 129 / 7</td><td>Disk I/O retried / storage reset / bad block (System)</td></tr>
</tbody></table>
<p><b>Filtering is the skill.</b> Logs are big. Always filter by log, event ID and time window. <code>Get-WinEvent -FilterHashtable</code> filters at the source and is far faster than piping everything into <code>Where-Object</code>.</p>
<p><b>Size and retention.</b> The Security log defaults to about 20 MB on many versions and overwrites the oldest entries. On a busy DC that can be a few hours. Production sites forward events to a central collector or SIEM.</p>`,
 code:[{t:"Search the logs with PowerShell",src:`# Lockouts in the last 24 hours (run on a DC), with the computer sending the bad password
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740; StartTime=(Get-Date).AddDays(-1)} |
  Select-Object TimeCreated, @{n='User';e={$_.Properties[0].Value}}, @{n='From';e={$_.Properties[1].Value}}

# Unexpected shutdowns and who shut it down
Get-WinEvent -FilterHashtable @{LogName='System'; Id=6008,1074} -MaxEvents 20 | Format-List TimeCreated, Id, Message

# Service crashes this week
Get-WinEvent -FilterHashtable @{LogName='System'; Id=7034; StartTime=(Get-Date).AddDays(-7)}

# Failed logons by account, top 10
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625; StartTime=(Get-Date).AddHours(-6)} |
  Group-Object { $_.Properties[5].Value } | Sort-Object Count -Descending | Select-Object -First 10 Count, Name`,note:"Properties[n] index positions differ per event ID. Check them once with <code>$e.Properties</code> or the event's XML view before trusting a script."},
 {t:"Log size and quick checks from cmd",src:`wevtutil gl Security                  # current max size and retention
wevtutil sl Security /ms:1073741824   # raise max size to 1 GB (needs admin)
wevtutil qe System /q:"*[System[(EventID=6008)]]" /c:5 /rd:true /f:text`,note:"Raising the Security log size is one of the first changes on a new DC. Forwarding to a collector is the real fix."}],
 breaks:[
 ["No 4625 events at all","Logon failure auditing is not enabled","<code>auditpol /get /category:\"Logon/Logoff\"</code>; enable via the Advanced Audit Policy in a GPO"],
 ["Lockout source shows a DC or blank","The bad password came through another service (Exchange, VPN, RADIUS)","Check that server's own logs and 4625 events, which show the client IP"],
 ["Events from last week are gone","Log overwritten at its size limit","<code>wevtutil gl Security</code>; raise the size and forward events centrally"],
 ["Script returns wrong user names","Properties index differs between event IDs or versions","Open one event's XML (Details tab) and map field names before parsing"]],
 prod:`<p>Teams forward events with <b>Windows Event Forwarding</b> (built in) or an agent (Splunk Universal Forwarder, Elastic Agent, Microsoft Sentinel's agent) to one place, keep them for months, and alert on patterns: many 4625s, a new member of Domain Admins (4728 on that group), a cleared log (1102). Microsoft's <i>Events to monitor</i> list is the usual starting point. Sysmon adds process and network detail that the default logs lack.</p>`,
 apply:`<p>In the lab, type a wrong password for a test user five times on the client. Find the 4625 events on the client and DC and the 4740 lockout on the DC, and write the exact PowerShell command that names the client it came from.</p>`,
 quiz:[{q:"Event 4625 with logon type 10. What happened?",o:["A failed logon at the keyboard","A failed Remote Desktop logon","A service failed","A successful network logon"],a:1,w:"4625 is a failed logon; type 10 is RemoteInteractive, i.e. RDP."},
  {q:"Where do you find which device keeps locking an account?",o:["The user's own Application log","Event 4740 on the domain controller (Caller Computer Name)","The DNS log","Event 7036"],a:1,w:"The lockout event on the DC records the computer that sent the bad password."},
  {q:"Your script using Get-WinEvent | Where-Object Id -eq 4625 takes minutes on a DC. Better approach?",o:["Run it at night","Use -FilterHashtable so filtering happens in the event log service","Export to CSV first","Use Event Viewer instead"],a:1,w:"FilterHashtable (or FilterXPath) filters at the source, instead of pulling every event into PowerShell."}],
 watch:"windows event viewer security log event id 4625 4740 powershell get-winevent"},

{id:"a9c3",hat:"p",t:"Patching Windows: WSUS, rings and Windows Update for Business",
 pred:"You patch 300 PCs on the same night and 40 of them fail to boot. What should you have done differently?",
 basics:`<p>Microsoft releases security fixes on <b>Patch Tuesday</b>, the second Tuesday of each month. <b>Patching</b> means getting those updates onto every machine, checking they installed, and rebooting. Tools: <b>WSUS</b> (Windows Server Update Services, an update server you run), <b>Windows Update for Business</b> (cloud policies, often set by Intune), or Configuration Manager.</p>`,
 why:`<p><b>A real case:</b> in March 2017 Microsoft released <b>MS17-010</b>, fixing a flaw in SMBv1. On 12 May 2017 the <b>WannaCry</b> ransomware spread worldwide using that flaw, encrypting machines in hospitals, factories and offices. The UK National Audit Office's report on the NHS found the affected trusts had not applied the available patch (and some ran unsupported Windows 7 or XP). The fix had existed for about two months. Patching on time is one of the most effective security controls a sysadmin owns.</p>
<p>The opposite risk is also real: a bad update can break machines. That is why patching is done in <b>rings</b>, not all at once.</p>`,
 how:`<p><b>Rings (waves):</b> a pilot ring (IT staff, 5 to 10% of machines) gets updates first; after a few days with no issues, a broad ring gets them; critical servers last, in a maintenance window, with a rollback plan. Security updates for exposed systems may skip the wait when exploitation is active.</p>
<p><b>WSUS flow:</b> WSUS syncs the catalogue from Microsoft; an admin <b>approves</b> updates for computer groups; clients (pointed at WSUS by GPO: <i>Specify intranet Microsoft update service location</i>) download, install at the scheduled time and report status. Without regular cleanup, WSUS databases bloat and slow down.</p>
<p><b>Windows Update for Business:</b> no server; you set policies such as "defer quality updates 7 days" and deadlines per ring. Intune's update rings and Windows Autopatch build on this.</p>
<p><b>Measure:</b> compliance = machines with this month's cumulative update / all machines. Track it weekly. Machines that never report (offline, broken agent) are the ones attackers find.</p>`,
 code:[{t:"Check patch state on a machine",src:`Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5   # recent updates
(Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion').DisplayVersion   # e.g. 23H2
[System.Environment]::OSVersion.Version                                     # build number
Get-ItemProperty 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate' -ErrorAction SilentlyContinue  # WSUS settings from GPO
Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired'  # pending reboot?`,note:"The build number plus the update revision (for example 22631.xxxx) tells you which cumulative update is installed. Compare with Microsoft's release-information page."},
 {t:"Fleet compliance report (from a management host, read-only)",src:`$pcs = Get-ADComputer -Filter 'OperatingSystem -like "*Windows*"' | Select-Object -ExpandProperty Name
$report = foreach ($pc in $pcs) {
  try {
    $last = Get-HotFix -ComputerName $pc -ErrorAction Stop | Sort-Object InstalledOn -Descending | Select-Object -First 1
    [pscustomobject]@{Computer=$pc; LastKB=$last.HotFixID; InstalledOn=$last.InstalledOn; Status='OK'}
  } catch {
    [pscustomobject]@{Computer=$pc; LastKB=''; InstalledOn=$null; Status='UNREACHABLE: ' + $_.Exception.Message}
  }
}
$report | Export-Csv C:\\Temp\\patch-report.csv -NoTypeInformation
$report | Where-Object { $_.Status -ne 'OK' -or $_.InstalledOn -lt (Get-Date).AddDays(-35) }`,note:"Unreachable machines are reported, not skipped. A machine you can't query is a compliance gap, not a success."}],
 breaks:[
 ["Clients never appear in WSUS","GPO not applied, wrong WSUS URL or port (8530/8531), firewall","<code>gpresult /r</code>; check the WindowsUpdate policy key; <code>Test-NetConnection wsus -Port 8530</code>"],
 ["Updates download but fail with an error code","Corrupt component store or disk space","Windows Update log (<code>Get-WindowsUpdateLog</code>); <code>DISM /Online /Cleanup-Image /RestoreHealth</code>, then <code>sfc /scannow</code>"],
 ["Machines installed but still vulnerable","Pending reboot","Check the RebootRequired key; set deadlines that force a reboot"],
 ["A patch breaks an app on many PCs","No pilot ring, or the pilot didn't include that app","Pause the ring, uninstall (<code>wusa /uninstall /kb:NNN</code>) on affected PCs, add app owners to the pilot"]],
 prod:`<p>Common practice: pilot within 1 to 3 days of Patch Tuesday, broad deployment within 1 to 2 weeks, servers in monthly windows, and emergency out-of-band patching for actively exploited flaws (CISA's Known Exploited Vulnerabilities list is a good trigger). Reports go to management monthly. Windows Autopatch, Intune and Configuration Manager are the usual tools today; WSUS is still common on-premises, but Microsoft has announced it is deprecated (no new features), so check its current status before building a new design on it.</p>`,
 apply:`<p>Write a one-page patch policy for a 200-PC office: rings, who is in each, timings after Patch Tuesday, reboot deadlines, emergency process, and how compliance is reported. Then run the compliance script in the lab and include its output.</p>`,
 quiz:[{q:"Why patch in rings instead of all machines at once?",o:["It is faster","A bad update is caught on a small group before it hits everyone","Licences require it","WSUS can't handle more"],a:1,w:"Rings limit the blast radius of a faulty update while still patching quickly."},
  {q:"WannaCry spread in May 2017 using a flaw that MS17-010 fixed in March 2017. What does that show?",o:["Patches don't help","Unpatched machines stayed exposed for months after a fix existed","Only servers were affected","Antivirus is enough"],a:1,w:"The patch was available about two months earlier; unpatched systems were the ones hit."},
  {q:"A PC shows this month's update installed but a scanner still flags it as vulnerable. Most likely?",o:["The scanner is wrong","A reboot is pending, so the new files aren't active","The update was for another product","DNS"],a:1,w:"Many updates replace files only at reboot; until then the old code runs."}],
 watch:"wsus windows update for business patch rings tutorial"},

{id:"a9c4",hat:"p",t:"Remote Windows admin with PowerShell",
 pred:"You must check free disk space on 50 servers. How would you do it without logging into each one?",
 basics:`<p><b>PowerShell remoting</b> lets you run commands on other Windows machines. It uses <b>WinRM</b> (Windows Remote Management) over HTTP port 5985 or HTTPS 5986, with Kerberos authentication in a domain. <code>Enter-PSSession</code> opens an interactive shell; <code>Invoke-Command</code> runs a script block on many machines at once and returns objects.</p>`,
 why:`<p>Logging into servers one by one with Remote Desktop is slow, error-prone and leaves no record. Remoting turns "check 50 servers" into one command, and the same script can run again next month. It is also how most Windows automation (and configuration tools) talk to machines.</p>
<p>Attackers use remoting too, which is why it should be limited to admin groups, logged (PowerShell script block logging, event 4104) and not opened to the internet.</p>`,
 how:`<p><b>Turn it on:</b> <code>Enable-PSRemoting</code> on each server, or a GPO (WinRM service automatic, firewall rule for 5985 from admin subnets). Server editions enable it by default.</p>
<p><b>Fan-out:</b> <code>Invoke-Command -ComputerName (list) -ScriptBlock {...}</code> runs in parallel (32 at a time by default, <code>-ThrottleLimit</code> changes it) and tags each result with <code>PSComputerName</code>.</p>
<p><b>Authentication:</b> Kerberos in a domain. The "double hop" problem: inside a remote session you can't reach a third machine with your credentials (Kerberos doesn't delegate by default). Work around it by running the command from your own machine against each target, or with constrained delegation set up deliberately.</p>
<p><b>Objects, not text:</b> results are objects, so you sort, filter and export them without parsing.</p>`,
 code:[{t:"Fleet checks in one command",src:`$servers = 'dc1','ws1'     # or: (Get-ADComputer -Filter 'OperatingSystem -like "*Server*"').Name
Invoke-Command -ComputerName $servers -ScriptBlock {
  Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" |
    Select-Object DeviceID, @{n='FreeGB';e={[math]::Round($_.FreeSpace/1GB,1)}}, @{n='FreePct';e={[math]::Round(100*$_.FreeSpace/$_.Size)}}
} | Sort-Object FreePct | Format-Table PSComputerName, DeviceID, FreeGB, FreePct

Invoke-Command -ComputerName $servers -ScriptBlock { Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -ne 'Running' } }
Invoke-Command -ComputerName $servers -ScriptBlock { (Get-CimInstance Win32_OperatingSystem).LastBootUpTime }`,note:"The second command lists automatic services that are not running: a quick health check after a reboot or patch night."},
 {t:"Check and secure remoting",src:`Test-WSMan ws1                                  # is WinRM answering?
Test-NetConnection ws1 -Port 5985
Get-PSSessionConfiguration | Select-Object Name, Permission   # who may connect
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-PowerShell/Operational'; Id=4104} -MaxEvents 5`,note:"Event 4104 records script blocks that ran, once script block logging is enabled by GPO. Security teams rely on it."}],
 breaks:[
 ["'WinRM cannot complete the operation'","WinRM service off, firewall, or name not resolving","<code>Test-WSMan</code>, <code>Test-NetConnection -Port 5985</code>, <code>Resolve-DnsName</code>"],
 ["Access denied inside a session reaching a file share","Kerberos double hop","Run the command from your machine against the share's server, or configure resource-based constrained delegation"],
 ["Works by name, fails by IP","Kerberos needs names; IPs fall back to NTLM, blocked by default for non-domain targets","Use the DNS name; avoid adding hosts to TrustedHosts as a shortcut"],
 ["Script ran on 48 of 50 servers, no error seen","Errors from failed targets scrolled past","Use <code>-ErrorVariable</code> and report failed computer names explicitly"]],
 prod:`<p>Teams keep admin scripts in a Git repo, run them from a hardened admin workstation or jump host, and use <b>Just Enough Administration (JEA)</b> to give helpdesk staff limited commands without full admin rights. Configuration tools (Ansible's Windows modules, DSC) use WinRM underneath. Remote Desktop is still used, but as the exception.</p>`,
 apply:`<p>Write <code>Get-FleetHealth.ps1</code>: for every server in the lab, report free disk %, last boot time, stopped automatic services, and days since the last hotfix, as one CSV. Unreachable servers must appear in the output with the error.</p>`,
 quiz:[{q:"Which port does PowerShell remoting use by default over HTTP?",o:["22","3389","5985","445"],a:2,w:"WinRM uses 5985 (HTTP) and 5986 (HTTPS). 3389 is RDP."},
  {q:"Inside Enter-PSSession on server A, you can't open \\\\B\\share. Why?",o:["B is down","Kerberos double hop: your credentials aren't delegated from A to B","SMB is disabled","You need RDP"],a:1,w:"By default, credentials don't flow onward from a remote session to a third machine."},
  {q:"Why is Invoke-Command against 50 servers better than RDP into each?",o:["It looks nicer","It runs in parallel, returns objects you can sort and export, and is repeatable","RDP is insecure by design","It needs no permissions"],a:1,w:"Remoting scales, gives structured results and can be scripted and reviewed."}],
 watch:"powershell remoting invoke-command winrm tutorial"}
],
lab:{t:"Run a small Windows estate: policy, logs, patching",where:"~/pitstop-labs/sys/a9",
 pred:"Before starting: if a GPO is linked to the domain and another to an OU with the opposite setting, which applies on a machine in the OU? What would make the domain one win?",
 setupNote:`<p>This lab runs two Windows VMs with Vagrant using Microsoft's free evaluation images: <b>dc1</b> (Windows Server 2022 evaluation, promoted to a domain controller for <code>lab.local</code>, with OUs <i>Sales</i> and <i>IT</i>, test users and groups) and <b>ws1</b> (Windows 11 or Windows Server evaluation, joined to the domain and placed in the Sales OU). It needs about <b>16 GB RAM</b> and 60 GB free disk, and the first download is large. Evaluation editions expire after 180 days; rebuild with <code>./down.sh && ./up.sh</code>. The checker connects to dc1 over WinRM and reads GPO links, permissions and event logs.</p>`,
 setup:`cd ~/pitstop-labs/sys/a9 && ./up.sh`,
 steps:[
 {s:"Log into dc1 (vagrant rdp dc1, or vagrant powershell dc1). Create a GPO 'Sales - screen lock' that sets a 10-minute screen saver timeout, linked to OU=Sales. On ws1, run gpupdate /force and prove it applied with gpresult.",ok:"gpresult /r on ws1 lists 'Sales - screen lock' under applied user GPOs for a Sales user.",h:["It is a user setting, so log into ws1 as a user who lives in the Sales OU.","<code>Get-GPInheritance -Target 'OU=Sales,DC=lab,DC=local'</code> shows the link."]},
 {s:"Recreate the MS16-072 problem: change security filtering so only the group 'Sales Users' can read and apply the GPO (remove Authenticated Users). Predict whether it still applies, test, then fix it correctly.",ok:"You record that it stopped applying, show the gpresult reason, and fix it by granting Domain Computers Read without Apply.",h:["<code>Set-GPPermission -Name ... -TargetName 'Domain Computers' -TargetType Group -PermissionLevel GpoRead</code>","The checker looks for Domain Computers having GpoRead on this GPO."]},
 {s:"Create a conflict: a domain-linked GPO sets the timeout to 20 minutes. Predict the result on ws1, check the winning GPO in an HTML gpresult, then set Enforced on the domain link and check again.",ok:"Two HTML reports showing the winning GPO before and after Enforced, with your prediction written beside each.",h:["<code>Set-GPLink -Name ... -Target 'DC=lab,DC=local' -Enforced Yes</code>","Remove Enforced afterwards so the next steps are clean."]},
 {s:"Lock out the test user 'jdoe' by typing a wrong password five times on ws1. Find the 4740 event on dc1 and name the source computer with one PowerShell command. Unlock the account.",ok:"Your command prints the time, user jdoe and caller computer WS1; the account is unlocked again.",h:["The lab sets the lockout threshold to 5 attempts.","<code>Unlock-ADAccount jdoe</code>"]},
 {s:"Write Get-FleetHealth.ps1 (card 4) and run it against dc1 and ws1 from dc1. Add a fake name 'ws9' to the list and make sure it shows as unreachable. Then run ./check.sh.",ok:"The CSV has rows for dc1, ws1 and ws9 (unreachable with the error), and ./check.sh passes every step.",h:["Wrap each target in try/catch, or use -ErrorVariable.","Save the script and CSV in the lab folder's work/ directory, where the checker looks."]}
 ],
 accept:["Screenshots or text of gpresult before and after each change, with your predictions.","Get-FleetHealth.ps1 and its CSV in your portfolio repo.","A one-page patch policy (card 3) for a 200-PC office."],
 stretch:"Add the WSUS role on dc1 (needs about 40 GB more disk), point ws1 at it with a GPO, approve one update for a 'Pilot' computer group, and show ws1 reporting to WSUS.",
 done:"Paste the gpresult evidence for the filtering problem and fix, your lockout command and output, and the check.sh result."},
boss:["Explain LSDOU, Enforced and Block inheritance, and give one example where a GPO linked higher up still wins.","A user account locks every morning. Describe exactly how you find the cause, which event IDs on which machines, and three likely culprits.","Design patch rings for 300 PCs and 20 servers, and explain how you'd prove compliance to a manager each month."]
});
