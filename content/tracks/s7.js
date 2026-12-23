/* Lap: Threat intel and IOC enrichment (s7). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s7",track:"sec",name:"Threat intel and IOC enrichment",
goal:"Enrich IPs, domains and hashes with VirusTotal, AbuseIPDB and URLhaus; pivot to related indicators; state a confidence level honestly; and script the lookups safely within rate limits.",
res:[["VirusTotal API v3 documentation","https://docs.virustotal.com/reference/overview"],["AbuseIPDB API documentation","https://docs.abuseipdb.com/"],["URLhaus API (abuse.ch)","https://urlhaus.abuse.ch/api/"],["MalwareBazaar (abuse.ch)","https://bazaar.abuse.ch/"],["David Bianco: The Pyramid of Pain","https://detect-respond.blogspot.com/2013/03/the-pyramid-of-pain.html"],["FIRST: Traffic Light Protocol (TLP) 2.0","https://www.first.org/tlp/"],["MISP threat-sharing platform","https://www.misp-project.org/"],["Mandiant: 3CX software supply chain compromise","https://cloud.google.com/blog/topics/threat-intelligence/3cx-software-supply-chain-compromise"],["Videos: IOC enrichment for SOC analysts","https://www.youtube.com/results?search_query=ioc+enrichment+virustotal+abuseipdb+soc+analyst"]],
work:"With permission, ask your security team which threat-intel sources they use (commercial feeds, ISAC, government advisories such as CERT-In or CISA, free sources) and what the rule is for submitting company files or URLs to public services. Write the rule down; it applies to you from now on.",
cards:[
{id:"s7c1",hat:"s",t:"Indicators, the Pyramid of Pain, and why IOCs go stale",
 pred:"You block an attacker's IP address. How long do you think it takes them to switch to a new one? What could you block that would hurt them more?",
 basics:`<p>An <b>indicator of compromise (IOC)</b> is an observable that suggests malicious activity: an IP address, domain, URL, file hash, email address, registry key, or a pattern of behaviour. <b>Threat intelligence</b> is information about attackers (who, what infrastructure, what techniques) that helps you decide and act. An IOC without context is just a string; intelligence tells you what it means and how sure we are.</p>`,
 why:`<p><b>3CX, March 2023.</b> The 3CX desktop phone app, used by many businesses, was trojanised in a software supply-chain attack: a signed installer from the vendor carried malicious code. For days before public confirmation, users on 3CX's community forum reported that their security tools were flagging the app, and some assumed it was a false positive. On 29 March 2023, CrowdStrike, SentinelOne and others published warnings; Mandiant later linked the compromise to an earlier supply-chain compromise of other software, and attributed it to a North Korea-linked group.</p><p>Lessons for analysts: a <b>signed, trusted</b> file can be malicious; hash IOCs for the trojanised versions spread quickly, but behaviour (the app contacting unusual domains, loading an odd DLL) was what EDRs caught first. That is the Pyramid of Pain in action.</p>`,
 how:`<p><b>The Pyramid of Pain</b> (David Bianco, 2013) ranks indicators by how much it hurts the attacker when you detect them:</p>
<table><tbody>
<tr><td>Hash values</td><td>Trivial: change one byte, new hash</td></tr>
<tr><td>IP addresses</td><td>Easy: rent a new server or use a proxy</td></tr>
<tr><td>Domain names</td><td>Simple: register another (a few dollars)</td></tr>
<tr><td>Network/host artefacts</td><td>Annoying: URL patterns, user agents, registry keys, named pipes</td></tr>
<tr><td>Tools</td><td>Challenging: they must find or build a new tool</td></tr>
<tr><td>TTPs</td><td>Tough: they must change how they operate (ATT&CK techniques)</td></tr>
</tbody></table>
<p><b>Use IOCs anyway</b>: they are cheap, precise and great for scoping ("which hosts contacted this domain?") and retro-hunting. Just don't rely on them alone.</p>
<p><b>IOCs decay</b>: IPs get reassigned (cloud addresses change hands within days), domains expire and get re-registered, shared hosting puts thousands of sites on one IP. An IP that was malicious six months ago may be a legitimate CDN today. Always check <b>when</b> the indicator was last seen as malicious.</p>
<p><b>Sources</b>: vendor and government advisories (CISA, CERT-In, NCSC), ISACs for your sector, free community feeds (abuse.ch projects such as URLhaus, MalwareBazaar, ThreatFox), commercial feeds, and your own incidents (the best intel is often what you saw yourself).</p>
<p><b>Sharing</b>: the <b>Traffic Light Protocol</b> (TLP 2.0: CLEAR, GREEN, AMBER, AMBER+STRICT, RED) marks how far shared intel may be passed on. Respect it.</p>`,
 code:[{t:"Defang and refang indicators (so nobody clicks them in a ticket)",src:`# defang: http -> hxxp, dots -> [.]
echo "http://bad.example.com/a.php 203.0.113.9" | sed -E 's/http/hxxp/g; s/\\./[.]/g'
# refang for tools that need the real value
echo "hxxp://bad[.]example[.]com/a.php" | sed -E 's/hxxp/http/g; s/\\[\\.\\]/./g'
# pull IPv4, domains and SHA-256 hashes out of a report you saved as text
grep -oE '\\b([0-9]{1,3}\\.){3}[0-9]{1,3}\\b' report.txt | sort -u
grep -oE '\\b[a-fA-F0-9]{64}\\b' report.txt | sort -u
grep -oiE '\\b[a-z0-9-]+(\\[?\\.\\]?[a-z0-9-]+)+\\[?\\.\\]?(com|net|org|io|ru|xyz|top)\\b' report.txt | sort -u`,note:"Regexes for domains are always imperfect; they find candidates for a human to check. The examples use reserved documentation addresses (RFC 5737) and example.com."}],
 breaks:[
 ["Blocked IP turns out to be a CDN or cloud provider","Shared infrastructure, or an old IOC reused","Check ownership (RDAP/WHOIS, ASN) and last-seen date before blocking; prefer blocking domains or URLs"],
 ["Analysts dismiss repeated AV detections on a trusted app","Signed software assumed safe","Treat detections on trusted software as worth a check; compare hash and behaviour with the vendor's known-good"],
 ["Intel feed floods the SIEM with stale matches","No expiry on indicators","Give each IOC a time-to-live (e.g. 30 to 90 days for IPs) and a source; review feed hit quality"],
 ["Defanged IOC pasted into a tool that then fails to match","Tool needs the real value","Refang inside tools; defang only in human-readable places"]],
 prod:`<p>SOCs load IOC feeds into the SIEM, EDR and firewall as watch-lists, retro-hunt new IOCs against 30 to 90 days of logs, and track which feeds produce real hits. Threat-intel platforms (MISP, OpenCTI, commercial TIPs) store indicators with source, confidence, TLP and expiry, and link them to actors and ATT&CK techniques.</p><p>Trade-off: more feeds means more matches, mostly noise. Teams prune feeds that rarely produce true positives and invest in behaviour-based detections for the top of the pyramid.</p>`,
 apply:`<p>Take a recent public advisory (CISA or CERT-In). Extract its IOCs with the regexes, defang them, sort them into pyramid levels, and write which two you would act on first in your environment and why.</p>`,
 quiz:[{q:"According to the Pyramid of Pain, which detection costs an attacker the most to evade?",o:["A file hash","An IP address","A domain name","A TTP, such as how they dump credentials"],a:3,w:"Changing techniques means changing how they operate, which is much harder than swapping infrastructure or recompiling."},
  {q:"An IP was listed as a C2 server 8 months ago. It now appears in your proxy logs. What's your first check?",o:["Block it immediately","Check who owns it now and when it was last seen malicious, since cloud IPs are reassigned","Ignore it","Report to MITRE"],a:1,w:"IOCs decay; an old IP may now belong to someone else."},
  {q:"An intel report is marked TLP:AMBER. What does that allow?",o:["Public posting","Sharing within your organisation (and its clients) on a need-to-know basis","Sharing with no one","Sharing on social media after a week"],a:1,w:"TLP:AMBER limits sharing to the recipient's organisation and its clients who need it; AMBER+STRICT limits it to the organisation only."}],
 watch:"pyramid of pain indicators of compromise explained threat intelligence"},

{id:"s7c2",hat:"s",t:"Enrichment sources: what each one tells you, and what it doesn't",
 pred:"VirusTotal says 2 of 70 engines flag a file. Is it malicious? What else would you want to know?",
 basics:`<p><b>Enrichment</b> means adding context to an indicator: who owns this IP, has it been reported for abuse, is this domain new, have antivirus engines seen this file, is this URL serving malware? Free services cover most needs for a junior analyst: <b>VirusTotal</b> (files, URLs, domains, IPs), <b>AbuseIPDB</b> (IP abuse reports), <b>URLhaus</b> (malware-distribution URLs), <b>MalwareBazaar</b> (malware samples by hash), plus <b>RDAP/WHOIS</b> for registration data.</p>`,
 why:`<p>A generic scenario that happens in real SOCs (not a named incident): an analyst wants to check a suspicious attachment, so they <b>upload</b> the file to VirusTotal. The file is an internal contract with customer names. Files uploaded to VirusTotal can be downloaded by its premium subscribers, so the contract is now outside the company. Many organisations' policies say: <b>look up hashes, never upload internal files</b> to public services unless approved.</p><p>The same goes for submitting internal URLs (they may contain tokens) and for public sandboxes (next lap). Knowing what each service does with your data is part of using it.</p>`,
 how:`<p><b>What each source answers</b>:</p>
<table><tbody>
<tr><td><b>VirusTotal</b></td><td>File hash: how many AV engines detect it, names, first/last seen, signature, behaviour from sandboxes, related domains and IPs. Domain/IP: detections, resolutions history, related files. Free public API: about 4 requests per minute and 500 per day (check current terms); not for commercial products.</td></tr>
<tr><td><b>AbuseIPDB</b></td><td>IP: abuse confidence score (0 to 100), number of reports, categories (SSH brute force, web attack, port scan), ISP, usage type (data centre, ISP, mobile), last reported. Free tier: about 1,000 checks per day.</td></tr>
<tr><td><b>URLhaus</b></td><td>URL or host: is it listed as distributing malware, status (online/offline), tags (malware family), payload hashes. Free Auth-Key from abuse.ch for the API.</td></tr>
<tr><td><b>MalwareBazaar</b></td><td>Hash: is it a known malware sample, family, tags, first seen; sample download for researchers.</td></tr>
<tr><td><b>RDAP / WHOIS</b></td><td>Domain: registrar, creation date (newly registered domains are riskier), name servers. IP: owning organisation and ASN.</td></tr>
</tbody></table>
<p><b>Reading the results</b>:</p>
<ul><li><b>Detection counts are votes, not proof.</b> 0/70 doesn't mean safe (new malware often scores 0 for hours); 2/70 from obscure engines may be a false positive; 40/70 with consistent family names is strong.</li>
<li><b>Abuse score is about the IP's past</b>, often from shared infrastructure. A residential ISP address with score 100 might be a home user's infected router; a cloud IP might host thousands of sites.</li>
<li><b>Context beats scores</b>: first seen yesterday, domain registered 3 days ago, IP in a hosting ASN rarely used by your company, and the file unsigned: together, much stronger than any single score.</li></ul>
<p><b>Safe use</b>: hash lookups only for internal files; never upload company documents; check your company's rule before submitting URLs.</p>`,
 code:[{t:"Manual lookups with curl (keys in environment variables, never in scripts)",src:`# VirusTotal: file report by SHA-256 (lookup only, no upload)
curl -s -H "x-apikey: $VT_API_KEY" https://www.virustotal.com/api/v3/files/275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f \\
  | jq '.data.attributes | {name: .meaningful_name, stats: .last_analysis_stats, first: .first_submission_date, tags}'
# AbuseIPDB: IP reputation over the last 90 days
curl -sG https://api.abuseipdb.com/api/v2/check --data-urlencode "ipAddress=198.51.100.23" -d maxAgeInDays=90 \\
  -H "Key: $ABUSEIPDB_KEY" -H "Accept: application/json" | jq '.data | {abuseConfidenceScore, totalReports, isp, usageType, lastReportedAt}'
# URLhaus: is this host distributing malware?
curl -s -X POST -H "Auth-Key: $URLHAUS_KEY" -d "host=bad.example.com" https://urlhaus-api.abuse.ch/v1/host/ | jq '{query_status, url_count}'
# RDAP: when was the domain created, who registered it?
curl -sL https://rdap.org/domain/example.com | jq '.events[] | select(.eventAction=="registration")'`,note:"The VirusTotal hash above is the SHA-256 of the harmless EICAR test file, which every AV engine flags by design. The other values are documentation addresses: expect 'not found' or empty results for them."}],
 breaks:[
 ["Analyst uploads an internal document to a public scanner","Not knowing uploads are shared","Policy: hash lookups only; use an internal sandbox for files; report the exposure if it happened"],
 ["HTTP 429 or 'QuotaExceededError'","Free API rate limit hit","Rate-limit and cache in scripts (card 4); spread lookups; request a higher tier if justified"],
 ["0/70 on VirusTotal, so alert closed","New or targeted malware not yet detected","Judge by context too: first seen, prevalence, signature, behaviour; re-check later"],
 ["High abuse score on a big cloud IP blocks a business partner","Shared infrastructure","Check usage type and ASN; block specific URLs or domains rather than shared IPs"]],
 prod:`<p>SOAR platforms and SIEMs integrate these APIs so enrichment appears on the alert automatically. Larger teams buy commercial licences (VirusTotal Enterprise, commercial feeds) for higher limits and private scanning, and run internal sandboxes so files never leave the company. Each source's verdict is shown with its date, because results change as engines update.</p><p>Trade-off: automated enrichment is fast but can leak indicators an attacker monitors (they may notice their infrastructure being looked up). For sensitive cases, check with the incident lead before querying public services.</p>`,
 apply:`<p>Enrich the five indicators in the lab's alert (two IPs, a domain, a URL, a hash) using the lab's offline mock APIs, then, if you have free keys, the real services. Write one line per indicator: what each source said, with dates, and your overall reading.</p>`,
 quiz:[{q:"An internal PDF attachment looks suspicious. What's the safest first enrichment step?",o:["Upload it to VirusTotal","Compute its SHA-256 and look up the hash","Email it to a colleague","Open it to see"],a:1,w:"A hash lookup reveals nothing about the content. Uploading can expose internal data to third parties."},
  {q:"AbuseIPDB shows score 100 for an IP; usage type 'Data Center/Web Hosting', 3,000 reports, mostly SSH brute force. What does it tell you?",o:["The IP belongs to a known APT","The IP has been widely reported for brute-forcing; likely a compromised or abusive server","Your network is breached","Nothing useful"],a:1,w:"It describes the IP's reported behaviour, not who is behind it or whether they got in."},
  {q:"A file hash shows 0 detections on VirusTotal. Which conclusion is correct?",o:["It's safe","Not proven either way; new malware often has no detections yet, so use other context","It's malware","VirusTotal is down"],a:1,w:"Absence of detections is weak evidence, especially for new files."}],
 watch:"virustotal abuseipdb urlhaus how to investigate ioc soc"},

{id:"s7c3",hat:"s",t:"Pivoting between indicators, and stating confidence",
 pred:"From one malicious domain, list three other things you could find that might lead you to more of the attacker's infrastructure.",
 basics:`<p><b>Pivoting</b> in threat intel means using one indicator to find related ones: a domain's IP addresses, other domains on those IPs, files that contacted the domain, other URLs on the same host. It expands what you can search for in your own logs. <b>Confidence</b> is how sure you are about a conclusion, stated plainly so others know how much weight to put on it.</p>`,
 why:`<p>Researchers documenting campaigns (Mandiant's 3CX report is a good public example) routinely start from one file or domain and pivot to infrastructure, related samples and earlier activity. A SOC uses the same moves on a smaller scale: from one phishing URL to the other URLs on that host, to the hash of the payload, to every endpoint that ran that hash.</p><p>The danger is <b>over-pivoting</b>: a domain on a shared host leads to 5,000 unrelated sites, and the analyst blocks a partner's website. Pivoting needs judgement about which links are meaningful, and an honest confidence label.</p>`,
 how:`<p><b>Common pivots</b>:</p>
<table><tbody>
<tr><td>Domain → IPs</td><td>Current DNS and passive DNS (history): which IPs did it point to, when?</td></tr>
<tr><td>IP → domains</td><td>Other domains seen on the same IP. Meaningful on a dedicated server; useless on shared hosting or a CDN.</td></tr>
<tr><td>Hash → network</td><td>Domains and IPs the file contacted in sandboxes; dropped files.</td></tr>
<tr><td>Domain → registration</td><td>Registrar, creation date, name servers; sometimes reused registration patterns.</td></tr>
<tr><td>URL → payloads</td><td>URLhaus lists payload hashes served from a URL.</td></tr>
<tr><td>Certificate → hosts</td><td>TLS certificate fingerprints or subject names reused across servers (Certificate Transparency logs, e.g. crt.sh).</td></tr>
</tbody></table>
<p><b>Weak links to be careful with</b>: CDNs (Cloudflare, Akamai), big cloud ranges, shared hosting, sinkholes (security researchers taking over malicious domains), parked domains, and popular legitimate services abused by attackers (cloud storage, paste sites).</p>
<p><b>Stating confidence</b>: separate how reliable the <b>source</b> is from how credible the <b>information</b> is. The NATO/Admiralty system grades source A to F and information 1 to 6 (e.g. "B2": usually reliable source, probably true). Simpler and common in SOCs: <b>high</b> (multiple independent sources and your own logs agree), <b>medium</b> (credible but single-source or partly verified), <b>low</b> (plausible, unverified). Use words like "likely" and "almost certainly" consistently, and say what would change your mind.</p>`,
 code:[{t:"Pivot with the VirusTotal API: domain → resolutions → files that contacted it",src:`D=bad.example.com
# IPs this domain resolved to, with dates
curl -s -H "x-apikey: $VT_API_KEY" "https://www.virustotal.com/api/v3/domains/$D/resolutions?limit=10" \\
  | jq -r '.data[].attributes | [(.date|todate), .ip_address] | @tsv'
# files that communicated with the domain (relationship endpoint)
curl -s -H "x-apikey: $VT_API_KEY" "https://www.virustotal.com/api/v3/domains/$D/communicating_files?limit=10" \\
  | jq -r '.data[] | [.id, .attributes.meaningful_name, .attributes.last_analysis_stats.malicious] | @tsv'
# certificates issued for the domain (Certificate Transparency via crt.sh)
curl -s "https://crt.sh/?q=$D&output=json" | jq -r '.[] | [.not_before, .name_value] | @tsv' | sort -u | head`,note:"Each call costs quota on the free tier. Decide which pivot answers your question before running all of them."},
 {t:"An honest enrichment conclusion (template)",src:`INDICATOR   bad[.]example[.]com
FINDINGS    registered 2026-12-19 (4 days ago); resolves to 203.0.113.80 (hosting ASN);
            URLhaus: 3 URLs listed, tag 'loader', 2 online; VT: 11/90 malicious on 2026-12-22;
            our proxy logs: 2 hosts contacted it, 2026-12-22 10:41 and 10:52 UTC
ASSESSMENT  Likely malicious (malware distribution). Confidence: medium-high:
            independent sources agree and the domain is new; no sandbox run of our own yet.
WOULD CHANGE MY MIND  evidence the domain belongs to a known vendor, or that URLhaus listings were a false report
ACTION      block domain at proxy and DNS; scope the 2 hosts; retro-hunt 30 days`,note:"Assessment, confidence and 'what would change my mind' make your reasoning checkable by the next analyst."}],
 breaks:[
 ["Pivot from a CDN IP produces thousands of 'related' domains","Shared infrastructure, not attacker-owned","Check the ASN and hosting type first; don't pivot through CDNs or big clouds"],
 ["Domain is 'malicious' but now points to a sinkhole","Researchers took it over","Check current resolution and known sinkhole IPs; hits may mean infected hosts still beaconing (still useful)"],
 ["Report says 'malicious' with no confidence","Habit","Always add confidence and the evidence behind it"],
 ["Analyst attributes activity to a named nation-state group from one IOC","Over-reaching","Attribution needs much more evidence; at tier 1, describe behaviour and indicators, not actors"]],
 prod:`<p>Threat-intel teams store pivots in a graph (MISP, OpenCTI, Maltego) so relationships and confidence are visible and shared. SOCs consume the result as watch-lists with confidence and expiry. Attribution to named groups is done by specialised teams; a tier-1 analyst who says "consistent with" and cites the source is doing it right.</p><p>Trade-off: deep pivoting finds more infrastructure but takes time and API quota. In triage, pivot only as far as the decision needs; leave the rest to threat-intel colleagues.</p>`,
 apply:`<p>Starting from the lab's phishing domain, make three pivots using the mock API (resolutions, communicating files, URLhaus host listing). Draw the links on paper, mark which ones you trust and why, and write a conclusion using the template.</p>`,
 quiz:[{q:"A malicious domain resolves to a Cloudflare IP. You pivot to other domains on that IP and find 4,000. What does that tell you?",o:["4,000 attacker domains","Nothing useful about the attacker; it's shared CDN infrastructure","The IP should be blocked","Cloudflare is malicious"],a:1,w:"CDN and shared hosting IPs serve many unrelated sites. Pivot on other attributes instead."},
  {q:"Which is a well-formed conclusion?",o:["'Malicious'","'APT29 is attacking us'","'Likely malicious; medium confidence: two independent sources agree and the domain is 4 days old; no internal sandbox result yet'","'Probably fine'"],a:2,w:"Assessment plus confidence plus the reasons behind it."},
  {q:"A domain now resolves to a known sinkhole address. Two of your hosts still contact it. What does that suggest?",o:["The domain is safe and hosts are fine","The hosts may still be infected and are beaconing to a domain researchers took over","The sinkhole is attacking you","DNS is broken"],a:1,w:"Sinkholed domains can't harm you, but hosts contacting them likely still run the malware."}],
 watch:"threat intelligence pivoting passive dns infrastructure analysis"},

{id:"s7c4",hat:"s",t:"Scripting the lookups: rate limits, caching and safe output",
 pred:"You need to enrich 300 IPs from an alert. The free API allows 4 lookups per minute. How long will that take, and what would you do differently?",
 basics:`<p>Enriching indicators by hand is fine for five, painful for fifty. A small script reads a list, calls each API, <b>respects the rate limit</b>, <b>caches</b> answers so you don't pay twice, and writes a CSV you can sort or attach to the case. Python's standard library is enough.</p>`,
 why:`<p>At 4 requests per minute, 300 lookups take 75 minutes, and repeating them tomorrow takes another 75. A cache cuts the second run to seconds; filtering first (drop your own ranges, deduplicate, skip known CDNs) often cuts 300 to 40. Analysts who script this spend their time reading results, not pasting values into web forms.</p><p>Enrichment scripts are also a classic portfolio piece for SOC applicants, and a common take-home task in interviews.</p>`,
 how:`<p><b>Design</b>:</p>
<ul><li><b>Input</b>: one indicator per line; refang and classify (IPv4, domain, URL, SHA-256).</li>
<li><b>Filter</b>: drop private and your own ranges (RFC 1918, 127.0.0.0/8), deduplicate.</li>
<li><b>Cache</b>: a JSON file keyed by source and indicator, with a timestamp; reuse answers younger than, say, 24 hours.</li>
<li><b>Rate limit</b>: sleep between calls per source (VirusTotal free: at least 15 seconds); back off on HTTP 429.</li>
<li><b>Secrets</b>: API keys from environment variables, never in the code or the repo.</li>
<li><b>Output</b>: CSV with defanged indicators, each source's key fields, the lookup time, and errors recorded (not hidden).</li>
<li><b>Mock mode</b>: point the script at a local mock server so you can test without quota (the lab provides one).</li></ul>`,
 code:[{t:"enrich.py: IP and hash enrichment with cache and rate limiting (Python 3, standard library only)",src:`#!/usr/bin/env python3
"""usage: VT_API_KEY=... ABUSEIPDB_KEY=... python3 enrich.py iocs.txt > out.csv
   set INTEL_BASE=http://localhost:8099 to use the lab's mock APIs instead of the real ones"""
import csv, ipaddress, json, os, re, sys, time, urllib.parse, urllib.request, urllib.error
BASE = os.environ.get("INTEL_BASE")
VT = (BASE or "https://www.virustotal.com") + "/api/v3"
ABUSE = (BASE or "https://api.abuseipdb.com") + "/api/v2/check"
CACHE_FILE, MAX_AGE = "intel-cache.json", 24 * 3600
cache = json.load(open(CACHE_FILE)) if os.path.exists(CACHE_FILE) else {}
last_call = {}

def get(source, url, headers, min_gap):
    key = source + "|" + url
    hit = cache.get(key)
    if hit and time.time() - hit["t"] < MAX_AGE:
        return hit["data"]
    wait = min_gap - (time.time() - last_call.get(source, 0))
    if wait > 0 and not BASE:
        time.sleep(wait)
    req = urllib.request.Request(url, headers=headers)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                data = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                data = {"not_found": True}; break
            if e.code == 429 and attempt < 2:
                time.sleep(1 if BASE else 60); continue
            raise
    last_call[source] = time.time()
    cache[key] = {"t": time.time(), "data": data}
    return data

def defang(s): return s.replace(".", "[.]")

out = csv.writer(sys.stdout)
out.writerow(["indicator", "type", "vt_malicious", "vt_first_seen", "abuse_score", "abuse_reports", "usage", "error"])
seen = set()
for raw in open(sys.argv[1]):
    ioc = raw.strip().replace("[.]", ".")
    if not ioc or ioc in seen:
        continue
    seen.add(ioc)
    row = {"indicator": defang(ioc)}
    try:
        if re.fullmatch(r"[a-fA-F0-9]{64}", ioc):
            row["type"] = "sha256"
            d = get("vt", VT + "/files/" + ioc, {"x-apikey": os.environ.get("VT_API_KEY", "")}, 15)
            a = d.get("data", {}).get("attributes", {})
            row["vt_malicious"] = a.get("last_analysis_stats", {}).get("malicious", "n/a")
            row["vt_first_seen"] = a.get("first_submission_date", "n/a")
        else:
            ip = ipaddress.ip_address(ioc)
            row["type"] = "ip"
            if ip.is_private or ip.is_loopback:
                row["error"] = "skipped: internal address"
            else:
                q = urllib.parse.urlencode({"ipAddress": ioc, "maxAgeInDays": 90})
                d = get("abuse", ABUSE + "?" + q, {"Key": os.environ.get("ABUSEIPDB_KEY", ""), "Accept": "application/json"}, 1)
                a = d.get("data", {})
                row.update(abuse_score=a.get("abuseConfidenceScore"), abuse_reports=a.get("totalReports"), usage=a.get("usageType"))
    except ValueError:
        row["type"], row["error"] = "unknown", "not an IP or SHA-256 (domains: add a VT /domains lookup)"
    except Exception as e:
        row["error"] = type(e).__name__ + ": " + str(e)[:80]
    out.writerow([row.get(k, "") for k in ["indicator", "type", "vt_malicious", "vt_first_seen", "abuse_score", "abuse_reports", "usage", "error"]])
json.dump(cache, open(CACHE_FILE, "w"))`,note:"Errors go into the CSV's error column, not into silence: a lookup that failed must not look like a clean result. Extending it to domains and URLs (VT /domains, URLhaus host) is the lab task."}],
 breaks:[
 ["Script runs for hours","No filtering or cache; free-tier rate limits","Deduplicate, drop internal ranges, cache results, run in the background"],
 ["Every result is empty","Wrong key, wrong header name, or quota exhausted","Print the HTTP status and body for the first failure; check the key in the provider's dashboard"],
 ["API key appears in a public GitHub repo","Hard-coded key committed","Rotate the key immediately; read keys from environment variables; add a pre-commit secret scanner"],
 ["Failed lookups look like 'clean' in the CSV","Exceptions swallowed","Record the error per row; never print 0 or blank for 'unknown'"]],
 prod:`<p>In production, enrichment lives in SOAR playbooks (Shuffle, Tines, XSOAR, Sentinel Logic Apps) or in tools like Cortex analyzers (with TheHive) and MISP enrichment modules, with shared caches and paid API tiers. Scripts like this one remain useful for bulk retro-hunts and for analysts who want an answer now.</p><p>Trade-off: home-grown scripts are flexible and cheap but need maintenance (API changes, key rotation). Teams keep them in Git with a README and tests against a mock server.</p>`,
 apply:`<p>Extend enrich.py to handle domains (VirusTotal domain report and URLhaus host lookup) and URLs (URLhaus URL lookup). Run it in mock mode against the lab's 40-indicator file, then, with free keys, against the five real-world indicators the lab lists. Commit it to your portfolio repo with a README and no keys.</p>`,
 quiz:[{q:"Your free API allows 4 requests a minute. How long do 300 unique lookups take at minimum?",o:["5 minutes","75 minutes","4 hours","1 minute"],a:1,w:"300 / 4 = 75 minutes, which is why filtering and caching matter."},
  {q:"A lookup times out. What should the output show?",o:["A blank cell, which reads as clean","The error for that indicator, so it isn't mistaken for a clean result","Score 0","Nothing; skip the row"],a:1,w:"Silent failures in enrichment lead to wrong closures. Show the error."},
  {q:"Where should API keys live?",o:["Hard-coded in the script","In environment variables or a secrets manager, never in the repo","In the CSV output","In a comment"],a:1,w:"Keys in code leak through repos and screenshots. Load them from the environment."}],
 watch:"python virustotal api script ioc enrichment automation"}
],
lab:{t:"Enrich, pivot and decide: one phishing alert's indicators",where:"~/pitstop-labs/sec/s7",
 pred:"Before starting: of the 40 indicators in the lab file, how many do you expect to be truly malicious, how many benign, and how many 'can't tell'? Write your guess.",
 setupNote:`<p>Light lab: <b>1 to 2 GB RAM</b>, Docker only. <b>up.sh</b> starts two containers: <b>mockintel</b> on <code>http://localhost:8099</code>, an offline mock of the VirusTotal v3, AbuseIPDB v2 and URLhaus v1 endpoints used in this lap, serving recorded, realistic responses for the lab's indicators (including 404s, rate-limit 429s and a sinkholed domain); and <b>analyst</b>, a Python 3 container with curl and jq and your working folder mounted. No internet is required for the main lab. If you have free API keys, put them in <code>.env</code> (never committed) for the optional real-world step. <b>check.sh</b> runs your enrich.py in mock mode against a hidden indicator set and checks the CSV (types, scores, errors recorded rather than hidden, defanged output, cache file reused on a second run), and checks conclusions.md for verdicts and confidence on the five key indicators.</p>`,
 setup:`cd ~/pitstop-labs/sec/s7 && ./up.sh
docker compose exec analyst bash
export INTEL_BASE=http://mockintel:8099     # inside the analyst container
ls /work        # iocs.txt (40 indicators), alert.md, enrich.py (starter from card 4)`,
 steps:[
 {s:"Read alert.md (a user reported a phishing email). Extract and classify its indicators; defang them in your notes.",ok:"notes.md lists every indicator in the alert with its type, defanged.",h:["Use the regexes from card 1."]},
 {s:"Enrich the alert's five key indicators by hand with curl against the mock APIs. Record what each source says, with dates.",ok:"notes.md has one line per indicator per source.",h:["Replace https://www.virustotal.com with $INTEL_BASE in the card 2 commands."]},
 {s:"Pivot from the phishing domain: resolutions, communicating files, URLhaus host listing. Mark which links you trust.",ok:"A pivot list in notes.md with trusted/untrusted marks and reasons.",h:["One IP in the results is a CDN; one domain is now a sinkhole."]},
 {s:"Extend enrich.py for domains and URLs, run it on iocs.txt in mock mode, then run it again and confirm the cache makes the second run fast.",ok:"out.csv covers all 40 indicators; errors recorded; second run completes in seconds.",h:["Handle 429 by backing off; the mock returns one on purpose.","Record 'not found' distinctly from 'clean'."]},
 {s:"Write conclusions.md: for the five key indicators, assessment, confidence, evidence and recommended action. Run ./check.sh.",ok:"./check.sh passes.",h:["Use the conclusion template from card 3."]}
 ],
 accept:["enrich.py handling IPs, hashes, domains and URLs, with cache, rate limits and visible errors","out.csv for the 40 indicators","conclusions.md with confidence levels","./check.sh passing"],
 stretch:"With free keys, run enrich.py against the five real-world indicators listed in README.md (well-known, publicly documented malware hashes and abuse.ch-listed hosts) and compare the real answers with the mock ones. Then load your results into a local MISP instance using the lab's optional compose profile.",
 done:"Paste your verdicts for the five key indicators with confidence, and how long the cached second run took."},
boss:["Draw the Pyramid of Pain from memory and give a SOC example for each level.","For a suspicious attachment, explain which lookups are safe to make on public services and which are not, and why.","Given an IP with an abuse score of 100, explain three reasons it might still not be the attacker's own infrastructure, and how you would check."]
});
