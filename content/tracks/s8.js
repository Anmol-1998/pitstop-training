/* Lap: Malware and file basics (s8). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s8",track:"sec",name:"Malware and file basics",
goal:"Hash a file, identify its real type, read its strings and imports, run it safely in a sandbox, and recognise Windows persistence (Run keys, scheduled tasks, services) without ever endangering a real machine.",
res:[["Microsoft Sysinternals: Autoruns","https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns"],["Microsoft Sysinternals: Process Monitor","https://learn.microsoft.com/en-us/sysinternals/downloads/procmon"],["YARA documentation","https://yara.readthedocs.io/"],["Mandiant capa (identify capabilities in executables)","https://github.com/mandiant/capa"],["Mandiant FLOSS (deobfuscate strings)","https://github.com/mandiant/flare-floss"],["REMnux: Linux toolkit for malware analysis","https://docs.remnux.org/"],["MITRE ATT&CK T1547.001 Registry Run Keys / Startup Folder","https://attack.mitre.org/techniques/T1547/001/"],["EICAR anti-malware test file","https://www.eicar.org/download-anti-malware-testfile/"],["Videos: basic static malware analysis for SOC analysts","https://www.youtube.com/results?search_query=basic+static+malware+analysis+strings+pe+header+soc"]],
work:"With permission, ask your security team what the process is when someone finds a suspicious file at work: who analyses it, where (internal sandbox? vendor?), and whether staff may upload files to public scanners. Do not analyse any work file yourself unless that process says you may.",
cards:[
{id:"s8c1",hat:"s",t:"What is this file? Hashes, magic bytes and PE basics",
 pred:"A user receives 'invoice.pdf'. Windows shows a PDF icon. Name two ways the file could still be a program, and how you would prove what it really is.",
 basics:`<p>A file's <b>name and icon</b> can lie; its <b>content</b> can't. The first bytes of a file, called <b>magic bytes</b>, reveal its real type: Windows programs start with <code>MZ</code>, PDFs with <code>%PDF</code>, ZIP files (and .docx, .xlsx, .jar) with <code>PK</code>. A <b>hash</b> (MD5, SHA-1, SHA-256) is a fingerprint of the content: the same file always gives the same hash, and any change gives a different one. Hashes are how analysts identify and share files without sending them.</p>`,
 why:`<p>A generic but very common pattern (not a named incident): phishing emails carry files named like <code>invoice.pdf.exe</code>, relying on Windows hiding known extensions so the user sees <code>invoice.pdf</code>; or an ISO, ZIP or shortcut (.lnk) file that contains or launches a script. In 2022, after Microsoft began blocking macros in files downloaded from the internet by default, security vendors widely reported attackers shifting to container files (ISO, ZIP), shortcuts and other formats.</p><p>An analyst who checks the real file type and hash in the first minute knows immediately whether they are dealing with a document, a script, an archive or a program, and can look up the hash without ever opening the file.</p>`,
 how:`<p><b>Common magic bytes</b>:</p>
<table><tbody>
<tr><td><code>4D 5A</code> "MZ"</td><td>Windows executable or DLL (PE format)</td></tr>
<tr><td><code>7F 45 4C 46</code> ".ELF"</td><td>Linux executable</td></tr>
<tr><td><code>25 50 44 46</code> "%PDF"</td><td>PDF</td></tr>
<tr><td><code>50 4B 03 04</code> "PK"</td><td>ZIP, and Office Open XML (.docx/.xlsx), .jar, .apk</td></tr>
<tr><td><code>D0 CF 11 E0</code></td><td>Old Office format (.doc/.xls, OLE), also .msi</td></tr>
<tr><td><code>4C 00 00 00</code></td><td>Windows shortcut (.lnk)</td></tr>
</tbody></table>
<p><b>Hashes</b>: use <b>SHA-256</b> for sharing and lookups. MD5 and SHA-1 have known collision attacks, but you'll still see them in older reports. <b>imphash</b> (hash of a PE's import table) and <b>ssdeep</b> (fuzzy hash) help find <i>similar</i> files when exact hashes differ.</p>
<p><b>PE structure in one paragraph</b>: a DOS header ("MZ") pointing to the PE header ("PE\\0\\0"), which holds the machine type, a <b>compile timestamp</b> (easily faked), and section headers. Typical sections: <code>.text</code> (code), <code>.rdata</code> (read-only data, often the import table), <code>.data</code>, <code>.rsrc</code> (resources such as icons, sometimes hidden payloads). The <b>import table</b> lists Windows functions the program uses: a strong clue to what it does.</p>
<p><b>Signatures</b>: a valid Authenticode signature from a known publisher is a good sign, not proof (3CX in 2023 was signed). An invalid or missing signature on something claiming to be from Microsoft is a red flag.</p>`,
 code:[{t:"Identify a file without running it (Linux analysis box)",src:`f=invoice.pdf.exe
sha256sum "$f"; md5sum "$f"
file "$f"                              # real type from magic bytes
xxd "$f" | head -4                     # first bytes: 4d5a = MZ
exiftool "$f" | grep -E 'File Type|Machine|Time Stamp|Original File|Company|Product'
# PE details with Python's pefile (pip install pefile)
python3 - "$f" <<'EOF'
import pefile, sys, datetime
pe = pefile.PE(sys.argv[1])
print("compiled:", datetime.datetime.utcfromtimestamp(pe.FILE_HEADER.TimeDateStamp), "(can be faked)")
print("imphash:", pe.get_imphash())
for s in pe.sections:
    print(s.Name.rstrip(b"\\0").decode(errors="replace"), hex(s.SizeOfRawData), "entropy %.2f" % s.get_entropy())
EOF`,note:"Run this in the lab's isolated container. Reading a file is safe; executing it is not. Never double-click a sample, even on Linux."}],
 breaks:[
 ["'file' says data or an unknown type","Encrypted, packed, or a custom format","Check entropy (card 2), look at the first bytes by hand, try 7z or binwalk for embedded content"],
 ["Hash differs from the one in the report","Different file version or the file was modified (or re-zipped)","Compare imphash and ssdeep for similarity; hash the inner file, not the archive"],
 ["Analyst trusts the compile timestamp","Timestamps are trivially faked (and set to fixed values by some build tools)","Treat as a weak clue; prefer first-seen dates from your logs and intel sources"],
 ["Signed file assumed safe","Stolen or abused certificates, or a compromised vendor build","Check the signer, the certificate's validity, and behaviour; signature is context, not a verdict"]],
 prod:`<p>Email gateways and EDRs compute hashes and true file types automatically and block risky types (executables, scripts, ISO and LNK attachments) by policy. SOC analysts start every file investigation with type and hash, look the hash up (lap s7), and check EDR prevalence before anything else.</p><p>Trade-off: blocking many file types stops a lot of malware but breaks some business workflows (engineers emailing scripts, finance receiving ZIPs). Teams agree exceptions with owners rather than dropping the policy.</p>`,
 apply:`<p>For each of the lab's six sample files, record SHA-256, the claimed type (from the name), the real type (from magic bytes), and whether they match. Explain the trick used by any file whose name lies.</p>`,
 quiz:[{q:"A file named report.docx starts with bytes 4D 5A. What is it?",o:["A Word document","A Windows executable pretending to be a document","A ZIP archive","A PDF"],a:1,w:"MZ is the PE executable header. A real .docx starts with PK (it is a ZIP container)."},
  {q:"Why share SHA-256 hashes rather than the files themselves?",o:["Hashes are smaller and identify the exact file without spreading the content (or the malware)","Hashes can be run","Files can't be copied","Hashes are encrypted copies"],a:0,w:"A hash identifies a file uniquely and safely; anyone can check if they have the same file."},
  {q:"A malicious file's compile timestamp says 1992. What should you conclude?",o:["It's old malware","Nothing reliable: timestamps are easily faked or set by build tools","It's from Windows 3.1","It's safe"],a:1,w:"The PE timestamp is a writable field and often deliberately wrong."}],
 watch:"file signatures magic bytes pe file format basics malware analysis"},

{id:"s8c2",hat:"s",t:"Static triage: strings, imports, packing and YARA",
 pred:"Without running a program, what clues could you find inside it about what it does and who it talks to?",
 basics:`<p><b>Static analysis</b> means examining a file without running it. Basic static triage, the part a SOC analyst does, looks at: readable <b>strings</b> (URLs, IPs, file paths, registry keys, commands, error messages), <b>imports</b> (Windows functions it uses), signs of <b>packing</b> (compressed or encrypted code that hides everything else), and matches against <b>YARA</b> rules (patterns that identify known families or traits).</p>`,
 why:`<p><b>WannaCry, May 2017.</b> The WannaCry ransomware spread worldwide in hours using an exploit for a Windows SMB flaw (patched by Microsoft in March 2017 as MS17-010), and disrupted many organisations including parts of the UK's National Health Service. A security researcher, Marcus Hutchins, noticed that the malware tried to contact an unregistered domain name; he registered it, and the malware's check found the domain alive and stopped spreading. That domain, a "kill switch", was visible to anyone who looked at the sample's behaviour and strings.</p><p>Not every sample is that generous, but strings and imports often give a first set of indicators (domains, paths, mutex names) within minutes, which feed straight into enrichment and scoping.</p>`,
 how:`<p><b>Strings</b>: <code>strings -n 8</code> shows ASCII sequences of 8+ characters; Windows programs often store text as UTF-16, so also run <code>strings -el</code>. <b>FLOSS</b> (Mandiant) also recovers strings that are built or decoded at runtime. Look for: URLs, IPs, domains, user agents, file paths (<code>AppData</code>, <code>Temp</code>), registry paths (<code>CurrentVersion\\Run</code>), commands (<code>cmd /c</code>, <code>schtasks</code>, <code>vssadmin delete shadows</code>), ransom notes, PDB paths (developer build paths), and odd unique names.</p>
<p><b>Imports that hint at behaviour</b>:</p>
<table><tbody>
<tr><td>URLDownloadToFile, InternetOpenUrl, WinHttpSendRequest</td><td>Network download / C2</td></tr>
<tr><td>RegSetValueEx, CreateService, ITaskService (COM)</td><td>Persistence</td></tr>
<tr><td>VirtualAllocEx, WriteProcessMemory, CreateRemoteThread</td><td>Process injection</td></tr>
<tr><td>CryptEncrypt, BCryptEncrypt plus FindFirstFile/FindNextFile</td><td>Possible file encryption (ransomware)</td></tr>
<tr><td>Only LoadLibrary and GetProcAddress, very few others</td><td>Imports resolved at runtime: often packed or obfuscated</td></tr>
</tbody></table>
<p><b>Packing</b>: packers compress or encrypt the real program and unpack it in memory. Signs: section <b>entropy</b> above about 7.2 (on a 0 to 8 scale), very few imports, section names like <code>UPX0</code>/<code>UPX1</code>, tiny <code>.text</code> with a huge other section. UPX can be unpacked with <code>upx -d</code>; custom packers need a sandbox or a reverse engineer.</p>
<p><b>capa</b> (Mandiant) reads a binary and reports capabilities in plain language ("download file", "create service", "encrypt data using AES"), mapped to ATT&CK. It is the fastest way for a non-reverse-engineer to understand a sample.</p>
<p><b>YARA</b> rules match strings and byte patterns with a condition. SOCs use them to scan files and memory for known families and to hunt for similar samples.</p>`,
 code:[{t:"Static triage in the isolated lab container",src:`f=sample1.exe
strings -n 8 "$f" | grep -iE 'http|\\.com|\\.net|\\\\run|appdata|temp|cmd|powershell|schtasks|\\.pdb' | head -40
strings -n 8 -el "$f" | head -40          # UTF-16LE strings (common on Windows)
floss -q "$f" | head -60                  # also decoded/stack strings
capa "$f"                                 # capabilities with ATT&CK mapping
python3 -c "import pefile,sys; pe=pefile.PE(sys.argv[1]); [print(e.dll.decode(), [i.name.decode() for i in e.imports if i.name][:12]) for e in pe.DIRECTORY_ENTRY_IMPORT]" "$f"
upx -t sample1-packed.exe && upx -d -o sample1-unpacked.exe sample1-packed.exe   # test, then unpack a UPX copy`,note:"capa and FLOSS ship as standalone binaries; the lab container includes the versions it pins."},
 {t:"A YARA rule for the lab sample, and how to run it",src:`rule Pitstop_Lab_Loader
{
  meta:
    author = "your name"
    description = "Pit stop lab sample: fake C2 domain plus Run-key persistence string"
    reference = "lab s8"
  strings:
    $c2  = "pitstop-c2.example" ascii wide nocase
    $run = "Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Run" ascii wide nocase
    $ua  = "PitstopAgent/1.0" ascii wide
  condition:
    uint16(0) == 0x5A4D and filesize < 2MB and 2 of ($c2, $run, $ua)
}
# save as lab.yar, then:
#   yara -s lab.yar samples/          (-s prints which strings matched)
#   yara -r lab.yar /path/to/scan     (recursive)`,note:"uint16(0) == 0x5A4D checks for 'MZ' at offset 0 (little-endian). Requiring 2 of 3 strings keeps the rule from firing on any program that merely mentions the Run key."}],
 breaks:[
 ["strings shows almost nothing useful","Packed or encrypted sample","Check entropy and imports; unpack UPX; otherwise go to a sandbox (card 3)"],
 ["YARA rule matches half the disk","Strings too generic (e.g. only the Run key path)","Combine distinctive strings, require several, check file type and size"],
 ["URL found in strings is blocked company-wide, breaking a vendor","String was a legitimate update URL or certificate revocation URL","Check every candidate IOC with enrichment before blocking; legit URLs (microsoft.com, digicert.com) appear in many binaries"],
 ["capa or FLOSS errors out","Not a PE/ELF, .NET or packed format it can't handle","Check file type first; for .NET use a decompiler (dnSpyEx, ILSpy) in the sandbox"]],
 prod:`<p>SOC analysts do this level of triage to extract IOCs and decide urgency; deeper reverse engineering (disassemblers like Ghidra or IDA) goes to specialist teams or vendors. YARA rules are deployed in EDRs, email gateways and threat-hunting tools; shared rule sets come from vendors and the community (and need testing for false positives).</p><p>Trade-off: static triage is fast and safe but easily defeated by packing and obfuscation. Combine it with sandbox behaviour and EDR telemetry before concluding.</p>`,
 apply:`<p>For sample1.exe and its packed copy: list the interesting strings, the imports grouped by behaviour, entropy per section, and capa's top capabilities. Write a YARA rule that matches both the unpacked sample and the unpacked copy of the packed one, but none of the other lab files.</p>`,
 quiz:[{q:"A PE file has 3 imports (LoadLibraryA, GetProcAddress, VirtualAlloc) and one section with entropy 7.9. What's likely?",o:["A simple, harmless tool","The file is packed or encrypted and resolves its real imports at runtime","A text file","A corrupted download"],a:1,w:"High entropy and a tiny import table are classic packing signs."},
  {q:"Why run strings with -el as well as the default?",o:["It's faster","Windows programs often store text as UTF-16LE, which default ASCII strings misses","To find passwords","-el decrypts strings"],a:1,w:"UTF-16LE text has null bytes between characters, so ASCII-only extraction skips it."},
  {q:"How did the WannaCry kill switch work?",o:["A hidden password","The malware checked an unregistered domain; once it was registered and answered, the malware stopped","Antivirus deleted it","Microsoft patched it remotely"],a:1,w:"Registering the domain the malware checked made it stop spreading in new infections."}],
 watch:"static malware analysis strings floss capa yara tutorial beginner"},

{id:"s8c3",hat:"s",t:"Detonating safely: sandboxes and isolated VMs",
 pred:"You want to see what a suspicious program does when it runs. List everything that must be true about the machine you run it on before you press Enter.",
 basics:`<p><b>Dynamic analysis</b> means running a sample and watching what it does: processes started, files written, registry changes, network connections. It must happen in a <b>sandbox</b>: an isolated, disposable machine (a VM with a snapshot to roll back) that cannot reach your real network. Public online sandboxes (such as ANY.RUN, Hybrid Analysis, Triage) do this for you, but often make results <b>public</b>.</p>`,
 why:`<p>A generic but real risk (not a named incident): an analyst runs a sample in a VM that is bridged to the office network "just to see what it does". The sample is a worm that scans for SMB on the local network and spreads to a file server. The analyst has just become patient zero. Isolation is not optional, and "the VM has antivirus" is not isolation.</p><p>The second common mistake is uploading a sample to a public sandbox. If the file came from a targeted attack, its submission tells the attacker they've been noticed; if it's an internal document, the content becomes visible to other users of the service.</p>`,
 how:`<p><b>Rules for a safe local sandbox</b>:</p>
<ul><li><b>No route to real networks</b>: host-only or internal network, or none at all. No shared folders, no clipboard sharing, no USB passthrough.</li>
<li><b>Fake internet</b>: tools like <b>INetSim</b> (on a second Linux VM) or <b>FakeNet-NG</b> (on the Windows VM) answer DNS and HTTP so the sample reveals the domains and URLs it wants, without reaching them.</li>
<li><b>Snapshot</b> before every run; revert after. Treat the VM as contaminated.</li>
<li><b>Monitoring running before detonation</b>: Sysmon, Process Monitor (filter by process), Process Explorer, Wireshark on the internal network, Regshot (before/after registry and file snapshot).</li>
<li><b>Known samples only</b> for practice: MalwareBazaar provides real samples to researchers (zipped with the password "infected"); this course's lab uses harmless purpose-built samples instead.</li></ul>
<p><b>What to record</b>: process tree, files created (with hashes), registry keys set, scheduled tasks or services created, DNS queries and connections, and anything it deleted (shadow copies, logs).</p>
<p><b>Anti-analysis</b>: some malware checks for VMs (VirtualBox drivers, small disks, no user activity, short uptime) or sleeps for long periods before acting. A sample that "does nothing" in the sandbox is not proven harmless.</p>
<p><b>Public sandboxes</b>: quick and rich, but check visibility settings and your company's policy first. Many free tiers make every submission public.</p>`,
 code:[{t:"Isolate the analysis VM and fake the internet (lab, VirtualBox and INetSim)",src:`# host: put the Windows analysis VM on an internal-only network, no NAT, no shared folders
VBoxManage modifyvm "win-sbx" --nic1 intnet --intnet1 "sbxnet" --cableconnected1 on
VBoxManage sharedfolder remove "win-sbx" --name lab 2>/dev/null
VBoxManage modifyvm "win-sbx" --clipboard-mode disabled --draganddrop disabled
VBoxManage snapshot "win-sbx" take "clean-$(date +%F)"
# a Linux VM on the same 'sbxnet' network runs INetSim as fake DNS/HTTP (10.66.0.1):
#   sudo inetsim --bind-address 10.66.0.1
# in the Windows VM, set DNS to 10.66.0.1 and the gateway to 10.66.0.1, then start Procmon + Wireshark
# after the run: revert
VBoxManage snapshot "win-sbx" restore "clean-$(date +%F)"`,note:"With libvirt or Vagrant the commands differ, but the rules are the same: internal network only, no shared folders, snapshot before, revert after."},
 {t:"Inside the sandbox: capture before and after (PowerShell)",src:`# before running the sample
Get-Process | Select-Object Name, Id, Path | Export-Csv C:\\sbx\\proc-before.csv -NoTypeInformation
Get-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run, HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run | Out-File C:\\sbx\\run-before.txt
Get-ScheduledTask | Select-Object TaskName, TaskPath, State | Export-Csv C:\\sbx\\tasks-before.csv -NoTypeInformation
# run the sample, wait a few minutes, then repeat with -after names and compare
Compare-Object (Import-Csv C:\\sbx\\tasks-before.csv).TaskName (Import-Csv C:\\sbx\\tasks-after.csv).TaskName`,note:"Sysmon and Procmon capture far more, but this before/after diff is a quick sanity check you can explain in an interview."}],
 breaks:[
 ["Sample did nothing in the sandbox","VM detection, needs internet, needs arguments, or long sleep","Run longer; use FakeNet/INetSim; check strings for VM checks; record 'no behaviour observed', not 'benign'"],
 ["Sandbox VM could reach the office network","Bridged or NAT network left on","Internal-only network; verify by pinging a real host from the VM before any run"],
 ["Sample submitted to a public sandbox in a targeted case","Public visibility not considered","Check policy and visibility settings; use a private or local sandbox for sensitive cases"],
 ["Analysis VM reused after detonation","No revert","Always revert to the clean snapshot; consider the VM contaminated"]],
 prod:`<p>Companies run commercial sandboxes (built into email gateways and EDRs) or open-source ones like <b>CAPE</b> locally, so files never leave the network. SOC analysts mostly read sandbox reports rather than detonating by hand; manual detonation is for samples the automatic sandbox couldn't trigger.</p><p>Trade-off: automatic sandboxes are fast and consistent but evaded by anti-analysis tricks; manual analysis is slow but adaptable. Most teams use automatic first and escalate to manual or a vendor.</p>`,
 apply:`<p>In the lab's full mode, detonate sample1.exe in the isolated Windows VM with FakeNet-NG and Procmon running. Record the process tree, the domain it tried to resolve, the file it dropped and the persistence it created. In light mode, do the same from the provided Procmon CSV and FakeNet log.</p>`,
 quiz:[{q:"Which network setting is safe for a malware analysis VM?",o:["Bridged to the office LAN","NAT with internet access","Host-only or internal network with a fake-internet service, and no route out","Same Wi-Fi as your laptop"],a:2,w:"The VM must not reach real networks; fake services let the sample reveal what it wants."},
  {q:"A sample shows no behaviour in the sandbox. What do you write?",o:["Benign","No behaviour observed in this environment; possible VM checks or delayed execution; static findings: ...","Malicious","Sandbox broken"],a:1,w:"Absence of behaviour is not proof of safety. State what you observed and the limits."},
  {q:"Why might uploading a sample from a targeted attack to a public sandbox be a bad idea?",o:["It's slow","Submissions may be public, tipping off the attacker or exposing internal data","Sandboxes delete files","It costs money"],a:1,w:"Attackers monitor public services for their samples; internal content may also leak."}],
 watch:"malware analysis lab setup isolated vm flarevm remnux inetsim fakenet"},

{id:"s8c4",hat:"s",t:"Windows persistence: Run keys, scheduled tasks and services",
 pred:"Malware has run once on a laptop. The user reboots. Name three places in Windows the malware could have written itself so it runs again.",
 basics:`<p><b>Persistence</b> on Windows means making a program start again after a reboot or logon. The most common places are <b>Run keys</b> in the registry, the <b>Startup folder</b>, <b>scheduled tasks</b> and <b>services</b>. Each leaves traces: the setting itself, plus events in Windows logs or Sysmon when it was created. The free Sysinternals tool <b>Autoruns</b> lists nearly every auto-start location in one place.</p>`,
 why:`<p>Registry Run keys and scheduled tasks are among the most frequently reported persistence techniques in public threat reports; MITRE ATT&CK lists hundreds of malware families and groups under T1547.001 (Run keys / Startup folder) and T1053.005 (Scheduled Task). CISA advisories regularly name these exact mechanisms.</p><p>A generic scenario (not a named incident): an EDR alert is closed after the malicious process is killed and the file deleted. Next morning the same alert fires on the same laptop. A scheduled task created on the first day re-downloads the file every logon. Checking persistence before closing would have taken five minutes.</p>`,
 how:`<p><b>Main locations</b> (ATT&CK ID):</p>
<table><tbody>
<tr><td>Run / RunOnce keys [T1547.001]</td><td><code>HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run</code> (this user, no admin needed) and the same under HKLM (all users, admin)</td></tr>
<tr><td>Startup folder [T1547.001]</td><td><code>%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Startup</code> and the all-users ProgramData equivalent</td></tr>
<tr><td>Scheduled task [T1053.005]</td><td>Created with schtasks or the Task Scheduler API; stored under <code>C:\\Windows\\System32\\Tasks</code> and the registry TaskCache</td></tr>
<tr><td>Service [T1543.003]</td><td><code>HKLM\\SYSTEM\\CurrentControlSet\\Services</code>; runs as SYSTEM; needs admin</td></tr>
<tr><td>Others</td><td>WMI event subscriptions [T1546.003], Winlogon Shell/Userinit values, Image File Execution Options, COM hijacking, browser extensions</td></tr>
</tbody></table>
<p><b>Events that record creation</b>:</p>
<table><tbody>
<tr><td>Sysmon 13</td><td>Registry value set (Run keys), with the process that set it</td></tr>
<tr><td>Sysmon 11</td><td>File created (Startup folder, task XML)</td></tr>
<tr><td>Security 4698 / TaskScheduler 106</td><td>Scheduled task created (4698 needs "Other Object Access" auditing)</td></tr>
<tr><td>System 7045 / Security 4697</td><td>Service installed</td></tr>
<tr><td>Sysmon 19, 20, 21</td><td>WMI event filter, consumer, binding</td></tr>
</tbody></table>
<p><b>Judging an entry</b>: is the file signed by a known publisher? Is the path normal (Program Files) or user-writable (AppData, Temp, Public)? Does the command line run a script interpreter with encoded or downloaded content? Was it created at the time of the incident? Is the same entry on other machines (prevalence)?</p>`,
 code:[{t:"List persistence on a Windows machine (read-only, PowerShell)",src:`# Run keys (user and machine)
'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce' |
  ForEach-Object { Get-ItemProperty $_ -ErrorAction SilentlyContinue | Select-Object * -ExcludeProperty PS* | Format-List }
# Startup folders
Get-ChildItem "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\\Startup", "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\StartUp"
# scheduled tasks that are not Microsoft's, with what they run
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\\Microsoft\\*' } |
  Select-Object TaskName, TaskPath, @{n='Run';e={($_.Actions | ForEach-Object { $_.Execute + ' ' + $_.Arguments }) -join '; '}}
# services running from unusual paths
Get-CimInstance Win32_Service | Where-Object { $_.PathName -notmatch 'Windows\\\\System32|Program Files' } |
  Select-Object Name, StartMode, State, PathName`,note:"A quick view. Autoruns covers far more locations and verifies signatures."},
 {t:"Autoruns from the command line, saved as CSV with hashes and signature checks",src:`autorunsc64.exe -accepteula -a * -c -h -s -m > C:\\sbx\\autoruns.csv
# -a *  all entry types     -c  CSV output       -h  file hashes
# -s    verify signatures    -m  hide entries signed by Microsoft
# then sort the CSV by 'Signer' and 'Image Path': unsigned entries in AppData or Temp first`,note:"Run it before and after a detonation and diff the two CSVs: new rows are the sample's persistence."}],
 breaks:[
 ["Malware returns after deleting the file","Scheduled task or Run key re-downloads it","Check all persistence locations (Autoruns) before closing; remove the entry, then the file"],
 ["No 4698 events for a task you can see","'Other Object Access Events' auditing is off","Use the TaskScheduler/Operational log (event 106) or Sysmon 11/13; enable auditing via GPO"],
 ["Hundreds of Autoruns entries, all look scary","No baseline","Hide Microsoft-signed entries (-m), then compare with a clean machine of the same build"],
 ["Persistence found under HKLM but the user isn't an admin","Something ran with elevated rights","Treat as privilege escalation: look for how the attacker got admin, not just the persistence"]],
 prod:`<p>EDRs alert on new persistence automatically (Run-key writes by unusual processes, tasks running encoded PowerShell, services from user paths). SOCs add SIEM rules on 7045, 4698 and Sysmon 13 for the high-risk patterns, and run fleet-wide Autoruns-style inventories (osquery, Velociraptor) to find rare entries across thousands of machines.</p><p>Trade-off: software installers create these entries constantly. Detections focus on unsigned binaries, user-writable paths, script interpreters and rarity, and accept that some legitimate tools will need exclusions.</p>`,
 apply:`<p>In the lab, find every persistence mechanism the sample created (full mode: on the VM with Autoruns before/after; light mode: from the provided Autoruns CSVs and Sysmon events). For each, record location, value, the event that recorded its creation, the ATT&CK ID, and how to remove it.</p>`,
 quiz:[{q:"Which persistence location can a normal (non-admin) user's malware write to?",o:["HKLM\\...\\Run","A new Windows service","HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run","C:\\Windows\\System32\\Tasks with SYSTEM rights"],a:2,w:"HKCU belongs to the current user, so no admin rights are needed. HKLM and services need admin."},
  {q:"Which event records a new service being installed?",o:["4624","7045 in the System log (and 4697 in Security if audited)","4688","1102"],a:1,w:"7045 is written by the Service Control Manager when a service is installed."},
  {q:"An Autoruns entry: unsigned, in C:\\Users\\Public\\, runs powershell -enc ..., created at the incident time. What's your verdict?",o:["Normal software","Highly likely malicious persistence: document it, remove it as part of containment, check other machines","Windows update","Can't say anything"],a:1,w:"Unsigned, user-writable path, encoded script and timing together make a strong case."}],
 watch:"windows persistence run keys scheduled tasks services autoruns detection"}
],
lab:{t:"Triage a suspicious attachment from file to persistence",where:"~/pitstop-labs/sec/s8",
 pred:"Before starting: the lab gives you six files from a 'phishing email'. Guess how many are really executables, and which single check you'll run first on each.",
 setupNote:`<p><b>No real malware is used.</b> All samples are harmless programs built by the lab repo to behave like simple malware (fake C2 domain <code>pitstop-c2.example</code>, a dropped file in AppData, a Run key and a scheduled task), plus the EICAR test file, a UPX-packed copy, a script with an encoded command, and a renamed executable. Your antivirus may still flag some of them by design; the README explains this.</p><p><b>Light (2 GB RAM, Docker):</b> <b>up.sh</b> starts one container, <b>re</b>, with <b>no network at all</b> (<code>network_mode: none</code>), containing file, xxd, binutils strings, exiftool, pefile, FLOSS, capa, YARA and UPX, with the samples mounted read-only at <code>/samples</code> and your output folder at <code>/out</code>. Recorded Procmon, FakeNet-NG, Sysmon and Autoruns before/after exports of the detonation are included for the dynamic and persistence steps.</p><p><b>Full (about 16 GB RAM, 60 GB disk):</b> <b>up.sh --vm</b> also starts a <b>Windows 10/11 Enterprise evaluation</b> VM (<code>win-sbx</code>, Microsoft evaluation image via Vagrant) on an <b>internal-only</b> network with no route to your LAN or the internet, Sysinternals (Autoruns, Procmon, Process Explorer), Sysmon and FakeNet-NG installed, and a clean snapshot taken. The samples are copied in once during provisioning; shared folders and clipboard are then disabled. <b>check.sh</b> verifies the isolation settings (in full mode), and checks your findings.yml (hashes, real types, IOCs, persistence entries) and that your YARA rule matches the two target samples and none of the others.</p>`,
 setup:`cd ~/pitstop-labs/sec/s8 && ./up.sh          # light mode: offline analysis container + recorded detonation data
docker compose exec re bash                     # samples in /samples (read-only), write to /out
# or: cd ~/pitstop-labs/sec/s8 && ./up.sh --vm  # adds the isolated Windows eval sandbox VM (~16 GB RAM)`,
 steps:[
 {s:"Identify all six files: SHA-256, claimed type, real type, and whether the name lies. Look up the hashes in the offline hash list provided (no internet in the container).",ok:"findings.yml lists six hashes and real types; the renamed executable and the EICAR file are identified.",h:["<code>file</code> and <code>xxd | head -2</code>","The EICAR file is a text file that every AV flags by design."]},
 {s:"Static triage of sample1.exe and sample1-packed.exe: strings (ASCII and UTF-16), imports, section entropy, capa. Unpack the UPX copy and compare.",ok:"IOCs (domain, user agent, file path, registry path) and capability list recorded; packed vs unpacked entropy noted.",h:["<code>upx -d -o /out/unpacked.exe /samples/sample1-packed.exe</code> (samples are read-only, so write to /out)","capa gives ATT&CK IDs for the capabilities."]},
 {s:"Decode the encoded command in the script sample without running it, and record what it would do.",ok:"Decoded command and its purpose in findings.yml.",h:["Base64 then UTF-16LE, as in lap s2."]},
 {s:"Dynamic: full mode, revert the snapshot, start Procmon and FakeNet-NG, run sample1.exe, wait 3 minutes, collect, revert. Light mode: read the provided Procmon CSV and FakeNet log. Record process tree, DNS and HTTP requests, files written.",ok:"Behaviour section in findings.yml: domain requested, URL path, user agent, dropped file path and hash.",h:["Filter Procmon by process name sample1.exe and its children.","FakeNet-NG logs every DNS and HTTP request."]},
 {s:"Persistence: diff Autoruns before and after (and Sysmon 11/13, TaskScheduler 106). Then write lab.yar matching sample1.exe and the unpacked copy only. Run ./check.sh.",ok:"./check.sh passes: hashes, types, IOCs, both persistence entries, YARA rule matches exactly the two targets.",h:["Two persistence mechanisms: a Run key and a scheduled task.","Test the rule with <code>yara -s /out/lab.yar /samples /out/unpacked.exe</code>."]}
 ],
 accept:["findings.yml complete: identity, static, decoded script, behaviour, persistence","lab.yar matching exactly the two target files","A one-page analysis report: verdict, IOCs (defanged), ATT&CK IDs, removal steps","./check.sh passing"],
 stretch:"Write a Sigma-style or Wazuh rule that would have alerted on the scheduled task the sample created (task running from AppData), and test it against the recorded Sysmon data. Then read one public malware report from MalwareBazaar or a vendor blog and list which of its findings you now know how to reproduce.",
 done:"Paste the six real file types, the extracted IOCs (defanged), the two persistence entries, and your YARA rule."},
boss:["Explain how you would identify a file's real type and why the name and icon can't be trusted, naming the magic bytes for a PE, a ZIP/Office file and a PDF.","List four signs a Windows executable is packed, and what you would do next if it is.","Describe how to set up a safe sandbox for detonation, and list five persistence locations you'd check afterwards with the event that records each."]
});
