/* Lap: Windows Server and Active Directory (a8). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a8",track:"sys",name:"Windows Server and Active Directory: build a domain, users, groups, joined machines",
goal:"Build an Active Directory domain on Windows Server, organise users, groups and computers properly, join machines to it, and diagnose the DNS, time and trust problems that break it.",
res:[["Microsoft Learn: Active Directory Domain Services overview","https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/get-started/virtual-dc/active-directory-domain-services-overview"],["Microsoft Learn: ActiveDirectory PowerShell module","https://learn.microsoft.com/en-us/powershell/module/activedirectory/"],["Microsoft Learn: Install-ADDSForest","https://learn.microsoft.com/en-us/powershell/module/addsdeployment/install-addsforest"],["Microsoft Learn: Best practices for securing Active Directory","https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/best-practices-for-securing-active-directory"],["Microsoft Evaluation Center (Windows Server evaluation)","https://www.microsoft.com/en-us/evalcenter/"],["Microsoft Learn: Windows Server Administrator Associate (exam AZ-802)","https://learn.microsoft.com/en-us/credentials/certifications/windows-server-hybrid-administrator/"],["Videos: Active Directory lab setup tutorial","https://www.youtube.com/results?search_query=active+directory+home+lab+windows+server+2022+tutorial"]],
work:"If your workplace uses Active Directory, run 'whoami /groups', 'nltest /dsgetdc:' plus your domain name, and 'gpresult /r' on your own work PC (read-only, your own account) and work out which domain controller you use, which groups you are in, and which OU your computer sits in. With your IT team's OK, ask how they handle a new joiner and a leaver end to end.",
cards:[
{id:"a8c1",hat:"p",t:"What Active Directory is: domains, DCs, DNS and Kerberos",
 pred:"A company has 200 Windows laptops and 20 servers. Without a central directory, what happens when an employee changes their password, joins, or leaves? What would a directory change?",
 basics:`<p><b>Active Directory Domain Services (AD DS)</b> is Microsoft's directory: one database of users, groups and computers that every Windows machine in the company trusts. Servers that hold it are <b>domain controllers (DCs)</b>. Users log in to any joined machine with one account; admins manage settings for thousands of machines centrally (Group Policy, lap A9). Most medium and large companies, including in India, run AD, often alongside cloud identity (Microsoft Entra ID, lap A10).</p>`,
 why:`<p>Because AD controls who can log in everywhere, it is the most valuable target in a Windows network. Ransomware incident reports from Microsoft and CISA repeatedly describe the same path: attackers get one foothold, steal credentials, reach Domain Admin, then use AD itself to push ransomware to every machine. The Maersk case in lap A4 showed the other side: without a working AD, nothing could be restored.</p>
<p>This card's framing is a <b>generic scenario</b> to build intuition: a junior Windows admin who understands how DCs, DNS and Kerberos fit together can explain why "the domain is down" when really DNS is pointing the wrong way, which is the most common cause.</p>`,
 how:`<p><b>Structure:</b> a <b>forest</b> is the security boundary and contains one or more <b>domains</b> (e.g. <code>ad.pitstop.test</code>). Inside a domain, <b>organisational units (OUs)</b> are folders for users and computers, used to delegate admin rights and link Group Policy. Every object has a <b>distinguished name</b> like <code>CN=Priya Shah,OU=Users,OU=Pitstop,DC=ad,DC=pitstop,DC=test</code>.</p>
<p><b>DCs replicate</b> the directory to each other (multi-master: change on any DC, it spreads). Run at least <b>two DCs</b> per domain so one can fail or be patched.</p>
<p><b>DNS is how clients find DCs.</b> AD registers SRV records such as <code>_ldap._tcp.dc._msdcs.ad.pitstop.test</code>. Joined machines must use the AD DNS servers (usually the DCs), never a public resolver like 8.8.8.8 directly, or they cannot find a DC. The DCs forward other queries to the internet.</p>
<p><b>Kerberos</b> is the main login protocol: a user proves their password once to the DC's Key Distribution Centre and gets a ticket-granting ticket (TGT), then short-lived service tickets for each server. Tickets are time-stamped, so clocks must agree within <b>5 minutes</b> by default. The DC holding the <b>PDC emulator</b> role is the domain's time source. Older <b>NTLM</b> still exists as a fallback and is a frequent attack target.</p>
<p><b>FSMO roles:</b> five special roles held by particular DCs: Schema Master and Domain Naming Master (one per forest), RID Master, PDC Emulator and Infrastructure Master (one per domain). Most days you only need to know where they are (<code>netdom query fsmo</code>).</p>
<p><b>Ports</b> a client needs to a DC: DNS 53, Kerberos 88, LDAP 389 (LDAPS 636), SMB 445, RPC 135 plus dynamic ports, Global Catalog 3268.</p>`,
 code:[{t:"Look at a domain from any joined machine (read-only, PowerShell)",src:`whoami /upn; whoami /groups | Select-String "Domain|Group"
nltest /dsgetdc:ad.pitstop.test            # which DC this machine is using, and its site
Resolve-DnsName -Type SRV _ldap._tcp.dc._msdcs.ad.pitstop.test   # DCs advertised in DNS
Get-DnsClientServerAddress -AddressFamily IPv4 | Format-Table InterfaceAlias,ServerAddresses
klist                                       # Kerberos tickets you hold now
w32tm /query /source; w32tm /query /status  # where time comes from, and offset
# on a DC or a machine with RSAT installed:
Get-ADDomain | Select-Object DNSRoot,NetBIOSName,DomainMode,PDCEmulator,RIDMaster
Get-ADDomainController -Filter * | Select-Object Name,IPv4Address,Site,IsGlobalCatalog
netdom query fsmo`,note:"If <code>Get-DnsClientServerAddress</code> shows anything other than your DCs on a joined machine, expect slow logins, failed Group Policy and failed joins."}],
 breaks:[
 ["'The trust relationship between this workstation and the primary domain failed'","Computer account password out of sync (restored old snapshot, long offline, duplicate name)","<code>Test-ComputerSecureChannel</code> returns False. Fix: <code>Test-ComputerSecureChannel -Repair -Credential DOMAIN\\admin</code> (card 4)"],
 ["Logins slow, 'no logon servers available'","Client using non-AD DNS, or DCs unreachable","<code>nltest /dsgetdc:DOMAIN</code>; <code>Get-DnsClientServerAddress</code>; point DNS at the DCs"],
 ["Kerberos errors, 'clock skew too great'","Time differs by more than 5 minutes","<code>w32tm /query /status</code>; make the PDC emulator sync to a reliable source; others follow the domain hierarchy"],
 ["Changes made on one DC not visible on another","Replication failing","<code>repadmin /replsummary</code>, <code>repadmin /showrepl</code>, <code>dcdiag /q</code>"],
 ["Only one DC, now it is down","No redundancy","Nobody can log in to new sessions; restore it (lap A4); then add a second DC"]],
 prod:`<p>Real environments have at least two DCs per site or region, DNS integrated with AD, and a hybrid link to Microsoft Entra ID via Entra Connect for Microsoft 365 (lap A10). Security teams treat DCs as <b>Tier 0</b>: only a few admins, separate admin accounts, admin workstations used for nothing else, no internet browsing on DCs, and monitoring of changes to privileged groups.</p>
<p>Certifications: Microsoft's Windows Server Administrator Associate (exam AZ-802, which replaced AZ-800 and AZ-801 in 2026) covers AD DS and hybrid administration; most Windows sysadmin job ads in India list AD, DNS, DHCP and Group Policy explicitly.</p>`,
 apply:`<p>On the lab's client after joining (card 4), run the read-only commands and draw the path of a login: which DNS server answered, which DC was found, which Kerberos tickets appeared, and where the time comes from.</p>`,
 quiz:[{q:"A joined laptop uses 8.8.8.8 as its only DNS server. What breaks?",o:["Nothing","It cannot find domain controllers via SRV records, so logins, Group Policy and joins fail or slow down","Only internet browsing","Only printing"],a:1,w:"AD-specific records exist only in the AD DNS zones. Clients must use AD DNS, which forwards everything else."},
  {q:"Why must clocks be close together in a domain?",o:["For log readability only","Kerberos tickets are time-stamped; by default more than 5 minutes of skew makes authentication fail","NTLM requires it","DNS needs it"],a:1,w:"Kerberos rejects tickets outside the allowed skew to prevent replay."},
  {q:"What is the minimum sensible number of domain controllers for a production domain?",o:["One","Two","Five, one per FSMO role","Ten"],a:1,w:"Two DCs give redundancy for failures and patching; FSMO roles can all live on one DC."}],
 watch:"active directory explained domain controller dns kerberos for beginners"},

{id:"a8c2",hat:"p",t:"Build a domain: promote the first domain controller",
 pred:"Before promoting a fresh Windows Server to the first domain controller, list three things you would set or decide first, and what goes wrong if you skip each.",
 basics:`<p>Creating a domain means installing the AD DS role on a Windows Server and <b>promoting</b> it to a domain controller of a new forest. The wizard (Server Manager) or one PowerShell command does it. You need to choose the domain's DNS name and NetBIOS name, set a static IP, and set a <b>Directory Services Restore Mode (DSRM)</b> password, used to repair AD offline.</p>`,
 why:`<p>Decisions made at promotion are hard to undo. Renaming a domain is possible but painful, and many companies still live with names chosen in a hurry 20 years ago. A <b>generic scenario</b> seen in many companies: a domain named <code>company.local</code>, chosen because a tutorial used it. <code>.local</code> is reserved for multicast DNS (mDNS, used by Apple devices and others), which causes name-resolution conflicts, and you cannot get public certificates for it. Microsoft's guidance is to use a subdomain of a domain you own, such as <code>ad.company.com</code>.</p>`,
 how:`<p><b>Before promotion:</b></p>
<table><tbody>
<tr><td>Computer name</td><td>Rename first (e.g. <code>dc01</code>). Renaming a DC later is extra work.</td></tr>
<tr><td>Static IP</td><td>DCs must not change address; clients point DNS at it.</td></tr>
<tr><td>DNS client setting</td><td>First DC: itself (127.0.0.1 or its own IP) after promotion. Additional DCs: an existing DC first.</td></tr>
<tr><td>Domain name</td><td>A subdomain you own, e.g. <code>ad.company.com</code>. In this lab, <code>ad.pitstop.test</code> (<code>.test</code> is reserved for testing by RFC 2606).</td></tr>
<tr><td>Patches and time</td><td>Fully patched; correct time zone and time.</td></tr>
</tbody></table>
<p><b>Promotion</b> (<code>Install-ADDSForest</code>) creates the forest and domain, installs and configures the DNS Server role with AD-integrated zones, creates the SYSVOL share (Group Policy files), and reboots. The local Administrator becomes the domain's Administrator.</p>
<p><b>After promotion, check health:</b> <code>dcdiag</code> (dozens of tests), DNS SRV records present, SYSVOL and NETLOGON shares exist (<code>net share</code>), time source set on the PDC emulator (<code>w32tm /config /manualpeerlist:"time.windows.com,0x8" /syncfromflags:manual /reliable:yes /update</code>), DNS forwarders for internet names.</p>
<p><b>Second DC:</b> join a second server to the domain, install the role, run <code>Install-ADDSDomainController</code>, make it a DNS server and Global Catalog, and point each DC's DNS at the other first and itself second.</p>
<p><b>Evaluation licences:</b> Windows Server evaluation editions run for 180 days and are fine for labs; production needs licences.</p>`,
 code:[{t:"Promote the first DC (PowerShell as Administrator)",src:`Rename-Computer -NewName dc01 -Restart
# after reboot: static IP on the lab network adapter (check names with Get-NetAdapter)
New-NetIPAddress -InterfaceAlias "Ethernet 2" -IPAddress 10.30.0.10 -PrefixLength 24
Set-DnsClientServerAddress -InterfaceAlias "Ethernet 2" -ServerAddresses 10.30.0.10
Install-WindowsFeature AD-Domain-Services -IncludeManagementTools
$dsrm = Read-Host -AsSecureString "DSRM password"
Install-ADDSForest -DomainName "ad.pitstop.test" -DomainNetbiosName "PITSTOP" -InstallDns -SafeModeAdministratorPassword $dsrm -Force
# the server reboots as a domain controller; log in as PITSTOP\\Administrator`,note:"Store the DSRM password in your vault. You need it to boot the DC into restore mode for an authoritative restore, and nobody remembers it years later."},
 {t:"Post-promotion health checks",src:`dcdiag /q                                   # only failures are printed; empty output is good
Resolve-DnsName -Type SRV _ldap._tcp.dc._msdcs.ad.pitstop.test
Resolve-DnsName -Type SRV _kerberos._tcp.ad.pitstop.test
net share | Select-String "SYSVOL|NETLOGON"
Get-DnsServerForwarder                      # internet name resolution
Add-DnsServerForwarder -IPAddress 1.1.1.1,9.9.9.9
Get-DnsServerZone | Format-Table ZoneName,ZoneType,IsDsIntegrated
w32tm /config /manualpeerlist:"time.windows.com,0x8" /syncfromflags:manual /reliable:yes /update
w32tm /resync; w32tm /query /status
Get-ADDomain | Select-Object DNSRoot,DomainMode,PDCEmulator
repadmin /replsummary                       # meaningful once a second DC exists`,note:"Do the time configuration on the DC holding the PDC emulator role only. All other domain members sync from the domain hierarchy automatically."}],
 breaks:[
 ["Promotion fails prerequisite check on DNS delegation","No parent zone to delegate from (normal for lab or internal names)","Safe to ignore for a new forest with an internal name; the wizard warns, it does not block"],
 ["After reboot, dcdiag shows DNS errors","DC's DNS client points to an external resolver","Set DNS to itself (first DC) or a partner DC; <code>ipconfig /registerdns</code>; restart Netlogon"],
 ["No internet name resolution from clients","No forwarders and root hints blocked","<code>Add-DnsServerForwarder</code>; test <code>Resolve-DnsName example.com -Server dc01</code>"],
 ["Domain time drifts","PDC emulator syncing from its own hardware clock (or a VM host)","Configure the PDC emulator with external NTP peers; disable hypervisor time sync for DCs where advised"],
 ["DSRM password unknown when needed","Not recorded at promotion","Reset it on a running DC: <code>ntdsutil \"set dsrm password\" \"reset password on server null\" q q</code>"]],
 prod:`<p>Production DCs are dedicated servers (no other apps), often Server Core (no desktop, smaller attack surface, managed remotely with PowerShell or Windows Admin Center), spread across sites, backed up with system-state backups, and monitored for replication and DNS health. New DCs are built by automation (DSC, Ansible's <code>microsoft.ad</code> collection) so they are consistent.</p>
<p>Trade-off: Server Core is safer and lighter, but harder for beginners; many shops start with Desktop Experience and move to Core for DCs.</p>`,
 apply:`<p>Promote the lab's dc01 to the first DC of <code>ad.pitstop.test</code> with PowerShell, then run every health check in the second block and save the output. Explain any warning dcdiag prints in one line each.</p>`,
 quiz:[{q:"Why avoid naming a new domain 'company.local'?",o:["Windows forbids it","'.local' is used by multicast DNS and causes resolution conflicts; Microsoft recommends a subdomain of a domain you own","It is too short","It cannot have users"],a:1,w:"Use something like ad.company.com: unique, under your control, and certificate-friendly."},
  {q:"What is the DSRM password used for?",o:["Daily admin logins","Booting a DC into Directory Services Restore Mode to repair or restore AD offline","Joining computers","Encrypting SYSVOL"],a:1,w:"DSRM is a local admin account on the DC used when AD itself is not running."},
  {q:"Which DC should be configured to sync time from an external NTP source?",o:["Every DC","The DC holding the PDC emulator role","The newest DC","None"],a:1,w:"The PDC emulator is the domain's authoritative time source; others follow the hierarchy."}],
 watch:"install active directory windows server 2022 powershell install-addsforest"},

{id:"a8c3",hat:"p",t:"Users, groups and OUs done properly",
 pred:"Finance needs read access to a share and HR needs write access to another. Ten people move between teams every month. How would you structure groups so access changes take one step, not ten?",
 basics:`<p><b>Users</b> are accounts for people (and service accounts for software). <b>Groups</b> collect users so permissions are given to the group, never to individuals. <b>OUs</b> are containers that organise objects so you can delegate admin rights ("helpdesk may reset passwords in OU=Users") and apply Group Policy. Groups and OUs are different things: an OU is where an object lives; a group is a list of members that grants access.</p>`,
 why:`<p>Messy access is the norm in directories that grew without rules: permissions granted to individual users, groups nested in circles, and far too many people in Domain Admins. Every one of those is a finding in an audit and a shortcut for an attacker. This card follows a <b>generic scenario</b> every Windows admin meets: a leaver's access must be removed, and nobody can say which shares and systems they had, because access was granted user by user.</p>
<p>Microsoft's own guidance for securing AD stresses keeping highly privileged groups (Domain Admins, Enterprise Admins, Schema Admins) nearly empty and using separate admin accounts for admin work.</p>`,
 how:`<p><b>Group scope:</b></p>
<table><tbody>
<tr><td><b>Global</b></td><td>Members from its own domain. Use for <b>roles</b>: "GG-Finance-Staff".</td></tr>
<tr><td><b>Domain Local</b></td><td>Can contain members from anywhere in the forest; used in permissions only within its domain. Use for <b>resources</b>: "DL-FinanceShare-Read".</td></tr>
<tr><td><b>Universal</b></td><td>Members from any domain, usable anywhere in the forest; stored in the Global Catalog. Useful in multi-domain forests.</td></tr>
</tbody></table>
<p><b>AGDLP:</b> <b>A</b>ccounts go into <b>G</b>lobal groups (roles), Global groups go into <b>D</b>omain <b>L</b>ocal groups (resource access), and <b>P</b>ermissions are granted to the Domain Local group. A person changing team = change one Global group membership. A new share = one Domain Local group. In small single-domain companies many teams simplify to role groups granted directly, but the role/resource split is worth keeping.</p>
<p><b>Type:</b> <b>security</b> groups grant access; <b>distribution</b> groups are for email lists only.</p>
<p><b>OU design:</b> by object type and administration, not by org chart depth: e.g. <code>OU=Pitstop</code> with <code>Users</code>, <code>Groups</code>, <code>Workstations</code>, <code>Servers</code>, <code>Admin</code>. The default <code>CN=Users</code> and <code>CN=Computers</code> are containers, not OUs, and cannot have Group Policy linked: redirect new computers with <code>redircmp</code>.</p>
<p><b>Lifecycle:</b> create from HR data (CSV or an HR system integration), require password change at first logon, disable on leaving (do not delete immediately: deleting loses group memberships and the account's SID, needed for audits), move to a "Disabled" OU, delete after a retention period. Find stale accounts with <code>Search-ADAccount -AccountInactive</code>. Turn on the <b>AD Recycle Bin</b> so accidental deletions can be restored with their attributes.</p>
<p><b>Admin accounts:</b> admins have a normal account for email and browsing and a separate account (e.g. <code>adm-priya</code>) for admin work.</p>`,
 code:[{t:"OUs, role and resource groups, and a user (PowerShell on dc01)",src:`$base = "DC=ad,DC=pitstop,DC=test"
New-ADOrganizationalUnit -Name "Pitstop" -Path $base -ProtectedFromAccidentalDeletion $true
foreach ($ou in "Users","Groups","Workstations","Servers","Admin","Disabled") {
  New-ADOrganizationalUnit -Name $ou -Path "OU=Pitstop,$base"
}
redircmp "OU=Workstations,OU=Pitstop,$base"          # new computers land here, not CN=Computers
$grp = "OU=Groups,OU=Pitstop,$base"
New-ADGroup -Name "GG-Finance-Staff" -GroupScope Global -GroupCategory Security -Path $grp
New-ADGroup -Name "DL-FinanceShare-Read" -GroupScope DomainLocal -GroupCategory Security -Path $grp
Add-ADGroupMember -Identity "DL-FinanceShare-Read" -Members "GG-Finance-Staff"     # AGDLP
$pw = Read-Host -AsSecureString "Initial password"
New-ADUser -Name "Priya Shah" -GivenName Priya -Surname Shah -SamAccountName priya -UserPrincipalName "priya@ad.pitstop.test" -Path "OU=Users,OU=Pitstop,$base" -AccountPassword $pw -Enabled $true -ChangePasswordAtLogon $true -Department Finance
Add-ADGroupMember -Identity "GG-Finance-Staff" -Members priya
Get-ADPrincipalGroupMembership priya | Select-Object Name
Enable-ADOptionalFeature "Recycle Bin Feature" -Scope ForestOrConfigurationSet -Target "ad.pitstop.test" -Confirm:$false`,note:"Enabling the Recycle Bin cannot be undone and is safe to do on a new forest. Without it, restoring a deleted user means an authoritative restore from backup."},
 {t:"Bulk joiners from CSV, leavers, and hygiene reports",src:`# users.csv: First,Last,Sam,Dept,Role   e.g.  Ravi,Kumar,ravi,HR,GG-HR-Staff
Import-Csv .\\users.csv | ForEach-Object {
  $p = @{
    Name = "$($_.First) $($_.Last)"; GivenName = $_.First; Surname = $_.Last
    SamAccountName = $_.Sam; UserPrincipalName = "$($_.Sam)@ad.pitstop.test"
    Department = $_.Dept; Path = "OU=Users,OU=Pitstop,DC=ad,DC=pitstop,DC=test"
    AccountPassword = $pw; Enabled = $true; ChangePasswordAtLogon = $true
  }
  New-ADUser @p
  Add-ADGroupMember -Identity $_.Role -Members $_.Sam
}
# leaver: disable, record, move, strip groups (keep a list for the ticket)
$u = "ravi"
Get-ADPrincipalGroupMembership $u | Select-Object Name | Export-Csv ".\\$u-groups.csv" -NoTypeInformation
Disable-ADAccount $u
Get-ADUser $u | Move-ADObject -TargetPath "OU=Disabled,OU=Pitstop,DC=ad,DC=pitstop,DC=test"
# hygiene
Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly | Select-Object Name,LastLogonDate
Get-ADGroupMember "Domain Admins" -Recursive | Select-Object Name,SamAccountName
Search-ADAccount -LockedOut | Unlock-ADAccount -WhatIf`,note:"Splatting (<code>@p</code>) keeps long commands readable without line-continuation characters. <code>-WhatIf</code> shows what a command would do before you run it for real."}],
 breaks:[
 ["User added to a group but still denied","Group membership is in the Kerberos ticket, issued at logon","User logs off and on (or <code>klist purge</code> for network access); check with <code>whoami /groups</code>"],
 ["Cannot add a Global group from another domain into a Global group","Scope rules","Use a Domain Local (resource) or Universal group; follow AGDLP"],
 ["GPO linked to 'Computers' has no effect","CN=Computers is a container, not an OU","Move objects into an OU and link there; <code>redircmp</code> for new joins"],
 ["Accidentally deleted an OU full of users","No protection and no Recycle Bin","Enable ProtectedFromAccidentalDeletion and the Recycle Bin beforehand; otherwise authoritative restore (lap A4)"],
 ["Account keeps locking out","Old password cached on a phone, mapped drive or service","DC Security log event 4740 names the source computer; clear the stale credential there"]],
 prod:`<p>Larger companies drive joiners, movers and leavers from the HR system through identity governance tools (Microsoft Entra ID Governance, SailPoint, Saviynt) or scripts, so accounts follow HR status automatically. Admin work is delegated by OU (helpdesk resets passwords; server team manages server OUs), privileged group changes alert the security team, and quarterly access reviews confirm group memberships.</p>
<p>Tools like PingCastle and BloodHound (used by defenders and attackers alike, with permission) map dangerous permission paths in AD; running them in your own lab teaches you what auditors look for.</p>`,
 apply:`<p>In the lab domain, create the OU structure, role groups for Finance and HR, resource groups for two shares, and ten users from a CSV. Create the two SMB shares on srv01 with permissions granted only to the Domain Local groups. Move one user from Finance to HR and prove their access changed after a new logon, then process them as a leaver.</p>`,
 quiz:[{q:"In AGDLP, which group gets the permission on the file share?",o:["The user account","The Global (role) group","The Domain Local (resource) group","Domain Users"],a:2,w:"Permissions go to Domain Local groups; role groups are members of them; users are members of role groups."},
  {q:"A leaver's account should usually be...",o:["Deleted immediately","Disabled, its groups recorded, moved to a Disabled OU, and deleted after a retention period","Left enabled with a new password","Renamed"],a:1,w:"Disabling preserves the SID and history for audits and handover while blocking access."},
  {q:"You added Priya to a group 10 minutes ago, she is still logged in and still denied. Why?",o:["Replication takes a day","Group memberships are captured in her Kerberos ticket at logon; she needs a new logon or new tickets","The group is a distribution group","AD is down"],a:1,w:"Access tokens and Kerberos tickets reflect groups at the time of logon."}],
 watch:"active directory users groups ou agdlp powershell new-aduser"},

{id:"a8c4",hat:"p",t:"Joining machines and fixing broken trust",
 pred:"A new Windows laptop fails to join the domain with 'An Active Directory Domain Controller for the domain could not be contacted'. List, in order, what you would check.",
 basics:`<p><b>Joining</b> a computer to a domain creates a <b>computer account</b> in AD and a shared secret (the machine account password) between the computer and the domain. From then on, domain users can log in there, Group Policy applies, and the computer authenticates to the domain as itself. Windows Pro, Enterprise and Education editions can join; Home cannot. Linux servers can join too (with SSSD and realmd).</p>`,
 why:`<p>Joins fail for a handful of reasons, almost always the same ones: DNS not pointing at a DC, time skew, wrong credentials or rights, a firewall blocking DC ports, or a stale computer account with the same name. And joined machines sometimes "lose trust" with the domain, especially VMs reverted to old snapshots: the machine's password no longer matches what AD has. This card is a <b>generic scenario</b> covering both, because they are among the most common Windows tickets a junior admin handles.</p>`,
 how:`<p><b>Before joining:</b> the client's DNS must point at the DCs (via DHCP option 6 or static); it must reach the DC on the AD ports (card 1); its clock must be within 5 minutes; and the name must be unique (15 characters maximum for the NetBIOS name).</p>
<p><b>Who can join:</b> by default any authenticated user can join up to 10 computers (the <code>ms-DS-MachineAccountQuota</code> attribute). Hardened domains set this to 0 and <b>delegate</b> join rights on a specific OU to a helpdesk group, or <b>pre-stage</b> computer accounts.</p>
<p><b>Join:</b> <code>Add-Computer -DomainName ... -OUPath ... -Credential ... -Restart</code>, or System Properties. After reboot, log in as <code>PITSTOP\\priya</code> or <code>priya@ad.pitstop.test</code>.</p>
<p><b>Machine account password:</b> the computer changes it automatically every 30 days by default. If a VM is reverted to a snapshot older than the last change, its stored password is stale and the secure channel breaks: "The trust relationship between this workstation and the primary domain failed". Fix with <code>Test-ComputerSecureChannel -Repair</code> (needs local admin and domain credentials), or <code>Reset-ComputerMachinePassword</code>; rejoining is the last resort.</p>
<p><b>Cached logons:</b> domain users who logged in before can still log in when no DC is reachable (cached credentials, 10 by default), which hides DC problems on laptops until the cache is not enough.</p>
<p><b>Linux:</b> <code>realm join ad.pitstop.test -U Administrator</code> configures SSSD and Kerberos; then <code>id priya@ad.pitstop.test</code> resolves domain users (connects to lap A1).</p>`,
 code:[{t:"Join a Windows client (PowerShell as local Administrator)",src:`Get-DnsClientServerAddress -AddressFamily IPv4         # must show the DC(s)
Set-DnsClientServerAddress -InterfaceAlias "Ethernet 2" -ServerAddresses 10.30.0.10
Resolve-DnsName -Type SRV _ldap._tcp.dc._msdcs.ad.pitstop.test
Test-NetConnection dc01.ad.pitstop.test -Port 389
Test-NetConnection dc01.ad.pitstop.test -Port 88
w32tm /stripchart /computer:dc01.ad.pitstop.test /samples:3 /dataonly   # offset in seconds
Rename-Computer -NewName ws01                           # optional, before joining
$cred = Get-Credential "PITSTOP\\Administrator"
Add-Computer -DomainName "ad.pitstop.test" -OUPath "OU=Workstations,OU=Pitstop,DC=ad,DC=pitstop,DC=test" -Credential $cred -Restart
# after reboot, log in as PITSTOP\\priya, then:
whoami; whoami /groups | Select-String GG-; nltest /sc_verify:ad.pitstop.test; gpresult /r`,note:"<code>nltest /sc_verify</code> checks the secure channel to the domain; it should report success. <code>gpresult /r</code> shows which OU the computer is in and which policies applied."},
 {t:"Repair a broken trust, and join a Linux server",src:`# on the Windows machine, logged in with a LOCAL admin account (domain logins fail now)
Test-ComputerSecureChannel -Verbose                     # False = broken
Test-ComputerSecureChannel -Repair -Credential (Get-Credential "PITSTOP\\Administrator")
nltest /sc_verify:ad.pitstop.test
# alternative: Reset-ComputerMachinePassword -Server dc01 -Credential PITSTOP\\Administrator
# on the DC: find stale computer accounts
Get-ADComputer -Filter * -Properties LastLogonDate,PasswordLastSet | Sort-Object LastLogonDate | Select-Object -First 10 Name,LastLogonDate,PasswordLastSet

# Linux (Ubuntu 24.04): join with realmd + SSSD
sudo apt-get install -y realmd sssd sssd-tools adcli krb5-user packagekit samba-common-bin
realm discover ad.pitstop.test
sudo realm join ad.pitstop.test -U Administrator --computer-ou="OU=Servers,OU=Pitstop,DC=ad,DC=pitstop,DC=test"
id priya@ad.pitstop.test
sudo realm permit -g GG-Finance-Staff@ad.pitstop.test    # only this group may log in`,note:"Keep a known local admin account (managed by Windows LAPS in production) on every machine: you need it exactly when the domain trust is broken."}],
 breaks:[
 ["'A domain controller for the domain could not be contacted'","Client DNS not pointing at AD DNS, or DC unreachable","<code>Resolve-DnsName -Type SRV _ldap._tcp.dc._msdcs.DOMAIN</code>; fix DNS; <code>Test-NetConnection DC -Port 389</code>"],
 ["'The account already exists'","Stale computer account with that name","Delete or reset the old account in AD (after confirming it is not in use), or pick a new name"],
 ["'Access is denied' when joining","User lacks join rights (MachineAccountQuota 0 or quota used up)","Use an account with delegated join rights on the target OU, or pre-stage the computer"],
 ["Trust relationship failed after reverting a VM snapshot","Machine password in the snapshot is older than AD's","<code>Test-ComputerSecureChannel -Repair</code> with a local admin login; avoid reverting domain-joined VMs to old snapshots"],
 ["Linux realm join works, but domain users cannot log in","Access not permitted, or home directory creation missing","<code>realm permit</code>; <code>pam-auth-update --enable mkhomedir</code>; <code>journalctl -u sssd</code>"]],
 prod:`<p>New laptops increasingly join <b>Microsoft Entra ID</b> directly and are enrolled in Intune (lap A10) rather than joined to on-premises AD; servers stay AD-joined. Large estates automate joins in their build process (MDT, Configuration Manager, Autopilot, cloud-init for Linux) using a dedicated join account with rights on one OU only.</p>
<p>Windows LAPS (built into current Windows) gives every machine a unique, rotated local admin password stored in AD or Entra ID, so the break-glass local account in the note above is not the same password everywhere.</p>`,
 apply:`<p>Join ws01 and srv01 to the lab domain into the right OUs, log in as a domain user, and verify with nltest and gpresult. Then take a snapshot of ws01, force a machine password change with <code>Reset-ComputerMachinePassword</code>, revert the snapshot, reproduce the broken trust, and repair it without rejoining.</p>`,
 quiz:[{q:"Why do reverted VM snapshots often cause 'trust relationship failed'?",o:["Snapshots corrupt the registry","The snapshot holds an older machine account password than the one AD now expects","Snapshots change the computer name","DNS cache"],a:1,w:"Computers rotate their machine password; reverting restores the old one, breaking the secure channel."},
  {q:"A user joined 10 machines and now gets 'access denied' joining the 11th. Why?",o:["AD is full","The default ms-DS-MachineAccountQuota allows authenticated users 10 joins","The laptop is Windows Home","Time skew"],a:1,w:"The default quota is 10; use delegated rights or pre-staged accounts."},
  {q:"Which tool confirms a joined computer's secure channel to the domain is healthy?",o:["ipconfig","nltest /sc_verify:DOMAIN or Test-ComputerSecureChannel","ping","tracert"],a:1,w:"Both test the machine account's secure channel with a DC."}],
 watch:"join computer to domain powershell add-computer trust relationship failed fix"}
],
lab:{t:"Build a small Windows domain and run joiners and leavers",where:"~/pitstop-labs/sys/a8",
 pred:"Before starting: which single setting do you expect to cause the most failures in this lab, and how will you recognise it when it happens?",
 setupNote:`<p>Vagrant VMs built from <b>Microsoft evaluation images</b> (180-day licences), on a private network 10.30.0.0/24: <b>dc01</b> (Windows Server 2022 or 2025 evaluation, 4 GB, to become the domain controller at 10.30.0.10), <b>srv01</b> (Windows Server evaluation, 3 GB, member server for file shares), and <b>ws01</b> (Windows 11 Enterprise evaluation, 4 GB, a workstation). Optional for the stretch: <b>lin01</b> (Ubuntu 24.04, 1 GB). You need about <b>16 GB RAM</b> and 100 GB free disk on your machine, plus VirtualBox or Hyper-V; the first download of the images is large. up.sh brings up the VMs un-promoted and un-joined with local Administrator passwords printed at the end; you do the AD work yourself. Use the VM consoles or RDP (ports printed by up.sh).</p>`,
 setup:`cd ~/pitstop-labs/sys/a8 && ./up.sh`,
 steps:[
 {s:"Prepare and promote dc01: rename, static IP 10.30.0.10, DNS to itself, install AD DS, create forest ad.pitstop.test (NetBIOS PITSTOP) with PowerShell. Record the DSRM password in your notes.",ok:"dcdiag /q prints no failures; SRV records for _ldap and _kerberos resolve; SYSVOL and NETLOGON are shared.",h:["<code>Install-ADDSForest</code> reboots the server automatically.","Add DNS forwarders so the lab still resolves internet names."]},
 {s:"Create OU=Pitstop with Users, Groups, Workstations, Servers, Admin and Disabled; redirect new computers; enable the AD Recycle Bin; create role and resource groups for Finance and HR following AGDLP.",ok:"Get-ADOrganizationalUnit and Get-ADGroup list your structure; Get-ADOptionalFeature shows Recycle Bin enabled.",h:["<code>redircmp</code> for the default computer location.","Name groups so scope is obvious (GG- and DL- prefixes)."]},
 {s:"Join srv01 (into Servers) and ws01 (into Workstations). On srv01 create two SMB shares with NTFS and share permissions granted only to the Domain Local groups.",ok:"nltest /sc_verify succeeds on both; Get-ADComputer shows them in the right OUs; Get-SmbShareAccess shows only DL groups (plus admins).",h:["ws01 and srv01 need DNS set to 10.30.0.10 first.","<code>New-SmbShare</code> and <code>icacls</code> (or Set-Acl) on srv01."]},
 {s:"Create ten users from users.csv (provided in the lab folder) with a script. Log in to ws01 as a Finance user and prove share access; move them to HR, log in again and prove access changed; then process them as a leaver.",ok:"Access matches the group each time; the leaver is disabled, in OU=Disabled, with a CSV of their former groups.",h:["Use splatting for New-ADUser.","Group changes apply at the next logon."]},
 {s:"Break and fix trust: snapshot ws01, run Reset-ComputerMachinePassword, revert the snapshot, show the trust failure, repair it without rejoining. Then run ./check.sh.",ok:"Domain login fails after the revert, works after Test-ComputerSecureChannel -Repair; ./check.sh passes every step.",h:["Log in with the local Administrator to repair.","<code>vagrant snapshot save ws01 before</code> / <code>vagrant snapshot restore ws01 before</code> from your machine."]}
 ],
 accept:["Your PowerShell scripts for promotion, OU and group creation, bulk users and leavers, in a repository.","dcdiag, nltest and gpresult outputs proving a healthy domain and correctly joined machines.","A one-page joiner/mover/leaver runbook based on what you did."],
 stretch:"Add lin01 to the domain with realm join into OU=Servers, allow SSH only for GG-Finance-Staff, and log in as a domain user. Then promote srv01 as a second domain controller and show replication with repadmin /replsummary.",
 done:"Paste dcdiag output, your OU and group listing, the trust repair transcript, and check.sh output."},
boss:["Explain how a domain-joined laptop finds a domain controller and logs a user in, naming the role of DNS, Kerberos and time, and one failure at each step.","Design the OU and group structure for a 200-person company with Finance, HR, Engineering and IT, using AGDLP, and explain how a team move is handled.","A user reports 'The trust relationship between this workstation and the primary domain failed'. Explain the cause and fix, and how to prevent it in a VM-heavy environment."]
});
