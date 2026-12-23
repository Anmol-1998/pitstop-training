/* Lap l11 "Cloud, deploys and reliability": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l11={
goal:"Understand cloud identity and networks, define infrastructure as code, ship without breaking users, and run on reliability numbers instead of hope.",
res:[["AWS IAM best practices","https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html"],["Terraform: Docker provider tutorial (free, local)","https://developer.hashicorp.com/terraform/tutorials/docker-get-started"],["Google SRE book: service level objectives","https://sre.google/sre-book/service-level-objectives/"],["Google SRE workbook: alerting on SLOs (burn rates)","https://sre.google/workbook/alerting-on-slos/"],["AWS Builders' Library: automating safe, hands-off deployments","https://aws.amazon.com/builders-library/automating-safe-hands-off-deployments/"]],
cards:{
l11c1:{
 basics:`<p><b>IAM</b> (identity and access management) decides who or what can do which actions on which cloud resources. A <b>VPC</b> is your private network in the cloud, split into subnets. <b>Security groups</b> are firewalls attached to resources.</p>`,
 why:`<p>Most cloud breaches come from misconfiguration, not clever exploits. In 2019 the Capital One attacker turned an SSRF bug into AWS credentials, and those credentials belonged to a role with far more access to storage than that component needed; about 106 million people's data was taken. In 2014 the code-hosting company Code Spaces had its AWS console account taken over. When it refused a ransom, the attacker deleted its machines, storage and backups (which lived in the same account), and the company shut down within days.</p>`,
 how:`<p><b>IAM building blocks</b>: <b>principals</b> (users, roles, services) get <b>policies</b> listing allowed actions on resources. Prefer <b>roles with temporary credentials</b>:</p>
<ul><li>instance or task roles for servers</li>
<li>OIDC federation for CI (GitHub Actions can assume an AWS role with no stored keys)</li>
<li>SSO for humans</li></ul>
<p>Avoid long-lived access keys; never use the root account day to day; require MFA everywhere.</p>
<p><b>Least privilege</b>: grant <code>s3:GetObject</code> on one bucket path, not <code>s3:*</code> on <code>*</code>. Start narrow and widen with evidence (IAM Access Analyzer can generate policies from actual usage).</p>
<p><b>Networks</b>: public subnets hold load balancers; private subnets hold app servers and databases, with outbound internet through a NAT gateway. Security groups allow only what's needed: the DB accepts 5432 <i>only</i> from the app's security group, never from 0.0.0.0/0. Remember IPv6 rules (::/0) too.</p>
<p><b>Blast radius by account</b>: separate AWS accounts (or GCP projects) for production, staging and backups, so one compromised credential can't delete everything. Turn on audit logging (CloudTrail) and billing alerts on day one.</p>`,
 code:[{t:"A least-privilege IAM policy for an app that reads product images",src:`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadProductImages",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::paperly-assets/products/*"
    },
    {
      "Sid": "ReadOwnSecrets",
      "Effect": "Allow",
      "Action": ["secretsmanager:GetSecretValue"],
      "Resource": "arn:aws:secretsmanager:ap-south-1:123456789012:secret:paperly/prod/*"
    }
  ]
}`,note:"Compare with the common anti-pattern {\"Action\":\"s3:*\",\"Resource\":\"*\"}: the same app bug would then expose every bucket in the account, including backups."},
 {t:"Audit an AWS account quickly (read-only, with your own credentials)",src:`aws sts get-caller-identity                                   # who am I right now?
aws iam get-account-summary | jq '.SummaryMap | {AccountMFAEnabled, AccountAccessKeysPresent}'   # root MFA, root keys
aws iam list-users --query 'Users[].UserName'
aws ec2 describe-security-groups --query "SecurityGroups[?IpPermissions[?IpRanges[?CidrIp=='0.0.0.0/0']]].[GroupId,GroupName]"
aws s3api list-buckets --query 'Buckets[].Name' --output text | tr '\\t' '\\n' | while read b; do
  echo "$b: $(aws s3api get-public-access-block --bucket "$b" 2>/dev/null | jq -c .PublicAccessBlockConfiguration || echo 'NO public access block')"
done`,note:"Only run these against accounts you're authorized to inspect. The free tier is enough to practise; set a budget alert before creating anything."}],
 breaks:[
 ["App bug exposes every bucket in the account","Over-broad IAM role (s3:* on *)","Scope actions and resources; generate policies from access logs"],
 ["Leaked access key used to mine crypto","Long-lived keys in code or CI","Roles and OIDC federation; rotate and delete static keys; enable GuardDuty-style detection"],
 ["Database reachable from the internet","Security group allows 0.0.0.0/0 on 5432","Private subnet; allow only from the app's security group"],
 ["Attacker deletes production and backups","Backups in the same account with the same admin access","Separate backup account, immutable backups, MFA on destructive actions"],
 ["Surprise bill of thousands of dollars","No budgets or alerts; forgotten resources","Budgets and billing alerts on day one; tag resources; clean up labs"]],
 prod:`<p>Production organisations use multi-account setups (AWS Organizations with service control policies), SSO for humans, roles everywhere, CloudTrail centralised in a separate logging account, and continuous configuration scanning (AWS Config, Security Hub, Prowler). Security groups and IAM are defined in Terraform and reviewed like code, so a "temporary" 0.0.0.0/0 rule shows up in a pull request instead of a console click.</p>`,
 apply:`<p>If you have (or create, with a budget alert first) a personal AWS free-tier account, run the read-only audit commands and fix what they find (root MFA, root keys, open security groups, buckets without a public access block). Without an account, write the IAM policy and security group rules your app would need in production and explain each line.</p>`,
 quiz:[{q:"CI needs to deploy to AWS. What's the safest credential approach?",o:["An admin access key in CI secrets","OIDC federation: CI gets a short-lived role with only deploy permissions","The root account","A shared password"],a:1,w:"No long-lived keys to leak, and scoped permissions."},
  {q:"Where should the production database sit?",o:["Public subnet with a strong password","Private subnet, reachable only from the app's security group","On the load balancer","Anywhere with TLS"],a:1,w:"Not reachable from the internet at all."},
  {q:"What turned Code Spaces' 2014 account takeover into a company-ending event?",o:["A DDoS","Backups lived in the same account the attacker controlled, so they were deleted too","A DNS failure","A slow database"],a:1,w:"Separate accounts and immutable backups limit the blast radius."}]
},
l11c2:{
 basics:`<p><b>Infrastructure as code</b> (IaC) means describing servers, networks and databases in files that a tool turns into real resources. <b>Terraform</b> (and its open-source fork OpenTofu) is the most common tool: you write the desired state, <code>plan</code> shows the changes, <code>apply</code> makes them.</p>`,
 why:`<p>Infrastructure created by hand in a console can't be reviewed, reproduced or recovered reliably. Nobody remembers which checkbox was ticked two years ago, staging drifts away from production, and after a disaster you rebuild from memory. With IaC, changes go through pull requests, staging and production come from the same code, and a lost environment can be recreated.</p>`,
 how:`<p><b>Workflow</b>: write <code>.tf</code> files → <code>terraform init</code> (download providers) → <code>terraform plan</code> (diff between code and reality) → review → <code>terraform apply</code>. In teams, CI runs plan on every pull request and posts the diff; apply runs after merge.</p>
<p><b>State</b>: Terraform records what it manages in a state file. In teams it lives remotely (S3 with locking, Terraform Cloud) so two applies can't run at once and corrupt it. State often contains <b>secrets</b> (database passwords, generated keys), so encrypt it and restrict access.</p>
<p><b>Reading a plan</b>: <code>+</code> create, <code>~</code> update in place, <code>-</code> destroy, <code>-/+</code> <b>replace</b> (destroy then create). Replacing a stateful resource (a database, a volume) can mean data loss; stop and understand why before applying.</p>
<p><b>Drift</b>: someone changes something in the console and the code no longer matches reality. The next plan shows it. Either import the change into code or revert it.</p>
<p><b>Modules</b> package reusable pieces (a standard service: load balancer, security groups, autoscaling). Keep them small and versioned.</p>`,
 code:[{t:"Terraform with the Docker provider: real IaC, no cloud bill",src:`terraform {
  required_providers {
    docker = { source = "kreuzwerker/docker", version = "~> 3.0" }
  }
}
provider "docker" {}

resource "docker_network" "paperly" { name = "paperly-tf" }

resource "docker_image" "postgres" { name = "postgres:16" }

resource "docker_container" "db" {
  name  = "paperly-db"
  image = docker_image.postgres.image_id
  env   = ["POSTGRES_PASSWORD=\${var.db_password}", "POSTGRES_DB=stationery"]
  networks_advanced { name = docker_network.paperly.name }
}

variable "db_password" {
  type      = string
  sensitive = true          # hidden in plan output, but still stored in state
}

# terraform init && terraform plan -var db_password=devonly && terraform apply -var db_password=devonly
# grep -c devonly terraform.tfstate   # the 'sensitive' value is in state in plain text
# terraform destroy -var db_password=devonly`,note:"<code>sensitive = true</code> only hides values from output. The state file still contains them, which is why state must be protected."}],
 breaks:[
 ["Two engineers apply at once, state corrupted","Local or unlocked state","Remote state with locking"],
 ["Database password visible to everyone with repo access","State file committed to git","Remote encrypted state; .gitignore *.tfstate; rotate the secret"],
 ["Apply destroyed and recreated the production database","Didn't read a '-/+ replace' in the plan","Review plans in PRs; prevent_destroy lifecycle on stateful resources"],
 ["Plan shows unexpected changes nobody made in code","Drift from console edits","Import or revert; restrict console write access in production"],
 ["Staging works, production differs","Environments built by hand separately","Same modules for both, with different variables"]],
 prod:`<p>Production IaC runs through CI: plan on pull request (often with a policy check like OPA/Conftest or Checkov for security rules), apply on merge with an approval for production. State lives in a locked, encrypted backend, with separate states per environment and component to limit the blast radius of a bad apply. Critical resources use <code>prevent_destroy</code>. Drift detection runs on a schedule.</p>`,
 apply:`<p>Write Terraform with the Docker provider that creates a network, Postgres and your app container (from your image), wired together. Run plan, apply and destroy. Open the state file and record what sensitive data it holds. Then change one setting in code and read the plan to see whether it's an update or a replace.</p>`,
 quiz:[{q:"Why lock remote Terraform state?",o:["Speed","Two simultaneous applies can corrupt state and infrastructure","It's free","For logs"],a:1,w:"Locking makes concurrent runs wait their turn."},
  {q:"A plan shows '-/+ replace' on the production database. What do you do?",o:["Apply quickly","Stop: replace means destroy and recreate, so find out why first","Ignore it","Delete the state"],a:1,w:"Replace on a stateful resource can mean data loss."},
  {q:"A variable marked sensitive = true: where is its value still visible?",o:["Nowhere","In the state file","Only in CI logs","Only in the provider"],a:1,w:"Sensitive hides output, not state. Protect state like a secret."}]
},
l11c3:{
 basics:`<p>A <b>deploy</b> replaces running code with a new version. A <b>rollback</b> returns to the previous one. <b>Graceful shutdown</b> means finishing in-flight requests before a process exits. A <b>readiness check</b> tells the load balancer when an instance is ready to receive traffic.</p>`,
 why:`<p>Deploys are the most common trigger of incidents, and how you deploy decides how bad they get. On 1 August 2012, Knight Capital deployed new trading code to 7 of its 8 servers; the eighth still ran old code that a reused flag reactivated, and in about 45 minutes the firm lost roughly $440 million. On 19 July 2024, a faulty CrowdStrike content update was pushed to all Windows machines running its sensor at once, and about 8.5 million crashed. Staged rollouts, automated checks and fast rollback exist because of incidents like these.</p>`,
 how:`<p><b>Strategies</b>:</p>
<ul><li><b>Rolling</b>: replace instances a few at a time.</li>
<li><b>Blue/green</b>: run the new version beside the old, switch traffic at once; rollback is switching back.</li>
<li><b>Canary</b>: send a small share (1–5%) to the new version, compare error rate and latency with the old, widen in steps, roll back automatically if metrics degrade.</li>
<li><b>Feature flags</b>: deploy code dark and turn features on separately, per user group, with an instant off switch.</li></ul>
<p><b>Zero-error deploys need three things</b>:</p>
<ul><li><b>Readiness</b>: no traffic until <code>/readyz</code> passes (DB reachable, warm).</li>
<li><b>Graceful shutdown</b>: on SIGTERM, fail readiness so the balancer stops sending, keep serving in-flight requests, then exit (<code>http.Server.Shutdown</code>).</li>
<li><b>Backward-compatible migrations</b>: expand/contract, so the old version still works if you roll back (see the database lap).</li></ul>
<p><b>Decide before you deploy</b>: which metrics mean "roll back", who can press the button, how long the bake time is. Every deploy should be traceable: version, time, who, what changed.</p>`,
 code:[{t:"Go: graceful shutdown that cooperates with a load balancer",src:`var shuttingDown atomic.Bool

func readyz(db *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if shuttingDown.Load() {
			http.Error(w, "shutting down", http.StatusServiceUnavailable)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := db.Ping(ctx); err != nil {
			http.Error(w, "db unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Write([]byte("ready"))
	}
}

func run(srv *http.Server) error {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	go srv.ListenAndServe()
	<-ctx.Done()
	shuttingDown.Store(true)       // 1. fail readiness: the balancer stops sending new requests
	time.Sleep(10 * time.Second)   // 2. wait at least one health-check interval for it to notice
	shutCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	return srv.Shutdown(shutCtx)   // 3. stop accepting, finish in-flight requests, then return
}`,note:"Paperly already uses signal.NotifyContext and Server.Shutdown. The step it's worth checking is #1/#2: does readiness fail before shutdown starts, so the proxy stops routing to an instance that's about to close?"}],
 breaks:[
 ["Errors spike for a few seconds on every deploy","Old process killed with in-flight requests, or new one gets traffic before it's ready","Readiness checks, graceful shutdown with drain delay"],
 ["Rollback makes things worse","New migration incompatible with the old code","Expand/contract migrations; test rollback in staging"],
 ["Bad release hits all users at once","Big-bang deploy, no canary","Canary or staged rollout with automatic metric checks"],
 ["Some servers run old code after a deploy","Partial deploy failure not detected","Verify the version on every instance after deploy; fail the pipeline otherwise"],
 ["Can't tell which deploy caused an incident","No deploy markers or version tracking","Annotate dashboards with deploys; expose version in /healthz and logs"]],
 prod:`<p>Mature teams deploy small changes often, through automated pipelines with canaries and bake times, rollback triggered by SLO metrics, and deploy freezes only for real high-risk periods. Kubernetes provides rolling updates with readiness probes and preStop hooks; tools like Argo Rollouts and Flagger automate canary analysis. Feature flags (LaunchDarkly, Unleash, or simple DB-backed flags) separate deploy from release.</p>`,
 apply:`<p>Run your app behind Caddy with two copies (blue and green). Run a load test at a constant rate during (a) a plain restart and (b) a blue/green switch with readiness and graceful shutdown. Count failed requests in each. Target zero for (b).</p>`,
 quiz:[{q:"Why do in-flight requests fail during a naive deploy?",o:["DNS","The old process is killed before it finishes requests it already accepted","TLS","Cache"],a:1,w:"Handle SIGTERM: fail readiness, drain, then exit."},
  {q:"What makes rollback hard even with blue/green?",o:["Load balancers","A migration the old code can't work with","Logs","CSS"],a:1,w:"Expand/contract keeps the old version compatible."},
  {q:"What was the core deployment failure at Knight Capital in 2012?",o:["A DNS outage","New code reached 7 of 8 servers; the 8th ran old code that a reused flag reactivated","A database crash","An expired certificate"],a:1,w:"Verify every instance runs the intended version, and never reuse flags for new meanings."}]
},
l11c4:{
 basics:`<p>An <b>SLI</b> (service level indicator) measures what users experience, such as the fraction of checkout requests that succeed within 1 second. An <b>SLO</b> (objective) is the target, such as 99.5% over 30 days. The <b>error budget</b> is the failure the SLO allows.</p>`,
 why:`<p>Without agreed numbers, reliability turns into arguments: product wants speed, operations wants stability, and nobody can say how reliable is reliable enough. Google's SRE practice made this a number both sides accept. Aiming for "100% uptime" is impossible and freezes change. Each extra nine costs far more effort, and users often can't tell 99.9% from 99.99% through their own Wi-Fi and phone networks.</p>`,
 how:`<p><b>Pick SLIs from user journeys</b>: browse, login, add to cart, checkout. For each: availability (good responses ÷ valid requests) and latency (fraction under a threshold). Measure as close to the user as practical (load balancer, or synthetic checks).</p>
<p><b>Budget arithmetic</b> over 30 days (43,200 minutes):</p>
<ul><li>99% allows 432 minutes (7.2 hours)</li>
<li>99.5% allows 216 minutes</li>
<li>99.9% allows about 43 minutes</li>
<li>99.99% allows about 4.3 minutes</li></ul>
<p>Choose the target from what users need and what the business can fund, not from habit.</p>
<p><b>Error budget policy</b>: budget left → ship features faster. Budget spent → prioritise reliability work and slow risky changes until it recovers. Write it down and agree it in advance.</p>
<p><b>Burn-rate alerts</b>: alert on how fast you're spending the budget, not on every error. A burn rate of 1 uses the budget exactly over the window; burn rate 14.4 sustained for 1 hour spends 2% of a 30-day budget. The SRE workbook pairs a fast window (1 h at 14.4×) with a slow one (6 h at 6×) to catch both sharp outages and slow leaks with few false alarms.</p>`,
 code:[{t:"Compute an SLO and error budget from request counts",src:`# from access logs (JSON): availability of /checkout over the file's time range
jq -r 'select(.path=="/checkout") | .status' web.log | awk '{n++; if($1<500) ok++} END{printf "requests=%d good=%d availability=%.3f%%\\n", n, ok, 100*ok/n}'

# PromQL: 30-day availability SLI for checkout
sum(rate(http_requests_total{route="POST /checkout",code!="5xx"}[30d]))
  / sum(rate(http_requests_total{route="POST /checkout"}[30d]))

# PromQL: 1-hour burn rate against a 99.5% SLO (error budget = 0.005)
( sum(rate(http_requests_total{route="POST /checkout",code="5xx"}[1h]))
  / sum(rate(http_requests_total{route="POST /checkout"}[1h])) ) / 0.005`,note:"Page when the 1 h burn rate exceeds 14.4 and the 5 m rate confirms it is still happening; open a ticket when the 6 h rate exceeds 6."},
 {t:"Budget arithmetic you should be able to do in your head",src:`window = 30 days = 43,200 minutes
budget(SLO) = 43,200 x (1 - SLO)
  99%    -> 432 min      99.5% -> 216 min
  99.9%  -> 43.2 min     99.99% -> 4.32 min
time to exhaust budget at burn rate B = window / B
  B = 14.4 -> 50 hours   B = 6 -> 5 days   B = 1 -> exactly 30 days`}],
 breaks:[
 ["Team can't agree whether to ship or stabilise","No agreed SLO or budget policy","Write SLOs with product; agree the policy in advance"],
 ["SLO met, users still unhappy","SLI measures the wrong thing (server uptime, not checkout success)","Measure user journeys at the edge; include latency"],
 ["Pages for every blip","Alerting on raw errors","Multi-window burn-rate alerts"],
 ["Slow degradation went unnoticed for weeks","Only fast-burn alerts","Add a slow-window burn alert (ticket)"],
 ["SLO is 99.99% because it sounded good","Target chosen by habit","Set from user needs and cost; start lower and tighten with data"]],
 prod:`<p>SRE teams publish SLOs per service, review budget burn weekly, and tie release velocity to remaining budget. SLO tooling (Sloth, Pyrra, Nobl9, Datadog SLOs) generates the recording rules and burn-rate alerts. External SLAs (contracts with refunds) are set looser than internal SLOs, so you notice and act before you owe customers money.</p>`,
 apply:`<p>Define two SLOs for your app (checkout availability and checkout latency, e.g. 99.5% of requests under 800 ms). Run a 10-minute load test, compute both SLIs from logs or Prometheus, and calculate how much of a 30-day budget a 5-minute outage would consume. Write the burn-rate alert expressions.</p>`,
 quiz:[{q:"About how much failure per 30 days does a 99.9% SLO allow?",o:["4 minutes","43 minutes","7 hours","1 day"],a:1,w:"43,200 × 0.001 ≈ 43 minutes."},
  {q:"The error budget is used up halfway through the month. Typical policy?",o:["Ship more features","Prioritise reliability work and slow risky releases until it recovers","Lower the SLO quietly","Hide the dashboard"],a:1,w:"The budget is the agreement between speed and stability."},
  {q:"At a constant burn rate of 14.4, how long until a 30-day budget is gone?",o:["About 2 hours","About 50 hours","About 5 days","30 days"],a:1,w:"720 hours ÷ 14.4 = 50 hours, which is why it's a paging threshold."}]
}
},
lab:{
 where:"your own machine (Docker, Terraform; cloud optional)",
 setupNote:`<p>Everything runs locally for free. Terraform drives Docker instead of a cloud, so you practise real IaC without a bill. A real AWS account is optional; create one yourself and set a budget alert first.</p>`,
 setup:`# Terraform (or OpenTofu) install: https://developer.hashicorp.com/terraform/install
terraform -version
mkdir -p ~/paperly-iac && cd ~/paperly-iac
# k6 for steady load during deploys
docker pull grafana/k6
cd ~/stationery-commerce && grep -n "Shutdown\\|NotifyContext\\|readyz" cmd/web/main.go internal/platform/httpserver/server.go`,
 steps:[
 {s:"Write Terraform with the Docker provider that creates a network, Postgres, Paperly (your built image) and Caddy. Run plan, apply and destroy. Open the state file and note what sensitive data it contains.",ok:"The .tf files in a repo, a working stack after apply, a clean destroy, and a note on what the state file exposed.",h:["Card 2 has the provider and resource shapes.","Add terraform.tfstate* to .gitignore before your first commit."]},
 {s:"Measure the problem: run k6 at a constant rate against Paperly through Caddy while you restart the web container the plain way. Count failed requests.",ok:"The k6 summary showing failed requests (http_req_failed) during a plain restart.",h:["constant-arrival-rate at 20–50 rps for 60 s, restart at around 20 s.","Note both connection errors and 5xx."]},
 {s:"Read Paperly's existing graceful shutdown and /readyz. Predict whether they alone give zero failed requests during a redeploy behind Caddy, and why or why not. Add the readiness-flip-and-drain step if needed.",ok:"Your prediction, the code change (if any), and the reasoning tied to Caddy's health-check interval.",h:["Card 3's run() shows the order: fail readiness, wait one health interval, then Shutdown.","Configure Caddy's active health checks (health_uri /readyz, health_interval 2s)."]},
 {s:"Blue/green: run two web containers, switch Caddy's upstream from blue to green during the load test, then stop blue. Target zero failed requests and record the result. Then roll back the same way.",ok:"k6 output showing 0 failed requests for both the switch and the rollback.",h:["Caddy can reload config without dropping connections (caddy reload).","Switch only after green's /readyz passes."]},
 {s:"Define SLOs for login and checkout (availability and latency), compute them from a 10-minute load test, write the burn-rate alert expressions, and write a one-page rollback runbook.",ok:"Two SLOs with measured SLIs, the budget a 5-minute outage would consume, the alert expressions, and the runbook.",h:["Card 4 has the arithmetic and PromQL.","The runbook: when to roll back, exact commands, how to verify, who to tell."]}
 ],
 accept:["Terraform that builds and destroys the full local stack, with notes on state secrets.","Failed-request counts for a plain restart vs blue/green (target: zero).","Graceful shutdown that fails readiness before draining, justified against the proxy's health checks.","Two SLOs, measured SLIs, burn-rate alerts and a rollback runbook."],
 stretch:"Optional real cloud: in your own AWS account with a budget alert, deploy the same stack with Terraform (ECS Fargate or a single EC2 instance), using an IAM role with least privilege and the database in a private subnet. Destroy it the same day."
},
boss:["Compare rolling, blue/green and canary: when would you choose each for Paperly, and what does each need to roll back safely?","Explain an error budget to a non-technical manager in four sentences, including what happens when it runs out.","List the cloud misconfigurations you'd check first in a new AWS account, in order, and why that order."]
};
