/* Lap: Cloud identity, SaaS and devices (a10). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a10",track:"sys",name:"Cloud identity, SaaS and devices",
goal:"Run the cloud side of a modern office: users and licences in Microsoft Entra ID and Microsoft 365, MFA and Conditional Access, laptops in Intune, and the same basics in Google Workspace.",
res:[["Microsoft Learn: What is Conditional Access?","https://learn.microsoft.com/en-us/entra/identity/conditional-access/overview"],["Microsoft Learn: How Microsoft Entra multifactor authentication works","https://learn.microsoft.com/en-us/entra/identity/authentication/concept-mfa-howitworks"],["Microsoft Learn: Microsoft Graph PowerShell SDK overview","https://learn.microsoft.com/en-us/powershell/microsoftgraph/overview"],["Microsoft Learn: What is Microsoft Intune?","https://learn.microsoft.com/en-us/intune/fundamentals/what-is-intune"],["Microsoft Security blog: Midnight Blizzard, guidance for responders (Jan 2024)","https://www.microsoft.com/en-us/security/blog/2024/01/25/midnight-blizzard-guidance-for-responders-on-nation-state-attack/"],["CISA: More than a password (MFA guidance)","https://www.cisa.gov/mfa"],["Videos: Entra ID Conditional Access explained","https://www.youtube.com/results?search_query=entra+id+conditional+access+explained+tutorial"]],
work:"With your lead's OK, open your own account's security info page (for Microsoft 365: mysignins.microsoft.com/security-info) and list which MFA methods you have. Ask your IT team, read-only, which Conditional Access rules apply to staff laptops and why. Do not change any tenant setting.",
cards:[
{id:"a10c1",hat:"p",t:"Users, groups and licences in Entra ID",
 pred:"A new hire starts Monday. List every account, group and licence step you would do, and which of them you would want automated so nobody forgets.",
 basics:`<p><b>Microsoft Entra ID</b> (formerly Azure Active Directory) is Microsoft's cloud directory: it holds users, groups and app sign-ins for Microsoft 365 (Outlook, Teams, SharePoint) and thousands of other apps. A <b>tenant</b> is one organisation's directory. A <b>licence</b> (for example Microsoft 365 E3 or Business Premium) turns on services for a user. Google Workspace has the same ideas: users, groups, organisational units and licences in the Admin console.</p>`,
 why:`<p>In most small and mid-sized companies, the sysadmin's daily work is now here, not in a server room: new starters, leavers, lost phones, "I can't sign in". Getting joiners and leavers right matters for security (an ex-employee who keeps access) and cost (licences billed for people who left).</p>
<p><b>A generic scenario (not a specific incident):</b> a sales manager leaves, but nobody disables the account. Six months later the company finds the account still syncing a shared customer list to a personal phone, and still paying for a licence. The fix is a written leaver process and, better, automation driven from the HR system.</p>`,
 how:`<p><b>Where accounts come from:</b> cloud-only (created in Entra), or <b>synced</b> from on-premises Active Directory with Entra Connect (Cloud Sync). Synced users are edited on-premises; changes in the cloud are overwritten.</p>
<p><b>Groups:</b> security groups (for access and licences), Microsoft 365 groups (with a shared mailbox, Teams team, SharePoint site), and <b>dynamic groups</b> whose members come from a rule such as <code>user.department -eq "Sales"</code>.</p>
<p><b>Group-based licensing:</b> assign the licence to a group, and everyone in it gets it. Leavers lose it when removed. This is far less error-prone than per-user clicks.</p>
<p><b>Leaver steps, in order:</b> block sign-in, revoke sessions (refresh tokens), reset password, remove MFA methods if the phone is lost, convert the mailbox to shared or hand it to the manager, transfer OneDrive files, remove licences, wipe company data from devices, then delete after the retention period (deleted users are recoverable for 30 days).</p>`,
 code:[{t:"Joiner and leaver with Microsoft Graph PowerShell",src:`Install-Module Microsoft.Graph -Scope CurrentUser
Connect-MgGraph -Scopes "User.ReadWrite.All","Group.ReadWrite.All","Directory.Read.All"

# Joiner: create user and add to the licensing group
$pw = @{ Password = "Temp-ChangeMe-2026!"; ForceChangePasswordNextSignIn = $true }
$u = New-MgUser -DisplayName "Asha Rao" -UserPrincipalName "asha.rao@contoso.onmicrosoft.com" -MailNickname "asha.rao" -AccountEnabled -PasswordProfile $pw -Department "Sales" -UsageLocation "IN"
$g = Get-MgGroup -Filter "displayName eq 'LIC-M365-BusinessPremium'"
New-MgGroupMember -GroupId $g.Id -DirectoryObjectId $u.Id

# Leaver: block sign-in and revoke sessions first
Update-MgUser -UserId "asha.rao@contoso.onmicrosoft.com" -AccountEnabled:$false
Revoke-MgUserSignInSession -UserId "asha.rao@contoso.onmicrosoft.com"`,note:"UsageLocation is required before a licence can be assigned. Revoking sessions matters: blocking sign-in alone can leave existing tokens working for up to about an hour."},
 {t:"Find licence waste and stale accounts (read-only)",src:`Get-MgSubscribedSku | Select-Object SkuPartNumber, ConsumedUnits, @{n='Total';e={$_.PrepaidUnits.Enabled}}
# Enabled users with no sign-in in 90 days (needs AuditLog.Read.All and an Entra ID P1 licence)
$cut = (Get-Date).AddDays(-90)
Get-MgUser -All -Property DisplayName,UserPrincipalName,AccountEnabled,SignInActivity |
  Where-Object { $_.AccountEnabled -and $_.SignInActivity.LastSignInDateTime -lt $cut } |
  Select-Object DisplayName, UserPrincipalName, @{n='LastSignIn';e={$_.SignInActivity.LastSignInDateTime}}`,note:"Review the list with managers before disabling anything: service accounts and people on leave show up too."}],
 breaks:[
 ["Licence assignment fails","UsageLocation not set, or no licences left in the SKU","Check the user's UsageLocation; <code>Get-MgSubscribedSku</code> for consumed vs total"],
 ["Change to a user's name reverts overnight","User is synced from on-premises AD","Edit in on-premises AD; the cloud copy is read-only for synced attributes"],
 ["Leaver still reads mail on phone after being disabled","Existing tokens still valid","Revoke sessions; wipe company data from the device via Intune"],
 ["Dynamic group has no members","Rule syntax or attribute empty (department not filled)","Validate the rule in the portal; fix the HR or AD data source"]],
 prod:`<p>Mature teams drive joiners, movers and leavers from the HR system (Workday, SuccessFactors, or a CSV) into Entra ID with provisioning, use group-based licensing, and run monthly access reviews. Admin accounts are separate from daily accounts, and privileged roles are granted just in time (Privileged Identity Management) rather than permanently. Google Workspace shops do the same with OUs, groups and the Admin SDK or GAM.</p>`,
 apply:`<p>Write a leaver runbook as a numbered checklist (block, revoke, mail, files, licences, devices, delete) with the exact Graph command or portal path for each step, and who must approve it.</p>`,
 quiz:[{q:"Why assign licences to groups rather than to each user?",o:["It is cheaper per licence","Joiners and leavers get or lose licences automatically with group membership","Users can't see licences","Graph requires it"],a:1,w:"Group-based licensing removes manual steps that people forget."},
  {q:"You disable a leaver's account, but they still read mail on their phone for a while. What did you miss?",o:["Deleting the mailbox","Revoking their sessions (refresh tokens)","Changing DNS","Removing the licence first"],a:1,w:"Existing tokens keep working until they expire unless you revoke sign-in sessions."},
  {q:"A user's job title keeps reverting after you edit it in Entra. Why?",o:["A bug","The user is synced from on-premises AD, which is the source of truth","Licence missing","MFA"],a:1,w:"For synced users, on-premises AD wins; edit there."}],
 watch:"entra id user lifecycle group based licensing microsoft graph powershell"},

{id:"a10c2",hat:"s",t:"MFA and Conditional Access",
 pred:"An attacker has a user's correct password. List three ways MFA could still fail to stop them.",
 basics:`<p><b>MFA</b> (multi-factor authentication) means signing in with something you know (password) plus something you have (phone app, security key) or are (fingerprint). <b>Conditional Access</b> is Entra ID's rule engine: "if this user signs into this app from these conditions, then require MFA, require a managed device, or block".</p>`,
 why:`<p><b>A real case:</b> in January 2024 Microsoft disclosed that the Russian state group it calls <b>Midnight Blizzard</b> had accessed a small number of corporate email accounts, including senior leadership. Microsoft's own write-up says the attacker used a <b>password spray</b> against a legacy, non-production test tenant account that <b>did not have MFA enabled</b>, then abused an OAuth application with elevated access to reach the corporate environment. One forgotten account without MFA was enough.</p>
<p>Password spraying (trying a few common passwords against many accounts) and phishing are the most common ways cloud accounts are taken over. MFA blocks most of it, if it covers every account and the right MFA method is used.</p>`,
 how:`<p><b>MFA methods, weakest to strongest:</b> SMS and voice calls (SIM swap risk); push approvals (vulnerable to "MFA fatigue", spamming approvals until someone taps yes; number matching reduces this); authenticator codes; <b>phishing-resistant</b> methods: FIDO2 security keys, passkeys, Windows Hello for Business, certificate-based auth. Phishing-resistant methods are bound to the real site, so a fake login page can't relay them.</p>
<p><b>Conditional Access policy parts:</b> <i>assignments</i> (users and groups, target apps, conditions such as location, device platform, sign-in risk) and <i>access controls</i> (block, or grant with requirements: MFA, compliant device, approved app). Policies combine: every policy that applies must be satisfied.</p>
<p><b>Common baseline:</b> require MFA for all users; require phishing-resistant MFA for admins; block <b>legacy authentication</b> (old protocols such as POP, IMAP and basic SMTP auth cannot do MFA); require a compliant device for sensitive apps.</p>
<p><b>Safety:</b> start policies in <b>report-only</b> mode, keep two <b>break-glass</b> emergency accounts excluded from Conditional Access (with long passwords or FIDO2 keys, monitored), and test with the <i>What If</i> tool before enabling.</p>`,
 code:[{t:"Inspect Conditional Access and MFA coverage (read-only)",src:`Connect-MgGraph -Scopes "Policy.Read.All","UserAuthenticationMethod.Read.All","AuditLog.Read.All"
Get-MgIdentityConditionalAccessPolicy | Select-Object DisplayName, State   # enabled, disabled, enabledForReportingButNotEnforced
# Which users have registered which methods
Get-MgReportAuthenticationMethodUserRegistrationDetail -All |
  Select-Object UserPrincipalName, IsMfaRegistered, IsAdmin, @{n='Methods';e={$_.MethodsRegistered -join ','}} |
  Where-Object { -not $_.IsMfaRegistered }`,note:"The last filter lists users with no MFA method at all. Every name there is a password-spray target."},
 {t:"A baseline policy, as JSON (create in report-only first)",src:`{
  "displayName": "BASE - Require MFA for all users",
  "state": "enabledForReportingButNotEnforced",
  "conditions": {
    "users": { "includeUsers": ["All"], "excludeGroups": ["<break-glass-group-id>"] },
    "applications": { "includeApplications": ["All"] },
    "clientAppTypes": ["all"]
  },
  "grantControls": { "operator": "OR", "builtInControls": ["mfa"] }
}`,note:"Create it with <code>New-MgIdentityConditionalAccessPolicy -BodyParameter</code> or in the portal. Read the sign-in logs' report-only results for a week before switching state to enabled."}],
 breaks:[
 ["Admins locked out of the tenant","A new policy applied to everyone including all admins, and had a mistake","Prevent it: break-glass accounts excluded from all policies; report-only first; What If tool"],
 ["One old app keeps failing after MFA rollout","It uses legacy authentication (basic auth) that can't do MFA","Sign-in logs show client app type; move the app to modern auth or an app password alternative"],
 ["Users approve fake push requests","MFA fatigue","Enable number matching (now default in Microsoft Authenticator); move to phishing-resistant methods"],
 ["Policy 'doesn't apply' to a user","User excluded via a group, or the app or condition doesn't match","Sign-in log: Conditional Access tab shows each policy's result for that sign-in"]],
 prod:`<p>Microsoft publishes recommended policy templates, and its Secure Score tracks coverage. Common practice: MFA for everyone, phishing-resistant for admins, block legacy auth, compliant devices for company data, sign-in risk policies if licensed (Entra ID P2). Changes go through change control because a bad policy can lock out a whole company. Google Workspace has 2-Step Verification enforcement and Context-Aware Access, with the same trade-offs.</p>`,
 apply:`<p>Design four Conditional Access policies for a 50-person office (all users MFA, admins phishing-resistant, block legacy auth, compliant device for SharePoint). For each: assignments, exclusions, controls, and how you'd test it before enabling.</p>`,
 quiz:[{q:"Why keep break-glass accounts excluded from Conditional Access?",o:["They are for guests","So a broken policy or MFA outage can't lock every admin out","They are cheaper","Microsoft requires it for licensing"],a:1,w:"Emergency access accounts let you recover the tenant; protect them with strong credentials and alerts."},
  {q:"In the Midnight Blizzard case Microsoft described, what gave the attacker the first foothold?",o:["A zero-day in Exchange","A password spray on a legacy test account without MFA","A stolen laptop","Physical access"],a:1,w:"Microsoft's write-up names a password spray against a legacy non-production test tenant account without MFA."},
  {q:"Which MFA method resists a fake login page that relays everything to the real site?",o:["SMS code","Push approval","FIDO2 security key or passkey","Authenticator code"],a:2,w:"FIDO2 and passkeys are bound to the real site's origin, so a phishing proxy can't use them."}],
 watch:"conditional access policies mfa best practices break glass account"},

{id:"a10c3",hat:"p",t:"Laptops in Intune: enrol, configure, comply, wipe",
 pred:"A laptop with customer data is stolen from a car. What would you want to have set up before that day, and what do you do in the first hour?",
 basics:`<p><b>Microsoft Intune</b> is Microsoft's cloud device management (MDM). A laptop or phone is <b>enrolled</b>, then Intune pushes settings, apps and security rules to it over the internet, with no office network needed. <b>Compliance policies</b> define what a healthy device is (encrypted, up to date, has a PIN); Conditional Access can block devices that aren't compliant. Google Workspace has endpoint management for the same jobs.</p>`,
 why:`<p>Laptops leave the office, get lost and get stolen. Without management, IT cannot tell whether a lost laptop was encrypted, cannot wipe it, and cannot stop it reaching company mail. With management, the answer is a report and two clicks.</p>
<p><b>A generic scenario (not a specific incident):</b> a stolen laptop was BitLocker-encrypted with the recovery key escrowed to Entra ID, marked compliant, and enrolled. IT retired it remotely, revoked the user's sessions, and confirmed in the report that encryption was on, which for many data protection rules is the difference between a reportable breach and a non-event. Check your own country's law with legal before relying on that.</p>`,
 how:`<p><b>Enrolment:</b> <b>Windows Autopilot</b> registers the hardware ID (often by the vendor at purchase); on first boot the laptop joins Entra ID and enrols in Intune automatically. Existing PCs can be enrolled by the user or by GPO (hybrid join). Phones: company-owned (Android Enterprise, Apple Business Manager) or personal with app protection only.</p>
<p><b>Configuration profiles:</b> settings such as BitLocker, Wi-Fi, VPN, Defender, firewall. Settings catalog covers thousands of options, much like GPOs.</p>
<p><b>Compliance:</b> rules such as "BitLocker on, OS at least build N, Defender running, no jailbreak". Non-compliant devices get a grace period, then Conditional Access blocks them from company apps.</p>
<p><b>Actions:</b> <i>Retire</i> removes company data and management, leaving personal data; <i>Wipe</i> resets the device to factory state. BitLocker recovery keys are stored in Entra ID, so IT can unlock a machine whose TPM fails.</p>`,
 code:[{t:"Device inventory and compliance (Graph PowerShell, read-only)",src:`Connect-MgGraph -Scopes "DeviceManagementManagedDevices.Read.All"
Get-MgDeviceManagementManagedDevice -All |
  Select-Object DeviceName, OperatingSystem, OsVersion, ComplianceState, IsEncrypted, LastSyncDateTime, UserPrincipalName |
  Sort-Object ComplianceState | Format-Table -AutoSize
# Devices that haven't checked in for 30 days
Get-MgDeviceManagementManagedDevice -All | Where-Object { $_.LastSyncDateTime -lt (Get-Date).AddDays(-30) } | Select-Object DeviceName, UserPrincipalName, LastSyncDateTime`,note:"Stale devices are either lost, retired without being removed, or broken. Each needs an owner."},
 {t:"On the laptop itself: is it joined, enrolled and encrypted?",src:`dsregcmd /status | findstr /i "AzureAdJoined DomainJoined DeviceId TenantName"
manage-bde -status C:                     # BitLocker: Protection On, encryption method
Get-BitLockerVolume | Select-Object MountPoint, ProtectionStatus, EncryptionPercentage
# Intune management extension log (app and script deployments)
Get-Content "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\IntuneManagementExtension.log" -Tail 30`,note:"dsregcmd /status is the first command for any 'device not compliant' or 'can't sign in' ticket on Windows."}],
 breaks:[
 ["Device shows 'Not compliant' but user says it's fine","A rule fails (pending reboot, old build, encryption off) or the device hasn't synced","Device page in Intune lists the failing setting; Settings > Accounts > Access work or school > Sync"],
 ["Autopilot device skips enrolment","Hardware hash not registered, or profile not assigned to its group","Check the device in Autopilot devices; assign the deployment profile; reset and retry"],
 ["BitLocker recovery screen, no key","Key wasn't escrowed before the device was enrolled","Prevent: policy that requires key backup to Entra ID before encryption; find the key in the device object"],
 ["User blocked from Outlook on personal phone","Conditional Access requires a compliant or managed app","Use app protection policies (MAM) for personal phones instead of full enrolment"]],
 prod:`<p>Common pattern: Autopilot for new laptops, a security baseline profile, BitLocker with keys escrowed, Defender for Endpoint, Windows Update for Business rings (from lap A9), compliance plus Conditional Access, and app protection for personal phones. Teams report compliance monthly and chase stale devices. Configuration Manager still manages many on-premises fleets, often co-managed with Intune.</p>`,
 apply:`<p>Write the "lost laptop" runbook: the questions to ask the user, the checks (encrypted? compliant? last sync?), the actions in order (revoke sessions, retire or wipe, reset password), who to tell (manager, security, data protection officer), and what evidence to keep.</p>`,
 quiz:[{q:"Retire vs Wipe in Intune?",o:["The same","Retire removes company data and management; Wipe factory-resets the device","Wipe only clears the browser","Retire deletes the user"],a:1,w:"Retire suits personal devices leaving the company; Wipe is for lost or company devices being reset."},
  {q:"A laptop is non-compliant because a reboot is pending after an update. What happens if your Conditional Access requires compliant devices?",o:["Nothing","After any grace period, it is blocked from company apps until it reboots and syncs","It is wiped","The user is deleted"],a:1,w:"Compliance state feeds Conditional Access; fixing the device and syncing restores access."},
  {q:"Which command shows whether a Windows laptop is Entra joined?",o:["ipconfig /all","dsregcmd /status","gpupdate","net user"],a:1,w:"dsregcmd /status shows AzureAdJoined, DomainJoined and device details."}],
 watch:"intune autopilot compliance policy bitlocker tutorial"},

{id:"a10c4",hat:"s",t:"Sign-in logs, risky apps and Google Workspace basics",
 pred:"A user says they got an MFA prompt they didn't trigger, at 3 a.m. What do you check, and what do you do right away?",
 basics:`<p>Every cloud sign-in is logged: who, when, from which IP and country, which app, whether MFA was done, and which Conditional Access policies applied. The <b>audit log</b> records admin changes (a new admin, a changed policy). <b>OAuth apps</b> (enterprise applications) are third-party apps users or admins have granted access to their data; they keep that access without a password.</p>`,
 why:`<p>An unexpected MFA prompt means someone has the user's password. Reading the sign-in log tells you whether they got in. Separately, attackers increasingly use <b>consent phishing</b>: tricking a user into granting a malicious app access to their mailbox. No password is stolen, MFA is not bypassed, and resetting the password doesn't remove the app's access. The Midnight Blizzard case from card 2 also involved abusing an OAuth app's permissions.</p>`,
 how:`<p><b>Unexpected MFA prompt, first hour:</b> check the user's sign-ins for the IP and location; if a sign-in succeeded, revoke sessions and reset the password; check for new MFA methods registered by the attacker, new inbox rules (forwarding to outside addresses is a classic), and new app consents; then look for the same IP against other users (spray).</p>
<p><b>OAuth hygiene:</b> restrict user consent (allow only verified publishers and low-risk permissions, or require admin approval); review enterprise apps with high permissions such as <code>Mail.ReadWrite</code> or <code>Files.ReadWrite.All</code>.</p>
<p><b>Google Workspace equivalents:</b> Admin console users and groups, organisational units for settings, 2-Step Verification enforcement, security keys for admins, the Security investigation tool and audit logs, API controls for third-party app access, and endpoint management for devices. Concepts map one to one; names differ.</p>`,
 code:[{t:"Sign-in and inbox-rule checks (read-only)",src:`Connect-MgGraph -Scopes "AuditLog.Read.All","MailboxSettings.Read"
$upn = "asha.rao@contoso.onmicrosoft.com"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq '$upn'" -Top 20 |
  Select-Object CreatedDateTime, IpAddress, @{n='Country';e={$_.Location.CountryOrRegion}}, AppDisplayName, @{n='Result';e={$_.Status.ErrorCode}}, ConditionalAccessStatus
Get-MgUserMailFolderMessageRule -UserId $upn -MailFolderId inbox | Select-Object DisplayName, @{n='ForwardTo';e={$_.Actions.ForwardTo.EmailAddress.Address}}
Get-MgUserAuthenticationMethod -UserId $upn | Select-Object Id, @{n='Type';e={$_.AdditionalProperties['@odata.type']}}`,note:"ErrorCode 0 means the sign-in succeeded. Look for success from an unfamiliar country, then for a new authentication method registered around the same time."},
 {t:"Find apps with powerful permissions",src:`Get-MgServicePrincipal -All -Filter "servicePrincipalType eq 'Application'" |
  ForEach-Object {
    $sp = $_
    Get-MgServicePrincipalOauth2PermissionGrant -ServicePrincipalId $sp.Id |
      Where-Object { $_.Scope -match 'Mail\\.ReadWrite|Files\\.ReadWrite\\.All|full_access' } |
      Select-Object @{n='App';e={$sp.DisplayName}}, ConsentType, Scope
  }`,note:"ConsentType AllPrincipals means an admin granted it for everyone; Principal means one user consented. Investigate unknown apps with mail or file write access."}],
 breaks:[
 ["Password reset but attacker still reads mail","Sessions not revoked, or a malicious OAuth app or forwarding rule remains","Revoke sessions; remove the app consent; delete forwarding inbox rules"],
 ["Sign-in logs empty for older dates","Retention: free tiers keep a short window (7 days); P1/P2 about 30 days","Export logs to a Log Analytics workspace or SIEM for longer retention"],
 ["Users keep consenting to random apps","User consent allowed for any app","Set consent to verified publishers and low-impact permissions, with an admin approval workflow"],
 ["Same alert in Google Workspace","Workspace has its own audit logs and alert centre","Admin console > Reporting > Audit and investigation; enforce 2SV; restrict third-party API access"]],
 prod:`<p>Security-minded teams stream sign-in and audit logs to a SIEM (Microsoft Sentinel, Splunk, Elastic), alert on new admin role assignments, impossible travel, mass downloads and new external forwarding rules, and review high-privilege apps quarterly. Small companies often rely on Microsoft's built-in alerts and Secure Score. In either case the sysadmin is usually first to see these signals.</p>`,
 apply:`<p>Write the "unexpected MFA prompt" runbook: what to check in which log, the exact decision points (did a sign-in succeed?), containment steps, and what to tell the user. Map each step to its Google Workspace equivalent.</p>`,
 quiz:[{q:"A user consented to a malicious app with Mail.ReadWrite. You reset their password. Is the app's access gone?",o:["Yes","No: the app holds its own grant; you must remove the consent","Only if MFA is on","Only after 30 days"],a:1,w:"OAuth grants don't depend on the password; revoke the grant and the app's tokens."},
  {q:"After a suspicious successful sign-in, which mailbox change is a classic attacker step?",o:["Changing the theme","An inbox rule forwarding mail to an outside address","Turning on focused inbox","Adding a signature"],a:1,w:"Forwarding rules quietly exfiltrate mail and survive password resets."},
  {q:"Sign-in error code 0 in the log means?",o:["Blocked","Success","MFA denied","Unknown user"],a:1,w:"0 is success; non-zero codes name the failure reason."}],
 watch:"entra sign-in logs investigation consent phishing oauth app"}
],
lab:{t:"Run identity for a small company in a trial tenant",where:"~/pitstop-labs/sys/a10",
 pred:"Before starting: if you enable 'require MFA for all users' with no exclusions and your phone dies, how do you get back into the tenant?",
 setupNote:`<p>This lap has no local virtual machines: it uses a <b>Microsoft 365 trial tenant</b> (Business Premium or E3/E5 trial, which includes Entra ID P1 and Intune). Trial terms, prices and eligibility change, so check Microsoft's current trial page before starting; a card is often required, so set a calendar reminder to cancel. Optionally a Google Workspace trial for the last step. Never use your employer's tenant. The lab folder's <code>up.sh</code> checks for PowerShell 7 and installs the Microsoft.Graph module for your user, and creates a <code>work/</code> folder. <code>check.sh</code> connects to your trial tenant read-only (you sign in when asked) and verifies users, groups, policies and the evidence files you exported. A spare Windows 10/11 VM (evaluation image) is needed for the Intune step; skip that step if you lack the RAM.</p>`,
 setup:`cd ~/pitstop-labs/sys/a10 && ./up.sh`,
 steps:[
 {s:"Create two break-glass accounts (excluded from all Conditional Access, long random passwords stored offline) and a group CA-Exclude-BreakGlass containing them. Then create five test users across Sales and IT with a dynamic group per department.",ok:"Graph shows the two break-glass accounts in the exclude group and two dynamic groups whose members match the department rule.",h:["Dynamic membership rule: <code>(user.department -eq \"Sales\")</code>","Dynamic groups need Entra ID P1, which the trial includes."]},
 {s:"Set up group-based licensing: a group LIC-Standard gets the trial licence; add the five users. Then run the leaver process from card 1 on one user and record each step.",ok:"Four users licensed via the group; the leaver is blocked, sessions revoked, licence removed; your runbook lists each command and its output.",h:["Set UsageLocation before licensing.","<code>Get-MgUserLicenseDetail</code> shows where the licence came from."]},
 {s:"Create the four Conditional Access policies from card 2 in report-only mode, all excluding the break-glass group. Sign in as a test user and read the report-only result in the sign-in log. Then enable the MFA policy.",ok:"Four policies exist; the MFA policy is enabled; a sign-in log entry shows the policy result for a test user.",h:["Check each policy with the What If tool first.","Security defaults must be turned off before Conditional Access policies can be used."]},
 {s:"Optional (needs a Windows VM): enrol the VM in Intune, apply a compliance policy requiring BitLocker, and record the device's compliance state before and after encryption.",ok:"Device appears in Intune; compliance state changes from non-compliant to compliant; dsregcmd /status output saved.",h:["A VM needs a virtual TPM for BitLocker (Hyper-V or VirtualBox 7 with TPM 2.0).","Settings > Accounts > Access work or school > Connect, then sign in with a test user."]},
 {s:"Simulate a compromise on a test user: add an inbox rule forwarding to an outside address and grant consent to a test app. Find both with the card 4 commands, remove them, revoke sessions, then run ./check.sh.",ok:"Your incident note lists the rule and app found, the removal commands, and ./check.sh passes every step.",h:["Use a forwarding address you own.","Outbound forwarding may be blocked by the default anti-spam policy, which is itself a good control to note."]}
 ],
 accept:["A leaver runbook and an unexpected-MFA-prompt runbook, each with exact commands.","An export of your Conditional Access policies (JSON) in your portfolio repo, with a short rationale for each.","A one-page Microsoft 365 to Google Workspace mapping table for the tasks in this lap."],
 stretch:"Start a Google Workspace trial and repeat steps 1, 2 and 5 there (users, OUs, groups, 2SV enforcement, audit log search), then write what was easier or harder.",
 done:"Paste your runbooks, the policy list with states, and the check.sh output. Then cancel the trial if you no longer need it."},
boss:["Walk through a leaver process in order and explain why blocking sign-in alone isn't enough.","Design a Conditional Access baseline for 50 users. Explain report-only mode, break-glass accounts and why legacy authentication must be blocked.","A laptop is stolen and a user reports an MFA prompt they didn't trigger on the same day. Give your first-hour actions in order, with the evidence you'd collect."]
});
