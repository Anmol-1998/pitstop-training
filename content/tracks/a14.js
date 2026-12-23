/* Lap: Disk and component health (a14). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a14",track:"sys",name:"Disk and component health",
goal:"Read SMART and NVMe health data, recognise a failing disk or memory module from evidence, and plan the replacement before it causes an outage.",
res:[["smartmontools (smartctl) documentation","https://www.smartmontools.org/"],["Arch Wiki: S.M.A.R.T.","https://wiki.archlinux.org/title/S.M.A.R.T."],["USENIX FAST '07: Failure Trends in a Large Disk Drive Population (Google)","https://www.usenix.org/conference/fast-07/failure-trends-large-disk-drive-population"],["Linux kernel docs: Reliability, Availability and Serviceability (EDAC)","https://docs.kernel.org/admin-guide/RAS/main.html"],["Linux kernel docs: dm-dust (simulate bad sectors)","https://docs.kernel.org/admin-guide/device-mapper/dm-dust.html"],["Memtest86+","https://www.memtest.org/"],["Videos: reading SMART data","https://www.youtube.com/results?search_query=smartctl+smart+attributes+explained+failing+hard+drive"]],
work:"With your lead's OK, ask how disk and memory health is monitored on your company's servers or laptops (agent, BMC alerts, vendor tool, cloud). On your own work laptop, run the read-only health commands from this lap and note the disk's wear and error counts.",
cards:[
{id:"a14c1",hat:"p",t:"SMART and NVMe health: what the numbers mean",
 pred:"smartctl says 'SMART overall-health self-assessment test result: PASSED'. Is the disk healthy? What else would you look at?",
 basics:`<p><b>SMART</b> (Self-Monitoring, Analysis and Reporting Technology) is a set of health counters a disk keeps about itself: bad sectors, errors, temperature, hours powered on, and wear for SSDs. <b>smartctl</b> (from smartmontools) reads them on Linux, Windows and macOS. NVMe SSDs report a standard <b>health log</b> with similar data.</p>`,
 why:`<p>Disks are the component that fails most often in servers and PCs, and a failing disk can corrupt data quietly before it dies. SMART gives warning in many cases, but not all.</p>
<p><b>A real study:</b> Google's 2007 paper <i>Failure Trends in a Large Disk Drive Population</i> (Pinheiro, Weber and Barroso, USENIX FAST '07) followed over 100,000 consumer hard drives. Drives with their first reallocated sectors, offline-uncorrectable sectors or scan errors were many times more likely to fail soon after. But a large share of failed drives showed <b>no</b> warning in those SMART counters. The practical lesson: treat bad SMART counters as a strong reason to replace, but never treat clean SMART as proof the disk is fine. Backups and redundancy still matter.</p>`,
 how:`<p><b>The overall PASSED/FAILED verdict</b> only flips when a vendor threshold is crossed, often very late. Read the raw attributes instead.</p>
<table><tbody>
<tr><td><b>5</b> Reallocated_Sector_Ct</td><td>Bad sectors replaced from spares. Any non-zero and rising value matters</td></tr>
<tr><td><b>197</b> Current_Pending_Sector</td><td>Sectors that failed to read and wait to be remapped. Non-zero means data on them may already be unreadable</td></tr>
<tr><td><b>198</b> Offline_Uncorrectable</td><td>Sectors the drive's own scan couldn't read</td></tr>
<tr><td><b>199</b> UDMA_CRC_Error_Count</td><td>Transfer errors on the cable. Points to the <b>cable or port</b>, not the platters</td></tr>
<tr><td><b>9</b> Power_On_Hours, <b>194</b> Temperature</td><td>Age and heat</td></tr>
</tbody></table>
<p><b>Normalised vs raw:</b> each attribute has a normalised VALUE (usually 100 or 200 counting down), WORST and THRESH, plus a RAW value. Read RAW for counts; some vendors pack odd encodings into RAW (Seagate's error rates look huge and are normal).</p>
<p><b>NVMe health log:</b> <code>critical_warning</code> (any bit set is bad), <code>percentage_used</code> (wear against rated endurance; can exceed 100), <code>available_spare</code> vs <code>available_spare_threshold</code>, <code>media_errors</code>, <code>unsafe_shutdowns</code>, <code>data_units_written</code> (each unit is 512,000 bytes).</p>
<p><b>Self-tests:</b> short (about 2 minutes) and long (reads every sector; hours on big drives). A long test failing with a read error at an LBA is clear evidence.</p>`,
 code:[{t:"Read disk health (read-only, needs sudo)",src:`sudo smartctl --scan                                  # find disks and device types
sudo smartctl -H -i /dev/sda                          # identity and overall verdict
sudo smartctl -A /dev/sda | grep -E 'ID#|^ *(5|9|187|188|194|197|198|199) '   # key attributes
sudo smartctl -l error /dev/sda | head -30            # drive's own error log
sudo smartctl -t long /dev/sda                        # start a long self-test (runs inside the drive)
sudo smartctl -l selftest /dev/sda                    # results, with LBA_of_first_error
sudo smartctl -a /dev/nvme0                           # NVMe health log
sudo nvme smart-log /dev/nvme0                        # same via nvme-cli
sudo smartctl -j -a /dev/sda | jq '.ata_smart_attributes.table[] | {id, name, raw: .raw.value}'   # JSON for scripts`,note:"Behind a hardware RAID controller, disks are hidden from the OS. Use -d megaraid,N (or the vendor tool) to reach each physical disk."},
 {t:"Turn on continuous monitoring with smartd",src:`# /etc/smartd.conf: monitor all disks, run a short test daily at 02:00 and a long one Saturdays at 03:00,
# report temperature changes over 4 C and alert at 50 C, mail root on problems
DEVICESCAN -a -o on -S on -n standby,q -s (S/../.././02|L/../../6/03) -W 4,45,50 -m root
# then:
sudo systemctl enable --now smartd
journalctl -u smartd --since today`,note:"smartd logs changes in attributes (for example 'Currently unreadable (pending) sectors' increasing) to the journal. Send those to your monitoring, not only to a local mailbox nobody reads."}],
 breaks:[
 ["Overall PASSED but 197 pending sectors > 0","Verdict uses late vendor thresholds; disk already has unreadable sectors","Check backups now, run a long test, plan replacement; in RAID, the array may need a scrub"],
 ["UDMA_CRC_Error_Count rising, other counters clean","Bad SATA cable, loose connector or backplane port","Reseat or replace the cable or move the port; confirm the counter stops rising (it never resets)"],
 ["smartctl shows nothing useful on a server","Disks behind a hardware RAID controller","<code>smartctl -d megaraid,N</code> or the controller's tool (storcli, ssacli)"],
 ["NVMe percentage_used at 98%","SSD near its rated write endurance","Plan replacement; check data_units_written trend to estimate months left"]],
 prod:`<p>Fleets collect SMART data centrally: the Prometheus smartctl_exporter, Zabbix templates, Netdata, or vendor tools through the BMC (Dell OpenManage, HPE iLO). Alerts fire on pending or reallocated sectors increasing, NVMe critical_warning or high wear, and failed self-tests. Backblaze publishes quarterly drive statistics from its fleet, a useful public view of real failure rates by model.</p>`,
 apply:`<p>Run the read-only commands on every disk in your own machine. Write a short health report per disk: model, age (power-on hours), the key attributes or NVMe fields with values, your verdict (healthy / watch / replace) and the evidence for it.</p>`,
 quiz:[{q:"A disk shows PASSED but Current_Pending_Sector = 24. What do you do?",o:["Nothing, it passed","Treat it as failing: check backups and plan replacement","Reformat it","Update the BIOS"],a:1,w:"Pending sectors are unreadable now; the overall verdict often lags."},
  {q:"Only UDMA_CRC_Error_Count is rising. Most likely cause?",o:["Worn platters","Cable, connector or port problem","Full disk","Wrong filesystem"],a:1,w:"CRC errors are transfer errors between disk and controller."},
  {q:"What did Google's 2007 disk study show about SMART?",o:["It predicts every failure","Certain counters strongly predict failure, but many failed drives showed no SMART warning","It is useless","Only temperature matters"],a:1,w:"SMART warnings are meaningful, but their absence doesn't prove health."}],
 watch:"smartctl smart attributes reallocated pending sectors explained"},

{id:"a14c2",hat:"p",t:"Disk trouble in the kernel log and in production",
 pred:"An application is slow every few minutes and its logs show nothing. The kernel log shows 'ata3: hard resetting link'. What is happening to the app during those moments?",
 basics:`<p>When a disk struggles, the Linux kernel logs it: I/O errors with the sector number, timeouts, link resets, retries. Applications just see a read or write that takes seconds instead of milliseconds, or fails. The kernel log is where the cause becomes visible.</p>`,
 why:`<p>A dying disk often doesn't fail cleanly. It retries reads for seconds at a time, so the system looks "randomly slow" for days before anything breaks. Sysadmins who check the kernel log and <code>iostat</code> latency find it; those who only restart the app don't.</p>
<p><b>A real case:</b> in November 2019 HPE published a critical customer bulletin: certain HPE SAS solid-state drives had a firmware bug that made them <b>fail after exactly 32,768 power-on hours</b> (about 3 years and 270 days), with data loss unless they were in a redundant array that could rebuild. Because drives bought and installed together reach that hour count together, entire arrays could fail at once. HPE released a firmware fix; a similar bulletin in 2020 covered other models at 40,000 hours. Admins who tracked power-on hours and firmware versions per drive could find exposed drives in minutes.</p>`,
 how:`<p><b>Kernel messages to recognise:</b></p>
<pre>blk_update_request: I/O error, dev sdb, sector 123456 op 0x0:(READ)
ata3.00: failed command: READ FPDMA QUEUED ... ata3: hard resetting link
sd 2:0:0:0: [sdb] tag#5 timing out command, waited 180s
nvme nvme0: I/O 12 QID 3 timeout, aborting / controller is down; will reset
EXT4-fs error (device sdb1): ... / XFS (sdb1): metadata I/O error</pre>
<p><b>Latency tells the story:</b> <code>iostat -x 1</code> shows per-disk <code>r_await</code>/<code>w_await</code> (ms per request) and <code>%util</code>. A healthy SSD answers in well under 1 ms, a healthy HDD in roughly 5 to 15 ms. Spikes of hundreds or thousands of ms on one disk point at that disk.</p>
<p><b>Filesystem reaction:</b> on serious errors ext4 can remount read-only (errors=remount-ro) to protect data; applications then fail writes with "Read-only file system".</p>
<p><b>Same-batch risk:</b> disks from one purchase share age, firmware and workload, so failures cluster. The HPE case is an extreme example; ordinary wear behaves similarly over time.</p>`,
 code:[{t:"Find disk trouble",src:`journalctl -k --since "-7 days" --no-pager | grep -iE 'i/o error|hard resetting link|timing out command|nvme.*(timeout|reset)|remount.*read-only|medium error'
journalctl -k --since "-7 days" -o short-iso --no-pager | grep -i 'i/o error' | awk '{print $1}' | cut -c1-10 | uniq -c   # errors per day
iostat -x 1 5                       # await (ms), %util per device (package sysstat)
cat /sys/block/sdb/device/timeout   # SCSI command timeout in seconds
findmnt -o TARGET,SOURCE,OPTIONS | grep -E '\\bro\\b'                   # anything mounted read-only?
# drive firmware and hours, for comparison with vendor bulletins:
for d in /dev/sd?; do sudo smartctl -i -A "$d" | grep -E 'Device Model|Firmware|Power_On_Hours' | tr '\\n' ' '; echo; done`,note:"The last loop gives model, firmware and hours per disk, which is exactly what you need when a vendor publishes a bulletin like HPE's 32,768-hour one."},
 {t:"Simulate bad sectors safely with dm-dust (lab)",src:`truncate -s 256M /tmp/dust.img; L=$(sudo losetup -f --show /tmp/dust.img)
sudo dmsetup create dust1 --table "0 $(sudo blockdev --getsz $L) dust $L 0 512"
sudo dmsetup message dust1 0 addbadblock 60
sudo dmsetup message dust1 0 addbadblock 67
sudo dmsetup message dust1 0 enable                  # start failing reads on those blocks
sudo dd if=/dev/mapper/dust1 of=/dev/null bs=512 count=100 iflag=direct   # read hits block 60: I/O error
journalctl -k -n 5                                    # the kernel's view of the failure
sudo dmsetup remove dust1; sudo losetup -d $L`,note:"dm-dust is a device-mapper target built for this: it returns read errors on chosen blocks, like a disk with bad sectors, so you can see how tools and filesystems react."}],
 breaks:[
 ["App slow in bursts, nothing in app logs","Disk retrying reads; kernel link resets","Kernel log for resets/timeouts; <code>iostat -x</code> await spikes on one device"],
 ["'Read-only file system' errors","ext4 remounted read-only after I/O errors","<code>journalctl -k</code> for the EXT4 error; do not just remount rw; copy data off, replace disk, fsck"],
 ["Many disks from one batch failing in weeks","Same age, firmware or a firmware bug","Check vendor bulletins against model and firmware; update firmware; stagger replacements"],
 ["I/O errors on one sector range only","Bad sectors in that area","Long SMART self-test gives LBA; in RAID, a scrub (<code>echo check > /sys/block/md0/md/sync_action</code>) rewrites from redundancy"]],
 prod:`<p>Production monitoring alerts on disk latency (node_exporter's <code>node_disk_read_time_seconds_total</code> divided by reads), kernel I/O error log lines (shipped to a log platform), RAID degraded states, and SMART changes. Teams subscribe to vendor security and firmware bulletins for the exact models they run, keep model and firmware inventories, and mix purchase batches across arrays where they can.</p>`,
 apply:`<p>Build the dm-dust device in the lab, put an ext4 filesystem on it, add bad blocks in a file's area, and record exactly what the application (cat or cp), the kernel log and the filesystem do. Then write a two-paragraph explanation for a colleague.</p>`,
 quiz:[{q:"iostat shows r_await of 1,500 ms on sdb only, while sda is 3 ms. What's the likely situation?",o:["Network issue","sdb is struggling (retries, failing media or path)","CPU overload","DNS"],a:1,w:"High latency on a single device isolates the problem to that disk or its path."},
  {q:"Why did the HPE 32,768-hour bug threaten whole arrays?",o:["The disks were too small","Drives installed together reached the same hour count and failed together","RAID was disabled","Power cuts"],a:1,w:"Same-age drives hit the firmware bug at the same time, defeating redundancy."},
  {q:"An ext4 filesystem became read-only after I/O errors. What should you avoid?",o:["Checking backups","Immediately forcing it back to read-write and carrying on","Reading the kernel log","Replacing the disk"],a:1,w:"Read-only protects data; first copy data off and fix the disk, then fsck."}],
 watch:"linux disk io errors dmesg iostat await failing disk"},

{id:"a14c3",hat:"p",t:"Memory, CPU, heat and power: the other failures",
 pred:"A server crashes at random every few days with different errors each time. Which hardware components would you suspect, and what evidence would point to each?",
 basics:`<p>Besides disks, the components that fail are <b>memory</b> (bit errors, failed modules), <b>power</b> (failing PSU, bad feed), <b>cooling</b> (fans, blocked airflow, dried thermal paste causing overheating) and rarely the <b>CPU</b> or motherboard. Each leaves evidence: memory errors in EDAC or the BMC log, machine-check exceptions (MCE) for CPU and cache errors, temperature and fan readings from sensors.</p>`,
 why:`<p>"Random crashes with different errors" is the classic sign of hardware: software bugs usually fail the same way each time. Knowing where hardware evidence lives turns weeks of chasing ghosts into one replacement.</p>
<p><b>A real study:</b> Google's 2009 paper <i>DRAM Errors in the Wild</i> (Schroeder, Pinheiro and Weber, SIGMETRICS 2009) found memory errors far more common than many assumed, and that a module with past correctable errors was much more likely to have more, including uncorrectable ones. The practical rule follows: ECC memory in servers, and replace modules that show rising corrected errors.</p>`,
 how:`<p><b>Memory:</b> on ECC systems the memory controller reports corrected errors (CE) and uncorrected errors (UE) through <b>EDAC</b> (<code>/sys/devices/system/edac/mc/</code>, <code>ras-mc-ctl</code>) and the BMC's SEL, usually naming the DIMM slot. Without ECC (most desktops), errors show up as crashes, corrupted files or failing compiles; test with <b>Memtest86+</b> for several passes, offline.</p>
<p><b>Machine checks:</b> the CPU raises an MCE for hardware errors in caches, buses or memory. The kernel logs <code>mce: [Hardware Error]</code>; <code>rasdaemon</code> records and decodes them.</p>
<p><b>Heat:</b> CPUs throttle (slow down) when hot, then shut down to protect themselves. Logs show <code>temperature above threshold, cpu clock throttled</code>. <code>sensors</code> and the BMC's SDR show temperatures and fan RPM. Dust and failed fans are common in offices; in data centres, hot spots and blocked airflow.</p>
<p><b>Power:</b> unexpected shutdowns with no OS log (the log just stops), PSU alerts in the SEL, brownouts. Windows calls this event 41 (Kernel-Power) after reboot; Linux shows the previous boot ending abruptly (<code>journalctl -b -1</code> ends mid-stream).</p>`,
 code:[{t:"Collect hardware evidence beyond disks",src:`journalctl -k --since "-30 days" --no-pager | grep -iE 'mce|hardware error|edac|throttl|thermal|temperature above'
sudo ras-mc-ctl --summary        # memory and MCE error summary (package rasdaemon)
sudo ras-mc-ctl --errors | tail
grep . /sys/devices/system/edac/mc/mc*/dimm*/dimm_ce_count 2>/dev/null   # corrected errors per DIMM
sensors                          # temperatures and fans (package lm-sensors)
sudo ipmitool sdr type Temperature; sudo ipmitool sdr type Fan      # via local BMC
sudo ipmitool sel elist | tail -20
journalctl --list-boots | tail -5; journalctl -b -1 -n 20 --no-pager  # how did the last boot end?`,note:"If the previous boot's log ends with normal shutdown messages, it was a clean reboot. If it just stops, power or a hard hang ended it."},
 {t:"Stress test to reproduce (on a machine you may take out of service)",src:`sudo apt install stress-ng memtester
stress-ng --cpu 0 --vm 2 --vm-bytes 75% --timeout 20m --metrics-brief &   # load CPU and memory
watch -n2 "sensors | grep -E 'Package|Core|fan'"                           # watch temps rise
sudo memtester 2G 3              # userspace memory test, 3 passes (Memtest86+ from USB is more thorough)`,note:"Only stress machines that are out of service, with the owner's agreement. Watch temperatures; stop if they approach the CPU's maximum."}],
 breaks:[
 ["Random crashes, different errors","Bad memory, overheating or power","EDAC/SEL for memory errors; sensors for heat; <code>journalctl -b -1</code> for abrupt ends; Memtest86+ offline"],
 ["Machine slows under load, then recovers","Thermal throttling","Kernel log 'clock throttled'; <code>sensors</code> under load; clean dust, check fans and paste"],
 ["Rising CE count on one DIMM","Module degrading","Schedule replacement of that slot's module; confirm the count stops after the swap"],
 ["Server powers off with no log","PSU failure, power feed or overheat shutdown","SEL for PSU or thermal events; check both PSUs and feeds; UPS logs"]],
 prod:`<p>Data centres use the BMC as the primary source for hardware health and forward its events to monitoring (SNMP traps, Redfish event subscriptions, vendor consoles). rasdaemon on Linux hosts records MCE and memory errors centrally. Cloud providers do the same out of sight and notify you with "scheduled maintenance" or "instance retirement" notices: when you get one for degraded hardware, migrate before the deadline.</p>`,
 apply:`<p>Collect all the evidence from the first code block on your machine and write a one-page component health report: memory errors, MCEs, temperature at idle and under a 5-minute stress, fan speeds, and how each of the last five boots ended.</p>`,
 quiz:[{q:"The previous boot's journal ends mid-stream with no shutdown messages. What does that suggest?",o:["A clean reboot","Power loss, a hard hang or a hardware reset","A software update","DNS failure"],a:1,w:"A clean shutdown logs services stopping; an abrupt end means the machine stopped suddenly."},
  {q:"Which tool decodes and records machine-check and memory errors on Linux?",o:["tcpdump","rasdaemon (ras-mc-ctl)","ufw","cron"],a:1,w:"rasdaemon listens for RAS events and stores them for review."},
  {q:"A laptop slows down sharply under load and the kernel log says 'cpu clock throttled'. First fix?",o:["Reinstall the OS","Clean dust and check fans and cooling","Add RAM","Change DNS"],a:1,w:"Throttling is a heat response; restore cooling first."}],
 watch:"linux hardware errors mce edac rasdaemon thermal throttling"},

