/* Lap: Phishing triage (s9). Security track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"s9",track:"sec",name:"Phishing triage",
goal:"Take a reported email from inbox to verdict: read its headers, check its links and attachment safely, decide, and clean up every copy.",
res:[["RFC 7208: SPF","https://www.rfc-editor.org/rfc/rfc7208"],["RFC 6376: DKIM signatures","https://www.rfc-editor.org/rfc/rfc6376"],["RFC 7489: DMARC","https://www.rfc-editor.org/rfc/rfc7489"],["MITRE ATT&CK T1566: Phishing","https://attack.mitre.org/techniques/T1566/"],["oletools (olevba, oleid) documentation","https://github.com/decalage2/oletools/wiki"],["CISA: avoiding social engineering and phishing attacks","https://www.cisa.gov/news-events/news/avoiding-social-engineering-and-phishing-attacks"],["Microsoft Learn: anti-spoofing and email authentication in Microsoft 365","https://learn.microsoft.com/en-us/defender-office-365/email-authentication-about"],["Videos: phishing email analysis for SOC analysts","https://www.youtube.com/results?search_query=phishing+email+header+analysis+soc+analyst"]],
work:"Ask your IT or security team (with your lead's OK) how a reported phishing email is handled at your company: where the report button sends it, who triages it, and how copies are purged. Then take one phishing or spam email from your own inbox, view its original source, and write the four-line verdict this lap teaches. Do not click anything in it.",
cards:[
{id:"s9c1",hat:"s",t:"Read the headers: who really sent this?",
 pred:"An email shows From: \"IT Helpdesk\" <helpdesk@yourcompany.com>, but the Return-Path is bounce@mail-sender.xyz. Is it spoofed? What one header line would settle it?",
 basics:`<p>Every email has two parts: <b>headers</b> (metadata: who, when, which servers it passed) and the <b>body</b>. The <b>From</b> line you see is just text the sender typed; it proves nothing. The proof is in headers that receiving servers add: <b>Received</b> lines (one per hop) and <b>Authentication-Results</b> (whether SPF, DKIM and DMARC passed). In Gmail it is "Show original"; in Outlook, "View message source" or message details.</p>`,
 why:`<p>Phishing is the most common first step in intrusions, and triaging reported emails is a daily SOC tier 1 task. The analyst's first question is always "who really sent this?", and the headers answer it in about a minute.</p>
<p><b>A real case:</b> in March 2016, John Podesta, chair of Hillary Clinton's campaign, received an email made to look like a Google security alert saying someone had his password, with a shortened link to "change" it. The US indictment of Russian GRU officers (July 2018) describes this spear-phishing campaign. As later reported, a staffer asked IT whether it was real, and the reply called it "legitimate"; the IT staffer later said he meant to write "illegitimate". The headers and the link's real destination were the evidence; the verdict wording mattered just as much.</p>`,
 how:`<p><b>Read Received lines bottom-up.</b> The bottom one is the first hop (closest to the sender); the top one was added by your own server. Only the hops added by servers you trust are reliable: anything below your first trusted server can be forged.</p>
<p><b>Three checks, one line:</b> the receiving server writes them into <code>Authentication-Results</code>.</p>
<table><tbody>
<tr><td><b>SPF</b> (RFC 7208)</td><td>Is the sending server's IP listed in the DNS of the <i>envelope</i> sender (Return-Path) domain?</td><td><code>spf=pass smtp.mailfrom=mail-sender.xyz</code></td></tr>
<tr><td><b>DKIM</b> (RFC 6376)</td><td>Is there a valid cryptographic signature, and for which domain (<code>d=</code>)?</td><td><code>dkim=pass header.d=mail-sender.xyz</code></td></tr>
<tr><td><b>DMARC</b> (RFC 7489)</td><td>Does the <i>visible From</i> domain align with the SPF or DKIM domain that passed?</td><td><code>dmarc=fail header.from=yourcompany.com</code></td></tr>
</tbody></table>
<p>The trick in the prediction: SPF and DKIM can both pass for the attacker's own domain. Only <b>DMARC alignment</b> ties the result to the From domain the user sees. <code>dmarc=fail</code> for your own domain on an inbound email is a strong spoofing signal. A DMARC <code>p=none</code> policy only reports; <code>p=quarantine</code> or <code>p=reject</code> makes receivers act. Since February 2024, Gmail and Yahoo require DMARC from bulk senders.</p>
<p><b>Other tells:</b> <code>Reply-To</code> differs from From (replies go to the attacker), a <code>Message-ID</code> domain unrelated to the sender, a sending IP in an unexpected network (look it up with <code>whois</code>), and a display name that impersonates while the address doesn't match.</p>
<p><b>Lookalike senders pass everything.</b> An attacker who registers <code>yourcompany-support.com</code> and sets up SPF, DKIM and DMARC gets three passes. Authentication proves which domain sent it, not that the domain is honest. Check the domain's age (<code>whois</code> creation date) and whether it belongs to you.</p>`,
 code:[{t:"Pull the headers that matter from a saved .eml",src:`# save the reported mail as an .eml file first (never open it in a mail client with images on)
grep -iE '^(from|to|reply-to|return-path|subject|date|message-id|authentication-results|received-spf|dkim-signature):' sample.eml
# Received chain, first hop last; unfold continuation lines first
python3 -c 'import email,sys; m=email.message_from_file(open(sys.argv[1])); [print(i, " ".join(h.split())) for i,h in enumerate(m.get_all("Received",[]))]' sample.eml
# who owns the sending IP and how old is the From domain?
whois 203.0.113.45 | grep -iE 'orgname|netname|country'
whois yourcompany-support.com | grep -iE 'creation|registrar'
# what does the claimed domain publish?
dig +short TXT yourcompany.com | grep -i spf
dig +short TXT _dmarc.yourcompany.com`,note:"Read Authentication-Results from your own server's header only (the top one). An attacker can paste a fake Authentication-Results lower down."}],
 breaks:[
 ["Email looks internal but came from outside","Display-name spoofing or exact-domain spoofing","<code>dmarc=fail header.from=yourdomain</code>, Received chain enters from an outside IP. Fix: enforce DMARC p=reject on your domain; tag external mail"],
 ["SPF, DKIM, DMARC all pass, still phishing","Lookalike domain the attacker controls","<code>whois</code> shows the domain is days old; not on your list of owned domains. Block the domain; report it to the registrar"],
 ["Legit newsletter fails DMARC","A third-party sender (marketing tool) not set up for your domain","SPF include missing or DKIM <code>d=</code> is the vendor's. Fix the vendor's DKIM/SPF setup, don't weaken DMARC"],
 ["DKIM fails on a forwarded or list mail","Mailing lists and forwarders modify the body or subject","<code>dkim=fail (body hash did not verify)</code> with an <code>ARC-Seal</code> present. Usually benign; check ARC results"],
 ["Analyst trusts a pass that isn't real","Attacker added a fake Authentication-Results lower in the headers","Only the topmost one, stamped by your own gateway hostname, counts"]],
 prod:`<p>Mail gateways (Microsoft Defender for Office 365, Google Workspace, Proofpoint, Mimecast) evaluate these checks automatically and show a verdict, but analysts still read raw headers when the gateway gets it wrong. Most companies tag external email with a banner and publish DMARC at <code>p=reject</code> once all legitimate senders are aligned; getting there usually takes months of reading DMARC aggregate reports.</p>
<p>A good habit: paste headers into a header analyser (Google Admin Toolbox Messageheader, or Microsoft's Message Header Analyzer) to see hop delays and results laid out, but confirm against the raw text.</p>`,
 apply:`<p>Open the lab's Mailpit inbox and pick the three emails tagged "header drill". For each, write: real sending domain, sending IP and owner, SPF/DKIM/DMARC results, Reply-To mismatch yes or no, and a one-line verdict (spoofed, lookalike, or authentic).</p>`,
 quiz:[{q:"An email claims From: ceo@yourcompany.com. Headers show spf=pass smtp.mailfrom=promo-mailer.net, dkim=pass header.d=promo-mailer.net, dmarc=fail header.from=yourcompany.com. What does this mean?",o:["Authentic: SPF and DKIM passed","Spoofed: the passes are for another domain and don't align with the From domain","The mail server is misconfigured, ignore it","DKIM is broken"],a:1,w:"SPF and DKIM passed for promo-mailer.net only. DMARC checks alignment with the visible From domain, and it failed."},
  {q:"Which Received header was added by the first server the email passed through?",o:["The top one","The bottom one","The one with the latest timestamp","There is no way to tell"],a:1,w:"Each server adds its line at the top, so the bottom line is the first hop (and the least trustworthy, as it may be forged)."},
  {q:"A phishing email from paypa1-secure.com passes SPF, DKIM and DMARC. Why?",o:["The checks are broken","The attacker owns that domain and set it up correctly; the checks only prove which domain sent it","PayPal's DMARC is weak","The email was forwarded"],a:1,w:"Authentication proves domain origin, not honesty. Lookalike domains are caught by domain age, brand lists and the user's eye."}],
 watch:"email header analysis spf dkim dmarc explained phishing"},

{id:"s9c2",hat:"s",t:"Check links without clicking them",
 pred:"A link in an email says https://portal.office.com but hovering shows https://bit.ly/3xYz. How would you find out where it really goes without your browser ever visiting it?",
 basics:`<p>The text of a link and its destination are separate. HTML email can show any text over any URL. A <b>URL shortener</b> hides the destination behind a redirect. Analysts <b>defang</b> URLs when writing them down (<code>hxxps://evil[.]com</code>) so nobody clicks them by accident, and inspect them with tools that fetch the page for them, never with their own logged-in browser.</p>`,
 why:`<p>Most phishing today is a link to a fake login page, not an attachment. If the analyst clicks it in their own browser, they may hand over their own session or trigger a drive-by download. If they never check it, they can't tell a real Microsoft notification from a credential trap.</p>
<p><b>A real case of a link that lies to the eye:</b> in April 2017, researcher Xudong Zheng registered <code>xn--80ak6aa92e.com</code>, a domain made of Cyrillic letters. Chrome and Firefox at the time displayed it in the address bar as <code>apple.com</code>. Browsers changed their display rules afterwards, but lookalike characters (<b>homographs</b>) and lookalike spellings (<code>rnicrosoft</code>, <code>paypa1</code>) are still common in phishing.</p>`,
 how:`<p><b>Step 1: extract every URL</b> from the raw HTML body, not from what the mail client renders. Decode quoted-printable or base64 first (Python's <code>email</code> module does it).</p>
<p><b>Step 2: unwrap.</b> Mail gateways rewrite links (Microsoft Safe Links: <code>safelinks.protection.outlook.com/?url=...</code>; Proofpoint: <code>urldefense.com</code>). URL-decode the <code>url=</code> parameter to get the original.</p>
<p><b>Step 3: follow redirects without a browser.</b> <code>curl -sI</code> fetches only headers; the <code>Location:</code> header shows the next hop. Repeat hop by hop. Do this from an isolated analysis machine or lab container, never from a machine with your work sessions. Some kits show a harmless page to anything that doesn't look like a real victim (by IP, user agent or a token in the URL), so an empty result is not proof of safety.</p>
<p><b>Step 4: ask what others know.</b> Look up the domain and URL in reputation services (VirusTotal, URLhaus, urlscan.io search). Searching existing results is safe; <i>submitting</i> a URL to a public scanner can make it public, and if the URL contains a token tied to the victim, the attacker may see the visit. Use private scans for anything that identifies your company or user.</p>
<p><b>Step 5: read the domain like an attacker.</b> The registered domain is the part just before the public suffix: in <code>login.microsoft.com.secure-check.ru</code>, the real domain is <code>secure-check.ru</code>. <code>xn--</code> means punycode (non-Latin characters). Free hosting (pages.dev, web.app, blob storage, forms services) is popular because the parent domain has a good reputation.</p>`,
 code:[{t:"Extract, unwrap, defang and trace URLs safely",src:`# 1) all URLs from the decoded body
python3 - sample.eml <<'EOF'
import email, re, sys, html
from email import policy
m = email.message_from_file(open(sys.argv[1]), policy=policy.default)
for part in m.walk():
    if part.get_content_type() in ("text/html", "text/plain"):
        body = part.get_content()
        for u in sorted(set(re.findall(r'https?://[^\\s"<>]+', html.unescape(body)))):
            print(u)
EOF
# 2) unwrap a Safe Links URL
python3 -c 'import sys,urllib.parse as p; q=p.urlparse(sys.argv[1]).query; print(p.parse_qs(q)["url"][0])' "PASTE_SAFELINKS_URL"
# 3) follow redirects one hop at a time (headers only, from the lab container)
curl -sI -A "Mozilla/5.0" "http://short.lab/3xYz" | grep -iE '^(HTTP|location)'
# 4) defang before pasting into a ticket
echo "https://evil.example.com/login" | sed -e 's/^http/hxxp/' -e 's/\\./[.]/g'
# 5) decode punycode to see what the user saw
python3 -c 'print("xn--80ak6aa92e.com".encode().decode("idna"))'`,note:"The double backslashes are there because this snippet lives inside the app; in your terminal each pair is a single backslash."}],
 breaks:[
 ["Link checker shows a clean page, users still lost passwords","Phish kit cloaking: real page only for victims (geo, user agent, token)","Retry with the full original URL including tokens, from an IP in the victim's country, in a sandbox browser; check the reported user's sign-in logs instead"],
 ["Analyst's own account gets a suspicious sign-in after checking a link","Opened the link in a logged-in work browser","Never do that. Use an isolated VM or a remote browser service; revoke your sessions and report it"],
 ["Domain looks right in the ticket, but isn't","Homograph or typo domain","Decode punycode; compare letter by letter; check <code>whois</code> creation date"],
 ["Submitted the URL to a public scanner; the attacker rotated domains","Public submission tipped them off or exposed a victim token","Prefer searching existing results; use private or unlisted scans"],
 ["Reputation services say 'clean'","Brand-new domain, nobody has reported it yet","Absence of reputation is not evidence of safety. Weigh domain age, hosting, and the page content"]],
 prod:`<p>Gateways rewrite and check links at click time (time-of-click protection), because attackers send a harmless URL and switch the page to malicious hours later. SOCs use sandboxed browsers (urlscan.io private scans, Any.Run, Joe Sandbox, or an internal isolated VM) to view pages, and automate extraction and lookups in a SOAR playbook (Splunk SOAR, Cortex XSOAR, Tines, Shuffle). The analyst's job is the judgment the playbook can't make.</p>
<p>When a user clicked and entered a password, the link analysis is secondary: the response (card 4) starts at once.</p>`,
 apply:`<p>For the lab's "link drill" email: extract every URL, unwrap the rewritten ones, follow the short link hop by hop with <code>curl -sI</code> inside the analyst container, and write each hop defanged in a table with its final domain and its whois creation date.</p>`,
 quiz:[{q:"What is the registered domain in https://account.microsoft.com.verify-login.co/signin?",o:["microsoft.com","account.microsoft.com","verify-login.co","signin"],a:2,w:"Read from the right: the public suffix is .co, the registered domain just before it is verify-login.co. Everything to the left is a subdomain the attacker chose."},
  {q:"Why use curl -sI rather than opening a suspicious short link in your browser?",o:["curl is faster","It fetches only headers, shows the Location of each redirect, runs no scripts and carries none of your sessions","Browsers can't open short links","curl decrypts HTTPS"],a:1,w:"You see the redirect chain without executing the page or exposing your cookies. Do it from an isolated machine anyway."},
  {q:"A URL has a long unique token like ?u=8f3a2c... Why be careful submitting it to a public scanner?",o:["Scanners can't read tokens","The token may identify the victim; a public scan shows the attacker someone is investigating, and others can see the URL","It costs money","It makes the link expire"],a:1,w:"Tokens often map to a specific target. Search existing results first, or use a private scan."}],
 watch:"analyze phishing link safely urlscan defang soc"},

{id:"s9c3",hat:"s",t:"Attachments: macros, archives, ISO and LNK",
 pred:"A user received invoice.zip containing invoice.pdf.lnk. What does a .lnk file do when double-clicked, and why would an attacker zip it?",
 basics:`<p>A malicious attachment wants the user to run code. Classic methods: an Office document with a <b>macro</b> (VBA code), a shortcut file (<b>.lnk</b>) that runs a command, a disk image (<b>.iso</b>, <b>.img</b>) containing a program, an <b>HTML file</b> that builds a download in the browser (HTML smuggling), or a password-protected archive that scanners can't open. Windows marks downloaded files with the <b>Mark of the Web</b> (MotW), which triggers warnings and blocks macros.</p>`,
 why:`<p>Attachment formats follow defences. In February 2022 Microsoft announced that Office would block VBA macros in files from the internet by default, and rolled it out that year. Security vendors, including Proofpoint, reported a sharp drop in macro-based attachments afterwards, and attackers moved to ISO and IMG files (which, until a November 2022 Windows update, didn't pass the Mark of the Web to the files inside), LNK shortcuts, and then OneNote files with embedded scripts in early 2023, until Microsoft blocked dangerous embedded files in OneNote too.</p>
<p>So the analyst can't memorise "bad file types". They need a method: identify the real type, look inside without running it, and look up the hash.</p>`,
 how:`<p><b>1. Identify the real type</b>, not the extension. <code>file</code> reads magic bytes: <code>PK</code> = zip (also .docx/.xlsx), <code>D0 CF 11 E0</code> = old OLE Office (.doc/.xls), <code>%PDF</code>, <code>MZ</code> = Windows executable. Double extensions (<code>invoice.pdf.lnk</code>) rely on Windows hiding the last one.</p>
<p><b>2. Hash it</b> (<code>sha256sum</code>) and search the hash in VirusTotal or MalwareBazaar. Searching a hash reveals nothing; <i>uploading</i> a file shares it with every subscriber, which is a data leak if it's a real customer document.</p>
<p><b>3. Look inside without executing.</b></p>
<table><tbody>
<tr><td>Office docs</td><td><code>oleid</code> flags macros, external links, encryption; <code>olevba</code> extracts and decodes VBA and highlights <code>AutoOpen</code>, <code>Shell</code>, <code>CreateObject</code>, URLs</td></tr>
<tr><td>LNK</td><td>The target and arguments: often <code>cmd.exe /c</code> or <code>powershell -enc ...</code> (base64 of UTF-16 text). Read with <code>exiftool</code> or LnkParse3</td></tr>
<tr><td>ISO/IMG/ZIP</td><td>List contents with <code>7z l</code>; extract in the lab, then analyse each file</td></tr>
<tr><td>PDF</td><td><code>pdfid</code> counts /JavaScript, /OpenAction, /Launch, /URI; most phishing PDFs simply contain a link</td></tr>
<tr><td>HTML</td><td>Read the source: large base64 blobs, <code>atob</code>, Blob downloads, or a form posting a password somewhere</td></tr>
</tbody></table>
<p><b>4. Detonate only in a sandbox</b> if static analysis isn't enough (the sandbox from lap S8). Never on your own machine.</p>
<p>Handle samples safely: keep them zipped with the conventional password <code>infected</code> when moving them, rename extensions (<code>.lnk_</code>), and work in an isolated VM or the lab container with no network.</p>`,
 code:[{t:"Static triage of an attachment (in the lab container, offline)",src:`mkdir -p case && cd case
python3 -c 'import email,sys; from email import policy; m=email.message_from_file(open(sys.argv[1]),policy=policy.default); [open(p.get_filename(),"wb").write(p.get_content()) for p in m.iter_attachments()]' ../sample.eml
ls -la
file *                       # real types by magic bytes
sha256sum *                  # search these hashes, don't upload files
7z l invoice.zip             # what is inside the archive?
7z x -oextracted invoice.zip
exiftool extracted/*.lnk | grep -iE 'target|arguments|working|machine'
oleid report.docm            # macros? external relationships?
olevba --decode report.docm  # the VBA, with suspicious keywords flagged
# decode a powershell -enc blob (UTF-16LE base64)
echo "SQBFAFgA" | base64 -d | iconv -f UTF-16LE -t UTF-8`,note:"Every command here reads the file; none runs it. Keep the container's network off for this step (the lab sets it to none)."}],
 breaks:[
 ["Uploaded a suspicious attachment to VirusTotal; it was a real contract","Uploading shares the file with VirusTotal's paying subscribers","Search hashes first. Agree a policy: only upload clearly malicious, non-sensitive samples"],
 ["Scanner says clean on a password-protected zip","Gateway can't decrypt it; the password is in the email body","Extract it in the sandbox with the password, then scan the contents"],
 ["olevba finds nothing, but the doc still downloads something","Template injection: an external relationship loads a remote template","<code>oleid</code> shows external relationships; unzip the docx and grep <code>word/_rels/*.rels</code> for <code>TargetMode=\"External\"</code>"],
 ["User says 'it was just a PDF'","invoice.pdf.lnk with extensions hidden, PDF icon embedded","<code>file</code> shows MS Windows shortcut; show the user and ask IT to display extensions"],
 ["Same campaign evades hash blocks","Each email carries a slightly changed file (new hash)","Block on behaviour and structure (sender, subject pattern, LNK arguments) not only on hashes"]],
 prod:`<p>Gateways detonate attachments in their own sandboxes (Defender Safe Attachments, Proofpoint TAP) and many companies block risky types outright: .iso, .img, .vhd, .lnk, .js, .hta, .one in zips. That blocklist is a cheap, high-value control. Analysts use VirusTotal, MalwareBazaar, Any.Run or Joe Sandbox, and REMnux (a Linux distro of analysis tools) for static work.</p>
<p>Respect data handling: an attachment may contain personal or client data. Keep samples in a restricted case folder and delete them when the case closes, as your policy says.</p>`,
 apply:`<p>In the lab, extract the three attachments from the "attachment drill" email. For each: real type, SHA-256, what it would do if run (from static analysis only), and the one line of evidence that proves it. One is a benign test macro that only shows a message box: prove that from the VBA.</p>`,
 quiz:[{q:"report.docx is actually a zip file. Which command confirms the real type of any file regardless of its extension?",o:["ls -l","file","cat","chmod"],a:1,w:"file reads magic bytes. .docx, .xlsx and .zip all start with PK because Office Open XML is a zip of XML files."},
  {q:"Why did attackers move from macro documents to ISO and LNK files in 2022?",o:["ISO files are smaller","Microsoft began blocking internet macros by default, and files inside ISOs didn't inherit the Mark of the Web until a late-2022 patch","Macros stopped working in Windows 11","Antivirus can't scan LNK files"],a:1,w:"Attackers follow the path of least resistance; a defence change moves them to the next format."},
  {q:"You have a suspicious attachment from a customer's email thread. What is the safest first lookup?",o:["Upload it to VirusTotal","Search its SHA-256 hash on VirusTotal or MalwareBazaar","Open it in Word with macros disabled","Email it to the vendor"],a:1,w:"A hash search reveals nothing about the file's content. Uploading may share confidential data."}],
 watch:"malicious document analysis olevba lnk iso phishing attachment"},

{id:"s9c4",hat:"s",t:"Decide, contain and close the case",
 pred:"One user reported a phishing email. Before you reply 'thanks, it's phishing', what three questions about the rest of the company must you answer?",
 basics:`<p>Triage ends in a <b>verdict</b>: malicious, suspicious, spam, or legitimate (including authorised phishing simulations). A malicious verdict leads to <b>response</b>: find every copy, remove them, block the sender and links, and check who interacted. The single most important question is: <b>did anyone click, enter a password, or run the attachment?</b></p>`,
 why:`<p>The reported email is rarely the only copy. Campaigns hit dozens or hundreds of mailboxes, and the person who reported it is usually not the one who clicked. A SOC that answers only the reporter leaves the others exposed.</p>
<p><b>A real case of the cost:</b> in August 2015, networking company Ubiquiti disclosed in an SEC filing that it had lost $46.7 million to business email compromise: criminals impersonated employees and requested transfers to overseas accounts held by third parties. It later recovered part of the money. No malware was involved; the fix is process (verify payment changes out of band) and fast detection of lookalike senders.</p>`,
 how:`<p><b>1. Scope:</b> search all mailboxes for the same sender, subject, URL domain or attachment hash. Microsoft 365: Threat Explorer or a content search; Google Workspace: the email log search and security investigation tool. Record how many recipients and which ones.</p>
<p><b>2. Interaction:</b> who clicked? Gateway click logs (Safe Links), proxy or DNS logs for the phishing domain, and sign-in logs for users who visited (a successful sign-in from a new IP or country minutes later is the classic sign). Who ran the attachment? EDR process events on their machines (S4).</p>
<p><b>3. Contain:</b> purge the messages from all mailboxes; block the sender, domain and URLs at the gateway, proxy and DNS; for anyone who entered credentials: reset the password, <b>revoke sessions and refresh tokens</b> (a password reset alone doesn't kill existing sessions in many systems), check for new MFA methods and mailbox rules (forwarding to outside addresses is a common persistence trick); for anyone who ran something: isolate the host and escalate.</p>
<p><b>4. Record and reply:</b> a short ticket with verdict, evidence, scope, actions and the defanged indicators. Thank the reporter in one sentence; reporting is what you want to encourage.</p>
<table><tbody>
<tr><td><b>Verdict</b></td><td>Malicious: credential phishing impersonating Microsoft 365</td></tr>
<tr><td><b>Evidence</b></td><td>dmarc=fail for spoofed domain; link redirects to hxxps://m365-login[.]top (registered 2 days ago); page posts passwords to /post.php</td></tr>
<tr><td><b>Scope</b></td><td>43 recipients; 2 clicked; 1 entered credentials (sign-in from new ASN 6 min later)</td></tr>
<tr><td><b>Actions</b></td><td>Purged 43; blocked domain and URL; reset and revoked sessions for 1 user; removed a new inbox rule; escalated to tier 2 for the mailbox review</td></tr>
</tbody></table>`,
 code:[{t:"Scope a campaign (Microsoft 365 / Exchange Online PowerShell, read-only)",src:`Connect-ExchangeOnline
# who received mail from this sender or with this subject in the last 7 days?
Get-MessageTraceV2 -SenderAddress "billing@m365-login.top" -StartDate (Get-Date).AddDays(-7) -EndDate (Get-Date) |
  Select-Object Received, RecipientAddress, Subject, Status
# any inbox rules that forward or delete, for a user who clicked?
Get-InboxRule -Mailbox user@yourcompany.com |
  Where-Object { $_.ForwardTo -or $_.ForwardAsAttachmentTo -or $_.RedirectTo -or $_.DeleteMessage } |
  Format-List Name, Enabled, ForwardTo, RedirectTo, DeleteMessage`,note:"Get-MessageTraceV2 replaced Get-MessageTrace in Exchange Online; check which your tenant supports. Purging uses a compliance search or Threat Explorer and needs extra roles: escalate if you don't have them."},
 {t:"The same scope in the lab: grep the mail log and proxy log",src:`cd ~/pitstop-labs/sec/s9
# recipients of the campaign (lab mail log, one JSON line per delivery)
jq -r 'select(.from=="billing@m365-login.lab") | .to' logs/maillog.json | sort -u | tee recipients.txt | wc -l
# who visited the phishing domain afterwards? (lab proxy log)
grep -F "m365-login.lab" logs/proxy.log | awk '{print $3}' | sort | uniq -c
# did any of them sign in from a new IP afterwards?
jq -r 'select(.result=="success") | [.time,.user,.ip] | @tsv' logs/signins.json | grep -Ff recipients.txt`,note:"Same three questions, local files: who received it, who clicked, who then signed in from somewhere new."}],
 breaks:[
 ["Password reset, attacker still in the mailbox","Existing sessions and refresh tokens survived the reset","Revoke sessions (Entra: Revoke sessions / revokeSignInSessions); check sign-ins after the revoke"],
 ["Attacker keeps reading mail after cleanup","An inbox rule forwards mail outside, or an OAuth app was granted access","Review inbox rules and enterprise app consents for the user; remove and alert on new ones"],
 ["Purged the reported copy only","Scope was never measured","Search by sender, subject, URL and hash across all mailboxes before closing"],
 ["Closed as phishing, it was the company's own simulation","Didn't check the simulation allowlist","Keep the simulation vendor's domains and headers in the triage notes; verify before purging"],
 ["Same campaign returns tomorrow from a new domain","Blocked only the exact domain","Add detection on stable traits: subject pattern, kit path (/post.php), hosting, attachment structure"]],
 prod:`<p>Most SOCs run phishing triage as a playbook: a "report phish" button sends the email to a shared mailbox or the vendor's portal, a SOAR flow extracts indicators and runs lookups, and the analyst decides. Microsoft 365 Defender's automated investigation can purge similar messages for you; analysts still verify scope and interaction. Mature teams measure time-to-purge and the click-to-report ratio.</p>
<p>Business email compromise is handled with finance: verify any payment or bank-detail change by phone to a known number, never by replying to the email.</p>`,
 apply:`<p>Work the lab's "campaign" case end to end using the mail, proxy and sign-in logs: verdict, recipients, clickers, credential entries, and the actions you'd take. Write it in the four-row format above as <code>verdict.md</code>; the lab check reads it.</p>`,
 quiz:[{q:"A user entered their password on a phishing page an hour ago. You reset the password. What else is essential?",o:["Nothing, the password is changed","Revoke their sessions and refresh tokens, and check for new MFA methods and inbox rules","Delete their mailbox","Block the user's laptop from the internet"],a:1,w:"Stolen sessions and attacker-added persistence survive a password reset."},
  {q:"One person reported a phishing email. What is the first scoping step?",o:["Reply to the reporter","Search all mailboxes for the same sender, subject, URL or hash","Block the reporter's address","Run antivirus on the reporter's PC"],a:1,w:"Campaigns are rarely single emails. Find every copy and every recipient first."},
  {q:"An email from the 'CFO' asks accounts to change a supplier's bank details. Headers look clean. What is the right control?",o:["Reply to the email asking for confirmation","Verify by phone using a number from your own records, not from the email","Check that the email has a signature","Approve it if the amount is small"],a:1,w:"BEC succeeds through trusted channels. Out-of-band verification breaks it regardless of how good the email looks."}],
 watch:"phishing incident response playbook soc purge revoke sessions"}
],
lab:{t:"Triage a phishing campaign from report to cleanup",where:"~/pitstop-labs/sec/s9",
 pred:"Before starting: of the emails in the inbox, how many do you expect to be truly malicious, and which single header will you check first in each?",
 setupNote:`<p>Docker only, about 1 GB RAM, no internet needed. The lab starts three containers on a private network: <b>mailpit</b> (a local inbox with a web UI at http://localhost:8025, pre-loaded with 8 crafted emails: 3 header drills, 1 link drill, 1 attachment drill, 1 campaign email, 1 legitimate newsletter, 1 internal phishing-simulation email), <b>webtrap</b> (a local web server answering for fake lab domains such as short.lab and m365-login.lab, with a redirect chain ending in a harmless fake login page that posts to /post.php), and <b>analyst</b> (Python 3, oletools, exiftool, 7z, jq, whois data for the lab domains, curl; network-less mode for attachment work). All attachments are harmless test files (a VBA macro that only shows a message box, a LNK pointing to notepad.exe, an ISO containing a text file). The logs folder holds a mail log, proxy log and sign-in log for the campaign. Nothing touches real domains.</p>`,
 setup:`cd ~/pitstop-labs/sec/s9 && ./up.sh
# inbox:   http://localhost:8025   (download each message as .eml from the UI, or use ./export-eml.sh)
# analyst: docker compose exec analyst bash`,
 steps:[
 {s:"Header drills: for each of the three 'header drill' emails, record sending IP and owner, SPF, DKIM and DMARC results with the domains they apply to, Reply-To mismatch, and a verdict.",ok:"A table of three rows; one spoofed (dmarc=fail on the claimed domain), one lookalike (all pass, domain created recently), one authentic.",h:["Use the grep from card 1 on each exported .eml.","Compare <code>header.from</code> with <code>smtp.mailfrom</code> and <code>header.d</code>.","<code>whois</code> inside the analyst container answers for the lab domains."]},
 {s:"Link drill: extract every URL, unwrap the rewritten one, follow the short link hop by hop with curl -sI from the analyst container, and write each hop defanged.",ok:"A hop table from short.lab to the final fake login page, with the final registered domain and what the page's form posts to.",h:["The rewritten link uses a url= parameter; decode it.","Stop at the first 200 response and fetch its HTML with curl -s to read the form action."]},
 {s:"Attachment drill: with the analyst container's network off (./offline.sh), extract the three attachments and identify each by type, SHA-256 and static behaviour.",ok:"Three rows: macro doc (prove it only calls MsgBox), LNK (target and arguments), ISO (contents listed). Hashes match ./hashes.expected.",h:["<code>olevba --decode</code> for the doc.","<code>exiftool</code> on the LNK shows Target and Arguments.","<code>7z l</code> lists the ISO."]},
 {s:"Classify all 8 emails: malicious, suspicious, spam, legitimate, or authorised simulation. Explain each in one line.",ok:"All 8 classified; the newsletter is legitimate despite a DKIM quirk; the simulation email is recognised from its header and the allowlist in notes/simulation.txt.",h:["A forwarded newsletter may fail DKIM but carry ARC results.","Check notes/simulation.txt before calling anything malicious."]},
 {s:"Campaign response: using logs/, find all recipients, who clicked, and who signed in from a new IP afterwards. Write verdict.md in the four-row format (verdict, evidence, scope, actions).",ok:"verdict.md names the right recipient count, the clickers and the one compromised user, with containment steps including session revocation and an inbox-rule check. ./check.sh passes.",h:["Card 4's lab commands do most of it.","A new IP is one that user never used before the campaign time.","The check reads counts and usernames from verdict.md."]}
 ],
 accept:["A triage table for all 8 emails with one line of evidence each.","verdict.md for the campaign, readable by a manager in under a minute.","A reusable phishing triage checklist in your own words (headers, links, attachments, scope, contain), committed to your portfolio repo."],
 stretch:"Write a small Python script that takes an .eml and prints the header summary, all unwrapped and defanged URLs, and attachment hashes. Run it on all 8 emails. Then add a Sigma-style idea (S12) for detecting the campaign's sign-in pattern.",
 done:"Paste your 8-email table, your verdict.md, and the output of ./check.sh."},
boss:["From memory: explain SPF, DKIM and DMARC in one sentence each, and why an email can pass SPF and DKIM yet fail DMARC.","Describe how you would find out where a shortened link leads without visiting it in your browser, and two reasons a 'clean' result can still be wrong.","A user entered their password on a phishing page. List, in order, every action you'd take in the first 30 minutes and why each matters."]
});
