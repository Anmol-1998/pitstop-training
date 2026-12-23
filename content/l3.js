/* Lap l3 "Your app's attack surface": rich content merged by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l3={
goal:"Find and fix the classic web vulnerabilities in your own code (access control, injection, XSS, CSRF, leaked secrets) and lock them in with tests.",
res:[["OWASP Top 10 (2021)","https://owasp.org/Top10/"],["OWASP ASVS (what 'secure' means, as a checklist)","https://owasp.org/www-project-application-security-verification-standard/"],["PortSwigger Academy: access control, SQLi, XSS, CSRF labs (free)","https://portswigger.net/web-security/all-topics"],["Go security best practices","https://go.dev/doc/security/best-practices"],["OWASP Cheat Sheet Series","https://cheatsheetseries.owasp.org/"]],
cards:{
l3c1:{
 basics:`<p><b>Authentication</b> asks who you are; <b>authorization</b> asks what you're allowed to touch. <b>Broken access control</b> means the app checks the first but not the second. <b>IDOR</b> (insecure direct object reference) is the common form: change an id in the URL and you get someone else's data.</p>`,
 why:`<p>Broken access control has been #1 in the OWASP Top 10 since 2021. In 2019 the US title insurer First American exposed about 885 million records (bank details, tax and identity documents) because document URLs used sequential ids and anyone could change the number. In 2022 the Australian telco Optus lost data on about 9.8 million customers through an API that didn't require authentication and used enumerable ids.</p>
<p>No scanner reliably finds these, because the code "works": it returns a valid order. Only a check that this order belongs to this user makes it correct.</p>`,
 how:`<p><b>Rule</b>: every request that touches an object proves the current user may touch <i>that</i> object, on the server, every time.</p>
<p><b>Put ownership in the query</b>, not in a later if-statement that someone forgets:</p>
<pre>-- wrong: anyone logged in can read any order
SELECT … FROM orders WHERE order_number = $1
-- right: the query can't return someone else's order
SELECT … FROM orders WHERE order_number = $1 AND user_id = $2</pre>
<p><b>Return 404, not 403</b>, for objects the user can't access: 403 confirms the object exists.</p>
<p><b>Cover every verb</b>: view, update, delete, cancel, download invoice, child objects (order items fetched by order id must also check the parent's owner).</p>
<p><b>Roles</b>: admin routes check the role server-side on every request (middleware), never just by hiding links.</p>
<p><b>Mass assignment</b>: binding a request body straight onto a model lets a user set <code>role=admin</code> or <code>user_id=7</code>. Bind to a request struct with only the allowed fields.</p>
<p>Random UUIDs make enumeration harder but are <b>not</b> authorization: ids leak through emails, screenshots, logs and referrer headers.</p>`,
 code:[{t:"Go: ownership in every query, 404 on miss",src:`func (s *Server) orderDetail(w http.ResponseWriter, r *http.Request) {
	u := currentUser(r) // set by auth middleware; requireUser guarantees non-nil
	var o Order
	err := s.db.QueryRow(r.Context(),
		"SELECT order_number, status, total_minor FROM orders WHERE order_number = $1 AND user_id = $2",
		r.PathValue("number"), u.ID).Scan(&o.Number, &o.Status, &o.Total)
	if errors.Is(err, pgx.ErrNoRows) {
		http.NotFound(w, r) // same response whether it doesn't exist or isn't yours
		return
	}
	if err != nil {
		s.serverError(w, r, err)
		return
	}
	// child rows: scope them through the parent owned by this user
	rows, err := s.db.Query(r.Context(),
		"SELECT oi.product_name, oi.quantity FROM order_items oi JOIN orders o ON o.id = oi.order_id "+
		"WHERE o.order_number = $1 AND o.user_id = $2", o.Number, u.ID)
	// …
}

// bind only what the user may change (prevents mass assignment)
type updateProfileReq struct {
	FullName string \`json:"full_name"\`
	Phone    string \`json:"phone"\`
}`},
 {t:"Go test: the IDOR check as a regression test",src:`func TestOrderDetail_OtherUsersOrderIs404(t *testing.T) {
	srv, alice, bob := newFixtureWithTwoUsers(t)
	orderNo := placeOrder(t, srv, bob)

	req := httptest.NewRequest("GET", "/orders/"+orderNo, nil)
	req.AddCookie(sessionCookie(t, srv, alice)) // logged in as Alice
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("Alice read Bob's order: status %d", rec.Code)
	}
}`,note:"Write one of these for every route that takes an id, including POST routes like cancel. They're cheap and catch the regression the day someone refactors a query."}],
 breaks:[
 ["Changing a number in the URL shows another user's data","Query filters by id only","Add the owner (user_id or tenant_id) to the WHERE clause; return 404"],
 ["Cancel or delete works on other users' objects","Ownership checked on GET but not on POST/DELETE","Same check on every verb; tests per route"],
 ["Customer becomes admin via the profile form","Mass assignment: whole body bound onto the user model","Bind to a narrow request struct"],
 ["Admin pages reachable by customers who guess the URL","Role check only in the UI","Server-side role middleware on every admin route"],
 ["Invoice PDF downloadable by anyone with the link","Files served by id without an owner check","Check ownership before serving, or use short-lived signed URLs"]],
 prod:`<p>Mature teams centralise authorization (a policy function or library, such as Casbin, OPA or Cedar at scale) so the rule exists in one place, and scope every query by tenant in multi-tenant systems (Postgres row-level security is one way to make the database enforce it). They test authorization explicitly: for each route, a test as the owner, as another user and as anonymous. Bug bounty reports at most companies are dominated by IDOR findings, which tells you how often this slips through.</p>`,
 apply:`<p>List every route in your app that takes an id (path or body). For each, write the three-user test (owner, other user, anonymous) and make them pass. Keep the list in your repo as an authorization matrix.</p>`,
 quiz:[{q:"Order URLs use random UUIDs instead of 1, 2, 3. Is IDOR fixed?",o:["Yes, nobody can guess them","No: ids leak through emails, logs and referrers, so you still need the ownership check","Only on HTTPS","Only for admins"],a:1,w:"Unguessable ids make attacks harder; they aren't authorization."},
  {q:"Why return 404 rather than 403 for someone else's order?",o:["404 is faster","403 confirms the object exists","Browsers cache 403","No reason"],a:1,w:"Don't confirm existence to people who can't access it."},
  {q:"A user sends {\"full_name\":\"A\",\"role\":\"admin\"} to the profile endpoint and becomes admin. What's the bug?",o:["XSS","Mass assignment","CSRF","SQL injection"],a:1,w:"Bind only the fields a user may change."}]
},
l3c2:{
 basics:`<p><b>Injection</b> happens when user input is treated as part of a command, for example as SQL, a shell command or a template, instead of as plain data. The fix is always to keep code and data separate.</p>`,
 why:`<p>SQL injection is decades old and still causes breaches. In 2015 the UK telecom TalkTalk lost data on about 157,000 customers through SQL injection in legacy web pages, and was fined £400,000 by the UK regulator. Command injection in admin tools and image-processing scripts still turns up in bug bounty reports at large companies.</p>
<p>In Go with pgx you're safe by default if you use placeholders, but there are well-known places where placeholders can't be used, and that's exactly where injections appear.</p>`,
 how:`<p><b>Parameterised queries</b>: the SQL text and the values travel separately; the database never parses a value as SQL. In pgx, <code>$1, $2</code> placeholders do this. String concatenation or <code>fmt.Sprintf</code> into SQL is the bug.</p>
<p><b>Where placeholders don't work</b>: identifiers (column and table names), <code>ORDER BY</code> direction, <code>LIMIT</code> in some drivers, <code>IN</code> lists built by hand. Use an <b>allowlist</b>: map user choices to fixed SQL fragments, and for lists use <code>= ANY($1)</code> with an array.</p>
<p><b>LIKE patterns</b>: a placeholder stops injection, but <code>%</code> and <code>_</code> in user input still act as wildcards (a "search" for <code>%</code> returns everything and can be slow). Escape them if that matters.</p>
<p><b>Shell commands</b>: never <code>sh -c</code> with user input. <code>exec.Command(name, args...)</code> passes arguments without a shell, so <code>;</code>, <code>|</code> and <code>$(…)</code> mean nothing. Still validate arguments, because a value starting with <code>-</code> can become an option (put <code>--</code> before user values).</p>
<p><b>Templates</b>: building an html/template from user input is template injection; templates must be fixed, with user data only passed in as values.</p>`,
 code:[{t:"Go: safe queries, including the cases placeholders can't cover",src:`// values: always placeholders
rows, err := db.Query(ctx, "SELECT id, name FROM products WHERE name ILIKE '%' || $1 || '%' LIMIT 50", term)

// sort column and direction: allowlist, never user text in SQL
var sortCols = map[string]string{"price": "price_minor", "name": "name", "new": "created_at"}
col, ok := sortCols[r.URL.Query().Get("sort")]
if !ok {
	col = "created_at"
}
dir := "DESC"
if r.URL.Query().Get("dir") == "asc" {
	dir = "ASC"
}
q := "SELECT id, name FROM products WHERE status = 'published' ORDER BY " + col + " " + dir + " LIMIT 50"
rows, err = db.Query(ctx, q) // col and dir can only be our own constants

// IN lists: one array parameter
rows, err = db.Query(ctx, "SELECT id, name FROM products WHERE id = ANY($1)", ids) // ids []int64

// shell: no shell at all, and '--' before user-controlled args
out, err := exec.CommandContext(ctx, "convert", "--", uploadedPath, "-resize", "800x", outPath).CombinedOutput()`},
 {t:"Find risky spots in a codebase",src:`# SQL built with Sprintf or concatenation
grep -rnE 'Sprintf\\(.*(SELECT|INSERT|UPDATE|DELETE)|"(SELECT|UPDATE|DELETE|INSERT)[^"]*" *\\+' --include=*.go .
# shells
grep -rn 'exec.Command("sh"\\|exec.Command("bash"' --include=*.go .
# static analysis that flags both (go install github.com/securego/gosec/v2/cmd/gosec@latest)
gosec -include=G201,G202,G204 ./...`,note:"gosec G201/G202 flag SQL string building; G204 flags subprocesses with variable input. Treat findings as places to review, not automatic bugs."}],
 breaks:[
 ["' OR 1=1 -- returns all rows or errors with SQL text","Input concatenated into SQL","Placeholders; never show raw DB errors to users"],
 ["Sort parameter breaks the query or leaks data","User text used as an identifier in ORDER BY","Allowlist mapping to fixed column names"],
 ["Search for '%' is slow and returns everything","LIKE wildcards in user input","Escape % and _ (with an ESCAPE clause) or use full-text search"],
 ["File name ';rm -rf …' runs a command","User input passed through a shell","exec.Command with separate args and '--'; validate names"],
 ["Option injection: '--output=/etc/…' as a filename","User value parsed as a flag","Put '--' before user values; reject leading '-'"]],
 prod:`<p>Production code uses query builders or sqlc-style generated code that only accepts parameters, runs gosec or Semgrep in CI, gives the app's database role the least privilege it needs (so injection can't drop tables; see the ship-safely lap), and never returns database errors to clients. WAFs block obvious injection payloads at the edge, but they're a second layer: encoded or unusual payloads get through, and the code must be correct on its own.</p>`,
 apply:`<p>Run the grep and gosec commands on your codebase and review every hit. Add a search endpoint test with inputs like <code>' OR 1=1 --</code>, <code>%</code> and <code>name; DROP TABLE x</code> and assert normal, bounded results. If your app sorts by user input, implement the allowlist and test an invalid sort value.</p>`,
 quiz:[{q:"How do you safely let users choose an ORDER BY column?",o:["Pass it as $1","Escape quotes in it","Map allowed names to fixed column names and reject the rest","Lowercase it"],a:2,w:"Identifiers can't be placeholders. An allowlist is the standard fix."},
  {q:"Which Go call avoids shell injection?",o:["exec.Command(\"sh\",\"-c\",\"convert \"+file)","exec.Command(\"convert\", \"--\", file, \"out.png\")","os.system(file)","fmt.Sprintf into bash"],a:1,w:"Separate arguments never pass through a shell, and '--' stops option injection."},
  {q:"A search uses ILIKE '%' || $1 || '%'. Is it injectable?",o:["Yes, always","No: $1 is a value. But % and _ in the input still act as wildcards","Only on MySQL","Only with Unicode input"],a:1,w:"Placeholders prevent injection; wildcard behaviour is a separate (performance/correctness) issue."}]
},
l3c3:{
 basics:`<p><b>XSS</b> (cross-site scripting): attacker text ends up running as JavaScript in another user's browser. <b>CSRF</b> (cross-site request forgery): another website makes a logged-in user's browser send a request to your site, with their cookies attached.</p>`,
 why:`<p>XSS turns one page into an attack on every visitor. The 2005 "Samy" worm on MySpace used stored XSS to add over a million friend requests in about a day. In 2018 attackers injected a card-skimming script into British Airways' payment page (a third-party script compromise rather than classic XSS, but the same browser-side impact); about 400,000 customers' card details were taken and the UK regulator fined BA £20 million. A strong Content-Security-Policy is exactly the control that limits what injected or tampered scripts can do.</p>
<p>CSRF lets attackers change emails, place orders or transfer money as the victim, with no XSS needed, wherever state-changing requests rely on cookies alone.</p>`,
 how:`<p><b>Contextual escaping</b>: Go's <code>html/template</code> escapes values according to where they appear (HTML text, attributes, URLs, JavaScript, CSS). <code>{{.Description}}</code> containing <code>&lt;script&gt;</code> renders as visible text.</p>
<p>You lose that protection by:</p>
<ul><li>wrapping user data in <code>template.HTML</code>, <code>template.JS</code> or <code>template.URL</code></li>
<li>using <code>text/template</code> for HTML</li>
<li>building HTML strings by hand</li>
<li>inserting data with <code>innerHTML</code> in front-end JavaScript</li></ul>
<p><b>Stored, reflected and DOM XSS</b>: stored saves the payload (a product description); reflected echoes it from the request (a search term); DOM happens entirely in browser JavaScript.</p>
<p><b>Content-Security-Policy</b>: a response header that tells the browser which scripts may run. <code>script-src 'self'</code> plus nonces for inline scripts blocks most injected scripts even when escaping fails somewhere. Start with <code>Content-Security-Policy-Report-Only</code> to find breakage.</p>
<p><b>CSRF defences</b>: <code>SameSite=Lax</code> session cookies (browsers don't send them on cross-site POSTs), plus a per-session CSRF token in every state-changing form that the server verifies (Paperly has <code>verifyCSRF</code> on such routes), plus never changing state on GET. Checking the <code>Origin</code> header is a useful extra layer.</p>`,
 code:[{t:"Go: security headers middleware with a CSP nonce",src:`func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		nonce := randomHex(16)
		ctx := context.WithValue(r.Context(), nonceKey{}, nonce) // templates add nonce="{{.Nonce}}" to inline scripts
		h := w.Header()
		h.Set("Content-Security-Policy",
			"default-src 'self'; script-src 'self' 'nonce-"+nonce+"'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// template: user content is escaped automatically
// <p>{{.Product.Description}}</p>            <- safe
// <p>{{.Product.DescriptionHTML}}</p>        <- only if DescriptionHTML was produced by a sanitizer (bluemonday)`},
 {t:"Go: CSRF token check for state-changing requests",src:`func verifyCSRF(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u := currentUser(r)
		sent := r.FormValue("csrf_token")
		if u == nil || sent == "" || subtle.ConstantTimeCompare([]byte(sent), []byte(u.CSRFToken)) != 1 {
			http.Error(w, "invalid request", http.StatusForbidden)
			return
		}
		next(w, r)
	}
}
// every form that changes state: <input type="hidden" name="csrf_token" value="{{.CSRFToken}}">`,note:"constant-time comparison avoids leaking the token through timing. The token is tied to the session, so another site can't know it."}],
 breaks:[
 ["Script in a product description runs on the storefront","template.HTML or hand-built HTML around user input","Remove the bypass; if rich text is needed, sanitize with bluemonday and keep CSP"],
 ["Search term reflected into a JS block","Data placed inside a script without the right context","Pass data as JSON in a data attribute or a json script tag; let html/template escape"],
 ["Logged-in user's email changed after visiting another site","State change protected only by cookies","CSRF token + SameSite=Lax + Origin check"],
 ["/cart/clear triggered by an image tag","State change on GET","Use POST (with CSRF) for every change"],
 ["Adding CSP breaks the site","Inline scripts and third-party scripts everywhere","Report-Only first, move inline scripts to files or nonces, then enforce"]],
 prod:`<p>Production sites ship CSP (often nonce-based "strict CSP"), use framework defaults that escape output, sanitize any user HTML with a maintained library, and review every use of escaping bypasses in code review. Payment pages restrict third-party scripts and monitor them (PCI DSS v4 added requirements for managing payment-page scripts after incidents like BA's). CSRF is mostly handled by SameSite cookies plus framework token middleware.</p>`,
 apply:`<p>As an admin, save a product description containing <code>&lt;script&gt;alert(1)&lt;/script&gt;</code> and <code>&lt;img src=x onerror=alert(1)&gt;</code>; confirm it renders as text. Search your code for <code>template.HTML</code>, <code>text/template</code> and <code>innerHTML</code>. Add a CSP header in Report-Only mode, check the browser console for violations, then enforce it. Write a test that a state-changing POST without a CSRF token returns 403.</p>`,
 quiz:[{q:"Which of these breaks html/template's XSS protection?",o:["{{.Description}}","template.HTML(product.Description)","Using a layout template","Passing a struct"],a:1,w:"template.HTML tells Go 'this is safe, don't escape it'. Never use it on user-supplied text."},
  {q:"Why is 'never change state on GET' part of CSRF defence?",o:["GET is slower","Links and images trigger GETs from other sites without any form or token","GET can't carry cookies","It isn't"],a:1,w:"<img src=\"/cart/clear\"> on any page would fire it with the victim's cookies."},
  {q:"What does a nonce-based Content-Security-Policy add if escaping already works?",o:["Nothing","A second layer: injected scripts without the per-response nonce don't run","Faster page loads","Encryption"],a:1,w:"Defence in depth: one missed escape doesn't become code execution."}]
},
l3c4:{
 basics:`<p><b>Secrets</b> are values that grant access: database passwords, API keys, signing keys, tokens. <b>Sensitive data</b> is information about people (emails, phone numbers, addresses, payment details) that you must protect and not expose by accident.</p>`,
 why:`<p>Leaked credentials are one of the most common ways in. In 2016, attackers found AWS credentials in a private GitHub repository used by Uber engineers, used them to reach a data store, and took data on about 57 million riders and drivers. In 2022 Toyota disclosed that an access key for a customer database had been sitting in a public GitHub repository for about five years. Automated scanners watch public GitHub for new keys continuously, so a pushed secret can be abused within minutes.</p>`,
 how:`<p><b>Where secrets leak</b>:</p>
<ul><li><b>git history</b>: deleting the file in the next commit doesn't remove it, and forks and clones keep it</li>
<li><b>container image layers</b>: <code>ENV</code> or <code>COPY .env</code> is readable with <code>docker history</code></li>
<li><b>CI logs</b>: echoing variables</li>
<li><b>application logs</b>: logging a config struct or request</li>
<li><b>error pages</b>: stack traces with connection strings</li>
<li><b>front-end bundles</b>: keys shipped to browsers</li>
<li><b>chat and tickets</b>: pasted .env files</li></ul>
<p><b>Rules</b>: secrets come from the environment or a secret manager at runtime (AWS Secrets Manager, Vault, Kubernetes Secrets with encryption, Doppler). <code>.env</code> is in <code>.gitignore</code>, with a committed <code>.env.example</code> that has no real values. Scan every commit (gitleaks, GitHub push protection). Scope each key to the minimum permissions, and give each environment its own.</p>
<p><b>When a secret leaks, rotate it</b>, always and first. Then remove it from history if you like, but assume it's compromised the moment it was pushed. Check the provider's access logs for use.</p>
<p><b>Sensitive data</b>: collect less; mask it in logs (<code>n***@mail.com</code>); show generic errors to users with a request id; encrypt backups; know where personal data lives. India's Digital Personal Data Protection Act (2023) adds legal obligations for personal data and breach notification.</p>`,
 code:[{t:"Find secrets before they ship",src:`# scan the working tree and full git history (https://github.com/gitleaks/gitleaks)
gitleaks detect --source . -v
gitleaks detect --source . --log-opts="--all"      # every branch and commit
# block commits locally
gitleaks protect --staged -v                        # wire into a pre-commit hook
# what's baked into an image?
docker history --no-trunc paperly:latest | grep -iE 'env|secret|key|password'
# is .env ignored?
git check-ignore -v .env || echo ".env is NOT ignored"`},
 {t:"Go: config from the environment, never logged",src:`type Config struct {
	DatabaseURL string
	SMTPPass    string
}

func Load() (Config, error) {
	c := Config{DatabaseURL: os.Getenv("DATABASE_URL"), SMTPPass: os.Getenv("SMTP_PASS")}
	if c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL is required")
	}
	return c, nil
}

// LogValue makes slog print a redacted version if someone logs the whole config
func (c Config) LogValue() slog.Value {
	return slog.GroupValue(slog.String("database_url", redactURL(c.DatabaseURL)), slog.String("smtp_pass", "[redacted]"))
}

func redactURL(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return "[unparseable]"
	}
	if _, has := u.User.Password(); has {
		u.User = url.UserPassword(u.User.Username(), "xxxxx")
	}
	return u.String()
}`,note:"Implementing slog.LogValuer means even an accidental <code>log.Info(\"config\", \"cfg\", cfg)</code> can't print the secret."}],
 breaks:[
 ["Key found on public GitHub, cloud bill spikes","Secret committed (even briefly) to a public repo","Rotate immediately; check provider logs; enable push protection and gitleaks"],
 ["Password visible to anyone who pulls the image","ENV or COPY of secrets in the Dockerfile","Inject at runtime (env, secret mounts); rebuild and rotate"],
 ["DB connection string in an error page","Raw errors and stack traces shown to users","Generic error + request id for users; details only in logs"],
 ["Customer emails and phones all over the logs","Logging whole request bodies or user objects","Log ids, not personal data; mask what must be logged"],
 ["Same key used in dev, staging and prod","One leak exposes everything","Separate keys per environment with minimal scope"]],
 prod:`<p>Production teams keep secrets in a manager with access logs and automatic rotation, inject them at runtime, prefer short-lived credentials (cloud IAM roles, OIDC for CI) over long-lived keys, and run secret scanning on every push. GitHub's push protection blocks many known key formats before they land. Incident runbooks start with "rotate, then investigate". Personal data handling is mapped and minimised, because a breach of data you didn't need is the most avoidable kind.</p>`,
 apply:`<p>Run gitleaks over your repo's full history and over a built image. Fix anything found (rotate first). Add a pre-commit hook or CI job that runs gitleaks, implement LogValue redaction on your config struct, and write a test that logging the config doesn't output the password.</p>`,
 quiz:[{q:"A DB password was committed, then deleted in the next commit. What now?",o:["Nothing, it's deleted","Rotate the password: it's still in history and possibly in clones","Force-push only","Make the repo private"],a:1,w:"Assume it's compromised and rotate; history rewriting is optional cleanup."},
  {q:"What should a user see when a query fails in production?",o:["The SQL error","The full stack trace","A generic message with a request id","A blank page"],a:2,w:"Details go to logs by request id; users and attackers get nothing useful."},
  {q:"Where can you see a secret that was set with ENV in a Dockerfile?",o:["Nowhere, it's encrypted","docker history / docker inspect on the image","Only at runtime","Only in the registry UI"],a:1,w:"Image metadata and layers are readable by anyone who can pull the image."}]
}
},
lab:{
 setupNote:`<p>You're attacking your own app, which you're authorized to do. Create two customer accounts (A and B) and one admin. Keep notes of every request you send.</p>`,
 setup:`cd ~/stationery-commerce && docker compose up -d --build
# list every route that takes an id or changes state
grep -n 'mux.HandleFunc' internal/platform/httpserver/server.go | grep -E '\\{|POST'
# risky patterns to review
grep -rn 'template.HTML\\|text/template' --include=*.go internal | head
grep -rnE 'Sprintf\\(.*(SELECT|UPDATE|DELETE|INSERT)' --include=*.go internal | head
gitleaks detect --source . -v 2>/dev/null | tail -5 || echo "install gitleaks first"`,
 steps:[
 {s:"Access control: as user B place an order. As user A, request B's order page and every POST route that takes an order number (cancel). As a customer, request each /admin route. Record each status code.",ok:"An authorization matrix: route × (owner, other user, anonymous, customer-on-admin) with the observed status, and any route that returns data it shouldn't.",h:["Copy A's session cookie from the browser dev tools and use curl -b 'session=…'.","POST routes also need a valid CSRF token for A's session, which is part of the test."]},
 {s:"Injection: send ' OR 1=1 --, %, and very long strings to search and filters. Review every Query/Exec call found by the grep for concatenation, and check how sorting is implemented.",ok:"A list of every query built with variable SQL text and why each is safe (allowlist) or not; search behaves normally for the payloads.",h:["gosec -include=G201,G202 ./... speeds up the review.","Placeholders make LIKE safe from injection, but think about % and _."]},
 {s:"XSS: as admin, save product descriptions containing a script tag and an onerror image. View them on the storefront. Then check the response headers for a Content-Security-Policy.",ok:"Screenshots or HTML showing the payload rendered as text, the list of template.HTML uses (should be none on user data), and the CSP header value (or its absence).",h:["curl -sI http://127.0.0.1:8080/ | grep -i content-security","If there's no CSP, add one in Report-Only first and check the browser console."]},
 {s:"CSRF and secrets: confirm every state-changing form has a CSRF token and the cookie's SameSite value; try a POST without the token. Run gitleaks on the full history and on the built image.",ok:"A POST without a token returns 403; cookie flags recorded; gitleaks results reviewed (and anything real rotated).",h:["Cookie flags are visible in curl -i Set-Cookie headers after login.","docker history --no-trunc on the web image."]},
 {s:"For each real finding, fix it and add a regression test that asserts the blocked behaviour (404 for other users' objects, 403 without CSRF, escaped output). If you found nothing, write the tests anyway so it stays that way.",ok:"New tests in the repo covering the authorization matrix and the XSS/CSRF checks, all passing.",h:["Card 1 has the test shape for IDOR.","Assert behaviour (status, escaped text present), not exact HTML."]}
 ],
 accept:["An authorization matrix for every id-taking and state-changing route, with tests.","Review notes for every dynamically built SQL statement.","XSS payloads proven inert, and a CSP header (Report-Only or enforced).","CSRF enforcement tested; gitleaks run over history and image."],
 stretch:"Run OWASP ZAP's baseline scan against your local app (see the incident lap) and triage its findings against what you found by hand. Note what each approach missed."
},
boss:["Explain IDOR to a junior developer with a Paperly example, the one-line fix, and the test that keeps it fixed.","Why can't ORDER BY use a placeholder, and what do you do instead? Show the code shape.","A key was pushed to a public repo 10 minutes ago. List your actions in order."]
};
