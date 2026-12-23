/* Lap l4 "Ship it safely": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l4={
goal:"Limit the damage of a breach and make the pipeline catch problems automatically: containers, dependencies, CI and database privileges.",
res:[["Go: govulncheck tutorial","https://go.dev/doc/tutorial/govulncheck"],["OWASP Docker Security Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html"],["GitHub: security hardening for GitHub Actions","https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions"],["SLSA: supply-chain levels for software artifacts","https://slsa.dev/"],["PostgreSQL docs: roles and privileges","https://www.postgresql.org/docs/current/user-manag.html"],["Trivy (image and dependency scanner)","https://trivy.dev/"]],
cards:{
l4c1:{
 basics:`<p>A <b>container</b> is a process with its own view of the filesystem, network and process list, built from an <b>image</b>. <b>Least privilege</b> means giving each process only the access it needs. <b>Blast radius</b> is how much an attacker can reach after breaking into one part.</p>`,
 why:`<p>Assume your app will one day run attacker code through a bug in your code or a dependency. What happens next depends on the container. In 2018 attackers found a Kubernetes dashboard at Tesla that wasn't password-protected, got into pods that held cloud credentials, and used the company's infrastructure to mine cryptocurrency (reported by RedLock). Weak isolation and credentials sitting in reachable places turned one exposed console into cloud access.</p>
<p>Hardening a Go container costs a few lines and removes most of what an attacker would use after getting in.</p>`,
 how:`<p><b>Non-root user</b>: run as an unprivileged UID (distroless's <code>nonroot</code> is 65532). Root in a container is still root in the kernel's eyes for many operations, and a kernel or runtime bug becomes much worse.</p>
<p><b>Minimal image</b>: Go builds a static binary, so the runtime image needs no OS: <code>gcr.io/distroless/static</code> or <code>scratch</code>. That means no shell, no package manager, no curl: an attacker can't easily download tools or explore. It also means far fewer CVEs to patch (a full Debian or Ubuntu image carries hundreds of packages).</p>
<p><b>Multi-stage builds</b>: compile in a big builder image, copy only the binary and assets into the small runtime image. Paperly already does this.</p>
<p><b>Runtime restrictions</b>: read-only root filesystem (<code>read_only: true</code>, with a tmpfs for /tmp if needed), drop all Linux capabilities (<code>cap_drop: [ALL]</code>), <code>no-new-privileges</code>, never <code>--privileged</code>, never mount the Docker socket into an app container (that's root on the host).</p>
<p><b>Reproducibility</b>: pin base images by version or digest, so you control when they change. Never put secrets in layers: <code>docker history</code> shows ENV values and build args.</p>`,
 code:[{t:"Hardened Go image and runtime settings",src:`# Dockerfile
FROM golang:1.27.1-bookworm AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/web ./cmd/web

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/web /app/web
USER nonroot:nonroot
ENTRYPOINT ["/app/web"]

# compose override: runtime restrictions
services:
  web:
    read_only: true
    tmpfs: ["/tmp"]
    cap_drop: ["ALL"]
    security_opt: ["no-new-privileges:true"]
    mem_limit: 512m
    cpus: 1.0`},
 {t:"Check what you're actually running",src:`docker image ls paperly-web --format '{{.Repository}}:{{.Tag}} {{.Size}}'
docker run --rm --entrypoint id paperly-web 2>&1 | head -1     # distroless has no 'id': that's the point
docker inspect --format '{{.Config.User}}' paperly-web           # expect nonroot:nonroot
docker history --no-trunc paperly-web | grep -iE 'env|arg|secret|password'
docker exec WEB_CONTAINER ls / 2>&1                                # no shell, no ls: exec fails
trivy image paperly-web                                            # known CVEs in the image`,note:"Debugging a distroless container: use <code>docker debug</code> or run a throwaway debug container in the same namespaces, instead of adding a shell to the production image."}],
 breaks:[
 ["Attacker gets a shell and downloads tools","Full OS image with shell, curl and package manager","Distroless/scratch runtime image"],
 ["Container escape or host damage after app compromise","Running as root, --privileged, or Docker socket mounted","Non-root, drop capabilities, no-new-privileges, never mount docker.sock"],
 ["Scanner reports hundreds of CVEs","Big base image with many unused packages","Minimal image; rebuild regularly to pick up base image fixes"],
 ["Secret visible in image history","ENV/ARG with secrets at build time","Runtime env or secret mounts; BuildKit --secret for build-time needs; rotate"],
 ["App crashes after read_only: true","App writes to its own filesystem (temp files, caches)","tmpfs for /tmp; write data to volumes or the database"]],
 prod:`<p>Production platforms enforce these with policy: Kubernetes Pod Security Standards ("restricted" requires non-root, no privilege escalation, dropped capabilities), admission controllers that reject non-compliant images, signed images (Sigstore cosign) and registries that scan on push. Base images are rebuilt on a schedule so OS fixes reach production even when the app code doesn't change.</p>`,
 apply:`<p>Verify Paperly's (or your app's) image: size, user, presence of a shell, and a trivy scan. Then add the runtime restrictions (read_only, cap_drop ALL, no-new-privileges) in a compose override, and prove the app still works end to end.</p>`,
 quiz:[{q:"Why is a distroless image safer than ubuntu for a Go service?",o:["It's faster","It has no shell or tools for an attacker who gets in, and far fewer packages with CVEs","It encrypts traffic","It auto-patches"],a:1,w:"Less in the image means less for an attacker to use and less to patch."},
  {q:"Which runtime setting effectively gives a container root on the host?",o:["read_only: true","Mounting /var/run/docker.sock","cap_drop: ALL","USER nonroot"],a:1,w:"Access to the Docker socket lets the container start privileged containers on the host."},
  {q:"Where can you see a value set with ENV in a Dockerfile?",o:["Nowhere, it's encrypted","docker history / docker inspect on the image","Only at runtime","Only in the registry UI"],a:1,w:"Image metadata is readable by anyone who can pull the image."}]
},
l4c2:{
 basics:`<p>Your app is mostly other people's code: <b>dependencies</b> (Go modules, npm packages, OS packages in the image). A <b>CVE</b> is a public identifier for a known vulnerability. <b>SCA</b> (software composition analysis) checks your dependencies against vulnerability databases.</p>`,
 why:`<p>Dependency vulnerabilities cause some of the biggest breaches. Equifax was breached in 2017 through Apache Struts (CVE-2017-5638): a patch had been available since March, and attackers got in from May, taking data on about 147 million people. Log4Shell (CVE-2021-44228, CVSS 10.0) in December 2021 had teams worldwide searching for a logging library buried deep in their dependency trees. In 2024 a backdoor was found in the xz compression library (CVE-2024-3094), inserted by a long-trusted maintainer account and caught almost by luck when an engineer noticed SSH logins taking about half a second longer than usual.</p>`,
 how:`<p><b>Know what you ship</b>: <code>go.mod</code>/<code>go.sum</code> pin exact module versions and checksums; <code>go list -m all</code> shows the full tree. An SBOM (software bill of materials, e.g. from <code>syft</code>) lists everything in an image.</p>
<p><b>govulncheck</b> (Go's official tool, using the Go vulnerability database) checks whether your code actually <b>calls</b> the vulnerable functions, not just whether the module is present, so its findings are far less noisy than version-matching tools. Image scanners (Trivy, Grype) cover OS packages too.</p>
<p><b>Reading a CVE</b>: affected and fixed versions; attack vector (network? local?); whether login is needed; whether exploitation is known (CISA's Known Exploited Vulnerabilities list); CVSS score (severity, a starting point, not the whole decision).</p>
<p><b>Patch policy</b>: critical and actually-reachable or actively-exploited issues within days; everything else on a regular schedule (weekly or monthly), with Dependabot or Renovate opening the PRs and CI proving they're safe. Small regular updates are far less risky than rare huge ones.</p>
<p><b>Supply-chain hygiene</b>: few, well-maintained dependencies; review what new ones pull in; the Go checksum database protects against a module's content changing under the same version.</p>`,
 code:[{t:"Find and judge vulnerable dependencies",src:`go install golang.org/x/vuln/cmd/govulncheck@latest
govulncheck ./...                 # reachable vulnerabilities, with call stacks
govulncheck -show verbose ./...   # also modules that contain vulns you don't call
go list -m -u all | grep '\\['     # modules with newer versions available
go get golang.org/x/crypto@latest && go mod tidy && go test ./...   # update one, prove it's safe
trivy image paperly-web           # OS packages + Go binaries in the image
# is a CVE being exploited in the wild? (CISA KEV feed)
curl -s https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json | jq -r '.vulnerabilities[] | select(.cveID=="CVE-2021-44228") | .vulnerabilityName'`,note:"A govulncheck finding with a call stack means your code reaches the vulnerable function: treat it as real. 'Module contains a vuln you don't call' is lower priority, but still update on schedule."}],
 breaks:[
 ["Breach through a library patched months ago","No patch process, or no inventory of what's deployed","Scheduled dependency updates; scanning in CI; know which version runs where"],
 ["Hundreds of scanner findings, team ignores them all","Version-matching noise, no prioritisation","Reachability (govulncheck), KEV, exposure; fix the few that matter first"],
 ["Update breaks production","Big-bang update of many dependencies at once","Small, frequent updates with tests; one PR per dependency"],
 ["Vulnerable OS library in the image though the code is fine","Base image never rebuilt","Rebuild images regularly; minimal base images"],
 ["Malicious package installed","Typosquatted or compromised dependency","Review new dependencies; pin versions; prefer well-known maintained modules"]],
 prod:`<p>Production teams generate SBOMs per build, scan images in the registry continuously (new CVEs appear for old images), auto-open update PRs, and track mean time to patch for critical findings. For incidents like Log4Shell, the first question is "where do we run this?", and SBOMs plus image inventories answer it in minutes instead of days.</p>`,
 apply:`<p>Run govulncheck (normal and verbose) and trivy on your project and image. For each finding, write: reachable or not, fixed version, exposure, decision (now / next cycle / accept with reason). Update one dependency in its own commit with tests passing.</p>`,
 quiz:[{q:"What makes govulncheck's results less noisy than version matching?",o:["It ignores old CVEs","It checks whether vulnerable functions are reachable from your code","It only scans the standard library","It uses AI"],a:1,w:"Reachability analysis drops findings that are present but never called."},
  {q:"CVSS 9.8, but the bug is in an admin-only feature you've disabled. Right call?",o:["Drop everything, it's 9.8","Patch on the normal schedule, and record why the urgency is lower","Ignore it forever","Delete the dependency"],a:1,w:"Severity × exploitability × exposure. Write down the reasoning, and still patch."},
  {q:"How was the 2024 xz backdoor noticed?",o:["An automated scanner","An engineer investigating a small SSH slowdown","A government advisory","A failed build"],a:1,w:"Unexplained performance changes are worth investigating; that one exposed a supply-chain attack."}]
},
l4c3:{
 basics:`<p><b>CI</b> (continuous integration) runs checks automatically on every push or pull request. A <b>security gate</b> is a check that must pass before code merges or deploys. The pipeline itself is also a target, because it holds deploy credentials.</p>`,
 why:`<p>Checks that depend on someone remembering don't happen under deadline pressure; checks in CI happen every time. And CI is attacked directly: in March 2025 the popular GitHub Action tj-actions/changed-files (CVE-2025-30066) was compromised, and its version tags were moved to malicious code that printed repository secrets into build logs, affecting thousands of repositories that referenced it by tag. In 2021 attackers modified Codecov's uploader script to collect credentials from customers' CI environments.</p>`,
 how:`<p><b>Gates worth running on every PR</b>: formatting and <code>go vet</code>, tests with <code>-race</code>, <code>govulncheck</code>, secret scanning (gitleaks), static analysis (gosec/staticcheck), an image scan for the built container, and migration up/down checks. Fail on actionable findings; report the rest.</p>
<p><b>Protect the pipeline</b>:</p>
<ul><li>Pin third-party actions to a full <b>commit SHA</b>, not a tag; tags can be moved, a SHA can't. Renovate/Dependabot can keep the SHAs updated.</li>
<li>Minimal token permissions (<code>permissions: contents: read</code> by default, widen per job).</li>
<li>Secrets only in the jobs that need them, never exposed to workflows triggered by forks.</li>
<li>Short-lived cloud credentials via OIDC instead of long-lived keys stored as secrets.</li>
<li>Branch protection: required reviews and required checks on main.</li></ul>
<p><b>Keep it trustworthy</b>: a gate that's red for noise gets ignored or disabled. Tune thresholds, triage quickly, and keep the pipeline fast (minutes, not an hour).</p>`,
 code:[{t:"GitHub Actions: security gates with pinned actions",src:`name: CI
on: [push, pull_request]
permissions:
  contents: read            # least privilege for the GITHUB_TOKEN

jobs:
  security:
    runs-on: ubuntu-latest
    steps:
      # pin to full commit SHAs (look them up on each action's releases page); keep the tag as a comment
      - uses: actions/checkout@<full-40-char-commit-sha>   # v4.x
        with: { fetch-depth: 0 }                           # full history for secret scanning
      - uses: actions/setup-go@<full-40-char-commit-sha>   # v6.x
        with: { go-version: '1.27.1' }
      - name: govulncheck
        run: go run golang.org/x/vuln/cmd/govulncheck@latest ./...
      - name: gitleaks
        run: |
          docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest detect --source /repo -v
      - name: gosec (SQL building, subprocess, crypto checks)
        run: go run github.com/securego/gosec/v2/cmd/gosec@latest -exclude-generated ./...
      - name: image scan
        run: |
          docker build -t app:ci .
          docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --exit-code 1 --severity CRITICAL,HIGH app:ci`,note:"Replace the placeholders with real commit SHAs. Running tools via 'go run …@latest' is convenient; pinning tool versions as well makes builds reproducible."}],
 breaks:[
 ["Secrets leaked through a compromised third-party action","Action referenced by a movable tag","Pin to commit SHAs; limit secrets per job; rotate anything exposed"],
 ["Gate always red, people merge anyway","Noisy checks failing on non-actionable findings","Fail only on what matters; triage the rest; keep it green"],
 ["Fork PR exfiltrates secrets","Secrets available to workflows triggered by untrusted PRs","No secrets for fork PRs; avoid pull_request_target with checkout of PR code"],
 ["Vulnerable dependency reached production","No SCA in CI, or results ignored","govulncheck in CI as a required check"],
 ["Anyone can push straight to main","No branch protection","Require PR review and passing checks"]],
 prod:`<p>Production pipelines sign build artifacts and record provenance (SLSA, Sigstore), deploy with short-lived OIDC credentials, and keep production deploys behind protected environments with approvals. Security tooling results flow into one place (GitHub code scanning, a security dashboard) with owners and SLAs. OpenSSF Scorecard checks a repository's own practices, including action pinning and token permissions.</p>`,
 apply:`<p>Add govulncheck, gitleaks and an image scan to your CI, pin every third-party action to a commit SHA, and keep <code>permissions: contents: read</code> at the top. Open a test PR that adds a fake AWS-style key to prove gitleaks blocks it, then remove it.</p>`,
 quiz:[{q:"Why pin a GitHub Action to a commit SHA instead of @v4?",o:["It's faster","Tags can be moved to malicious code; a SHA can't","SHAs are required","For caching"],a:1,w:"The 2025 tj-actions compromise worked by moving tags."},
  {q:"A CI security check fails on every PR with low-value warnings. Likely outcome?",o:["Better security","People ignore it or switch it off","Faster releases","Nothing"],a:1,w:"Tune gates to fail on what's actionable; noise kills them."},
  {q:"What's the safest way for CI to deploy to a cloud account?",o:["An admin access key stored as a secret","OIDC federation to a short-lived role with deploy-only permissions","The root account","A shared password"],a:1,w:"No long-lived keys to leak, and permissions are scoped."}]
},
l4c4:{
 basics:`<p>A database <b>role</b> is a user or group with <b>privileges</b> (SELECT, INSERT, CREATE…). A <b>backup</b> is a copy you can restore from; <b>point-in-time recovery</b> (PITR) restores to any moment by replaying the write-ahead log. <b>RPO</b> is how much data you can afford to lose; <b>RTO</b> is how long you can afford to be down.</p>`,
 why:`<p>On 31 January 2017, a GitLab engineer accidentally deleted data on the primary production database while fighting a replication problem. Then it turned out that several backup and replication methods weren't working as expected, and GitLab lost about six hours of database changes (it published a famously candid postmortem). A backup is only real once you've restored from it.</p>
<p>Least privilege for the app's database user limits what SQL injection or a compromised app server can do: an app that can't DROP tables can't be made to drop them.</p>`,
 how:`<p><b>Separate roles</b>:</p>
<ul><li>an <b>owner/migration</b> role that owns the schema and runs migrations</li>
<li>an <b>app</b> role with only SELECT, INSERT, UPDATE and DELETE on the tables it uses (and USAGE on their sequences)</li>
<li>optionally a <b>read-only</b> role for reporting</li></ul>
<p>The app connects as the app role. Revoke the default CREATE on the public schema from everyone.</p>
<p><b>Default privileges</b>: grants apply to existing tables only. <code>ALTER DEFAULT PRIVILEGES</code> makes future tables created by the owner role automatically grant the app role what it needs.</p>
<p><b>Backups</b>:</p>
<ul><li><code>pg_dump</code> gives logical, portable snapshots (good for small databases and migrations between versions).</li>
<li>Physical backups plus WAL archiving (pgBackRest, WAL-G, managed PITR) let you restore to just before a bad migration or an attacker's change.</li>
<li>Keep at least one copy off-site and immutable (object storage with versioning or object lock); ransomware targets backups.</li>
<li>Encrypt backups.</li>
<li>Test restores on a schedule and time them: that measured time is your real RTO.</li></ul>`,
 code:[{t:"Postgres: owner, app and read-only roles",src:`-- run as a superuser once
CREATE ROLE paperly_owner LOGIN PASSWORD :'owner_pw';
CREATE ROLE paperly_app   LOGIN PASSWORD :'app_pw';
CREATE ROLE paperly_ro    LOGIN PASSWORD :'ro_pw';
ALTER DATABASE stationery OWNER TO paperly_owner;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO paperly_app, paperly_ro;

-- existing objects (run as paperly_owner after migrations)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO paperly_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO paperly_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO paperly_ro;
-- future objects created by the owner
ALTER DEFAULT PRIVILEGES FOR ROLE paperly_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO paperly_app;
ALTER DEFAULT PRIVILEGES FOR ROLE paperly_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO paperly_app;
-- audit log: append-only for the app
REVOKE UPDATE, DELETE ON audit_events FROM paperly_app;
ALTER ROLE paperly_app SET statement_timeout = '5s';

-- prove it, connected as paperly_app:
DROP TABLE products;              -- ERROR: must be owner of table products
DELETE FROM audit_events;         -- ERROR: permission denied for table audit_events`},
 {t:"Backup and a timed restore drill",src:`# logical backup (custom format, compressed)
docker compose exec -T postgres pg_dump -U stationery -d stationery -Fc > backup-$(date +%F).dump
sha256sum backup-*.dump > backup.sha256
# restore into a fresh container and time it
docker run -d --name restore-test -e POSTGRES_PASSWORD=x -p 127.0.0.1:5499:5432 postgres:16
sleep 5; time pg_restore -h 127.0.0.1 -p 5499 -U postgres -d postgres --create --no-owner backup-$(date +%F).dump
# verify: compare row counts between source and restore
for t in products orders users; do
  echo "$t: $(psql -h 127.0.0.1 -p 5499 -U postgres -d stationery -tAc "select count(*) from $t")"
done
docker rm -f restore-test`,note:"The <code>time</code> output is your restore time for this size. Write it down; that's evidence for your RTO, not a guess."}],
 breaks:[
 ["SQL injection drops tables","App connects as the owner/superuser","Separate DML-only app role; migrations run as owner"],
 ["New table works in tests, permission denied in production","Grants only covered existing tables","ALTER DEFAULT PRIVILEGES for the owner role"],
 ["Backups exist but restore fails","Never tested; wrong flags; missing roles or extensions","Scheduled restore drills with verification"],
 ["Ransomware encrypted the backups too","Backups writable from the same credentials and network","Off-site, immutable copies with separate credentials"],
 ["Can only restore to last night, lost a day of orders","Daily dumps only","WAL archiving / PITR for production"]],
 prod:`<p>Managed databases (RDS, Cloud SQL) provide automated backups and PITR, but teams still run restore drills, because a restore is a procedure people must know. Production uses separate roles per application and per purpose, rotates credentials (or uses IAM authentication), and monitors backup job success, backup age and WAL archive lag. RPO and RTO are agreed with the business and tested at least quarterly.</p>`,
 apply:`<p>Create owner, app and read-only roles for your app, switch the app to the app role, and prove it can't DROP or ALTER and can't delete audit rows. Then run the backup and timed restore drill and record the restore time and row-count check.</p>`,
 quiz:[{q:"What's the point of a separate migration role?",o:["Speed","The runtime app user can't change the schema, which limits injection damage","Postgres requires it","Logging"],a:1,w:"Day to day, the app never needs DDL rights, so don't give them."},
  {q:"When does a backup count?",o:["When the job reports success","When you've restored from it and checked the data","When it's encrypted","When it's in the cloud"],a:1,w:"An untested backup is a hope, not a plan."},
  {q:"New tables created by migrations aren't readable by the app role. Why?",o:["Postgres bug","GRANT ON ALL TABLES only covers tables that existed at the time; default privileges weren't set","The app role is broken","Sequences are missing"],a:1,w:"ALTER DEFAULT PRIVILEGES makes future tables inherit grants."}]
}
},
lab:{
 setupNote:`<p>Paperly already has a multi-stage distroless non-root image and a CI workflow with vet, race tests and a migration round-trip. This lab verifies those, then closes the gaps: dependency and secret scanning, action pinning, database roles and a restore drill.</p>`,
 setup:`cd ~/stationery-commerce
cat Dockerfile .github/workflows/ci.yaml
go install golang.org/x/vuln/cmd/govulncheck@latest
docker compose build web && docker image ls | grep -i web
# trivy and gitleaks via Docker, no install needed:
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image stationery-commerce-web
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest detect --source /repo -v`,
 steps:[
 {s:"Predict, then run govulncheck ./... (and -show verbose) and trivy on the image. For each finding record: reachable or not, fixed version, exposure, and your decision.",ok:"A findings table with decisions, and any reachable issue fixed in its own commit with tests passing.",h:["A call stack in govulncheck output means reachable.","Check the KEV feed for anything critical."]},
 {s:"Verify the container: image size, user, absence of a shell, and image history free of secrets. Then add read_only, cap_drop ALL and no-new-privileges in a compose override and prove the app still works.",ok:"Evidence for each property and a working app with the restrictions on (log in, browse, place an order).",h:["docker inspect --format '{{.Config.User}}'.","If read_only breaks something, find what writes to disk and give it a tmpfs."]},
 {s:"Database least privilege: today the app connects as the schema owner. Create owner, app and read-only roles, point the app at the app role, and prove it can't DROP tables or delete audit rows.",ok:"The SQL for the roles (as a script or migration), the app running as the app role, and the two failing commands' error messages.",h:["Card 4 has the full grant script, including default privileges.","Migrations keep running as the owner role; only the web service changes its DATABASE_URL."]},
 {s:"Harden CI: add govulncheck, gitleaks and a trivy image scan, pin actions/checkout and actions/setup-go to commit SHAs, and keep permissions read-only. Prove gitleaks fails on a test PR with a fake key.",ok:"A passing CI run with the new jobs, every 'uses:' pinned to a 40-character SHA, and a failed run for the fake-key PR.",h:["Find a SHA on the action's GitHub releases page (the commit for the tag you want).","Use an obviously fake but correctly shaped key, then delete the branch."]},
 {s:"Backup and restore drill: dump the dev database, restore into a fresh container, verify row counts, and record how long the restore took.",ok:"The dump checksum, restore time, and matching row counts for the main tables.",h:["pg_restore --create --no-owner into a fresh postgres container.","Compare counts for products, orders and users."]}
 ],
 accept:["A triaged dependency and image vulnerability list with decisions.","Container properties verified and runtime restrictions applied, app still working.","Separate database roles in use, with proof the app role can't DROP or delete audit rows.","CI running govulncheck, gitleaks and an image scan with SHA-pinned actions.","A timed, verified restore."],
 stretch:"Generate an SBOM for the image (syft), sign the image with cosign in a local registry, and add OpenSSF Scorecard to the repo. Note what Scorecard flags."
},
boss:["Explain blast radius using Paperly's container and database user as examples, and what each hardening step removes.","How do you decide whether a CVE is urgent? Walk through your reasoning with an example.","Your CI references an action by tag and that action was compromised yesterday. What do you do, in order?"]
};
