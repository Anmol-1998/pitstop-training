/* Lap: Hardening and compliance (a6). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a6",track:"sys",name:"Hardening and compliance: CIS benchmarks, SSH, host firewall and patch reports",
goal:"Apply a CIS benchmark to a Linux server, harden SSH and the host firewall without locking yourself out, and produce a patch-compliance report a manager or auditor can read.",
res:[["CIS Benchmarks (free PDF download after registration)","https://www.cisecurity.org/cis-benchmarks"],["Lynis (CISOfy) security auditing tool","https://cisofy.com/lynis/"],["OpenSCAP","https://www.open-scap.org/"],["Ubuntu: CIS hardening and the Ubuntu Security Guide","https://ubuntu.com/security/cis"],["nftables wiki","https://wiki.nftables.org/wiki-nftables/index.php/Main_Page"],["Mozilla OpenSSH security guidelines","https://infosec.mozilla.org/guidelines/openssh"],["CISA Known Exploited Vulnerabilities catalog","https://www.cisa.gov/known-exploited-vulnerabilities-catalog"],["Videos: Linux server hardening","https://www.youtube.com/results?search_query=linux+server+hardening+cis+benchmark+lynis+ssh+nftables"]],
work:"With permission, run 'sudo lynis audit system' (read-only: it changes nothing) on a non-production server you are allowed to use, and pick the three warnings you think matter most. Before fixing anything, discuss them with the server's owner, because some 'findings' break things the application needs.",
cards:[
{id:"a6c1",hat:"p",t:"Baselines and CIS benchmarks",
 pred:"A fresh Ubuntu server is installed with defaults. List five settings or services you would check or change before it goes on the network, and say why for each.",
 basics:`<p><b>Hardening</b> means reducing the ways a system can be attacked: removing what is not needed, tightening defaults, and turning on logging. A <b>baseline</b> is the written list of settings every server of a kind must have. The <b>CIS Benchmarks</b> (from the Center for Internet Security) are the most widely used public baselines: free, detailed PDFs for each OS and many applications, each recommendation with a rationale, an audit command and a fix.</p>`,
 why:`<p>Defaults are designed to make things work, not to be safe on a hostile network. A real case: the <b>Mirai</b> botnet in 2016 took over hundreds of thousands of cameras and home routers by trying a short list of factory-default usernames and passwords over telnet. On 21 October 2016 it was used in a DDoS attack on DNS provider Dyn that made major websites unreachable for parts of the day across the US and Europe. Nothing advanced was needed: an open service with a default credential.</p>
<p>Servers are no different in kind. Unused services listening, default accounts, permissive file modes and missing logs are what scans and auditors find first, and what attackers try first.</p>`,
 how:`<p><b>CIS profiles:</b> <b>Level 1</b> (basic, low risk of breaking things) and <b>Level 2</b> (defence in depth, more likely to affect function). Each item is <b>automated</b> (checkable by a tool) or <b>manual</b>. For a Linux server, typical Level 1 areas: separate partitions with <code>nodev,nosuid,noexec</code> for <code>/tmp</code>; disable unused filesystems and services; time sync; auditd; SSH settings; password and lockout policy; file permissions on <code>/etc/passwd</code>, <code>/etc/shadow</code>, cron; firewall default deny; logging.</p>
<p><b>Tools that check for you:</b></p>
<table><tbody>
<tr><td><b>Lynis</b></td><td>Free, open source, runs on almost any Unix. <code>lynis audit system</code> prints warnings, suggestions and a "hardening index". Not a CIS score, but a good first pass. Changes nothing.</td></tr>
<tr><td><b>OpenSCAP</b> + SCAP Security Guide</td><td>Evaluates a machine against a profile (CIS, DISA STIG, PCI-DSS), produces an HTML report, and can generate remediation scripts or Ansible. Strongest on RHEL family.</td></tr>
<tr><td><b>Ubuntu Security Guide</b> (usg)</td><td>Canonical's CIS and STIG tool for Ubuntu, available through Ubuntu Pro (free for personal use on a few machines).</td></tr>
<tr><td><b>CIS-CAT</b></td><td>CIS's own assessment tool; Lite is free, Pro for members.</td></tr>
</tbody></table>
<p><b>The process that works:</b> scan, review findings with the app owner, decide each one (apply, accept with a reason, or not applicable), apply with Ansible (lap A5) so it is repeatable, scan again, and keep the decision record. A documented exception is acceptable to auditors; an unexplained failure is not.</p>
<p><b>Attack surface first:</b> <code>ss -tulpn</code> lists every listening port and the process. Anything you cannot explain should be removed or bound to localhost.</p>`,
 code:[{t:"Audit a fresh server (read-only)",src:`ss -tulpn                                 # every listening TCP/UDP port and its process
systemctl list-unit-files --state=enabled --type=service
sudo apt-get install -y lynis             # Ubuntu repo version; CISOfy also has a newer repo
sudo lynis audit system --quick           # warnings, suggestions, hardening index
sudo grep -E "^(warning|suggestion)" /var/log/lynis-report.dat | head -20
findmnt /tmp; findmnt -no OPTIONS /dev/shm
stat -c "%a %U:%G %n" /etc/passwd /etc/shadow /etc/group /etc/crontab
sudo awk -F: '($3 == 0) {print $1}' /etc/passwd     # every UID 0 account: should be only root
systemctl is-active auditd chrony systemd-timesyncd 2>/dev/null`,note:"Lynis's report file is machine-readable, so you can track the warning count over time. The hardening index is a rough guide, not a compliance score."},
 {t:"Remediate a few Level 1 items with Ansible",src:`# cis-l1.yml (excerpt; each task maps to a benchmark item you decided to apply)
- hosts: hardened
  become: true
  tasks:
    - name: Remove services not needed on this server
      ansible.builtin.apt: { name: [telnet, rsh-client, avahi-daemon, cups], state: absent }
    - name: Mount /dev/shm with nodev,nosuid,noexec
      ansible.posix.mount:
        path: /dev/shm
        src: tmpfs
        fstype: tmpfs
        opts: defaults,nodev,nosuid,noexec
        state: mounted
    - name: Disable rarely used filesystem modules
      ansible.builtin.copy:
        dest: /etc/modprobe.d/cis-filesystems.conf
        content: "install cramfs /bin/false\\ninstall freevxfs /bin/false\\ninstall hfs /bin/false\\ninstall udf /bin/false\\n"
        mode: "0644"
    - name: Install and enable auditd
      ansible.builtin.apt: { name: auditd, state: present }
    - name: Permissions on /etc/shadow
      ansible.builtin.file: { path: /etc/shadow, owner: root, group: shadow, mode: "0640" }`,note:"Every applied item should be traceable to a benchmark number in a comment or tag, so the next scan's results can be explained line by line."}],
 breaks:[
 ["App broke after applying a benchmark","A Level 2 or environment-specific item (noexec on a path the app runs from, disabled module)","Revert the one item; record an exception; test benchmark changes on staging first"],
 ["Scan score drops after a package update","Update reset a config file or added a service","Rerun your Ansible baseline; compare scan reports; run baseline on a schedule to catch drift"],
 ["Auditor rejects 'we didn't apply it'","No documented reason","Keep an exceptions register: item, reason, compensating control, owner, review date"],
 ["Unknown port listening after install","Package enabled a service by default","<code>ss -tulpn</code> names the process; disable it or bind it to localhost"],
 ["Lynis and OpenSCAP disagree","Different checks and profiles","Pick one profile as the source of truth for compliance; use the other as a second opinion"]],
 prod:`<p>Companies under PCI DSS, ISO 27001, SOC 2, RBI or CERT-In rules are expected to harden systems against a documented baseline, and CIS is the usual starting point. Teams bake hardening into the base image (Packer builds a hardened golden image) and enforce it continuously with Ansible, then scan with OpenSCAP, Wazuh's SCA module, Tenable or Qualys policy compliance, and report the pass rate per server group.</p>
<p>Trade-off: blindly applying every item breaks applications and annoys developers. A short, explained baseline that is actually enforced beats a perfect one that is not.</p>`,
 apply:`<p>Run Lynis on the lab server and save the report. Choose eight findings, decide each (apply, exception, not applicable) with one line of reasoning, apply the chosen ones with an Ansible playbook, and rerun Lynis to show the warning count and index change.</p>`,
 quiz:[{q:"What is the main difference between CIS Level 1 and Level 2?",o:["Level 2 is for Windows only","Level 1 is basic and low-impact; Level 2 adds stricter controls that are more likely to affect function","Level 1 is optional","Level 2 is for desktops"],a:1,w:"Level 2 is defence in depth for higher-security environments and needs more testing."},
  {q:"An auditor finds a CIS item not applied. What makes this acceptable?",o:["Nothing, every item is mandatory","A documented exception with reason, compensating control and owner","Deleting the scan report","Running the scan again"],a:1,w:"Baselines allow justified exceptions; undocumented gaps are findings."},
  {q:"Which command lists every listening port and the program behind it?",o:["ip route","ss -tulpn","lsblk","df -h"],a:1,w:"ss -tulpn: TCP, UDP, listening, process, numeric."}],
 watch:"cis benchmark linux hardening lynis openscap tutorial"},

{id:"a6c2",hat:"p",t:"Hardening SSH properly",
 pred:"Your SSH server is reachable from the internet and only accepts keys. Is it now 'secure'? Name two kinds of risk that remain.",
 basics:`<p>SSH is usually the most exposed admin service on a Linux server. Lap A1 set up key-only login. Hardening goes further: limit who can log in and from where, slow down guessing, keep OpenSSH patched, and log enough to investigate later.</p>`,
 why:`<p>Key-only login stops password guessing, but not bugs in SSH itself or in what it loads. Two real cases from 2024:</p>
<p><b>regreSSHion (CVE-2024-6387)</b>, disclosed by Qualys in July 2024: a race condition in OpenSSH's server (versions 8.5p1 to 9.7p1 on glibc Linux) that could allow remote code execution as root <b>without any login</b>. Exploitation was hard but possible. The fix was patching; a temporary mitigation was <code>LoginGraceTime 0</code>, at the cost of easier denial of service.</p>
<p><b>The xz backdoor (CVE-2024-3094)</b>, found in March 2024 by Microsoft engineer Andres Freund after he noticed SSH logins on a Debian testing system using unusually high CPU and taking about half a second longer. Malicious code had been slipped into the xz compression library (versions 5.6.0 and 5.6.1) by a contributor who had built trust over about two years, and it hooked into sshd on some distributions. It was caught before reaching most stable releases.</p>
<p>Lessons: patch quickly, reduce who can reach port 22 at all, and notice when something behaves oddly.</p>`,
 how:`<p><b>Who and from where:</b> <code>AllowGroups sshusers</code>; firewall port 22 to admin networks or a VPN/bastion only (card 3); <code>Match Address</code> blocks for exceptions. Fewer sources that can reach sshd means fewer chances for any pre-auth bug to matter.</p>
<p><b>Authentication:</b> <code>PasswordAuthentication no</code>, <code>KbdInteractiveAuthentication no</code>, <code>PermitRootLogin no</code>, <code>PermitEmptyPasswords no</code>, <code>MaxAuthTries 3</code>, <code>LoginGraceTime 30</code>. Optional MFA: keys plus a TOTP code through PAM (<code>AuthenticationMethods publickey,keyboard-interactive</code>), or hardware keys (<code>ed25519-sk</code>).</p>
<p><b>Reduce features:</b> <code>X11Forwarding no</code>, <code>AllowAgentForwarding no</code> and <code>AllowTcpForwarding no</code> unless needed (forwarding lets a compromised session pivot), <code>ClientAliveInterval 300</code> with <code>ClientAliveCountMax 2</code> to drop dead sessions.</p>
<p><b>Crypto:</b> modern OpenSSH defaults are good; remove legacy algorithms only if a scan (<code>ssh-audit</code>) flags them, and check old clients first. Remove small or DSA host keys.</p>
<p><b>Slow down guessing:</b> <b>fail2ban</b> watches auth logs and bans IPs with repeated failures via the firewall. With key-only auth it mainly reduces log noise; with any password auth it matters.</p>
<p><b>Verify the result</b>, not the file: <code>sshd -T</code> prints the effective configuration, after all includes and Match defaults.</p>`,
 code:[{t:"A hardened sshd drop-in, applied safely",src:`sudo tee /etc/ssh/sshd_config.d/00-hardening.conf >/dev/null <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitEmptyPasswords no
MaxAuthTries 3
LoginGraceTime 30
AllowGroups sshusers
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
LogLevel VERBOSE
EOF
sudo sshd -t && sudo systemctl reload ssh      # keep your current session open
sudo sshd -T | grep -E "^(permitrootlogin|passwordauthentication|maxauthtries|allowgroups|x11forwarding|loglevel) "
ssh -o BatchMode=yes admin@web1 true && echo "second login OK"   # from another terminal
ssh -V; dpkg -l openssh-server | tail -1       # version, to compare with advisories`,note:"Naming the file <code>00-</code> makes it load first, and for most sshd options the first value wins. <code>LogLevel VERBOSE</code> logs the fingerprint of the key used for each login, which you will want during an investigation."},
 {t:"Check from outside and add fail2ban",src:`# from the probe machine: what does the server offer?
pipx install ssh-audit 2>/dev/null || pip install --user ssh-audit
ssh-audit web1                                   # algorithms, known CVEs for the version
ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no admin@web1   # expect: Permission denied (publickey)
# on the server:
sudo apt-get install -y fail2ban
sudo tee /etc/fail2ban/jail.d/sshd.local >/dev/null <<'EOF'
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
EOF
sudo systemctl restart fail2ban
sudo fail2ban-client status sshd`,note:"Test fail2ban from the probe VM, not from your own admin machine, or you will ban yourself. Add your admin network to <code>ignoreip</code>."}],
 breaks:[
 ["Locked out after hardening","AllowGroups without your user, or keys not working before passwords were disabled","Use the open session or console; <code>sshd -T</code>; add yourself to sshusers before reloading"],
 ["Setting in sshd_config ignored","An earlier include or cloud-init drop-in sets it first","<code>sshd -T</code> shows the effective value; <code>grep -r OPTION /etc/ssh/</code>"],
 ["Git over SSH or port forwarding broke for a team","AllowTcpForwarding no or AllowAgentForwarding no","Use a <code>Match Group</code> block to allow it only where needed"],
 ["Old automation can't connect after crypto changes","Legacy client lacks modern algorithms","Upgrade the client; avoid re-enabling weak algorithms globally"],
 ["fail2ban banned the office NAT IP","Many users behind one IP failing","Add office ranges to <code>ignoreip</code>; fix the failing client"]],
 prod:`<p>Many companies no longer expose SSH to the internet at all: admins come through a VPN, a bastion host, or an identity-aware proxy (Teleport, Cloudflare Access, AWS SSM, Google IAP), and SSH certificates replace long-lived keys (lap A1). OpenSSH patches go out on the urgent track when advisories like regreSSHion appear, and vulnerability scanners flag outdated versions.</p>
<p>The xz case also changed supply-chain practice: distributions and companies now pay more attention to who maintains the libraries their critical daemons load.</p>`,
 apply:`<p>Apply the hardened drop-in to the lab's web1 (with an sshusers group), verify with <code>sshd -T</code>, run ssh-audit from probe1, and show fail2ban banning probe1 after repeated failures, then unban it with <code>fail2ban-client set sshd unbanip</code>.</p>`,
 quiz:[{q:"Why did regreSSHion matter even on servers that accept only keys?",o:["It stole private keys","It was a bug before authentication, so attackers did not need any credential","It only affected passwords","It disabled logging"],a:1,w:"Pre-authentication bugs are reachable by anyone who can connect, so limiting network access to port 22 matters too."},
  {q:"Which command shows the SSH server's effective configuration after all includes?",o:["cat /etc/ssh/sshd_config","sudo sshd -T","ssh -V","systemctl status ssh"],a:1,w:"sshd -T parses everything and prints the values actually in use."},
  {q:"What first drew attention to the xz backdoor?",o:["An antivirus alert","An engineer noticed slow, CPU-heavy SSH logins and investigated","A government advisory","A failed build"],a:1,w:"Andres Freund noticed sshd using unusual CPU and adding latency, and traced it to liblzma."}],
 watch:"ssh hardening sshd_config fail2ban ssh-audit regresshion xz backdoor"},

{id:"a6c3",hat:"p",t:"Host firewall with nftables, without locking yourself out",
 pred:"You are connected over SSH and about to set the firewall's default inbound policy to drop. What could go wrong, and how do you make sure a mistake undoes itself?",
 basics:`<p>A <b>host firewall</b> filters packets on the server itself, as a second layer behind network firewalls and cloud security groups. On modern Linux the engine is <b>nftables</b> (the successor to iptables). Front ends sit on top: <b>ufw</b> on Ubuntu, <b>firewalld</b> on RHEL. The safe design is <b>default deny inbound</b>: allow only the ports this server must offer, from the sources that need them.</p>`,
 why:`<p>Network firewalls are often flat inside: once an attacker is on one server, they can reach every other server's ports. A host firewall limits that lateral movement and protects services that were bound to all interfaces by mistake (a database on <code>0.0.0.0:5432</code>, a Redis with no password). This card is a <b>generic scenario</b> built from those common mistakes, plus the most common firewall incident of all: an admin locking themselves out of a remote server.</p>`,
 how:`<p><b>nftables structure:</b> <b>tables</b> (a family: <code>inet</code> covers IPv4 and IPv6 together) contain <b>chains</b> attached to <b>hooks</b> (<code>input</code>, <code>forward</code>, <code>output</code>) with a <b>policy</b> (accept or drop) and <b>rules</b> evaluated in order.</p>
<p><b>A minimal server ruleset:</b> accept established/related traffic (replies to connections you started), accept loopback, accept ICMP (needed for path MTU discovery and ping), accept SSH from admin networks, accept the service ports, drop the rest. Optionally log drops with a rate limit.</p>
<p><b>Do not lock yourself out:</b> (1) keep an open session, (2) allow your SSH source <b>before</b> changing the policy, (3) schedule an automatic rollback before applying, for example <code>systemd-run --on-active=5min nft flush ruleset</code> or a saved good copy restored by a timer, and cancel it once you have proven a new login works. (4) Know your console path (lap A2).</p>
<p><b>Persistence:</b> <code>nft</code> commands change the live ruleset only. Save to <code>/etc/nftables.conf</code> and enable <code>nftables.service</code> (Debian/Ubuntu), or use ufw/firewalld, which persist for you. Do not mix tools on the same host without understanding them: Docker, ufw and firewalld all add their own rules, and Docker-published ports bypass ufw's INPUT rules because they are handled in the forward path.</p>
<p><b>Check with tests, not by reading:</b> from another machine, <code>nc -vz host port</code> or <code>nmap -Pn -p- host</code> (your own lab only) shows what is really reachable.</p>`,
 code:[{t:"Default-deny ruleset with an automatic rollback",src:`sudo nft list ruleset > /root/nft-before.conf          # save current state
# safety net: in 5 minutes, flush everything unless cancelled
sudo systemd-run --unit=fw-rollback --on-active=5min /usr/sbin/nft flush ruleset
sudo tee /etc/nftables.conf >/dev/null <<'EOF'
#!/usr/sbin/nft -f
flush ruleset
table inet filter {
  set admin_nets { type ipv4_addr; flags interval; elements = { 10.20.0.0/24 } }
  chain input {
    type filter hook input priority 0; policy drop;
    ct state established,related accept
    ct state invalid drop
    iif "lo" accept
    meta l4proto { icmp, ipv6-icmp } accept
    ip saddr @admin_nets tcp dport 22 accept
    tcp dport { 80, 443 } accept
    limit rate 5/minute log prefix "nft-drop: " level info
  }
  chain forward { type filter hook forward priority 0; policy drop; }
  chain output  { type filter hook output priority 0; policy accept; }
}
EOF
sudo nft -c -f /etc/nftables.conf && sudo nft -f /etc/nftables.conf   # -c = check only
# from a NEW terminal: ssh in again. If it works:
sudo systemctl stop fw-rollback.timer
sudo systemctl enable --now nftables`,note:"The rollback timer is what turns a lockout into a five-minute wait. Replace 10.20.0.0/24 with the network your admin machine really comes from (in the lab, check with <code>ss -tn state established '( sport = :22 )'</code>)."},
 {t:"Prove what is reachable (only against your own lab hosts)",src:`# from probe1:
nc -vz -w2 web1 22; nc -vz -w2 web1 80; nc -vz -w2 web1 5432
sudo nmap -Pn -sS -p- --min-rate 500 web1      # full TCP port scan of your lab server
# on web1:
sudo nft list ruleset
sudo nft list chain inet filter input -a        # -a shows rule handles for deletion
journalctl -k --since -10min | grep nft-drop | tail
sudo ufw status verbose 2>/dev/null; sudo firewall-cmd --list-all 2>/dev/null   # other front ends present?`,note:"A service listening on 0.0.0.0 but blocked by the firewall is still a risk if the firewall is ever flushed. Fix the bind address too (defence in depth)."}],
 breaks:[
 ["Locked out of SSH after applying rules","Policy drop before allowing your source, or wrong admin network","Wait for the rollback timer; otherwise console. Prevention: rollback timer and a second login test"],
 ["Rules vanish after reboot","Only applied live, not saved or service not enabled","Save to /etc/nftables.conf and <code>systemctl enable nftables</code>, or use ufw/firewalld"],
 ["Docker-published port reachable despite ufw deny","Docker's rules in the forward path bypass ufw's input rules","Bind published ports to 127.0.0.1, or filter in the DOCKER-USER chain"],
 ["Large downloads hang, small requests work","ICMP blocked, so path MTU discovery fails","Allow ICMP (at least type 3/4 for IPv4 and packet-too-big for IPv6)"],
 ["Rule exists but traffic still dropped","An earlier rule or another table drops it (each base chain on a hook is evaluated)","<code>nft list ruleset</code> for every table; add counters to rules; trace with <code>nft monitor trace</code>"]],
 prod:`<p>In the cloud, security groups or NSGs do most of the filtering and are managed in Terraform; host firewalls add defence in depth and are managed by Ansible. On RHEL, firewalld with zones is the norm; on Ubuntu, ufw for simple servers and raw nftables for complex ones. Kubernetes nodes are a special case: kube-proxy and the network plugin own most rules, so host firewalls there are configured carefully or through the platform.</p>
<p>Firewall changes are changes: reviewed, applied with an automatic rollback, and tested from outside afterwards.</p>`,
 apply:`<p>On web1, apply a default-deny nftables ruleset that allows SSH only from probe1's network and HTTP from anywhere, with a rollback timer. Prove with nc and nmap from probe1 that only those ports answer, that Postgres on 5432 is not reachable even though it listens on all interfaces, and that rules survive a reboot.</p>`,
 quiz:[{q:"Why accept 'ct state established,related' near the top of an input chain with policy drop?",o:["It speeds up DNS","Replies to connections the server started (and ongoing allowed sessions) would otherwise be dropped","It allows all traffic","It is required by SSH only"],a:1,w:"Connection tracking lets return traffic in without opening ports for new inbound connections."},
  {q:"What is the safest way to apply a risky firewall change on a remote server?",o:["Apply and hope","Schedule an automatic rollback, apply, test a new login, then cancel the rollback","Reboot first","Disable the firewall"],a:1,w:"The rollback timer undoes a lockout without needing console access."},
  {q:"Why might a Docker-published port stay reachable after 'ufw deny 8080'?",o:["ufw is broken","Docker's NAT and forward rules handle published ports outside ufw's input chain","Docker disables nftables","Port 8080 is special"],a:1,w:"Traffic to containers is forwarded, not delivered to the host's input chain where ufw's rules apply."}],
 watch:"nftables tutorial default deny firewall linux server ufw docker"},

{id:"a6c4",hat:"p",t:"Patch compliance: knowing, proving and reporting",
 pred:"Your manager asks: 'Are all our servers patched against last week's critical OpenSSL advisory?' What data do you need to answer yes or no with confidence, and how would you collect it for 50 servers?",
 basics:`<p><b>Patch management</b> is the routine of finding available updates, testing them, installing them within an agreed time, and proving it. <b>Patch compliance</b> is the proof: a report showing, per server, which security updates are missing, how old they are, and whether a reboot is still pending.</p>`,
 why:`<p>Two of the best-known breaches came from patches that existed but were not applied. <b>Equifax (2017)</b>: a fix for an Apache Struts vulnerability (CVE-2017-5638) was released in March 2017; attackers exploited an unpatched Equifax system from mid-May, and personal data of about 147 million people was exposed. <b>WannaCry (May 2017)</b>: the ransomware spread through the Windows SMB flaw fixed by Microsoft's MS17-010 update two months earlier, in March 2017; organisations including the UK's National Health Service were badly hit on machines that had not been updated.</p>
<p>In both cases the gap was not knowledge of the fix but knowing which systems still lacked it, and acting in time. That is exactly what a compliance report is for.</p>`,
 how:`<p><b>What to measure per host:</b> pending security updates (count and names), days since the oldest one was released, running kernel vs installed kernel, reboot pending, and services still running old libraries (<code>needrestart</code> on Debian/Ubuntu, <code>needs-restarting</code> on RHEL).</p>
<p><b>Commands:</b></p>
<table><tbody>
<tr><td>Ubuntu/Debian</td><td><code>apt list --upgradable</code> (look for <code>-security</code>), <code>/var/run/reboot-required</code>, <code>needrestart -b</code>, <code>/var/log/apt/history.log</code>, <code>unattended-upgrades</code> logs</td></tr>
<tr><td>RHEL/Rocky</td><td><code>dnf updateinfo list --security</code>, <code>dnf updateinfo info CVE-...</code>, <code>needs-restarting -r</code>, <code>dnf history</code></td></tr>
<tr><td>Is CVE X fixed?</td><td>Compare the installed package version with the distribution's advisory (Ubuntu Security Notices, Red Hat CVE pages). Distributions backport fixes, so the upstream version number alone can mislead.</td></tr>
</tbody></table>
<p><b>Prioritise:</b> severity (CVSS) is a start; whether it is <b>actively exploited</b> matters more. CISA's Known Exploited Vulnerabilities (KEV) catalogue and FIRST's EPSS score help decide what goes first. Internet-facing systems before internal ones.</p>
<p><b>Policy and SLA:</b> a written rule such as "critical within 7 days, high within 30, others in the monthly cycle" (example values; use your organisation's), with an exception process for systems that cannot be patched yet (and a compensating control, such as isolating them).</p>
<p><b>Automation:</b> security updates applied automatically (unattended-upgrades, dnf-automatic) on most servers; controlled reboots by Ansible in rolling batches (lap A5); a scheduled job collecting facts into a report.</p>`,
 code:[{t:"Per-host compliance facts (read-only)",src:`# Ubuntu / Debian
apt list --upgradable 2>/dev/null | grep -c -- "-security"
apt list --upgradable 2>/dev/null | grep -- "-security" | cut -d/ -f1 | head
[ -f /var/run/reboot-required ] && cat /var/run/reboot-required.pkgs
uname -r; ls /boot/vmlinuz-* | sort -V | tail -1          # running vs newest installed kernel
sudo needrestart -b 2>/dev/null                          # batch output: kernel and services status
grep -E "^(Start-Date|Upgrade)" /var/log/apt/history.log | tail -4
# RHEL / Rocky
dnf -q updateinfo list --security 2>/dev/null | head
dnf -q updateinfo info --cve CVE-2024-6387 2>/dev/null | head   # is this CVE's fix pending here?
sudo needs-restarting -r; echo "exit=$?"                  # 1 = reboot needed`,note:"A pending reboot after a kernel or glibc update means the fix is installed but not running. Reports must show it, or a server looks patched when it is not."},
 {t:"Fleet report with Ansible: one CSV for the manager",src:`# compliance.yml
- hosts: all
  become: true
  gather_facts: true
  tasks:
    - name: Count pending security updates (Debian family)
      ansible.builtin.shell: apt list --upgradable 2>/dev/null | grep -c -- -security || true
      register: sec_deb
      changed_when: false
      when: ansible_facts['os_family'] == 'Debian'
    - name: Count pending security updates (RedHat family)
      ansible.builtin.shell: dnf -q updateinfo list --security 2>/dev/null | wc -l
      register: sec_rh
      changed_when: false
      when: ansible_facts['os_family'] == 'RedHat'
    - name: Reboot pending?
      ansible.builtin.shell: test -f /var/run/reboot-required || (command -v needs-restarting >/dev/null && ! needs-restarting -r >/dev/null) && echo yes || echo no
      register: reboot
      changed_when: false
    - name: Write one CSV line per host on the control node
      ansible.builtin.lineinfile:
        path: ./patch-report.csv
        create: true
        line: "{{ inventory_hostname }},{{ ansible_facts['distribution'] }} {{ ansible_facts['distribution_version'] }},{{ ansible_facts['kernel'] }},{{ (sec_deb.stdout | default(sec_rh.stdout)) | default('?') }},{{ reboot.stdout }}"
      delegate_to: localhost
      become: false
      throttle: 1`,note:"Add a header line (host,os,kernel,pending_security,reboot_pending) and run it weekly from CI. The trend over weeks is what managers and auditors want: is the number going down?"}],
 breaks:[
 ["Report says patched, but scanner says vulnerable","Fix installed but service or kernel not restarted","Check reboot-required / needs-restarting; restart services or reboot; rescan"],
 ["Scanner says vulnerable, distro says fixed","Scanner matched the upstream version; distro backported the fix","Check the distro's CVE page for the fixed package release; mark as false positive with evidence"],
 ["unattended-upgrades not running for weeks","Timer disabled, dpkg lock, or held packages","<code>systemctl status apt-daily-upgrade.timer</code>; <code>/var/log/unattended-upgrades/</code>; <code>apt-mark showhold</code>"],
 ["One old server cannot be patched (vendor app, end-of-life OS)","Unsupported OS or vendor certification","Exception with an owner and date; isolate it (firewall, no internet); plan replacement; extended support if available"],
 ["Patching broke an application","Untested update in production","Stage first; rolling rollout with canary (lap A5); keep the previous package version for rollback"]],
 prod:`<p>Enterprises run vulnerability scanners (Tenable Nessus, Qualys, Rapid7, open-source OpenVAS/Greenbone, or Wazuh's vulnerability detection) alongside patch tooling (Ansible, Red Hat Satellite, Ubuntu Landscape, AWS Systems Manager Patch Manager, WSUS/Intune for Windows), and report compliance per team against an SLA. Auditors and regulators (PCI DSS, ISO 27001, CERT-In directions in India) expect evidence: reports over time, exceptions with approvals, and proof of reboot.</p>
<p>The skill that stands out in a junior admin is being able to answer "are we exposed to CVE X?" within an hour, with evidence per host.</p>`,
 apply:`<p>On the lab's two servers, make one fully patched and leave one with pending security updates. Produce <code>patch-report.csv</code> with Ansible, then answer in three lines, with evidence, whether each server is exposed to one CVE from a recent Ubuntu Security Notice of your choice.</p>`,
 quiz:[{q:"A server shows zero pending updates, but /var/run/reboot-required exists after a kernel update. Is it protected against the kernel CVE?",o:["Yes, the package is installed","No, the old kernel is still running until reboot","Only if needrestart says so","Only on RHEL"],a:1,w:"Installed and running are different. The fix takes effect after reboot."},
  {q:"A scanner flags OpenSSH as vulnerable because of its version number, but Ubuntu's advisory says the package release is fixed. What is likely?",o:["The scanner is always right","Ubuntu backported the fix without changing the upstream version, so it is a false positive to document","OpenSSH must be compiled from source","Disable the scanner"],a:1,w:"Distributions backport security fixes; compare with the distro's fixed package version."},
  {q:"Which source best tells you a vulnerability is being exploited in the wild right now?",o:["The CVSS score alone","CISA's Known Exploited Vulnerabilities catalogue","The package changelog","The kernel version"],a:1,w:"KEV lists vulnerabilities with evidence of active exploitation; CVSS measures severity, not exploitation."}],
 watch:"linux patch management compliance report unattended upgrades needrestart"}
],
lab:{t:"Harden a server, prove it from outside, and report its patch status",where:"~/pitstop-labs/sys/a6",
 pred:"Before starting: guess web1's Lynis hardening index and how many ports nmap will find open from probe1. Write both down.",
 setupNote:`<p>Two Vagrant VMs on a private network, about 3 GB RAM in total: <b>web1</b> (Ubuntu 24.04, 2 GB, deliberately soft: password SSH allowed, root login allowed, nginx on 80, PostgreSQL listening on all interfaces on 5432, a few unneeded services, some pending security updates held back by the lab) and <b>probe1</b> (Ubuntu 24.04, 512 MB, with nmap, nc, ssh-audit and Ansible installed, used to test from outside and to run your playbooks). Scanning and brute-force tests are only against web1 inside this lab. Needs VirtualBox or libvirt.</p>`,
 setup:`cd ~/pitstop-labs/sys/a6 && ./up.sh`,
 steps:[
 {s:"Baseline: from probe1 run nmap and ssh-audit against web1; on web1 run Lynis and ss -tulpn. Save all outputs.",ok:"A before-snapshot: open ports, SSH findings, Lynis index and warning count.",h:["<code>sudo nmap -Pn -sS -p- web1</code>","<code>sudo lynis audit system --quick</code>"]},
 {s:"Decide eight Lynis or CIS findings (apply, exception, not applicable) with one line each, and apply the chosen ones with an Ansible playbook run from probe1.",ok:"Playbook second run shows changed=0; Lynis warning count is lower; your decision table is saved.",h:["Start with removing unneeded services and fixing file permissions.","Keep each task tagged with the finding ID."]},
 {s:"Harden SSH with a drop-in (no root, no passwords, AllowGroups, MaxAuthTries 3, LogLevel VERBOSE) and install fail2ban. Prove a password attempt from probe1 is refused and repeated failures get probe1 banned.",ok:"sshd -T shows the values; fail2ban-client status sshd lists probe1's IP; you unbanned it afterwards.",h:["Set up your key and the sshusers group before reloading sshd.","Use a nonexistent user in a loop from probe1 to trigger the ban."]},
 {s:"Apply a default-deny nftables ruleset on web1 (SSH from the lab network only, HTTP from anywhere) with a rollback timer. Rebind Postgres to localhost too. Rescan from probe1.",ok:"nmap shows only 22 and 80 open; 5432 is closed or filtered and ss shows Postgres on 127.0.0.1; rules survive a reboot.",h:["<code>systemd-run --on-active=5min</code> rollback, cancel after testing.","<code>listen_addresses = 'localhost'</code> in postgresql.conf."]},
 {s:"Generate patch-report.csv for web1 and probe1 with Ansible, patch web1 (including reboot if required), regenerate it, then run ./check.sh.",ok:"Before and after CSVs show web1's pending security count dropping to 0 and no reboot pending; ./check.sh passes every step.",h:["The lab holds back some packages with apt-mark hold: release them with <code>apt-mark unhold</code> first.","Reboot through Ansible's reboot module."]}
 ],
 accept:["Before/after evidence: nmap, ssh-audit, Lynis index and warning count.","Your finding decision table, including at least one documented exception.","The hardening playbook, nftables.conf, sshd drop-in, and the two patch-report CSVs."],
 stretch:"Install OpenSCAP on a Rocky Linux 9 VM, evaluate it against the CIS Level 1 Server profile from scap-security-guide, generate the HTML report and an Ansible remediation playbook, apply part of it, and compare scores.",
 done:"Paste your before/after numbers against your predictions, the decision table, and check.sh output."},
boss:["Explain how you would harden a newly built Linux server in the first hour, in order, and how you would prove each step from outside the server.","Describe how you avoid locking yourself out when changing sshd and the firewall on a remote machine, with the exact safety steps.","Your manager asks whether the fleet is exposed to a new critical CVE. Explain how you answer within an hour, including the backport and reboot traps."]
});
