/* Lap l2 "Login under attack": rich content merged onto the base lap by id. */
window.PIT_RICH=window.PIT_RICH||{};
window.PIT_RICH.l2={
goal:"Know how login gets attacked, store passwords and sessions correctly, and design defences that still hold against thousands of rotating IPs.",
res:[["OWASP Password Storage Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html"],["OWASP Session Management Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html"],["OWASP Authentication Cheat Sheet","https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"],["PortSwigger Academy: authentication labs (free)","https://portswigger.net/web-security/authentication"],["Have I Been Pwned: Pwned Passwords API","https://haveibeenpwned.com/API/v3#PwnedPasswords"],["Go: golang.org/x/time/rate","https://pkg.go.dev/golang.org/x/time/rate"]],
cards:{
l2c1:{
 basics:`<p><b>Authentication</b> proves who you are (login). Attackers who can't break the code attack the login itself: guessing passwords, or trying passwords leaked from other websites. Each style of attack leaves a different pattern in your logs.</p>`,
 why:`<p>Most account takeovers don't need a clever exploit, just a password that works. In 2023, attackers used credential stuffing (passwords leaked from other sites) to get into about 14,000 23andMe accounts, then reached data on roughly 6.9 million people through a relatives feature. In 2024, a wave of breaches at companies using Snowflake (Ticketmaster and AT&T among them) traced back to stolen customer credentials on accounts without MFA, according to Mandiant's investigation.</p>
<p>If you can tell the three attack shapes apart from logs, you pick the right defence. If you can't, you add the wrong limit and the attack continues.</p>`,
 how:`<table><tbody>
<tr><td><b>Brute force</b></td><td>many passwords → one account</td><td>log signal: many failures for one user, often from few IPs</td><td>stopped by: per-account throttling with backoff</td></tr>
<tr><td><b>Password spraying</b></td><td>one or two common passwords (Welcome@123, Summer2026!) → many accounts, slowly</td><td>one failure per account across many accounts in a short window</td><td>stopped by: breached/common-password checks at signup, alerts on distinct accounts failing</td></tr>
<tr><td><b>Credential stuffing</b></td><td>leaked email+password pairs, each tried once, usually from rotating residential IPs</td><td>many accounts, about one attempt each, unusual <i>success</i> rate, no prior page load, odd user agents</td><td>stopped by: MFA, breached-password checks, bot detection, alerting on success spikes</td></tr>
</tbody></table>
<p>Stuffing works because people reuse passwords. The attacker's success rate per pair is low (often well under 1%), so they need volume, which means many IPs and automation. That volume and automation are what you detect.</p>
<p>A fourth pattern to know: <b>account enumeration</b>, discovering which emails are registered (from different error messages, response times, or the signup and password-reset forms). It feeds all three attacks with a cleaner target list.</p>`,
 code:[{t:"Tell the attacks apart from JSON login logs",src:`# failures per account in the last log file: brute force shows one account with a huge count
jq -r 'select(.path=="/login" and .status==401) | .user' web.log | sort | uniq -c | sort -rn | head
# accounts touched per IP: spraying/stuffing from one source shows many distinct accounts
jq -r 'select(.path=="/login") | [.ip,.user] | @tsv' web.log | sort -u | cut -f1 | uniq -c | sort -rn | head
# success rate per hour: stuffing raises successes from IPs never seen before
jq -r 'select(.path=="/login") | [.time[0:13], (.status<400)] | @tsv' web.log |
  awk -F'\\t' '{n[$1]++; if($2=="true") ok[$1]++} END{for(h in n) printf "%s %d attempts %.1f%% ok\\n", h, n[h], 100*ok[h]/n[h]}' | sort`,note:"These assume the user field holds the attempted email even on failure. If your logs don't record it, that's the first gap to fix."}],
 breaks:[
 ["Per-account lockout in place, accounts still taken over","Credential stuffing: each account tried once","Add MFA and breached-password checks; alert on login successes from new IPs and devices"],
 ["Real users locked out during an attack","Hard lockout per account (attackers can lock anyone)","Use progressive delay or a challenge instead of lockout"],
 ["Attack invisible on the failures dashboard","Watching totals, not distinct accounts or success rate","Add panels for distinct accounts failing and login success rate"],
 ["Attackers know which emails exist","Different messages or timing for unknown user vs wrong password; reset form says 'no such account'","Same message and similar timing everywhere; reset form always says 'if the account exists, we sent an email'"]],
 prod:`<p>Production teams treat login as a monitored attack surface: dashboards for failure rate, distinct accounts failing, success rate by ASN and country, and new-device logins. Bot-management products (Cloudflare, Akamai, AWS WAF Bot Control) score requests using device and behaviour signals. The strongest single control is MFA, especially phishing-resistant MFA (passkeys/WebAuthn), which makes a stolen password alone useless.</p>`,
 apply:`<p>Generate traffic in your app for all three attack shapes (a script hitting one account 30 times; one password against 30 accounts; 30 different account/password pairs) with different user agents. Run the three queries and show how each attack stands out in a different query.</p>`,
 quiz:[{q:"Each account is tried once, using pairs leaked from another site. Which attack is this?",o:["Brute force","Password spraying","Credential stuffing","Session fixation"],a:2,w:"Stuffing replays leaked pairs and succeeds where people reused passwords."},
  {q:"Which defence does almost nothing against credential stuffing?",o:["A per-account attempt limit","Checking passwords against breach lists","MFA","Alerting on unusual login success"],a:0,w:"Stuffing tries each account about once, so a per-account limit never triggers."},
  {q:"Your reset form says 'No account with that email'. What's the risk?",o:["None","Account enumeration: attackers learn which emails are registered","It slows login","It breaks SSO"],a:1,w:"Use one neutral message: 'If an account exists, we've sent a reset link.'"}]
},
l2c2:{
 basics:`<p>A <b>hash</b> is a one-way fingerprint of data. Passwords are stored as slow, salted hashes so that a stolen database doesn't reveal them. A <b>session</b> is how the server remembers you after login: a random token in a cookie, checked on every request.</p>`,
 why:`<p>Databases leak. When LinkedIn was breached in 2012, its passwords were stored as unsalted SHA-1, a fast hash; millions were cracked quickly and the full set of about 117 million credentials resurfaced for sale in 2016. Slow, salted hashing would have turned that from "cracked in days" into "mostly uncrackable".</p>
<p>Sessions are the other half: after login, the session token <i>is</i> the user. Steal it and you skip the password and MFA entirely. That's why token generation, storage and cookie flags matter as much as the password itself.</p>`,
 how:`<p><b>Password hashing</b>: use a deliberately slow, memory-hard function with a per-password salt. OWASP's current recommendation is <b>argon2id</b> (minimum 19 MiB memory, 2 iterations, 1 degree of parallelism), or <b>bcrypt</b> with a work factor of at least 10 where argon2 isn't available. Each +1 on bcrypt's cost doubles the time. Fast hashes (MD5, SHA-1, SHA-256) are wrong for passwords: GPUs try billions per second.</p>
<p><b>bcrypt's 72-byte limit</b>: bcrypt ignores input beyond 72 bytes. Cap password length at 72 bytes (not characters: Hindi or emoji characters take several bytes each), or pre-hash carefully. Paperly enforces a 12–72 character range.</p>
<p><b>Session tokens</b>: at least 128 bits from a cryptographically secure generator (Go's <code>crypto/rand</code>; never <code>math/rand</code>). Store only a <i>hash</i> of the token in the database, so a leaked table or backup can't be replayed (Paperly stores SHA-256 hashes). A fast hash is fine here because the token is already random and long; slow hashing is for low-entropy human passwords.</p>
<p><b>Cookie flags</b>: <code>HttpOnly</code> (page JavaScript can't read it), <code>Secure</code> (HTTPS only), <code>SameSite=Lax</code> (blocks most cross-site form posts), a sensible expiry, and the <code>__Host-</code> name prefix to lock it to your exact host.</p>
<p><b>Lifecycle</b>: issue a <i>new</i> token at login (prevents session fixation) and at privilege changes; expire idle and absolute sessions; delete the row on logout; offer "log out of all devices"; revoke all sessions on password change.</p>`,
 code:[{t:"Go: hash and verify passwords, create sessions",src:`import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"golang.org/x/crypto/bcrypt"
)

const bcryptCost = 12 // measure: aim for tens of ms per hash on your production CPU

func HashPassword(pw string) (string, error) {
	if len(pw) > 72 { // bytes, not characters
		return "", errors.New("password too long")
	}
	b, err := bcrypt.GenerateFromPassword([]byte(pw), bcryptCost)
	return string(b), err
}

func CheckPassword(hash, pw string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(pw)) == nil
}

// NewSessionToken returns the raw token (for the cookie) and its hash (for the DB).
func NewSessionToken() (raw string, hashHex string, err error) {
	b := make([]byte, 32) // 256 bits
	if _, err = rand.Read(b); err != nil {
		return "", "", err
	}
	raw = hex.EncodeToString(b)
	sum := sha256.Sum256([]byte(raw))
	return raw, hex.EncodeToString(sum[:]), nil
}

func SetSessionCookie(w http.ResponseWriter, raw string, maxAge time.Duration) {
	http.SetCookie(w, &http.Cookie{
		Name: "__Host-session", Value: raw, Path: "/",
		HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode,
		MaxAge: int(maxAge.Seconds()),
	})
}`,note:"<code>__Host-</code> cookies require Secure, Path=/ and no Domain attribute; browsers reject them otherwise. Locally over plain HTTP, use a different name."},
 {t:"Measure your bcrypt cost instead of guessing",src:`// go test -bench=Bcrypt -benchtime=20x
func BenchmarkBcrypt10(b *testing.B) { benchCost(b, 10) }
func BenchmarkBcrypt12(b *testing.B) { benchCost(b, 12) }
func benchCost(b *testing.B, cost int) {
	for i := 0; i < b.N; i++ {
		bcrypt.GenerateFromPassword([]byte("correct horse battery"), cost)
	}
}`,note:"Each +1 in cost doubles the time. Pick the highest cost where a login stays acceptably fast under your expected concurrent logins (see the monitoring lap's latency lab)."}],
 breaks:[
 ["Leaked database cracked within days","Fast or unsalted hashes (MD5, SHA-1, plain SHA-256)","Migrate to argon2id/bcrypt; rehash on next successful login; force resets for the cracked set"],
 ["Two different long passwords both work","bcrypt truncation at 72 bytes","Reject passwords over 72 bytes, counting bytes not characters"],
 ["Session tokens guessable","math/rand or timestamps used for tokens","crypto/rand, at least 128 bits; invalidate all existing sessions"],
 ["Attacker's session survives the victim's password change","Sessions not revoked on credential change","Delete all of the user's sessions when the password or MFA changes"],
 ["Logged-in session works from a planted ID","Session fixation: same token kept across login","Always issue a new token at login"]],
 prod:`<p>Production systems tune the hash cost to their hardware and re-hash transparently when the cost increases (check on successful login whether the stored hash uses an old cost). Many large services store sessions in a fast store (Postgres works fine at moderate scale; Redis is common at high scale) with idle and absolute expiry, and track device/location per session so users can see and revoke them. Passkeys (WebAuthn) are increasingly offered alongside or instead of passwords.</p>`,
 apply:`<p>Benchmark bcrypt costs 10, 11, 12 and 13 on your machine and pick one with a written reason. Then write tests that: a session token has 256 bits of entropy (length check), the DB stores only its hash, logout deletes the row, and changing the password deletes all of that user's sessions.</p>`,
 quiz:[{q:"Why store a hash of the session token instead of the token itself?",o:["Hashes are shorter","A leaked table or backup can't be replayed as live sessions","Login gets faster","Browsers require it"],a:1,w:"Whoever reads the table can't use what's in it."},
  {q:"Why is SHA-256 fine for session tokens but wrong for passwords?",o:["SHA-256 is broken","Tokens are long and random, so guessing is infeasible; passwords are low-entropy, so fast hashes let attackers try billions per second","Passwords are longer","It isn't fine for either"],a:1,w:"Slow hashing compensates for weak human input; random 256-bit tokens don't need it."},
  {q:"A user's password is 80 ASCII characters. With bcrypt, what happens?",o:["It's hashed fully","Only the first 72 bytes count","bcrypt errors out","It's stored in plain text"],a:1,w:"bcrypt ignores bytes past 72, so reject or handle long inputs explicitly."}]
},
l2c3:{
 basics:`<p>A <b>rate limiter</b> counts requests per <b>key</b> (an IP, an account, an API key) within a time window and refuses the excess, usually with HTTP <code>429 Too Many Requests</code> and a <code>Retry-After</code> header.</p>`,
 why:`<p>Rate limits are the first defence on login, password reset, OTP verification and any expensive endpoint. A missing limit on an OTP endpoint lets anyone brute-force a 6-digit code (one million possibilities) in minutes. But a limit keyed on the wrong thing does nothing against a determined attacker, and can lock out real users. The key, the algorithm and where the counts live are all security decisions.</p>`,
 how:`<p><b>Choosing the key</b>:</p>
<ul><li><b>Per IP</b>: stops a careless attacker. Beaten by rotating IPs; can block a whole office or mobile carrier sharing one address (NAT, CGNAT).</li>
<li><b>Per account</b>: stops brute force on one user, but lets anyone lock a user out, and doesn't see stuffing.</li>
<li><b>Per IP + account pair</b>: limits each source per target.</li>
<li><b>Global</b> (per endpoint): protects the server, punishes everyone during an attack.</li></ul>
<p>Real systems layer several keys with different limits.</p>
<p><b>Algorithms</b>:</p>
<ul><li><b>Fixed window</b> (count per minute, reset on the minute): simple, but allows up to 2× the limit across a window boundary.</li>
<li><b>Sliding window</b>: smooths that edge.</li>
<li><b>Token bucket</b>: tokens refill at a steady rate up to a burst size; each request spends one. It allows short bursts and enforces an average, and it's what <code>golang.org/x/time/rate</code> implements.</li></ul>
<p><b>Where counts live</b>: an in-memory map is per process. Two instances means each counts separately, a restart forgets everything, and memory grows with every new key unless entries are evicted. A shared store (Redis, or Postgres for low volume) fixes this at the cost of a network call. State the trade-off; don't add infrastructure by reflex.</p>
<p><b>Response</b>: 429 with Retry-After, the same for every key type (so the response doesn't reveal which limit fired), and logged as its own outcome.</p>`,
 code:[{t:"Go: per-key token buckets with eviction",src:`import "golang.org/x/time/rate"

type keyed struct {
	mu      sync.Mutex
	lim     map[string]*entry
	r       rate.Limit
	burst   int
}
type entry struct {
	l    *rate.Limiter
	seen time.Time
}

func newKeyed(perMinute, burst int) *keyed {
	k := &keyed{lim: map[string]*entry{}, r: rate.Limit(float64(perMinute) / 60), burst: burst}
	go k.evictLoop()
	return k
}

func (k *keyed) allow(key string) bool {
	k.mu.Lock()
	e, ok := k.lim[key]
	if !ok {
		e = &entry{l: rate.NewLimiter(k.r, k.burst)}
		k.lim[key] = e
	}
	e.seen = time.Now()
	k.mu.Unlock()
	return e.l.Allow()
}

// evictLoop drops keys idle for 15 minutes so memory doesn't grow forever.
func (k *keyed) evictLoop() {
	for range time.Tick(time.Minute) {
		k.mu.Lock()
		for key, e := range k.lim {
			if time.Since(e.seen) > 15*time.Minute {
				delete(k.lim, key)
			}
		}
		k.mu.Unlock()
	}
}

// layered check for login: both must pass
func allowLogin(ipLim, acctLim *keyed, ip, email string) bool {
	return ipLim.allow(ip) && acctLim.allow(strings.ToLower(email))
}`,note:"Two subtleties: the account key should be normalised (lowercase, trimmed) or attackers bypass it with case changes; and checking the IP first means a blocked IP doesn't consume the account's tokens."}],
 breaks:[
 ["Attacker with many IPs is never limited","Limit keyed only on IP","Add an account (or IP+account) key; detect distribution across many IPs"],
 ["Real users locked out during an attack","Hard per-account lock","Delay or challenge instead of locking; let a verified device through"],
 ["A whole office gets 429s","Many users behind one NAT IP, low per-IP limit","Higher IP limits plus account limits; consider device signals"],
 ["Limit appears doubled","Each app instance counts separately, or fixed-window edge bursts","Shared store for counts, or token buckets; know your instance count"],
 ["Memory grows steadily","Per-key map never evicted (every attacker IP adds an entry)","Evict idle keys; cap the map size"],
 ["Behind a proxy, everyone shares one bucket","Key uses the proxy's address","Use the trusted-proxy client IP (networking lap)"]],
 prod:`<p>Large systems enforce limits at several layers: CDN/WAF rate rules at the edge (cheap, stops floods before they reach you), API gateway or ingress limits, and application limits that understand accounts. Shared counters typically live in Redis with atomic increments or Lua scripts; Stripe and GitHub publish their API limits and return headers like <code>X-RateLimit-Remaining</code>. Limits on OTP, password reset and signup are as important as login.</p>`,
 apply:`<p>Implement the layered limiter (per IP and per normalised account) on a login handler with tests: 10 IPs × 2 attempts on one account must be stopped by the account limit; one IP across 20 accounts must be stopped by the IP limit; a key idle for 15 minutes must be evicted. Then try it in the Limiter lab tab with the same numbers.</p>`,
 quiz:[{q:"A login limiter keyed only by account. What new problem does it create?",o:["Attackers can lock real users out on purpose","It uses too much memory","It blocks whole offices","It can't be tested"],a:0,w:"Anyone who knows your email can burn your attempts. Prefer slowing down or a challenge to hard locking."},
  {q:"Two app instances each allow 10 attempts per IP per window in memory. What's the real limit for one IP?",o:["10","Up to 20, depending on load balancing","5","Unlimited"],a:1,w:"Each instance counts on its own unless counts are shared."},
  {q:"Why lowercase and trim the email before using it as a limiter key?",o:["Style","Otherwise 'Neha@x.com', 'neha@x.com ' and 'NEHA@X.COM' are separate buckets","Databases need it","For logging"],a:1,w:"Unnormalised keys let an attacker multiply their allowance."}]
},
l2c4:{
 basics:`<p><b>MFA</b> (multi-factor authentication) means a second proof besides the password: an app code, a hardware key, a passkey. <b>Defence in depth</b> means several independent layers, so one failing doesn't let the attacker in.</p>`,
 why:`<p>An attacker with thousands of residential IPs and a list of leaked passwords gets past any reasonable rate limit. What stops them is layers that don't depend on counting: MFA, rejecting passwords already known from breaches, and noticing logins that don't look like the real user. The Snowflake-related breaches in 2024 were possible largely because the affected accounts had no MFA.</p>
<p>The last layer matters too. Takeovers usually change the account's email or phone first so the real owner can't recover it, so guarding those actions limits the damage of any login that slips through.</p>`,
 how:`<p><b>MFA strength, roughly from weakest</b>: SMS codes (SIM swap and phishing risk) → authenticator app codes (TOTP; phishable) → push approval (vulnerable to "MFA fatigue" spam) → <b>passkeys/WebAuthn and hardware keys</b> (phishing-resistant: the browser only answers for the real domain).</p>
<p><b>Breached-password screening</b>: NIST SP 800-63B recommends checking new passwords against lists of compromised ones, and dropping forced complexity rules and periodic rotation. Have I Been Pwned's Pwned Passwords API uses <b>k-anonymity</b>: you send only the first 5 hex characters of the password's SHA-1 hash and compare the returned suffixes locally, so the password never leaves your server.</p>
<p><b>Risk-based checks</b>: score each login (new device, new country or ASN, impossible travel, many recent failures, known bad IP reputation). Low risk: let through. Medium: challenge (MFA, email confirmation, CAPTCHA). High: block and alert.</p>
<p><b>No enumeration</b>: same message ("Email or password is incorrect"), same status and similar timing for unknown users and wrong passwords. Timing matters: if unknown users skip the password hash, they get a noticeably faster response.</p>
<p><b>After login</b>: notify the user of new-device logins; require re-authentication for changing email, password, MFA, address or payout details; revoke sessions on password change.</p>`,
 code:[{t:"Go: check a password against Pwned Passwords (k-anonymity)",src:`func PwnedCount(ctx context.Context, password string) (int, error) {
	sum := sha1.Sum([]byte(password))
	h := strings.ToUpper(hex.EncodeToString(sum[:]))
	prefix, suffix := h[:5], h[5:]

	req, _ := http.NewRequestWithContext(ctx, "GET", "https://api.pwnedpasswords.com/range/"+prefix, nil)
	req.Header.Set("Add-Padding", "true") // hides the response size too
	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return 0, err // decide: fail open (allow) or closed; log it either way
	}
	defer resp.Body.Close()

	sc := bufio.NewScanner(resp.Body)
	for sc.Scan() { // lines look like "0018A45C4D1DEF81644B54AB7F969B88D65:21"
		parts := strings.SplitN(sc.Text(), ":", 2)
		if len(parts) == 2 && parts[0] == suffix {
			n, _ := strconv.Atoi(strings.TrimSpace(parts[1]))
			return n, nil
		}
	}
	return 0, sc.Err()
}`,note:"Use it at signup and password change, and optionally at login to prompt a change. Only the 5-character prefix leaves your server."},
 {t:"Go: equal work for unknown users (reduces timing enumeration)",src:`// a real bcrypt hash of a random password, computed once at startup
var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("not-a-real-password-x9"), bcryptCost)

func verifyLogin(user *User, found bool, password string) bool {
	hash := dummyHash
	if found && user.Active {
		hash = []byte(user.PasswordHash)
	}
	ok := bcrypt.CompareHashAndPassword(hash, []byte(password)) == nil
	return ok && found && user.Active
}`,note:"The comparison runs whether or not the account exists, so response times match. A fixed sleep on failure alone doesn't achieve this if one branch also runs bcrypt."}],
 breaks:[
 ["Stolen passwords still log in despite rate limits","No MFA on the account","Offer MFA, require it for admins and sensitive roles, prefer passkeys"],
 ["Users approve MFA prompts they didn't start","Push fatigue: attacker spams approvals","Number matching, rate-limit prompts, move to phishing-resistant methods"],
 ["Takeover locks the owner out","Email/phone changed without re-authentication","Require recent re-auth for these changes and notify the old address"],
 ["Unknown emails respond faster than wrong passwords","Unknown-user branch skips the hash","Run the hash comparison on a dummy hash for unknown users"],
 ["Pwned check outage blocks all signups","Third-party call on the critical path with fail-closed","Short timeout; decide fail-open vs closed deliberately; cache or use the downloadable list"]],
 prod:`<p>Mature login stacks combine: MFA (with passkeys as the default for new users in many large consumer apps), breached-password screening, device recognition, risk scoring by an identity provider or in-house service, bot detection at the edge, and security notifications. Admin and internal tools require phishing-resistant MFA and often SSO through a central identity provider, so one place enforces policy and one switch revokes access.</p>`,
 apply:`<p>Add the Pwned Passwords check to your signup and password-change flow, with a test using a known-breached password (for example "password123") and a timeout test. Then measure your login response time for an unknown email and for a wrong password (50 requests each); if they differ, apply the dummy-hash fix and measure again.</p>`,
 quiz:[{q:"Which MFA method resists phishing?",o:["SMS codes","Authenticator app codes","Push approvals","Passkeys / WebAuthn security keys"],a:3,w:"The browser only completes WebAuthn for the genuine domain, so a fake site gets nothing usable."},
  {q:"What does the Pwned Passwords range API receive from your server?",o:["The password","The full SHA-1 hash","The first 5 characters of the SHA-1 hash","The email address"],a:2,w:"k-anonymity: only a short prefix shared by hundreds of hashes is sent; matching happens locally."},
  {q:"After a suspicious login succeeds, which action should require re-authentication?",o:["Viewing the homepage","Changing the account email or password","Searching products","Logging out"],a:1,w:"Takeovers change recovery details first; guard them."}]
}
},
lab:{
 setupNote:`<p>Run Paperly locally and keep its JSON logs in a file, as in the logs lap. You'll read the real limiter code, prove its weaknesses with tests, then fix them.</p>`,
 setup:`cd ~/stationery-commerce
docker compose up -d --build
docker compose logs -f web --no-log-prefix > web.log &
# 12 failed logins from one client: watch for 429 and Retry-After after the 10th
for i in $(seq 1 12); do
  curl -s -o /dev/null -w '%{http_code} ' -d "email=a@example.test&password=wrongpassword1" http://127.0.0.1:8080/login
done; echo
curl -si -d "email=a@example.test&password=wrongpassword1" http://127.0.0.1:8080/login | grep -i retry-after`,
 steps:[
 {s:"Read internal/platform/httpserver/rate_limit.go and allowAuthAttempt. Before testing, write down two predicted weaknesses: one about rotating IPs, one about how the window resets.",ok:"Two written predictions, each naming the line of code it's based on.",h:["What is the key made of? What happens when every request comes from a different IP?","Look at <code>started</code>: is there one per key, or one for the whole limiter? What happens to everyone's counts when it resets?"]},
 {s:"Write a Go test that proves weakness 1: many IPs each stay under the limit, so the total failed attempts against one account are unlimited.",ok:"A test that sends, say, 200 attempts on one account from 50 IPs and asserts how many were allowed. It passes against today's code and describes the gap in its name.",h:["Set <code>r.RemoteAddr</code> to different addresses in httptest requests.","Assert the behaviour (allowed vs 429 counts), not log text."]},
 {s:"Write a test that proves weakness 2 about the window: show what a fixed window that resets for all keys at once allows (for example, an attacker timing a burst right after a reset).",ok:"A test with a controllable clock (inject a now() function) showing the exact number of attempts allowed around a reset.",h:["Replace <code>time.Now()</code> with a field you can set in tests. Keep the seam small and only where it's needed.","Compare a key that started just before the reset with one that started just after."]},
 {s:"Design the fix and write down the trade-offs: per-IP plus per-account keys, delay vs lockout, token bucket vs sliding window, in-memory vs shared store, eviction, and the client IP behind a proxy.",ok:"A short decision record (docs/decisions/) with your choice, alternatives and the assumption that would make you change it.",h:["Card 3's layered token-bucket code is one option, not the only one.","Write down what happens with two instances, and whether that matters for Paperly today."]},
 {s:"Implement your choice with tests that assert behaviour: the two earlier tests now show the attacks limited, real users aren't locked out by someone else's failures beyond your chosen delay, and idle keys are evicted.",ok:"All tests pass; the weakness tests now assert the protected behaviour; a manual curl run shows 429 with Retry-After for both limits.",h:["Normalise the email before using it as a key.","Return the same 429 response whichever limit fired."]}
 ],
 accept:["Two weaknesses proven by tests against the original code.","A decision record for the new limiter design with trade-offs.","A layered limiter (IP + account) with eviction and behaviour tests, including the original attack scenarios.","Login responses for unknown email and wrong password measured, and equalised if they differed."],
 stretch:"Add Pwned Passwords screening to registration, and an alert (log-based or metric) on distinct accounts failing per 10 minutes. Simulate a stuffing run and show the alert firing while the per-IP limit never triggers."
},
boss:["Describe Paperly's login request flow from the POST to the session cookie, including where it can fail and what the user sees each time.","For brute force, spraying and stuffing: one log signal and one defence each, and why a per-account limit misses stuffing.","Your limiter faces 5,000 rotating IPs. What do you add, in what order, and why that order?"]
};
