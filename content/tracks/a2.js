/* Lap: Services and boot (a2). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a2",track:"sys",name:"Services and boot: systemd, journalctl and a server that won't start",
goal:"Run and debug services with systemd and journalctl, understand every stage of the Linux boot, and bring a server that will not boot back to life.",
res:[["systemd documentation (freedesktop.org)","https://www.freedesktop.org/wiki/Software/systemd/"],["systemd.service manual","https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html"],["journalctl manual","https://www.freedesktop.org/software/systemd/man/latest/journalctl.html"],["Arch Wiki: systemd","https://wiki.archlinux.org/title/Systemd"],["Arch Wiki: Arch boot process (applies to every distro)","https://wiki.archlinux.org/title/Arch_boot_process"],["Red Hat: Managing systemd and troubleshooting boot","https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_basic_system_settings/index"],["Videos: systemd and Linux boot process","https://www.youtube.com/results?search_query=systemd+tutorial+linux+boot+process+grub+initramfs"]],
work:"With permission, on a server you can read, run 'systemctl --failed', 'systemd-analyze blame' and 'journalctl -p err -b' and write down what you find (read-only). Ask the owner whether the failed units matter. Also find out how your team reaches a server's console when SSH is down (cloud serial console, iDRAC, hypervisor console) before you ever need it.",
cards:[
{id:"a2c1",hat:"p",t:"systemd units: run a service properly",
 pred:"Your app runs fine when you start it by hand in an SSH session, but it stops when you log out and does not come back after a reboot. What is missing, and what would you write to fix it?",
 basics:`<p><b>systemd</b> is the first process the kernel starts (PID 1) on almost every modern Linux distribution. It starts everything else and keeps it running. Each thing it manages is a <b>unit</b>, described by a small text file: <code>.service</code> (a program), <code>.timer</code> (a schedule), <code>.mount</code>, <code>.socket</code>, <code>.target</code> (a group of units, like a runlevel). You control them with <code>systemctl</code>.</p>`,
 why:`<p>A service started by hand in a terminal is tied to that session, has no restart policy, no log capture and no start order. Production services need all of these. A <b>generic scenario</b> that plays out often: a team runs a worker with <code>nohup ./worker &</code>. The host reboots for a kernel patch at 03:00, the worker does not come back, and nobody notices until queues back up hours later. A ten-line unit file with <code>Restart=</code> and <code>WantedBy=</code> would have prevented it.</p>`,
 how:`<p><b>Where unit files live:</b> <code>/usr/lib/systemd/system</code> (installed by packages, do not edit), <code>/etc/systemd/system</code> (yours, wins over the package copy). To change a packaged unit, use <code>systemctl edit NAME</code>, which creates a <b>drop-in</b> override in <code>/etc/systemd/system/NAME.service.d/override.conf</code> that survives package updates.</p>
<p><b>Key settings:</b></p>
<table><tbody>
<tr><td><code>Type=</code></td><td><code>simple</code>/<code>exec</code> (process stays in the foreground: most modern apps), <code>notify</code> (app tells systemd it is ready), <code>oneshot</code> (runs and exits), <code>forking</code> (old daemons that background themselves).</td></tr>
<tr><td><code>Restart=on-failure</code></td><td>Restart after a crash or non-zero exit. <code>RestartSec=5</code> waits between tries. If it fails more than <code>StartLimitBurst</code> (default 5) times in <code>StartLimitIntervalSec</code> (default 10 s), systemd gives up and marks it failed.</td></tr>
<tr><td><code>After=</code> / <code>Wants=</code> / <code>Requires=</code></td><td>After sets <b>order</b> only. Wants and Requires set <b>dependency</b>. You usually need both: <code>Wants=network-online.target</code> plus <code>After=network-online.target</code>.</td></tr>
<tr><td><code>User=</code>, <code>EnvironmentFile=</code></td><td>Run as an unprivileged user; read settings from a file.</td></tr>
<tr><td><code>WantedBy=multi-user.target</code></td><td>In <code>[Install]</code>. <code>systemctl enable</code> creates a symlink so the unit starts at boot.</td></tr>
</tbody></table>
<p><b>enable vs start:</b> <code>start</code> runs it now; <code>enable</code> makes it start at boot. <code>enable --now</code> does both. After editing a unit file, run <code>systemctl daemon-reload</code> or systemd keeps using the old version.</p>
<p><b>Sandboxing for free:</b> <code>NoNewPrivileges=yes</code>, <code>ProtectSystem=strict</code>, <code>ProtectHome=yes</code>, <code>PrivateTmp=yes</code>. <code>systemd-analyze security NAME</code> scores a unit's exposure.</p>`,
 code:[{t:"A production-style unit for a small app",src:`sudo useradd --system --no-create-home --shell /usr/sbin/nologin worker
sudo tee /etc/systemd/system/worker.service >/dev/null <<'EOF'
[Unit]
Description=Queue worker
Wants=network-online.target
After=network-online.target

[Service]
Type=exec
User=worker
EnvironmentFile=/etc/worker.env
ExecStart=/usr/local/bin/worker --queue jobs
Restart=on-failure
RestartSec=5
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now worker
systemctl status worker          # active (running), main PID, last log lines
systemctl is-enabled worker      # enabled
systemd-analyze verify /etc/systemd/system/worker.service`,note:"<code>Type=exec</code> reports a start failure if the binary cannot be run at all, which <code>simple</code> does not. Use <code>simple</code> on systemd versions older than 240."},
 {t:"Override a packaged unit and run a job on a timer",src:`sudo systemctl edit nginx          # opens an editor for a drop-in; add:
#   [Service]
#   Restart=on-failure
#   LimitNOFILE=65536
systemctl cat nginx                # shows the original file plus your drop-in
# a timer instead of cron:
sudo tee /etc/systemd/system/cleanup.service >/dev/null <<'EOF'
[Service]
Type=oneshot
ExecStart=/usr/bin/find /var/tmp/app -mtime +7 -delete
EOF
sudo tee /etc/systemd/system/cleanup.timer >/dev/null <<'EOF'
[Timer]
OnCalendar=daily
Persistent=true
[Install]
WantedBy=timers.target
EOF
sudo systemctl daemon-reload && sudo systemctl enable --now cleanup.timer
systemctl list-timers cleanup.timer`,note:"<code>Persistent=true</code> runs a missed job at the next boot if the machine was off at the scheduled time, which cron does not do. Timer runs are logged in the journal like any service."}],
 breaks:[
 ["Edited the unit file but nothing changed","systemd still uses the old version in memory","<code>systemctl status</code> warns 'unit file changed on disk'. Fix: <code>systemctl daemon-reload</code>, then restart"],
 ["Service starts by hand but not at boot","Not enabled, or WantedBy missing","<code>systemctl is-enabled NAME</code>. Fix: add <code>[Install] WantedBy=multi-user.target</code>, then enable"],
 ["'Start request repeated too quickly', unit failed","Crash loop hit the start limit","<code>journalctl -u NAME -n 50</code> for the real error; fix it; <code>systemctl reset-failed NAME</code>"],
 ["App starts before the network or database is ready","After= without a dependency, or a dependency on network.target only","Use <code>network-online.target</code>; better, make the app retry its connections"],
 ["Service works as root, fails as User=","File permissions, or ProtectHome/ProtectSystem hides a path","Journal shows 'Permission denied' or 'Read-only file system'. Fix ownership or add <code>ReadWritePaths=</code>"]],
 prod:`<p>On VMs and bare metal, systemd is the process supervisor for almost everything: databases, web servers, agents. Teams ship unit files with their packages or through Ansible, never hand-edit packaged units, and put overrides in drop-ins. In containers, the container runtime or Kubernetes plays systemd's role instead, but the ideas (restart policy, dependencies, readiness) carry over directly.</p>
<p>Monitoring watches <code>systemctl --failed</code> (node_exporter's systemd collector exposes unit states) so a failed unit pages someone instead of waiting for users.</p>`,
 apply:`<p>Write a unit for a tiny Python HTTP server running as an unprivileged user on port 8080, with restart on failure and three sandbox options. Kill its process with <code>kill -9</code> and show in the journal that systemd restarted it. Then make it crash on start five times quickly and show the start-limit failure and how to clear it.</p>`,
 quiz:[{q:"A unit has After=postgresql.service but no Wants= or Requires=. Postgres is disabled. What happens at boot?",o:["The unit waits forever","The unit starts anyway; After only orders units that are both being started","Postgres is started automatically","Boot fails"],a:1,w:"After/Before set order only. Without Wants/Requires, systemd does not pull the other unit in."},
  {q:"You changed ExecStart in /etc/systemd/system/app.service and ran 'systemctl restart app', but the old command still runs. Why?",o:["You need a reboot","You did not run systemctl daemon-reload","Restart ignores ExecStart","The unit is masked"],a:1,w:"systemd caches unit files until daemon-reload."},
  {q:"How should you change a setting in a unit installed by a package so it survives updates?",o:["Edit /usr/lib/systemd/system/NAME.service","Use systemctl edit NAME to create a drop-in in /etc","Copy it to /tmp","Edit it and chattr +i the file"],a:1,w:"Drop-ins in /etc/systemd/system/NAME.service.d/ override the packaged file and are left alone by package updates."}],
 watch:"systemd service unit file tutorial restart enable timers"},

{id:"a2c2",hat:"p",t:"journalctl: finding the one line that explains the failure",
 pred:"A service crashed at about 02:15 last night, and the server has rebooted since. Which command would show you its logs from just before the crash?",
 basics:`<p><b>journald</b> is systemd's log collector. It captures everything services print to stdout and stderr, kernel messages and syslog messages, and stores them with metadata (unit, PID, priority, boot). <b>journalctl</b> reads and filters them. Many distributions still also write plain-text files in <code>/var/log</code> (via rsyslog), but the journal is usually the fastest place to look.</p>`,
 why:`<p>"It crashed" is not a diagnosis. The journal almost always holds the actual reason within a few lines of the failure: an exception, a "permission denied", "address already in use", an OOM kill. The skill is filtering a million lines down to those few.</p>
<p>A <b>generic scenario</b> many admins meet once: a server rebooted overnight, and the logs from before the reboot are gone, because the journal was stored only in memory (<code>/run/log/journal</code>). The evidence of why it rebooted vanished with the reboot. Making the journal persistent takes one directory and one setting, and should be done before you need it.</p>`,
 how:`<p><b>Filters you combine:</b></p>
<table><tbody>
<tr><td><code>-u nginx</code></td><td>One unit (repeat for several).</td></tr>
<tr><td><code>-b</code>, <code>-b -1</code>, <code>--list-boots</code></td><td>This boot, the previous boot, list all stored boots.</td></tr>
<tr><td><code>--since "2026-12-22 02:00" --until "02:30"</code></td><td>Time window; also <code>--since -1h</code>, <code>yesterday</code>.</td></tr>
<tr><td><code>-p err</code></td><td>Priority err and worse (0 emerg to 7 debug). <code>-p warning..err</code> for a range.</td></tr>
<tr><td><code>-k</code></td><td>Kernel messages only (this boot): hardware, OOM killer, disks.</td></tr>
<tr><td><code>-f</code>, <code>-n 100</code>, <code>-e</code></td><td>Follow live; last 100 lines; jump to the end.</td></tr>
<tr><td><code>-o json-pretty</code>, <code>-o short-iso</code></td><td>Output formats, for scripts and precise timestamps.</td></tr>
<tr><td><code>_PID=1234</code>, <code>_COMM=sshd</code>, <code>SYSLOG_IDENTIFIER=cron</code></td><td>Match on any journal field.</td></tr>
</tbody></table>
<p><b>Persistence:</b> if <code>/var/log/journal</code> exists (and <code>Storage=auto</code>, the default), logs survive reboots. Otherwise they live in RAM under <code>/run/log/journal</code>. Ubuntu and Debian 12 create the directory; some minimal images do not.</p>
<p><b>Size:</b> by default the journal uses up to 10% of the filesystem, capped at 4 GiB. Set <code>SystemMaxUse=</code> in <code>/etc/systemd/journald.conf</code>, check with <code>journalctl --disk-usage</code>, trim with <code>--vacuum-time=14d</code>.</p>
<p><b>Reading the OOM killer:</b> a service that dies with no error of its own may have been killed by the kernel for memory. Look for <code>Out of memory: Killed process</code> in <code>journalctl -k</code>, and <code>status=9/KILL</code> or <code>oom-kill</code> in the unit's status.</p>`,
 code:[{t:"The filters you will use every week",src:`systemctl --failed                                   # what is broken right now
systemctl status nginx -n 30                         # state plus last 30 lines
journalctl -u nginx -b -p warning --no-pager         # warnings and worse, this boot
journalctl -u worker --since "2026-12-22 02:00" --until "2026-12-22 02:30"
journalctl --list-boots | tail -5
journalctl -b -1 -e                                  # end of the previous boot: why did it stop?
journalctl -b -1 -p err --no-pager | tail -30
journalctl -k -b | grep -iE "out of memory|killed process|segfault|i/o error"
journalctl -u ssh -o json --since -1h | head -1      # see every field a line carries
journalctl -f -u worker -u nginx                     # follow two units live`,note:"Start broad (<code>-p err -b</code>), then narrow by unit and time. If a crash coincides with kernel messages, the kernel is usually the better witness."},
 {t:"Make the journal persistent and bounded",src:`ls -d /var/log/journal 2>/dev/null || echo "journal is volatile"
sudo mkdir -p /var/log/journal
sudo systemd-tmpfiles --create --prefix /var/log/journal
sudo mkdir -p /etc/systemd/journald.conf.d
printf "[Journal]\\nStorage=persistent\\nSystemMaxUse=1G\\nMaxRetentionSec=30day\\n" | sudo tee /etc/systemd/journald.conf.d/10-persist.conf
sudo systemctl restart systemd-journald
journalctl --disk-usage
journalctl --list-boots | wc -l      # grows by one per reboot from now on`,note:"Keep the journal bounded: an unbounded log on a small root disk is a classic way to fill it (lap A3)."}],
 breaks:[
 ["'No journal files were found' for the previous boot","Journal is volatile (RAM only)","<code>ls /var/log/journal</code> missing. Create it, set Storage=persistent, restart journald"],
 ["Service killed with no error from the app","Kernel OOM killer","<code>journalctl -k | grep -i 'killed process'</code>; status shows <code>oom-kill</code>. Fix memory limits or leak; add swap or RAM"],
 ["Unit failed but its journal is empty","Process failed before logging, e.g. binary missing or wrong user","<code>systemctl status NAME</code> shows <code>status=203/EXEC</code> or <code>217/USER</code>; check ExecStart path and User"],
 ["Journal filling the root disk","No size limit; a chatty service logging at debug level","<code>journalctl --disk-usage</code>; vacuum; set SystemMaxUse; lower the service's log level"],
 ["Timestamps don't match the incident report","Server in UTC, report in IST, or a skewed clock","<code>timedatectl</code>; use <code>journalctl --utc</code> or <code>-o short-iso</code> and state the zone"]],
 prod:`<p>Logs on one server are fine for debugging, but production teams ship them off the host to a central store (Loki, Elasticsearch/OpenSearch, Graylog, Splunk, a cloud log service) using an agent such as Promtail/Alloy, Fluent Bit, Vector or rsyslog. That way logs survive a dead disk or an attacker who deletes local files, and you can search across a hundred servers at once.</p>
<p>Apps should log to stdout in a structured format (JSON) and let journald or the container runtime collect it, instead of managing their own log files and rotation.</p>`,
 apply:`<p>Make the lab VM's journal persistent, reboot it, and show logs from the previous boot. Then trigger an OOM kill with a small memory hog in a unit limited by <code>MemoryMax=50M</code>, and find the kernel's kill line and the unit's status in under two minutes.</p>`,
 quiz:[{q:"The server rebooted unexpectedly. Which command best shows the last messages before it went down?",o:["journalctl -b -e","journalctl -b -1 -e","dmesg","systemctl status"],a:1,w:"-b -1 selects the previous boot and -e jumps to its end. It only works if the journal is persistent."},
  {q:"systemctl status shows 'status=203/EXEC'. What does it mean?",o:["The app returned exit code 203","systemd could not execute the ExecStart binary (wrong path or not executable)","The app was killed by OOM","Network error"],a:1,w:"203/EXEC is systemd's own failure code for not being able to execute the command."},
  {q:"A service dies silently every few hours; its own log shows nothing. What should you check first?",o:["DNS","The kernel log for OOM kills","The firewall","SSH config"],a:1,w:"A process killed by SIGKILL cannot log anything. The kernel log records OOM kills."}],
 watch:"journalctl tutorial filter logs by unit boot priority"},

{id:"a2c3",hat:"p",t:"How Linux boots: firmware, GRUB, kernel, initramfs, systemd",
 pred:"A server hangs during boot after you added a line to /etc/fstab for a new disk, then unplugged the disk. At which boot stage does it get stuck, and why?",
 basics:`<p>Booting is a relay race. The <b>firmware</b> (UEFI or legacy BIOS) checks hardware and finds a boot loader. The <b>boot loader</b> (GRUB) loads the <b>kernel</b> and a small temporary filesystem, the <b>initramfs</b>. The initramfs contains just enough drivers to find and mount the real root filesystem. Then the kernel starts <b>systemd</b>, which starts everything else up to the default target.</p>`,
 why:`<p>When a server will not boot, knowing which runner dropped the baton tells you where to look. A real, large-scale case: on <b>19 July 2024</b> a faulty content update to CrowdStrike's Falcon sensor caused Windows machines to crash during startup in a loop. Microsoft estimated about 8.5 million devices were affected, grounding flights and disrupting hospitals and banks. The fix needed someone to boot each machine into Safe Mode or the Windows Recovery Environment and delete one file (<code>C-00000291*.sys</code> under <code>C:\\Windows\\System32\\drivers\\CrowdStrike</code>), often by hand and slowed further by BitLocker recovery keys.</p>
<p>Linux has the same shape: a broken driver, filesystem table or boot config means the normal path fails, and you need an alternative path in (rescue mode, recovery media, a console) plus the knowledge of what to change once there.</p>`,
 how:`<table><tbody>
<tr><td><b>1. Firmware</b></td><td>UEFI runs POST (power-on self test), then reads its boot entries (<code>efibootmgr -v</code>) and loads an EFI program from the <b>EFI System Partition</b> (a small FAT32 partition, usually mounted at <code>/boot/efi</code>). Secure Boot checks signatures here (shim, then GRUB, then kernel).</td></tr>
<tr><td><b>2. GRUB</b></td><td>Reads <code>/boot/grub/grub.cfg</code> (generated, never edit directly; change <code>/etc/default/grub</code> and run <code>update-grub</code> or <code>grub2-mkconfig</code>). Shows a menu, loads <code>vmlinuz</code> and <code>initrd.img</code>, passes the kernel command line (<code>cat /proc/cmdline</code>).</td></tr>
<tr><td><b>3. Kernel + initramfs</b></td><td>Kernel initialises CPUs and memory, unpacks the initramfs, loads storage drivers (NVMe, RAID, LVM, LUKS), finds root by UUID (<code>root=UUID=...</code>) and switches to it. Fails here with "unable to find root device" or drops to an initramfs shell.</td></tr>
<tr><td><b>4. systemd</b></td><td>Becomes PID 1, reads <code>/etc/fstab</code> (each line becomes a <code>.mount</code> unit), starts units up to <code>default.target</code> (usually <code>multi-user.target</code> on servers, <code>graphical.target</code> on desktops).</td></tr>
</tbody></table>
<p><b>The fstab trap:</b> each fstab entry is required by default. If the device is missing, systemd waits <b>90 seconds</b> (the default job timeout) and then drops into <b>emergency mode</b>. Adding <code>nofail</code> (and optionally <code>x-systemd.device-timeout=10s</code>) to non-essential mounts lets boot continue without them. Always mount by <code>UUID=</code>, never <code>/dev/sdb1</code>, because device names can change between boots.</p>
<p><b>Measuring boot:</b> <code>systemd-analyze</code> (total time per stage), <code>systemd-analyze blame</code> (slowest units), <code>systemd-analyze critical-chain</code> (what actually delayed reaching the target).</p>`,
 code:[{t:"Inspect each boot stage on a running system (read-only)",src:`[ -d /sys/firmware/efi ] && echo UEFI || echo "legacy BIOS"
efibootmgr -v 2>/dev/null | head        # firmware boot entries and order
lsblk -f                                # find the EFI partition (vfat) and root
cat /proc/cmdline                       # what GRUB passed to the kernel
ls /boot                                # kernels and initramfs images
grep -E "^GRUB_(DEFAULT|TIMEOUT|CMDLINE)" /etc/default/grub
systemctl get-default                   # target systemd boots into
systemd-analyze; systemd-analyze blame | head; systemd-analyze critical-chain
findmnt --verify                        # checks /etc/fstab for errors without rebooting`,note:"<code>findmnt --verify</code> catches typos, missing devices and bad options in fstab before the next reboot finds them for you."},
 {t:"Add a data disk to fstab safely",src:`sudo blkid /dev/vdb1                    # copy the UUID
echo "UUID=PASTE-UUID-HERE  /data  ext4  defaults,nofail,x-systemd.device-timeout=10s  0  2" | sudo tee -a /etc/fstab
sudo systemctl daemon-reload            # regenerate mount units from fstab
sudo findmnt --verify
sudo mount -a && findmnt /data          # test now, not at 3 a.m. on the next reboot
# kernel parameters, persistently:
sudoedit /etc/default/grub              # e.g. add to GRUB_CMDLINE_LINUX_DEFAULT
sudo update-grub                        # RHEL: sudo grub2-mkconfig -o /boot/grub2/grub.cfg (or grubby)`,note:"The last fstab field is fsck order: 1 for root, 2 for other filesystems, 0 to skip. XFS ignores it and uses its own repair tool."}],
 breaks:[
 ["Boot waits about 90 s then 'You are in emergency mode'","A required fstab mount is missing or wrong","At the emergency prompt: <code>journalctl -xb | grep -i mount</code>; fix fstab (add nofail or correct UUID), <code>systemctl daemon-reload</code>, reboot"],
 ["'unable to find root device' / initramfs shell","Root UUID changed, or storage driver missing from initramfs (e.g. after changing disk controller)","<code>blkid</code> in the shell vs <code>root=</code> in cmdline. Fix from rescue: correct UUID or rebuild initramfs (<code>update-initramfs -u</code>, <code>dracut -f</code>)"],
 ["'grub rescue>' prompt","GRUB cannot find its files: partition changed or /boot damaged","Boot rescue media, chroot into the system, <code>grub-install</code> and <code>update-grub</code>"],
 ["New kernel panics, old one worked","Driver regression or missing module","Pick the previous kernel in GRUB's 'Advanced options'; keep it as default until fixed"],
 ["Boot takes minutes","A slow unit, often waiting for network or a missing device","<code>systemd-analyze critical-chain</code> names it"]],
 prod:`<p>Teams keep at least two kernels installed so there is always a fallback, test fstab changes with <code>mount -a</code> and <code>findmnt --verify</code> before rebooting, and know how to reach the console for every server: iDRAC/iLO/IPMI on bare metal (lap A13), the hypervisor console on VMs (lap A12), the serial console on cloud instances. In the cloud, a broken boot disk is often fixed by detaching it and attaching it to a healthy rescue VM.</p>
<p>At fleet scale, the CrowdStrike lesson was about rollout: push changes to a small ring first, watch, then widen. That applies to kernel updates and boot-config changes in Ansible (lap A5) too.</p>`,
 apply:`<p>On the lab VM, draw the boot path with the real values from your machine: firmware type, EFI partition, GRUB config file, kernel command line, root UUID, default target, and the three slowest units. Then add a data disk to fstab by UUID with <code>nofail</code> and prove that boot still succeeds when the disk is detached.</p>`,
 quiz:[{q:"An fstab entry for a USB backup disk lacks 'nofail'. The disk is unplugged. What happens at boot?",o:["The mount is skipped silently","systemd waits for the device, times out and drops to emergency mode","The kernel panics","GRUB shows an error"],a:1,w:"fstab mounts are required by default; a missing one fails local-fs.target, which leads to emergency mode."},
  {q:"Where should you change kernel boot parameters permanently on Ubuntu?",o:["/boot/grub/grub.cfg","/etc/default/grub, then run update-grub","/proc/cmdline","/etc/fstab"],a:1,w:"grub.cfg is generated and overwritten. /proc/cmdline is read-only and shows the current boot."},
  {q:"After moving a VM to a host with a different disk controller, boot stops at an initramfs shell. Likely cause?",o:["Bad fstab entry for /data","The initramfs lacks the driver for the new controller, so root cannot be found","GRUB is missing","Wrong default target"],a:1,w:"The initramfs must contain the storage driver to mount root. Rebuild it with the needed driver from rescue."}],
 watch:"linux boot process explained uefi grub kernel initramfs systemd"},

{id:"a2c4",hat:"p",t:"Rescue: fix a server that won't boot",
 pred:"You have the server's console but nobody knows the root password, and it boots to emergency mode which asks for it. Name two ways in.",
 basics:`<p>When normal boot fails you need another way in. In order of preference: the <b>previous kernel</b> from the GRUB menu, <b>rescue or emergency mode</b> (a minimal system with root filesystem mounted), editing the <b>kernel command line</b> at the GRUB menu, and finally <b>rescue media</b> (a live ISO, or in the cloud a rescue VM) from which you mount the broken disk and <b>chroot</b> into it.</p>`,
 why:`<p>Most boot failures come from a recent change: an fstab line, a kernel update, a full root disk, a broken GRUB install after resizing a partition, or a typo in a config read at boot. They are usually fixed with one edit, but only if you can get to a shell. This card is a <b>generic scenario</b> built from these common causes: you will practise each of them on purpose in the lab, so the first time is not during an outage.</p>
<p>The CrowdStrike case from the previous card is the same recovery pattern on Windows: alternative boot path, mount the system disk, remove the bad file, reboot. Disk encryption makes it harder (you need the recovery key), which is why keys must be stored somewhere you can reach during an outage.</p>`,
 how:`<p><b>Rescue vs emergency target:</b> <code>rescue.target</code> mounts all local filesystems and starts a root shell. <code>emergency.target</code> mounts only root, read-only. Both ask for the root password. If root is locked (the default on Ubuntu and on many cloud images), sulogin may refuse with "the root account is locked", and you need the GRUB methods below.</p>
<p><b>Editing the command line at GRUB:</b> press <code>e</code> on the menu entry, find the line starting <code>linux</code>, append a parameter, press Ctrl+X to boot once (nothing is saved):</p>
<table><tbody>
<tr><td><code>systemd.unit=rescue.target</code></td><td>Boot to rescue mode.</td></tr>
<tr><td><code>rd.break</code> (RHEL family)</td><td>Stop inside the initramfs before switching root; the real root is at <code>/sysroot</code>, read-only. Used for root password resets.</td></tr>
<tr><td><code>init=/bin/bash</code></td><td>Skip systemd entirely; root mounted read-only; no services. Last resort.</td></tr>
<tr><td><code>systemd.mask=UNIT</code></td><td>Skip one broken unit for this boot.</td></tr>
</tbody></table>
<p><b>Root password reset (RHEL with rd.break):</b> <code>mount -o remount,rw /sysroot</code>, <code>chroot /sysroot</code>, <code>passwd root</code>, <code>touch /.autorelabel</code> (SELinux must relabel <code>/etc/shadow</code>, or logins fail after reboot), exit twice. On Ubuntu with <code>init=/bin/bash</code>: <code>mount -o remount,rw /</code>, <code>passwd</code>, then <code>exec /sbin/init</code> or force a reboot.</p>
<p><b>Rescue media and chroot</b>, for a broken GRUB or initramfs: mount the root filesystem at <code>/mnt</code>, bind-mount <code>/dev</code>, <code>/proc</code>, <code>/sys</code> (and <code>/sys/firmware/efi/efivars</code> on UEFI), mount <code>/boot/efi</code>, then <code>chroot /mnt</code>. Inside, commands act on the installed system: reinstall GRUB, rebuild initramfs, fix fstab.</p>
<p><b>Physical access is root:</b> anyone at the console can do this. Protect it with a GRUB password, a BIOS password, disk encryption and locked server rooms (lap A13).</p>`,
 code:[{t:"At the emergency prompt: fix a bad fstab",src:`# you are root in emergency mode, root filesystem may be read-only
mount -o remount,rw /
journalctl -xb -p err --no-pager | tail -20     # find the failed mount unit
systemctl --failed
cat /etc/fstab
lsblk -f                                         # real UUIDs present now
vi /etc/fstab                                    # fix the UUID, or add nofail, or comment the line
findmnt --verify
systemctl daemon-reload
mount -a && systemctl default                    # continue booting to the default target`,note:"<code>systemctl default</code> carries on from emergency mode without a reboot once the cause is fixed."},
 {t:"From rescue media: chroot and repair GRUB and initramfs (UEFI, Ubuntu)",src:`lsblk -f                                   # identify root (ext4/xfs) and EFI (vfat) partitions
sudo mount /dev/vda2 /mnt                  # root filesystem
sudo mount /dev/vda1 /mnt/boot/efi         # EFI system partition
for d in dev proc sys run; do sudo mount --rbind /$d /mnt/$d; done
sudo chroot /mnt /bin/bash
# now inside the installed system:
grub-install --target=x86_64-efi --efi-directory=/boot/efi --bootloader-id=ubuntu
update-initramfs -u -k all                 # RHEL: dracut -f --regenerate-all
update-grub                                # RHEL: grub2-mkconfig -o /boot/grub2/grub.cfg
exit
sudo umount -R /mnt && sudo reboot`,note:"If root is on LVM, run <code>vgchange -ay</code> first; if it is encrypted, <code>cryptsetup open</code> it before mounting. <code>--rbind</code> brings in efivars under /sys, which grub-install needs on UEFI."}],
 breaks:[
 ["Emergency mode says 'Cannot open access to console, the root account is locked'","Root locked and the distribution refuses a passwordless shell","Reboot, edit GRUB, use <code>rd.break</code> or <code>init=/bin/bash</code>"],
 ["After resetting root on RHEL, nobody can log in","SELinux labels on /etc/shadow are wrong","You skipped <code>touch /.autorelabel</code>. Boot again with rd.break, create it, let the relabel finish"],
 ["Changes in init=/bin/bash shell are lost or fail","Root is mounted read-only","<code>mount -o remount,rw /</code> first; <code>sync</code> before rebooting"],
 ["grub-install inside chroot says 'EFI variables are not supported'","efivars not mounted in the chroot, or rescue media booted in legacy mode","Use <code>--rbind</code> for /sys, and boot the rescue ISO in UEFI mode"],
 ["Server boots, then root fills and services fail again","Root cause not fixed: a log or core dump keeps growing","<code>du -xh / --max-depth=2 | sort -h | tail</code> (lap A3); fix the writer, not just the space"]],
 prod:`<p>On cloud instances there is usually no GRUB menu to reach. The standard recovery is: stop the instance, detach its boot volume, attach it to a rescue instance, mount, fix, reattach. AWS EC2 Serial Console, Azure Serial Console and GCP's serial console also give you a login prompt without networking, if enabled in advance.</p>
<p>Teams write a recovery runbook per platform before an outage: how to reach the console, where the encryption recovery keys are, which rescue image to use. Many also prefer rebuilding a broken server from automation over repairing it, when the data lives elsewhere.</p>`,
 apply:`<p>In the lab VM, break the boot three ways (one at a time, taking a VM snapshot before each): a wrong UUID in fstab, a forgotten root password, and a deleted <code>/boot/grub/grub.cfg</code>. Recover from each, timing yourself, and write a five-line runbook per case.</p>`,
 quiz:[{q:"Which kernel parameter boots once into a root shell with local filesystems mounted, through systemd?",o:["single-user=yes","systemd.unit=rescue.target","rd.debug","quiet splash"],a:1,w:"rescue.target mounts local filesystems and starts a rescue shell."},
  {q:"You reset root's password on RHEL via rd.break but forgot one step; now no one can log in. Which step?",o:["update-grub","touch /.autorelabel so SELinux relabels the files","systemctl daemon-reload","Rebuilding the initramfs"],a:1,w:"Without the relabel, /etc/shadow has the wrong SELinux context and authentication fails."},
  {q:"Before running grub-install in a chroot from a live USB, what must you mount?",o:["Nothing, chroot handles it","The root filesystem, the EFI partition, and bind mounts of /dev, /proc, /sys (with efivars)","Only /home","A network share"],a:1,w:"The installed system's tools need the real devices, kernel interfaces and EFI variables inside the chroot."}],
 watch:"linux rescue mode chroot reinstall grub reset root password rd.break"}
],
lab:{t:"Run a service right, then break and rescue the boot",where:"~/pitstop-labs/sys/a2",
 pred:"Before starting: of the three boot breaks in this lab (bad fstab, lost root password, missing grub.cfg), which will take you longest to fix, and why?",
 setupNote:`<p>One Vagrant VM (Ubuntu 24.04, UEFI firmware, 2 GB RAM, 2 vCPU) named <b>boot1</b>, with a second 1 GB virtual disk attached for the fstab exercises and a small Python app at <code>/opt/worker/worker.py</code> that can be told to crash. Needs VirtualBox or libvirt and about 4 GB free RAM on your machine. You need the VM's <b>console</b> (VirtualBox GUI or <code>virt-viewer</code>), not just SSH, because GRUB and emergency mode happen before SSH is up. up.sh takes a clean snapshot named <code>clean</code> so you can roll back any break with <code>vagrant snapshot restore clean</code>.</p>`,
 setup:`cd ~/pitstop-labs/sys/a2 && ./up.sh`,
 steps:[
 {s:"Write /etc/systemd/system/worker.service: run worker.py as a system user 'worker', restart on failure after 3 s, start after network-online, with NoNewPrivileges, ProtectSystem=strict and PrivateTmp. Enable it.",ok:"systemctl is-enabled worker says enabled; it survives a reboot; kill -9 of its PID is followed by a restart visible in the journal.",h:["<code>Wants=</code> and <code>After=network-online.target</code>.","Check with <code>systemd-analyze verify</code> and <code>systemd-analyze security worker</code>."]},
 {s:"Make the journal persistent with a 500 MB cap, reboot, and show the worker's log lines from the previous boot.",ok:"journalctl --list-boots shows at least two boots and journalctl -b -1 -u worker returns lines.",h:["Drop-in in <code>/etc/systemd/journald.conf.d/</code>.","Restart journald, then reboot."]},
 {s:"Run 'worker.py --crash' via 'systemctl set-environment WORKER_MODE=crash' (the app reads it) and restart. Find why the unit ends up failed, then clear the failure.",ok:"You quote the 'Start request repeated too quickly' line and the app's own error, and the unit is active again after reset-failed.",h:["<code>journalctl -u worker -n 50</code>","<code>systemctl unset-environment WORKER_MODE; systemctl reset-failed worker</code>"]},
 {s:"Break 1: add the second disk to fstab with a wrong UUID and without nofail, reboot, and recover from emergency mode without rolling back the snapshot.",ok:"The VM reaches multi-user.target with /data mounted by the correct UUID, and findmnt --verify reports no errors.",h:["Root's password is printed by up.sh; you will need it at the emergency prompt.","<code>lsblk -f</code> shows the real UUID."]},
 {s:"Break 2 and 3: lock yourself out by changing root's password to something unknown and recover through GRUB; then delete /boot/grub/grub.cfg and recover. Run ./check.sh at the end.",ok:"You log in as root with a new password; the VM boots normally without the GRUB prompt; ./check.sh passes every step.",h:["At GRUB, 'e', append <code>init=/bin/bash</code> to the linux line, Ctrl+X, then remount rw.","With no grub.cfg you land at a grub> prompt: you can boot by hand with <code>linux</code>, <code>initrd</code>, <code>boot</code>, then run update-grub."]}
 ],
 accept:["Your worker.service file and the journal lines proving the automatic restart.","A one-page boot-recovery runbook covering the three breaks, each with the time it took you.","A short note on what you would change on a real server so each break could not happen silently."],
 stretch:"Encrypt the second disk with LUKS, add it to /etc/crypttab with nofail, and practise opening and mounting it from rescue mode. Then reproduce Break 3 with the VM booted from an Ubuntu live ISO and repair GRUB through a chroot.",
 done:"Paste the three runbook entries with times, and the check.sh output."},
boss:["Name each stage of the Linux boot from power-on to a login prompt, what can fail at each, and the first command or action you would use to diagnose it.","Explain After= versus Wants= versus Requires= with an example where getting it wrong causes a boot-time bug.","Walk through resetting a forgotten root password on a RHEL-family server, including the step that is most often forgotten and why it matters."]
});
