/* Lap: Cloud and identity basics (s14). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s14",track:"sec",name:"Cloud and identity basics",
goal:"Read AWS CloudTrail and Microsoft Entra ID logs well enough to answer who did what, from where, with which identity, and to spot risky permission changes and identity attacks.",
res:[["AWS: CloudTrail record contents","https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html"],["AWS: IAM identities (users, groups, roles)","https://docs.aws.amazon.com/IAM/latest/UserGuide/id.html"],["AWS: use IMDSv2 for instance metadata","https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html"],["Microsoft Learn: sign-in logs in Microsoft Entra ID","https://learn.microsoft.com/en-us/entra/identity/monitoring-health/concept-sign-ins"],["Microsoft Learn: audit logs in Microsoft Entra ID","https://learn.microsoft.com/en-us/entra/identity/monitoring-health/concept-audit-logs"],["Microsoft Learn: Entra authentication and authorization error codes","https://learn.microsoft.com/en-us/entra/identity-platform/reference-error-codes"],["MITRE ATT&CK: Cloud matrix","https://attack.mitre.org/matrices/enterprise/cloud/"],["Stratus Red Team (Datadog): cloud attack simulation","https://stratus-red-team.cloud/"],["Videos: AWS CloudTrail investigation for SOC","https://www.youtube.com/results?search_query=aws+cloudtrail+investigation+incident+response+soc"]],
work:"With your lead's OK, find out which cloud and identity logs your company collects (CloudTrail, Entra sign-in and audit logs, Google Workspace audit) and whether they reach the SIEM. Read-only, look at your own account's last ten sign-ins in your identity provider's portal (My Sign-Ins in Microsoft, or your Google account's security page) and explain each line.",
cards:[
{id:"s14c1",hat:"s",t:"Who is acting? Identities in AWS and Entra ID",
 pred:"A CloudTrail event shows userIdentity.type AssumedRole with an ARN ending in /i-0abc123. Was it a person, a program, or a server? How would you find out who was behind it?",
 basics:`<p>In the cloud, every action is an API call made by an <b>identity</b>. In AWS: <b>IAM users</b> (long-lived access keys or a console password), <b>roles</b> (no permanent credentials; someone or something <i>assumes</i> them and gets temporary credentials from <b>STS</b>), and the <b>root user</b> (owns the account, should be locked away). In Microsoft Entra ID: <b>users</b>, <b>groups</b>, and <b>service principals</b> (the identity of an application). <b>Policies</b> say what each identity may do.</p>`,
 why:`<p><b>A real case:</b> in 2019, an attacker exploited a misconfigured web application firewall running on an EC2 server at Capital One with server-side request forgery (SSRF). The server could reach the EC2 instance metadata service, which handed out the temporary credentials of the server's IAM role. That role could list and read S3 buckets, and data on about 100 million people in the US and 6 million in Canada was taken. US regulators fined Capital One $80 million in 2020. No password was stolen: a role's credentials were, and every action showed in CloudTrail under that role. AWS released IMDSv2, which blocks this simple SSRF path, later in 2019.</p>`,
 how:`<p><b>Reading userIdentity in CloudTrail:</b></p>
<table><tbody>
<tr><td><code>IAMUser</code></td><td>A named user, with <code>accessKeyId</code>. Keys starting <code>AKIA</code> are long-term; <code>ASIA</code> are temporary</td></tr>
<tr><td><code>AssumedRole</code></td><td>Temporary role credentials. The ARN looks like <code>arn:aws:sts::111122223333:assumed-role/RoleName/SessionName</code>. The <b>session name</b> is a clue: an instance id (<code>i-0abc123</code>) means an EC2 server's role; an email means a person through SSO</td></tr>
<tr><td><code>Root</code></td><td>The account's root user. Any root activity beyond rare admin tasks is an alert</td></tr>
<tr><td><code>AWSService</code></td><td>AWS itself acting for you (e.g. an Auto Scaling action)</td></tr>
</tbody></table>
<p><b>Following a role back to a person:</b> find the <code>AssumeRole</code> (or <code>AssumeRoleWithSAML</code>, <code>AssumeRoleWithWebIdentity</code>) event that created the session: same role, matching session name and time. Its userIdentity is who assumed it. For SSO users the session name is usually their username.</p>
<p><b>Instance metadata:</b> every EC2 server can query <code>169.254.169.254</code> for its role's credentials. IMDSv1 answers any GET request, so an SSRF bug can fetch them; IMDSv2 requires a session token obtained with a PUT request, which blocks most SSRF. Requiring IMDSv2 is a standard hardening step.</p>
<p><b>Entra ID:</b> sign-ins and audit events name a user (UPN) or a service principal (app id). Applications act either <i>on behalf of a user</i> (delegated permissions) or <i>as themselves</i> (application permissions, which can be very broad, e.g. read every mailbox).</p>
<p><b>Shared responsibility:</b> the provider secures the cloud's hardware and services; you secure identities, permissions, configurations and data. Nearly every cloud breach in the news is on the customer side.</p>`,
 code:[{t:"Who am I, and who was behind a role session? (lab dataset, jq)",src:`# your own identity, if you have AWS CLI access to a sandbox account
aws sts get-caller-identity
# lab: count events by identity type and principal
jq -r '.Records[] | [.userIdentity.type, (.userIdentity.arn // .userIdentity.invokedBy // "-")] | @tsv' data/cloudtrail/*.json | sort | uniq -c | sort -rn | head -20
# find the AssumeRole that created a given role session
jq -r --arg s "i-0abc123" '.Records[] | select(.eventName | startswith("AssumeRole")) | select(.requestParameters.roleSessionName == $s) |
  [.eventTime, .userIdentity.type, (.userIdentity.arn // .userIdentity.invokedBy // "-"), .sourceIPAddress, .requestParameters.roleArn] | @tsv' data/cloudtrail/*.json
# long-term key usage (AKIA) vs temporary (ASIA)
jq -r '.Records[] | .userIdentity.accessKeyId // empty' data/cloudtrail/*.json | cut -c1-4 | sort | uniq -c`,note:"EC2 roles are assumed by the EC2 service itself, so their AssumeRole events show invokedBy ec2.amazonaws.com rather than a person."}],
 breaks:[
 ["Can't tell which person used a role","Shared role, generic session names","Require SSO with the username as session name; set <code>sts:SourceIdentity</code> so the person's identity carries through role chains"],
 ["EC2 role credentials used from an outside IP","Credentials stolen from the server (SSRF on IMDSv1, or malware)","CloudTrail shows the instance role session with sourceIPAddress outside AWS. Revoke sessions for the role, require IMDSv2, investigate the server"],
 ["Root user activity in the logs","Someone logged in as root","Alert on every root event; root should have MFA, no access keys, and be used only for rare account tasks"],
 ["Old AKIA key still active, nobody knows whose","Long-term keys for a departed person or forgotten script","IAM credential report: last used date, owner; rotate or delete"],
 ["App with 'read all mail' permission nobody remembers approving","Application permission granted by an admin long ago","Entra enterprise apps: review permissions and consent history; remove if unowned"]],
 prod:`<p>Good practice: people sign in through SSO (IAM Identity Center, Entra ID, Okta) and get short-lived role credentials; long-term access keys are rare and rotated; root and Global Administrator accounts are few, protected by phishing-resistant MFA, and alerted on. CloudTrail is enabled in all regions as an organisation trail into a separate, locked logging account, so an attacker in one account can't delete the evidence.</p>`,
 apply:`<p>Using the lab CloudTrail dataset, list every distinct identity (type, ARN) and for each role session trace it back to who assumed it. Flag anything that is root, an old long-term key, or a server role used from outside the expected network.</p>`,
 quiz:[{q:"A CloudTrail accessKeyId starts with ASIA. What does that mean?",o:["Root key","Temporary credentials from STS (e.g. an assumed role)","A key from the Asia region","A deleted key"],a:1,w:"AKIA is a long-term IAM user key; ASIA is temporary session credentials."},
  {q:"How did the 2019 Capital One attacker get AWS credentials?",o:["Phished an engineer","Used SSRF to make a server fetch its IAM role credentials from the instance metadata service","Guessed the root password","Bought them online"],a:1,w:"The server's role credentials came from IMDSv1 via SSRF. IMDSv2 blocks that simple path."},
  {q:"Why send CloudTrail to a separate logging account?",o:["It's cheaper","An attacker who controls one account can't delete or stop logs stored elsewhere","AWS requires it","Logs are faster there"],a:1,w:"Evidence should live outside the blast radius of the systems it records."}],
 watch:"aws iam roles sts assume role explained security"},

{id:"s14c2",hat:"s",t:"Read CloudTrail like an investigator",
 pred:"An access key was accidentally pushed to a public GitHub repo two hours ago. Which CloudTrail fields and queries tell you whether someone used it, and what they did?",
 basics:`<p><b>CloudTrail</b> records AWS API calls: who (<code>userIdentity</code>), what (<code>eventSource</code> + <code>eventName</code>, e.g. <code>iam.amazonaws.com</code> / <code>CreateUser</code>), when (<code>eventTime</code>, UTC), from where (<code>sourceIPAddress</code>, <code>userAgent</code>), with what input (<code>requestParameters</code>) and result (<code>responseElements</code>, <code>errorCode</code>). <b>Event history</b> in the console keeps 90 days of management events; a <b>trail</b> stores them in S3 for as long as you like.</p>`,
 why:`<p><b>A clearly generic scenario</b> (it happens constantly, so no single named case is needed): a developer commits an access key to a public repository. Automated scanners run by attackers find exposed keys quickly, sometimes within minutes. AWS also scans public GitHub, emails the account owner and attaches a quarantine policy to the exposed key, but that limits only some actions. The first call an attacker makes is often <code>GetCallerIdentity</code> ("whose key is this?"), followed by listing what's there and trying to create persistence. The investigation is the same each time: find every call made with that key, from where, and what changed.</p>`,
 how:`<p><b>The investigator's questions and fields:</b></p>
<table><tbody>
<tr><td>Was the key used, and by whom?</td><td>Filter <code>userIdentity.accessKeyId</code>; compare <code>sourceIPAddress</code> and <code>userAgent</code> with the legitimate user's normal ones</td></tr>
<tr><td>What did they try?</td><td>List <code>eventName</code> in time order. Recon looks like <code>GetCallerIdentity</code>, <code>ListBuckets</code>, <code>ListUsers</code>, <code>DescribeInstances</code> across many regions</td></tr>
<tr><td>What failed?</td><td><code>errorCode</code> <code>AccessDenied</code> / <code>UnauthorizedOperation</code>: shows intent even without success</td></tr>
<tr><td>What changed?</td><td>Write events (<code>readOnly: false</code>): created users, keys, roles, policies, instances, security group rules</td></tr>
<tr><td>Did they make new credentials?</td><td><code>CreateAccessKey</code>, <code>CreateLoginProfile</code>, <code>CreateUser</code>, <code>AssumeRole</code> into other roles; follow each new identity as its own thread</td></tr>
</tbody></table>
<p><b>Management vs data events:</b> management events (create, delete, change configuration) are logged by default. <b>Data events</b> (S3 <code>GetObject</code>, Lambda invokes) are off by default and cost extra, so "which files were read?" may have no answer unless they were enabled beforehand. Say so in your report rather than guess.</p>
<p><b>Regions:</b> attackers like unused regions (launching crypto-mining instances where nobody looks). Make sure the trail covers all regions, and check <code>awsRegion</code> in results.</p>
<p><b>Tools:</b> jq on raw JSON for small sets; CloudTrail Lake or Athena (SQL over S3) for large ones; or the SIEM. The questions don't change.</p>`,
 code:[{t:"Investigate one access key (lab dataset)",src:`K=AKIAEXAMPLELEAKED01
# every call with the key, in time order
jq -r --arg k "$K" '.Records[] | select(.userIdentity.accessKeyId==$k) |
  [.eventTime, .awsRegion, .sourceIPAddress, .eventSource, .eventName, (.errorCode // "ok")] | @tsv' data/cloudtrail/*.json | sort
# which IPs and user agents used it? (the owner's normal ones vs new)
jq -r --arg k "$K" '.Records[] | select(.userIdentity.accessKeyId==$k) | [.sourceIPAddress, .userAgent] | @tsv' data/cloudtrail/*.json | sort | uniq -c
# only changes (write events) that succeeded
jq -r --arg k "$K" '.Records[] | select(.userIdentity.accessKeyId==$k and .readOnly==false and .errorCode==null) |
  [.eventTime, .eventName, (.requestParameters | tostring | .[0:120])] | @tsv' data/cloudtrail/*.json
# denied attempts show intent
jq -r '.Records[] | select(.errorCode=="AccessDenied") | [.eventTime, .userIdentity.arn, .eventName] | @tsv' data/cloudtrail/*.json | sort | head -30`,note:"In a real account, first contain (deactivate the key) and then investigate; CloudTrail keeps the history either way."},
 {t:"The same question in Athena SQL (real accounts with a trail in S3)",src:`SELECT eventtime, awsregion, sourceipaddress, eventsource, eventname, errorcode
FROM cloudtrail_logs
WHERE useridentity.accesskeyid = 'AKIAEXAMPLELEAKED01'
  AND eventtime > '2026-12-23T00:00:00Z'
ORDER BY eventtime;`,note:"The table is created once over the trail's S3 prefix (the CloudTrail console can generate it). Partitioning by date keeps queries cheap."}],
 breaks:[
 ["Can't see S3 object reads in an exfil investigation","Data events weren't enabled","State the gap in the report; use S3 server access logs if enabled; enable data events for sensitive buckets going forward"],
 ["Attacker activity missing for some regions","Trail not multi-region, or region disabled in a view","Use an organisation trail for all regions; query all awsRegion values"],
 ["Same key, two IP sets, unsure which is the attacker","Developer and attacker both used it","Compare user agents, ASN/geo of IPs and timing with the developer's history; ask the developer"],
 ["Events appear late","CloudTrail delivers to S3 within about 15 minutes typically","Allow for delay in queries and alerts; use EventBridge for near-real-time"],
 ["Lost track after the attacker created a new user","Investigated only the first key","Follow every identity the attacker created or assumed as a new thread"]],
 prod:`<p>Teams send CloudTrail to the SIEM and also enable <b>GuardDuty</b>, which flags things like credentials used from unusual places, known-bad IPs and crypto-mining. Responders use runbooks for exposed keys: deactivate the key, review its CloudTrail activity, delete anything created, rotate secrets the identity could read, and check billing for unexpected resources. Prevention: secret scanning in repos (GitHub secret scanning, gitleaks), and no long-term keys for people.</p>`,
 apply:`<p>The lab dataset contains a leaked-key incident hidden among normal activity. Find the key's first malicious use, list every action in order, separate recon, failed attempts and successful changes, and name every new identity the attacker created.</p>`,
 quiz:[{q:"Which call is often an attacker's first with a stolen AWS key?",o:["DeleteBucket","GetCallerIdentity","CreateVpc","StopInstances"],a:1,w:"It's the AWS 'whoami': it reveals the account and identity behind the key and needs no permissions."},
  {q:"Your report must say which S3 files the attacker read, but data events were off. What do you write?",o:["Guess based on bucket names","State that object-level reads weren't logged, what evidence exists (e.g. ListBucket calls), and the gap","Say nothing was read","Delete the bucket"],a:1,w:"Be precise about what evidence can and can't show."},
  {q:"Why look at AccessDenied events?",o:["They're errors to ignore","They show what the attacker tried, revealing intent and next steps even when blocked","They prove the attack failed completely","They cost money"],a:1,w:"Denied attempts map the attacker's goals and the limits of the stolen identity."}],
 watch:"cloudtrail log analysis leaked access key investigation"},

{id:"s14c3",hat:"s",t:"Risky permission and logging changes",
 pred:"Name five AWS API calls that, if made unexpectedly at 3 a.m., you'd want to be woken for. What do they have in common?",
 basics:`<p>Attackers in a cloud account want three things: <b>more permissions</b> (attach admin policies, create users and keys), <b>persistence</b> (new identities or trust relationships that survive a key rotation), and <b>less visibility</b> (stop logging, disable detection). Each shows as a specific API call in CloudTrail, or as a specific operation in the Entra audit log. A short list of these is one of the highest-value alerts in cloud security.</p>`,
 why:`<p><b>A real case:</b> in June 2014, Code Spaces, a code-hosting company running on AWS, had an attacker gain access to its AWS control panel and demand money. When the company tried to regain control, the attacker deleted most of its data, machines and backups, which were in the same account. Code Spaces announced it could no longer operate and shut down. Destructive power came from one identity with too many rights and no separate, protected backups.</p>`,
 how:`<p><b>AWS watch list</b> (CloudTrail eventName):</p>
<table><tbody>
<tr><td>Privilege</td><td><code>AttachUserPolicy</code>, <code>AttachRolePolicy</code>, <code>PutUserPolicy</code>, <code>PutRolePolicy</code> (especially with <code>AdministratorAccess</code> or <code>"Action":"*"</code>), <code>AddUserToGroup</code>, <code>CreatePolicyVersion</code> with set-as-default</td></tr>
<tr><td>Persistence</td><td><code>CreateUser</code>, <code>CreateAccessKey</code>, <code>CreateLoginProfile</code>, <code>UpdateLoginProfile</code>, <code>UpdateAssumeRolePolicy</code> (letting an outside account assume a role), new identity provider</td></tr>
<tr><td>Defence evasion</td><td><code>StopLogging</code>, <code>DeleteTrail</code>, <code>UpdateTrail</code>, <code>PutEventSelectors</code>, GuardDuty <code>DeleteDetector</code>, <code>DisableSecurityHub</code></td></tr>
<tr><td>Exposure</td><td><code>PutBucketPolicy</code> or <code>PutBucketAcl</code> granting public access, <code>DeleteBucketPublicAccessBlock</code>, <code>AuthorizeSecurityGroupIngress</code> from 0.0.0.0/0 on SSH/RDP/DB ports, <code>ModifySnapshotAttribute</code> sharing a snapshot</td></tr>
<tr><td>Destruction</td><td>Mass <code>TerminateInstances</code>, <code>DeleteBucket</code>, <code>DeleteDBInstance</code>, deleting backups</td></tr>
</tbody></table>
<p><b>Entra ID audit log equivalents:</b> "Add member to role" (especially Global Administrator), "Add service principal credentials" or "Update application – Certificates and secrets management" (new secret on an app = persistence), "Consent to application" (an app granted access to data), "Add app role assignment to service principal", "Update conditional access policy" or "Delete conditional access policy", "Update user" with new authentication methods.</p>
<p><b>Context decides:</b> the same call made by the Terraform pipeline role during a change window is normal; made by a human's key from a new IP at 3 a.m. it's an incident. Good alerts include identity, source and a pointer to the change ticket.</p>
<p><b>Read the parameters:</b> <code>AttachUserPolicy</code> with <code>policyArn</code> <code>arn:aws:iam::aws:policy/AdministratorAccess</code> is very different from a read-only policy. <code>PutBucketPolicy</code> with <code>"Principal":"*"</code> means public.</p>`,
 code:[{t:"Watch-list sweep over CloudTrail (lab dataset)",src:`WATCH='AttachUserPolicy|AttachRolePolicy|PutUserPolicy|PutRolePolicy|AddUserToGroup|CreatePolicyVersion|CreateUser|CreateAccessKey|CreateLoginProfile|UpdateLoginProfile|UpdateAssumeRolePolicy|StopLogging|DeleteTrail|UpdateTrail|PutEventSelectors|DeleteDetector|PutBucketPolicy|PutBucketAcl|DeleteBucketPublicAccessBlock|AuthorizeSecurityGroupIngress|ModifySnapshotAttribute'
jq -r --arg w "^($WATCH)$" '.Records[] | select(.eventName | test($w)) |
  [.eventTime, .eventName, (.userIdentity.arn // "-"), .sourceIPAddress, (.errorCode // "ok")] | @tsv' data/cloudtrail/*.json | sort
# admin policy attachments specifically
jq -r '.Records[] | select(.eventName | test("Attach(User|Role|Group)Policy")) | select(.requestParameters.policyArn | test("AdministratorAccess")) |
  [.eventTime, .userIdentity.arn, (.requestParameters.userName // .requestParameters.roleName // .requestParameters.groupName)] | @tsv' data/cloudtrail/*.json
# public bucket policies
jq -r '.Records[] | select(.eventName=="PutBucketPolicy") | select((.requestParameters.bucketPolicy | tostring) | test("\\"Principal\\":\\"\\\\*\\"|\\"AWS\\":\\"\\\\*\\"")) |
  [.eventTime, .userIdentity.arn, .requestParameters.bucketName] | @tsv' data/cloudtrail/*.json`,note:"The baseline matters: run the sweep on a normal week first and note which identities (pipelines, admins) make these calls legitimately."},
 {t:"A Sigma rule for the most important one (from S12)",src:`title: AWS CloudTrail Logging Stopped Or Deleted
id: 3b1f0e7a-2c44-4d1e-9a51-7a9e0c2b6d10
status: experimental
logsource:
  product: aws
  service: cloudtrail
detection:
  selection:
    eventSource: cloudtrail.amazonaws.com
    eventName:
      - StopLogging
      - DeleteTrail
      - UpdateTrail
      - PutEventSelectors
  condition: selection
falsepositives:
  - Planned logging changes by the platform team (check the change ticket)
level: high
tags:
  - attack.defense-evasion
  - attack.t1562.008`,note:"SigmaHQ already has rules like this for AWS; reading theirs is a good way to check yours."}],
 breaks:[
 ["Alert storm from the deployment pipeline","Infrastructure-as-code roles legitimately create users and policies","Exclude the pipeline role by exact ARN; alert if it's used from outside the CI network"],
 ["Attacker stopped CloudTrail; you saw nothing afterwards","Single trail in the same account, no alert on StopLogging","Organisation trail in a separate account; alert on StopLogging/DeleteTrail; SCP to deny them"],
 ["Public bucket found by a researcher, not by you","No alert on PutBucketPolicy/ACL; account-level public access block off","Enable S3 Block Public Access at account level; alert on its removal"],
 ["New Entra app secret went unnoticed for months","Audit log not collected or not alerted","Alert on 'Add service principal credentials'; review app credentials quarterly"],
 ["Same alert, unclear if approved","No link to change management","Require change tickets for privileged changes; include the ticket id in commit messages and session tags"]],
 prod:`<p>Prevention backs up the alerts: AWS Organizations service control policies (SCPs) that deny <code>StopLogging</code>, leaving the organisation, or disabling GuardDuty in member accounts; least-privilege roles; IAM Access Analyzer to find resources shared outside the account; Entra Privileged Identity Management for just-in-time admin roles. Tools such as Prowler, ScoutSuite and AWS Security Hub check configuration against benchmarks (CIS AWS Foundations).</p>`,
 apply:`<p>Run the watch-list sweep on the lab dataset. For each hit, decide normal or suspicious using identity, source IP, time and whether it matches the change list in data/changes.csv. Write a Sigma rule for the admin-policy attachment and test it mentally against the hits.</p>`,
 quiz:[{q:"Which event most directly shows an attacker trying to hide their tracks in AWS?",o:["ListBuckets","StopLogging","DescribeInstances","GetObject"],a:1,w:"Stopping CloudTrail removes visibility; it should page someone and ideally be denied by an SCP."},
  {q:"An unknown IP calls UpdateAssumeRolePolicy on a production role, adding another AWS account id. Why is it serious?",o:["It changes the role's name","It lets an outside account assume the role: persistence that survives key rotation","It deletes the role","It's read-only"],a:1,w:"The trust policy decides who can assume a role. Adding an outside principal is a durable backdoor."},
  {q:"What made the 2014 Code Spaces attack fatal for the company?",o:["Slow servers","One compromised identity could delete production data and the backups, which were in the same account","A bug in AWS","Lack of encryption"],a:1,w:"Separate, protected backups and least privilege limit the blast radius of one identity."}],
 watch:"aws cloudtrail detect privilege escalation iam attach policy stoplogging"},

{id:"s14c4",hat:"s",t:"Identity attacks in sign-in logs: MFA fatigue and token theft",
 pred:"A user's sign-in log shows 30 MFA denials in 20 minutes, then one approval from a new country. What happened, and what would you do in the next ten minutes?",
 basics:`<p>Identity providers (Microsoft Entra ID, Okta, Google) log every <b>sign-in</b>: user, app, time, IP and location, device, whether MFA was required and how it went, and the result. <b>MFA</b> stops most password attacks, so attackers go around it: <b>MFA fatigue</b> (spamming push prompts until the user approves), <b>adversary-in-the-middle phishing</b> (a proxy page that captures the session cookie after MFA), and <b>token theft</b> from a compromised device.</p>`,
 why:`<p><b>A real case:</b> in September 2022 Uber reported that an attacker, whom it linked to the Lapsus$ group, had obtained a contractor's password and then sent repeated MFA push requests; the contractor eventually accepted one. Public reporting also described the attacker contacting the contractor on WhatsApp pretending to be Uber IT. With that access the attacker reached internal tools. Microsoft later enforced <b>number matching</b> in Authenticator push notifications (from May 2023), which makes blind approval much harder.</p>`,
 how:`<p><b>Read an Entra sign-in record:</b> <code>userPrincipalName</code>, <code>appDisplayName</code>, <code>ipAddress</code>, <code>location</code>, <code>status.errorCode</code> (0 = success), <code>authenticationRequirement</code> (single or multi factor), <code>authenticationDetails</code> (which MFA method, succeeded or not), <code>deviceDetail</code> (managed or not), <code>riskLevelDuringSignIn</code>, <code>conditionalAccessStatus</code>.</p>
<table><tbody>
<tr><td><code>50126</code></td><td>Invalid username or password</td></tr>
<tr><td><code>50074</code></td><td>Strong authentication (MFA) required: password was right, MFA prompt follows</td></tr>
<tr><td><code>500121</code></td><td>Authentication failed during strong authentication (MFA denied or timed out)</td></tr>
<tr><td><code>50053</code></td><td>Account locked (smart lockout) or sign-in blocked</td></tr>
</tbody></table>
<p><b>Patterns:</b></p>
<ul><li><b>Password spray</b> (S10, cloud version): many users, 50126, one IP or ASN.</li>
<li><b>Correct password, MFA blocked:</b> 50074 then 500121 repeatedly for one user from an unfamiliar IP. The password is compromised even if MFA held: reset it.</li>
<li><b>MFA fatigue:</b> many 500121 then a success, often outside working hours.</li>
<li><b>Token replay / AiTM:</b> a successful sign-in where MFA was "satisfied by claim in the token", from an IP and device the user has never used, minutes after a phishing click (S9).</li>
<li><b>Impossible travel:</b> successes from two countries too far apart for the time between them (watch for VPNs and mobile carriers giving false positives).</li></ul>
<p><b>After the sign-in, check the audit log:</b> new MFA method registered (attackers add their own phone), new inbox rules, app consents, role changes. Persistence usually follows within minutes.</p>
<p><b>Response:</b> revoke sessions (<code>Revoke-MgUserSignInSession</code>), reset the password, remove unknown MFA methods, block the IP, check what the account accessed, and talk to the user by phone (not chat or email from the compromised account).</p>`,
 code:[{t:"Find MFA fatigue and new-method registration (lab Entra exports, jq)",src:`# per user: MFA denials (500121) and successes, with IPs
jq -r '.[] | select(.status.errorCode==500121 or .status.errorCode==0) |
  [.createdDateTime, .userPrincipalName, .status.errorCode, .ipAddress, (.location.countryOrRegion // "-")] | @tsv' data/entra/signins.json | sort > /tmp/mfa.tsv
awk -F'\\t' '$3==500121 {d[$2]++} END {for (u in d) if (d[u]>=10) print u, d[u], "MFA denials"}' /tmp/mfa.tsv
# what did the flagged user do right after? (audit log)
jq -r --arg u "r.kapoor@lab.example" '.[] | select(.initiatedBy.user.userPrincipalName==$u or (.targetResources[]?.userPrincipalName==$u)) |
  [.activityDateTime, .activityDisplayName, .result] | @tsv' data/entra/audit.json | sort`,note:"The audit log shows 'User registered security info' and consent or role events. Pair them with the sign-in time."},
 {t:"Contain an account in Entra ID (Microsoft Graph PowerShell; needs admin roles)",src:`Connect-MgGraph -Scopes "User.ReadWrite.All","UserAuthenticationMethod.ReadWrite.All"
$u = Get-MgUser -UserId "r.kapoor@yourcompany.com"
Revoke-MgUserSignInSession -UserId $u.Id               # invalidate refresh tokens and sessions
Get-MgUserAuthenticationMethod -UserId $u.Id | Format-List   # look for methods the user didn't add
Update-MgUser -UserId $u.Id -AccountEnabled:$false      # if compromise is confirmed and IR agrees`,note:"Tier 1 analysts usually request these actions through a runbook rather than running them. Know what each does so you can ask precisely."}],
 breaks:[
 ["Password reset, attacker still in","Sessions and refresh tokens survived","Revoke sessions; check sign-ins after the revoke time"],
 ["Attacker back next day with MFA","They registered their own MFA method","Audit log 'User registered security info'; remove it; require re-registration from a trusted location"],
 ["Impossible-travel alerts every day","Corporate VPN or mobile carrier exits in other countries","Add known VPN egress IPs as named locations; weigh device and ASN, not just geography"],
 ["MFA 'passed' though the user didn't approve anything","Stolen session token replayed (AiTM phishing)","Sign-in shows MFA satisfied by token claim, unfamiliar IP/device. Revoke sessions; require compliant devices or phishing-resistant MFA"],
 ["Repeated 50074/500121 dismissed because MFA held","Analyst ignored that the password is known","Reset the password; the next attempt might be a fatigue attack or a phish"]],
 prod:`<p>Mature identity setups use conditional access (require MFA, block legacy authentication, require compliant devices for sensitive apps), number matching or phishing-resistant MFA (FIDO2 security keys, passkeys, Windows Hello for Business), Entra ID Protection risk policies, and send sign-in and audit logs to the SIEM. Okta and Google Workspace have equivalent logs; the patterns are the same.</p>`,
 apply:`<p>The lab Entra exports contain an MFA fatigue attack and a quieter token-replay sign-in. Find both, list the audit-log changes each attacker made afterwards, and write a containment plan in the order you'd execute it.</p>`,
 quiz:[{q:"A user shows repeated 50074 followed by 500121 from an unfamiliar IP, but never a success. What does it tell you?",o:["Nothing happened","The attacker has the correct password; MFA stopped them so far, so reset the password","The user forgot their password","MFA is broken"],a:1,w:"50074 means the password check passed and MFA was required."},
  {q:"Right after a suspicious successful sign-in, which audit event is a strong persistence sign?",o:["User viewed their profile","User registered security info (a new MFA method)","User changed their display language","User signed out"],a:1,w:"Attackers add their own MFA method to come back later."},
  {q:"What did number matching change about MFA push approval?",o:["It removed MFA","The user must type a number shown on the sign-in screen, so they can't approve a prompt they didn't start","It made sign-in faster","It requires SMS"],a:1,w:"Blind approval of a push spam becomes very difficult."}],
 watch:"entra id sign-in logs investigation mfa fatigue token theft"}
],
lab:{t:"Investigate a cloud account and an identity compromise from logs",where:"~/pitstop-labs/sec/s14",
 pred:"Before starting: which will be harder to reconstruct, the AWS key incident or the Entra identity compromise, and why?",
 setupNote:`<p>Docker only, about 1-2 GB RAM, no cloud account needed. A <b>tools</b> container with jq, Python, DuckDB (SQL over JSON, like a mini Athena), AWS CLI and Microsoft Graph PowerShell (for reading command syntax only). Data, all synthetic and generated for the lab: <b>data/cloudtrail/</b> about two weeks of CloudTrail for one AWS account (normal activity by SSO users, an EC2 role and a Terraform pipeline role, plus a hidden incident: a leaked long-term key used from a new IP for GetCallerIdentity, multi-region recon, denied attempts, CreateUser, AttachUserPolicy AdministratorAccess, CreateAccessKey for the new user, a public PutBucketPolicy, and a StopLogging attempt), <b>data/changes.csv</b> (approved changes), and <b>data/entra/</b> sign-in and audit exports for one tenant (a password spray, an MFA fatigue success followed by new MFA method registration and an app consent, and a token-replay sign-in). Optional: <b>LocalStack</b> community (./up.sh --localstack) to practise IAM and S3 API calls locally; optional stretch: Stratus Red Team in your own sandbox AWS account, only with a budget alert set first and a cleanup at the end.</p>`,
 setup:`cd ~/pitstop-labs/sec/s14 && ./up.sh
docker compose exec tools bash     # data/ and answers/ are mounted
# optional: ./up.sh --localstack   (local AWS API emulator on http://localhost:4566)`,
 steps:[
 {s:"Identities: list every identity in the CloudTrail data, trace each role session to who assumed it, and flag root use, long-term keys and anything unexpected.",ok:"An identity table with type, ARN, key prefix, and normal or suspicious; the leaked AKIA key is flagged.",h:["Card 1's jq commands.","EC2 role sessions are assumed by ec2.amazonaws.com."]},
 {s:"Leaked key: reconstruct everything the leaked key did, in order, splitting recon, denied attempts and successful changes, and follow the new user it created.",ok:"A UTC timeline from the first GetCallerIdentity to the last action, including the new user's own activity.",h:["Card 2's queries.","Re-run them with the new user's access key id."]},
 {s:"Watch list: run the risky-change sweep, compare each hit with data/changes.csv, and mark approved or suspicious.",ok:"Each hit marked; the AdministratorAccess attachment, public bucket policy and StopLogging attempt are suspicious; pipeline changes are approved.",h:["Card 3's sweep.","Match on identity, time and resource name with changes.csv."]},
 {s:"Identity: in the Entra data, find the password spray source, the MFA fatigue victim and what the attacker did after, and the token-replay sign-in.",ok:"Spray IP and user count; fatigue victim, denial count, success time, new MFA method and app consent; token-replay sign-in with why it stands out.",h:["Card 4's jq.","Token replay: success with MFA satisfied by token claim from a never-seen IP and device."]},
 {s:"Report and contain: write answers/report.md with both timelines, the containment steps in order for each incident (AWS and Entra), and two Sigma rules (StopLogging, admin policy attachment).",ok:"report.md and two rules in answers/rules/; ./check.sh passes (it checks the key id, the created user, the victim UPN, the spray IP and rule syntax).",h:["AWS containment: deactivate both keys, delete the backdoor user, revert the bucket policy, confirm logging is on.","Entra containment: revoke sessions, reset password, remove the attacker's MFA method and the consented app."]}
 ],
 accept:["answers/report.md with two UTC timelines and containment plans a manager could follow.","Two tested-by-eye Sigma rules for CloudTrail, added to your S12 detection repo.","A one-page cloud log cheat sheet: identity types, the watch list, and the Entra error codes."],
 stretch:"In your own sandbox AWS account (budget alert first), run one Stratus Red Team technique such as aws.persistence.iam-create-admin-user, find it in CloudTrail Event history, then run its cleanup. Or load the CloudTrail data into DuckDB and redo step 2 in SQL.",
 done:"Paste your two timelines, the containment plans, and ./check.sh output."},
boss:["Without notes: explain the difference between an IAM user, a role and the root user, and how you'd trace an AssumedRole event back to a person.","List eight AWS API calls on your watch list, grouped by privilege, persistence, evasion and exposure, with one sentence each on why.","A user has 25 MFA denials and then a success from a new country. Write your first five actions, in order, and say why each comes where it does."]
});
