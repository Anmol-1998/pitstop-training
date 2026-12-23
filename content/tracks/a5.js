/* Lap: Automation with Ansible (a5). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a5",track:"sys",name:"Automation: patch and configure ten machines with Ansible",
goal:"Stop configuring servers by hand: describe them in Ansible playbooks, apply the same change to ten machines safely, and patch a fleet in rolling batches.",
res:[["Ansible documentation","https://docs.ansible.com/"],["Ansible: Getting started","https://docs.ansible.com/ansible/latest/getting_started/index.html"],["Ansible: Playbook best practices (tips and tricks)","https://docs.ansible.com/ansible/latest/tips_tricks/ansible_tips_tricks.html"],["Ansible builtin module index","https://docs.ansible.com/ansible/latest/collections/ansible/builtin/index.html"],["SEC order on Knight Capital (2013)","https://www.sec.gov/litigation/admin/2013/34-70694.pdf"],["Videos: Ansible tutorial for beginners","https://www.youtube.com/results?search_query=ansible+tutorial+for+beginners+playbook+inventory+roles"]],
work:"With your lead's permission, pick one repeated manual task at work (setting up a developer VM, installing an agent, checking disk space on several servers) and write an Ansible playbook for it that runs only in --check mode, or against a test machine. Show it to the person who usually does the task and ask what you missed.",
cards:[
{id:"a5c1",hat:"p",t:"Why configuration management: drift, idempotency and inventory",
 pred:"You must change one line in sshd_config on 40 servers. You SSH into each one by hand. Name three ways this goes wrong, even if you are very careful.",
 basics:`<p><b>Configuration management</b> means describing how servers should be (packages, files, users, services) in code, and letting a tool make them so. <b>Ansible</b> is the most common such tool for Linux and network admins: it connects over SSH (WinRM or SSH for Windows), needs nothing installed on the targets except Python, and reads simple YAML files. The list of machines it manages is the <b>inventory</b>.</p>`,
 why:`<p>Hand changes drift: two servers that "should be the same" quietly differ, and nobody knows until one behaves differently. A real and costly case: on <b>1 August 2012</b>, Knight Capital deployed new trading code by hand to eight servers. According to the US SEC's order, a technician did not copy the new code to one of the eight. That server still had old, unused code that a reused configuration flag switched back on. In about 45 minutes it sent millions of unintended orders, and Knight lost more than 460 million US dollars. The SEC noted the firm had no written procedure requiring a second person to review the deployment.</p>
<p>Automation does not make mistakes impossible, but it makes them consistent, visible in code review, and repeatable to fix.</p>`,
 how:`<p><b>Idempotency:</b> a task describes a desired <b>state</b> ("package nginx is present", "this line is in the file"), not an action. Running it once or ten times gives the same result, and Ansible reports <code>ok</code> (already right) or <code>changed</code> (it fixed something). A shell script that does <code>echo line >> file</code> adds a duplicate line every run; Ansible's <code>lineinfile</code> does not.</p>
<p><b>Push model, agentless:</b> you run <code>ansible-playbook</code> from a <b>control node</b> (your laptop or a CI runner). It SSHes to each host, copies small Python modules, runs them, and collects results. Default parallelism is 5 hosts at once (<code>forks</code>). Puppet, Chef and Salt instead run agents that pull configuration on a schedule.</p>
<p><b>Inventory:</b> an INI or YAML file of hosts and <b>groups</b> (<code>[web]</code>, <code>[db]</code>, <code>[ubuntu]</code>). Groups let you target "all web servers" and give each group its own variables. In the cloud, a <b>dynamic inventory</b> plugin asks the provider's API for the current host list.</p>
<p><b>Ad-hoc commands</b> run one module against many hosts, for quick checks: <code>ansible web -m ping</code>, <code>ansible all -m shell -a "df -h /"</code>.</p>`,
 code:[{t:"Inventory, config and first ad-hoc commands",src:`mkdir -p ~/fleet && cd ~/fleet
cat > inventory.ini <<'EOF'
[web]
node[01:06]

[db]
node[07:08]

[rocky]
node[09:10]

[ubuntu:children]
web
db

[all:vars]
ansible_user=admin
EOF
cat > ansible.cfg <<'EOF'
[defaults]
inventory = inventory.ini
forks = 10
host_key_checking = True
EOF
ssh-keyscan node01 node02 2>/dev/null | head -2     # trust host keys once (lab: done by up.sh)
ansible all -m ping                                  # pong from every reachable host
ansible all -m setup -a "filter=ansible_distribution*"   # facts: OS and version
ansible web -m shell -a "df -h / | tail -1"
ansible all -m command -a "uptime" --limit node01,node09`,note:"<code>node[01:06]</code> is a range: node01 to node06. Ansible reads <code>ansible.cfg</code> from the current directory first, so each project can have its own."}],
 breaks:[
 ["'UNREACHABLE! ... Permission denied (publickey)'","Wrong user or key for the target","<code>ssh admin@node01</code> by hand; set <code>ansible_user</code> and <code>--private-key</code> or ssh-agent"],
 ["'Host key verification failed'","Host not in known_hosts","Verify and add with ssh-keyscan (lab) or proper host-key distribution; avoid disabling checking in production"],
 ["'/usr/bin/python3: not found'","Minimal image without Python","Install Python first with the <code>raw</code> module; or use an image that includes it"],
 ["Running the same shell task twice gives different results","Task not idempotent (appends, creates)","Use a module (<code>lineinfile</code>, <code>copy</code>, <code>apt</code>) or add <code>creates:</code> / <code>changed_when:</code>"],
 ["One host shows a different config from the rest","Someone changed it by hand (drift)","Run the playbook with <code>--check --diff</code> to see the drift; fix the process, not just the host"]],
 prod:`<p>Ansible is very common in Indian IT services firms, banks and product companies for Linux and network automation. Large teams keep playbooks in Git, run them from CI or from Ansible Automation Platform / AWX (a web UI with scheduling, credentials and audit logs), and require review before merge. Terraform usually creates the machines; Ansible configures them.</p>
<p>The cultural rule that matters most: once a setting is managed by Ansible, nobody changes it by hand. Otherwise the next run silently reverts the hand change, or the hand change is lost when the server is rebuilt.</p>`,
 apply:`<p>In the lab, write the inventory for the ten nodes with groups web, db, ubuntu and rocky, and use ad-hoc commands to report the OS, kernel version, free disk on / and uptime of every node in one run. Note which hosts differ.</p>`,
 quiz:[{q:"What does it mean that an Ansible task is idempotent?",o:["It runs on one host only","Running it repeatedly leaves the system in the same state, changing things only when needed","It cannot fail","It runs in parallel"],a:1,w:"Tasks declare desired state; a second run reports ok instead of changing again."},
  {q:"What must be installed on a Linux target for Ansible to manage it?",o:["An Ansible agent","SSH access and Python","Docker","Nothing at all"],a:1,w:"Ansible is agentless but its modules need Python on the target (the raw module is the exception)."},
  {q:"Knight Capital's 2012 loss started with what kind of failure?",o:["A database outage","New code not deployed to one of eight servers in a manual deployment","A DDoS attack","A cloud provider failure"],a:1,w:"Per the SEC order, one server kept old code that a reused flag reactivated."}],
 watch:"ansible tutorial for beginners inventory ad hoc commands idempotency"},

{id:"a5c2",hat:"p",t:"Playbooks, modules and handlers",
 pred:"A playbook updates nginx's config file and should reload nginx, but only when the file actually changed. How would you express 'only if changed' without writing an if statement?",
 basics:`<p>A <b>playbook</b> is a YAML file with one or more <b>plays</b>. Each play targets hosts and runs <b>tasks</b> in order. Each task calls a <b>module</b> (apt, dnf, copy, template, service, user, lineinfile...) with arguments. A <b>handler</b> is a task that runs only when another task notifies it and that task reported <code>changed</code>, typically "restart the service".</p>`,
 why:`<p>Most outages caused by config management are not caused by the tool but by unsafe playbooks: a restart on every run, a config pushed without a syntax check, a <code>shell</code> task that reports <code>changed</code> every time so nobody notices real changes. This card is a <b>generic scenario</b>: a team's playbook restarted the database on every run "just to be safe", and a routine run during business hours caused a short outage. Handlers and validation remove that whole class of problem.</p>`,
 how:`<p><b>Prefer specific modules over shell:</b> <code>ansible.builtin.apt</code>, <code>dnf</code>, <code>package</code> (either), <code>copy</code>, <code>template</code>, <code>lineinfile</code>, <code>blockinfile</code>, <code>user</code>, <code>group</code>, <code>file</code>, <code>systemd_service</code>, <code>ufw</code>. They are idempotent, report changes accurately and support check mode. Use <code>command</code>/<code>shell</code> only when no module fits, and then set <code>changed_when</code>.</p>
<p><b>Handlers:</b> tasks <code>notify: reload nginx</code>; the handler runs <b>once</b>, at the end of the play, however many tasks notified it. Run them earlier with <code>meta: flush_handlers</code>.</p>
<p><b>validate:</b> <code>template</code> and <code>copy</code> accept <code>validate: nginx -t -c %s</code> or <code>validate: /usr/sbin/sshd -t -f %s</code> or <code>visudo -cf %s</code>. The new file is checked before it replaces the old one; a bad config never lands.</p>
<p><b>Check and diff:</b> <code>ansible-playbook site.yml --check --diff</code> shows what would change without changing it. Run it first, every time.</p>
<p><b>Useful flags:</b> <code>--limit node01</code> (try on one host), <code>--tags nginx</code> (only tagged tasks), <code>--start-at-task</code>, <code>-v</code> to <code>-vvvv</code> for detail. <b>become: true</b> runs tasks with sudo.</p>
<p><b>Facts</b> (<code>ansible_facts</code>) are gathered at the start: OS family, IPs, memory. Use them in conditions: <code>when: ansible_facts['os_family'] == 'Debian'</code>.</p>`,
 code:[{t:"A safe web-server playbook with handlers and validation",src:`# web.yml
- name: Configure web servers
  hosts: web
  become: true
  tasks:
    - name: Install nginx
      ansible.builtin.apt:
        name: nginx
        state: present
        update_cache: true
        cache_valid_time: 3600

    - name: Deploy site config
      ansible.builtin.template:
        src: templates/site.conf.j2
        dest: /etc/nginx/sites-available/default
        owner: root
        group: root
        mode: "0644"
        backup: true
      notify: Reload nginx

    - name: Harden sshd (validated before replace)
      ansible.builtin.lineinfile:
        path: /etc/ssh/sshd_config.d/10-ansible.conf
        line: "PasswordAuthentication no"
        create: true
        mode: "0600"
        validate: /usr/sbin/sshd -t -f %s
      notify: Reload ssh

    - name: Ensure nginx runs and starts at boot
      ansible.builtin.systemd_service:
        name: nginx
        state: started
        enabled: true

  handlers:
    - name: Reload nginx
      ansible.builtin.systemd_service: { name: nginx, state: reloaded }
    - name: Reload ssh
      ansible.builtin.systemd_service: { name: ssh, state: reloaded }`,note:"Validating a sshd drop-in with <code>-f %s</code> checks only that file's syntax in isolation; a full check after deploying is <code>sshd -t</code>. Validation for nginx needs a test command that includes the candidate file, which is why many teams validate the whole config in a handler before reloading."},
 {t:"Run it the safe way",src:`ansible-playbook web.yml --syntax-check
ansible-lint web.yml                         # style and common mistakes (pip install ansible-lint)
ansible-playbook web.yml --check --diff --limit node01   # what would change on one host
ansible-playbook web.yml --limit node01      # apply to one host
curl -sI http://node01 | head -1             # verify
ansible-playbook web.yml                     # then the whole group
ansible-playbook web.yml                     # second run: expect changed=0 everywhere`,note:"The second run reporting <code>changed=0</code> is your idempotency test. Any task that reports changed on every run needs fixing."}],
 breaks:[
 ["Handler never ran","Task reported ok (no change), or play failed before the end","Normal if nothing changed. If a later task failed, use <code>--force-handlers</code> or flush handlers earlier"],
 ["YAML error 'mapping values are not allowed here'","Indentation or an unquoted colon","<code>--syntax-check</code>; quote strings with colons; use spaces, never tabs"],
 ["shell task reports changed on every run","command/shell cannot know if it changed anything","Add <code>changed_when: false</code> for read-only commands, or <code>creates:</code>, or switch to a module"],
 ["Pushed a broken config; service would not reload","No validate step","Add <code>validate:</code> to template/copy; restore the <code>backup: true</code> copy"],
 ["--check reports failures on tasks that depend on earlier ones","Earlier task did not really run in check mode (e.g. package not installed)","Expected; use <code>when: not ansible_check_mode</code> carefully, or accept and test on one host"]],
 prod:`<p>Teams lint playbooks in CI (ansible-lint, yamllint), test roles against throwaway containers or VMs with <b>Molecule</b>, and run <code>--check --diff</code> on a schedule to detect drift without changing anything. Fully qualified module names (<code>ansible.builtin.apt</code>) are the modern standard and avoid clashes between collections.</p>
<p>Trade-off: Ansible is easy to start and slow at large scale (thousands of hosts per run take time). Big fleets split runs, raise forks, use pull mode (<code>ansible-pull</code>) or move to image-based builds where servers are replaced rather than changed.</p>`,
 apply:`<p>Write <code>web.yml</code> that installs nginx on the web group, deploys a template showing each host's name and IP, validates sshd changes, and reloads services through handlers. Prove: first run changes things, second run shows <code>changed=0</code>, and a deliberately broken template is refused by validation.</p>`,
 quiz:[{q:"Three tasks notify the same 'Restart nginx' handler and all report changed. How many times does nginx restart?",o:["Three","Once, at the end of the play","Zero","Once per task, immediately"],a:1,w:"Handlers are de-duplicated and run once when handlers are flushed (end of play by default)."},
  {q:"What does 'validate: visudo -cf %s' on a template task do?",o:["Runs visudo after deploying","Checks the rendered file before it replaces the real one; a failure leaves the old file in place","Encrypts the file","Nothing in check mode"],a:1,w:"%s is the temporary candidate file. If validation fails, the destination is not touched."},
  {q:"Which command shows what a playbook would change on one host, without changing it?",o:["ansible-playbook site.yml --limit node01","ansible-playbook site.yml --check --diff --limit node01","ansible node01 -m ping","ansible-lint site.yml"],a:1,w:"--check is dry run, --diff shows file differences, --limit restricts hosts."}],
 watch:"ansible playbook handlers templates check mode diff tutorial"},

{id:"a5c3",hat:"p",t:"Variables, templates, roles and secrets",
 pred:"Your web servers need the same nginx config, except production needs a higher worker_connections value and a different domain name than staging. Where would you put those differences so the playbook stays the same?",
 basics:`<p><b>Variables</b> hold the values that differ between hosts or environments. <b>Templates</b> (Jinja2, files ending <code>.j2</code>) are config files with placeholders filled from variables. A <b>role</b> is a standard folder layout that bundles tasks, handlers, templates and default variables for one job ("nginx", "postgres", "base hardening"), so you can reuse it. <b>Ansible Vault</b> encrypts secrets so they can live in Git.</p>`,
 why:`<p>Copy-pasted playbooks per environment drift exactly like hand-configured servers. The fix is one role with variables per environment. Secrets are the other half: passwords committed to Git in plain text are a common finding, and public repositories are scanned by attackers within minutes for keys. GitHub runs secret scanning and push protection because this happens so often. This card's example is a <b>generic scenario</b>; the lab makes you do it properly.</p>`,
 how:`<p><b>Where variables come from</b> (simplified, lowest to highest priority): role <code>defaults/main.yml</code> → inventory <code>group_vars/all</code> → <code>group_vars/GROUP</code> → <code>host_vars/HOST</code> → play <code>vars</code> → <code>-e</code> extra vars on the command line (always wins). Put sensible defaults in the role and environment specifics in group_vars. There are over twenty precedence levels in total; staying with these few keeps it understandable.</p>
<p><b>Jinja2 basics:</b> <code>{{ var }}</code> inserts a value; <code>{% if %}</code> and <code>{% for %}</code> for logic; filters like <code>{{ list | join(',') }}</code> and <code>{{ var | default('x') }}</code>. Start templates with <code>{{ ansible_managed }}</code> so humans see a "do not edit" note.</p>
<p><b>Role layout</b> (create with <code>ansible-galaxy role init NAME</code>): <code>tasks/main.yml</code>, <code>handlers/main.yml</code>, <code>templates/</code>, <code>files/</code>, <code>defaults/main.yml</code> (overridable), <code>vars/main.yml</code> (hard to override), <code>meta/main.yml</code>. Community roles and collections come from <b>Ansible Galaxy</b>; pin versions in <code>requirements.yml</code> and read the code before trusting it with root.</p>
<p><b>Vault:</b> <code>ansible-vault encrypt_string</code> encrypts one value with AES-256; <code>ansible-vault create group_vars/prod/vault.yml</code> encrypts a whole file. Pass the password with <code>--ask-vault-pass</code> or a <code>--vault-password-file</code> kept outside the repo. A common convention: <code>vault_db_password</code> in the vault file, referenced from a plain <code>db_password: "{{ vault_db_password }}"</code> so you can grep where it is used.</p>
<p><b>no_log: true</b> on tasks that handle secrets keeps them out of output and logs.</p>`,
 code:[{t:"A role with defaults, group_vars and a template",src:`ansible-galaxy role init roles/nginx
# roles/nginx/defaults/main.yml
#   nginx_worker_connections: 1024
#   site_name: staging.example.test
# group_vars/prod.yml
#   nginx_worker_connections: 4096
#   site_name: shop.example.test
# roles/nginx/templates/nginx.conf.j2 (excerpt):
#   # {{ ansible_managed }}
#   events { worker_connections {{ nginx_worker_connections }}; }
#   http {
#     server {
#       server_name {{ site_name }};
#       {% for ip in allowed_admin_ips | default([]) %}
#       allow {{ ip }};
#       {% endfor %}
#     }
#   }
# site.yml
#   - hosts: web
#     become: true
#     roles: [nginx]
ansible-inventory --host node01 --yaml          # every variable node01 ends up with
ansible node01 -m debug -a "var=nginx_worker_connections"`,note:"<code>ansible-inventory --host</code> answers 'where did this value come from?' faster than reading files. The playbook is identical for staging and production; only group_vars differ."},
 {t:"Keep secrets in Git safely with Vault",src:`mkdir -p group_vars/db
ansible-vault create group_vars/db/vault.yml       # opens an editor; add:
#   vault_pg_password: "s3cret-lab-only"
cat > group_vars/db/vars.yml <<'EOF'
pg_password: "{{ vault_pg_password }}"
EOF
head -1 group_vars/db/vault.yml                     # $ANSIBLE_VAULT;1.1;AES256
ansible-vault view group_vars/db/vault.yml
echo 'lab-vault-pass' > ~/.vault_pass && chmod 600 ~/.vault_pass
ansible-playbook db.yml --vault-password-file ~/.vault_pass
# in db.yml, a task using the secret:
#   - name: Set postgres password
#     community.postgresql.postgresql_user: { name: app, password: "{{ pg_password }}" }
#     no_log: true`,note:"Never commit the vault password file. In CI it comes from the CI system's secret store. Bigger teams pull secrets at run time from HashiCorp Vault or a cloud secret manager instead."}],
 breaks:[
 ["Variable has an unexpected value","Defined in several places; a higher-precedence source wins","<code>ansible-inventory --host HOST</code>; look for <code>-e</code> on the command line and host_vars"],
 ["'undefined variable' in a template","Missing for this host or group, or typo","Add a default in the role (<code>defaults/main.yml</code>) or use <code>| default()</code>"],
 ["'Decryption failed (no vault secrets were found that could decrypt)'","Wrong or missing vault password","Pass <code>--vault-password-file</code>; check vault IDs if several are used"],
 ["Secret printed in CI logs","Task without no_log, or -vvv debugging","Add <code>no_log: true</code>; rotate the leaked secret"],
 ["Galaxy role update broke servers","Unpinned version pulled a breaking change","Pin versions in requirements.yml; test updates with Molecule or on one host"]],
 prod:`<p>Typical repository layout: <code>inventories/staging</code> and <code>inventories/prod</code> each with hosts and group_vars, shared <code>roles/</code>, and thin playbooks that map groups to roles. Environment differences live only in inventories. Changes go through pull requests; production runs happen from CI or AWX with stored credentials, never from someone's laptop with their personal key.</p>
<p>Secrets move from Ansible Vault to a central secret manager as teams grow, because rotating a password then does not need a commit to every repository that uses it.</p>`,
 apply:`<p>Turn your web playbook into an <code>nginx</code> role with defaults, a template using at least one loop and one condition, and different values for a <code>staging</code> and <code>prod</code> group in the lab inventory. Store a database password in Vault and use it with <code>no_log</code>. Show <code>ansible-inventory --host</code> for one staging and one prod host.</p>`,
 quiz:[{q:"A value is set in role defaults, group_vars/web and with -e on the command line. Which wins?",o:["Role defaults","group_vars/web","The -e extra var","The first one Ansible reads"],a:2,w:"Extra vars have the highest precedence; role defaults the lowest."},
  {q:"Where should environment-specific values (prod vs staging domain names) usually live?",o:["Hard-coded in tasks","In inventory group_vars for each environment","In the role's vars/main.yml","In the template"],a:1,w:"Keep roles generic; put differences in inventory variables."},
  {q:"What protects a password stored in a Git-committed vault.yml?",o:["Nothing, Git is private","AES-256 encryption with a vault password kept outside the repo","Base64 encoding","File permissions"],a:1,w:"Ansible Vault encrypts the content; its security depends on keeping the vault password secret."}],
 watch:"ansible roles variables jinja2 templates ansible vault tutorial"},

{id:"a5c4",hat:"p",t:"Rolling patches across the fleet",
 pred:"You need to patch and reboot 10 web servers behind a load balancer without downtime. In what order and batch size would you do it, and when should the playbook stop?",
 basics:`<p><b>Patching</b> means installing updates (security fixes above all) and, when the kernel or core libraries change, restarting services or rebooting. Doing all servers at once risks a fleet-wide outage if the update is bad. A <b>rolling update</b> patches a few at a time, checks they are healthy, and only then moves on, stopping if too many fail.</p>`,
 why:`<p>Unpatched systems are a leading way in for attackers (lap A6 covers Equifax and WannaCry), so patching must be routine, not a yearly event. But patching itself causes outages when done carelessly. The CrowdStrike incident of July 2024 (lap A2) showed what happens when one change reaches millions of machines at once. Ring-based or batched rollout, with a health check between batches and an automatic stop, is the standard answer, and Ansible gives you it in three keywords.</p>`,
 how:`<p><b>serial:</b> how many hosts each batch has. <code>serial: 1</code> one at a time; <code>serial: "20%"</code>; or a ramp <code>serial: [1, 3, "50%"]</code> (one canary, then three, then half the rest at a time).</p>
<p><b>max_fail_percentage:</b> stop the whole run if more than this share of a batch fails. <code>any_errors_fatal: true</code> stops on the first failure anywhere.</p>
<p><b>Per batch:</b> take the host out of the load balancer (<code>delegate_to</code> the LB host or call its API), patch (<code>apt: upgrade: dist</code> or <code>dnf: name: "*" state: latest</code>), reboot only if needed (<code>/var/run/reboot-required</code> on Ubuntu; <code>needs-restarting -r</code> on RHEL), wait for it to return (<code>ansible.builtin.reboot</code> waits for SSH and checks), run a health check (<code>uri</code> module against the app), put it back.</p>
<p><b>Security-only vs everything:</b> many teams apply security updates weekly and full updates monthly, after testing on staging. <code>unattended-upgrades</code> on Ubuntu or <code>dnf-automatic</code> on RHEL can apply security updates daily on their own; Ansible then handles reboots in a controlled window.</p>
<p><b>Hold what must not move:</b> pin packages that need planned upgrades (a database major version, the kernel on some hardware) with <code>apt-mark hold</code> or <code>dnf versionlock</code>, managed in the playbook.</p>`,
 code:[{t:"Rolling patch playbook with canary, health check and auto-stop",src:`# patch.yml
- name: Rolling security patching for web servers
  hosts: web
  become: true
  serial: [1, 2, "50%"]
  max_fail_percentage: 0
  tasks:
    - name: Drain from load balancer
      ansible.builtin.file:
        path: "/etc/lb/backends.d/{{ inventory_hostname }}"
        state: absent
      delegate_to: lb01
      notify: Reload lb    # runs at the end of this batch, not now; see flush below

    - name: Apply flush so draining happens before patching
      ansible.builtin.meta: flush_handlers

    - name: Upgrade packages (Ubuntu)
      ansible.builtin.apt:
        upgrade: dist
        update_cache: true
      when: ansible_facts['os_family'] == 'Debian'

    - name: Is a reboot required?
      ansible.builtin.stat: { path: /var/run/reboot-required }
      register: reboot_flag

    - name: Reboot if needed
      ansible.builtin.reboot: { reboot_timeout: 600 }
      when: reboot_flag.stat.exists

    - name: Health check
      ansible.builtin.uri: { url: "http://{{ inventory_hostname }}/health", status_code: 200 }
      register: health
      retries: 10
      delay: 3
      until: health.status == 200

    - name: Return to load balancer
      ansible.builtin.copy:
        content: "server {{ inventory_hostname }}:80;\\n"
        dest: "/etc/lb/backends.d/{{ inventory_hostname }}"
      delegate_to: lb01
      notify: Reload lb

  handlers:
    - name: Reload lb
      ansible.builtin.systemd_service: { name: nginx, state: reloaded }
      delegate_to: lb01`,note:"<code>max_fail_percentage: 0</code> means one failed host in a batch stops the run, so a bad update hits one canary, not the fleet."},
 {t:"Before and after: what needs patching, and proof it was done",src:`ansible web -b -m shell -a "apt list --upgradable 2>/dev/null | grep -c security"
ansible web -b -m shell -a "test -f /var/run/reboot-required && echo REBOOT || echo ok"
ansible-playbook patch.yml --check --diff --limit node01
ansible-playbook patch.yml
ansible web -m shell -a "uname -r; uptime -p"     # kernel and uptime after
ansible web -m package_facts --tree /tmp/facts >/dev/null && ls /tmp/facts   # package inventory per host (--tree still works but is deprecated)`,note:"Save the before and after output in the change ticket. That is the evidence a patch-compliance report (lap A6) is built from."}],
 breaks:[
 ["Whole fleet broke after a bad update","No serial, or serial with no failure threshold","Use a canary first batch and <code>max_fail_percentage</code>; test on staging first"],
 ["Reboot task times out","Host slow to boot, or did not come back (fstab, kernel)","Raise <code>reboot_timeout</code>; check console (lap A2); the batch failure should stop the run"],
 ["Users saw errors during patching","Host not drained from the load balancer before restart","Drain first, flush handlers, wait for connections to finish, then patch"],
 ["apt prompts hang the play","Config file conflict asks interactively","Set <code>dpkg_options: force-confdef,force-confold</code>, or manage that config file in Ansible"],
 ["Database upgraded to a new major version unexpectedly","Package not pinned","<code>apt-mark hold</code> / <code>dnf versionlock</code> managed by the playbook; plan major upgrades separately"]],
 prod:`<p>Real teams patch in rings: test and staging first, then a canary slice of production, then the rest, with a pause between rings to watch error rates. Windows estates use the same idea with WSUS rings or Windows Update for Business (lap A9). Cloud-native teams often replace instead of patch: build a new image with updates and roll it out through the autoscaling group.</p>
<p>Patching SLAs are usually set by severity, for example critical within days and high within a few weeks; the exact numbers come from the company's policy or a framework such as PCI DSS.</p>`,
 apply:`<p>Write <code>patch.yml</code> for the lab's web group with a ramp of [1, 2, 50%], drain and return through the lab load balancer, a health check, and zero failure tolerance. Break node03 on purpose (stop its app) and show the run stops at that batch with the other nodes still serving.</p>`,
 quiz:[{q:"With 'serial: [1, 2, \"50%\"]' and 10 hosts, how are batches formed?",o:["10 at once","1, then 2, then batches of 5 (50% of all hosts)","1, 2, 7","Random"],a:1,w:"Percentages in serial are of the total host count; after 1 and 2, batches of 5 run until all are done (the last one has the remaining 2)."},
  {q:"Why put a canary batch of one host first?",o:["It is faster","A bad update breaks one host and stops the run before it reaches the rest","Ansible requires it","To save bandwidth"],a:1,w:"Small first batches limit the blast radius of an unexpected failure."},
  {q:"On Ubuntu, how can a playbook tell if a reboot is needed after updates?",o:["uname -r","The file /var/run/reboot-required exists","apt list","dmesg"],a:1,w:"Packages that need a reboot create /var/run/reboot-required."}],
 watch:"ansible rolling update serial max_fail_percentage patching reboot"}
],
lab:{t:"Configure and patch a ten-node fleet",where:"~/pitstop-labs/sys/a5",
 pred:"Before starting: on your first full run of the web playbook, how many hosts do you expect to report a difference from the others, and why?",
 setupNote:`<p>Docker Compose, about 2 to 3 GB RAM. Twelve small containers on a private network: <b>control</b> (Ansible, ansible-lint and your work folder, mounted from the lab directory so you can edit with your own editor), <b>node01 to node08</b> (Ubuntu 24.04 with SSH and Python; one of them has been hand-modified to drift), <b>node09 and node10</b> (Rocky Linux 9), and <b>lb01</b> (nginx load balancer in front of the web group, which reads backend files from <code>/etc/lb/backends.d/</code>). SSH keys are pre-shared from control as user <code>admin</code> with sudo. Containers cannot reboot, so the <code>reboot</code> task is replaced in the lab by restarting the app service (the playbook skeleton marks where); everything else matches a real fleet. Enter with <code>docker compose exec control bash</code>.</p>`,
 setup:`cd ~/pitstop-labs/sys/a5 && ./up.sh`,
 steps:[
 {s:"Write inventory.ini with groups web (node01-06), db (node07-08), rocky (node09-10), and staging/prod groups (your choice of split). Report OS, kernel, free disk and uptime for all ten in one ad-hoc run.",ok:"ansible all -m ping returns pong from all ten, and you have a one-line-per-host report.",h:["<code>ansible all -m setup -a 'filter=ansible_distribution*'</code>","<code>ansible all -m shell -a 'df -h / | tail -1'</code>"]},
 {s:"Write a base playbook that, on every node, creates an 'ops' group and user with your SSH key, installs chrony, htop and curl (apt or dnf by OS family), and sets a login banner. Run it twice.",ok:"Second run reports changed=0 on all hosts; one host's drift (found in the first run's diff) is fixed.",h:["<code>ansible.builtin.package</code> works on both families.","Run with <code>--check --diff</code> first to spot the drifting host."]},
 {s:"Build an nginx role for the web group with a template (hostname, IP, environment), handlers and validation; staging and prod differ only in group_vars. Store a db password in Vault and set it on the db group with no_log.",ok:"curl to lb01 rotates between six backends showing their names; ansible-inventory --host shows different values for a staging and a prod host; the vault file starts with $ANSIBLE_VAULT.",h:["<code>ansible-galaxy role init roles/nginx</code>","Template validation: render to a temp file and run <code>nginx -t</code> in a handler before reload."]},
 {s:"Write patch.yml with serial [1, 2, 50%], drain and return through lb01, a /health check and max_fail_percentage 0. Run it while a loop curls lb01 every 0.2 s.",ok:"The curl loop shows no failed requests during the whole run.",h:["<code>delegate_to: lb01</code> for drain and return.","Flush handlers after draining, so the LB reloads before the node is touched."]},
 {s:"Break node03 (run ./break-node03.sh) and run patch.yml again. Then run ./check.sh.",ok:"The run stops at node03's batch with a clear failure, other nodes keep serving through lb01, and ./check.sh passes every step.",h:["Read the PLAY RECAP: which hosts were never touched?","Fix node03, rerun with <code>--limit node03</code>, then the full run."]}
 ],
 accept:["A Git repository with inventory, group_vars, the nginx role, base.yml and patch.yml, passing ansible-lint.","Output of a second base.yml run showing changed=0 on all ten hosts.","The curl loop log proving zero failed requests during rolling patching, and the stopped run's recap."],
 stretch:"Add Molecule tests for the nginx role using the Docker driver, and a CI workflow (GitHub Actions or a local act run) that lints and tests the role on every push.",
 done:"Paste the PLAY RECAP of your stopped patch run, the curl failure count, and check.sh output."},
boss:["Explain idempotency with one example of a non-idempotent shell task and its idempotent module replacement.","Design a rolling patch for 30 servers behind a load balancer: batch sizes, health checks, stop conditions, and what you do when the canary fails.","Explain Ansible variable precedence for role defaults, group_vars, host_vars and extra vars, and how you find where a value came from."]
});
