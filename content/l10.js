/* Lap l10 "Threat modeling and modern auth": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l10={
goal:"Find design flaws before writing code, and use OAuth, OIDC and JWT without the classic mistakes; defend against SSRF and dangerous uploads.",
res:[["OWASP Threat Modeling Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html"],["Threat Modeling Manifesto","https://www.threatmodelingmanifesto.org/"],["OAuth 2.0 simplified (Aaron Parecki)","https://www.oauth.com/"],["OAuth 2.0 Security Best Current Practice (RFC 9700)","https://www.rfc-editor.org/rfc/rfc9700"],["OWASP JWT Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html"],["OWASP SSRF Prevention Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html"]],
cards:{
l10c1:{
 basics:`<p><b>Threat modeling</b> is a structured way to ask "what could go wrong?" about a design before (or while) building it. You draw how data flows, mark where trust changes, and walk through categories of attack at each point.</p>`,
 why:`<p>Most expensive security bugs are design flaws, not typos: an API that trusts a price sent by the client, a password-reset flow that leaks whether an email exists, an internal service reachable from the internet. Code review rarely catches these because each line looks fine. A 30-minute threat model on a whiteboard finds them while they're cheap to fix, and "how would you threat-model this?" is a common senior interview question.</p>`,
 how:`<p><b>Four questions</b> (from the Threat Modeling Manifesto): What are we working on? What can go wrong? What are we going to do about it? Did we do a good enough job?</p>
<p><b>Data flow diagram</b>: external entities (customer, admin, payment provider), processes (web app, worker), data stores (Postgres, object storage), and arrows for data flows. Draw <b>trust boundaries</b> where data crosses from less to more trusted: browser → server, internet → admin area, app → third party, app → database.</p>
<p><b>STRIDE at each boundary</b>:</p>
<ul><li><b>S</b>poofing: pretending to be someone (stolen session, forged webhook)</li>
<li><b>T</b>ampering: changing data (client-side price, modified cart)</li>
<li><b>R</b>epudiation: denying an action (no audit trail)</li>
<li><b>I</b>nformation disclosure: leaks (IDOR, verbose errors)</li>
<li><b>D</b>enial of service: exhausting resources (expensive search, login floods)</li>
<li><b>E</b>levation of privilege: customer becomes admin</li></ul>
<p><b>Rank and decide</b>: likelihood × impact. For each threat: mitigate (and name the control and test), accept (with a written reason and an owner), or transfer (for example to the payment provider). Output: a short table in the repo, revisited when the design changes.</p>`,
 code:[{t:"A threat table you can keep in the repo (docs/threat-model.md)",src:`# Threat model: checkout (2026-12)
Boundary: browser -> web app (POST /checkout)

| # | STRIDE | Threat                                   | Likelihood | Impact | Control (where)                                 | Test |
|---|--------|------------------------------------------|------------|--------|-------------------------------------------------|------|
| 1 | T      | Client changes price/qty in the form     | High       | High   | Prices recomputed from DB in tx (commerce.go)   | TestCheckoutIgnoresClientPrice |
| 2 | S      | CSRF places an order as the victim       | Medium     | Medium | SameSite=Lax + CSRF token (verifyCSRF)          | TestCheckoutRequiresCSRF |
| 3 | D      | Double submit creates two orders         | High       | Medium | Idempotency key + unique index                  | TestCheckoutIdempotent |
| 4 | I      | Order page readable by other users       | Medium     | High   | user_id in every order query, 404               | TestOrderDetailOtherUser404 |
| 5 | R      | Admin denies cancelling an order         | Low        | Medium | audit_events in same tx                         | TestCancelWritesAudit |
| 6 | E      | Customer reaches admin order update      | Low        | High   | requireAdmin middleware                         | TestAdminRoutesRequireAdmin |
Accepted: payment fraud handled by the payment provider (transfer). Owner: you. Review: when checkout changes.`,note:"Every 'mitigate' row names where the control lives and the test that proves it. A threat model without tests decays into a wish list."}],
 breaks:[
 ["Customers pay any price they like","Server trusts client-sent prices or totals","Recompute from the database inside the transaction; test it"],
 ["Webhook endpoint accepts fake 'payment succeeded' events","No signature verification on a trust boundary","Verify provider signatures and timestamps; fetch status from the provider"],
 ["Internal admin panel reachable from the internet","Trust boundary not drawn, so not enforced","Network restriction plus authentication; separate admin host"],
 ["Threat model written once, never updated","Treated as a document, not a practice","Review on design changes; link threats to tests that run in CI"],
 ["Team argues about unlikely threats for hours","No ranking","Likelihood × impact; time-box; accept low-risk items explicitly"]],
 prod:`<p>Teams threat-model new features during design review (often a lightweight template in the design doc), keep a living threat model for the core system, and use tools like OWASP Threat Dragon or Microsoft's Threat Modeling Tool when diagrams get large. Security teams prioritise reviews for features that cross trust boundaries: payments, authentication, file handling, admin functions, integrations.</p>`,
 apply:`<p>Draw your app's checkout data flow (browser, web app, Postgres, admin, payment provider) with trust boundaries, run STRIDE at each boundary, and write the table above with your own findings. For every "mitigate" row, find or write the test.</p>`,
 quiz:[{q:"A customer changes the price field in the checkout form before submitting. Which STRIDE category?",o:["Spoofing","Tampering","Repudiation","Denial of service"],a:1,w:"Never trust client-sent prices; recompute server-side."},
  {q:"Which control mainly addresses Repudiation?",o:["Encryption","Audit logs tied to authenticated identities","Rate limiting","CSP"],a:1,w:"You can't prove who did what without a trustworthy record."},
  {q:"What makes a 'mitigated' threat believable months later?",o:["A long description","A named control and an automated test that proves it","A manager's approval","A diagram"],a:1,w:"Tests keep threat-model claims true as code changes."}]
},
l10c2:{
 basics:`<p><b>OAuth 2.0</b> lets an app get limited access to an API on a user's behalf (an access token). <b>OpenID Connect</b> (OIDC) adds sign-in on top: an <b>ID token</b> saying who the user is. "Sign in with Google" is OIDC.</p>`,
 why:`<p>Sign-in flows are where small validation gaps become account takeovers. In 2020 researcher Bhavuk Jain found that Sign in with Apple would issue a valid token for any email address the requester asked for, which could have allowed takeover of accounts on third-party apps using it; Apple paid a $100,000 bounty. In 2023, an attacker group Microsoft calls Storm-0558 used a stolen consumer signing key to forge tokens that a validation flaw let through for enterprise mailboxes; the US Cyber Safety Review Board's report was sharply critical. Getting the flow and the checks exactly right matters.</p>`,
 how:`<p><b>Use the authorization code flow with PKCE</b> (RFC 9700 says so for all clients):</p>
<ol><li>Your app redirects the browser to the identity provider with client_id, an exactly registered redirect_uri, scope <code>openid email</code>, a random <b>state</b>, a random <b>nonce</b>, and a PKCE <b>code_challenge</b> (SHA-256 of a random verifier you keep).</li>
<li>The user logs in at the provider (your app never sees the password; MFA is the provider's job).</li>
<li>The provider redirects back with a short-lived <b>code</b> and the same state.</li>
<li>Your server checks the state, then exchanges the code plus the <b>code_verifier</b> for tokens over a back channel.</li>
<li>Your server verifies the ID token (next point), then creates its own normal session.</li></ol>
<p><b>Verify the ID token</b>: signature with the provider's published keys (JWKS), <code>iss</code> is the expected provider, <code>aud</code> is <i>your</i> client id, <code>exp</code> in the future, <code>nonce</code> equals what you sent. Then decide what links accounts: use the provider's stable <code>sub</code>, and only trust <code>email</code> if <code>email_verified</code> is true.</p>
<p><b>What each check stops</b>: state stops login CSRF (an attacker making you complete <i>their</i> login); PKCE stops stolen-code replay; aud stops tokens minted for another app; nonce stops token replay; exact redirect URIs stop codes being sent to an attacker's site. Never use the old implicit flow.</p>`,
 code:[{t:"Go: OIDC login with golang.org/x/oauth2 and coreos/go-oidc",src:`provider, _ := oidc.NewProvider(ctx, "http://localhost:8081/realms/paperly") // issuer URL
oauthCfg := oauth2.Config{
	ClientID: clientID, ClientSecret: clientSecret,
	RedirectURL: "http://localhost:8080/auth/callback",
	Endpoint:    provider.Endpoint(),
	Scopes:      []string{oidc.ScopeOpenID, "email"},
}
verifier := provider.Verifier(&oidc.Config{ClientID: clientID}) // checks iss, aud, exp, signature

func login(w http.ResponseWriter, r *http.Request) {
	state, nonce, pkce := randomHex(16), randomHex(16), oauth2.GenerateVerifier()
	saveShortLivedCookie(w, "oidc", state+"|"+nonce+"|"+pkce) // HttpOnly, Secure, SameSite=Lax, 10 min
	url := oauthCfg.AuthCodeURL(state, oidc.Nonce(nonce), oauth2.S256ChallengeOption(pkce))
	http.Redirect(w, r, url, http.StatusFound)
}

func callback(w http.ResponseWriter, r *http.Request) {
	state, nonce, pkce, ok := readAndDeleteCookie(r, w, "oidc")
	if !ok || r.URL.Query().Get("state") != state {
		http.Error(w, "invalid login attempt", http.StatusBadRequest) // login CSRF or expired
		return
	}
	tok, err := oauthCfg.Exchange(r.Context(), r.URL.Query().Get("code"), oauth2.VerifierOption(pkce))
	if err != nil { http.Error(w, "login failed", http.StatusBadGateway); return }
	raw, _ := tok.Extra("id_token").(string)
	idt, err := verifier.Verify(r.Context(), raw)
	if err != nil || idt.Nonce != nonce { http.Error(w, "login failed", http.StatusUnauthorized); return }
	var claims struct{ Email string; Verified bool \`json:"email_verified"\` }
	_ = idt.Claims(&claims)
	user := findOrLinkUser(idt.Subject, claims.Email, claims.Verified) // key on sub, trust email only if verified
	createSession(w, r, user.ID)                                       // your normal server session
	http.Redirect(w, r, "/", http.StatusFound)
}`,note:"Libraries do the cryptography; your job is to pass the right options and never skip a check. Test the failure paths: wrong state, wrong audience, expired token."}],
 breaks:[
 ["Victim ends up logged into the attacker's account","State parameter missing or not checked","Random state per login, stored in a short-lived cookie, compared on callback"],
 ["Token for another app accepted","aud not checked against your client id","Use a verifier configured with your client id"],
 ["Attacker links their identity to a victim's account by email","Trusting unverified email claims to link accounts","Key on sub; require email_verified; confirm linking with the existing password or email"],
 ["Authorization code delivered to an attacker's site","Wildcard or loosely matched redirect URIs","Exact redirect URI registration"],
 ["Stolen code exchanged by an attacker","No PKCE","PKCE with S256 on every flow"]],
 prod:`<p>Production apps usually delegate login to an identity provider (Auth0, Okta, Keycloak, Cognito, Google/Microsoft for workforce) and keep their own short server sessions afterwards. Enterprise customers expect SSO via OIDC or SAML. Teams pin provider issuers, rotate client secrets, monitor provider status, and keep a break-glass admin login for when the provider is down.</p>`,
 apply:`<p>Run Keycloak locally in Docker, register your app as a client, and implement the login and callback above on a branch. Write tests (or scripted manual checks) for a tampered state, a token issued for a different client, and an expired token, all of which must fail.</p>`,
 quiz:[{q:"What does the state parameter protect against?",o:["Token theft from the DB","Login CSRF: an attacker making you complete their login","XSS","SQL injection"],a:1,w:"Generate a random state per login and reject mismatches."},
  {q:"Which ID token claim confirms the token was issued for YOUR app?",o:["sub","aud","iat","name"],a:1,w:"A genuine token for another app must be rejected."},
  {q:"What does PKCE add to the authorization code flow?",o:["Encryption of the ID token","Proof that whoever exchanges the code is the same client that started the flow","Faster logins","Refresh tokens"],a:1,w:"A stolen code is useless without the verifier the client kept."}]
},
l10c3:{
 basics:`<p>A <b>JWT</b> (JSON Web Token) is a signed bundle of claims, like "user 42, role customer, expires 10:30", in three base64 parts. Servers can verify it without a database lookup. A <b>server session</b> is a random id that points to a row in your database.</p>`,
 why:`<p>"Let's switch to JWTs for scalability" is one of the most common architecture proposals, and it often makes a simple app less secure. JWT libraries have had classic vulnerabilities: in 2015, Tim McLean showed several libraries accepted tokens with <code>alg: none</code> (no signature) or could be tricked into verifying an RSA-signed token with the public key as an HMAC secret. And because JWTs are valid until they expire, a stolen one can't simply be revoked.</p>`,
 how:`<p><b>What a JWT is</b>: header (algorithm), payload (claims), signature. It's <b>signed, not encrypted</b>: anyone holding it can read the claims (decode the middle part). Don't put secrets or personal data in it.</p>
<p><b>Verification must</b>:</p>
<ul><li>accept only the algorithm you expect (never "whatever the header says")</li>
<li>check the signature with the right key (rotated via JWKS key ids)</li>
<li>check <code>exp</code> and <code>nbf</code> (allowing small clock skew)</li>
<li>check <code>iss</code> and <code>aud</code></li>
<li>reject tokens over a sane size</li></ul>
<p><b>The trade-off</b>: JWTs avoid a DB lookup per request, but <b>revocation</b> is hard. Logout, a password change or a stolen laptop can't invalidate a token until it expires. The workarounds (short-lived access tokens of a few minutes, rotating refresh tokens, a deny-list checked on each request) rebuild server-side state with more moving parts.</p>
<p><b>Storage</b>: tokens in <code>localStorage</code> are readable by any script on the page, so one XSS steals them. HttpOnly cookies keep them away from scripts (but then you need CSRF protection, as with sessions).</p>
<p><b>When each fits</b>: one server-rendered app with one database → server sessions (what Paperly does) are simpler and revocable. Service-to-service calls, third-party APIs and short-lived delegated access → JWTs fit well.</p>`,
 code:[{t:"Go: verify a JWT strictly (golang-jwt/jwt/v5)",src:`import "github.com/golang-jwt/jwt/v5"

func verify(tokenStr string, key *rsa.PublicKey) (*jwt.RegisteredClaims, error) {
	if len(tokenStr) > 8192 {
		return nil, errors.New("token too large")
	}
	claims := &jwt.RegisteredClaims{}
	_, err := jwt.ParseWithClaims(tokenStr, claims,
		func(t *jwt.Token) (any, error) { return key, nil },
		jwt.WithValidMethods([]string{"RS256"}),   // only the algorithm we expect: no 'none', no HS256 confusion
		jwt.WithIssuer("https://auth.example.com"),
		jwt.WithAudience("paperly-api"),
		jwt.WithExpirationRequired(),
		jwt.WithLeeway(30*time.Second),           // clock skew
	)
	if err != nil {
		return nil, err
	}
	return claims, nil
}`},
 {t:"See what's inside any JWT (it's not encrypted)",src:`TOKEN='eyJhbGciOi...'
echo "$TOKEN" | cut -d. -f2 | tr '_-' '/+' | base64 -d 2>/dev/null | jq .
# anyone with the token can read these claims: never put secrets or personal data in them`}],
 breaks:[
 ["Forged tokens accepted","Library allowed alg 'none' or algorithm confusion","Pin allowed algorithms; keep libraries updated"],
 ["Stolen laptop's session can't be killed","Long-lived stateless JWTs, no revocation","Short access tokens + rotating refresh tokens + revocation, or server sessions"],
 ["One XSS bug steals every user's token","Tokens stored in localStorage","HttpOnly cookies (plus CSRF protection) or server sessions"],
 ["Personal data exposed in logs and URLs","Claims treated as private; tokens logged","JWTs are readable: minimal claims, never log tokens"],
 ["Valid tokens fail on one server","Clock skew or stale signing keys","NTP on all hosts; small leeway; JWKS refresh by key id"]],
 prod:`<p>Common production pattern: an identity provider issues short-lived access tokens (5–15 minutes) as JWTs for APIs, with refresh-token rotation and reuse detection; browser apps keep a server session or a backend-for-frontend so tokens never live in page JavaScript. Signing keys rotate with overlapping validity (kid in the header), and services cache JWKS with refresh. Many teams that adopted JWTs for browser sessions moved back to server sessions for exactly the revocation reasons above.</p>`,
 apply:`<p>Write a short decision record: should your app replace server sessions with JWTs? Cover revocation, logout, XSS exposure, scaling needs and complexity. Then implement the strict verifier above and write tests that reject alg none, an HS256 token, a wrong audience and an expired token.</p>`,
 quiz:[{q:"A user reports a stolen laptop. With pure stateless JWTs (24 h expiry), what can you do immediately?",o:["Delete their session row","Very little: the token stays valid until expiry unless you add a deny-list","Change the DNS","Nothing needed"],a:1,w:"That's the revocation trade-off."},
  {q:"Why pin the accepted algorithm when verifying JWTs?",o:["Speed","To block 'alg: none' and algorithm-confusion attacks","It's required by HTTP","To shorten tokens"],a:1,w:"Never let the token's own header decide how it's verified."},
  {q:"Are JWT claims secret?",o:["Yes, they're encrypted","No: they're base64-encoded and readable by anyone holding the token","Only the expiry is secret","Only with HTTPS"],a:1,w:"Signed, not encrypted (unless you use JWE). Keep claims minimal."}]
},
l10c4:{
 basics:`<p><b>SSRF</b> (server-side request forgery): your server fetches a URL that an attacker chose, from inside your network. <b>File uploads</b> let users put arbitrary bytes on your servers, which is dangerous if you trust the file's name, type or content.</p>`,
 why:`<p>In 2019 an attacker exploited an SSRF weakness in a misconfigured web application firewall at Capital One, made it request the AWS instance metadata service (<code>169.254.169.254</code>), obtained temporary cloud credentials, and downloaded data on about 106 million people from storage buckets. Any feature that fetches a URL (image import, webhooks, link previews, PDF rendering) can become that doorway. Upload features have their own long history of stored XSS, malware hosting and server-side parsing bugs.</p>`,
 how:`<p><b>Why SSRF is powerful</b>: requests come from <i>inside</i> your network, so they can reach the cloud metadata service (credentials), internal admin panels, databases and other services that trust the internal network.</p>
<p><b>Defences</b>:</p>
<ul><li>Allowlist the hosts you expect when you can.</li>
<li>Otherwise resolve the hostname yourself and refuse private, loopback, link-local and multicast addresses, <b>at connection time</b>. Checking the URL string is not enough: DNS rebinding or redirects can change the target after your check.</li>
<li>Disable redirects, or re-check each hop.</li>
<li>Only allow http/https on standard ports.</li>
<li>Set short timeouts and size limits.</li>
<li>On AWS, require IMDSv2, which needs a session token obtained with a PUT, blocking simple SSRF GETs.</li></ul>
<p><b>Uploads</b>:</p>
<ul><li>Limit size (<code>http.MaxBytesReader</code>).</li>
<li>Check the type by <b>content</b> (magic bytes, <code>http.DetectContentType</code>), not the extension or the client's Content-Type.</li>
<li>Give files random names, never the user's (path traversal like <code>../../</code>).</li>
<li>Store them outside the web root or in object storage.</li>
<li>Serve them with the correct Content-Type and <code>X-Content-Type-Options: nosniff</code>, ideally from a separate domain.</li>
<li>Re-encode images to strip embedded payloads and metadata (EXIF can include GPS location).</li>
<li>Scan for malware if users share files with each other.</li></ul>`,
 code:[{t:"Go: an HTTP client that refuses internal addresses at connection time",src:`func safeClient() *http.Client {
	dialer := &net.Dialer{
		Timeout: 5 * time.Second,
		// Control runs after DNS resolution, on the actual IP being connected to.
		Control: func(network, address string, _ syscall.RawConn) error {
			host, _, err := net.SplitHostPort(address)
			if err != nil {
				return err
			}
			ip, err := netip.ParseAddr(host)
			if err != nil {
				return err
			}
			if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() ||
				ip.IsMulticast() || ip.IsUnspecified() || ip.Is4In6() {
				return fmt.Errorf("refusing to connect to %s", ip)
			}
			return nil
		},
	}
	return &http.Client{
		Timeout:   10 * time.Second,
		Transport: &http.Transport{DialContext: dialer.DialContext, Proxy: nil},
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }, // no redirects
	}
}
// also: only allow "http"/"https" schemes, and cap the response with io.LimitReader`,note:"169.254.169.254 is link-local, so IsLinkLocalUnicast blocks the metadata service. Test with http://127.0.0.1, http://169.254.169.254, a hostname that resolves to 10.x, and a redirect to an internal address."},
 {t:"Go: accept an image upload safely",src:`func uploadImage(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 5<<20) // 5 MB
	f, _, err := r.FormFile("image")
	if err != nil { http.Error(w, "invalid upload", http.StatusBadRequest); return }
	defer f.Close()
	head := make([]byte, 512)
	n, _ := io.ReadFull(f, head)
	switch http.DetectContentType(head[:n]) { // decided by content, not the name
	case "image/jpeg", "image/png", "image/webp":
	default:
		http.Error(w, "unsupported file type", http.StatusUnsupportedMediaType); return
	}
	f.Seek(0, io.SeekStart)
	img, _, err := image.Decode(f) // re-encode: strips metadata and anything appended
	if err != nil { http.Error(w, "invalid image", http.StatusBadRequest); return }
	name := randomHex(16) + ".png"
	out, _ := os.Create(filepath.Join(uploadDir, name)) // our name, outside the web root
	defer out.Close()
	png.Encode(out, img)
}`}],
 breaks:[
 ["URL-import feature returns cloud credentials","SSRF to the metadata service","Block link-local/private IPs at connect time; IMDSv2; allowlists"],
 ["Blocklist bypassed with a redirect or a DNS name","Checked the URL string, not the connected IP","Check in the dialer's Control function; disable redirects"],
 ["Uploaded 'image' runs as HTML/JS in browsers","Served with the wrong type, or sniffed","Validate by content, set Content-Type and nosniff, separate domain"],
 ["File overwrites another or lands outside the folder","User-supplied file names (../ traversal)","Generate random names; never join user input into paths"],
 ["Photos reveal users' home locations","EXIF metadata kept","Re-encode images to strip metadata"]],
 prod:`<p>Production systems isolate URL fetching in a dedicated egress proxy or service with strict network rules (it can reach the internet but not internal ranges), enforce IMDSv2 across cloud accounts, and log every outbound fetch. Uploads go straight to object storage via short-lived signed URLs, get processed by a separate worker (resize, re-encode, scan), and are served from a CDN domain different from the app's.</p>`,
 apply:`<p>Implement the safe client and write tests that it refuses 127.0.0.1, 169.254.169.254, a private 10.x address, and a redirect to an internal URL, while allowing a public URL. Then implement the upload handler and test it with a renamed HTML file pretending to be a .png, an oversized file and a real image.</p>`,
 quiz:[{q:"Why is 169.254.169.254 a prime SSRF target in cloud environments?",o:["It's the router","The instance metadata service can return temporary cloud credentials","It's the DNS server","It hosts logs"],a:1,w:"Block link-local addresses and require IMDSv2."},
  {q:"Why check the IP in the dialer instead of checking the URL before fetching?",o:["Speed","DNS rebinding and redirects can change the destination after a string check","Go requires it","URLs can't be parsed"],a:1,w:"Validate the address actually being connected to."},
  {q:"How should an uploaded file's type be determined?",o:["File extension","Client's Content-Type header","By inspecting the content (magic bytes), and re-encoding images","Its file name"],a:2,w:"Extension and header are attacker-controlled."}]
}
},
lab:{
 setupNote:`<p>You'll threat-model Paperly's checkout and admin, then add real single sign-on with a local identity provider, Keycloak in Docker. It's free, runs offline, and is used in production by many companies.</p>`,
 setup:`docker run -d --name keycloak -p 127.0.0.1:8081:8080 \\
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin \\
  quay.io/keycloak/keycloak:26.0 start-dev
# then open http://127.0.0.1:8081 (admin/admin, local only):
#   create realm 'paperly' -> client 'paperly-web' (OpenID Connect, client authentication ON,
#   valid redirect URI exactly http://localhost:8080/auth/callback) -> create a test user
cd ~/stationery-commerce && git switch -c oidc-lab
go get golang.org/x/oauth2 github.com/coreos/go-oidc/v3/oidc`,
 steps:[
 {s:"Draw Paperly's data flow diagram (browser, web app, Postgres, admin, manual payments) with trust boundaries, and save it in docs/.",ok:"A diagram (Mermaid or an image) with every boundary marked.",h:["Mermaid flowcharts render on GitHub and keep the diagram editable as text.","Boundaries: internet → web, customer → admin area, web → Postgres, web → payment provider."]},
 {s:"Run STRIDE at each boundary. Pick the top 5 threats and, for each, find the control in code (file and line) and the test that proves it, or mark it missing.",ok:"A threat table like card 1's, with code references and test names (or 'missing').",h:["Start with price tampering, CSRF, double submit, IDOR, admin access.","Missing tests are findings too."]},
 {s:"Run Keycloak locally, create the realm, client and a test user, then implement auth code + PKCE login on the oidc-lab branch using card 2's code, ending in a normal Paperly server session.",ok:"Logging in through Keycloak creates a Paperly session; logging out of Paperly ends it.",h:["The issuer URL is http://localhost:8081/realms/paperly (watch localhost vs 127.0.0.1: cookies and issuer must match).","Link users by the Keycloak sub; decide what happens if an email already exists as a password account."]},
 {s:"Write tests or scripted checks that fail correctly: a tampered state, a token for a different client (create a second client), an expired token, and an unverified email trying to link to an existing account.",ok:"Each case fails with a clear error and no session is created.",h:["Shorten the access/ID token lifespan in Keycloak's realm settings to test expiry quickly.","Assert behaviour: no session cookie set, error status returned."]},
 {s:"Write a decision record: after OIDC login, why keep server sessions instead of handing the browser JWTs? Include the SSRF and upload threats you found in Paperly (if it fetches URLs or accepts files) and their controls.",ok:"A decision record in docs/decisions/ with the trade-offs and what would change the decision.",h:["Card 3 covers revocation and XSS exposure.","If Paperly has no URL fetching or uploads today, record that the controls are needed before adding them."]}
 ],
 accept:["A data flow diagram with trust boundaries.","A STRIDE threat table with code references and tests.","Working OIDC login with PKCE, state and nonce, creating a server session.","Failure-path tests for state, audience, expiry and email linking.","A decision record on sessions vs JWTs."],
 stretch:"Add the SSRF-safe client from card 4 behind an 'import product image from URL' admin feature, with tests for internal addresses, redirects and oversized responses."
},
boss:["Run STRIDE on 'admin edits a product price': one threat per letter, with a control and a test for each.","Explain the authorization code flow with PKCE, and what state, nonce, aud and exact redirect URIs each prevent.","When would you choose JWTs over server sessions, and when not? Use Paperly as the example."]
};
