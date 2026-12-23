/* Lap l9 "Networking and the edge": rich rewrite + 2 added cards. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l9={
goal:"Understand everything between a user's device and your handler, and debug it with real tools: DNS, TCP, TLS, HTTP versions, proxies, CDNs, IPv6 and VPNs.",
res:[["High Performance Browser Networking (Ilya Grigorik, free online)","https://hpbn.co/"],["Julia Evans: networking zines and posts","https://jvns.ca/categories/networking/"],["Cloudflare Learning Center: DNS, TLS, CDN, DDoS","https://www.cloudflare.com/learning/"],["Caddy docs: reverse proxy quick start","https://caddyserver.com/docs/quick-starts/reverse-proxy"],["WireGuard quick start","https://www.wireguard.com/quickstart/"],["Videos: what happens when you type a URL","https://www.youtube.com/results?search_query=what+happens+when+you+type+a+url+dns+tcp+tls+http"]],
cards:{
l9c1:{t:"DNS, TCP and the speed of a connection",
 pred:"A user in Mumbai downloads a 10 MB file from a server in the US over a 100 Mbps connection. Why might it take far longer than 0.8 seconds? Name two reasons.",
 basics:`<p><b>DNS</b> turns a name into an IP address. <b>TCP</b> gives a reliable, ordered stream of bytes on top of IP. <b>Latency</b> is how long one round trip takes (RTT, in ms); <b>bandwidth</b> is how many bits per second the link carries. They're different things: a wide pipe can still be slow if it's long.</p>`,
 why:`<p>DNS failures take down whole companies. On 4 October 2021, Facebook, Instagram and WhatsApp were unreachable for about six hours after a configuration change withdrew the network routes to Facebook's own DNS servers. The servers were running; nobody could find them. In 2016 a botnet attack on the DNS provider Dyn made many large sites unreachable for parts of a day.</p>
<p>Latency, not bandwidth, is why apps feel slow far from their servers, and why "just upgrade the connection" often changes nothing. Knowing how TCP behaves over distance tells you when to add a CDN or a closer region, and when the problem is your code.</p>`,
 how:`<p><b>DNS resolution</b>: your stub resolver asks a recursive resolver (ISP, 1.1.1.1, 8.8.8.8), which walks root → TLD (.com) → the domain's authoritative servers, then caches the answer for its <b>TTL</b>. "Propagation" is just caches expiring. Lower the TTL a day <i>before</i> a migration. Records: A/AAAA (IPv4/IPv6), CNAME (alias), MX (mail), TXT (verification, SPF/DKIM), NS (who's authoritative).</p>
<p><b>TCP setup costs a round trip</b> (SYN, SYN-ACK, ACK) before any data, and TLS adds at least one more. At about 200 ms RTT (roughly Mumbai to the US East Coast), a fresh HTTPS request spends around 400 ms on handshakes alone. That's why connection reuse (keep-alive, HTTP/2) matters.</p>
<p><b>Slow start</b>: a new connection doesn't use the full bandwidth immediately. The congestion window starts small (typically 10 segments, about 14 KB) and roughly doubles each round trip. Short transfers over long distances never reach full speed.</p>
<p><b>Bandwidth-delay product</b>: to fill a link you need bandwidth × RTT bytes "in flight". 100 Mbps × 0.2 s = 2.5 MB. If buffers or windows are smaller, throughput is capped below the link speed.</p>
<p><b>Packet loss</b> makes TCP back off hard: even 1% loss can cut throughput dramatically on long paths. Retransmissions show up in <code>ss -ti</code> and <code>netstat -s</code>.</p>`,
 code:[{t:"DNS: ask the right questions",src:`dig example.com +short            # what IP does my resolver give?
dig example.com +trace            # walk root -> TLD -> authoritative yourself
dig @1.1.1.1 example.com          # bypass your configured resolver
dig example.com AAAA +short       # IPv6 address?
dig example.com NS +short         # who is authoritative
resolvectl status | head -25      # which resolver each interface uses (systemd-resolved)
resolvectl query example.com      # resolve through the system path, with timing`},
 {t:"Latency vs bandwidth: measure, don't guess",src:`ping -c 10 1.1.1.1                       # RTT and loss
mtr -rwc 50 example.com                  # per-hop loss and latency (package mtr)
curl -s -o /dev/null -w 'dns %{time_namelookup}  connect %{time_connect}  tls %{time_appconnect}  ttfb %{time_starttransfer}  total %{time_total}\\n' https://example.com
ss -ti dst 1.1.1.1                       # per-connection rtt, cwnd, retransmits
# bandwidth between two machines you control:
#   server: iperf3 -s          client: iperf3 -c SERVER_IP -t 10   (add -R for reverse)
# simulate a long-distance link on a test interface (lab only):
#   sudo tc qdisc add dev veth-s root netem delay 100ms loss 1%`,note:"The curl timing line splits a slow request into DNS, TCP connect, TLS, time to first byte and total. It's the fastest way to tell a network problem from a slow server."}],
 breaks:[
 ["Some users still reach the old server after a move","DNS caches honouring the old TTL","Lower TTL in advance; check with <code>dig</code> against several resolvers"],
 ["Site down for everyone, servers healthy","DNS broken: expired domain, wrong NS records, provider outage","<code>dig +trace</code> shows where resolution stops; keep a secondary DNS provider for critical domains"],
 ["Fast in the office, slow for distant users","Latency: handshakes and slow start dominate","Measure with curl timings from far away; reuse connections, use a CDN or a closer region"],
 ["Throughput far below link speed on a long path","Packet loss or small buffers (bandwidth-delay product)","<code>ss -ti</code> retransmits, <code>mtr</code> per-hop loss; fix the lossy hop or tune buffers"],
 ["Intermittent 'could not resolve host' in containers","Resolver overload, ndots search-domain lookups, UDP drops","Check /etc/resolv.conf in the container; reduce ndots; cache DNS locally"]],
 prod:`<p>Production teams run DNS through managed providers with health-checked records (Route 53, Cloudflare), keep TTLs around 60–300 s on records they may need to change quickly, and monitor resolution from several regions. Latency budgets are set per user journey, and services are placed (or cached at the edge) so the slowest important users stay within them. Synthetic checks from multiple countries catch the "fine from here, broken from there" problems.</p>`,
 apply:`<p>Use the curl timing line against three sites: one hosted in India, one in Europe, one in the US. Explain the differences in connect, TLS and first-byte time using RTT from <code>ping</code>. Then run <code>dig +trace</code> for your own or your company's domain and write down every step.</p>`,
 quiz:[{q:"About how long does a fresh HTTPS request spend on TCP + TLS 1.3 handshakes at 200 ms RTT, before any HTTP data?",o:["~20 ms","~200 ms","~400 ms","~2 s"],a:2,w:"One RTT for TCP, one for TLS 1.3: about 400 ms. Older TLS 1.2 needs two RTTs, so about 600 ms."},
  {q:"You're moving a site to new servers tomorrow. What should you do with DNS today?",o:["Nothing","Lower the TTL on the records you'll change","Raise the TTL","Delete the old record"],a:1,w:"Caches keep the TTL they received. Lowering it in advance makes the switch take effect quickly."},
  {q:"A 100 Mbps link with 200 ms RTT shows only 20 Mbps for a single download. Which is the most likely limit?",o:["DNS","Window/buffer size or packet loss over a long path","The CPU","The disk"],a:1,w:"To fill the link you need about 2.5 MB in flight; loss or small windows cap throughput far below link speed."}]
},
l9c2:{t:"TLS and certificates",
 pred:"What exactly does the padlock prove, and what happens to every client the minute your certificate expires?",
 basics:`<p><b>TLS</b> is the encryption under HTTPS. A <b>certificate</b> is a signed statement: "this public key belongs to example.com", signed by a <b>certificate authority</b> (CA) that browsers trust. Certificates expire, and when they do, clients refuse to connect.</p>`,
 why:`<p>Expired certificates cause major outages with nothing technically "broken". On 3 February 2020, Microsoft Teams went down for hours because an authentication certificate expired. In the 2017 Equifax breach, the US GAO later reported that a traffic-inspection device had an expired certificate for months, so encrypted data leaving the network wasn't being inspected while attackers were inside.</p>
<p>Certificate lifetimes are also getting shorter: Let's Encrypt certificates last 90 days, and the CA/Browser Forum has voted to phase public certificates down to 47 days by 2029. Manual renewal stops being an option; automation and monitoring become mandatory.</p>`,
 how:`<p><b>What TLS gives you</b>: confidentiality (nobody on the path reads it), integrity (nobody alters it undetected) and <b>authentication</b> of the server's name. It does <i>not</i> prove the site is honest: phishing sites have valid certificates too.</p>
<p><b>The TLS 1.3 handshake</b> (one round trip): the client sends supported ciphers, a key share and the name it wants (<b>SNI</b>); the server replies with its key share, certificate chain and a signature; both derive session keys. Resumption can send data in the first flight (0-RTT), but that data can be replayed, so it must only be used for idempotent requests.</p>
<p><b>Chain of trust</b>: leaf certificate (your domain) ← intermediate CA ← root CA (in the client's trust store). Servers must send the leaf <i>and</i> intermediates. A missing intermediate works on some clients (which cached it) and fails on others: a classic "works on my laptop" bug.</p>
<p><b>Checks a client makes</b>: name matches (SAN field), not expired, chain leads to a trusted root, not revoked. <b>HSTS</b> tells browsers to always use HTTPS for a domain. <b>mTLS</b> (mutual TLS) makes clients present certificates too, which is common between internal services.</p>`,
 code:[{t:"Inspect any certificate",src:`# chain, protocol, expiry, names
openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
# days until expiry (useful in a cron check)
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null | openssl x509 -noout -enddate
curl -vI https://example.com 2>&1 | grep -E 'SSL connection|subject|expire|issuer|ALPN'
# which TLS versions does a server accept?
openssl s_client -connect example.com:443 -tls1_2 </dev/null 2>&1 | grep -E 'Protocol|Cipher'`},
 {t:"Go: an HTTPS client that fails safely",src:`client := &http.Client{
	Timeout: 10 * time.Second,
	Transport: &http.Transport{
		TLSClientConfig: &tls.Config{MinVersion: tls.VersionTLS12},
		// Never: InsecureSkipVerify: true  (disables certificate checking entirely)
	},
}
resp, err := client.Get("https://api.example.com/health")
if err != nil {
	var certErr *tls.CertificateVerificationError
	if errors.As(err, &certErr) {
		log.Printf("certificate problem: %v", certErr) // expired, wrong name, unknown CA
	}
	return err
}
defer resp.Body.Close()`,note:"<code>InsecureSkipVerify</code> turns HTTPS into encrypted-but-unauthenticated traffic that anyone in the middle can intercept. If you see it in production code, treat it as a security bug."}],
 breaks:[
 ["Everything fails at once with certificate errors","Certificate expired","<code>openssl … -enddate</code>; renew; then automate renewal and alert 30 and 14 days ahead"],
 ["Works in browsers, fails in a script or on some phones","Missing intermediate certificate","<code>openssl s_client -showcerts</code> shows only the leaf; serve the full chain"],
 ["'Certificate is not valid for this name'","SAN doesn't include the host (www vs bare domain, new subdomain)","Check SAN with openssl; reissue covering all names"],
 ["Internal service calls fail after a CA rotation","Clients don't trust the new internal CA","Distribute the new CA before switching; overlap old and new"],
 ["Someone 'fixed' TLS errors with InsecureSkipVerify","Real verification problem hidden","Remove it; fix trust (add the right CA) instead"]],
 prod:`<p>Production terminates TLS at load balancers or proxies with automated certificates (ACME/Let's Encrypt, AWS Certificate Manager, cert-manager in Kubernetes), monitors expiry for every public and internal certificate, and keeps an inventory, because the certificate nobody remembered is the one that expires. Internal service-to-service traffic increasingly uses mTLS from a service mesh or an internal CA, with short-lived certificates rotated automatically.</p>`,
 apply:`<p>Write a script that takes a list of hostnames and prints days until each certificate expires, flagging anything under 30 days. Run it against 10 sites including your company's public domains. Bonus: run it daily with a systemd timer or cron.</p>`,
 quiz:[{q:"Some phones fail TLS to your site while desktops work. A likely cause?",o:["Wrong DNS","The server doesn't send the intermediate certificate","Port 80 closed","Slow Wi-Fi"],a:1,w:"Desktops often cache intermediates; other clients don't. Always serve the full chain."},
  {q:"What does a valid certificate prove?",o:["The site is safe","The server controls that domain name","The company is legitimate","The code has no bugs"],a:1,w:"TLS proves the name, not the intentions."},
  {q:"Why must TLS 1.3 0-RTT data only be used for idempotent requests?",o:["It's unencrypted","An attacker can replay it","It's slower","Browsers block it"],a:1,w:"0-RTT data can be captured and resent; a replayed 'place order' would duplicate the order."}]
},
l9c3:{t:"Reverse proxies, load balancers and the real client IP",
 pred:"You put a reverse proxy in front of an app. Without changes to the app, what IP address does the app see for every request, and what breaks because of it?",
 basics:`<p>A <b>reverse proxy</b> (nginx, Caddy, HAProxy, a cloud load balancer) sits in front of your app servers: it receives the user's connection, then opens its own connection to the app. A <b>load balancer</b> is a reverse proxy that spreads requests across several app servers.</p>`,
 why:`<p>Almost every production web app sits behind at least one proxy, often several (CDN → load balancer → ingress → app). Each hop changes what the app sees: client IP, protocol, host. Getting this wrong silently breaks rate limits, audit logs and security checks, or lets attackers forge their IP address by sending a header.</p>`,
 how:`<p><b>What a proxy does</b>: terminates TLS, routes by host or path, balances load, runs <b>health checks</b>, buffers slow clients, adds headers, and drains connections during deploys.</p>
<p><b>L4 vs L7</b>: an L4 balancer forwards TCP connections without reading them (fast, protocol-agnostic). An L7 balancer understands HTTP: it can route by path, retry, add headers and terminate TLS.</p>
<p><b>Algorithms</b>: round robin (simple), least connections (better when request costs vary), weighted (for mixed instance sizes), and consistent hashing (the same key, such as a user id, always goes to the same backend, which is useful for caches). Sticky sessions pin a user to a server, which makes deploys and failures harder, so prefer stateless servers.</p>
<p><b>The client IP problem</b>: the app's TCP peer is now the proxy, so <code>RemoteAddr</code> is the proxy's IP for everyone. Proxies pass the original in <code>X-Forwarded-For</code> (appending the address they saw), and <code>X-Forwarded-Proto</code> for http/https. <b>Any client can send these headers</b>, so trust them only when the TCP peer is your proxy, and take the right-most address your proxy added, not the left-most one the client wrote. L4 balancers can pass the client address with the PROXY protocol instead.</p>`,
 code:[{t:"Caddy in front of an app, with the forwarded headers",src:`# Caddyfile
shop.localhost {
	tls internal                    # local HTTPS with Caddy's own CA
	reverse_proxy web:8080 {
		health_uri /readyz
		health_interval 5s
		lb_policy least_conn
	}
}
# Caddy sets X-Forwarded-For, X-Forwarded-Proto and X-Forwarded-Host on proxied requests.`},
 {t:"Go: take the client IP from X-Forwarded-For only behind a trusted proxy",src:`// trusted holds your proxy's network, e.g. netip.MustParsePrefix("172.18.0.0/16")
func ClientIP(r *http.Request, trusted []netip.Prefix) netip.Addr {
	peer, err := netip.ParseAddrPort(r.RemoteAddr)
	if err != nil {
		return netip.Addr{}
	}
	ip := peer.Addr()
	if !inAny(ip, trusted) {
		return ip // direct connection: ignore any forwarded headers
	}
	// walk X-Forwarded-For from the right, skipping our own proxies
	parts := strings.Split(r.Header.Get("X-Forwarded-For"), ",")
	for i := len(parts) - 1; i >= 0; i-- {
		a, err := netip.ParseAddr(strings.TrimSpace(parts[i]))
		if err != nil {
			break
		}
		if !inAny(a, trusted) {
			return a // first address added by a hop we trust
		}
	}
	return ip
}

func inAny(a netip.Addr, ps []netip.Prefix) bool {
	for _, p := range ps {
		if p.Contains(a) {
			return true
		}
	}
	return false
}`,note:"Test it with three cases: a direct client sending a fake header (must be ignored), a real request through the proxy, and a client-supplied header passed through the proxy (the forged left-most value must be ignored)."}],
 breaks:[
 ["Every user shares one rate-limit bucket","App keys on RemoteAddr, which is now the proxy","Use the trusted-proxy client IP; test it behind the proxy"],
 ["Attackers dodge per-IP limits by sending X-Forwarded-For","App trusts the header from anyone, or uses the left-most value","Trust only from known proxy addresses; take the right-most untrusted address"],
 ["Redirect loops or http links behind HTTPS","App doesn't know the original scheme","Honour X-Forwarded-Proto from the trusted proxy"],
 ["Traffic keeps going to a dead instance","No or shallow health checks","Health check an endpoint that tests real dependencies (cheaply)"],
 ["Uneven load: one server at 90%, others idle","Round robin with uneven request costs, or sticky sessions","Use least connections; remove stickiness"]],
 prod:`<p>Production stacks often have several proxy layers: a CDN, a cloud load balancer, a Kubernetes ingress, sometimes a service mesh sidecar. Each must be configured to pass client information consistently, and the app must know which of those hops to trust (for example AWS ALB's address range or Cloudflare's published IP ranges). Health checks, connection draining and timeouts are set together so deploys don't drop requests.</p>`,
 apply:`<p>Implement the trusted-proxy ClientIP function in your app with the three tests described in the note, and run the app behind Caddy to show the right IP appears in your logs.</p>`,
 quiz:[{q:"An app trusts X-Forwarded-For from any request. What can an attacker do?",o:["Nothing","Pretend to be any IP: dodge per-IP limits and poison logs","Read the database","Break TLS"],a:1,w:"Only trust the header when the TCP peer is your proxy."},
  {q:"Which load-balancing algorithm suits requests whose cost varies a lot?",o:["Round robin","Least connections","Random","DNS round robin"],a:1,w:"Least connections steers new requests away from servers busy with slow ones."},
  {q:"X-Forwarded-For: 1.2.3.4, 49.205.12.8 arrives from your trusted proxy, which appends the address it saw. Which is the client's real IP?",o:["1.2.3.4","49.205.12.8","Both","Neither"],a:1,w:"The right-most value was added by your proxy; the left-most could have been written by the client."}]
},
l9c4:{t:"Timeouts, keep-alives and 502 vs 504",
 pred:"Users see occasional 502 errors from your load balancer, but your app logs show no errors at those times. What could be happening between the two?",
 basics:`<p>A <b>timeout</b> is how long one side waits before giving up. A <b>keep-alive</b> connection stays open between requests so the next request skips the handshake. Every hop (client, proxy, app, database) has its own timeouts, and they have to agree with each other.</p>`,
 why:`<p>Mismatched timeouts cause some of the most confusing production errors: intermittent 502s with nothing in the app logs, requests that keep running after the user has given up, and retry storms that turn a small slowdown into an outage. They're also cheap to prevent once you know the rules.</p>`,
 how:`<p><b>Status codes from proxies</b>: <b>502 Bad Gateway</b> means the proxy got no valid response (app crashed, wrong port, connection refused or reset). <b>504 Gateway Timeout</b> means the app was reachable but too slow. <b>503 Service Unavailable</b> means deliberately unavailable (no healthy backends, overload, maintenance).</p>
<p><b>The keep-alive race (a classic 502)</b>: the load balancer keeps idle connections to the app open for its idle timeout (AWS ALB defaults to 60 s). If the app closes idle connections <i>sooner</i> (say 30 s), the balancer sometimes sends a request on a connection the app is closing at that moment, gets a reset, and returns 502. The rule: the app's keep-alive idle timeout must be <b>longer</b> than the balancer's.</p>
<p><b>Order of timeouts</b>: inner timeouts shorter than outer ones. Database statement timeout < app handler timeout < proxy timeout < client timeout. Then the innermost layer gives up first, cleans up, and returns a clear error.</p>
<p><b>Go's http.Server has no timeouts by default.</b> Set ReadHeaderTimeout (stops Slowloris clients that send headers byte by byte), ReadTimeout, WriteTimeout and IdleTimeout. Outbound <code>http.Client</code> also defaults to no timeout. Pass contexts with deadlines into database calls.</p>
<p><b>Retries</b>: only for idempotent requests, with exponential backoff and jitter, a retry budget, and never at every layer at once (3 layers × 3 retries = 27 attempts per request).</p>`,
 code:[{t:"Go: server and client timeouts that fit together",src:`srv := &http.Server{
	Addr:              ":8080",
	Handler:           mux,
	ReadHeaderTimeout: 5 * time.Second,   // slow-header (Slowloris) protection
	ReadTimeout:       15 * time.Second,
	WriteTimeout:      30 * time.Second,  // must exceed your slowest handler
	IdleTimeout:       75 * time.Second,  // longer than the load balancer's idle timeout (ALB default 60s)
}

// handler-level deadline, shorter than the proxy timeout
h := http.TimeoutHandler(slowHandler, 20*time.Second, "request timed out")

// outbound calls: always bounded
client := &http.Client{Timeout: 5 * time.Second}

// database: statement deadline from the request context
ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
defer cancel()
row := db.QueryRow(ctx, "SELECT …")`,note:"Paperly already sets ReadHeaderTimeout 5 s, ReadTimeout 15 s, WriteTimeout 30 s and IdleTimeout 60 s in cmd/web/main.go. Check the IdleTimeout against whatever proxy you put in front of it."}],
 breaks:[
 ["Rare 502s, nothing in app logs","Keep-alive race: app closes idle connections before the balancer does","Make the app's IdleTimeout longer than the balancer's idle timeout"],
 ["502 right after a deploy","App not listening yet, or old instance killed mid-request","Readiness checks, connection draining, graceful shutdown"],
 ["504s at checkout","A slow dependency or query exceeds the proxy timeout","Find the slow step (traces, curl timings); add inner timeouts; fix the query"],
 ["Server runs out of connections under a slow client flood","No ReadHeaderTimeout (Slowloris)","Set ReadHeaderTimeout; let the proxy buffer clients"],
 ["Small slowdown becomes an outage","Retries at several layers without backoff","Retry at one layer, with jitter and a budget; use circuit breakers"]],
 prod:`<p>Teams write down the timeout chain for each service (client → CDN → balancer → app → DB) and check it at review time. Load balancers and ingress controllers have documented defaults (AWS ALB idle timeout 60 s, nginx proxy_read_timeout 60 s) that apps must be configured around. Retries live in one place, usually the client or the service mesh, with budgets and circuit breakers to stop retry storms.</p>`,
 apply:`<p>Behind Caddy, reproduce the keep-alive 502: set your app's IdleTimeout to 2 s and the proxy's keep-alive to 30 s, then send requests every 2 s and count the 502s. Fix the ordering and show the 502s disappear. Then add a 25 s sleep handler and produce a 504 by setting the proxy timeout to 10 s.</p>`,
 quiz:[{q:"Load balancer idle timeout is 60 s, the app's keep-alive idle timeout is 30 s. What do you expect?",o:["Nothing","Occasional 502s from the keep-alive race","Faster requests","504s on every request"],a:1,w:"The balancer reuses a connection the app is closing. Make the app's idle timeout longer than the balancer's."},
  {q:"Which Go http.Server field protects against clients that send headers extremely slowly?",o:["WriteTimeout","ReadHeaderTimeout","IdleTimeout","MaxHeaderBytes"],a:1,w:"Without it, Slowloris-style clients can hold connections open indefinitely."},
  {q:"Three layers each retry failed calls 3 times. One request fails at the bottom. How many attempts can hit the bottom service?",o:["3","9","27","81"],a:2,w:"Retries multiply: 3 × 3 × 3. Retry at one layer, with backoff and a budget."}]
}
},
addCards:[
{id:"l9c5",hat:"p",t:"HTTP/1.1, HTTP/2, HTTP/3 and CDNs",
 pred:"Your page loads 80 small files. What changes between HTTP/1.1 and HTTP/2 in how those arrive, and what problem does HTTP/3 fix that HTTP/2 couldn't?",
 basics:`<p><b>HTTP</b> is the request/response protocol of the web. HTTP/1.1 and HTTP/2 run over TCP; HTTP/3 runs over <b>QUIC</b>, a newer transport built on UDP. A <b>CDN</b> (content delivery network) keeps copies of your content on servers close to users.</p>`,
 why:`<p>Protocol choice and caching decide how fast pages feel on real mobile networks, and CDN mistakes can leak private data. In December 2015, a caching misconfiguration at Steam showed some users' account pages, with personal details, to other users; Valve said about 34,000 users were affected. The cause was cached responses that should never have been cached.</p>`,
 how:`<p><b>HTTP/1.1</b>: one request at a time per connection, so browsers open about 6 connections per host and requests queue behind slow ones (head-of-line blocking at the HTTP level).</p>
<p><b>HTTP/2</b> (RFC 9113): many requests <b>multiplexed</b> as streams over one TCP connection, binary framing, compressed headers (HPACK). Fewer connections, less handshake cost. But one lost TCP packet stalls <i>every</i> stream until it's retransmitted (TCP head-of-line blocking), which hurts on lossy mobile networks.</p>
<p><b>HTTP/3</b> (RFC 9114) over <b>QUIC</b> (RFC 9000): streams are independent at the transport level, so a lost packet only stalls its own stream. TLS 1.3 is built in (connection setup in one round trip, 0-RTT on resumption), and connections can <b>migrate</b>, surviving a phone switching from Wi-Fi to mobile data. It runs on UDP 443, so firewalls that block UDP force a fallback to HTTP/2. The protocol is chosen via ALPN in the TLS handshake and advertised for HTTP/3 with the <code>Alt-Svc</code> header.</p>
<p><b>CDNs and caching</b>: the CDN caches responses according to <code>Cache-Control</code>. <code>public, max-age=31536000, immutable</code> for versioned static files (app.3f9a.js); <code>private</code> or <code>no-store</code> for anything personal. The <b>cache key</b> (usually host + path + some query params) decides which requests share a cached copy: if a response depends on a cookie or header that isn't in the key, one user's response can be served to another. <code>Vary</code> tells caches which request headers change the response.</p>`,
 code:[{t:"See the protocol and the cache in action",src:`curl -sI --http1.1 https://www.cloudflare.com | head -1
curl -sI --http2   https://www.cloudflare.com | head -1
curl -sI --http3   https://www.cloudflare.com | head -1    # needs a curl built with HTTP/3
curl -sI https://www.cloudflare.com | grep -iE 'alt-svc|cache-control|age|cf-cache-status|vary'
# time the same request twice: the second may be a cache HIT at the edge
for i in 1 2; do curl -s -o /dev/null -w '%{http_code} %{time_total}s\\n' https://example.com/; done`},
 {t:"Go: caching headers that can't leak personal data",src:`// static assets with content-hashed names: cache for a year everywhere
mux.Handle("/static/", http.StripPrefix("/static/", withHeader(fs,
	"Cache-Control", "public, max-age=31536000, immutable")))

// anything that depends on the logged-in user: never stored by shared caches
func account(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	// …render the user's page
}

func withHeader(h http.Handler, k, v string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set(k, v)
		h.ServeHTTP(w, r)
	})
}`,note:"Make 'personal pages are no-store' a default in your middleware, and opt public pages in to caching, not the other way round."}],
 breaks:[
 ["One user sees another user's account page","Personal response cached by a CDN or proxy (missing private/no-store, cookie not in cache key)","Set Cache-Control: private, no-store on personal routes; purge the CDN; review cache rules"],
 ["Users get old JS/CSS after a deploy","Long cache on non-versioned file names","Hash file names (app.3f9a.js) and cache them forever; keep HTML short-lived"],
 ["HTTP/3 never used","UDP 443 blocked, or no Alt-Svc header","Check <code>curl -I</code> for alt-svc; firewall rules for UDP 443; clients fall back to HTTP/2 safely"],
 ["Page slow on mobile despite HTTP/2","TCP head-of-line blocking on lossy links, too many round trips","Enable HTTP/3 at the CDN; cut the number of render-blocking requests"],
 ["CDN serves errors for minutes after the origin recovers","Errors cached (negative caching)","Short or no caching for 5xx; check the CDN's error-caching settings"]],
 prod:`<p>Most production sites terminate HTTP/2 and HTTP/3 at the CDN or load balancer and talk HTTP/1.1 or HTTP/2 to the origin. Static assets are fingerprinted and cached for a year; HTML and APIs get short TTLs or none. Teams keep cache rules in code, review them like any change, and know how to purge quickly. Personal and authenticated responses are explicitly marked private or no-store.</p>`,
 apply:`<p>Check five sites with curl for protocol (http1.1/2/3), alt-svc, cache-control and the CDN cache status header. Then audit your own app: list every route and its Cache-Control header, and fix any personal page that lacks private/no-store. Add a test that asserts account pages send no-store.</p>`,
 quiz:[{q:"What problem does HTTP/3 solve that HTTP/2 can't?",o:["Header compression","TCP head-of-line blocking: one lost packet stalling all streams","Encryption","Cookies"],a:1,w:"QUIC streams are independent at the transport layer, so loss only stalls the affected stream."},
  {q:"Which header should a page showing the logged-in user's address send?",o:["Cache-Control: public, max-age=3600","Cache-Control: private, no-store","Expires in one year","No header at all"],a:1,w:"Shared caches must never store personal responses."},
  {q:"Why does HTTP/3 sometimes silently fall back to HTTP/2?",o:["Browsers prefer HTTP/2","UDP 443 is blocked on the network","The certificate is wrong","DNS TTL"],a:1,w:"QUIC runs over UDP. Where UDP is blocked, clients use HTTP/2 over TCP."}],
 watch:"http1 vs http2 vs http3 quic explained cdn caching"},

{id:"l9c6",hat:"p",t:"IPv6, Wi-Fi, VLANs and VPNs",
 pred:"Tethering through a phone gave a PC a global IPv6 address starting with 2001:db8: (a documentation example). What is it, can devices on the internet reach your PC directly through it, and what protects you if they can?",
 basics:`<p><b>IPv6</b> is the newer internet address format: 128 bits, written like <code>2001:db8:c41e::1</code>. <b>Wi-Fi</b> is a shared radio medium, unlike a cable. A <b>VLAN</b> splits one physical switch into several separate networks. A <b>VPN</b> carries your traffic inside an encrypted tunnel to another network.</p>`,
 why:`<p>Modern networks mix all four, and each changes how you troubleshoot. IPv6 is widespread on Indian mobile networks (many phones and tethered PCs get global IPv6 addresses), and services that only listen on IPv4, or firewalls that only filter IPv4, cause confusing half-failures. Wi-Fi explains latency spikes and drops that wired connections don't have. VLANs and VPNs explain why two machines on the "same" network can't talk, or why traffic suddenly takes a different route with a smaller MTU.</p>`,
 how:`<p><b>IPv6</b>: 128-bit addresses, so every device can have a <b>globally routable</b> address, and there's usually no NAT. Hosts configure themselves (SLAAC) and use temporary privacy addresses for outgoing connections. That means the firewall, not NAT, is what stops inbound connections: on IPv6, <i>no firewall means reachable</i>. Clients with both protocols use "Happy Eyeballs" (RFC 8305), racing IPv6 and IPv4 and using whichever connects first. A broken IPv6 path then shows up as random slowness rather than failure. Link-local addresses (fe80::/10) exist on every interface and only work on that link.</p>
<p><b>Wi-Fi</b>: everyone shares the air, so only one device transmits at a time on a channel. Signal strength (RSSI, in dBm: around -50 is excellent, -70 is weak, -80 is unusable), interference, channel width and distance decide speed. 2.4 GHz reaches further but is crowded; 5 and 6 GHz are faster at shorter range. Expect more jitter and loss than on a cable, which matters for calls and long-lived connections.</p>
<p><b>Switches and VLANs</b>: a switch learns which MAC address is on which port and forwards frames only there (layer 2). VLANs (802.1Q) tag frames so one switch carries several isolated networks; "access" ports belong to one VLAN, "trunk" ports carry many. Devices on different VLANs need a router (and its firewall rules) to talk.</p>
<p><b>VPNs</b>: WireGuard (in the Linux kernel since 5.6) and IPsec create a tunnel interface with its own addresses and routes. Wrapping packets adds overhead, so the tunnel MTU is smaller (WireGuard's default is 1420), which brings back the path-MTU black hole from the hardware lap. Full-tunnel VPNs send everything through the tunnel; split-tunnel only some routes. Watch DNS: queries leaking outside the tunnel defeat the point.</p>`,
 code:[{t:"IPv6 and Wi-Fi on your own machine",src:`ip -6 addr                       # global (2xxx:/3xxx:), temporary, and link-local (fe80::) addresses
ip -6 route                      # IPv6 default route
ping -6 -c3 2606:4700:4700::1111 # Cloudflare DNS over IPv6
curl -6 -s https://ifconfig.me; echo   # your public IPv6 (often the same as your device address: no NAT)
ss -tlnp | grep -E '\\[::\\]|0.0.0.0'  # listening on IPv6 ([::]) as well as IPv4?
sudo nft list ruleset | grep -i ip6     # are there IPv6 firewall rules at all?
# Wi-Fi (on a machine with a Wi-Fi card)
nmcli device wifi list           # networks, channels, signal
iw dev                           # interface name; then: iw dev WLAN link  (signal in dBm, bitrate)`},
 {t:"WireGuard tunnel between two namespaces (lab only)",src:`# assumes the 'client' and 'server' namespaces from the hardware lab exist and can ping 10.10.0.1
umask 077; wg genkey | tee c.key | wg pubkey > c.pub; wg genkey | tee s.key | wg pubkey > s.pub
sudo ip -n server link add wg0 type wireguard; sudo ip -n client link add wg0 type wireguard
sudo ip netns exec server wg set wg0 listen-port 51820 private-key s.key peer $(cat c.pub) allowed-ips 10.99.0.2/32
sudo ip netns exec client wg set wg0 private-key c.key peer $(cat s.pub) allowed-ips 10.99.0.1/32 endpoint 10.10.0.1:51820
sudo ip -n server addr add 10.99.0.1/24 dev wg0; sudo ip -n server link set wg0 up
sudo ip -n client addr add 10.99.0.2/24 dev wg0; sudo ip -n client link set wg0 up
sudo ip netns exec client ping -c2 10.99.0.1          # through the tunnel
sudo ip netns exec client ip link show wg0 | grep mtu  # note the smaller MTU
sudo ip netns exec server tcpdump -ni veth-s -c4 udp port 51820   # on the wire: only encrypted UDP`,note:"Install the tools with <code>sudo apt install wireguard-tools</code>. Watching tcpdump on the underlying veth shows that the tunnel's contents are invisible on the wire."}],
 breaks:[
 ["Some clients slow to connect, others fine","Broken IPv6 path; Happy Eyeballs falls back after a delay","<code>curl -6</code> vs <code>curl -4</code> timings; fix IPv6 routing or the AAAA record"],
 ["Service reachable over IPv4, not IPv6","App listens only on 0.0.0.0, or the firewall drops IPv6","<code>ss -tlnp</code> for [::]; firewall rules for ip6"],
 ["A device is unexpectedly reachable from the internet","IPv6 global address with no inbound firewall","Default-deny inbound on IPv6 (router and host firewall)"],
 ["Wi-Fi calls drop, speed varies minute to minute","Weak signal, interference, crowded 2.4 GHz channel","Check dBm with iw/nmcli; move closer, switch to 5 GHz, change channel, or use a cable"],
 ["Large transfers hang only on the VPN","Tunnel MTU lower than the path assumes","<code>ping -M do -s</code> through the tunnel; set MTU/MSS clamping"],
 ["Two servers on the same switch can't talk","Different VLANs with no routing between them","Check switch port VLAN membership; route and firewall between VLANs deliberately"]],
 prod:`<p>Cloud VPCs support dual-stack IPv6, and load balancers commonly accept IPv6 from users while talking IPv4 to backends. Security groups need IPv6 rules explicitly, a frequent gap. Offices segment networks with VLANs (guests, staff, servers, cameras) and put firewalls between them. Remote access has moved from flat VPNs toward identity-aware access (zero trust), but WireGuard and IPsec tunnels still connect sites and clouds. Their MTU and routing are the usual suspects in odd failures.</p>`,
 apply:`<p>On your PC, list every IPv6 address and identify which are global, temporary and link-local. Check whether any service you run listens on IPv6 and whether your firewall has IPv6 rules. Then build the WireGuard tunnel between the lab namespaces and show with tcpdump that only encrypted UDP crosses the veth link.</p>`,
 quiz:[{q:"On IPv6 without NAT, what stops strangers connecting to your PC's open ports?",o:["Nothing can; IPv6 is private","The firewall (host or router)","DNS","TLS"],a:1,w:"With global addresses and no NAT, an inbound default-deny firewall is the protection."},
  {q:"Wi-Fi signal shows -78 dBm. What should you expect?",o:["Excellent, full speed","Weak: low speed, retries, possible drops","No effect","Faster than a cable"],a:1,w:"Around -50 dBm is excellent, -70 weak, -80 near unusable."},
  {q:"Big downloads hang only when the VPN is on; small requests work. Likely cause?",o:["DNS","MTU: the tunnel's smaller packet size and blocked ICMP","Wrong password","Slow CPU"],a:1,w:"Tunnel overhead lowers the MTU (WireGuard defaults to 1420); fix with a lower MTU or MSS clamping."}],
 watch:"ipv6 explained wireguard vpn vlan basics"}
],
lab:{t:"Put Paperly behind a real proxy, then stretch the network",
 setupNote:`<p>Part 1 uses Docker Compose with Caddy in front of Paperly. Part 2 reuses the network namespaces from the hardware lap.</p>`,
 setup:`# Part 1: add Caddy in front of Paperly (compose override)
cd ~/stationery-commerce
cat > compose.proxy.yaml <<'YAML'
services:
  caddy:
    image: caddy:2
    ports: ["127.0.0.1:8443:443"]
    volumes: ["./Caddyfile:/etc/caddy/Caddyfile:ro"]
    depends_on: [web]
YAML
cat > Caddyfile <<'CADDY'
shop.localhost {
	tls internal
	reverse_proxy web:8080
}
CADDY
docker compose -f compose.yaml -f compose.proxy.yaml up -d
curl -vk --resolve shop.localhost:8443:127.0.0.1 https://shop.localhost:8443/ -o /dev/null 2>&1 | grep -E 'SSL connection|ALPN|subject|HTTP/'`,
 steps:[
 {s:"Inspect the edge: with curl -v and openssl s_client against Caddy, record the TLS version, the negotiated protocol (ALPN: h2 or http/1.1), the certificate's issuer and validity, and the curl timing breakdown.",ok:"A short table: TLS version, ALPN, issuer, expiry, and dns/connect/tls/ttfb timings.",h:["Caddy's local CA is untrusted by curl, hence <code>-k</code>. Note what -k actually turns off.","Card 1 has the timing format string."]},
 {s:"Prediction test: read clientIP in internal/platform/httpserver/server.go, predict what the login limiter sees behind Caddy, then prove it: fail logins from two different clients (your PC, and a second container on the compose network) through the proxy and check whether they share one limit.",ok:"Evidence (status codes, Retry-After headers, log lines) that both clients hit the same bucket, or that they don't, with an explanation.",h:["A second client: <code>docker run --rm --network stationery-commerce_default curlimages/curl …</code> against caddy.","Paperly's limiter allows 10 attempts per key per 15 minutes."]},
 {s:"Fix it: implement the trusted-proxy ClientIP from card 3 (trusting only the compose network's range), with tests for a spoofed header from a direct client, a real proxied request, and a forged left-most value through the proxy.",ok:"Tests pass; behind Caddy each client gets its own bucket; a direct request with a fake X-Forwarded-For is ignored.",h:["Find the compose network's subnet: <code>docker network inspect stationery-commerce_default | grep Subnet</code>.","Make the trusted ranges configuration, not code constants."]},
 {s:"Timeout drills: reproduce a 502 by stopping the web container, a 504 with a deliberately slow handler and a short Caddy timeout, and the keep-alive race 502 (app IdleTimeout shorter than the proxy's keep-alive). Then set the chain correctly.",ok:"For each: the error seen, the log or header that proved the cause, and the fix. A written timeout chain (DB < handler < server < proxy < client).",h:["Caddy: <code>transport http { read_timeout 10s keepalive 30s }</code> inside reverse_proxy.","Send a request every 2 seconds in a loop to hit the keep-alive race."]},
 {s:"Stretch the network: in the namespace lab, add 100 ms delay and 1% loss with tc netem, compare curl timings and an iperf3 transfer before and after, then build the WireGuard tunnel from card 6 and show the smaller MTU and encrypted traffic with tcpdump.",ok:"Before/after table for latency and throughput, the tunnel ping, its MTU, and a tcpdump showing only UDP 51820 on the wire.",h:["<code>sudo ip netns exec server iperf3 -s -D</code> then <code>sudo ip netns exec client iperf3 -c 10.10.0.1 -t 10</code>.","Remove netem with <code>tc qdisc del dev IFACE root</code>."]}
 ],
 accept:["Paperly runs behind Caddy over HTTPS, and you can explain every line of curl -v output.","Proof of the shared-bucket bug (or that it doesn't occur) and a tested trusted-proxy fix.","Three reproduced proxy errors (502, 504, keep-alive 502) with causes and fixes, and a written timeout chain.","Latency and loss measurements and a working WireGuard tunnel in the namespace lab."],
 stretch:"Enable HTTP/3 in Caddy (it serves HTTP/3 on UDP 443 by default when the port is published as UDP too), confirm with curl --http3 or a browser, and compare page timings over the netem link with HTTP/2."
},
boss:["Explain step by step what happens between typing a URL and the handler running: DNS, TCP, TLS (with ALPN), proxy, app. Give the round trips involved.","Why is X-Forwarded-For dangerous, and how do you use it safely? Write the rule for picking the client IP.","Users report intermittent 502s and nothing in app logs. List your hypotheses in order and the evidence that would confirm each."]
};
