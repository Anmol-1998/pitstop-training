/* Lap: Scripting for operations: Bash, Python, PowerShell (f3). Shared foundation. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"f3",track:"core",name:"Scripting for operations: Bash, Python and PowerShell",
goal:"Parse a log, call an API and automate a repeated task in Bash, Python and PowerShell, and write scripts that fail loudly, can be re-run safely and do not destroy things by accident.",
res:[["GNU Bash manual","https://www.gnu.org/software/bash/manual/bash.html"],["ShellCheck: finds bugs in shell scripts","https://www.shellcheck.net/"],["Python docs: re, json, csv, argparse, logging","https://docs.python.org/3/library/index.html"],["Microsoft Learn: PowerShell documentation","https://learn.microsoft.com/en-us/powershell/"],["MITRE ATT&CK T1059.001: PowerShell","https://attack.mitre.org/techniques/T1059/001/"],["AWS: summary of the Amazon S3 service disruption, 28 February 2017","https://aws.amazon.com/message/41926/"],["Steam for Linux issue 3671: script deleted user files","https://github.com/valvesoftware/steam-for-linux/issues/3671"],["Videos: bash scripting for beginners","https://www.youtube.com/results?search_query=bash+scripting+tutorial+for+beginners+sysadmin"]],
work:"Find one task at work you or your team repeat by hand at least weekly (collecting log lines, checking a list of URLs, exporting a report). With your lead's OK, write a read-only script that does it, run it alongside the manual way for a week to compare results, and share it for review before anyone relies on it.",
cards:[
{id:"f3c1",hat:"p",t:"Bash: pipes, quoting and failing loudly",
 pred:"A cleanup script contains rm -rf \"$APPDIR/\"*. What happens if APPDIR is empty because a previous line failed? How would you make the script refuse to run that line?",
 basics:`<p><b>Bash</b> is the default shell on most Linux servers, and a <b>shell script</b> is a text file of commands run top to bottom. Its strength is gluing small tools together with <b>pipes</b> (<code>|</code>): <code>grep</code> selects lines, <code>awk</code> picks columns, <code>sort</code> and <code>uniq -c</code> count. Every command returns an <b>exit code</b>: 0 means success, anything else means failure.</p>`,
 why:`<p><b>A real case: Steam for Linux, January 2015.</b> A user reported on Valve's public GitHub issue tracker (issue 3671) that running Steam after moving its folder deleted every file his user owned, including a mounted backup drive. The launcher script contained a line equivalent to <code>rm -rf "$STEAMROOT/"*</code>. When the variable came out empty, that became <code>rm -rf "/"*</code>: delete everything the user can delete. The script even had a comment above the line acknowledging it was scary.</p>
<p>Bash continues after errors and treats unset variables as empty unless you tell it otherwise. Three lines at the top of a script and quoting every variable would have stopped this class of bug.</p>`,
 how:`<p><b>Start every script with:</b></p>
<table><tbody>
<tr><td><code>#!/usr/bin/env bash</code></td><td>Run with bash, wherever it is installed.</td></tr>
<tr><td><code>set -euo pipefail</code></td><td><code>-e</code> stop on the first failing command; <code>-u</code> stop if an unset variable is used; <code>-o pipefail</code> a pipeline fails if any part fails, not just the last.</td></tr>
<tr><td><code>: "&#36;{APPDIR:?APPDIR is not set}"</code></td><td>Explicit guard: abort with a message if the variable is empty or unset.</td></tr>
</tbody></table>
<p><b>Quote every variable</b>: <code>"$file"</code>, not <code>$file</code>. Unquoted, a file name with a space becomes two arguments, and an empty value disappears entirely.</p>
<p><b>The log-parsing pipeline</b>: an nginx access log line looks like <code>203.0.113.9 - - [23/Dec/2026:10:01:02 +0530] "GET /login HTTP/1.1" 401 512 "-" "curl/8.5"</code>. With default whitespace splitting, <code>awk</code> sees the IP as <code>$1</code>, the path as <code>$7</code> and the status as <code>$9</code>. So <code>awk '$9==401 {print $1}' access.log | sort | uniq -c | sort -rn | head</code> lists the IPs with the most failed logins. On a 1 GB log this runs in seconds.</p>
<p><b>Exit codes and tests</b>: <code>if grep -q ERROR app.log; then ...; fi</code> uses grep's exit code directly. <code>$?</code> holds the last exit code. Your own scripts should <code>exit 1</code> on failure so cron, CI and other scripts can tell.</p>
<p><b>Lint before you run</b>: <code>shellcheck script.sh</code> catches unquoted variables, useless pipes and many classic bugs.</p>`,
 code:[{t:"Top offending IPs from an access log",src:`#!/usr/bin/env bash
# usage: ./top-ips.sh access.log [status]     e.g. ./top-ips.sh access.log 401
set -euo pipefail
log=$1
status=$2
[ -r "$log" ] || { echo "cannot read $log" >&2; exit 1; }
total=$(wc -l < "$log")
echo "lines: $total  status: $status"
awk -v s="$status" '$9 == s {print $1}' "$log" \\
  | sort | uniq -c | sort -rn | head -10 \\
  | awk '{printf "%6d  %s\\n", $1, $2}'`,note:"Run with both arguments; with <code>set -u</code>, a missing argument stops the script with an error instead of silently matching nothing."},
 {t:"A cleanup that cannot delete the wrong thing",src:`#!/usr/bin/env bash
set -euo pipefail
dir=$1
days=$2
dry_run=1
if [ $# -ge 3 ] && [ "$3" = "--apply" ]; then dry_run=0; fi
[ -d "$dir" ] || { echo "not a directory: $dir" >&2; exit 1; }
case "$dir" in
  /|/home|/etc|/usr|/var) echo "refusing to clean $dir" >&2; exit 1 ;;
esac
if [ "$dry_run" -eq 1 ]; then
  echo "DRY RUN: would delete:"
  find "$dir" -type f -name "*.log" -mtime +"$days" -print
else
  find "$dir" -type f -name "*.log" -mtime +"$days" -print -delete
fi`,note:"Usage: <code>./clean.sh /var/log/myapp 14 --apply</code>. Without --apply it only lists. <code>$#</code> is the number of arguments, so the optional third one is safe under <code>set -u</code>. Run ShellCheck on it and read what it says."}],
 breaks:[
 ["Script deleted far more than intended","Empty or unset variable in a path, unquoted","Add <code>set -u</code>, quote variables, guard with <code>:?</code>, refuse dangerous paths; test with a dry run"],
 ["Script 'succeeded' but did nothing useful","A failing command in a pipeline was ignored","Add <code>set -o pipefail</code>; check exit codes; print counts of what was processed"],
 ["Breaks on file names with spaces","Unquoted variables or parsing ls output","Quote <code>\"$f\"</code>; use <code>find ... -print0 | xargs -0</code> or a <code>while read -r</code> loop"],
 ["Works in your terminal, fails in cron","Different PATH, no environment, different working directory","Use absolute paths, set PATH at the top, <code>cd</code> to a known directory, log stderr to a file"],
 ["'bad interpreter: /bin/bash^M'","File saved with Windows line endings","<code>file script.sh</code> shows CRLF; fix with <code>dos2unix</code> or your editor's line-ending setting"]],
 prod:`<p>Teams treat shell scripts as code: stored in Git, reviewed, linted with ShellCheck in CI, and kept short. A common rule of thumb is that once a Bash script passes about 100 lines, needs real data structures, or parses JSON heavily, rewrite it in Python. <code>jq</code> fills the gap for JSON in shell.</p>
<p>For scheduled jobs, prefer systemd timers over cron when you can: they log to the journal, can retry, and show the last run with <code>systemctl list-timers</code>.</p>`,
 apply:`<p>Write <code>top-ips.sh</code> and <code>clean.sh</code> from this card, run ShellCheck on both, and fix every warning. Then extend top-ips.sh to also print the top five requested paths for that status. Test it on the lab log and on an empty file.</p>`,
 quiz:[{q:"What does set -o pipefail change?",o:["Pipes run faster","A pipeline fails if any command in it fails, not only the last","Pipes are disabled","Errors are hidden"],a:1,w:"Without it, grep failing in grep | sort still reports success because sort succeeded."},
  {q:"Why write \"$file\" instead of $file?",o:["Style only","Quotes keep spaces and empty values from changing the arguments","Quotes make it a constant","Bash requires it"],a:1,w:"Unquoted, 'my report.txt' becomes two arguments and an empty value vanishes entirely."},
  {q:"Your script works by hand but fails from cron with 'command not found'. Most likely cause?",o:["Cron is broken","Cron runs with a minimal PATH and environment","The disk is full","The script is too long"],a:1,w:"Set PATH explicitly or use absolute paths in scheduled scripts."}],
 watch:"bash scripting set -euo pipefail quoting best practices shellcheck"},

{id:"f3c2",hat:"p",t:"Python: parse logs and call APIs reliably",
 pred:"Your script calls an API for 2,000 IP addresses. After 300 calls it starts getting HTTP 429. What does 429 mean, and what should the script do?",
 basics:`<p><b>Python</b> is the most common language for operations and security automation: readable, installed almost everywhere, and with libraries for everything. For ops work you mostly need: reading files line by line, <b>regular expressions</b> (<code>re</code>) to pull fields out of text, <b>JSON</b> for APIs, and an HTTP client to call APIs. An <b>API</b> is a service you call over HTTP that returns data, usually JSON.</p>`,
 why:`<p><b>A generic scenario</b> (not a specific incident), common in SOC and ops teams: an analyst writes a script to look up every IP from an alert in a reputation API. It has no timeout, so one slow response hangs it for minutes. It does not handle HTTP 429 (too many requests), so after the free-tier limit every lookup returns an error that the script prints as "clean". The team trusts the output, and a malicious IP is marked safe.</p>
<p>The bug is not in the happy path. It is in what the script does when the network or the API misbehaves. Timeouts, retries with backoff, and treating errors as errors (not as empty results) are what make a script trustworthy.</p>`,
 how:`<p><b>Read big files line by line</b> (<code>for line in f:</code>) so a 5 GB log uses kilobytes of memory, not gigabytes.</p>
<p><b>Regular expressions</b>: compile once, use named groups, and count lines that do not match instead of silently skipping them. A pattern for the nginx line in card 1: <code>^(?P&lt;ip&gt;\\S+) \\S+ \\S+ \\[(?P&lt;ts&gt;[^\\]]+)\\] "(?P&lt;method&gt;\\S+) (?P&lt;path&gt;\\S+) [^"]*" (?P&lt;status&gt;\\d{3})</code>.</p>
<p><b>Calling an API well</b>:</p>
<table><tbody>
<tr><td>Timeout</td><td>Always set one (for example 10 seconds). The default in many libraries is to wait forever.</td></tr>
<tr><td>Status codes</td><td>2xx: use the data. 429 or 503: wait and retry; honour the <code>Retry-After</code> header if present. Other 4xx: your request is wrong; do not retry. 5xx: retry a few times.</td></tr>
<tr><td>Backoff</td><td>Wait 1, 2, 4, 8 seconds (plus a little random jitter) between retries; give up after about 5 tries and report the item as failed.</td></tr>
<tr><td>Pagination</td><td>Many APIs return 100 items per page plus a next page token or link. Loop until there is no next page.</td></tr>
<tr><td>Secrets</td><td>Read API keys from an environment variable or a secrets manager, never from the script source.</td></tr>
</tbody></table>
<p><b>Output</b>: write results as CSV or JSON so other tools can use them, write progress and errors to stderr, and <b>exit non-zero</b> if any item failed.</p>`,
 code:[{t:"Parse an access log into counts (standard library only)",src:`#!/usr/bin/env python3
"""usage: python3 parse_log.py access.log  -> top IPs with 401s, and unparsed line count"""
import re, sys, collections

LINE = re.compile(r'^(?P<ip>\\S+) \\S+ \\S+ \\[(?P<ts>[^\\]]+)\\] "(?P<method>\\S+) (?P<path>\\S+) [^"]*" (?P<status>\\d{3})')

def main(path):
    fails = collections.Counter()
    bad = 0
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            m = LINE.match(line)
            if not m:
                bad += 1
                continue
            if m["status"] == "401":
                fails[m["ip"]] += 1
    for ip, n in fails.most_common(10):
        print(f"{n:6d}  {ip}")
    print(f"unparsed lines: {bad}", file=sys.stderr)
    return 1 if bad else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))`,note:"The unparsed count goes to stderr and changes the exit code, so a format change in the log is noticed instead of silently giving wrong numbers."},
 {t:"Call an API with timeouts, retries and backoff (standard library only)",src:`#!/usr/bin/env python3
import json, os, random, sys, time, urllib.request, urllib.error

BASE = os.environ.get("INTEL_URL", "http://intel.lab:8000")
KEY = os.environ["INTEL_KEY"]          # fails loudly if not set

def get(path, tries=5):
    for attempt in range(tries):
        req = urllib.request.Request(BASE + path, headers={"X-API-Key": KEY})
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < tries - 1:
                wait = float(e.headers.get("Retry-After") or 2 ** attempt) + random.random()
                print(f"{path}: HTTP {e.code}, retry in {wait:.1f}s", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
        except urllib.error.URLError as e:
            if attempt < tries - 1:
                time.sleep(2 ** attempt)
                continue
            raise

failed = 0
for ip in (l.strip() for l in sys.stdin if l.strip()):
    try:
        data = get(f"/api/v1/ip/{ip}")
        print(f"{ip},{data['verdict']},{data.get('score', '')}")
    except Exception as e:
        failed += 1
        print(f"{ip},ERROR,{e}", file=sys.stderr)
sys.exit(1 if failed else 0)`,note:"Usage: <code>cut -c8- top401.txt | INTEL_KEY=... python3 lookup.py &gt; verdicts.csv</code>. An error is printed as ERROR, never as a clean verdict. With the requests library, the same logic is a Session with an HTTPAdapter and a Retry policy."}],
 breaks:[
 ["Script hangs forever on one item","No timeout on the HTTP call","Set <code>timeout=</code> on every request; log which item was in progress"],
 ["Lots of 429 errors, results missing","Rate limit hit; no backoff","Honour Retry-After, add exponential backoff, slow down (for example a short sleep between calls)"],
 ["Counts look too low after a log format change","Regex silently stops matching","Count and report unparsed lines; fail if the count is above a threshold"],
 ["MemoryError on a big file","Reading the whole file with read() or readlines()","Iterate line by line; stream results out"],
 ["API key appears in Git history","Key written in the script","Revoke and rotate the key now; load it from an environment variable or a secrets manager; add secret scanning"]],
 prod:`<p>Production automation in Python usually adds: <code>argparse</code> for options, <code>logging</code> instead of print, a virtual environment with pinned dependencies (<code>requirements.txt</code> or <code>uv</code>/<code>pip-tools</code>), unit tests for the parser using sample lines, and a <code>--dry-run</code> flag for anything that changes state. Security teams build "enrichment" scripts like the lookup above into SOAR platforms; network teams use the same patterns with Netmiko and NAPALM.</p>
<p>Respect API terms: free-tier limits are part of the contract, and hammering an API can get your key or your company's IP blocked.</p>`,
 apply:`<p>In the lab, run parse_log.py on the access log and pipe the top IPs into lookup.py against the lab's intel API, which enforces a rate limit. Make the script finish with every IP either verdicted or listed as failed, never silently missing. Then add a <code>--csv</code> option with argparse and a test for the regex using three sample lines, one of them malformed.</p>`,
 quiz:[{q:"An API returns HTTP 429 with Retry-After: 30. What should the script do?",o:["Retry immediately","Wait about 30 seconds, then retry that item","Mark the IP as clean","Exit with success"],a:1,w:"429 means too many requests. Respect the server's wait time; never turn an error into a result."},
  {q:"Why iterate over a file line by line instead of calling f.read()?",o:["It is more secure","It uses constant memory, so huge logs work","read() is deprecated","Regex needs it"],a:1,w:"Line iteration streams the file. read() loads all of it into memory at once."},
  {q:"Your lookup script prints 'clean' when the API call fails. What is the risk?",o:["None","Failed lookups are reported as safe, so real threats are missed","It is slower","The API will block you"],a:1,w:"Errors must stay errors. Report them separately and exit non-zero so nobody trusts incomplete output."}],
 watch:"python automation scripting parse log regex requests api retry backoff"},

{id:"f3c3",hat:"s",t:"PowerShell: objects, Windows admin and the defender's view",
 pred:"In Bash you parse text columns with awk. PowerShell pipes something different between commands. What, and why does that make some admin tasks easier?",
 basics:`<p><b>PowerShell</b> is Microsoft's shell and scripting language. It runs on Windows and, as PowerShell 7 (<code>pwsh</code>), on Linux and macOS too. Commands are called <b>cmdlets</b> and follow a Verb-Noun pattern (<code>Get-Process</code>, <code>Stop-Service</code>). The big difference from Bash: the pipeline passes <b>objects</b> with named properties, not lines of text, so you filter on <code>Status</code> or <code>CPU</code> by name instead of guessing column numbers.</p>`,
 why:`<p><b>A real pattern, documented in MITRE ATT&amp;CK as technique T1059.001.</b> PowerShell is one of the tools attackers use most on Windows networks, because it is installed everywhere, trusted, and can download and run code in memory. Many ransomware intrusions described in public incident reports use encoded PowerShell commands for discovery and lateral movement.</p>
<p>So the same skill serves two jobs. Sysadmins use PowerShell to manage users, services and thousands of machines. Defenders need to read it: to recognise <code>-EncodedCommand</code> in a process log, and to switch on and read <b>Script Block Logging</b> (event ID 4104), which records the code PowerShell actually ran, even after decoding.</p>`,
 how:`<p><b>Find your way</b>: <code>Get-Command *service*</code> finds cmdlets; <code>Get-Help Get-Service -Examples</code> shows usage; <code>Get-Service | Get-Member</code> lists an object's properties. Aliases like <code>ls</code>, <code>cat</code> and <code>ps</code> exist, but write full names in scripts.</p>
<p><b>The object pipeline</b>: <code>Get-Service | Where-Object Status -eq Stopped | Select-Object Name, StartType</code>. <code>Sort-Object</code>, <code>Group-Object</code> and <code>Measure-Object</code> replace <code>sort | uniq -c</code>. Export with <code>Export-Csv</code> or <code>ConvertTo-Json</code>.</p>
<p><b>Windows logs</b>: <code>Get-WinEvent -FilterHashtable</code> filters at the source, which is far faster than piping everything to Where-Object. Event IDs worth knowing early: 4624 successful logon, 4625 failed logon, 4740 account locked out, 7045 new service installed, 4104 PowerShell script block.</p>
<p><b>APIs</b>: <code>Invoke-RestMethod</code> calls an HTTP API and turns JSON into objects in one step. PowerShell 7 has <code>-MaximumRetryCount</code> and <code>-RetryIntervalSec</code>; Windows PowerShell 5.1 does not.</p>
<p><b>Running scripts safely</b>: the <b>execution policy</b> (for example <code>RemoteSigned</code>) is a safety net against accidents, not a security boundary. Many cmdlets that change things support <code>-WhatIf</code> (show what would happen) and <code>-Confirm</code>. Use <code>-ErrorAction Stop</code> inside <code>try/catch</code> so errors are not just printed and ignored.</p>`,
 code:[{t:"Failed logons by account and source (Windows, elevated, read-only)",src:`$since = (Get-Date).AddHours(-24)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625; StartTime=$since} -ErrorAction Stop |
  ForEach-Object {
    $x = [xml]$_.ToXml()
    $d = @{}
    $x.Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }
    [pscustomobject]@{ Time=$_.TimeCreated; User=$d.TargetUserName; Source=$d.IpAddress; LogonType=$d.LogonType }
  } |
  Group-Object User, Source | Sort-Object Count -Descending |
  Select-Object -First 10 Count, Name`,note:"Each event's fields live in its XML; turning them into objects lets you group by user and source like uniq -c, without parsing text."},
 {t:"Parse a log and call an API in pwsh (works on Linux too)",src:`$lines = Get-Content ./access.log
$fails = $lines | Where-Object { $_ -match '^(\\S+) .* (\\d{3}) \\d+ ' -and $Matches[2] -eq '401' } |
  ForEach-Object { ($_ -split ' ')[0] }
$top = $fails | Group-Object | Sort-Object Count -Descending | Select-Object -First 10
$headers = @{ 'X-API-Key' = $env:INTEL_KEY }
foreach ($ip in $top) {
  try {
    $r = Invoke-RestMethod "http://intel.lab:8000/api/v1/ip/$($ip.Name)" -Headers $headers -TimeoutSec 10 -MaximumRetryCount 4 -RetryIntervalSec 2 -ErrorAction Stop
    [pscustomobject]@{ IP=$ip.Name; Fails=$ip.Count; Verdict=$r.verdict }
  } catch {
    Write-Error "lookup failed for $($ip.Name): $_"
  }
}`,note:"Note the subexpression <code>$($ip.Name)</code> inside the string: plain <code>$ip.Name</code> would print the object's type name followed by '.Name'. The same task as cards 1 and 2, now with objects."}],
 breaks:[
 ["'running scripts is disabled on this system'","Execution policy blocks unsigned local scripts","<code>Get-ExecutionPolicy -List</code>; with permission, <code>Set-ExecutionPolicy RemoteSigned -Scope CurrentUser</code>. Follow company policy"],
 ["Error printed but the script carries on","Non-terminating errors are the default","Add <code>-ErrorAction Stop</code> (or <code>$ErrorActionPreference='Stop'</code>) and use try/catch"],
 ["Get-WinEvent is very slow","Fetching everything, then filtering with Where-Object","Use <code>-FilterHashtable</code> with LogName, Id and StartTime"],
 ["Variable shows as 'System.Object[]' in a string","Property access not wrapped in a subexpression","Use <code>\"$($obj.Prop)\"</code>"],
 ["Script works in pwsh 7 but not Windows PowerShell 5.1","Using 7-only features (-MaximumRetryCount, ternary, &&)","Check <code>$PSVersionTable</code>; target the version your servers run"]],
 prod:`<p>Windows admins manage fleets with PowerShell remoting (<code>Invoke-Command -ComputerName</code>, over WinRM), the ActiveDirectory and Microsoft Graph modules, and Desired State Configuration or Intune scripts. Security teams enable Script Block Logging and module logging by Group Policy, forward event 4104 to the SIEM, and alert on encoded commands, download cradles and AMSI detections.</p>
<p>Many organisations use <b>Constrained Language Mode</b> with application control (WDAC or AppLocker) to limit what PowerShell can do for normal users, while admins keep full access through Just Enough Administration (JEA) endpoints.</p>`,
 apply:`<p>In the lab's pwsh container, redo the card 1 and card 2 task (top 401 IPs, then look each up) in PowerShell. Then list the processes using more than 100 MB of memory as a CSV, and write one sentence on what <code>-WhatIf</code> would show for <code>Stop-Process</code> on them. If you have a Windows machine, run the failed-logon query on it.</p>`,
 quiz:[{q:"What does the PowerShell pipeline pass between cmdlets?",o:["Plain text lines","Objects with named properties","Only strings","Binary files"],a:1,w:"Objects let you filter and sort by property names instead of parsing columns."},
  {q:"A process log shows powershell.exe -nop -w hidden -EncodedCommand JABjAD0A... on a finance PC. Why does a SOC care?",o:["It is a normal update","Encoded, hidden PowerShell is a common attacker pattern worth investigating","PowerShell is banned","It means the PC is slow"],a:1,w:"Encoding hides the command from casual review. Decode it and check event 4104 for the script that ran."},
  {q:"Why use -FilterHashtable with Get-WinEvent?",o:["It is required","It filters at the event log, so it is much faster than fetching everything","It shows more fields","It works only on Linux"],a:1,w:"Filtering at the source avoids loading thousands of events into the pipeline."}],
 watch:"powershell for sysadmins objects pipeline get-winevent beginner"},

{id:"f3c4",hat:"p",t:"Automate safely: dry runs, limits and idempotence",
 pred:"A colleague's script removes servers from a pool, taking a count as an argument. They meant to type 2 and typed 20. What two features in the script would have stopped the damage?",
 basics:`<p>Automation repeats your intent perfectly, including your mistakes, at machine speed. <b>Idempotent</b> means running a script twice gives the same result as running it once (for example "ensure user exists" rather than "add user"). A <b>dry run</b> shows what would change without changing it. A <b>guard rail</b> is a built-in limit, like "never remove more than 10% at a time".</p>`,
 why:`<p><b>A real case: Amazon S3, 28 February 2017.</b> AWS's public summary says an engineer was debugging a billing system issue and ran a command from an established playbook to remove a small number of servers. One input was entered incorrectly, and a much larger set of servers was removed, including servers for two S3 subsystems in the US-EAST-1 region. S3 there was unavailable for several hours, and many websites and services that depended on it failed with it.</p>
<p>AWS's stated fixes are a checklist for any automation: the tool was changed to remove capacity more slowly, and to refuse to remove capacity below a subsystem's minimum required level. The person was not the root cause; the tool that allowed a typo to do that much damage was.</p>`,
 how:`<p><b>Safety features, in rough order of value:</b></p>
<table><tbody>
<tr><td><b>Dry run by default</b></td><td>Print the plan; change things only with an explicit <code>--apply</code>.</td></tr>
<tr><td><b>Limits</b></td><td>Refuse to act on more than N items or N% of a fleet in one run; refuse to go below a minimum.</td></tr>
<tr><td><b>Confirm the target</b></td><td>Show the environment and count ("about to remove 20 of 24 servers in PROD, type the count to confirm").</td></tr>
<tr><td><b>Idempotence</b></td><td>Check state before changing it, so a re-run after a half-finished run is safe.</td></tr>
<tr><td><b>Small batches</b></td><td>Act on 1, then 5, then the rest, checking health in between; stop on the first failure.</td></tr>
<tr><td><b>Logging</b></td><td>Record who ran what, with which arguments, and what changed.</td></tr>
<tr><td><b>Review</b></td><td>Scripts live in Git and change through review like any other code.</td></tr>
</tbody></table>
<p><b>Scheduling</b>: cron (<code>0 2 * * *</code> = 02:00 daily) or a systemd timer on Linux; Task Scheduler on Windows. Make scheduled jobs report failure somewhere a human sees it (an email, a chat alert, a monitoring check), and add a lock so two runs cannot overlap (<code>flock</code>).</p>
<p><b>Secrets</b>: never in the script or the repo. Use environment variables loaded from a protected file, or a secrets manager (HashiCorp Vault, AWS Secrets Manager, Azure Key Vault, Windows Credential Manager).</p>
<p><b>When to stop scripting</b>: repeated configuration of many machines belongs in a configuration management tool (Ansible, which the networking and sysadmin tracks use), which is idempotent by design.</p>`,
 code:[{t:"An idempotent, guarded user-provisioning script (Bash)",src:`#!/usr/bin/env bash
# usage: sudo ./ensure-users.sh users.txt [--apply]    users.txt: one "name group" per line
set -euo pipefail
list=$1
mode=--dry-run
if [ $# -ge 2 ]; then mode=$2; fi
max=20
who=$(printenv SUDO_USER || echo root)
count=$(grep -cv '^\\s*$' "$list")
[ "$count" -le "$max" ] || { echo "refusing: $count users > limit $max" >&2; exit 1; }
exec 9>/run/ensure-users.lock; flock -n 9 || { echo "already running" >&2; exit 1; }
while read -r name group; do
  [ -z "$name" ] && continue
  if id "$name" >/dev/null 2>&1; then
    echo "ok      $name exists"
  elif [ "$mode" = "--apply" ]; then
    useradd -m -G "$group" "$name" && echo "created $name ($group)"
    logger -t ensure-users "created $name in $group by $who"
  else
    echo "would create $name in $group"
  fi
done < "$list"`,note:"Run it twice with --apply: the second run changes nothing. Without --apply it only reports. logger writes an audit line to the system journal."},
 {t:"Schedule it with a systemd timer (and see failures)",src:`# /etc/systemd/system/logclean.service
[Unit]
Description=Clean old app logs
[Service]
Type=oneshot
ExecStart=/usr/local/bin/clean.sh /var/log/myapp 14 --apply

# /etc/systemd/system/logclean.timer
[Unit]
Description=Run logclean daily
[Timer]
OnCalendar=*-*-* 02:00:00
Persistent=true
[Install]
WantedBy=timers.target

# enable and inspect:
#   sudo systemctl daemon-reload && sudo systemctl enable --now logclean.timer
#   systemctl list-timers logclean.timer
#   journalctl -u logclean.service -n 50`,note:"Persistent=true runs a missed job after the machine was off. The journal keeps every run's output and exit status."}],
 breaks:[
 ["A typo removed or changed far too many things","No limit, no dry run, no confirmation","Add a maximum per run and a minimum floor; default to dry run; show the count before acting"],
 ["Re-running after a crash duplicated work","Script not idempotent","Check current state before each change; make each step 'ensure', not 'add'"],
 ["Two runs overlapped and corrupted files","No lock on a scheduled job","Use <code>flock</code> (Linux) or a lock file; make jobs shorter than their interval"],
 ["Nightly job failed for weeks unnoticed","Failures logged nowhere anyone reads","Alert on non-zero exit (OnFailure= in systemd, monitoring check on last success time)"],
 ["Password leaked from a script in a shared folder","Secret written in the source","Rotate it; move it to a secrets manager or a root-only environment file"]],
 prod:`<p>Mature teams wrap dangerous operations in tools with limits and approvals, run changes through CI pipelines rather than laptops, and use <b>progressive rollouts</b>: one host, one zone, then the rest, with automatic stop on errors. Ansible, Terraform and Kubernetes all have "plan" or "check" modes for exactly this reason (<code>ansible-playbook --check --diff</code>, <code>terraform plan</code>).</p>
<p>Blameless postmortems, like AWS's 2017 summary, look for the missing guard rail rather than the person who typed. You will write one in the "Working in a team" lap.</p>`,
 apply:`<p>Take your clean.sh or lookup script and add three guard rails: dry run by default, a maximum number of items per run, and a lock. Schedule it with a systemd timer in the lab, make it fail once on purpose, and show where the failure is visible.</p>`,
 quiz:[{q:"Which property makes a script safe to re-run after it crashed halfway?",o:["Speed","Idempotence","Colourful output","Running as root"],a:1,w:"An idempotent script checks state and only makes needed changes, so a second run finishes the job without duplicates."},
  {q:"What was the key fix AWS described after the 2017 S3 outage?",o:["Firing the engineer","Making the tool remove capacity more slowly and refuse to go below a minimum","Moving to another cloud","Banning playbooks"],a:1,w:"The fix was a guard rail in the tool, so the same typo could not cause the same damage."},
  {q:"A nightly backup script has failed silently for a month. What would have caught it?",o:["Running it faster","Alerting on a non-zero exit or on 'time since last success'","More comments","A larger disk"],a:1,w:"Scheduled jobs need a failure signal that reaches a person."}],
 watch:"idempotent scripts dry run automation safety systemd timer cron best practices"}
],
lab:{t:"Automate a SOC-style task three ways: Bash, Python, PowerShell",where:"~/pitstop-labs/core/f3",
 pred:"Before starting: the log has about 50,000 lines and the intel API allows 5 requests per second. How long should looking up 200 IPs take, at best?",
 setupNote:`<p>Docker Compose (8 GB RAM, about 2 GB disk). Services: <b>workbench</b> (Ubuntu with bash, python3, jq, shellcheck and curl; your scripts live in <code>./work</code>, mounted at <code>/work</code>), <b>pwsh</b> (Microsoft's PowerShell 7 image with the same <code>./work</code> mount), <b>intel</b> (a small reputation API at <code>http://intel.lab:8000</code>: <code>GET /api/v1/ip/IP</code> returns a verdict and score, <code>GET /api/v1/blocklist?page=N</code> is paginated, it needs header <code>X-API-Key</code> (the key is in <code>./work/.env</code>), allows 5 requests per second and returns 429 with Retry-After above that, and fails about 2% of calls with 503 on purpose), and a fresh randomised <b>access.log</b> in <code>./work/data</code>. Open a shell with <code>docker compose exec workbench bash</code> or <code>docker compose exec pwsh pwsh</code>.</p>`,
 setup:`cd ~/pitstop-labs/core/f3 && ./up.sh
docker compose exec workbench bash
cd /work && ls data/`,
 steps:[
 {s:"Bash: write /work/top-ips.sh that prints the top 10 IPs by count of HTTP 401 responses in data/access.log, in the format 'COUNT IP'. It must pass shellcheck with no warnings and exit 1 if the file is unreadable.",ok:"./check.sh runs your script on a new hidden log and the output matches the expected top 10.",h:["Status is field 9 with default awk splitting.","<code>sort | uniq -c | sort -rn | head</code>","Test with a missing file and check <code>echo $?</code>."]},
 {s:"Python: write /work/lookup.py that reads IPs on stdin, looks each up in the intel API with a timeout, retries with backoff on 429 and 5xx, prints 'IP,VERDICT,SCORE' to stdout and failures to stderr, and exits 1 if any lookup finally failed.",ok:"Every input IP appears exactly once, either in the CSV or as a failure; no IP is silently missing.",h:["Read the key from the environment: <code>set -a; . /work/.env; set +a</code>.","Honour the Retry-After header on 429.","Count input lines and output lines to prove nothing was lost."]},
 {s:"Pagination: fetch the full blocklist (all pages) and print how many of your top 401 IPs are on it.",ok:"blocklist-hits.txt lists the IPs that are both in your top 10 and on the blocklist; check.sh confirms the count.",h:["Each page returns a next field; loop until it is null.","Store the blocklist in a Python set for fast membership tests."]},
 {s:"PowerShell: in the pwsh container, write /work/Top-Ips.ps1 that does steps 1 and 2 together using Get-Content, Group-Object and Invoke-RestMethod, and outputs objects with IP, Fails and Verdict properties.",ok:"Top-Ips.ps1 | ConvertTo-Json produces 10 objects whose IPs match the Bash output.",h:["Use <code>-TimeoutSec</code> and <code>-MaximumRetryCount</code> on Invoke-RestMethod.","Wrap properties in strings with <code>$($x.Prop)</code>."]},
 {s:"Automate: make a guarded wrapper /work/daily-report.sh (dry run by default, lock with flock, refuse more than 500 lookups) and run it from a systemd timer or cron entry in the workbench container every 5 minutes. Break the API key on purpose and show where the failure appears.",ok:"The report file updates on schedule, a failed run is visible in the log with a non-zero exit, and ./check.sh shows PASS for every step.",h:["The workbench has cron; <code>*/5 * * * *</code> runs every 5 minutes.","Redirect stdout and stderr to a log file in the cron line.","A second copy started while the first runs should exit with 'already running'."]}
 ],
 accept:["top-ips.sh, lookup.py and Top-Ips.ps1 in ./work, committed to a Git repo, with ./check.sh passing.","A README in ./work that explains how to run each script, its exit codes, and its guard rails.","A short comparison in your own words: which language you would choose for log parsing, API calls and Windows admin, and why."],
 stretch:"Add unit tests for the Python parser with pytest using sample lines (including a malformed one), and a GitHub Actions or local pre-commit hook that runs shellcheck and the tests on every commit.",
 done:"Paste ./check.sh output and your comparison paragraph."},
boss:["Explain what set -euo pipefail does, line by line, and describe a real bug each part prevents.","Your API script gets HTTP 429, then 503, then times out. Describe exactly how a well-written script handles each, and what it reports at the end.","Name four guard rails you would put in a script that removes servers or users, and explain how they would have limited the 2017 S3 incident."]
});
