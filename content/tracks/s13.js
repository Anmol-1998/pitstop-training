/* Lap: Vulnerability management (s13). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s13",track:"sec",name:"Vulnerability management",
goal:"Scan hosts and container images you own, rank findings by real exploitability and exposure rather than raw CVSS, and track each fix until a rescan proves it closed.",
res:[["NIST NVD: vulnerability database and CVSS","https://nvd.nist.gov/"],["FIRST: CVSS v4.0 specification","https://www.first.org/cvss/v4-0/"],["FIRST: EPSS (Exploit Prediction Scoring System)","https://www.first.org/epss/"],["CISA Known Exploited Vulnerabilities catalog","https://www.cisa.gov/known-exploited-vulnerabilities-catalog"],["CISA: Stakeholder-Specific Vulnerability Categorization (SSVC)","https://www.cisa.gov/stakeholder-specific-vulnerability-categorization-ssvc"],["Trivy documentation","https://trivy.dev/latest/docs/"],["Nuclei documentation (ProjectDiscovery)","https://docs.projectdiscovery.io/tools/nuclei/overview"],["Greenbone Community Edition documentation","https://greenbone.github.io/docs/latest/"],["US GAO-18-559: Equifax data breach report","https://www.gao.gov/products/gao-18-559"],["Videos: vulnerability management prioritisation EPSS KEV","https://www.youtube.com/results?search_query=vulnerability+management+prioritization+epss+kev+cvss"]],
work:"With your lead's OK, find out how vulnerabilities are handled at your company: which scanner runs, how often, who gets the findings, and what the fix deadlines are. Read-only, take one recent finding and trace it: when it was found, who owned it, when it was fixed, and whether a rescan confirmed it. One traced finding teaches more than a dashboard.",
cards:[
{id:"s13c1",hat:"s",t:"How scanners find vulnerabilities, and what they miss",
 pred:"A scanner reports 'OpenSSH 8.2p1 vulnerable to CVE-X' on a fully patched Ubuntu server. How could the scanner be wrong, and what kind of scan would be right?",
 basics:`<p>A <b>vulnerability</b> is a weakness in software or configuration, usually identified by a <b>CVE</b> number. A <b>vulnerability scanner</b> finds hosts and services, works out what software and versions they run, and compares that with a database of known CVEs. Some checks only read version strings; some actually probe the weakness safely. A scan that logs in to the host (<b>authenticated</b>) sees far more than one that only looks from the network.</p>`,
 why:`<p><b>A real case:</b> on 7 March 2017, Apache disclosed and fixed CVE-2017-5638 in the Struts web framework. According to the US Government Accountability Office's report (GAO-18-559), Equifax was alerted the next day and ran a scan a week later, but the scan did not find the vulnerable Struts in its online dispute portal. Attackers exploited it from mid-May, went unnoticed for 76 days, and took personal data of at least 145.5 million people (Equifax later put the total at about 147 million). A patch existed; the inventory and the scan's coverage failed.</p>
<p>Scanners are only as good as what they can see. Knowing their blind spots is part of the job.</p>`,
 how:`<p><b>Kinds of scan:</b></p>
<table><tbody>
<tr><td>Discovery</td><td>What exists? Hosts, open ports, service banners</td><td><code>nmap -sV</code></td></tr>
<tr><td>Unauthenticated network</td><td>Version checks from banners, plus safe probes of known flaws</td><td>Greenbone/OpenVAS, Nessus, Nuclei templates</td></tr>
<tr><td>Authenticated (credentialed)</td><td>Logs in (SSH, WinRM, an agent) and reads installed packages and config</td><td>Greenbone with credentials, Nessus agents, Wazuh vulnerability detection, Qualys agents</td></tr>
<tr><td>Image and dependency</td><td>Reads packages and libraries inside container images, repos and SBOMs</td><td>Trivy, Grype, Dependabot</td></tr>
<tr><td>Web application (DAST)</td><td>Crawls and attacks a running web app</td><td>OWASP ZAP (foundation lap l6), Burp</td></tr>
</tbody></table>
<p><b>Why banners lie:</b> Linux distributions <b>backport</b> security fixes into old versions. Ubuntu's <code>OpenSSH_8.2p1 Ubuntu-4ubuntu0.11</code> contains fixes that upstream only shipped in later versions, but the upstream part of the banner still says 8.2p1. A banner-only scanner reports false positives; an authenticated scan compares against the distribution's own advisories and gets it right.</p>
<p><b>What scanners miss:</b> hosts not in scope or not in the inventory (Equifax), services behind authentication, custom code, libraries bundled inside applications (a vulnerable Log4j jar inside a vendor's app), misconfigurations without a CVE, and anything down during the scan.</p>
<p><b>Scan safely and with permission:</b> scan only systems you own or have written approval for. Even "safe" checks can crash fragile devices (old printers, OT). Agree scan windows and tell the operations team.</p>`,
 code:[{t:"Discovery and quick checks in the lab (scan only lab targets)",src:`# what is running on the lab network?
nmap -sV -T4 --open 172.31.13.0/24 -oA scans/discovery
# version-based CVE lookups (fast, banner-based: expect false positives)
nmap -sV --script vulners -p 22,80,6379,8080 172.31.13.0/24 -oN scans/vulners.txt
# probe-based checks with Nuclei templates (lab snapshot of templates, no internet)
nuclei -u http://172.31.13.20:8080 -t /templates/http/cves/2017/ -severity critical,high -o scans/nuclei.txt
# authenticated view of the 'backported' ssh host: what does the package manager say?
ssh lab@172.31.13.30 "dpkg -l openssh-server | tail -1; apt changelog openssh-server 2>/dev/null | head -20"`,note:"Compare the vulners output for 172.31.13.30 with what the package changelog says is fixed. That gap is what a false positive looks like."}],
 breaks:[
 ["Scanner reports dozens of CVEs on a patched Linux host","Banner-based checks on a distro with backported fixes","Run an authenticated scan or check the distro's security tracker (Ubuntu USN, Debian DSA, RHSA) for the package version"],
 ["Known vulnerable app not in the report","Host not in scope, or the app is behind login, or bundled inside another product","Reconcile scan scope with the asset inventory; use authenticated and image scans"],
 ["Scan crashed a printer or OT device","Aggressive probes on fragile hardware","Exclude fragile ranges; use passive inventory for them; agree scan windows"],
 ["Authenticated scan shows 'credentials failed'","Wrong account, SSH key, or sudo rights missing","Scanner logs show login failure per host; fix and rescan, don't accept partial results"],
 ["Results change every scan","Hosts asleep, DHCP addresses move, timeouts","Scan by asset (agent or hostname), not by IP; check host-alive detection"]],
 prod:`<p>Most companies combine an agent-based scanner on servers and laptops (Tenable, Qualys, Rapid7, Microsoft Defender Vulnerability Management, or Wazuh for free), weekly network scans of known ranges, external attack-surface scanning of internet-facing assets, and image scanning in CI. The hardest part is not scanning; it's knowing what you own. A current asset inventory with owners is the foundation of vulnerability management.</p>`,
 apply:`<p>Scan the lab network with nmap and Nuclei. List every host, service and version, and every finding. For the SSH host, show with evidence whether its finding is a true or false positive.</p>`,
 quiz:[{q:"Why do banner-based scanners often report false positives on Ubuntu or RHEL?",o:["They scan too fast","The distros backport security fixes without changing the upstream version in the banner","Banners are encrypted","Ubuntu blocks scanners"],a:1,w:"The package is patched; the version string still looks old. Authenticated scans compare against the distro's advisories."},
  {q:"What made the Equifax scan in March 2017 ineffective, per the GAO report?",o:["No patch existed","The scan did not find the vulnerable Struts instance in the dispute portal","The scanner was offline","The CVE was unknown"],a:1,w:"The fix was available; coverage and inventory failed."},
  {q:"Which scan type sees vulnerable packages most accurately on a server you control?",o:["Ping sweep","Unauthenticated banner scan","Authenticated scan or agent reading installed packages","DNS lookup"],a:2,w:"Logging in lets the scanner read real package versions and configuration."}],
 watch:"vulnerability scanning authenticated vs unauthenticated openvas nessus"},

{id:"s13c2",hat:"s",t:"Rank by exploitability and exposure, not CVSS alone",
 pred:"You have 900 findings: 40 rated CVSS 9 or higher. One is a CVSS 7.5 on an internet-facing file transfer server and is listed in CISA KEV. Where does it go in your queue, and why?",
 basics:`<p><b>CVSS</b> scores how severe a vulnerability could be, from 0 to 10, assuming the worst setting. It doesn't know whether anyone is exploiting it, or whether your affected system faces the internet or holds anything important. Good ranking adds three facts: <b>is it exploited</b> (CISA KEV, threat intel), <b>how likely is exploitation</b> (EPSS), and <b>how exposed and important is our asset</b>.</p>`,
 why:`<p>Most companies have far more findings than people to fix them, and only a small share of CVEs are ever exploited in the wild. Fixing by CVSS alone spends weeks on unexploitable 9.8s while an exploited 7.5 on the edge waits.</p>
<p><b>A real case:</b> in late May 2023, the Cl0p ransomware group began mass-exploiting CVE-2023-34362, a SQL injection in Progress MOVEit Transfer, a file transfer product that by design sits on the internet. Progress disclosed it on 31 May; CISA added it to KEV on 2 June. Large numbers of organisations lost data in the following weeks. Internet-facing, actively exploited, holding sensitive files: every ranking factor said "now", regardless of the exact score.</p>`,
 how:`<p>The foundation lap (l6) introduced KEV and EPSS. Here you combine them with asset context into one decision.</p>
<table><tbody>
<tr><td><b>CVSS</b> (v3.1 or v4.0)</td><td>Severity of the flaw itself. Read the vector, not just the number: <code>AV:N</code> (network) vs <code>AV:L</code> (local), <code>PR:N</code> (no privileges needed), <code>UI:N</code> (no user action)</td></tr>
<tr><td><b>CISA KEV</b></td><td>Known exploited in the wild. A yes here jumps the queue</td></tr>
<tr><td><b>EPSS</b></td><td>Probability (0 to 1) of exploitation activity in the next 30 days, updated daily. 0.4 means high; most CVEs are below 0.01</td></tr>
<tr><td><b>Exposure</b></td><td>Internet-facing? Reachable from user networks? Behind VPN only? Isolated?</td></tr>
<tr><td><b>Asset criticality</b></td><td>Holds customer data, domain controller, payment system, or a test box?</td></tr>
</tbody></table>
<p><b>SSVC</b> (CISA's decision tree) turns this into four outcomes: <b>Track</b> (normal patch cycle), <b>Track*</b> (watch closely), <b>Attend</b> (prioritise, inform leadership), <b>Act</b> (fix as soon as possible, senior attention). Its inputs: exploitation (none, proof of concept, active), whether exploitation is automatable, technical impact (partial or total), and mission impact.</p>
<p><b>A simple, defensible lab rule:</b></p>
<ol><li>P1 (fix in days): in KEV or active exploitation, and internet-facing or on a critical asset.</li>
<li>P2 (fix in 2 weeks): in KEV on internal assets, or EPSS ≥ 0.1 and exposed, or critical CVSS with a public exploit on a critical asset.</li>
<li>P3 (30 days): high CVSS, internal, no known exploitation.</li>
<li>P4 (normal cycle): the rest.</li></ol>
<p>Write the rule down, apply it the same way every time, and explain deviations. That's what auditors and managers want to see.</p>`,
 code:[{t:"Enrich findings with KEV and EPSS, then rank (lab files, offline snapshots)",src:`# findings.csv: host,cve,cvss,internet_facing,critical   (from your scans + inventory)
# kev.json: CISA KEV snapshot; epss.csv: FIRST EPSS snapshot (cve,epss,percentile)
jq -r '.vulnerabilities[].cveID' data/kev.json | sort -u > /tmp/kev.txt
python3 - <<'EOF'
import csv
kev = set(open("/tmp/kev.txt").read().split())
epss = {r["cve"]: float(r["epss"]) for r in csv.DictReader(l for l in open("data/epss.csv") if not l.startswith("#"))}
rows = list(csv.DictReader(open("findings.csv")))
def prio(r):
    k, e = r["cve"] in kev, epss.get(r["cve"], 0.0)
    ext, crit, cvss = r["internet_facing"] == "yes", r["critical"] == "yes", float(r["cvss"])
    if k and (ext or crit): return "P1"
    if k or (e >= 0.1 and ext) or (cvss >= 9 and crit): return "P2"
    if cvss >= 7: return "P3"
    return "P4"
for r in rows:
    r["kev"] = r["cve"] in kev; r["epss"] = epss.get(r["cve"], 0.0); r["prio"] = prio(r)
for r in sorted(rows, key=lambda r: (r["prio"], -r["epss"])):
    print(f'{r["prio"]}  {r["host"]:<14} {r["cve"]:<16} cvss={r["cvss"]:<4} kev={str(r["kev"]):<5} epss={r["epss"]:.3f} ext={r["internet_facing"]}')
EOF`,note:"Live sources for real work: the KEV JSON feed from cisa.gov and the EPSS API at api.first.org. The lab ships dated snapshots so results are repeatable."}],
 breaks:[
 ["Team patches 9.8s for weeks while an exploited edge device waits","Ranking by CVSS only","Add KEV, EPSS and exposure; publish the priority rule"],
 ["Everything is P1","Rule too loose, or every asset marked critical","Limit critical to assets with real business impact; review the rule with owners"],
 ["EPSS score missing for a new CVE","EPSS lags new CVEs by a day or so","Treat missing as unknown, not low; rely on KEV and vendor advisories meanwhile"],
 ["Exposure wrong: 'internal' server was on the internet","Asset data out of date","Check from outside (external attack-surface scan); update the inventory"],
 ["Managers ignore the report","900 rows, no story","Lead with the top 10 by priority, their owners and dates; trend over time"]],
 prod:`<p>Commercial tools build in these factors (Tenable VPR, Qualys TruRisk, Rapid7 Active Risk, Defender Vulnerability Management's exposure score). US federal agencies must fix KEV entries by deadlines under CISA's Binding Operational Directive 22-01, which made KEV a common priority signal in private companies too. Whatever tool you use, be able to explain why a finding got its priority in one sentence.</p>`,
 apply:`<p>Combine the lab scan findings with the provided inventory (internet-facing, critical) and the KEV and EPSS snapshots. Produce a ranked list with P1 to P4 and one sentence of justification for each P1 and P2.</p>`,
 quiz:[{q:"Which finding goes first?",o:["CVSS 9.8, internal test VM, no known exploitation","CVSS 7.5, internet-facing file transfer server, in CISA KEV","CVSS 8.1, local privilege escalation on a laptop, EPSS 0.002","CVSS 10, system already retired"],a:1,w:"Known exploitation plus internet exposure beats a higher theoretical score."},
  {q:"What does an EPSS score of 0.35 mean?",o:["35% of systems are vulnerable","An estimated 35% probability of exploitation activity in the next 30 days","CVSS 3.5","35 exploits exist"],a:1,w:"EPSS estimates likelihood of exploitation; it does not measure impact."},
  {q:"What does CISA KEV tell you that CVSS doesn't?",o:["The vendor's name","That the vulnerability has been exploited in the wild","The patch size","The number of affected hosts"],a:1,w:"CVSS rates potential severity; KEV records real exploitation."}],
 watch:"epss kev cvss ssvc vulnerability prioritization explained"},

{id:"s13c3",hat:"s",t:"Container images and dependencies",
 pred:"Trivy finds 140 vulnerabilities in your app's container image. 120 are in the base image's OS packages, 20 in libraries your code pulls in. What is the fastest way to remove most of them?",
 basics:`<p>A container image bundles an operating system layer (the <b>base image</b>, e.g. Debian or Alpine) and your app with its <b>dependencies</b> (libraries). Both can contain known vulnerabilities. <b>Image scanners</b> such as Trivy list the packages inside and match them to CVEs. An <b>SBOM</b> (software bill of materials) is the list of components, kept so you can answer "where do we use X?" quickly.</p>`,
 why:`<p><b>A real case:</b> when Log4Shell (CVE-2021-44228) became public in December 2021, the hardest question for many organisations was not how to patch Log4j but where it was. It was often a transitive dependency (a library of a library) or bundled inside vendor products. CISA ran a public list of affected software to help. Teams with SBOMs and image scanning answered in hours; others searched servers by hand for weeks.</p>
<p>For a SOC or junior security engineer, image and dependency findings are now a large share of the vulnerability queue.</p>`,
 how:`<p><b>Read an image scan in three groups:</b></p>
<table><tbody>
<tr><td>Base OS packages</td><td>Fixed mostly by <b>rebuilding on an updated base image</b> (<code>FROM debian:12-slim</code> pulled fresh) or moving to a smaller base (slim, distroless, Alpine) with fewer packages to begin with</td></tr>
<tr><td>App dependencies</td><td>Fixed by upgrading the library in the manifest (go.mod, package.json, pom.xml, requirements.txt), then rebuilding</td></tr>
<tr><td>No fix available</td><td>Track, check whether the vulnerable code is reachable or the component used at all, record the decision with an expiry (VEX documents do this formally)</td></tr>
</tbody></table>
<p><b>Useful Trivy options:</b> <code>--severity HIGH,CRITICAL</code>, <code>--ignore-unfixed</code> (show only what you can fix now), <code>--format json</code> for tooling, <code>trivy fs .</code> to scan a repo, <code>trivy image --format cyclonedx</code> to produce an SBOM, and <code>--exit-code 1</code> to fail a CI build.</p>
<p><b>Rebuild cadence matters:</b> an image built six months ago carries six months of unfixed base-package CVEs even if nobody changed the code. Teams rebuild and redeploy on a schedule (weekly), not only when the app changes.</p>
<p><b>Running vs stored:</b> a vulnerable image in a registry that nothing runs is lower priority than the same image running internet-facing. Scan what's deployed (cluster or host inventory), not only the registry.</p>`,
 code:[{t:"Scan, compare base images, produce an SBOM (lab images)",src:`# scan an old image and count by severity
trivy image --severity HIGH,CRITICAL --format json lab/webapp:old > scans/webapp-old.json
jq -r '[.Results[].Vulnerabilities[]?] | group_by(.Severity) | map("\\(.[0].Severity): \\(length)") | .[]' scans/webapp-old.json
# which findings come from the OS layer vs app libraries?
jq -r '.Results[] | "\\(.Target)  (\\(.Class))  \\(.Vulnerabilities | length)"' scans/webapp-old.json
# only what can be fixed now
trivy image --ignore-unfixed --severity HIGH,CRITICAL lab/webapp:old
# rebuild on a fresh base and compare
docker build -t lab/webapp:new --build-arg BASE=debian:12-slim targets/webapp
trivy image --severity HIGH,CRITICAL --quiet lab/webapp:new | tail -5
# SBOM, then answer "do we use log4j anywhere?"
trivy image --format cyclonedx -o sbom/webapp.cdx.json lab/webapp:new
jq -r '.components[] | "\\(.name) \\(.version)"' sbom/webapp.cdx.json | grep -i log4j || echo "no log4j component"`,note:"The lab ships an offline Trivy database snapshot so counts are repeatable; in real use Trivy downloads its database on first run."}],
 breaks:[
 ["Hundreds of findings in a tiny app","Large base image (full OS) with many unused packages","Switch to a slim or distroless base; rebuild"],
 ["Findings came back after a fix","Image rebuilt from a cached old base layer","<code>docker build --pull --no-cache</code>; pin base images by digest and update the digest regularly"],
 ["Scan clean, but the app is vulnerable","Library vendored or shaded inside a jar; scanner missed it","Scan the built artefact (<code>trivy fs</code> or <code>trivy rootfs</code>), check SBOM coverage, use language-specific scanners"],
 ["CI fails on every build","Exit code on all severities including unfixed","Use <code>--ignore-unfixed --severity CRITICAL,HIGH --exit-code 1</code>; review the rest separately"],
 ["Registry scan says vulnerable, nobody knows if it's running","No link between images and deployments","Scan the cluster or host inventory; label images with owner and service"]],
 prod:`<p>Common practice: Trivy or Grype in CI to block new critical findings, Dependabot or Renovate to raise library update pull requests, weekly base-image rebuilds, registry scanning (Harbor, ECR, GCR, ACR all scan), and SBOMs stored per release. Trade-off: blocking builds on every finding stalls delivery, so most teams block on fixable criticals and track the rest with SLAs.</p>`,
 apply:`<p>Scan the lab's two app images. Separate findings into OS and app groups, fix as many as you can by rebuilding on a fresh slim base and bumping the one vulnerable library, and show before and after counts. Produce an SBOM and use it to answer whether the image contains a given library.</p>`,
 quiz:[{q:"Most findings in an image are in base OS packages. What usually removes most of them fastest?",o:["Patching each package by hand inside the running container","Rebuilding on an updated or slimmer base image","Ignoring OS findings","Changing the app's code"],a:1,w:"Fresh or smaller bases remove many CVEs in one rebuild; containers are rebuilt, not patched in place."},
  {q:"What does an SBOM help you answer quickly?",o:["Who wrote the code","Which components and versions are in a release, e.g. 'do we use log4j?'","How fast the app runs","Which users logged in"],a:1,w:"An SBOM is an inventory of components, which is exactly what Log4Shell response needed."},
  {q:"An image's code hasn't changed in six months. Why might it have many new findings?",o:["The scanner is broken","New CVEs were published for packages in its old base layer since it was built","Images decay on disk","The registry changed it"],a:1,w:"Vulnerability databases grow daily; unrebuilt images accumulate known CVEs."}],
 watch:"trivy container image scanning tutorial sbom"},

{id:"s13c4",hat:"s",t:"Track every fix until a rescan proves it",
 pred:"The ticket for a critical VPN appliance vulnerability says 'patched, closed'. What two things would you want to see before agreeing it's actually fixed?",
 basics:`<p>Finding vulnerabilities is easy; getting them fixed is the job. Each finding becomes a <b>ticket</b> with an <b>owner</b>, a <b>due date</b> from its priority (the <b>SLA</b>), and a status. It closes only when a <b>rescan</b> or other evidence shows the fix worked. When a fix isn't possible in time, a documented <b>exception</b> (risk acceptance) with a compensating control and an expiry date replaces it.</p>`,
 why:`<p><b>A real case of 'patched isn't fixed':</b> in October 2023 Citrix disclosed CVE-2023-4966 ("Citrix Bleed") in NetScaler ADC and Gateway: attackers could read memory containing valid session tokens. Citrix's guidance was to patch <i>and</i> kill all active and persistent sessions, because tokens stolen before the patch kept working after it. CISA and the FBI later reported the LockBit ransomware group exploiting it. Organisations that patched but didn't end sessions stayed compromised.</p>
<p>Verification is the step most often skipped, and the one auditors and incident reviews always ask about.</p>`,
 how:`<p><b>A finding's life:</b> found → triaged (true positive? priority?) → assigned (owner who can change the system) → fixed (patch, upgrade, config change, or removal) → <b>verified</b> (rescan, version check, or a test of the exploit condition) → closed. Or: exception approved → compensating control in place → re-reviewed at expiry.</p>
<p><b>Example SLAs</b> (set by policy, not universal): P1 within 7 days (or 48 hours for internet-facing KEV), P2 within 14 days, P3 within 30, P4 within 90. CISA's BOD 22-01 gives US agencies two weeks for most newly listed KEV entries.</p>
<p><b>Verification beyond the rescan:</b> check the vendor's advisory for post-patch steps (rotate keys, kill sessions, reset credentials, check for indicators of compromise). If a vulnerability was in KEV and exposed before you patched, assume it may have been exploited and hunt for signs (that's incident work, S15).</p>
<p><b>Metrics that matter:</b> mean time to remediate by priority; percent past SLA; count of open P1/P2 with owners; number and age of exceptions. Show trends, not just totals. A rising backlog with a stable team is a resourcing conversation backed by data.</p>
<p><b>Compensating controls</b> when patching must wait: take it off the internet, restrict to VPN or an allowlist, add a WAF or IPS rule for the exploit, disable the vulnerable feature, increase monitoring. Each is temporary and has an end date.</p>`,
 code:[{t:"A ticket record and a verification rescan (lab)",src:`# tracker/VULN-0007.md
id: VULN-0007
asset: struts-portal (172.31.13.20), internet_facing: yes, owner: web-team
finding: CVE-2017-5638 Apache Struts RCE   kev: yes   priority: P1   found: 2026-12-23
due: 2026-12-25 (P1, internet-facing KEV: 48h)
fix: upgrade to patched Struts image; restart
post_fix: check web logs for Content-Type exploitation attempts before the fix (S15 hunt)
verified: (fill) rescan output + date
status: open
---
# after the fix, verify with the same checks that found it
nuclei -u http://172.31.13.20:8080 -id CVE-2017-5638 -o scans/verify-0007.txt
test -s scans/verify-0007.txt && echo "STILL VULNERABLE" || echo "not detected by nuclei"
nmap -sV -p 8080 172.31.13.20 | grep 8080`,note:"Verify with the same check that found it, plus a version check. 'Not detected' from one tool is evidence, not proof: note which checks you ran."},
 {t:"Backlog metrics from the tracker (lab CSV)",src:`# tracker.csv: id,priority,found,due,closed,status
python3 - <<'EOF'
import csv, datetime as dt
rows = list(csv.DictReader(open("tracker.csv")))
today = dt.date(2026, 12, 23)
d = lambda s: dt.date.fromisoformat(s) if s else None
for p in ("P1", "P2", "P3", "P4"):
    rs = [r for r in rows if r["priority"] == p]
    closed = [r for r in rs if r["closed"]]
    mttr = sum((d(r["closed"]) - d(r["found"])).days for r in closed) / len(closed) if closed else float("nan")
    late = [r for r in rs if not r["closed"] and d(r["due"]) < today]
    print(f"{p}: open={len(rs)-len(closed)} closed={len(closed)} mttr_days={mttr:.1f} past_sla={len(late)}")
EOF`,note:"Four numbers per priority are enough for a weekly update."}],
 breaks:[
 ["Ticket closed, rescan still finds it","Patched the wrong host, service not restarted, or old instance still running","Rescan before closing; check the running version and process start time"],
 ["Patched, but attacker still has access","Tokens, sessions or credentials stolen before the patch","Follow the vendor's post-patch steps (kill sessions, rotate secrets); hunt for prior exploitation"],
 ["Exceptions pile up and never expire","No expiry date or review","Every exception has an owner, compensating control and expiry; report the count monthly"],
 ["Findings bounce between teams","No clear owner per asset","Fix the asset inventory: each asset has one owning team"],
 ["SLA met on paper, risk unchanged","Tickets closed as 'risk accepted' to meet the metric","Report exceptions separately from fixes; leadership signs acceptances"]],
 prod:`<p>Tracking lives in Jira, ServiceNow or the scanner's own workflow; integrations create tickets automatically per asset owner and close them when a rescan clears the finding. Good programmes publish SLAs in policy, report monthly to leadership, and treat repeated SLA misses on the same system as a design problem (no maintenance window, unsupported software) rather than a people problem.</p>`,
 apply:`<p>Create tracker records for your P1 and P2 lab findings. Fix two of them in the lab (upgrade the Struts target to the patched image, set a password on Redis and bind it to the internal network), verify each with a rescan, and record evidence. File one exception with a compensating control for a finding you choose not to fix.</p>`,
 quiz:[{q:"After patching Citrix Bleed, why did Citrix also advise killing all sessions?",o:["To free memory","Session tokens stolen before the patch would still work after it","Patching requires a reboot anyway","Sessions slow the device"],a:1,w:"The patch stops new leaks; it doesn't invalidate tokens already stolen."},
  {q:"When should a vulnerability ticket be closed?",o:["When the owner says it's patched","When a rescan or equivalent evidence confirms the fix","After 30 days","When the scanner is updated"],a:1,w:"Closure needs verification, otherwise wrong hosts and missing restarts go unnoticed."},
  {q:"A P1 can't be patched for three weeks because the vendor has no fix. What's the right handling?",o:["Close it as won't fix","A documented exception with compensating controls (restrict access, IPS rule, monitoring), an owner and an expiry date","Ignore it until the fix ships","Lower it to P4"],a:1,w:"Exceptions are allowed when explicit, controlled and time-limited."}],
 watch:"vulnerability remediation sla tracking verification rescan"}
],
lab:{t:"Run a small vulnerability management cycle end to end",where:"~/pitstop-labs/sec/s13",
 pred:"Before starting: of the lab targets, which one do you expect to be the top priority, and will the highest CVSS score be on the same host?",
 setupNote:`<p>Docker only, about 3 GB RAM, no internet after the first pull. A private network 172.31.13.0/24 with targets: <b>172.31.13.20</b> a Vulhub Apache Struts2 S2-045 container (CVE-2017-5638, internet-facing in the inventory), <b>172.31.13.21</b> Redis without a password (internal), <b>172.31.13.30</b> an Ubuntu SSH host whose OpenSSH banner looks old but whose package has backported fixes (to show a false positive), <b>172.31.13.40</b> an outdated nginx web server (internal, marked critical); two app images to scan, <b>lab/webapp:old</b> (old full Debian base plus one vulnerable library) and its Dockerfile in targets/webapp. A <b>scanner</b> container has nmap with the vulners script, Nuclei with an offline template snapshot, Trivy with an offline database snapshot, Python and jq. data/ holds dated snapshots of the CISA KEV catalog and FIRST EPSS scores, and inventory.csv (owner, internet_facing, critical). Optional stretch: Greenbone Community Edition containers (add about 6 GB RAM and an hour for the feed sync). Scan only these lab targets.</p>`,
 setup:`cd ~/pitstop-labs/sec/s13 && ./up.sh
docker compose exec scanner bash    # scans/ tracker/ data/ targets/ are mounted`,
 steps:[
 {s:"Discover and scan: nmap discovery, nmap vulners, Nuclei on the web targets, and Trivy on lab/webapp:old. Save every output in scans/.",ok:"scans/ has discovery, vulners, nuclei and trivy outputs; a host and service list is written.",h:["Card 1 and card 3 commands.","Nuclei: point it at each HTTP target, severity high and critical."]},
 {s:"Triage: build findings.csv (host, cve, cvss, internet_facing, critical) from the outputs and inventory, and mark the SSH host's findings as true or false positive with evidence.",ok:"findings.csv exists; the SSH findings are marked false positive with the package changelog or version evidence.",h:["inventory.csv has the exposure and criticality columns.","<code>apt changelog openssh-server</code> on the SSH host lists the CVEs fixed."]},
 {s:"Rank: run the KEV and EPSS enrichment from card 2 and produce a P1 to P4 list with one-sentence justifications for P1 and P2.",ok:"Struts on 172.31.13.20 is P1 (KEV, internet-facing). Your list explains why the highest CVSS is or isn't first.",h:["CVE-2017-5638 is in KEV.","Check whether any 9.8 is on an internal, non-critical host."]},
 {s:"Fix and verify: switch the Struts target to the patched image (./fix.sh struts), set a Redis password and bind it internally, rebuild webapp on a fresh slim base with the library bumped. Rescan each.",ok:"Nuclei no longer reports CVE-2017-5638; Redis rejects unauthenticated commands; Trivy high/critical count for webapp dropped; evidence in tracker records.",h:["<code>redis-cli -h 172.31.13.21 ping</code> should return NOAUTH after the fix.","Card 3's rebuild commands."]},
 {s:"Report: tracker records for all P1/P2, one exception with a compensating control and expiry, and a one-page summary with metrics (open, closed, past SLA per priority).",ok:"tracker/ records complete, summary.md has the four metrics per priority and the top risks with owners, and ./check.sh passes.",h:["Card 4's metrics script works on tracker.csv.","The check rescans the targets itself and reads summary.md."]}
 ],
 accept:["A ranked findings list with written justification, including at least one false positive explained.","Tracker records showing found, priority, owner, fix, verification evidence and status.","summary.md: a one-page report a manager could act on, with metrics and the top three risks."],
 stretch:"Run Greenbone Community Edition with credentials against the SSH host and compare its result with the banner-based scan. Then add Trivy to a GitHub Actions workflow for any repo you own, failing only on fixable criticals.",
 done:"Paste your ranked list (top 10), one tracker record with verification, summary.md, and ./check.sh output."},
boss:["Without notes: explain why CVSS alone is a poor way to prioritise, and name the other factors you'd use with a one-line reason each.","A scanner reports 60 CVEs on a fully patched Ubuntu server. Explain the likely cause and how you'd prove it.","A critical, exploited vulnerability on a VPN appliance was patched yesterday. What do you still need to do before closing the ticket?"]
});
