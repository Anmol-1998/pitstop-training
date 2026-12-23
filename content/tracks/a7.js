/* Lap: Certificates and PKI (a7). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a7",track:"sys",name:"Certificates and PKI: ACME, an internal CA, and never expiring by surprise",
goal:"Read and debug TLS certificates, issue and auto-renew them with ACME (Let's Encrypt), run a small internal CA for private services, and alert well before anything expires.",
res:[["Let's Encrypt documentation","https://letsencrypt.org/docs/"],["Let's Encrypt: staging environment","https://letsencrypt.org/docs/staging-environment/"],["RFC 8555: ACME protocol","https://www.rfc-editor.org/rfc/rfc8555"],["Pebble: Let's Encrypt's ACME test server","https://github.com/letsencrypt/pebble"],["Smallstep step-ca documentation","https://smallstep.com/docs/step-ca/"],["Certbot documentation","https://eff-certbot.readthedocs.io/en/stable/"],["Prometheus blackbox_exporter","https://github.com/prometheus/blackbox_exporter"],["Videos: how TLS certificates and chains work","https://www.youtube.com/results?search_query=how+tls+certificates+work+certificate+chain+explained"]],
work:"With permission, list the public hostnames your team owns and check each certificate's expiry date and issuer from your own machine with openssl s_client (read-only, it is what a browser does). Note any certificate expiring within 30 days or renewed by hand, and tell the owner. Ask who gets alerted when one is about to expire.",
cards:[
{id:"a7c1",hat:"p",t:"What a certificate is, and how to read one",
 pred:"A browser shows 'NET::ERR_CERT_AUTHORITY_INVALID' for your site, but the certificate itself is valid and not expired. What could be wrong, and how would you check from the command line?",
 basics:`<p>A <b>TLS certificate</b> binds a public key to names (like <code>shop.example.com</code>) for a period of time, signed by a <b>certificate authority (CA)</b>. Your browser or OS trusts a few hundred <b>root CAs</b>. Roots sign <b>intermediate</b> CAs, which sign server certificates. To trust a server, the client must build a <b>chain</b> from the server's certificate, through intermediates the server sends, to a root it already trusts, and check names, dates and signatures along the way.</p>`,
 why:`<p>Certificate problems take sites down instantly and look alarming to users. A real case: on <b>30 September 2021</b>, an old Let's Encrypt root certificate (DST Root CA X3) expired as planned. Modern clients already trusted Let's Encrypt's newer root and noticed nothing, but older systems that only knew the old root, or that built chains badly (some old OpenSSL 1.0.x versions, older Apple and embedded devices), suddenly failed to connect to many sites and APIs. Certificates had not changed; the chain the clients could build had.</p>
<p>Being able to read a chain with openssl and say exactly which link is broken is a core admin skill.</p>`,
 how:`<p><b>Fields that matter:</b></p>
<table><tbody>
<tr><td><b>Subject Alternative Name (SAN)</b></td><td>The names the certificate is valid for. Browsers ignore the old Common Name; the hostname must be in the SAN. <code>*.example.com</code> covers one level only (<code>a.example.com</code>, not <code>a.b.example.com</code> or <code>example.com</code>).</td></tr>
<tr><td><b>Not Before / Not After</b></td><td>Validity period. Public certificates now have a maximum lifetime set by the CA/Browser Forum: 398 days until March 2026, 200 days from 15 March 2026, falling to 100 days in 2027 and 47 days in 2029. Let's Encrypt issues 90-day certificates. Short lifetimes make automation mandatory.</td></tr>
<tr><td><b>Issuer</b></td><td>Who signed it. Must match the subject of the next certificate in the chain.</td></tr>
<tr><td><b>Key usage, Extended key usage</b></td><td>What the key may be used for (server authentication, client authentication).</td></tr>
</tbody></table>
<p><b>The server must send the intermediates</b> (the "full chain"). Browsers sometimes cover for a missing intermediate by fetching or caching it; curl, Java, Python and mobile apps often do not. "Works in Chrome, fails in curl" is the classic sign of a missing intermediate.</p>
<p><b>Private key:</b> stays on the server, readable only by root or the service (mode 600). A certificate and key must match; compare their public keys.</p>
<p><b>Formats:</b> PEM (Base64 text with <code>-----BEGIN CERTIFICATE-----</code>, used by nginx, Apache, most Linux tools), DER (binary), PKCS#12/PFX (certificate + key + chain in one password-protected file, common on Windows and Java).</p>`,
 code:[{t:"Inspect a live server's certificate and chain",src:`H=example.com
openssl s_client -connect $H:443 -servername $H -showcerts </dev/null 2>/dev/null | grep -E "^ *[0-9] s:|^ *i:"
#  0 s:CN=example.com      i:CN=<intermediate>    (leaf, signed by the intermediate)
#  1 s:CN=<intermediate>   i:CN=<root>            (intermediate, signed by a root)
echo | openssl s_client -connect $H:443 -servername $H 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
echo | openssl s_client -connect $H:443 -servername $H 2>/dev/null | grep -E "Verify return code"   # 0 (ok) is good
curl -sv https://$H -o /dev/null 2>&1 | grep -E "subject:|expire date:|issuer:|SSL certificate verify"`,note:"<code>-servername</code> sends SNI, the hostname, so a server hosting many sites returns the right certificate. Without it you may be looking at the wrong certificate."},
 {t:"Check files on the server: match, chain, dates",src:`openssl x509 -in /etc/ssl/site/fullchain.pem -noout -subject -issuer -enddate -ext subjectAltName
# does the key belong to the certificate? (the two hashes must be equal)
openssl x509 -in fullchain.pem -noout -pubkey | openssl sha256
openssl pkey -in privkey.pem -pubout | openssl sha256
# does the chain verify against the system trust store?
openssl verify -untrusted chain.pem cert.pem
# convert formats
openssl pkcs12 -export -in fullchain.pem -inkey privkey.pem -out site.pfx      # for Windows/IIS
openssl x509 -in cert.der -inform DER -out cert.pem`,note:"Comparing public-key hashes works for RSA and ECDSA keys alike, unlike the older modulus comparison which is RSA-only."}],
 breaks:[
 ["Works in browser, fails in curl/Java/mobile with 'unable to get local issuer certificate'","Server sends only the leaf, not the intermediate","<code>s_client -showcerts</code> lists one certificate. Configure the full chain (fullchain.pem)"],
 ["'certificate is not valid for this name' / hostname mismatch","Name missing from SAN, wildcard misuse, or wrong vhost (no SNI)","<code>openssl x509 -ext subjectAltName</code>; reissue with the name; check SNI and default vhost"],
 ["nginx fails to start: 'key values mismatch'","Certificate and key from different requests","Compare public-key hashes; pair the right files"],
 ["Old clients fail after a CA root change","Clients' trust stores lack the new root","Update client CA bundles or OS; for embedded devices, plan for root changes before they happen"],
 ["'certificate has expired' on a client with a valid cert","Client's clock is wrong","<code>date</code> and <code>timedatectl</code> on the client; fix NTP"]],
 prod:`<p>Teams terminate TLS at load balancers, reverse proxies or ingress controllers, and keep certificates out of application code. Public certificates come from ACME CAs (Let's Encrypt, Google Trust Services, ZeroSSL) or commercial CAs; cloud load balancers often manage them for you (AWS ACM, GCP managed certificates). Certificate Transparency logs record every public certificate issued, so you can watch for certificates issued for your domains (crt.sh, Cert Spotter).</p>
<p>With public lifetimes shrinking towards 47 days, manual renewal is no longer a realistic option for anything public.</p>`,
 apply:`<p>Pick three public sites. For each, print the chain, SANs, issuer and expiry with openssl, and say in one line which root the chain ends at. Then, in the lab, deliberately serve a leaf-only certificate from nginx and show the browser-versus-curl difference.</p>`,
 quiz:[{q:"A site works in Chrome but curl says 'unable to get local issuer certificate'. Most likely cause?",o:["Expired root","The server is not sending the intermediate certificate","Wrong DNS","HTTP/2 disabled"],a:1,w:"Browsers can fill in missing intermediates; curl relies on what the server sends plus its trust store."},
  {q:"Does a certificate for *.example.com cover api.eu.example.com?",o:["Yes","No: a wildcard matches one label only","Only with SNI","Only in Firefox"],a:1,w:"*.example.com matches exactly one level, like api.example.com."},
  {q:"How do you confirm a private key matches a certificate?",o:["Compare file sizes","Compare a hash of the public key extracted from each","Check the expiry date","Look at the file names"],a:1,w:"The certificate contains the public key; deriving it from the private key and comparing proves the pair."}],
 watch:"openssl s_client certificate chain explained intermediate root ca"},

{id:"a7c2",hat:"p",t:"ACME and Let's Encrypt: automatic issuance and renewal",
 pred:"Let's Encrypt must decide whether you control shop.example.com before issuing a certificate. Name two ways it could check, and which one you need for a wildcard certificate.",
 basics:`<p><b>ACME</b> (Automatic Certificate Management Environment, RFC 8555) is the protocol that lets software request, prove control of a domain, receive and renew certificates with no human steps. <b>Let's Encrypt</b> is a free, non-profit CA that uses ACME and issues 90-day certificates. Clients include <b>certbot</b>, <b>acme.sh</b>, <b>lego</b>, and built-in support in Caddy, Traefik and Kubernetes' cert-manager.</p>`,
 why:`<p>Before ACME, certificates were bought, installed and renewed by hand once a year or two, and forgotten. Let's Encrypt made automation the default and now issues certificates for hundreds of millions of sites. The catch is that automation can fail silently: a renewal job that broke months ago only shows up on the day the certificate expires. Let's Encrypt also stopped sending expiry reminder emails in 2025, so your own monitoring (card 4) is the only warning.</p>
<p>The examples in this card use a <b>local test CA</b> (Pebble) in the lab, and Let's Encrypt's <b>staging</b> environment for real domains, so you never hit production rate limits while learning.</p>`,
 how:`<p><b>The flow:</b> create an account key → place an <b>order</b> for names → for each name the CA gives <b>challenges</b> → you complete one → the CA validates → you send a CSR (certificate signing request) → the CA issues the certificate.</p>
<table><tbody>
<tr><td><b>HTTP-01</b></td><td>Serve a token at <code>http://NAME/.well-known/acme-challenge/TOKEN</code> on port 80. Simple. Needs port 80 reachable from the internet. No wildcards.</td></tr>
<tr><td><b>DNS-01</b></td><td>Create a TXT record <code>_acme-challenge.NAME</code> with a value. Works for <b>wildcards</b> and for servers not reachable from the internet. Needs API access to your DNS provider; protect those credentials.</td></tr>
<tr><td><b>TLS-ALPN-01</b></td><td>Answer a special TLS handshake on port 443. Used by some proxies.</td></tr>
</tbody></table>
<p><b>Renewal:</b> Let's Encrypt recommends renewing when about one third of the lifetime remains (around day 60 of 90). certbot installs a systemd timer (or cron job) that runs <code>certbot renew</code> twice a day and renews only what is due. Newer clients support <b>ARI</b> (ACME Renewal Information), where the CA tells the client when to renew, useful if certificates must be revoked early.</p>
<p><b>Reloading:</b> a renewed file on disk does nothing until the server reloads it. Use a deploy hook (<code>--deploy-hook "systemctl reload nginx"</code>).</p>
<p><b>Rate limits:</b> production Let's Encrypt limits certificates per registered domain per week and failed validations per hour. Test with <code>--staging</code> (or <code>--test-cert</code>), whose certificates are not browser-trusted but whose limits are much higher.</p>`,
 code:[{t:"certbot against the lab's ACME server (Pebble), HTTP-01 with webroot",src:`# in the lab, Pebble's root CA must be trusted by the ACME client for its API
export REQUESTS_CA_BUNDLE=/lab/pebble-minica.pem
sudo -E certbot certonly --webroot -w /var/www/html \\
  --server https://pebble:14000/dir \\
  -d web1.lab -d www.web1.lab \\
  --agree-tos -m admin@example.test --no-eff-email \\
  --deploy-hook "systemctl reload nginx"
sudo ls -l /etc/letsencrypt/live/web1.lab/          # cert.pem chain.pem fullchain.pem privkey.pem (symlinks)
# nginx: ssl_certificate .../fullchain.pem; ssl_certificate_key .../privkey.pem;
sudo certbot certificates                            # names, expiry, paths
sudo certbot renew --dry-run                         # proves renewal would work, without saving
systemctl list-timers | grep -i certbot              # the scheduled renewal
# for a real public domain while learning, use Let's Encrypt staging instead:
#   sudo certbot certonly --staging --webroot -w /var/www/html -d yourdomain.example`,note:"Always point nginx at <code>fullchain.pem</code>, not <code>cert.pem</code>: the latter lacks the intermediate (card 1)."},
 {t:"DNS-01 for a wildcard, with lego",src:`# lego supports many DNS providers through environment variables; the lab uses a test DNS server
export LEGO_CA_CERTIFICATES=/lab/pebble-minica.pem EXEC_PATH=/lab/dns-hook.sh
# lego v5 syntax: flags come after "run" (v4 put them before it and had a separate renew command)
lego run --server https://pebble:14000/dir --email admin@example.test --accept-tos \\
  --dns exec --dns.resolvers challtestsrv:8053 \\
  --domains "*.apps.lab" --domains apps.lab
# the hook script creates and deletes the _acme-challenge TXT records on challtestsrv
dig +short TXT _acme-challenge.apps.lab @challtestsrv -p 8053   # during validation
find .lego -name "*.crt"                                         # where the certificate was stored
openssl x509 -in .lego/certificates/_.apps.lab.crt -noout -ext subjectAltName
# renewal: run the same "lego run ..." command again from a timer; it renews only when due
# (about a third of the lifetime left by default; --renew-days 30 sets a fixed threshold)`,note:"For real DNS providers (Cloudflare, Route 53 and many more), use an API token limited to editing TXT records in the one zone, not a full account key."}],
 breaks:[
 ["Renewal succeeded but browsers still see the old certificate","Web server not reloaded","Add <code>--deploy-hook</code>; check with <code>s_client ... | openssl x509 -noout -enddate</code>"],
 ["HTTP-01 fails: 'Invalid response from ... 404'","Request does not reach the webroot (redirect, proxy, wrong vhost, CDN)","<code>curl http://NAME/.well-known/acme-challenge/test</code>; exclude the path from redirects; check DNS points here"],
 ["HTTP-01 fails: timeout","Port 80 closed by firewall or security group","Open 80 (it can redirect everything except the challenge path) or use DNS-01"],
 ["'too many certificates already issued'","Hit a production rate limit while testing","Use <code>--staging</code> until it works; wait for the window to pass"],
 ["DNS-01 fails intermittently","TXT record not yet propagated to all authoritative servers","Increase propagation wait; check each nameserver with <code>dig @ns</code>"]],
 prod:`<p>Kubernetes clusters use <b>cert-manager</b> to request and renew certificates for ingresses through ACME. Reverse proxies like Caddy and Traefik do ACME automatically. Large companies may run ACME against a commercial CA or an internal one (card 3) so every certificate, public or private, is renewed the same way.</p>
<p>Trade-off: HTTP-01 is the simplest but needs port 80 open and one server answering for the name; DNS-01 is flexible but puts DNS-editing credentials on the server, which is a sensitive secret.</p>`,
 apply:`<p>In the lab, issue a certificate for web1.lab from Pebble with certbot (webroot), configure nginx with fullchain.pem, prove renewal with <code>--dry-run</code>, then force a real renewal and show nginx serves the new serial number only after the deploy hook reloads it. Then issue a wildcard for *.apps.lab with DNS-01.</p>`,
 quiz:[{q:"You need a certificate for *.example.com. Which challenge type must you use?",o:["HTTP-01","DNS-01","TLS-ALPN-01","Any"],a:1,w:"Let's Encrypt only issues wildcards via DNS-01."},
  {q:"certbot renewed a certificate last night, but users still see the old expiry date. Most likely?",o:["Let's Encrypt is down","The web server was not reloaded after renewal","DNS cache","The certificate was revoked"],a:1,w:"The server keeps the old certificate in memory until reload. Use a deploy hook."},
  {q:"Why use Let's Encrypt staging while testing automation?",o:["It issues trusted certificates faster","Its rate limits are far higher, so failures do not lock you out of production issuance","It is the only one that supports DNS-01","It needs no domain"],a:1,w:"Staging certificates are untrusted but the limits are generous; production limits are easy to hit while debugging."}],
 watch:"lets encrypt acme certbot http-01 dns-01 challenge explained"},

{id:"a7c3",hat:"p",t:"Running a small internal CA with step-ca",
 pred:"Internal services (a Postgres server, an admin dashboard, service-to-service APIs) need TLS but are not on the public internet. Why not just use self-signed certificates everywhere, and what would you do instead?",
 basics:`<p>A <b>private</b> or <b>internal CA</b> issues certificates that only your own machines trust. You install its root certificate on your servers and laptops, and then every certificate it signs is trusted there. <b>step-ca</b> (from Smallstep, open source) is a small internal CA that speaks ACME, so the same automation from card 2 works internally. Alternatives include HashiCorp Vault's PKI engine, Microsoft AD Certificate Services on Windows networks, and cloud private CAs.</p>`,
 why:`<p>Self-signed certificates on every internal service train people to click through warnings and to disable verification in code (<code>verify=False</code>, <code>-k</code>, <code>sslmode=require</code> without verification). Then an attacker on the internal network can intercept traffic and nobody notices, because ignoring certificate errors is normal. This card uses a <b>generic scenario</b> that security reviews find constantly: internal API clients with verification switched off "temporarily", years ago.</p>
<p>An internal CA gives real verification inside the network, with one root to trust.</p>`,
 how:`<p><b>Structure:</b> a <b>root CA</b> (long-lived, e.g. 10 years; its key kept <b>offline</b> or in a hardware module, used only to sign intermediates) and an <b>intermediate CA</b> (online, signs leaf certificates). If the intermediate key leaks, you revoke it and sign a new one with the root, without redistributing the root to every machine.</p>
<p><b>Short-lived leaf certificates:</b> step-ca defaults to 24-hour certificates and renews them automatically (<code>step ca renew --daemon</code>). Short lifetimes reduce the need for revocation: a stolen certificate soon stops working.</p>
<p><b>Provisioners</b> decide who may get certificates for which names: a JWK (password-protected key) for admins, ACME for servers proving control of an internal name, OIDC for humans logging in with SSO, cloud instance identity documents for VMs.</p>
<p><b>Distributing trust:</b> install the root on each machine (<code>update-ca-certificates</code> on Debian/Ubuntu, <code>update-ca-trust</code> on RHEL, Group Policy on Windows: lap A9). Some runtimes use their own store: Java's keystore, Node.js (<code>NODE_EXTRA_CA_CERTS</code>), Python requests (<code>REQUESTS_CA_BUNDLE</code> or certifi).</p>
<p><b>Name constraints</b> on the intermediate (e.g. only <code>*.internal.example.com</code>) limit damage if it is misused.</p>`,
 code:[{t:"Initialise step-ca and issue a certificate by hand",src:`# on the CA host (in the lab, the stepca container already ran the init; this is what it did)
step ca init --name "Pitstop Lab CA" --dns stepca --address :9000 \\
  --provisioner admin@example.test --deployment-type standalone
step-ca $(step path)/config/ca.json &                 # start the CA (lab: a service)
# on a client: trust the CA once (fingerprint printed by init)
step ca bootstrap --ca-url https://stepca:9000 --fingerprint "PASTE-ROOT-FINGERPRINT" --install
# issue a 24h certificate for an internal service
step ca certificate db1.internal db1.crt db1.key --san db1.internal --san 10.20.0.15
step certificate inspect db1.crt --short               # names, validity, issuer
step ca renew --daemon db1.crt db1.key --exec "systemctl reload postgresql" &
# add an ACME provisioner so certbot/lego/cert-manager can use the internal CA
step ca provisioner add acme --type ACME
# ACME directory: https://stepca:9000/acme/acme/directory`,note:"<code>--install</code> puts the root into the system trust store. For production, run step-ca as a systemd service with its password in a protected file, and keep the root key off the CA host."},
 {t:"Make clients actually verify",src:`sudo cp root_ca.crt /usr/local/share/ca-certificates/pitstop-lab-root.crt
sudo update-ca-certificates                            # RHEL: copy to /etc/pki/ca-trust/source/anchors/ && update-ca-trust
curl -sv https://db1.internal:8443 -o /dev/null 2>&1 | grep "SSL certificate verify"   # verify ok
# Postgres client with full verification (not just encryption)
psql "host=db1.internal dbname=app user=app sslmode=verify-full sslrootcert=/usr/local/share/ca-certificates/pitstop-lab-root.crt"
# Python and Node
REQUESTS_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt python3 -c "import requests;print(requests.get('https://db1.internal:8443').status_code)"
NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/pitstop-lab-root.crt node -e "fetch('https://db1.internal:8443').then(r=>console.log(r.status))"`,note:"Postgres <code>sslmode=require</code> encrypts but does not check the certificate; <code>verify-full</code> checks the chain and the hostname. Many 'encrypted' internal connections are only the former."}],
 breaks:[
 ["Some apps trust the internal CA, others still fail","Runtime uses its own trust store (Java, Node, Python certifi, containers)","Add the root to each store or set the runtime's CA variable; bake it into base images"],
 ["Everything broke after 24 hours","Short-lived certificates not renewing (renew daemon not running or no reload)","Run renewal as a systemd timer or daemon with <code>--exec</code> reload; alert on expiry (card 4)"],
 ["'x509: certificate signed by unknown authority' in containers","Container image lacks the root","COPY the root into the image and run update-ca-certificates; or mount the system bundle"],
 ["Intermediate key may have leaked","CA host compromised","Revoke the intermediate, sign a new one with the offline root, reissue leaves; short lifetimes limit the window"],
 ["Clients accept any certificate","Verification disabled in code or config","Search code for verify=False, InsecureSkipVerify, -k, sslmode=require; fix and add a test"]],
 prod:`<p>Windows-heavy companies use AD Certificate Services with auto-enrolment through Group Policy. Cloud and Kubernetes teams use step-ca, Vault PKI, AWS Private CA or a service mesh (Istio, Linkerd) that issues short-lived workload certificates automatically for mutual TLS between services. Whatever the tool, the patterns are the same: offline root, online intermediate, short lifetimes, automated renewal, and trust distributed by configuration management.</p>`,
 apply:`<p>Using the lab's step-ca, issue a 24-hour certificate for an internal service, install the root on the client container, and prove curl, Python and psql (with verify-full) connect without disabling verification. Then switch the service to the ACME provisioner with certbot and show renewal.</p>`,
 quiz:[{q:"Why keep the root CA key offline and sign leaf certificates with an intermediate?",o:["Intermediates are faster","If the online intermediate is compromised, you can replace it without redistributing a new root to every machine","Roots cannot sign certificates","Browsers require it"],a:1,w:"The root stays safe; a compromised intermediate is revoked and replaced under the same trusted root."},
  {q:"Postgres connection uses sslmode=require. Is the server's identity verified?",o:["Yes","No: traffic is encrypted, but the certificate and hostname are not checked","Only on Linux","Only with a client certificate"],a:1,w:"verify-full checks chain and hostname; require only ensures encryption."},
  {q:"What is a main benefit of 24-hour certificates?",o:["Cheaper","A stolen certificate becomes useless quickly, reducing dependence on revocation","Faster TLS handshakes","No need for a CA"],a:1,w:"Short lifetimes limit the damage window; they require reliable automated renewal."}],
 watch:"step-ca internal certificate authority tutorial private pki"},

{id:"a7c4",hat:"p",t:"Expiry monitoring: the outage you can always prevent",
 pred:"You run 40 certificates across load balancers, internal services and a few appliances. How would you know, two weeks in advance, that one will expire, including ones renewed automatically?",
 basics:`<p>Every certificate has an expiry date, and when it passes, clients refuse to connect. It is one of the few outages that is completely predictable. Monitoring means regularly checking the certificate actually <b>served</b> on each endpoint (not just the file on disk), and alerting with enough time to act.</p>`,
 why:`<p>Expired certificates have taken down very large services. On <b>3 February 2020</b>, Microsoft Teams was unavailable for hours for many users because an authentication certificate had expired. On <b>6 December 2018</b>, an expired certificate in Ericsson software used by mobile operators knocked out data services for millions of O2 customers in the UK, and affected other operators, for most of a day.</p>
<p>The common thread: the certificate was not on anyone's watch list, or the watch list was a spreadsheet. Automation (cards 2 and 3) fixes most cases; monitoring catches the rest, including automation that quietly stopped working.</p>`,
 how:`<p><b>Check what is served, from outside:</b> connect to each endpoint like a client and read the leaf's Not After date. This catches renewals that wrote a file but never reloaded the server, and load balancers with a forgotten certificate.</p>
<p><b>Thresholds:</b> with 90-day certificates renewed at about day 60, a certificate with less than ~21 days left means renewal has failed at least once: alert as a ticket. Less than 7 days: page someone. For annual certificates, start at 30 days.</p>
<p><b>Tools:</b></p>
<table><tbody>
<tr><td><b>Prometheus blackbox_exporter</b></td><td>Probes HTTPS endpoints; exposes <code>probe_ssl_earliest_cert_expiry</code> (Unix time of the earliest expiry in the served chain). Alert when it minus <code>time()</code> is under a threshold.</td></tr>
<tr><td><b>Uptime Kuma, Zabbix, Nagios check_http/check_ssl_cert</b></td><td>Simple certificate-expiry checks with notifications.</td></tr>
<tr><td><b>Shell + openssl</b></td><td><code>openssl x509 -checkend SECONDS</code> exits non-zero if the certificate expires within that time: easy in cron or a systemd timer.</td></tr>
<tr><td><b>Certificate Transparency</b></td><td>Search crt.sh for your domains to find certificates you did not know about (and should be monitoring).</td></tr>
</tbody></table>
<p><b>Inventory:</b> monitoring is only as good as its list of endpoints. Include non-HTTP TLS (SMTP STARTTLS on 25/587, LDAPS on 636, databases), internal services, VPN gateways, appliances (iDRAC, switches, storage), and client certificates used to call partners. Generate the list from load balancer config, DNS and CT logs where possible.</p>`,
 code:[{t:"A tiny expiry checker for cron or a systemd timer",src:`#!/usr/bin/env bash
# certcheck.sh: prints days left per endpoint; exit 1 if any are under WARN days
WARN=21; rc=0
while read -r host port; do
  [ -z "$host" ] && continue
  end=$(echo | timeout 5 openssl s_client -connect "$host:$port" -servername "$host" 2>/dev/null \\
        | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
  if [ -z "$end" ]; then echo "ERROR  $host:$port  no certificate (down or not TLS)"; rc=1; continue; fi
  days=$(( ($(date -d "$end" +%s) - $(date +%s)) / 86400 ))
  if [ "$days" -lt "$WARN" ]; then echo "WARN   $host:$port  $days days ($end)"; rc=1
  else echo "OK     $host:$port  $days days"; fi
done < endpoints.txt
exit $rc
# endpoints.txt lines: "web1.lab 443", "stepca 9000", "mail.lab 465"`,note:"For STARTTLS services (SMTP on 25/587, IMAP 143) add <code>-starttls smtp</code> or <code>-starttls imap</code> to s_client. An endpoint that cannot be checked is itself an alert."},
 {t:"blackbox_exporter probe and Prometheus alert rules",src:`# blackbox.yml
modules:
  https_cert:
    prober: http
    timeout: 5s
    http:
      method: GET
      fail_if_not_ssl: true
      tls_config: { ca_file: /etc/ssl/certs/ca-certificates.crt }
# prometheus.yml (scrape job, relabelling sends each target through the exporter)
#   - job_name: certs
#     metrics_path: /probe
#     params: { module: [https_cert] }
#     static_configs: [{ targets: [ "https://web1.lab", "https://stepca:9000/health" ] }]
#     relabel_configs:
#       - { source_labels: [__address__], target_label: __param_target }
#       - { source_labels: [__param_target], target_label: instance }
#       - { target_label: __address__, replacement: blackbox:9115 }
# alerts.yml
groups:
- name: certificates
  rules:
  - alert: CertExpiresSoon
    expr: probe_ssl_earliest_cert_expiry - time() < 21 * 86400
    for: 1h
    labels: { severity: ticket }
    annotations: { summary: "Certificate for {{ $labels.instance }} expires in under 21 days" }
  - alert: CertExpiresVerySoon
    expr: probe_ssl_earliest_cert_expiry - time() < 7 * 86400
    labels: { severity: page }`,note:"<code>probe_ssl_earliest_cert_expiry</code> looks at the whole served chain, so it also warns about an expiring intermediate. Also alert on <code>probe_success == 0</code>, or a dead endpoint hides its certificate."}],
 breaks:[
 ["Monitoring showed green, site still expired","Checked the file on disk, not the served certificate (server never reloaded)","Probe the live endpoint; add a reload hook to renewal"],
 ["Expired certificate on a box nobody monitored","Endpoint not in the inventory (appliance, partner API, internal service)","Build the list from LB configs, DNS, CT logs and scanning; review it quarterly"],
 ["Alert fired weekly and everyone ignored it","Threshold too early or alert not owned","Ticket at 21 days, page at 7; every certificate has an owner; fix the renewal, not the alert"],
 ["Probe fails for internal CA endpoints","Exporter does not trust the internal root","Configure <code>ca_file</code> with the internal root bundle"],
 ["Wrong certificate checked on shared IP","No SNI in the check","Pass the hostname as servername in every probe"]],
 prod:`<p>Mature teams have a certificate inventory (generated, not hand-kept), automated renewal for everything that supports ACME, monitoring of every served endpoint with ticket and page thresholds, and an owner per certificate. Commercial certificate lifecycle tools (Venafi, Keyfactor, AppViewX) exist for large estates with thousands of certificates and many CAs.</p>
<p>As maximum public lifetimes drop to 200 days now and 47 days by 2029, expiry monitoring moves from "nice to have" to "something will break every month without it".</p>`,
 apply:`<p>Write <code>endpoints.txt</code> for every TLS endpoint in the lab (including step-ca and the short-lived service), run certcheck.sh from a systemd timer, then set up blackbox_exporter and Prometheus with the two alert rules. Issue a certificate valid for only 2 hours from step-ca and show both alerts firing.</p>`,
 quiz:[{q:"Your renewal job ran and wrote a new certificate file, but the site expired anyway. Which monitoring would have caught it?",o:["Checking the file's date on disk","Probing the live endpoint for the certificate it actually serves","Checking the renewal job's exit code","Watching CPU"],a:1,w:"The served certificate is what clients see. A missing reload leaves the old one in memory."},
  {q:"With 90-day certificates renewed at day 60, why alert at 21 days left?",o:["Arbitrary","At that point renewal should already have happened, so something has failed, with time left to fix it","Browsers warn at 21 days","Let's Encrypt requires it"],a:1,w:"Under ~30 days left means automatic renewal missed its window; 21 days leaves room to fix calmly."},
  {q:"Which Prometheus expression alerts on certificates expiring within 7 days?",o:["probe_success == 0","probe_ssl_earliest_cert_expiry - time() < 7 * 86400","up == 0","rate(http_requests_total[5m])"],a:1,w:"The metric is a Unix timestamp; subtracting time() gives seconds remaining."}],
 watch:"certificate expiry monitoring prometheus blackbox exporter ssl alert"}
],
lab:{t:"Issue, renew and monitor certificates, public-style and internal",where:"~/pitstop-labs/sys/a7",
 pred:"Before starting: when you issue a 2-hour certificate and leave renewal off, how many minutes before expiry do you expect your alert to fire, given the thresholds you set?",
 setupNote:`<p>Docker Compose, about 1.5 GB RAM. Containers on a private network with a lab DNS zone (<code>.lab</code>): <b>pebble</b> (Let's Encrypt's ACME test server; its CA is regenerated at each start and its API certificate is at <code>/lab/pebble-minica.pem</code> in the other containers), <b>challtestsrv</b> (Pebble's test DNS server, used for DNS-01), <b>web1</b> (Ubuntu with nginx, certbot and lego, answering as web1.lab), <b>stepca</b> (Smallstep step-ca, already initialised; password and root fingerprint printed by up.sh), <b>svc1</b> (a small HTTPS service that will use internal certificates, plus PostgreSQL), <b>client</b> (curl, openssl, step CLI, Python, Node, psql), and <b>prom</b> plus <b>blackbox</b> (Prometheus and blackbox_exporter, UI on localhost:9090). No real domain or internet access is needed.</p>`,
 setup:`cd ~/pitstop-labs/sys/a7 && ./up.sh`,
 steps:[
 {s:"From client, inspect web1's current self-signed certificate and the leaf-only certificate on web1:8443 with openssl. Explain each failure in one line.",ok:"You show the verify return codes and name the cause for each (self-signed; missing intermediate).",h:["<code>openssl s_client -connect web1.lab:443 -servername web1.lab -showcerts</code>","Count the certificates in each chain."]},
 {s:"Issue a certificate for web1.lab and www.web1.lab from Pebble with certbot (webroot), configure nginx with fullchain.pem, and add a deploy hook. Prove renewal with --dry-run and then a forced renewal.",ok:"client verifies web1.lab against Pebble's root; after certbot renew --force-renewal, the served serial number changes without a manual reload.",h:["Fetch Pebble's root for the client from <code>https://pebble:15000/roots/0</code>.","<code>--deploy-hook \"systemctl reload nginx\"</code>"]},
 {s:"Issue a wildcard certificate for *.apps.lab with lego using DNS-01 against challtestsrv.",ok:"openssl shows the SAN *.apps.lab and apps.lab, issued by Pebble.",h:["Use the exec DNS provider with the hook script at /lab/dns-hook.sh.","<code>--dns.resolvers challtestsrv:8053</code>"]},
 {s:"With step-ca, issue a 24-hour certificate for svc1.lab, install the internal root on client, and connect with curl, Python and psql (sslmode=verify-full) without any verification switched off. Run renewal as a daemon with a reload.",ok:"All three clients connect with verification on; 'step certificate inspect' shows a 24h validity; the renew daemon runs on svc1.",h:["<code>step ca bootstrap --install</code> on client.","Postgres needs ssl_cert_file and ssl_key_file pointing at the new files."]},
 {s:"Monitoring: add every endpoint to certcheck.sh and to blackbox_exporter, create the 21-day and 7-day alerts, then issue a 2-hour certificate for svc1.lab:9443 and watch both alerts fire. Run ./check.sh.",ok:"Prometheus shows CertExpiresSoon and CertExpiresVerySoon firing for svc1.lab:9443; certcheck.sh exits 1 naming it; ./check.sh passes every step.",h:["<code>step ca certificate ... --not-after 2h</code>","blackbox needs the internal root and Pebble's root in its ca_file."]}
 ],
 accept:["Before/after openssl output for each endpoint, with your one-line diagnosis.","certbot and lego commands with deploy hooks, and evidence of renewal and reload.","certcheck.sh, endpoints.txt, blackbox.yml and alert rules, with a screenshot or output of both alerts firing."],
 stretch:"Run cert-manager in a small kind or k3d cluster, point an ACME ClusterIssuer at step-ca, and get a certificate for an ingress automatically. Compare the moving parts with certbot.",
 done:"Paste the openssl diagnoses, the renewal evidence, the firing alerts and check.sh output."},
boss:["Explain how a client decides to trust a server certificate, step by step, and three different ways that check can fail.","Compare HTTP-01 and DNS-01: how each proves control, when each is the right choice, and the security risk each brings.","Design certificate management for a company with 30 public sites and 60 internal services: issuance, renewal, trust distribution, and monitoring."]
});
