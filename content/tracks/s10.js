/* Lap: Active Directory attacks (s10). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s10",track:"sec",name:"Active Directory attacks",
goal:"Spot password spraying, Kerberoasting and suspicious admin changes in domain controller logs, and explain each attack well enough to know what it leaves behind.",
res:[["Microsoft Learn: advanced security audit policy settings","https://learn.microsoft.com/en-us/windows/security/threat-protection/auditing/advanced-security-audit-policy-settings"],["Microsoft Learn: event 4769, Kerberos service ticket requested","https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4769"],["MITRE ATT&CK T1110.003: Password Spraying","https://attack.mitre.org/techniques/T1110/003/"],["MITRE ATT&CK T1558.003: Kerberoasting","https://attack.mitre.org/techniques/T1558/003/"],["MITRE ATT&CK T1003.006: DCSync","https://attack.mitre.org/techniques/T1003/006/"],["Microsoft: Midnight Blizzard nation-state attack disclosure (January 2024)","https://www.microsoft.com/en-us/security/blog/2024/01/25/midnight-blizzard-guidance-for-responders-on-nation-state-attack/"],["OTRF Security Datasets (recorded attacks)","https://github.com/OTRF/Security-Datasets"],["Videos: Kerberoasting detection event 4769","https://www.youtube.com/results?search_query=kerberoasting+detection+event+4769+soc"]],
work:"With your lead's OK, ask whoever runs Active Directory at work which audit policies are enabled on the domain controllers and where those logs go. Check, read-only, whether events 4769 and 4771 reach your SIEM. If they don't, that gap is worth a short note to the team.",
cards:[
{id:"s10c1",hat:"s",t:"Kerberos and NTLM, as the logs see them",
 pred:"A user logs in to their PC in the morning and then opens a file share. Which events would the domain controller record, and which would the file server record?",
 basics:`<p><b>Active Directory</b> (AD) is the directory of users, computers and groups in most companies. <b>Domain controllers</b> (DCs) check passwords and hand out tickets. Two protocols do the checking: <b>Kerberos</b> (the default: tickets) and <b>NTLM</b> (older: challenge and response, still used as a fallback). Every check leaves an event in the DC's Security log, if auditing is on.</p>`,
 why:`<p>Almost every serious intrusion into a Windows company goes through AD: steal one account, find a path to a more powerful one, then control the domain. You can't spot the attacks in this lap until you know what normal authentication looks like in the logs, because the attacks use the same protocol messages, just in unusual numbers, from unusual places, or with unusual options.</p>`,
 how:`<p><b>Kerberos in three steps:</b></p>
<table><tbody>
<tr><td>1. AS-REQ / AS-REP</td><td>User proves their password to the DC (pre-authentication: a timestamp encrypted with a key derived from the password) and gets a <b>TGT</b> (ticket-granting ticket), valid 10 hours by default</td><td>DC: <b>4768</b> (TGT requested); a bad password gives <b>4771</b> with failure code <code>0x18</code></td></tr>
<tr><td>2. TGS-REQ / TGS-REP</td><td>User shows the TGT and asks for a ticket to a service (identified by its <b>SPN</b>, e.g. <code>cifs/fs01.lab.local</code>). The ticket is encrypted with the <b>service account's</b> password key</td><td>DC: <b>4769</b> (service ticket requested)</td></tr>
<tr><td>3. AP-REQ</td><td>User presents the service ticket to the server</td><td>Server: <b>4624</b> logon type 3 (network)</td></tr>
</tbody></table>
<p><b>NTLM:</b> the server passes the challenge and response to the DC, which logs <b>4776</b> (credential validation). Failed: 4776 with error <code>0xC000006A</code> (bad password) or <code>0xC0000064</code> (no such user).</p>
<p><b>Logon types on 4624/4625</b> tell you how: 2 interactive (keyboard), 3 network (file share, most remote tools), 4 batch (scheduled task), 5 service, 7 unlock, 10 RemoteInteractive (RDP), 11 cached.</p>
<p><b>None of this is logged by default in full.</b> DCs need Advanced Audit Policy: Account Logon (Kerberos Authentication Service, Kerberos Service Ticket Operations, Credential Validation), Logon/Logoff, Account Management, and DS Access for directory changes. Push it by GPO to the Domain Controllers OU and confirm with <code>auditpol</code>.</p>
<p><b>Account names tell you the actor type:</b> names ending in <code>$</code> are computer accounts; <code>krbtgt</code> is the account whose key signs every TGT.</p>`,
 code:[{t:"Check audit policy and read Kerberos events on a DC (PowerShell, read-only)",src:`auditpol /get /category:"Account Logon","Logon/Logoff","Account Management","DS Access"
# last 20 TGT requests and service ticket requests
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4768,4769} -MaxEvents 20 |
  Select-Object TimeCreated, Id, @{n='Account';e={$_.Properties[0].Value}}, @{n='Service/IP';e={$_.Properties[2].Value}}
# turn one event into named fields, which is easier than Properties[n]
$e = Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4769} -MaxEvents 1
([xml]$e.ToXml()).Event.EventData.Data | Format-Table Name, '#text'`,note:"Field positions differ per event ID. The XML view gives names (TargetUserName, ServiceName, TicketEncryptionType, IpAddress); use names in your queries."}],
 breaks:[
 ["No 4769 events at all","Kerberos Service Ticket Operations auditing is off","<code>auditpol /get /subcategory:\"Kerberos Service Ticket Operations\"</code>; enable by GPO on the DC OU"],
 ["4625 events show the file server, not the attacker's IP","NTLM: the server forwarded the check; the DC sees the server","Read the Workstation Name and Source Network Address on the member server's own 4625, or 4776 Workstation field on the DC"],
 ["Huge volume of 4769 from computer accounts","Normal: machines request tickets constantly","Filter out accounts ending in <code>$</code> when hunting user behaviour"],
 ["Security log wraps in hours","Default log size too small for a DC","Raise the Security log max size (GPO) and forward to the SIEM"],
 ["Times don't line up between hosts","Clock skew; Kerberos tolerates only 5 minutes by default","<code>w32tm /query /status</code>; fix time sync from the PDC emulator"]],
 prod:`<p>Companies forward DC Security logs to the SIEM through Windows Event Forwarding, the Wazuh or Elastic agent, or a vendor agent. Microsoft Defender for Identity reads DC traffic and events directly and raises alerts for many attacks in this lap. Without such a product, the detections in the next cards are written by hand in the SIEM, which is exactly the skill an analyst needs.</p>`,
 apply:`<p>In the lab domain, log on to the client as a normal user, open a share on the DC, then RDP to the client from another account. Find the 4768, 4769, 4624 (types 3 and 10) and 4776 events this produced and write the timeline with account, source IP and logon type.</p>`,
 quiz:[{q:"Which event on a DC shows a user requesting a ticket for a specific service?",o:["4624","4768","4769","4720"],a:2,w:"4768 is the TGT; 4769 is a service ticket for a named SPN."},
  {q:"A 4624 event has logon type 10. What happened?",o:["File share access","Remote Desktop logon","Scheduled task ran","Screen unlocked"],a:1,w:"Type 10 is RemoteInteractive, i.e. RDP. Type 3 is network, 4 batch, 7 unlock."},
  {q:"A 4771 event shows failure code 0x18. What does it mean?",o:["Account locked","User doesn't exist","Pre-authentication failed: wrong password","Clock skew"],a:2,w:"0x18 is KDC_ERR_PREAUTH_FAILED, i.e. a bad password over Kerberos. 0x6 is unknown user; 0x25 is clock skew."}],
 watch:"kerberos authentication explained tgt tgs event 4768 4769"},

{id:"s10c2",hat:"s",t:"Password spraying: one password, many accounts",
 pred:"Your lockout policy locks an account after 5 bad passwords in 30 minutes. How could an attacker try a password against 2,000 accounts without locking any of them?",
 basics:`<p><b>Brute force</b> tries many passwords against one account and triggers lockouts. <b>Password spraying</b> turns it around: one or two common passwords (<code>Winter2024!</code>, <code>Company@123</code>) against every account, slowly, so no single account gets enough failures to lock. In a large company, a few accounts almost always use the guessed password.</p>`,
 why:`<p><b>A real case:</b> in January 2024 Microsoft disclosed that the Russian group it calls Midnight Blizzard had, starting in late November 2023, used a password spray to compromise a legacy, non-production test tenant account that didn't have multi-factor authentication. From there the attackers used an OAuth application's access to reach Microsoft corporate email, including senior leadership mailboxes. The first step was a guessable password on a forgotten account, found by spraying slowly from many IP addresses.</p>
<p>Spraying hits on-premises AD (through VPNs, Outlook Web Access, RDP, SMB) and cloud identity (Entra ID, Okta) alike. The log pattern is the same shape in both.</p>`,
 how:`<p><b>The pattern:</b> many <i>different</i> accounts failing with a <i>bad password</i> from one source (or a small set) in a short time, often followed by a <i>success</i> for one of them.</p>
<table><tbody>
<tr><td>Kerberos</td><td><b>4771</b> failure code <code>0x18</code>, many TargetUserName values, one IpAddress</td></tr>
<tr><td>NTLM / member servers</td><td><b>4625</b> with Status <code>0xC000006D</code> and SubStatus <code>0xC000006A</code> (bad password) or <code>0xC0000064</code> (no such user: the attacker's user list has guesses)</td></tr>
<tr><td>DC credential check</td><td><b>4776</b> with error <code>0xC000006A</code></td></tr>
<tr><td>The win</td><td>4768 or 4624 success for one of the sprayed accounts from the same source</td></tr>
</tbody></table>
<p><b>A starting rule:</b> one source IP with bad-password failures for 10 or more distinct accounts in 10 minutes. Brute force looks different: one account, many failures, ending in <b>4740</b> (account locked out).</p>
<p><b>Evasion you should expect:</b> attackers spray from many IPs (residential proxies), keep to one attempt per account per hour, and target protocols with weak logging. So also count distinct accounts failing across the whole domain per hour, and compare with your baseline.</p>
<p><b>What a SOC does on a hit:</b> confirm the source isn't a misconfigured service (an app with a stale password hammering many accounts is rare, but a scanner with a shared credential list is possible), block the source, reset any account that succeeded, revoke its sessions, check what it did next, and enforce MFA on whatever the attacker targeted.</p>`,
 code:[{t:"Find spray patterns on the DC (PowerShell, read-only)",src:`$since = (Get-Date).AddHours(-24)
$ev = Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4771; StartTime=$since} -ErrorAction Stop
$rows = foreach ($e in $ev) {
  $d = @{}; ([xml]$e.ToXml()).Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }
  if ($d.Status -eq '0x18') { [pscustomobject]@{ Time=$e.TimeCreated; User=$d.TargetUserName; IP=$d.IpAddress } }
}
# distinct accounts failed per source IP: a spray shows one IP with many users
$rows | Group-Object IP | ForEach-Object {
  [pscustomobject]@{ IP=$_.Name; Users=($_.Group.User | Sort-Object -Unique).Count; Attempts=$_.Count }
} | Sort-Object Users -Descending | Select-Object -First 10`,note:"ErrorAction Stop makes 'no events found' an error you will see, rather than a silent empty result. If you get that error, check auditing before concluding there was no spray."},
 {t:"The same detection as a SIEM query (Wazuh / Elastic, KQL-style)",src:`event.code:4771 and winlog.event_data.Status:"0x18"
# then visualise: split by winlog.event_data.IpAddress,
# metric = unique count of winlog.event_data.TargetUserName, interval 10m
# alert when unique users per IP per 10m >= 10`,note:"Field names depend on your agent and mapping; check one raw event first."}],
 breaks:[
 ["Spray detection never fires though the lab spray ran","Attacker used NTLM over SMB; you only watched 4771","Also query 4776 on DCs and 4625 on member servers"],
 ["Source IP is the VPN or mail server for every event","The front-end proxies authentication","Pull the real client IP from the VPN, OWA/IIS or Entra sign-in logs"],
 ["Alert fires every morning at 9","A legitimate service with an expired password across many accounts, or users after a password change","Baseline: check the source host; whitelist only with a ticket and an owner"],
 ["One success among the failures was ignored","Analyst stopped at 'blocked the IP'","Always search for successes from the same source and reset those accounts"],
 ["Low-and-slow spray never crosses the threshold","One attempt per account per hour from many IPs","Add a domain-wide hourly count of distinct failing users, compared with baseline"]],
 prod:`<p>Real defences, in order of value: MFA on every external login, blocking legacy authentication protocols that skip MFA, banned-password lists (Entra Password Protection, also available for on-prem AD), and smart lockout. Detections still matter, because forgotten accounts without MFA are exactly what sprays find. Microsoft Defender for Identity and Entra ID Protection raise spray alerts; analysts confirm and respond.</p>`,
 apply:`<p>From the lab's attacker VM, spray one password against the lab user list with netexec, then find it on the DC with the script above. Report the source IP, number of accounts tried, which account succeeded, and the events that prove it.</p>`,
 quiz:[{q:"Which pattern indicates password spraying rather than brute force?",o:["One account, 500 failures, then lockout","One source, 300 different accounts, 1 to 2 failures each","One account, success at 3 a.m.","Many 4624 type 5 events"],a:1,w:"Spraying spreads attempts across accounts to stay under the lockout threshold."},
  {q:"4625 events show SubStatus 0xC0000064 for many accounts. What does that tell you about the attacker?",o:["They have valid passwords","Their user list includes names that don't exist, so they guessed names","The accounts are locked","It's a Kerberos problem"],a:1,w:"0xC0000064 means no such user. Many of these suggest a guessed or scraped username list."},
  {q:"Your spray alert fired and you blocked the IP. What must you still do?",o:["Nothing","Look for any successful logons from that source and reset and revoke those accounts","Lock all accounts","Restart the DC"],a:1,w:"The goal of a spray is one success. Find it before the attacker uses it."}],
 watch:"password spraying detection active directory event 4771 4625"},

{id:"s10c3",hat:"s",t:"Kerberoasting: cracking service accounts offline",
 pred:"Any domain user can request a Kerberos ticket for any service. The ticket is encrypted with the service account's password. Why is that a problem, and what makes some service accounts much riskier than others?",
 basics:`<p>A <b>service account</b> runs a service such as SQL Server under a user account. It has an <b>SPN</b> (service principal name) so clients can ask for tickets to it. In <b>Kerberoasting</b>, an attacker with any normal domain account requests tickets for those SPNs, takes them away, and guesses the password offline at billions of guesses per second. No failed logons, no lockouts: only ticket requests, which look normal one at a time.</p>`,
 why:`<p>Service accounts often have old, human-chosen passwords that never expire, and too many privileges (sometimes Domain Admin). Cracking one gives the attacker that account directly.</p>
<p><b>A real case:</b> according to a September 2025 letter from US Senator Ron Wyden to the Federal Trade Commission, the 2024 ransomware attack on the US hospital operator Ascension involved Kerberoasting to gain privileged access, and the letter criticised Microsoft for still supporting the weak RC4 encryption that makes these tickets easy to crack. MITRE ATT&CK lists Kerberoasting (T1558.003) as used by many ransomware operators and intrusion groups.</p>`,
 how:`<p><b>Why RC4 matters:</b> the ticket's encryption type decides how fast it cracks. RC4-HMAC (type <code>0x17</code>) uses the unsalted NT hash of the password, so cracking is very fast on a GPU (hashcat mode 13100). AES256 (type <code>0x12</code>) is salted and much slower to crack (mode 19700). Attack tools ask for RC4 on purpose. A strong, long random password defeats both.</p>
<p><b>The log signal on the DC: event 4769</b> with:</p>
<table><tbody>
<tr><td>TicketEncryptionType</td><td><code>0x17</code> (RC4) in a domain where normal clients use AES (0x12). The strongest single signal.</td></tr>
<tr><td>ServiceName</td><td>A user-type service account (not ending in <code>$</code>, not <code>krbtgt</code>)</td></tr>
<tr><td>Volume</td><td>One account requesting tickets for many different SPNs in minutes</td></tr>
<tr><td>Status</td><td><code>0x0</code> (success): the attacker gets the ticket and leaves</td></tr>
</tbody></table>
<p><b>Honey SPN:</b> create a fake service account with an SPN that nothing ever uses. Any 4769 for it is almost certainly an attacker enumerating SPNs. Near-zero false positives.</p>
<p><b>AS-REP roasting</b> is the cousin: accounts with "Do not require Kerberos pre-authentication" set hand out crackable material to anyone. Signal: 4768 with PreAuthType <code>0</code>.</p>
<p><b>Fixes:</b> group Managed Service Accounts (gMSA: 120-character random passwords rotated automatically every 30 days); otherwise 25+ character random passwords; set service accounts to AES only (<code>msDS-SupportedEncryptionTypes</code>); remove admin rights from service accounts; find SPN accounts with <code>Get-ADUser -Filter {ServicePrincipalName -like "*"}</code>.</p>`,
 code:[{t:"Find RC4 service ticket requests for user accounts (PowerShell on the DC)",src:`$xpath = "*[System[EventID=4769] and EventData[Data[@Name='TicketEncryptionType']='0x17'] and EventData[Data[@Name='Status']='0x0']]"
Get-WinEvent -LogName Security -FilterXPath $xpath -MaxEvents 500 -ErrorAction Stop | ForEach-Object {
  $d = @{}; ([xml]$_.ToXml()).Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }
  if ($d.ServiceName -notlike '*$' -and $d.ServiceName -ne 'krbtgt') {
    [pscustomobject]@{ Time=$_.TimeCreated; Requester=$d.TargetUserName; Service=$d.ServiceName; IP=$d.IpAddress }
  }
} | Group-Object Requester | Select-Object Name, Count, @{n='Services';e={($_.Group.Service | Sort-Object -Unique) -join ','}}`,note:"Groups RC4 user-service tickets by requester. One normal user asking for five SQL and web service tickets in a minute is the classic Kerberoast shape."},
 {t:"Attack your own lab only: request and crack a service ticket",src:`# on the lab attacker VM (impacket), as a normal lab user
GetUserSPNs.py lab.local/alice:'Passw0rd!' -dc-ip 192.168.56.10 -request -outputfile roast.txt
head -c 120 roast.txt; echo     # $krb5tgs$23$ means RC4 (etype 23 = 0x17)
hashcat -m 13100 roast.txt wordlists/lab-small.txt --force
# defender view afterwards: run the 4769 query above on DC01`,note:"Do this only against the lab domain you built. The point is to see exactly what the DC logs while it happens."},
 {t:"Find roastable accounts before attackers do (RSAT, read-only)",src:`Get-ADUser -Filter {ServicePrincipalName -like "*"} -Properties ServicePrincipalName, PasswordLastSet, msDS-SupportedEncryptionTypes, AdminCount |
  Select-Object SamAccountName, PasswordLastSet, AdminCount, msDS-SupportedEncryptionTypes, ServicePrincipalName
Get-ADUser -Filter {DoesNotRequirePreAuth -eq $true} | Select-Object SamAccountName   # AS-REP roastable`,note:"PasswordLastSet years ago plus AdminCount 1 is the account to fix first."}],
 breaks:[
 ["Kerberoast detection floods with alerts","Old systems or apps that genuinely only support RC4","List the RC4 requesters and services; fix or exclude each with an owner; alert on new ones"],
 ["Attack ran, no RC4 events","Attacker requested AES tickets, or the account is AES-only","Fall back to volume: one requester, many SPNs, short window; and the honey SPN"],
 ["No 4769 at all","Kerberos Service Ticket Operations not audited","Enable success auditing for that subcategory on DCs"],
 ["Service account cracked in minutes","Short human password, RC4 allowed","Move to gMSA, or a 25+ char random password with AES only; reduce its rights"],
 ["Honey SPN alert from a monitoring tool","A legitimate scanner enumerates SPNs","Identify the scanner; exclude that specific source with a ticket"]],
 prod:`<p>Mature teams combine prevention and detection: gMSAs, AES-only service accounts, tiered admin accounts, regular reviews with PingCastle or Purple Knight (free AD health tools), BloodHound to see attack paths, and a honey SPN alert in the SIEM. Defender for Identity flags suspected Kerberoasting directly. Analysts must still be able to read the 4769 evidence and explain why it fired.</p>`,
 apply:`<p>In the lab: Kerberoast the two SPN accounts from the attacker VM, crack the weak one, then write the detection evidence from DC01 (requester, services, encryption type, IP, time). Then fix the weak account (long random password, AES only) and show the next attempt produces an AES ticket that the small wordlist can't crack.</p>`,
 quiz:[{q:"Which 4769 field value is the strongest single sign of Kerberoasting in a modern domain?",o:["Status 0x0","TicketEncryptionType 0x17 (RC4) for a user service account","Logon type 3","ServiceName krbtgt"],a:1,w:"Attack tools request RC4 because it cracks fast; modern clients normally use AES."},
  {q:"Why doesn't Kerberoasting cause account lockouts?",o:["It uses admin rights","Requesting tickets is normal and succeeds; the password guessing happens offline on the attacker's machine","Lockout doesn't apply to Kerberos","It disables auditing"],a:1,w:"The DC sees successful ticket requests only. Guessing happens elsewhere."},
  {q:"What best protects a service account from Kerberoasting?",o:["Renaming it","A gMSA or a long random password with AES-only encryption","Hiding its SPN","Disabling auditing for it"],a:1,w:"A 120-character random password can't be cracked offline, whatever the encryption."}],
 watch:"kerberoasting explained detection gMSA rc4 4769"},

{id:"s10c4",hat:"s",t:"Suspicious admin changes and DCSync",
 pred:"At 02:14 an account added itself to Domain Admins and was removed at 02:31. Nobody noticed the next morning. Which event IDs would have recorded both moves, and why would someone remove themselves?",
 basics:`<p>Attackers who reach admin rights change the directory to keep them: create an account, add someone to a privileged group, reset a password, or grant themselves the right to copy every password hash from a DC (<b>DCSync</b>). Each change writes an event on the DC that made it. Watching a short list of these events is one of the highest-value things a SOC can do.</p>`,
 why:`<p>Privileged group changes are rare in a healthy domain: a few per month, each with a change ticket. That makes them ideal alerts. An add-then-remove within minutes is a known pattern: the attacker used the rights briefly to do something (DCSync, create a backdoor) and tidied up to avoid a daily membership review.</p>
<p><b>A clearly generic scenario</b> (not a specific named incident, but the pattern appears in many public ransomware reports): after weeks inside, an operator adds a helpdesk account to Domain Admins, runs DCSync to collect every hash, removes the account from the group, and returns days later with the krbtgt hash to forge tickets at will. The 4728 and 4729 pair and a 4662 from a non-DC account were the only clear traces.</p>`,
 how:`<p><b>The short watch list</b> (all on DCs, with Account Management and DS Access auditing):</p>
<table><tbody>
<tr><td><b>4728 / 4729</b></td><td>Member added / removed, global security group (Domain Admins)</td></tr>
<tr><td><b>4732 / 4733</b></td><td>Member added / removed, domain-local group (Administrators, Backup Operators)</td></tr>
<tr><td><b>4756 / 4757</b></td><td>Member added / removed, universal group (Enterprise Admins, Schema Admins)</td></tr>
<tr><td><b>4720, 4722, 4738</b></td><td>User created, enabled, changed (look at what changed: UAC flags such as "password not required")</td></tr>
<tr><td><b>4724</b></td><td>Password reset by someone else on an account</td></tr>
<tr><td><b>5136</b></td><td>Directory object modified (attribute-level; needs a SACL): SPN added to a user, GPO changed, AdminSDHolder changed</td></tr>
<tr><td><b>4662</b></td><td>Operation on an object; DCSync shows as replication rights used on the domain object</td></tr>
</tbody></table>
<p><b>DCSync:</b> DCs replicate with each other using the directory replication protocol. Any account granted "Replicating Directory Changes" and "Replicating Directory Changes All" can ask a DC for any password hash, including krbtgt. Signal: <b>4662</b> whose Properties contain <code>1131f6aa-9c07-11d1-f79f-00c04fc2dcd2</code> or <code>1131f6ad-9c07-11d1-f79f-00c04fc2dcd2</code> (those two rights) where the subject account <b>doesn't end in $</b> (a real DC is a computer account). Also watch for those rights being <i>granted</i> to a new account (5136 on the domain root).</p>
<p><b>Context that decides real or benign:</b> who made the change (SubjectUserName), from where (correlate with their 4624 logon and its source IP), at what time, and whether a change ticket exists. Azure AD Connect's sync account legitimately has replication rights: know its name.</p>`,
 code:[{t:"Privileged group changes in the last 7 days (PowerShell on a DC)",src:`$ids = 4728,4729,4732,4733,4756,4757
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=$ids; StartTime=(Get-Date).AddDays(-7)} -ErrorAction Stop | ForEach-Object {
  $d = @{}; ([xml]$_.ToXml()).Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }
  [pscustomobject]@{ Time=$_.TimeCreated; Id=$_.Id; Group=$d.TargetUserName; Member=$d.MemberName; By=$d.SubjectUserName }
} | Sort-Object Time | Format-Table -AutoSize`,note:"Pair adds with removes: same member, same group, minutes apart, outside working hours, is the pattern to escalate."},
 {t:"DCSync by a non-DC account",src:`$xpath = "*[System[EventID=4662]]"
Get-WinEvent -LogName Security -FilterXPath $xpath -MaxEvents 2000 -ErrorAction Stop | ForEach-Object {
  $d = @{}; ([xml]$_.ToXml()).Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }
  if ($d.Properties -match '1131f6aa-9c07-11d1-f79f-00c04fc2dcd2|1131f6ad-9c07-11d1-f79f-00c04fc2dcd2' -and $d.SubjectUserName -notlike '*$') {
    [pscustomobject]@{ Time=$_.TimeCreated; Account=$d.SubjectUserName; Object=$d.ObjectName }
  }
}
# who holds replication rights on the domain root? (read-only)
(Get-Acl "AD:$((Get-ADDomain).DistinguishedName)").Access |
  Where-Object { $_.ObjectType -in '1131f6aa-9c07-11d1-f79f-00c04fc2dcd2','1131f6ad-9c07-11d1-f79f-00c04fc2dcd2' } |
  Select-Object IdentityReference, ObjectType`,note:"4662 for the domain object only appears if a SACL audits it; the lab's GPO sets that up. Expect DCs, and the Azure AD Connect account if you sync to Entra."}],
 breaks:[
 ["Group change alert fires but shows only a SID","Event logged before name resolution, or the member was deleted","Resolve with <code>Get-ADObject -Filter {objectSid -eq 'S-1-5-...'}</code> or check the AD Recycle Bin"],
 ["No 4662 for DCSync in the lab","Directory Service Access not audited, or no SACL on the domain root","Enable DS Access auditing and add an audit entry for Everyone on the domain object"],
 ["DCSync alert for the Entra Connect account every 30 minutes","Directory sync legitimately replicates","Exclude that exact account by name with an owner; alert if its source host changes"],
 ["Group membership looks fine today","Attacker added and removed within minutes","Alert on each event, not on a daily membership snapshot"],
 ["Change made on another DC wasn't seen","Events are logged only on the DC that made the change","Collect Security logs from every DC"]],
 prod:`<p>Teams keep privileged groups nearly empty (tiered admin model, just-in-time access through PAM tools), alert on every change to them, and review the alert against change tickets. Defender for Identity detects DCSync from network traffic as well. After a confirmed DCSync, the response is serious: reset krbtgt twice (with a pause to allow replication), reset all privileged and service account passwords, and assume persistence until proven otherwise. That is an incident (S15), not a ticket.</p>`,
 apply:`<p>In the lab: as the domain admin, add the helpdesk account to Domain Admins and remove it after five minutes; grant a test account replication rights and run <code>secretsdump.py -just-dc-user krbtgt</code> from the attacker VM as that account. Then find all of it on DC01 with the scripts above and write a five-line escalation note.</p>`,
 quiz:[{q:"Which event shows a member added to Domain Admins?",o:["4720","4728","4769","4624"],a:1,w:"Domain Admins is a global security group: 4728 add, 4729 remove. Domain-local groups use 4732/4733, universal 4756/4757."},
  {q:"A 4662 event shows the replication GUID 1131f6ad-... used by account j.smith. Why escalate?",o:["It's normal replication","A user account, not a DC computer account, pulled directory replication: likely DCSync to steal hashes","It's a failed logon","It's Kerberoasting"],a:1,w:"Legitimate replication comes from DC computer accounts (ending in $) and known sync accounts."},
  {q:"Why is an add-then-remove to Domain Admins within 20 minutes at 2 a.m. suspicious even if membership looks normal now?",o:["It isn't","Someone used admin rights briefly and cleaned up to avoid membership reviews","AD does this automatically","It's a time sync issue"],a:1,w:"Snapshots miss short-lived access. Alert on the events themselves."}],
 watch:"detect dcsync event 4662 domain admins group change 4728"}
],
lab:{t:"Attack your own lab domain, then catch every step in the logs",where:"~/pitstop-labs/sec/s10",
 pred:"Before starting: which of the three attacks (spray, Kerberoast, DCSync) do you expect to be hardest to see in the logs, and why?",
 setupNote:`<p>VMs via Vagrant (VirtualBox or libvirt). Needs about <b>16 GB RAM</b> and 60 GB free disk. First run downloads Microsoft evaluation images and takes over an hour. Three VMs on a private host-only network 192.168.56.0/24: <b>DC01</b> (192.168.56.10, Windows Server 2022 evaluation, domain lab.local, Sysmon, an audit GPO for Account Logon, Logon/Logoff, Account Management and DS Access, a SACL on the domain root, about 50 seeded users, two service accounts with SPNs: svc_sql with a weak password from the lab wordlist and svc_web with a long random one, a honey SPN account svc_backup_old, and a helpdesk account), <b>WS01</b> (192.168.56.20, Windows 11 Enterprise evaluation, domain-joined), and <b>ATT01</b> (192.168.56.30, Ubuntu with impacket, netexec, hashcat CPU mode and a small lab wordlist). Optional: if the S5 SIEM is running, the DC forwards its logs to it. Low on RAM? ./up.sh --datasets skips the VMs and loads recorded Kerberoast, spray and DCSync events from OTRF Security Datasets into a local Elastic instance instead (8 GB). Attack only these lab machines.</p>`,
 setup:`cd ~/pitstop-labs/sec/s10 && ./up.sh
# shells: vagrant ssh att01    |   vagrant rdp dc01 (or the VirtualBox console)
# low-RAM option: ./up.sh --datasets`,
 steps:[
 {s:"Baseline: from WS01, log on as a normal user, open \\\\dc01\\share and RDP from another user. On DC01, list the resulting 4768, 4769, 4624 and 4776 events and confirm auditpol shows the required subcategories.",ok:"A short timeline of normal authentication, and an auditpol output with success and failure auditing where needed.",h:["Card 1's commands.","4624 for the RDP logon is on WS01, not the DC."]},
 {s:"Spray: from ATT01, spray one password against users.txt with netexec over SMB, then over Kerberos. Detect both on DC01.",ok:"Source IP, count of distinct accounts, the account that succeeded, and the event IDs used (4771 0x18 for Kerberos; 4776 or 4625 for SMB/NTLM).",h:["<code>nxc smb 192.168.56.10 -u users.txt -p 'Winter2024!' --continue-on-success</code>","Kerberos spraying: <code>nxc ldap ... -k</code> or kerbrute; check which events change."]},
 {s:"Kerberoast: request tickets for all SPNs with GetUserSPNs.py, crack svc_sql with hashcat, then find the requests on DC01, including the honey SPN.",ok:"The cracked password for svc_sql, plus a table of 4769 events: requester, services, encryption type 0x17, IP. The honey SPN appears.",h:["Card 3's commands.","If you see 0x12, the account is AES-only; note it."]},
 {s:"Admin changes and DCSync: add helpdesk to Domain Admins, remove it after five minutes; grant a test account replication rights and run secretsdump.py -just-dc-user krbtgt as it. Detect each step.",ok:"4728 and 4729 with the same member, a 5136 for the rights change, and a 4662 with the replication GUIDs by a non-$ account.",h:["Card 4's scripts.","If 4662 is missing, check the SACL on the domain root."]},
 {s:"Fix and re-test: give svc_sql a 30-character random password and AES-only encryption, remove the test account's rights, and re-run the Kerberoast. Then write the three detections as plain-language rules for S12.",ok:"The new ticket is AES (0x12) and does not crack with the lab wordlist; three detection descriptions written; ./check.sh passes.",h:["<code>Set-ADUser svc_sql -Replace @{'msDS-SupportedEncryptionTypes'=24}</code> (24 = AES128 + AES256).","The check verifies the AES setting, the removed rights and your report file."]}
 ],
 accept:["An attack-and-detect report: for each of spray, Kerberoast, DCSync, the command run, the events produced (IDs and key fields), and the query that finds them.","Three detection descriptions ready to write as Sigma rules in S12.","A one-page AD hardening note for the lab: what you fixed and what you would fix next."],
 stretch:"Run PingCastle (free for internal use) or Purple Knight against the lab domain and compare its findings with your own. Then try AS-REP roasting a deliberately misconfigured account and find its 4768 signature.",
 done:"Paste your attack-and-detect report, the three detection descriptions, and ./check.sh output."},
boss:["Explain Kerberoasting to a non-security colleague in five sentences: what is requested, why it can be cracked offline, and what the DC logs.","Given 4771 events from one IP against 300 accounts and one 4768 success, write the escalation note you would send, including what you need from tier 2.","List the event IDs for privileged group changes and DCSync, and explain how you'd tell legitimate replication from an attack."]
});
