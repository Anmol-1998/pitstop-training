/* Lap: Backups and disaster recovery (a4). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a4",track:"sys",name:"Backups and disaster recovery: restic, RPO, RTO and the restore drill",
goal:"Back up files and databases with restic, agree recovery point and recovery time objectives with the people who own the data, and prove them with a timed full restore.",
res:[["restic documentation","https://restic.readthedocs.io/en/stable/"],["PostgreSQL docs: Backup and restore","https://www.postgresql.org/docs/current/backup.html"],["GitLab.com database incident postmortem (2017)","https://about.gitlab.com/blog/2017/02/10/postmortem-of-database-outage-of-january-31/"],["NIST SP 800-34: Contingency planning guide","https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final"],["CISA: #StopRansomware guide (backups section)","https://www.cisa.gov/stopransomware/ransomware-guide"],["MinIO documentation (now the AIStor docs; covers mc)","https://docs.min.io/aistor/"],["Videos: restic backup tutorial and 3-2-1 rule","https://www.youtube.com/results?search_query=restic+backup+tutorial+3-2-1+backup+rule"]],
work:"With your lead's permission, find out for one system at work: what is backed up, how often, where the copies are, who would restore it, and when a restore was last tested. Do not run restores on production. Write the answers as five lines and note any question nobody could answer: that gap is the finding.",
cards:[
{id:"a4c1",hat:"p",t:"RPO, RTO and the 3-2-1 rule",
 pred:"Your company's only database server dies at 17:00. The last good backup is from 02:00, and restoring takes four hours. How much data is lost and when is the service back? Who should have agreed to those numbers in advance?",
 basics:`<p>A <b>backup</b> is a copy you can restore from after the original is lost, damaged or encrypted. Two numbers define whether backups are good enough. <b>RPO</b> (recovery point objective): how much recent data you can afford to lose, set by how often you back up. <b>RTO</b> (recovery time objective): how long the service may be down, set by how fast you can restore. Both are business decisions, made with the data owner, not chosen by the admin alone.</p>`,
 why:`<p>The most-cited backup failure in our industry is public. On <b>31 January 2017</b>, a GitLab.com engineer, working late on database replication problems, ran a delete command on the primary database server instead of the secondary and removed about 300 GB of data. Then the team found that their regular backups were not usable: the <code>pg_dump</code> backups had been failing silently, partly because of a version mismatch, and the failure emails were being rejected. They recovered from an LVM snapshot that an engineer had taken about six hours earlier for another purpose, and lost roughly six hours of database changes. GitLab published a detailed postmortem.</p>
<p>The lesson is not "be careful". It is: <b>a backup you have not restored is a hope, not a backup</b>, and backup failures must alert loudly.</p>`,
 how:`<p><b>From RPO and RTO to design:</b></p>
<table><tbody>
<tr><td>RPO 24 h</td><td>Nightly backup is enough.</td></tr>
<tr><td>RPO 15 min</td><td>Continuous log shipping (database WAL archiving, lap card 3) or frequent snapshots.</td></tr>
<tr><td>RPO near 0</td><td>Synchronous replication to another machine or site, plus backups (replication copies mistakes instantly).</td></tr>
<tr><td>RTO hours</td><td>Restore from backup onto a rebuilt server.</td></tr>
<tr><td>RTO minutes</td><td>A standby already running (replica, warm spare VM) that you fail over to.</td></tr>
</tbody></table>
<p>Lower RPO and RTO cost more. That is why the business sets them: "Is losing four hours of orders acceptable, or worth paying for a standby?"</p>
<p><b>The 3-2-1 rule:</b> at least <b>3</b> copies of the data (the original and two backups), on <b>2</b> different kinds of storage or systems, with <b>1</b> copy off-site. Modern versions add <b>1</b> copy offline or immutable (cannot be changed or deleted, even by an admin) and <b>0</b> errors in verified restores: "3-2-1-1-0".</p>
<p><b>What to back up:</b> data (databases, user files), configuration that is not in code, secrets needed to restore (encryption keys and passwords, stored somewhere that survives the disaster), and a written restore procedure. What you can rebuild from automation (OS, packages) often does not need backing up.</p>
<p><b>Retention:</b> keep enough history to recover from problems noticed late (corruption found after a week, ransomware that waited a month). A common scheme: 7 daily, 4 weekly, 12 monthly, sometimes set by law or contract.</p>`,
 code:[{t:"A one-page backup plan, as a file you keep with the system",src:`# backup-plan.yaml (example values: agree yours with the data owner)
system: orders-db
owner: "Head of Operations"           # who signs off RPO/RTO
rpo: 15m                              # max data loss
rto: 2h                               # max downtime
copies:
  - what: nightly restic snapshot of /srv/files and pg_dump
    where: MinIO bucket on backup host (different machine, same site)
  - what: copy of the restic repository
    where: object storage in another region, object lock 30 days (immutable)
  - what: continuous WAL archive
    where: same off-site bucket
retention: { daily: 7, weekly: 4, monthly: 12 }
secrets_needed_to_restore: [restic password, DB superuser, MinIO keys]
secrets_kept_in: "password manager vault, plus sealed copy in office safe"
restore_test: monthly, timed, results in ticket queue
alert_if: no successful backup in 26h, or restore test fails`,note:"Writing it down forces the questions nobody asks until the disaster: who owns the numbers, and where the restore password lives if the server holding it is gone."}],
 breaks:[
 ["Backups 'succeeded' for months but are empty or corrupt","Job exit code ignored, or a pipe hid the failing command","Alert on backup age and size, not just exit status; run a restore test"],
 ["Restore works but takes 3 days; business expected hours","RTO never agreed or tested","Time a full restore; either buy speed (standby, faster storage) or get the RTO changed in writing"],
 ["Backup encrypted, password lost with the server","Restore secrets stored only on the system being backed up","Keep restore secrets in a vault and a sealed offline copy; test restoring from a clean machine"],
 ["Replica has the same deleted table","Replication is not backup: it copies mistakes instantly","Keep point-in-time backups in addition to replicas"],
 ["Backups and server lost together","All copies in one building, account or cloud region","Off-site copy in another location and, ideally, another account with separate credentials"]],
 prod:`<p>Mature teams treat backup as a product: each system has an owner, RPO, RTO and a tested restore procedure, reviewed yearly. Tools vary (restic, Borg, Veeam on Windows/VMware, Proxmox Backup Server, cloud-native snapshots with AWS Backup), but the controls are the same: monitoring of backup freshness, immutable or offline copies, separate credentials, and scheduled restore drills with recorded times.</p>
<p>Auditors (ISO 27001, SOC 2, RBI or SEBI rules for Indian financial firms) ask for evidence of restore tests, not just backup logs.</p>`,
 apply:`<p>Write a <code>backup-plan.yaml</code> like the example for the lab's app server: decide an RPO and RTO you think a small shop would accept, list the three copies, the retention, the secrets needed to restore and where they live. You will prove or revise the numbers in the lab's timed drill.</p>`,
 quiz:[{q:"Backups run nightly at 02:00. The server dies at 17:00. What is the effective data loss?",o:["None","About 15 hours of changes","2 hours","Depends on the RTO"],a:1,w:"Everything since the last good backup is lost. Nightly backups mean an RPO of up to 24 hours."},
  {q:"Which statement about a database replica is true?",o:["It replaces backups","It lowers downtime after hardware failure but copies deletions and corruption instantly","It is always immutable","It needs no monitoring"],a:1,w:"Replicas help RTO for hardware loss; point-in-time backups are still needed for mistakes and attacks."},
  {q:"Who should decide a system's RPO and RTO?",o:["The admin alone","The data or business owner, with the admin explaining costs","The backup software","Nobody, defaults are fine"],a:1,w:"They are business trade-offs between cost and acceptable loss and downtime."}],
 watch:"rpo rto explained 3-2-1 backup rule disaster recovery"},

{id:"a4c2",hat:"p",t:"restic: encrypted, deduplicated backups you can check",
 pred:"You back up a 50 GB folder nightly where only about 200 MB changes per day. Roughly how much storage do 30 nightly snapshots take with a deduplicating tool, versus 30 full tar archives?",
 basics:`<p><b>restic</b> is a free, open-source backup program: one binary, works on Linux, Windows and macOS. It stores backups in a <b>repository</b> (a local folder, an SFTP server, or S3-compatible object storage such as MinIO or AWS S3). Each run creates a <b>snapshot</b>: a full view of your files at that moment. Data is <b>encrypted</b> before it leaves the machine and <b>deduplicated</b>, so unchanged data is stored only once.</p>`,
 why:`<p>A backup that cannot be read back is worthless, and you find out at the worst moment. A real, widely told case: in 1998, while making Toy Story 2 at Pixar, a command deleted most of the film's files from the shared server. The backups turned out to have been failing. As Pixar staff later recounted in interviews, the film was largely recovered from a copy on the home workstation of the supervising technical director, who had been working from home. Luck, not process, saved it.</p>
<p>restic is built so you can verify instead of hope: <code>restic check</code> confirms the repository's structure, and <code>check --read-data</code> re-reads and verifies the stored data itself.</p>`,
 how:`<p><b>Deduplication:</b> restic splits files into variable-size chunks (content-defined chunking, around 1 MiB on average), names each chunk by its SHA-256 hash, and uploads only chunks the repository does not already have. A snapshot is a tree of references to chunks. So 30 snapshots of a 50 GB folder with 200 MB daily change need about 50 GB + 30 x 200 MB, roughly 56 GB before compression, instead of 1.5 TB of tar files. Each snapshot still restores as a complete copy.</p>
<p><b>Encryption:</b> data is encrypted with AES-256 and authenticated with Poly1305. The repository password protects the key. <b>Lose the password and the backups are unreadable</b>: nobody can recover them.</p>
<p><b>Retention:</b> <code>restic forget</code> removes snapshots by policy (<code>--keep-daily 7 --keep-weekly 4 --keep-monthly 12</code>); <code>prune</code> (or <code>forget --prune</code>) deletes chunks no snapshot uses any more. Forget is quick; prune can take a while on big repositories.</p>
<p><b>Verification:</b> <code>restic check</code> (metadata), <code>restic check --read-data-subset=10%</code> (reads a tenth of the data each run, so a monthly rotation covers it all), and real test restores.</p>
<p><b>Configuration by environment variables:</b> <code>RESTIC_REPOSITORY</code>, <code>RESTIC_PASSWORD_FILE</code>, and for S3 <code>AWS_ACCESS_KEY_ID</code> / <code>AWS_SECRET_ACCESS_KEY</code>. Keep them in a root-only file, not in the crontab.</p>`,
 code:[{t:"Back up to MinIO (S3) and restore",src:`sudo install -m 600 /dev/null /etc/restic.env
sudo tee /etc/restic.env >/dev/null <<'EOF'
RESTIC_REPOSITORY=s3:http://minio:9000/backups/app1
RESTIC_PASSWORD_FILE=/etc/restic.pass
AWS_ACCESS_KEY_ID=app1-backup
AWS_SECRET_ACCESS_KEY=change-me-in-lab
EOF
sudo sh -c 'openssl rand -base64 32 > /etc/restic.pass && chmod 600 /etc/restic.pass'
set -a; . /etc/restic.env; set +a          # load the variables into this root shell
restic init                                 # once per repository
restic backup /srv/files /etc --tag files --exclude-caches
restic snapshots
restic diff $(restic snapshots --json | jq -r '.[-2].short_id') latest   # what changed
restic restore latest --target /tmp/restore --include /srv/files/reports
restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 12 --prune
restic check --read-data-subset=10%
restic stats --mode raw-data                # real space used after dedup and compression`,note:"Store a copy of <code>/etc/restic.pass</code> in your password vault now. The repository is useless without it, and the server holding it is the one you are protecting against losing."},
 {t:"Schedule it with a systemd timer and fail loudly",src:`sudo tee /etc/systemd/system/restic-backup.service >/dev/null <<'EOF'
[Unit]
Description=restic nightly backup
OnFailure=notify-failure@%n.service
[Service]
Type=oneshot
EnvironmentFile=/etc/restic.env
ExecStart=/usr/bin/restic backup /srv/files /etc --tag files
ExecStartPost=/usr/bin/restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 12 --prune
EOF
sudo tee /etc/systemd/system/restic-backup.timer >/dev/null <<'EOF'
[Timer]
OnCalendar=*-*-* 02:00
RandomizedDelaySec=15m
Persistent=true
[Install]
WantedBy=timers.target
EOF
sudo systemctl daemon-reload && sudo systemctl enable --now restic-backup.timer
# freshness check for monitoring: age of newest snapshot in hours
restic snapshots --latest 1 --json | jq -r '.[0].time' | xargs -I{} date -d {} +%s | awk -v now=$(date +%s) '{print (now-$1)/3600}'`,note:"<code>OnFailure=</code> runs another unit when the backup fails (write a small <code>notify-failure@.service</code> that sends mail or a chat message). The freshness number is what monitoring should alert on, above 26 hours for a nightly job."}],
 breaks:[
 ["'wrong password or no key found'","Wrong RESTIC_PASSWORD_FILE, or a different repository","Check <code>RESTIC_REPOSITORY</code> points where you think. Without the right password, data is unrecoverable"],
 ["'repository is already locked'","A previous run crashed or is still running","<code>restic list locks</code>; make sure no restic process runs (<code>pgrep restic</code>), then <code>restic unlock</code>"],
 ["Repository grows forever","forget runs but prune never does","Use <code>forget --prune</code> or schedule <code>prune</code>; check with <code>restic stats</code>"],
 ["check reports errors","Storage corruption or interrupted writes","Run <code>restic check --read-data</code>, then <code>restic repair index</code> / <code>repair snapshots</code> per the docs; keep a second repository so one bad repo is not fatal"],
 ["Backup runs nightly but no alert when it stops","Timer disabled or job failing silently","<code>systemctl list-timers</code>; alert on snapshot age, not on job emails"]],
 prod:`<p>restic and its relatives (BorgBackup, Kopia, and restic-based wrappers like autorestic and resticprofile) are common on Linux servers at small and mid-sized companies. Enterprises often use Veeam, Commvault or Rubrik for VMs and Windows, and cloud snapshots for cloud disks. Typical setups write to object storage with versioning or object lock, use a separate access key per server that can write but not delete where the backend supports it, and run a monthly restore test.</p>
<p>Trade-off: dedup and encryption make a repository efficient but opaque; you must use restic (and the password) to get anything out, so keep the binary version and password accessible offline.</p>`,
 apply:`<p>Initialise a restic repository on the lab's MinIO, back up <code>/srv/files</code> and <code>/etc</code> from app1 five times with small changes in between, show <code>restic diff</code> between two snapshots, restore one deleted file, apply a retention policy, and report the real repository size from <code>restic stats --mode raw-data</code>.</p>`,
 quiz:[{q:"You lose the restic repository password. What can you recover?",o:["Everything, using the S3 keys","Nothing: the data is encrypted and the key is protected by that password","Only file names","Only the latest snapshot"],a:1,w:"restic encrypts all data and metadata. Store the password separately from the system it protects."},
  {q:"You ran 'restic forget --keep-daily 7' but the repository size did not shrink. Why?",o:["forget only removes snapshot references; prune deletes unreferenced data","S3 caches deletes","You need a reboot","restic never deletes data"],a:0,w:"Run prune (or forget --prune) to remove data no snapshot uses."},
  {q:"What does 'restic check --read-data-subset=10%' add over a plain 'restic check'?",o:["Nothing","It actually reads and verifies a portion of the stored data, not just the metadata","It compresses the data","It restores 10% of files"],a:1,w:"Plain check verifies structure; read-data verifies that stored chunks are intact."}],
 watch:"restic backup tutorial s3 minio snapshots forget prune"},

{id:"a4c3",hat:"p",t:"Backing up databases correctly",
 pred:"Why might copying the files of a running Postgres or MySQL database with restic or rsync give you a backup that will not start, even though every file copied without error?",
 basics:`<p>A running database keeps changing its files and holds some changes in memory and in its write-ahead log. Copying the files one by one captures each at a different moment: the result can be <b>inconsistent</b> and refuse to start. Databases therefore need either their own backup tool (a <b>logical dump</b> such as <code>pg_dump</code> or <code>mysqldump</code>, or a <b>physical backup</b> such as <code>pg_basebackup</code>) or a filesystem snapshot that captures everything at a single instant.</p>`,
 why:`<p>Databases are usually the most valuable thing on a server and the easiest to back up wrongly. In the GitLab incident from card 1, the <code>pg_dump</code> job had been producing nothing useful because the backup machine ran an older <code>pg_dump</code> than the database server (PostgreSQL 9.2 tools against a 9.6 server), and the error went unnoticed. The method was fine; the verification was missing.</p>
<p>This card also uses a <b>generic scenario</b>: a team backs up <code>/var/lib/postgresql</code> with a file-level tool every night, never tests it, and discovers during an outage that the restored directory crashes on startup.</p>`,
 how:`<p><b>Logical backups</b> (<code>pg_dump</code>, <code>mysqldump --single-transaction</code>): a consistent export of one database as SQL or a compressed archive. Portable across versions and platforms, easy to restore a single table. Slow for large databases (hours for hundreds of GB) and the RPO is the time since the last dump. <code>pg_dump -Fc</code> (custom format) is compressed and lets <code>pg_restore</code> pick objects and run in parallel (<code>-j</code>). Use a <code>pg_dump</code> version equal to or newer than the server.</p>
<p><b>Physical backups</b> (<code>pg_basebackup</code>, pgBackRest, Barman; Percona XtraBackup for MySQL): a copy of the data directory taken in a way the database knows about. Fast to restore at full size.</p>
<p><b>Point-in-time recovery (PITR):</b> a base backup plus a continuous archive of the <b>write-ahead log (WAL)</b> lets you replay changes up to any moment, for example to one second before someone ran <code>DROP TABLE</code>. Set <code>archive_mode = on</code> and an <code>archive_command</code> (or use pgBackRest/WAL-G). This gives an RPO of minutes or less.</p>
<p><b>Snapshots:</b> an atomic LVM, ZFS or cloud-disk snapshot of a volume holding <b>all</b> of the database's files (data and WAL together) is crash-consistent: restoring it is like recovering from a power cut, which Postgres handles. If data and WAL are on different volumes, a non-atomic snapshot is not safe.</p>
<p><b>Restore is the test:</b> restore into a scratch instance, start it, and run a query that checks a known count or the latest row's timestamp.</p>`,
 code:[{t:"Logical dump into restic, failing loudly",src:`set -a; . /etc/restic.env; set +a
pg_dump --version; sudo -u postgres psql -Atc "select version()"   # dump tool >= server
# restic 0.17+: --stdin-from-command fails the backup if pg_dump fails
restic backup --tag pg --stdin-filename app.dump \\
  --stdin-from-command -- sudo -u postgres pg_dump -Fc app
restic snapshots --tag pg
# restore test into a scratch database:
restic dump --tag pg latest /app.dump > /tmp/app.dump
sudo -u postgres createdb app_restore_test
sudo -u postgres pg_restore -d app_restore_test -j 2 /tmp/app.dump
sudo -u postgres psql -d app_restore_test -Atc "select count(*), max(created_at) from orders"
sudo -u postgres dropdb app_restore_test`,note:"With a plain pipe (<code>pg_dump | restic backup --stdin</code>), a failed pg_dump still produces a 'successful' snapshot of a truncated file. That is exactly the silent failure GitLab hit."},
 {t:"Continuous WAL archiving for point-in-time recovery",src:`# postgresql.conf (lab values)
#   wal_level = replica
#   archive_mode = on
#   archive_command = 'test ! -f /srv/wal-archive/%f && cp %p /srv/wal-archive/%f'
#   archive_timeout = 60          # force a WAL switch at least every 60 s: RPO about 1 min
sudo systemctl restart postgresql
sudo -u postgres psql -c "select pg_switch_wal();"
sudo -u postgres psql -xc "select archived_count, failed_count, last_failed_wal from pg_stat_archiver;"
sudo -u postgres pg_basebackup -D /srv/base/$(date +%F) -Ft -z -P    # base backup
# recovery (outline): restore base backup into an empty data directory, then set
#   restore_command = 'cp /srv/wal-archive/%f %p'
#   recovery_target_time = '2026-12-22 16:59:00+05:30'
# touch recovery.signal and start the server`,note:"Watch <code>failed_count</code> in <code>pg_stat_archiver</code>: a failing archive_command means no PITR and WAL piling up on disk (lap A3). Real setups use pgBackRest or WAL-G, which handle archiving, retention and restore."}],
 breaks:[
 ["Restored data directory will not start, 'invalid checkpoint record'","Files copied while running, not atomically","Use pg_dump, pg_basebackup, or an atomic snapshot of all DB volumes"],
 ["pg_dump 'server version mismatch' or empty dump","Old pg_dump against a newer server","Install the matching client version (e.g. postgresql-client-16); fail the job on non-zero exit"],
 ["Restore takes far longer than the RTO","Logical restore of a large DB rebuilds every index","Use physical backups for big DBs; pg_restore -j for parallelism; time it in drills"],
 ["pg_wal fills the disk","archive_command failing, WAL kept until archived","<code>pg_stat_archiver</code> failed_count and last_failed_wal; fix the target, do not delete WAL"],
 ["Restore 'works' but recent data missing","Dump ran from a lagging replica, or PITR target too early","Check the newest timestamp after restore; record which source the dump came from"]],
 prod:`<p>PostgreSQL teams typically run pgBackRest, Barman or WAL-G: full and incremental physical backups to object storage, continuous WAL archiving, retention, and one-command restore. MySQL teams use Percona XtraBackup or binlog-based PITR. Managed databases (RDS, Cloud SQL, Azure Database) do this for you, but you still choose retention and must test restores, including into another account.</p>
<p>A logical dump is often kept as well, for portability and single-table restores. The restore check is automated: restore, start, run sanity queries, report time and row counts.</p>`,
 apply:`<p>Back up the lab's Postgres <code>app</code> database into restic with <code>--stdin-from-command</code>, then break the dump command (wrong database name) and show the backup job fails instead of storing an empty snapshot. Restore the good dump into a scratch database and verify row counts against the original.</p>`,
 quiz:[{q:"Why is 'restic backup /var/lib/postgresql' on a running server risky?",o:["restic cannot read binary files","Files are copied at different moments, so the copy may be inconsistent and fail to start","It is too slow","Postgres locks all files"],a:1,w:"Use a database-aware method or an atomic snapshot of all database files."},
  {q:"Someone dropped a table at 16:59. You have last night's base backup and a continuous WAL archive. What can you do?",o:["Only restore last night's state","Replay WAL to just before 16:59 (point-in-time recovery)","Nothing","Restore from the replica"],a:1,w:"Base backup plus WAL replay to recovery_target_time restores the state just before the mistake."},
  {q:"pg_dump | restic backup --stdin: pg_dump fails half-way. What happens with a plain pipe?",o:["restic detects it and fails","restic stores a snapshot of the partial output and reports success","The pipe retries","Postgres rolls back"],a:1,w:"restic only sees stdin ending. Use --stdin-from-command (restic 0.17+) so the command's exit code fails the backup."}],
 watch:"postgresql backup pg_dump pg_basebackup wal archiving point in time recovery"},

{id:"a4c4",hat:"p",t:"Ransomware-proof copies and the timed restore drill",
 pred:"An attacker gets domain admin and the backup server's credentials, then encrypts everything. Which of your backup copies survive, and what property must they have?",
 basics:`<p>Modern ransomware groups look for backups first, because victims with good backups do not pay. So at least one copy must be <b>immutable</b> (cannot be changed or deleted for a set period, even with admin credentials) or <b>offline</b> (not reachable from the network at all). And you must know, from practice, how long a full restore takes.</p>`,
 why:`<p>A real case: in June 2017 the NotPetya malware destroyed the IT systems of shipping company <b>Maersk</b> within hours. According to detailed reporting by Wired, every one of the company's domain controllers was wiped except one in Ghana, which had been offline because of a local power cut. That single surviving copy was flown to the UK and used to rebuild Active Directory, without which nothing else could be restored. An offline copy existed only by accident.</p>
<p>Government guidance now says it plainly: CISA's ransomware guide tells organisations to keep offline, encrypted backups and to test them regularly.</p>`,
 how:`<p><b>Making a copy attack-resistant:</b></p>
<table><tbody>
<tr><td><b>Object lock</b> (S3, MinIO, Azure immutable blobs)</td><td>In compliance mode, objects cannot be deleted or overwritten before their retention date, even by the account root. Governance mode can be bypassed by users with a special permission.</td></tr>
<tr><td><b>Append-only targets</b></td><td>restic's rest-server with <code>--append-only</code>, Borg's append-only mode: clients can add backups but not delete them. Pruning happens from a separate, trusted machine.</td></tr>
<tr><td><b>Pull, not push</b></td><td>The backup server connects to clients and pulls data; a compromised client has no credentials to the backup store.</td></tr>
<tr><td><b>Separate identity</b></td><td>The backup system is not joined to the main domain and uses different admin accounts and MFA. Stolen domain admin then does not open it.</td></tr>
<tr><td><b>Offline media</b></td><td>Tape or removable disks rotated off-site. Slow, cheap and very hard to attack remotely.</td></tr>
</tbody></table>
<p><b>The restore drill:</b> pick a date, rebuild the system on clean infrastructure using only the backups, the written runbook and the vaulted secrets, and time each step. Measure the <b>actual</b> RPO (newest data restored vs. the moment of "failure") and <b>actual</b> RTO (start to service answering correctly). Record what slowed you down and fix one thing before the next drill.</p>
<p><b>Restore order matters</b> in a full-site disaster: identity (AD, or your SSO), then networking and DNS, then databases, then applications. Without identity, nobody can log in to restore anything else, as Maersk found.</p>`,
 code:[{t:"Immutable bucket on MinIO and a restore drill script",src:`# create a bucket with object locking (must be enabled at creation)
mc alias set lab http://minio:9000 minioadmin minioadmin-lab
mc mb --with-lock lab/backups-locked
mc retention set --default COMPLIANCE 7d lab/backups-locked
mc retention info lab/backups-locked
echo test > /tmp/t.txt && mc cp /tmp/t.txt lab/backups-locked/t.txt
mc rm lab/backups-locked/t.txt        # only adds a delete marker; the locked version stays
mc ls --versions lab/backups-locked/t.txt
mc rm --versions --force lab/backups-locked/t.txt
#   -> refused for the locked version: object is WORM protected until its retention date

# drill.sh on the empty restore host: time each phase
start=$(date +%s)
phase(){ echo "$(date +%T) +$(( $(date +%s)-start ))s  $1"; }
phase "install restic and postgres";  apt-get install -y restic postgresql >/dev/null
phase "fetch secrets from vault";      # manual step: paste restic password into /etc/restic.pass
phase "restore files";                 restic restore latest --tag files --target /
phase "restore database";              restic dump --tag pg latest /app.dump | sudo -u postgres pg_restore -C -d postgres
phase "verify";                        sudo -u postgres psql -d app -Atc "select max(created_at) from orders"
phase "done"`,note:"The newest <code>created_at</code> after restore, compared with when the drill's 'disaster' happened, is your measured RPO. The final timestamp is your measured RTO. Write both in the ticket."}],
 breaks:[
 ["Attacker deleted the backups with the backup server's admin password","Backups reachable with the same credentials as production","Immutable or append-only copy; separate accounts and MFA for the backup system"],
 ["Could not enable object lock on an existing bucket","Object lock must be chosen at bucket creation (in most S3 implementations)","Create a new locked bucket and copy into it"],
 ["Drill stalled for hours waiting for a password","Restore secrets in the system that was 'lost'","Vault plus sealed offline copy; drill from a clean laptop to prove it"],
 ["Restored apps cannot log anyone in","Identity (AD, SSO, DNS) restored last or not at all","Write a restore order; restore identity and DNS first; back up domain controllers (lap A8)"],
 ["Restore OK but compliance retention made storage costs jump","Long COMPLIANCE retention on fast-changing data","Match retention to need; use governance mode for shorter-lived tiers; lifecycle rules for old versions"]],
 prod:`<p>Backup vendors now sell immutability as a headline feature (Veeam hardened repositories, Rubrik, Cohesity, AWS Backup Vault Lock). Insurers increasingly ask for evidence of immutable or offline backups and MFA on backup consoles before issuing cyber policies.</p>
<p>Drills are scheduled (quarterly or yearly for full-site; monthly for single systems), run by someone other than the person who wrote the runbook, and end with a short report: measured RPO and RTO, problems found, actions. That report is the strongest evidence you can show an auditor or an interviewer.</p>`,
 apply:`<p>Create an object-locked bucket on the lab MinIO, copy your restic repository into it, and show that a delete of a locked object version is refused. Then run a timed full restore of app1 onto the empty restore host using only the repository, your runbook and the password, and record the measured RPO and RTO.</p>`,
 quiz:[{q:"Which copy most likely survives an attacker who holds domain admin and the backup admin password?",o:["A NAS share mapped on every server","A bucket with object lock in compliance mode, or an offline tape","The database replica","A second disk in the same server"],a:1,w:"Immutable or offline copies cannot be deleted with stolen credentials."},
  {q:"In a full-site disaster, what is usually restored first?",o:["The web front end","Identity and DNS (e.g. Active Directory)","Reporting databases","Email archives"],a:1,w:"Without identity and name resolution, admins and systems cannot authenticate to restore anything else."},
  {q:"After a restore drill, the newest order in the restored database is 3 hours older than the 'disaster' time. What did you measure?",o:["RTO of 3 hours","An actual RPO of 3 hours","Backup size","Network latency"],a:1,w:"Data loss window = RPO. RTO is how long the restore took."}],
 watch:"immutable backups ransomware object lock restore drill"}
],
lab:{t:"Back up a small app server and prove your RPO and RTO",where:"~/pitstop-labs/sys/a4",
 pred:"Before starting: write down the RTO you expect for a full restore of app1 onto an empty machine. You will compare it with your measured time.",
 setupNote:`<p>Docker Compose, about 2 GB RAM. Three containers on a private network: <b>app1</b> (Ubuntu 24.04 with PostgreSQL 16, a database <code>app</code> with an <code>orders</code> table that a small writer process inserts into every few seconds, user files under <code>/srv/files</code>, restic and the MinIO client installed), <b>minio</b> (S3-compatible storage, console on localhost:9001, credentials printed by up.sh), and <b>restore1</b> (an empty Ubuntu 24.04 container for the restore drill). Enter with <code>docker compose exec app1 bash</code>.</p>`,
 setup:`cd ~/pitstop-labs/sys/a4 && ./up.sh`,
 steps:[
 {s:"Write backup-plan.yaml for app1 (RPO, RTO, copies, retention, secrets, test schedule), then initialise a restic repository in MinIO bucket 'backups' with credentials in a root-only env file.",ok:"restic snapshots runs without errors and the password is stored outside app1 (e.g. in your notes as the 'vault').",h:["<code>RESTIC_REPOSITORY=s3:http://minio:9000/backups/app1</code>","<code>chmod 600</code> on the env and password files."]},
 {s:"Back up /srv/files and /etc, and the app database with pg_dump through --stdin-from-command. Schedule both with a systemd timer (or, in the container, a loop script) and add a freshness check that prints the age of the newest snapshot.",ok:"Two tagged snapshot series (files, pg); a deliberately broken dump command makes the job fail with no new pg snapshot.",h:["Change the database name to one that does not exist to test the failure.","<code>restic snapshots --tag pg --latest 1</code>"]},
 {s:"Delete /srv/files/reports and drop the orders table on app1. Restore the folder from restic and the table from the dump into the live database.",ok:"Files match the originals (checksums) and select count(*) from orders returns a number close to before.",h:["<code>restic restore latest --tag files --target / --include /srv/files/reports</code>","<code>pg_restore -d app -t orders</code> from the dumped file."]},
 {s:"Create an object-locked bucket 'backups-locked' with 7-day compliance retention, copy the repository into it (restic copy or mc mirror), and prove a locked version cannot be deleted.",ok:"mc rm --version-id on a locked object is refused with a retention error.",h:["<code>mc mb --with-lock</code>; locking cannot be added later.","<code>mc retention set --default COMPLIANCE 7d</code>"]},
 {s:"The disaster: run ./disaster.sh (stops app1 for good). On restore1, rebuild the service from backups only, timing each phase with drill.sh. Then run ./check.sh.",ok:"restore1 runs Postgres with the app database and /srv/files restored; you recorded measured RPO and RTO; ./check.sh passes every step.",h:["Install restic and postgresql on restore1 first; time that too.","Measured RPO = disaster time minus newest restored created_at."]}
 ],
 accept:["backup-plan.yaml, revised with your measured RPO and RTO.","The drill log with timestamps for each phase, and three things you would change to make it faster.","Proof that a failed pg_dump fails the backup job instead of storing a bad snapshot."],
 stretch:"Run restic's rest-server in append-only mode as a fourth container, back up app1 to it, and show app1 can add snapshots but cannot forget or prune them; run pruning from a separate admin container.",
 done:"Paste the drill log, your measured RPO and RTO against your prediction, and the check.sh output."},
boss:["Define RPO and RTO, explain who sets them, and describe the cheapest design that meets an RPO of 15 minutes and an RTO of 2 hours for one database.","Explain why replication, RAID and snapshots on the same storage are not backups, with one failure each does not protect against.","Describe how an attacker with domain admin would try to destroy backups, and three controls that stop them."]
});