{id:"a14c4",hat:"p",t:"Decide and plan a replacement",
 pred:"A database server's disk has 8 reallocated sectors, stable for six months. Another server's disk went from 0 to 40 pending sectors this week. Which do you replace first, and how fast?",
 basics:`<p>Health data only matters if it turns into a decision: keep, watch, or replace, and when. A good decision uses the <b>trend</b> (is it getting worse?), the <b>role</b> of the machine (what breaks if it fails?), the <b>redundancy</b> (RAID, replicas, backups) and the <b>lead time</b> for a part.</p>`,
 why:`<p>Replacing every disk with a warning wastes money and causes risky maintenance. Ignoring warnings causes outages. Sysadmins are expected to make this call with evidence and write it down so a manager can approve it. Interviewers ask exactly this kind of question.</p>`,
 how:`<p><b>A simple decision table:</b></p>
<table><tbody>
<tr><td><b>Replace now</b></td><td>Pending or uncorrectable sectors rising; failed long self-test; NVMe critical_warning set; SMART FAILED; uncorrectable memory error; any failure in a degraded array</td></tr>
<tr><td><b>Replace in the next window</b></td><td>Reallocated sectors increasing; NVMe wear above about 90%; DIMM corrected errors rising; disk part of a batch with a known firmware bug (update firmware first)</td></tr>
<tr><td><b>Watch</b></td><td>Small stable reallocated count; occasional CRC errors fixed by a cable swap; one corrected memory error</td></tr>
<tr><td><b>Healthy</b></td><td>No errors, low wear, normal temperatures</td></tr>
</tbody></table>
<p><b>Forecast wear:</b> NVMe percentage_used rises roughly linearly with writes. If it went from 60% to 64% in 30 days, 36 points remain at about 4 per month: roughly 9 months. Plan purchase lead time inside that.</p>
<p><b>Plan the change:</b> backups verified, a part ordered (same or larger size and class), a maintenance window if not hot-swap, the replacement runbook (lap A13), rebuild or restore verification, and a record: old serial, new serial, reason, evidence.</p>`,
 code:[{t:"A fleet health summary script (read-only)",src:`#!/usr/bin/env bash
# usage: sudo ./diskhealth.sh   -> one line per disk: verdict and evidence
for d in $(smartctl --scan | awk '{print $1}'); do
  j=$(smartctl -j -a "$d")
  model=$(echo "$j" | jq -r '.model_name // "unknown"')
  hours=$(echo "$j" | jq -r '.power_on_time.hours // 0')
  realloc=$(echo "$j" | jq -r '[.ata_smart_attributes.table[]? | select(.id==5) | .raw.value][0] // 0')
  pending=$(echo "$j" | jq -r '[.ata_smart_attributes.table[]? | select(.id==197) | .raw.value][0] // 0')
  used=$(echo "$j" | jq -r '.nvme_smart_health_information_log.percentage_used // 0')
  crit=$(echo "$j" | jq -r '.nvme_smart_health_information_log.critical_warning // 0')
  passed=$(echo "$j" | jq -r '.smart_status.passed')
  v=HEALTHY
  [ "$realloc" -gt 0 ] && v=WATCH
  [ "$used" -ge 90 ] && v=REPLACE-SOON
  { [ "$pending" -gt 0 ] || [ "$crit" -ne 0 ] || [ "$passed" = "false" ]; } && v=REPLACE-NOW
  echo "$d | $model | hours=$hours | realloc=$realloc pending=$pending nvme_used=$used% crit=$crit | $v"
done`,note:"This prints a verdict per disk from the rules above. A trend needs history, so run it daily from cron into a file, or export the same values to monitoring."}],
 breaks:[
 ["Verdict flips between runs","Reading a value that some drives encode oddly","Check the attribute's raw encoding for that vendor; use specific IDs only"],
 ["Replacement part is smaller by a few MB","'Same size' models differ slightly","Buy equal or larger; check exact sector count before the swap"],
 ["Disk replaced but alerts continue","Alert keyed to the slot, not the serial, or the old trend data","Reset or rekey the alert by serial; confirm the new disk's baseline"],
 ["No budget approval for replacement","Decision not backed by evidence and risk","Write the evidence, the trend, the impact of failure and the cost; managers approve clear risk"]],
 prod:`<p>Larger teams automate this: monitoring raises a ticket when a disk crosses a rule, the ticket includes serial and slot, the vendor ships a part under warranty, and a technician swaps it using the runbook. Hyperscalers replace components on predictive signals because their software tolerates failure. Small teams do the same thinking with a spreadsheet and a calendar; what matters is that warnings turn into dated decisions.</p>`,
 apply:`<p>Use diskhealth.sh on the lab's sample data set (and your own machine). For every disk marked WATCH or worse, write a replacement decision: evidence, trend, risk if it fails, urgency, and steps.</p>`,
 quiz:[{q:"Disk A: 8 reallocated sectors, stable for 6 months. Disk B: pending sectors 0 to 40 in a week. Which first?",o:["A","B","Neither","Both equally"],a:1,w:"B is getting worse quickly and has unreadable sectors now; A is stable."},
  {q:"NVMe percentage_used went from 60% to 64% in 30 days. Roughly how long until 100%?",o:["1 month","About 9 months","5 years","It can't reach 100%"],a:1,w:"36 points remain at about 4 per month, roughly 9 months; it can exceed 100%, but plan before."},
  {q:"Why record old and new serial numbers in the ticket?",o:["Vendors ask for fun","For warranty returns, alert rekeying and the machine's history","It is required by Linux","For DNS"],a:1,w:"Serials link evidence, warranty and monitoring to the exact part."}],
 watch:"when to replace a hard drive smart data ssd wear leveling percentage used"}
],
lab:{t:"Health triage: real data, simulated failures",where:"~/pitstop-labs/sys/a14",
 pred:"Before starting: of the sample disks you're about to see, how many do you expect to need replacement right now, and which single attribute will decide most of them?",
 setupNote:`<p>Mostly offline data plus safe simulation on your own Linux machine. up.sh installs nothing system-wide; it unpacks a <code>samples/</code> folder of smartctl JSON outputs (<code>smartctl -j -a</code>) from about ten disks in different states (healthy, CRC errors, pending sectors, NVMe high wear, failed self-test), sample kernel logs with disk and memory errors, and an EDAC counter snapshot. Steps 3 and 4 use loop devices and device-mapper (dm-dust, needs sudo and the dm-dust module, available in mainstream kernels) under the lab folder; down.sh removes them. smartmontools, jq and sysstat must be installed (up.sh checks and tells you). No containers or VMs.</p>`,
 setup:`cd ~/pitstop-labs/sys/a14 && ./up.sh`,
 steps:[
 {s:"Read every file in samples/ and classify each disk as HEALTHY, WATCH, REPLACE-SOON or REPLACE-NOW by hand, writing the attribute values that justify each decision.",ok:"A table in work/triage.md with one row per disk: device, verdict, evidence.",h:["Use jq on the JSON: <code>jq '.ata_smart_attributes.table[] | [.id,.name,.raw.value]' samples/disk3.json</code>","CRC errors alone point at the cable."]},
 {s:"Adapt diskhealth.sh to read the JSON files instead of live disks and compare its verdicts with yours. Explain every disagreement.",ok:"Script output and your table agree, or each difference has a written reason and you fixed the script or your judgement.",h:["Replace the smartctl call with <code>cat \"$f\"</code>.","Check NVMe and SATA disks separately; fields differ."]},
 {s:"Create the dm-dust device, make an ext4 filesystem on it, write a file, add bad blocks inside that file's area, and read it back. Record the error the application sees, the kernel log lines, and the filesystem's state.",ok:"work/dust.md quotes the cat/cp error, the kernel I/O error lines with sector numbers, and the mount state.",h:["<code>sudo debugfs -R 'blocks /test.bin' /dev/mapper/dust1</code> lists the file's filesystem blocks (4 KiB); dm-dust blocks are 512 bytes by default as created in card 2.","Remember to enable failures after adding bad blocks."]},
 {s:"Analyse samples/kernel.log and samples/edac.txt: find the memory DIMM with rising corrected errors, the disk with link resets, and any thermal throttling. Write replacement decisions for each.",ok:"work/decisions.md names the DIMM slot, the disk, and the throttling events, each with evidence lines and an urgency.",h:["grep -iE 'edac|mce|throttl|reset' samples/kernel.log","Count events per day to see the trend."]},
 {s:"Run the live health commands on your own machine's disks and add them to triage.md. Then run ./check.sh.",ok:"Your own disks are in the table with evidence, and ./check.sh passes every step.",h:["On a laptop with one NVMe disk, that's one row: fine.","The checker compares your sample verdicts with the answer key and checks the dust evidence."]}
 ],
 accept:["diskhealth.sh in your portfolio repo, with a README explaining its rules.","work/triage.md and work/decisions.md, written as if for a manager.","A one-paragraph explanation of why clean SMART doesn't prove a disk is healthy, citing the Google study."],
 stretch:"Install the Prometheus smartctl_exporter and node_exporter, scrape your own machine, and write alert rules for pending sectors > 0, NVMe percentage_used > 90 and NVMe critical_warning != 0 (lap A16 builds on this).",
 done:"Paste your triage table, the dm-dust evidence and the check.sh output."},
boss:["Explain which SMART attributes and NVMe fields you look at and why the overall PASSED verdict isn't enough.","A server has random crashes with different errors. Walk through the evidence you'd gather for memory, heat, power and disk, and where each lives.","Explain the HPE 32,768-hour SSD bug and what inventory practice would have let you respond in minutes."]
});
