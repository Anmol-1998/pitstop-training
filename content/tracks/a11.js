/* Lap: Mail and DNS administration (a11). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a11",track:"sys",name:"Mail and DNS administration",
goal:"Run DNS zones safely, publish MX, SPF, DKIM and DMARC records, and work out why an email bounced or landed in spam.",
res:[["RFC 7208: Sender Policy Framework (SPF)","https://www.rfc-editor.org/rfc/rfc7208"],["RFC 6376: DomainKeys Identified Mail (DKIM)","https://www.rfc-editor.org/rfc/rfc6376"],["RFC 7489: DMARC","https://www.rfc-editor.org/rfc/rfc7489"],["Google: Email sender guidelines","https://support.google.com/mail/answer/81126"],["BIND 9 Administrator Reference Manual","https://bind9.readthedocs.io/"],["Julia Evans: How DNS works (zine site)","https://messwithdns.net/"],["Videos: SPF DKIM DMARC explained","https://www.youtube.com/results?search_query=spf+dkim+dmarc+explained"]],
work:"With your lead's OK, look up your company's public mail records read-only: dig MX, the SPF TXT record, the _dmarc TXT record, and one DKIM selector from a real email's headers. Write down the DMARC policy and every service SPF allows to send. Do not change any record.",
cards:[
{id:"a11c1",hat:"p",t:"DNS zones, records and TTLs",
 pred:"You change the IP of www.example.com at 10:00. One user still reaches the old server at 13:00. Give two reasons why.",
 basics:`<p><b>DNS</b> turns names into data: <code>www.example.com</code> into an IP address, <code>example.com</code> into the mail servers that accept its email. A <b>zone</b> is the set of records a DNS server is <b>authoritative</b> for (the official answer). <b>Resolvers</b> (your ISP's, 1.1.1.1, 8.8.8.8, the company's) look answers up and <b>cache</b> them for the record's <b>TTL</b> (time to live, in seconds).</p>`,
 why:`<p>Every service a sysadmin runs depends on DNS, and DNS changes are among the riskiest routine changes because their effects are cached across the internet. A bad record can take a site or all company email offline for hours, and you can't recall a cached answer.</p>
<p><b>A real case:</b> on 30 September 2021 Slack enabled <b>DNSSEC</b> (signed DNS) for slack.com. A problem in the rollout caused some resolvers that validate DNSSEC to fail to resolve slack.com, and some users could not reach Slack for hours while cached failures expired. Slack published a detailed engineering write-up afterwards. The general lessons: test DNS changes against several public resolvers, lower TTLs before risky changes, and have a tested rollback.</p>`,
 how:`<p><b>Record types:</b> <code>A</code> (IPv4), <code>AAAA</code> (IPv6), <code>CNAME</code> (alias to another name; not allowed at the zone apex), <code>MX</code> (mail servers with a preference, lower first), <code>TXT</code> (text: SPF, DMARC, verification tokens), <code>NS</code> (which servers are authoritative), <code>SOA</code> (zone serial and timers), <code>PTR</code> (reverse: IP to name), <code>CAA</code> (which certificate authorities may issue for the domain).</p>
<p><b>Delegation:</b> the parent zone (.com) holds NS records pointing at your nameservers. <code>dig +trace</code> follows the chain from the root.</p>
<p><b>TTL planning:</b> a record with TTL 86400 can be cached for a day. Before a migration, lower the TTL to 300 at least one old-TTL period in advance, make the change, confirm, then raise it again. Negative answers (NXDOMAIN) are cached too, for the SOA minimum/negative TTL.</p>
<p><b>Serial numbers:</b> secondaries copy the zone from the primary when the SOA serial increases (zone transfer, AXFR/IXFR). Forget to bump it and secondaries keep the old data. Convention: <code>YYYYMMDDnn</code>.</p>`,
 code:[{t:"Query DNS like an admin",src:`dig example.com A +short
dig example.com MX +noall +answer          # answer only, with TTLs
dig @ns1.example.com example.com SOA        # ask the authoritative server directly
dig +trace www.example.com                  # follow delegation from the root
dig -x 203.0.113.10 +short                  # reverse lookup (PTR)
for r in 1.1.1.1 8.8.8.8 9.9.9.9; do echo -n "$r: "; dig @$r www.example.com +short; done   # compare resolvers`,note:"The TTL shown by a resolver counts down: it tells you how long that resolver will keep its cached copy."},
 {t:"A small BIND zone file",src:`$TTL 3600
@   IN SOA ns1.lab.test. hostmaster.lab.test. (
        2026122301 ; serial YYYYMMDDnn, bump on every change
        3600       ; refresh: secondaries check every hour
        900        ; retry
        1209600    ; expire: secondaries stop answering after 14 days without the primary
        300 )      ; negative-answer TTL
    IN NS   ns1.lab.test.
    IN MX   10 mail.lab.test.
ns1  IN A   172.30.0.10
mail IN A   172.30.0.20
www  IN A   172.30.0.30
@    IN TXT "v=spf1 ip4:172.30.0.20 -all"

# check before reloading:
# named-checkzone lab.test /etc/bind/db.lab.test && rndc reload lab.test`,note:"named-checkzone catches syntax errors and missing dots before you publish. A name without a trailing dot gets the zone name appended: 'mail.lab.test' without the dot becomes mail.lab.test.lab.test."}],
 breaks:[
 ["Change works for you, not for others","Resolvers still cache the old record until the TTL expires","<code>dig @8.8.8.8 name</code> shows the remaining TTL; wait, or lower TTLs in advance next time"],
 ["Secondary serves old data","SOA serial not increased","Compare serials with <code>dig @each-ns SOA</code>; bump and reload"],
 ["Records resolve to name.zone.zone","Missing trailing dot in the zone file","<code>named-checkzone</code>; add the dot"],
 ["SERVFAIL on validating resolvers only","Broken DNSSEC (expired signatures or DS mismatch)","<code>dig +dnssec</code>; DNSViz or <code>delv</code>; fix signing or remove the DS at the registrar carefully"],
 ["CNAME at apex rejected","CNAME can't coexist with SOA/NS at the zone apex","Use an A record, or your provider's ALIAS/ANAME feature"]],
 prod:`<p>Most companies host public DNS at a provider (Cloudflare, Route 53, Azure DNS) and manage records as code (Terraform, OctoDNS) with review, while internal DNS often lives in Active Directory. Teams keep a DNS change checklist: lower TTL, change, verify from several resolvers, monitor, raise TTL. Registrar accounts get MFA and a registrar lock, because a hijacked registrar account means a hijacked domain.</p>`,
 apply:`<p>Plan a website move from 203.0.113.10 to 203.0.113.20 for a record with TTL 86400: write the timeline (when you lower TTL, when you switch, how you verify, when you raise it again, when the old server can be turned off).</p>`,
 quiz:[{q:"A record has TTL 86400 and you change it now. What is the worst-case time some users see the old answer?",o:["5 minutes","About an hour","About a day","Forever"],a:2,w:"Resolvers may keep the cached copy for the full TTL, 86400 seconds."},
  {q:"Secondaries still serve yesterday's zone after your edit. Most likely?",o:["TTL too long","SOA serial not increased","DNSSEC","Firewall on port 80"],a:1,w:"Secondaries transfer only when the serial increases."},
  {q:"In a zone file for lab.test, you write 'mail.lab.test' (no trailing dot) as an MX target. What does it become?",o:["mail.lab.test.","mail.lab.test.lab.test.","An error always","mail."],a:1,w:"Names without a trailing dot are relative, so the zone origin is appended."}],
 watch:"dns records explained ttl zone file soa serial bind"},

{id:"a11c2",hat:"p",t:"How email is delivered: MX, SMTP and bounces",
 pred:"A customer says your invoice email never arrived. Your mail server log says 'status=sent (250 OK)'. What does that prove, and what doesn't it prove?",
 basics:`<p>Email moves between servers with <b>SMTP</b>. Your mail server (an <b>MTA</b>, such as Postfix or Exchange) looks up the recipient domain's <b>MX</b> records, connects to the lowest-preference server on port 25, and hands the message over. A <b>bounce</b> (non-delivery report) is the reply when delivery fails, with a status code that says why.</p>`,
 why:`<p>"My email didn't arrive" is one of the most common tickets. The answer is almost always in the logs and headers, and reading them is a core sysadmin skill even when mail is hosted by Microsoft 365 or Google, because their message trace tools show the same SMTP conversation.</p>
<p><b>A real case:</b> in October 2023 Google and Yahoo announced that from <b>February 2024</b> anyone sending bulk mail to their users (Google defines bulk as close to 5,000 or more messages a day to Gmail) must authenticate with SPF and DKIM, publish a DMARC record, offer one-click unsubscribe and keep spam complaints low. All senders need at least SPF or DKIM. Companies whose records were missing or wrong saw their mail rejected or sent to spam. Mail authentication went from "nice to have" to required.</p>`,
 how:`<p><b>The SMTP conversation:</b> connect to MX on port 25; <code>EHLO</code>; <code>STARTTLS</code>; <code>MAIL FROM</code> (the envelope sender, where bounces go); <code>RCPT TO</code>; <code>DATA</code>; the receiver answers with a code. Clients submit mail to their own server on port 587 with authentication; port 25 is server to server.</p>
<p><b>Reply codes:</b> <b>2xx</b> accepted. <b>4xx</b> temporary: the sender retries (usually for up to 5 days); greylisting and rate limits look like this. <b>5xx</b> permanent: bounce now. Enhanced codes add detail: <code>5.1.1</code> no such user, <code>5.7.1</code> rejected by policy (spam, SPF/DMARC), <code>4.2.2</code> mailbox full.</p>
<p><b>250 OK is not "delivered to the inbox".</b> It means the next server accepted responsibility. It may still filter the message to spam or quarantine.</p>
<p><b>Reputation:</b> receivers judge the sending IP and domain: reverse DNS (PTR) matching the HELO name, listing on blocklists (Spamhaus), complaint rates, and authentication results.</p>`,
 code:[{t:"Talk SMTP and test delivery",src:`dig lab.test MX +short                          # where should mail go?
swaks --to user@lab.test --from it@lab.test --server mail.lab.test --port 25   # send a test, shows every SMTP step
swaks --to user@lab.test --server mail.lab.test --port 587 --tls --auth-user it --auth-password 'secret'
openssl s_client -starttls smtp -connect mail.lab.test:25 -crlf -quiet    # check TLS by hand
dig -x 172.30.0.20 +short                       # PTR for the sending IP should match its HELO name`,note:"swaks (Swiss Army Knife for SMTP) prints the whole conversation, which is exactly what you need to see where a rejection happens."},
 {t:"Read Postfix logs and the queue",src:`journalctl -u postfix --since "-1 hour" | grep -E 'status=(sent|deferred|bounced)'
grep 'to=<customer@example.com>' /var/log/mail.log | tail -5    # one recipient's history
postqueue -p          # what is waiting in the queue and why (deferred reason)
postqueue -f          # retry now
postcat -q QUEUEID    # show one queued message`,note:"Each log line carries a queue ID. Grep for it to follow one message through every step: received, cleanup, delivery attempt, result."}],
 breaks:[
 ["550 5.1.1 User unknown","Wrong address or mailbox deleted","Confirm the address; for your own domain check the mailbox exists"],
 ["550 5.7.1 or 5.7.26 rejected","Receiver's policy: failed SPF/DKIM/DMARC, blocklisted IP, or content","Read the full bounce text; check authentication results and blocklists (Spamhaus lookup)"],
 ["Mail stuck as 'deferred' for hours","4xx temporary errors: greylisting, rate limits, receiver down, DNS failure","<code>postqueue -p</code> shows the reason; it retries; fix DNS or reputation if it persists"],
 ["Accepted (250) but recipient never sees it","Filtered to spam or quarantine at the receiver","Ask the recipient to check spam; review headers' Authentication-Results; fix SPF/DKIM/DMARC"],
 ["Outbound mail to port 25 times out","Cloud and home ISPs often block outbound port 25","<code>nc -vz mx.example.com 25</code>; use a relay or the provider's mail service"]],
 prod:`<p>Few companies run their own internet-facing mail servers now; most use Microsoft 365 or Google Workspace, plus a transactional sender (Amazon SES, SendGrid, Postmark) for app email. The admin's job shifts to DNS records, connectors, message trace, quarantine review and reputation. Message trace in Exchange Online and the email log search in Google Workspace show the same SMTP results you would read in Postfix logs.</p>`,
 apply:`<p>In the lab, send four messages with swaks: one that is delivered, one to an unknown user, one that is greylisted or deferred, and one rejected by policy. For each, record the SMTP code, the enhanced code, and the log line that proves it.</p>`,
 quiz:[{q:"Your server log shows 'status=sent (250 2.0.0 OK)' but the customer can't find the email. What does 250 prove?",o:["It is in the inbox","The receiving server accepted it; it may still have gone to spam","It was read","Nothing"],a:1,w:"250 means accepted for delivery; filtering happens after."},
  {q:"A 4xx reply to RCPT TO means?",o:["Permanent failure, bounce now","Temporary failure; the sender should retry later","Success","Authentication needed"],a:1,w:"4xx is temporary (greylisting, rate limits); senders retry for days."},
  {q:"Which port do users' mail clients normally use to submit outgoing mail with a password?",o:["25","110","587","143"],a:2,w:"587 is submission with authentication; 25 is for server-to-server relay."}],
 watch:"how email works smtp mx records bounce codes explained"},

{id:"a11c3",hat:"s",t:"SPF, DKIM and DMARC",
 pred:"Someone sends email that claims to be from ceo@yourcompany.com, from a server you don't own. Which record lets the receiver detect that, and which one tells it to reject?",
 basics:`<p>Plain SMTP lets anyone claim any sender address. Three DNS-based checks fix that. <b>SPF</b> lists which servers may send mail for your domain. <b>DKIM</b> adds a cryptographic signature to each message, checked against a public key in your DNS. <b>DMARC</b> ties them to the visible From address and tells receivers what to do when checks fail (nothing, spam folder, or reject), and where to send reports.</p>`,
 why:`<p>Spoofed email from a company's own domain drives invoice fraud and phishing. Without DMARC at enforcement, anyone can send mail that looks like it came from your CEO. With it, major receivers reject the forgery. Since February 2024, Google and Yahoo require these records from bulk senders (card 2), so getting them wrong also blocks legitimate mail.</p>`,
 how:`<p><b>SPF</b> (TXT at the domain): <code>v=spf1 ip4:203.0.113.20 include:spf.protection.outlook.com -all</code>. Checks the <i>envelope</i> sender (MAIL FROM). <code>-all</code> fails everything else; <code>~all</code> soft-fails. Limit: at most <b>10 DNS lookups</b> (each include, a, mx counts), or SPF returns permerror. Breaks on forwarding, because the forwarder's IP isn't listed.</p>
<p><b>DKIM</b> (TXT at <code>selector._domainkey.domain</code>): the sending server signs chosen headers and the body with a private key; the receiver fetches the public key by selector and verifies. Survives forwarding if the message isn't modified. Use 2048-bit keys and rotate them.</p>
<p><b>DMARC</b> (TXT at <code>_dmarc.domain</code>): <code>v=DMARC1; p=none; rua=mailto:dmarc@example.com</code>. Passes if SPF <i>or</i> DKIM passes <b>and aligns</b> with the From domain. Roll out <code>p=none</code> (monitor reports for weeks, find every legitimate sender), then <code>p=quarantine</code>, then <code>p=reject</code>.</p>
<p><b>Read the result</b> in the received message's <code>Authentication-Results</code> header: <code>spf=pass</code>, <code>dkim=pass</code>, <code>dmarc=pass</code>.</p>`,
 code:[{t:"Check a domain's mail authentication records",src:`D=example.com
dig $D TXT +short | grep spf1                 # SPF
dig _dmarc.$D TXT +short                      # DMARC policy
dig selector1._domainkey.$D TXT +short        # DKIM public key (selector from a real message's DKIM-Signature s= tag)
# Count SPF lookups by expanding includes (rough check):
dig $D TXT +short | grep -o 'include:[^ "]*'`,note:"Find the DKIM selector in a real email's DKIM-Signature header: s=selector1 d=example.com."},
 {t:"Sign outbound mail with OpenDKIM (lab)",src:`opendkim-genkey -b 2048 -d lab.test -s mail2026 -D /etc/opendkim/keys/lab.test/
cat /etc/opendkim/keys/lab.test/mail2026.txt   # publish this as mail2026._domainkey.lab.test TXT
# /etc/opendkim.conf (key lines)
#   Domain     lab.test
#   Selector   mail2026
#   KeyFile    /etc/opendkim/keys/lab.test/mail2026.private
#   Socket     inet:8891@localhost
# /etc/postfix/main.cf
#   smtpd_milters = inet:localhost:8891
#   non_smtpd_milters = inet:localhost:8891
opendkim-testkey -d lab.test -s mail2026 -vvv  # verifies DNS matches the key`,note:"Selectors let you rotate keys: publish mail2027, switch signing, and remove mail2026 later."}],
 breaks:[
 ["SPF permerror","More than 10 DNS lookups, or two SPF records","Merge into one record; flatten includes or remove unused services"],
 ["DMARC fails though SPF passes","SPF passed for a different domain than the From (no alignment), e.g. a mailing service's bounce domain","Set up DKIM signing with your domain at that service, or a custom return-path"],
 ["DKIM fails after a mailing list","List modified the subject or body","Expected; ARC helps receivers; DMARC passes if aligned SPF or another signature passes"],
 ["Legitimate mail rejected after p=reject","A sender (CRM, ticketing tool) wasn't authorised","Should have been found in p=none reports; add it to SPF or enable DKIM there"]],
 prod:`<p>Teams roll DMARC out over weeks to months with a report analyser (dmarcian, Valimail, Postmark's free reports, or parsedmarc for self-hosting), inventory every service sending as the domain, and reach <code>p=reject</code>. Parked domains that never send mail get <code>v=spf1 -all</code> and <code>p=reject</code> so they can't be spoofed. Microsoft 365 and Google Workspace each have a DKIM enable step that admins often forget.</p>`,
 apply:`<p>For the lab domain, write the SPF, DKIM and DMARC records, send a message, and paste the Authentication-Results header showing all three pass. Then send a spoofed message from an unlisted container and show the receiver's verdict under p=none and p=reject.</p>`,
 quiz:[{q:"Which record tells receivers to reject mail that fails authentication?",o:["SPF","DKIM","DMARC","MX"],a:2,w:"DMARC carries the policy (none, quarantine, reject) and reporting address."},
  {q:"SPF passes, DKIM is absent, and DMARC fails. Why?",o:["DMARC needs both","SPF passed for a domain that doesn't align with the From address","DNS outage","The message is too big"],a:1,w:"DMARC needs SPF or DKIM to pass for a domain aligned with the visible From."},
  {q:"Why start DMARC at p=none?",o:["It is more secure","To collect reports and find every legitimate sender before enforcing","Receivers ignore reject","It is required forever"],a:1,w:"Monitoring first avoids blocking your own legitimate services."}],
 watch:"spf dkim dmarc explained alignment rollout p=none p=reject"},

{id:"a11c4",hat:"p",t:"Diagnose a bounced or spam-filtered email",
 pred:"A partner says your emails go to their spam folder since Monday. What do you ask them for, and what do you check on your side first?",
 basics:`<p>Every delivered email carries <b>headers</b>: a record of each server it passed through (<code>Received</code> lines, newest at the top), the authentication results, and spam scores added by filters. A <b>bounce</b> message quotes the rejecting server's reply. These two are your evidence.</p>`,
 why:`<p>Mail problems are rarely random. They come from a few causes: an address error, a missing or broken record, a new sending service nobody authorised, a blocklisted IP, or content that looks like spam. A methodical check finds which one in minutes, and the same method works on Postfix, Exchange Online and Gmail.</p>
<p><b>A generic scenario (not a specific incident):</b> marketing starts sending through a new newsletter service on Monday. SPF doesn't include it and it doesn't sign with the company's DKIM key, so DMARC fails at <code>p=quarantine</code> and receivers deliver to spam. The headers show <code>dmarc=fail</code> within seconds of reading them.</p>`,
 how:`<p><b>Method:</b></p>
<table><tbody>
<tr><td>1. Get evidence</td><td>The full bounce text, or full headers of a message that reached spam (Gmail: Show original; Outlook: View message source)</td></tr>
<tr><td>2. Path</td><td>Read <code>Received</code> lines bottom-up: which server sent it, which IP, delays between hops</td></tr>
<tr><td>3. Authentication</td><td><code>Authentication-Results</code>: spf, dkim, dmarc pass or fail, and for which domain</td></tr>
<tr><td>4. Reputation</td><td>Sending IP on blocklists? PTR record present and matching? Google Postmaster Tools and Microsoft SNDS show reputation for your domain or IP</td></tr>
<tr><td>5. Content and volume</td><td>Spam score headers (X-Spam-Status from SpamAssassin, X-Rspamd-Score); sudden volume jumps; link shorteners</td></tr>
<tr><td>6. Your logs</td><td>Queue ID, status, the receiving server's exact reply</td></tr>
</tbody></table>
<p><b>Spam filters</b> such as rspamd and SpamAssassin add points for each rule (failed DMARC, missing PTR, suspicious URLs) and act at thresholds (for example add a header at 6, reject at 15). Their headers list which rules fired.</p>`,
 code:[{t:"Read headers from the command line",src:`# Save the raw message as msg.eml (Show original / View source), then:
grep -iE '^(Received|Authentication-Results|DKIM-Signature|Return-Path|From|X-Spam|X-Rspamd)' msg.eml
# Received lines bottom-up (oldest hop first):
awk '/^Received:/{p=1} p&&/^[A-Za-z-]+:/&&!/^Received:/{p=0} p' msg.eml | tac
# Is the sending IP blocklisted? Reverse the octets and query a DNSBL (example IP 203.0.113.20):
dig +short 20.113.0.203.zen.spamhaus.org     # empty = not listed; 127.0.0.x = listed`,note:"Spamhaus restricts queries through big public resolvers, so a DNSBL check via 8.8.8.8 can return an error code instead of a real answer. Use your own resolver or Spamhaus's lookup page."},
 {t:"Ask rspamd why it scored a message (lab)",src:`rspamc symbols < msg.eml      # every rule that fired and its score
rspamc stat                   # totals: ham, spam, actions taken
journalctl -u rspamd --since "-1 hour" | grep -E 'reject|add header' | tail`,note:"The symbol list is the filter's explanation. DMARC_POLICY_QUARANTINE, R_SPF_FAIL and similar names tell you exactly which check failed."}],
 breaks:[
 ["Bounce says 'SPF fail' for your own server","Server's IP missing from SPF, or SPF record has a typo","<code>dig TXT</code> your domain; compare with the sending IP from the bounce; fix and wait for TTL"],
 ["Partner's spam folder, others fine","Partner's filter rules or their allow lists","Ask for full headers; compare spam score headers and rules that fired"],
 ["All receivers suddenly reject","IP blocklisted (compromised account sending spam?)","Check outbound queue volume; DNSBL lookup; stop the source, then request delisting"],
 ["Long delay between hops in Received lines","Queueing: greylisting, rate limits, or a slow filter","Compare timestamps between hops; check that server's queue"]],
 prod:`<p>In Microsoft 365, admins use message trace, the quarantine portal and the Authentication-Results headers; in Google Workspace, the email log search. Teams monitor DMARC reports and Postmaster Tools, alert on outbound volume spikes (often the first sign of a compromised account), and keep transactional and marketing mail on separate domains or subdomains so one doesn't damage the other's reputation.</p>`,
 apply:`<p>Write a one-page "email not delivered" runbook using the six-step method, with the exact header names and commands. Test it on two lab messages: one that failed DMARC and one that rspamd marked as spam for content.</p>`,
 quiz:[{q:"In a message's headers, which Received line is the earliest hop?",o:["The top one","The bottom one","The longest one","Any; order is random"],a:1,w:"Each server adds its line at the top, so the bottom one is the first hop."},
  {q:"Authentication-Results shows spf=pass, dkim=fail, dmarc=fail. SPF passed for bounces.newsletter-vendor.com; From is news@yourco.com. What fixes it?",o:["Add -all","Make the vendor sign with DKIM for yourco.com (or use an aligned return-path)","Raise the TTL","Change the MX"],a:1,w:"DMARC needs an aligned pass; vendor-domain SPF doesn't align with yourco.com."},
  {q:"Every receiver suddenly rejects your mail and your queue has 50,000 messages. First suspicion?",o:["DNS TTL","A compromised account or script sending spam, getting the IP blocklisted","Disk full","Expired certificate"],a:1,w:"Volume spikes plus mass rejection point to abuse and blocklisting; stop the source first."}],
 watch:"read email headers received authentication-results troubleshoot spam"}
],
lab:{t:"Run a domain's DNS and mail, then break delivery",where:"~/pitstop-labs/sys/a11",
 pred:"Before starting: if SPF passes but DKIM is missing, will DMARC pass? What does it depend on?",
 setupNote:`<p>Docker Compose on a private network (172.30.0.0/24), nothing reaches the internet on port 25. Containers: <b>ns1</b> (BIND 9, authoritative for <code>lab.test</code> and <code>partner.test</code>, zone files mounted from <code>zones/</code> so you edit them), <b>mail</b> (Postfix + OpenDKIM, sends as lab.test, 172.30.0.20), <b>mx-partner</b> (Postfix + rspamd receiving for partner.test, checks SPF/DKIM/DMARC and greylists unknown senders), <b>rogue</b> (a second sender at 172.30.0.66 not listed anywhere), and <b>client</b> (dig, swaks, openssl). All containers use ns1 as their resolver. About 2 GB RAM.</p>`,
 setup:`cd ~/pitstop-labs/sys/a11 && ./up.sh`,
 steps:[
 {s:"From client, map the setup: dig the NS, MX, A and TXT records for lab.test and partner.test, and read the zone files. Add a record www.lab.test, bump the serial, validate with named-checkzone and reload.",ok:"dig @172.30.0.10 www.lab.test returns your address, and the SOA serial has increased.",h:["<code>docker compose exec ns1 named-checkzone lab.test /etc/bind/zones/db.lab.test</code>","<code>docker compose exec ns1 rndc reload lab.test</code>"]},
 {s:"Send a message from mail to user@partner.test with swaks. Read the rspamd verdict and the Authentication-Results header in the delivered message. Record the SMTP codes, including any greylisting deferral.",ok:"Log lines show the deferral (if greylisted) and the final 250; the header shows SPF, DKIM and DMARC results.",h:["Delivered mail lands in <code>mx-partner:/var/mail/user</code>.","<code>docker compose exec mail postqueue -p</code> shows deferred messages."]},
 {s:"Publish DKIM: generate a key on mail, publish the TXT record in lab.test, enable signing, and publish DMARC with p=none and an rua address. Resend and confirm dkim=pass and dmarc=pass.",ok:"opendkim-testkey reports 'key OK' and the delivered message shows spf=pass dkim=pass dmarc=pass.",h:["Selector name is your choice; put it in both opendkim.conf and the zone.","Bump the zone serial after each change."]},
 {s:"Spoof: send from rogue as ceo@lab.test. Record the verdict with DMARC p=none, then change to p=reject and send again.",ok:"Under p=none the message is delivered with dmarc=fail; under p=reject mx-partner refuses it with a 5.7.x reply shown in swaks output.",h:["<code>docker compose exec rogue swaks --to user@partner.test --from ceo@lab.test --server mx-partner</code>","rspamd's DMARC module applies the policy; check its symbols."]},
 {s:"The checker plants a fault (./check.sh --plant picks one: SPF typo, stale serial, wrong DKIM selector, or broken MX). Diagnose it using only dig, swaks, logs and headers, fix it, and run ./check.sh.",ok:"Your note names the planted fault with the evidence line, and ./check.sh passes every step.",h:["Start with the bounce or the Authentication-Results header, not the zone file.","Compare what DNS answers with what the mail server is configured to use."]}
 ],
 accept:["Zone files for lab.test with SPF, DKIM and DMARC records, committed to your portfolio repo.","The 'email not delivered' runbook from card 4.","Evidence (headers or swaks output) for each of steps 2 to 5."],
 stretch:"Add a secondary nameserver container, configure zone transfers restricted to it, and show what happens when you forget to bump the serial. Then sign lab.test with DNSSEC (dnssec-policy default in BIND) and validate with delv.",
 done:"Paste the final Authentication-Results header, the spoof verdicts under p=none and p=reject, and your planted-fault note."},
boss:["Explain how a message gets from your server to a recipient's inbox: MX lookup, SMTP steps, reply codes, and where it can fail.","Explain SPF, DKIM and DMARC, alignment, and how you'd roll DMARC out to p=reject without blocking your own mail.","Plan a DNS change for a record with TTL 86400 that must cause no downtime. Give the timeline and the checks."]
});
