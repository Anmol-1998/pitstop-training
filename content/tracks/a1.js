/* Lap: Linux administration (a1). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a1",track:"sys",name:"Linux administration: users, permissions, sudo and SSH",
goal:"Manage users, groups, file permissions, sudo rights and SSH keys on a Linux server safely, so people get exactly the access they need and lose it the day they leave.",
res:[["Arch Wiki: Users and groups","https://wiki.archlinux.org/title/Users_and_groups"],["Arch Wiki: File permissions and attributes","https://wiki.archlinux.org/title/File_permissions_and_attributes"],["sudoers manual (sudo.ws)","https://www.sudo.ws/docs/man/sudoers.man/"],["OpenSSH manual pages (sshd_config, ssh-keygen)","https://www.openssh.com/manual.html"],["Red Hat: Configuring basic system settings (users, groups, sudo)","https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_basic_system_settings/index"],["Qualys advisory: Baron Samedit (CVE-2021-3156)","https://blog.qualys.com/vulnerabilities-threat-research/2021/01/26/cve-2021-3156-heap-based-buffer-overflow-in-sudo-baron-samedit"],["Videos: Linux users, permissions and sudo","https://www.youtube.com/results?search_query=linux+users+groups+permissions+sudo+tutorial"]],
work:"With your lead's permission, on one server you already have access to, list who can log in, who is in the sudo or wheel group, and whose SSH keys are in authorized_keys files (read-only: getent, sudo -l, cat). Compare it with the people who should have access today and hand the differences to the owner. Do not change anything yourself.",
cards:[
{id:"a1c1",hat:"p",t:"Users, groups and the files behind them",
 pred:"A developer left the company yesterday. Name every place on a Linux server where their access could still live, beyond their password.",
 basics:`<p>Every process on Linux runs as a <b>user</b>, identified by a number (the <b>UID</b>). Users belong to <b>groups</b> (GIDs). Files are owned by one user and one group. Access decisions compare the process's UID and groups with the file's owner, group and permission bits. Names like "alex" are only labels for these numbers.</p>`,
 why:`<p>Access that outlives the job is one of the most common findings in any audit. A real case: in 2021 a senior developer at Ubiquiti used the cloud and code-repository access he already had for his job to copy confidential data, then posed as an outside hacker demanding a ransom. The US Department of Justice prosecuted him and he was sentenced to six years in prison in 2023. Nothing was "hacked": the access was legitimate and too broad.</p>
<p>On a single Linux server the lesson is the same. Account, group membership, sudo rule, SSH key, cron job, running process: each one is access. Offboarding means removing all of them, and a junior admin is often the person asked to do it.</p>`,
 how:`<p><b>The files:</b></p>
<table><tbody>
<tr><td><code>/etc/passwd</code></td><td>One line per user: <code>name:x:UID:GID:comment:home:shell</code>. World-readable. The <code>x</code> means the hash lives elsewhere.</td></tr>
<tr><td><code>/etc/shadow</code></td><td>Password hashes and ageing. Readable by root only. A hash starting <code>$y$</code> is yescrypt (Ubuntu 22.04+, Debian 11+), <code>$6$</code> is SHA-512. <code>!</code> or <code>*</code> means locked or no password.</td></tr>
<tr><td><code>/etc/group</code></td><td><code>name:x:GID:member1,member2</code>. Supplementary group members.</td></tr>
<tr><td><code>/etc/login.defs</code></td><td>Defaults: <code>UID_MIN 1000</code> on Debian, Ubuntu and RHEL. Below 1000 are system accounts (daemons) that should have no login shell.</td></tr>
</tbody></table>
<p><b>Primary vs supplementary group:</b> the primary group (GID field) owns new files you create. Supplementary groups grant extra access. Group changes apply to <b>new</b> logins only: a user already logged in keeps the old list until they log in again (check with <code>id</code>).</p>
<p><b>Locking vs deleting:</b> <code>usermod -L</code> locks the password only; SSH keys still work. <code>usermod -e 1 USER</code> (expire the account) or <code>chage -E 0 USER</code> blocks all logins including keys, because PAM checks account expiry. Deleting (<code>userdel -r</code>) also removes the home directory, which may hold evidence or work others need, so most teams expire first and delete later.</p>
<p><b>Directory services:</b> in companies, users usually come from LDAP, FreeIPA or Active Directory through SSSD, not local files. <code>getent passwd NAME</code> asks every configured source, so prefer it over reading <code>/etc/passwd</code>.</p>`,
 code:[{t:"Create, inspect and offboard a user",src:`sudo groupadd devs
sudo useradd -m -s /bin/bash -c "Priya Shah" -G devs priya   # -m home, -G supplementary
sudo passwd priya                  # or leave locked and use SSH keys only
id priya                           # uid=1001(priya) gid=1001(priya) groups=1001(priya),1002(devs)
getent passwd priya; getent group devs
sudo usermod -aG docker priya      # -a = append. Without -a, -G REPLACES all groups
# offboarding, in order:
sudo chage -E 0 priya              # expire: blocks password AND key logins
sudo pkill -KILL -u priya          # end running sessions and processes
sudo crontab -l -u priya; sudo ls /var/spool/cron/crontabs/ 2>/dev/null
sudo grep -rn priya /etc/sudoers /etc/sudoers.d/
sudo find / -xdev -user priya -not -path "/home/priya/*" 2>/dev/null | head   # files elsewhere
# later, after handover:
sudo userdel -r priya`,note:"The classic mistake is <code>usermod -G docker priya</code> without <code>-a</code>: it silently removes every other supplementary group, including sudo."},
 {t:"Audit who can log in and who is privileged (read-only)",src:`awk -F: '$3>=1000 && $7 !~ /(nologin|false)$/ {print $1, $3, $7}' /etc/passwd
getent group sudo wheel            # Debian/Ubuntu use sudo; RHEL uses wheel
sudo awk -F: '$2 !~ /^[!*]/ && $2 != "" {print $1}' /etc/shadow   # accounts with a usable password
sudo lastlog | grep -v "Never logged in"
last -n 20                         # recent logins
sudo chage -l priya                # expiry and password ageing for one user`,note:"Run this on any server you inherit. Unknown accounts with a shell, or system accounts with a password, are the first things to raise."}],
 breaks:[
 ["User lost sudo after being added to a new group","<code>usermod -G</code> without <code>-a</code> replaced all groups","<code>id USER</code> shows sudo missing. Fix: <code>usermod -aG sudo USER</code>, and always type <code>-aG</code>"],
 ["Added to a group but still 'Permission denied'","Group changes apply to new logins only","<code>id</code> in the user's shell lacks the group. Log out and in, or <code>newgrp GROUP</code> for one shell"],
 ["Locked user still logs in over SSH","<code>usermod -L</code> locks the password, not keys","<code>chage -l USER</code> shows no expiry. Fix: <code>chage -E 0 USER</code> and remove their authorized_keys"],
 ["useradd created a user with no home directory","Debian's useradd does not create homes without <code>-m</code>","<code>ls /home</code>. Fix: <code>mkhomedir_helper USER</code> or recreate with <code>-m</code>; on Debian prefer adduser interactively"],
 ["Same user has different UIDs on two servers; NFS files show wrong owner","Local accounts created by hand in a different order","<code>id USER</code> on both. Fix: central identity (FreeIPA, AD via SSSD) or fixed UIDs in config management"]],
 prod:`<p>Real teams rarely create users by hand on servers. People come from a central directory (FreeIPA, Active Directory, Okta via SSSD or an identity-aware SSH proxy), and leaving the company disables one account everywhere. Service accounts are created by configuration management (Ansible, lap A5) with fixed UIDs and <code>/usr/sbin/nologin</code> as the shell.</p>
<p>Access reviews happen on a schedule (often quarterly for audited systems such as those under SOC 2 or ISO 27001): export who has access, have each owner confirm it, remove the rest. Offboarding is a checklist with a ticket, so it can be proven later.</p>
<p>Trade-off: a central directory is one more critical service. Keep one local break-glass admin account with a sealed password for when it is down.</p>`,
 apply:`<p>In the lab, create two users in a <code>devs</code> group, then write <code>offboard.sh USER</code> that expires the account, kills its processes, lists its cron jobs, sudo rules, authorized keys and files outside its home, and prints a short report. Do not delete anything in the script.</p>`,
 quiz:[{q:"You run 'usermod -G docker priya'. Before, priya was in sudo and devs. What is she in now?",o:["sudo, devs and docker","Only docker (plus her primary group)","Nothing changes until reboot","sudo and docker"],a:1,w:"Without -a, -G replaces the supplementary group list."},
  {q:"An employee left. You ran 'usermod -L' on their account, but they can still SSH in. Why?",o:["usermod -L needs a reboot","Locking only disables the password; SSH key logins still work","SSH ignores /etc/passwd","They are using root"],a:1,w:"Lock disables the password hash. Expire the account (chage -E 0) and remove authorized keys."},
  {q:"Which command shows a user's details even when users come from LDAP or AD via SSSD?",o:["cat /etc/passwd","getent passwd NAME","cat /etc/shadow","ls /home"],a:1,w:"getent queries every source configured in nsswitch.conf, not just local files."}],
 watch:"linux user management useradd usermod groups tutorial"},

{id:"a1c2",hat:"p",t:"File permissions, ownership, setuid and ACLs",
 pred:"A shared folder must let every member of 'devs' create files, edit each other's files, and stop outsiders reading anything. Which permission bits and owner settings would you use?",
 basics:`<p>Each file has three sets of permissions: for its <b>owner</b> (u), its <b>group</b> (g) and <b>others</b> (o). Each set has <b>r</b> (read), <b>w</b> (write) and <b>x</b> (execute). <code>ls -l</code> shows them as <code>-rwxr-x---</code>. Numbers are a shorthand: r=4, w=2, x=1, so <code>750</code> = rwx for owner, r-x for group, nothing for others.</p>`,
 why:`<p>Wrong permissions cause two kinds of incident: services that cannot read their own files (an outage) and secrets that anyone can read (a breach). The special bits matter even more. A real case: <b>PwnKit (CVE-2021-4034)</b>, disclosed by Qualys in January 2022, was a memory bug in <code>pkexec</code>, a polkit program installed <b>setuid root</b> on most Linux distributions since 2009. Because setuid programs run as their owner, any local user could exploit the bug to become root. The fix was a patch; the quick mitigation was removing the setuid bit (<code>chmod 0755 /usr/bin/pkexec</code>).</p>
<p>Knowing which files on your servers carry setuid, and why, is basic hygiene.</p>`,
 how:`<p><b>On directories the bits mean something different:</b> r = list names, x = enter and use files inside, w = create, delete and rename entries (with x). So deleting a file depends on the <b>directory's</b> w bit, not the file's.</p>
<p><b>Special bits</b> (a fourth leading digit):</p>
<table><tbody>
<tr><td><b>setuid</b> (4000, shows as <code>s</code> in the owner x spot)</td><td>Executable runs as the file's owner. <code>/usr/bin/passwd</code> is setuid root so users can update <code>/etc/shadow</code>.</td></tr>
<tr><td><b>setgid</b> (2000)</td><td>On a directory, new files inherit the directory's group. This is what makes shared folders work.</td></tr>
<tr><td><b>sticky</b> (1000, <code>t</code>)</td><td>On a directory, only a file's owner can delete it. <code>/tmp</code> is <code>1777</code>.</td></tr>
</tbody></table>
<p><b>umask</b> removes bits from new files. The common default <code>022</code> gives files 644 and directories 755. For a shared group folder members need <code>002</code> (664 and 775), or group members cannot edit each other's files.</p>
<p><b>ACLs</b> add rules for extra users and groups beyond the one owner and one group: <code>setfacl -m g:auditors:rx dir</code>. A <code>+</code> at the end of the <code>ls -l</code> mode means ACLs exist. A <b>default ACL</b> on a directory is inherited by new files, which fixes the umask problem without touching every user's umask.</p>`,
 code:[{t:"Build a correct shared folder",src:`sudo mkdir -p /srv/projects
sudo chown root:devs /srv/projects
sudo chmod 2770 /srv/projects       # setgid + rwx for owner and group, nothing for others
ls -ld /srv/projects                # drwxrws--- root devs
# make new files group-writable regardless of each user's umask:
sudo setfacl -d -m g:devs:rwX /srv/projects
sudo setfacl -m g:auditors:rX /srv/projects      # read-only extra group
getfacl /srv/projects
# test as two members:
sudo -u priya touch /srv/projects/plan.txt
sudo -u ravi sh -c 'echo edit >> /srv/projects/plan.txt' && echo "ravi can edit"`,note:"Capital <code>X</code> means execute only for directories (and files already executable), so documents do not become executable."},
 {t:"Find risky permissions (read-only)",src:`find / -xdev -perm -4000 -type f 2>/dev/null       # every setuid file
find / -xdev -perm -2000 -type f 2>/dev/null       # setgid files
find / -xdev -type f -perm -0002 2>/dev/null | head    # world-writable files
find /etc /srv /opt -name "*.env" -o -name "*.key" 2>/dev/null | xargs -r ls -l   # secrets readable by others?
stat -c "%a %U:%G %n" /etc/shadow /etc/ssh/sshd_config ~/.ssh ~/.ssh/authorized_keys
namei -l /srv/projects/plan.txt    # permissions of every directory on the path`,note:"<code>namei -l</code> is the fastest way to debug 'Permission denied': one directory on the path missing x is enough to block access."}],
 breaks:[
 ["Service gets 'Permission denied' on a file that is 644","A parent directory lacks x for the service user","<code>namei -l PATH</code> shows the directory. Fix: <code>chmod o+x</code> or put the user in the directory's group"],
 ["Team members cannot edit each other's files in the shared folder","umask 022 makes new files 644; or no setgid, so files get the creator's group","<code>ls -l</code> shows group rw- missing or wrong group. Fix: setgid on the directory and a default ACL <code>g:devs:rwX</code>"],
 ["Someone ran chmod -R 777 to 'fix' it","Everything is now writable by every user, including scripts that run as root","<code>find PATH -perm -0002</code>. Restore from config management or backup; treat as a security incident if it was exposed"],
 ["SSH key login refused after copying files","<code>~/.ssh</code> or authorized_keys writable by group or others; sshd StrictModes rejects it","<code>journalctl -u ssh</code> shows 'bad ownership or modes'. Fix: <code>chmod 700 ~/.ssh; chmod 600 ~/.ssh/authorized_keys</code>"],
 ["Unknown setuid binary in /home or /tmp","Possible backdoor left by an attacker","<code>find / -perm -4000</code> against a known list. Isolate the host and escalate; do not just delete it"]],
 prod:`<p>Teams keep a baseline of expected setuid files and alert on new ones (auditd, AIDE, OSSEC/Wazuh file integrity monitoring). Many mount <code>/tmp</code> and <code>/home</code> with <code>nosuid</code> so setuid bits there are ignored.</p>
<p>Secrets on disk are 600 or 640 owned by the service user, or better, not on disk at all (a vault, systemd credentials). Permissions are set by config management, never by hand, so a <code>chmod -R</code> mistake can be reverted by rerunning it.</p>
<p>Containers add a twist: the UID inside a container maps to the same UID on the host unless user namespaces are on. A file owned by UID 1000 on a bind mount belongs to whoever is UID 1000 on the host.</p>`,
 apply:`<p>Create <code>/srv/projects</code> as in the code, prove with two users that both can create and edit files and that a third user cannot list the directory. Then list every setuid file on the lab server and, for three of them, write one line on why it needs setuid.</p>`,
 quiz:[{q:"A file is mode 444 (read-only for everyone), but user ravi deleted it. How?",o:["ravi is root","ravi has write and execute on the directory containing it","444 allows deletion","The sticky bit was set"],a:1,w:"Deletion changes the directory, so it needs w and x on the directory. The sticky bit would have prevented it unless ravi owned the file."},
  {q:"Why does a vulnerability in a setuid-root program like pkexec matter more than the same bug in a normal program?",o:["setuid programs are larger","The program runs as root even when a normal user starts it, so exploiting it gives root","setuid programs run at boot","They cannot be patched"],a:1,w:"setuid changes the effective UID to the file's owner. A bug there is a privilege escalation path."},
  {q:"New files in a group folder keep getting the creator's personal group. What fixes it?",o:["chmod 777","The setgid bit on the directory","The sticky bit","umask 077"],a:1,w:"setgid on a directory makes new entries inherit the directory's group."}],
 watch:"linux file permissions chmod setuid setgid sticky bit acl explained"},

{id:"a1c3",hat:"p",t:"sudo: giving admin rights without giving away root",
 pred:"A support engineer needs to restart the nginx service on a web server, and nothing else. How would you grant exactly that, and what could go wrong if you instead added them to the sudo group?",
 basics:`<p><b>root</b> (UID 0) can do anything. <b>sudo</b> lets a permitted user run a command as root (or another user) after proving who they are, and it logs every use. The rules live in <code>/etc/sudoers</code> and files in <code>/etc/sudoers.d/</code>. You never log in as root for daily work; you use sudo for the one command that needs it.</p>`,
 why:`<p>sudo is both a control and a target. A real case: <b>Baron Samedit (CVE-2021-3156)</b>, disclosed by Qualys in January 2021, was a heap overflow in sudo itself that let <b>any local user, even one not in sudoers</b>, become root. It affected legacy versions 1.8.2 to 1.8.31p2 and stable 1.9.0 to 1.9.5p1, roughly ten years of releases, and was fixed in 1.9.5p2. The response for admins was simple and urgent: patch sudo everywhere, which needs an inventory of what runs where.</p>
<p>The everyday risk is more common: rules that look narrow but are not. "Allow vim as root" is a full root shell, because vim can run shell commands.</p>`,
 how:`<p><b>Rule format:</b> <code>WHO WHERE=(AS_WHOM) COMMANDS</code>. Example: <code>%webops ALL=(root) /usr/bin/systemctl restart nginx</code> lets group webops run exactly that command as root on any host.</p>
<p><b>Always edit with visudo</b> (<code>visudo -f /etc/sudoers.d/webops</code>): it locks the file and checks syntax before saving. A syntax error in sudoers breaks sudo for everyone, and then you need console or root access to fix it.</p>
<p><b>Escapes to watch for</b> (catalogued on GTFOBins): editors (vim, less, more), interpreters (python, perl, bash), <code>find -exec</code>, <code>tar</code> with checkpoint actions, <code>systemctl edit</code>, any command with a wildcard argument. If a permitted program can start another program, the rule is effectively root. For editing files, use <code>sudoedit</code>, which edits a copy as the user and writes it back.</p>
<p><b>Useful settings:</b> <code>Defaults use_pty</code> and <code>Defaults logfile=/var/log/sudo.log</code> for auditing, <code>timestamp_timeout</code> (minutes before the password is asked again; the upstream default is 5). <b>NOPASSWD</b> is common for automation accounts; for humans it removes a speed bump an attacker with a stolen session would hit.</p>
<p><b>Order matters:</b> when several rules match, the <b>last match wins</b>, so put specific denials after broad grants only if you understand that, and prefer not to rely on denials at all.</p>`,
 code:[{t:"A narrow sudo rule, done safely",src:`sudo visudo -f /etc/sudoers.d/webops
# contents of /etc/sudoers.d/webops:
#   Cmnd_Alias NGINX = /usr/bin/systemctl restart nginx, /usr/bin/systemctl status nginx, /usr/sbin/nginx -t
#   %webops ALL=(root) NGINX
sudo chmod 440 /etc/sudoers.d/webops
sudo visudo -c                    # check every sudoers file parses
sudo -l -U ravi                   # what ravi may run (run as admin)
# as ravi:
sudo -l
sudo systemctl restart nginx      # allowed
sudo systemctl stop nginx         # denied, and logged`,note:"Files in <code>/etc/sudoers.d</code> are ignored if their name contains a dot or ends in <code>~</code>, so <code>webops.conf</code> silently does nothing."},
 {t:"Audit sudo use and versions (read-only)",src:`sudo --version | head -1          # patched against known CVEs?
sudo grep -rhv "^#" /etc/sudoers /etc/sudoers.d/ | grep -v "^$"
sudo grep -rn NOPASSWD /etc/sudoers /etc/sudoers.d/
journalctl _COMM=sudo --since today --no-pager | tail -20   # who ran what
sudo grep -E "COMMAND=" /var/log/auth.log | tail -20        # Debian/Ubuntu
sudo grep -E "COMMAND=" /var/log/secure | tail -20          # RHEL family`,note:"Every sudo use logs the user, working directory and full command. That trail is why sudo is preferred over shared root passwords."}],
 breaks:[
 ["'sudo: parse error in /etc/sudoers' and nobody can sudo","Edited without visudo, syntax error saved","Fix from a root shell: <code>pkexec visudo</code> if polkit is present, the cloud provider's serial console, or a rescue boot (lap A2). Prevent: always visudo"],
 ["Rule in sudoers.d has no effect","File name contains a dot, or wrong permissions","<code>ls /etc/sudoers.d</code>; rename without the dot; <code>visudo -c</code>"],
 ["Narrow rule turned into full root","Allowed command can spawn a shell (vim, less, find, python)","Check the command on GTFOBins. Replace with sudoedit or a wrapper script owned by root that takes no free arguments"],
 ["'user is not in the sudoers file. This incident will be reported.'","User lacks a matching rule or group membership not yet active","<code>sudo -l -U USER</code> as admin; <code>id USER</code>; log out and in after group change"],
 ["Automation fails with 'a terminal is required to read the password'","Script calls sudo without a TTY and no NOPASSWD","Grant a narrow NOPASSWD rule for the automation account only, for the exact commands it needs"]],
 prod:`<p>Production teams manage sudoers with configuration management, grant by group not by user, and review the rules like code. Many companies go further: short-lived, approved elevation (Teleport, CyberArk, or AWS Systems Manager Session Manager) and session recording, so "who ran rm -rf" has an answer.</p>
<p>Root SSH login is disabled; break-glass root access is a sealed password in a vault, used rarely and audited. Patching sudo itself is part of routine patch cycles (lap A6), because it is a high-value target that exists on every host.</p>`,
 apply:`<p>In the lab, create a <code>webops</code> group whose members can restart and check nginx and run <code>nginx -t</code>, and nothing else. Prove a member can restart nginx, cannot stop it, and cannot get a root shell through the rule. Then add a deliberately unsafe rule for <code>/usr/bin/less /var/log/*</code>, show the escape, and remove it.</p>`,
 quiz:[{q:"A user's sudo rule allows only '/usr/bin/vim /etc/hosts'. Why is that dangerous?",o:["vim is slow","vim can run shell commands, which then run as root","/etc/hosts is secret","sudo does not allow editors"],a:1,w:"From inside vim, :!sh starts a root shell. Use sudoedit for editing files."},
  {q:"You saved /etc/sudoers.d/ops.conf with a correct rule, but it is ignored. Why?",o:["It needs a reboot","sudo skips files in sudoers.d whose names contain a dot","Rules must be in /etc/sudoers","The file must be 777"],a:1,w:"sudo's includedir skips names with a dot or ending in ~."},
  {q:"Baron Samedit let users become root. Who could exploit it?",o:["Only users in the sudo group","Any local user, even one not listed in sudoers","Only remote attackers","Only root"],a:1,w:"The overflow happened before the sudoers check, so any local account could use it. Patching sudo was the fix."}],
 watch:"sudoers file tutorial visudo least privilege gtfobins"},

{id:"a1c4",hat:"p",t:"SSH keys: logging in safely and managing access",
 pred:"You connect to a server you use every day and SSH prints 'WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!'. List the possible causes, and what you would do before typing yes.",
 basics:`<p><b>SSH</b> gives you an encrypted shell on a remote machine. With <b>key authentication</b>, you hold a private key (never shared) and the server holds your public key in <code>~/.ssh/authorized_keys</code>. The server also has its own <b>host key</b>, which your client remembers in <code>~/.ssh/known_hosts</code> so you can tell it is the same server next time.</p>`,
 why:`<p>Passwords over SSH are guessed all day by bots: any server on the internet sees login attempts within minutes of going up. Keys stop that. But keys bring their own problems: they never expire by default, they get copied between laptops, and authorized_keys files collect keys of people who left years ago.</p>
<p>Host keys matter too. A real case: on 24 March 2023 GitHub replaced its RSA SSH host key after it was briefly exposed in a public repository. Every user then saw the "host identification has changed" warning, and GitHub published the new fingerprints so users could verify them before accepting. That is the correct reaction: check the fingerprint through a trusted channel, never just delete the old line and carry on.</p>`,
 how:`<p><b>Key types:</b> use <b>Ed25519</b> (<code>ssh-keygen -t ed25519</code>): short keys, fast, and the default in recent OpenSSH. RSA needs 3072 bits or more. Protect the private key with a passphrase and use <code>ssh-agent</code> so you type it once per session.</p>
<p><b>How login works:</b> the client proves it holds the private key by signing data the server checks against the public key. The private key never leaves your machine. So copying only the <code>.pub</code> file to the server is safe; copying the private key anywhere is not.</p>
<p><b>Server-side controls</b> in <code>/etc/ssh/sshd_config</code> (or a drop-in in <code>/etc/ssh/sshd_config.d/</code>): <code>PasswordAuthentication no</code>, <code>PermitRootLogin no</code> (or <code>prohibit-password</code>), <code>AllowGroups sshusers</code>. Check the effective settings with <code>sudo sshd -T</code>; for most options the <b>first</b> value read wins, so a drop-in that sets the opposite earlier overrides the main file.</p>
<p><b>Per-key restrictions</b> in authorized_keys: <code>from="10.0.0.0/8",command="/usr/local/bin/backup-only",no-port-forwarding ssh-ed25519 AAAA...</code> limits where a key can be used from and what it can run. Good for automation keys.</p>
<p><b>Do not lock yourself out:</b> keep one session open while you change sshd, test with <code>sshd -t</code>, reload, then open a <b>second</b> session to prove you can still log in.</p>`,
 code:[{t:"Set up key login and turn off passwords safely",src:`# on your laptop:
ssh-keygen -t ed25519 -C "priya@laptop-2026" -f ~/.ssh/id_ed25519
ssh-copy-id -i ~/.ssh/id_ed25519.pub priya@srv1      # appends to authorized_keys with right modes
ssh -i ~/.ssh/id_ed25519 priya@srv1 'echo key login works'
# on the server, keep this session open:
sudo tee /etc/ssh/sshd_config.d/10-hardening.conf >/dev/null <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
AllowGroups sshusers
EOF
sudo groupadd -f sshusers; sudo usermod -aG sshusers priya
sudo sshd -t && sudo systemctl reload ssh       # unit is 'sshd' on RHEL
sudo sshd -T | grep -E "passwordauthentication|permitrootlogin|allowgroups"
# from a SECOND terminal, prove you still get in before closing the first`,note:"On Ubuntu the main sshd_config includes <code>sshd_config.d/*.conf</code> near the top, so these drop-ins win over later lines in the main file."},
 {t:"Verify host keys and audit authorized keys",src:`# on the server: print its host key fingerprints
for f in /etc/ssh/ssh_host_*_key.pub; do ssh-keygen -lf "$f"; done
# on the client: compare with what you are offered
ssh-keyscan -t ed25519 srv1 2>/dev/null | ssh-keygen -lf -
ssh-keygen -R srv1                 # remove the old entry ONLY after verifying the new fingerprint
# audit every authorized key on the box (read-only)
sudo find /home /root -name authorized_keys -exec sh -c 'echo "== $1"; ssh-keygen -lf "$1"' _ {} \\;
journalctl -u ssh --since today --no-pager | grep -E "Accepted|Failed" | tail -20`,note:"Each line of the audit shows a key's bit length, fingerprint and comment. Keys with no meaningful comment cannot be traced to a person: ask, and remove what nobody claims."}],
 breaks:[
 ["'Permission denied (publickey)'","Wrong key offered, key not in authorized_keys, or bad file modes","<code>ssh -v</code> shows which keys were tried; server log shows 'bad ownership or modes'. Fix modes 700/600 and owner"],
 ["Locked out after editing sshd_config","Disabled passwords before keys worked, or AllowGroups without adding yourself","Use the still-open session, or the cloud serial console. Prevention: sshd -t, keep a session open, test a second login"],
 ["'REMOTE HOST IDENTIFICATION HAS CHANGED'","Server rebuilt, host key rotated, IP reused by another machine, or a real man-in-the-middle","Get the fingerprint from the server's console or the owner. Only then <code>ssh-keygen -R HOST</code>"],
 ["Departed employee's key still works on old servers","Keys added by hand to authorized_keys never expire","Audit keys across hosts; manage keys centrally (config management or SSH certificates with expiry)"],
 ["Password logins still accepted after setting PasswordAuthentication no","An earlier drop-in (often from cloud-init) sets yes, and the first value wins","<code>sshd -T | grep passwordauth</code>; <code>grep -r PasswordAuthentication /etc/ssh/</code>; fix the earlier file"]],
 prod:`<p>At scale, teams move away from authorized_keys files towards <b>SSH certificates</b>: an internal CA signs a user's key for a few hours after they log in through SSO, and servers trust the CA instead of individual keys. Tools: OpenSSH's own certificate support, Teleport, HashiCorp Vault's SSH engine, Smallstep. Leaving the company then means the next certificate is simply not issued.</p>
<p>Cloud teams often skip SSH entirely for humans (AWS SSM Session Manager, Google IAP) and keep port 22 closed. Hardware-backed keys (FIDO2 security keys, <code>ssh-keygen -t ed25519-sk</code>) stop a stolen laptop file from being enough.</p>
<p>Trade-off: certificates and SSO need a working CA and identity provider; keep a break-glass path.</p>`,
 apply:`<p>Generate an Ed25519 key in the lab workstation, install it for one user on srv1, turn off password and root login with a drop-in, and prove both the key login and the refusal of a password login. Then add a second key restricted with <code>from=</code> and <code>command=</code> that can only run <code>uptime</code>.</p>`,
 quiz:[{q:"Which file do you copy to a server to enable key login?",o:["~/.ssh/id_ed25519","~/.ssh/id_ed25519.pub","~/.ssh/known_hosts","/etc/ssh/ssh_host_ed25519_key"],a:1,w:"Only the public key goes on the server. The private key never leaves the client."},
  {q:"You set 'PasswordAuthentication no' at the end of sshd_config, but sshd -T still shows yes. Most likely reason?",o:["sshd needs a reboot","An included drop-in earlier in the config sets yes, and the first value wins","The option is deprecated","You must restart the client"],a:1,w:"For most sshd options the first obtained value is used. Check sshd_config.d for an earlier setting."},
  {q:"SSH warns that a known server's host key changed. What should you do first?",o:["Delete the known_hosts line and reconnect","Verify the new fingerprint through a separate trusted channel","Reinstall SSH","Use a password instead"],a:1,w:"The warning may mean a rebuild or key rotation, or an attack. Verify, then update known_hosts."}],
 watch:"ssh key authentication ed25519 sshd_config hardening tutorial"}
],
lab:{t:"Onboard, restrict and offboard on a small Linux server",where:"~/pitstop-labs/sys/a1",
 pred:"Before starting: when you offboard a user, which piece of their access do you expect to be most often forgotten, and how will you prove it is gone?",
 setupNote:`<p>Docker Compose, about 1 GB RAM. Two containers on one private network: <b>srv1</b> (Ubuntu 24.04 with OpenSSH server, nginx, sudo, acl; password login initially enabled; a few pre-made accounts including a stale one called <code>olduser</code> with an authorized key and a cron job) and <b>ws</b> (a workstation container with the SSH client, where you work as user <code>admin</code>). Enter the workstation with <code>docker compose exec ws bash</code> and reach the server with <code>ssh admin@srv1</code> (password printed by up.sh).</p>`,
 setup:`cd ~/pitstop-labs/sys/a1 && ./up.sh`,
 steps:[
 {s:"Inventory: on srv1, list every account with a login shell, every member of sudo, every authorized_keys file and every user crontab. Write down anything that looks stale.",ok:"A short table of accounts, their groups and keys, with olduser flagged and the evidence for it.",h:["<code>awk -F: '$7 !~ /nologin|false/' /etc/passwd</code>","<code>getent group sudo</code>; <code>sudo ls /var/spool/cron/crontabs</code>"]},
 {s:"Onboard priya and ravi into a new devs group with home directories, and create /srv/projects so both can create and edit each other's files while 'others' get no access.",ok:"As priya create a file, as ravi append to it; as a third user, ls /srv/projects is denied.",h:["setgid on the directory (2770) plus a default ACL <code>g:devs:rwX</code>.","Check with <code>getfacl</code> and <code>namei -l</code>."]},
 {s:"Create a webops group with a sudo rule allowing only restarting and checking nginx and running nginx -t. Add ravi to it.",ok:"ravi can restart nginx; 'sudo systemctl stop nginx' and 'sudo -i' are both refused; visudo -c passes.",h:["Use <code>visudo -f /etc/sudoers.d/webops</code> and no dot in the file name.","<code>sudo -l -U ravi</code> shows exactly the allowed commands."]},
 {s:"From ws, set up Ed25519 key login for priya, then disable password and root login on srv1 with a drop-in. Keep your first session open and prove a second key login works.",ok:"sshd -T shows passwordauthentication no and permitrootlogin no; 'ssh -o PubkeyAuthentication=no priya@srv1' is refused; key login works.",h:["<code>ssh-copy-id</code> before disabling passwords.","Add the users who need SSH to an sshusers group if you use AllowGroups, including admin."]},
 {s:"Offboard olduser fully without deleting the home directory: block all logins, kill processes, remove the cron job, sudo rights and keys. Then run ./check.sh.",ok:"ssh as olduser fails with key and password; no processes or cron job remain; ./check.sh passes every step.",h:["<code>chage -E 0 olduser</code> blocks key logins too.","<code>crontab -r -u olduser</code>; grep sudoers.d for the name."]}
 ],
 accept:["Your offboard.sh script and its report for olduser.","The sudoers file for webops and a transcript showing the allowed and refused commands.","The sshd drop-in and the sshd -T output proving it is effective."],
 stretch:"Set up an SSH user CA: sign priya's key for 1 hour with ssh-keygen -s, configure TrustedUserCAKeys on srv1, remove her authorized_keys, and show login works until the certificate expires.",
 done:"Paste your inventory table, the check.sh output, and one sentence on which access was hardest to find."},
boss:["From memory, list every place a departed user's access can remain on a Linux server and the command that removes or proves each one.","Explain what setuid, setgid on a directory, and the sticky bit each do, with one real example of each.","Explain why a sudo rule for an editor or 'find' is equivalent to full root, and how you would grant file editing safely."]
});
