/* Lap: Storage (a3). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a3",track:"sys",name:"Storage: partitions, LVM, software RAID and growing a filesystem live",
goal:"Partition disks, build LVM volumes and software RAID, grow a filesystem without downtime, and find out what is filling a disk before it takes a service down.",
res:[["Arch Wiki: Partitioning","https://wiki.archlinux.org/title/Partitioning"],["Arch Wiki: LVM","https://wiki.archlinux.org/title/LVM"],["Arch Wiki: RAID (mdadm)","https://wiki.archlinux.org/title/RAID"],["Linux kernel docs: RAID arrays (md)","https://docs.kernel.org/admin-guide/md.html"],["Red Hat: Configuring and managing logical volumes","https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_and_managing_logical_volumes/index"],["Red Hat: Managing file systems","https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/managing_file_systems/index"],["Videos: LVM and mdadm RAID tutorial","https://www.youtube.com/results?search_query=linux+lvm+tutorial+mdadm+raid+resize2fs"]],
work:"With permission, on a server you can read, run 'lsblk -f', 'df -hT', 'df -i', 'sudo pvs; sudo vgs; sudo lvs' and 'cat /proc/mdstat' (read-only) and draw the storage stack from disk to mount point. Note which filesystems are above 80% full and whether the volume group has free space to grow into, and share it with the owner.",
cards:[
{id:"a3c1",hat:"p",t:"Disks, partitions and filesystems",
 pred:"You add a new 2 TB data disk to a server. List the steps from 'the disk is plugged in' to 'the app writes files to /data and it survives reboots'.",
 basics:`<p>A <b>disk</b> (block device) is a long row of numbered blocks. A <b>partition table</b> divides it into <b>partitions</b>. A <b>filesystem</b> (ext4, XFS) organises a partition into files and directories. <b>Mounting</b> attaches a filesystem to a directory, so <code>/data</code> shows its contents. Linux names disks <code>/dev/sda</code> (SATA/SAS/USB), <code>/dev/nvme0n1</code> (NVMe) or <code>/dev/vda</code> (virtio VMs); partitions add a number (<code>sda1</code>, <code>nvme0n1p1</code>).</p>`,
 why:`<p>Storage mistakes are the ones you cannot undo: formatting the wrong disk erases it. A <b>generic but very common scenario</b>: an admin adds a disk, sees <code>/dev/sdb</code>, and formats it. After a reboot the kernel detects disks in a different order, the old data disk is now <code>/dev/sdb</code>, and an fstab line or a script that used the name writes to the wrong one. Device names are assigned in detection order and are not stable. UUIDs and <code>/dev/disk/by-id/</code> names are.</p>
<p>The habit that prevents it: identify a disk by size, model, serial and the absence of existing data (<code>lsblk -f</code>, <code>wipefs -n</code>) before writing anything.</p>`,
 how:`<p><b>GPT vs MBR:</b> MBR (old) supports 4 primary partitions and disks up to 2 TiB with 512-byte sectors. <b>GPT</b> supports 128 partitions by default and huge disks, keeps a backup table at the end of the disk, and is required for UEFI boot. Use GPT for anything new.</p>
<p><b>Tools:</b> <code>parted</code> or <code>gdisk</code>/<code>sgdisk</code> (scriptable), <code>fdisk</code> (now handles GPT too). Start partitions at 1 MiB for alignment; parted does this with <code>0%</code>.</p>
<p><b>ext4 vs XFS:</b></p>
<table><tbody>
<tr><td><b>ext4</b></td><td>Default on Debian/Ubuntu. Grows online, <b>shrinks only offline</b>. Reserves 5% of blocks for root by default (<code>tune2fs -m</code> changes it). Fixed number of inodes set at mkfs time.</td></tr>
<tr><td><b>XFS</b></td><td>Default on RHEL. Very good with large files and parallel writes. Grows online, <b>cannot shrink at all</b>. Allocates inodes dynamically.</td></tr>
</tbody></table>
<p><b>Inodes:</b> each file uses one inode (metadata: owner, mode, block pointers). A disk can be "full" with free space left if inodes run out, typically from millions of tiny files (session files, mail queues, cache). Check with <code>df -i</code>.</p>
<p><b>Mount options worth knowing:</b> <code>noatime</code> (skip access-time writes), <code>nodev,nosuid,noexec</code> for data or temp areas, <code>nofail</code> for non-essential disks (lap A2).</p>`,
 code:[{t:"Add a data disk, safely and by UUID",src:`lsblk -o NAME,SIZE,TYPE,MODEL,SERIAL,FSTYPE,MOUNTPOINTS   # identify by size and serial
ls -l /dev/disk/by-id/ | grep -v part                      # stable names
sudo wipefs -n /dev/vdb            # -n = dry run: lists any existing signatures. Empty means unused
sudo parted -s /dev/vdb mklabel gpt mkpart data ext4 0% 100%
sudo mkfs.ext4 -L data /dev/vdb1   # or: sudo mkfs.xfs -L data /dev/vdb1
sudo mkdir -p /data
UUID=$(sudo blkid -s UUID -o value /dev/vdb1)
echo "UUID=$UUID /data ext4 defaults,noatime,nofail 0 2" | sudo tee -a /etc/fstab
sudo systemctl daemon-reload && sudo mount -a
findmnt /data; df -hT /data; df -i /data`,note:"Checking <code>wipefs -n</code> before writing is the cheapest insurance in storage work: if it lists a filesystem or LVM signature, stop and find out whose disk it is."},
 {t:"Read the storage of any machine (read-only)",src:`lsblk -f                         # tree: disks, partitions, LVM, RAID, filesystems, mounts
df -hT -x tmpfs -x devtmpfs      # usage per filesystem with type
df -i -x tmpfs                   # inode usage
findmnt -o TARGET,SOURCE,FSTYPE,OPTIONS -t ext4,xfs,btrfs,vfat
sudo blkid                       # UUIDs and labels
cat /etc/fstab
sudo parted -l 2>/dev/null | grep -E "Disk /|Partition Table"`,note:"<code>lsblk -f</code> is the one command that shows the whole stack at once; start every storage task with it."}],
 breaks:[
 ["'No space left on device' but df shows free space","Inodes exhausted","<code>df -i</code> shows 100%. Find the directory with millions of files (<code>sudo du --inodes -x / | sort -n | tail</code>), clean it, fix the writer"],
 ["Mounted the wrong disk after reboot","fstab or script used /dev/sdX names, which changed","<code>lsblk -o NAME,SERIAL</code> vs fstab. Fix: use UUID= or /dev/disk/by-id"],
 ["mkfs refused: 'contains a ... file system' or device busy","The disk is in use or already has data","Stop. <code>lsblk</code>, <code>wipefs -n</code>, <code>findmnt</code>: find out whose it is before forcing anything"],
 ["New partition not visible after partitioning","Kernel did not re-read the table (disk in use)","<code>sudo partprobe /dev/vdb</code> or <code>partx -u</code>; check <code>lsblk</code>"],
 ["Wanted to shrink XFS to free space","XFS cannot shrink","Back up, recreate smaller, restore. Plan sizes, or use LVM thin layout and grow later instead"]],
 prod:`<p>On servers, the OS usually lives on its own small disk or RAID 1 pair, and data lives on separate disks or volumes, so the OS can be reinstalled without touching data. Cloud servers attach block volumes (AWS EBS, Azure Managed Disks, GCP Persistent Disk) that can be grown online, which makes "grow, don't over-provision" the normal strategy.</p>
<p>Disk naming in automation always uses stable identifiers. Many teams also label filesystems (<code>-L data</code>) and keep a written storage map per server type.</p>`,
 apply:`<p>On the lab VM, identify the four empty disks by serial, partition one with GPT, create ext4 on it with a label, mount it at <code>/data</code> by UUID with <code>noatime,nofail</code>, and reboot to prove it comes back. Then fill a small filesystem with 100,000 empty files until <code>df -i</code> hits 100% and show the error with free space left.</p>`,
 quiz:[{q:"Why should fstab use UUID= rather than /dev/sdb1?",o:["UUIDs are faster","Device names depend on detection order and can change between boots","fstab does not accept /dev names","UUIDs encrypt the disk"],a:1,w:"UUIDs are stored in the filesystem and stay with it; /dev/sdX names are assigned at boot."},
  {q:"df -h shows 40% used, but writes fail with 'No space left on device'. What do you check next?",o:["Disk temperature","df -i for inode exhaustion","DNS","The RAID controller"],a:1,w:"Running out of inodes blocks new files even when blocks are free."},
  {q:"Which filesystem can never be shrunk?",o:["ext4","XFS","vfat","ext3"],a:1,w:"XFS supports growing only. ext4 can shrink offline."}],
 watch:"linux disk partition gpt parted mkfs mount fstab uuid tutorial"},

{id:"a3c2",hat:"p",t:"LVM: flexible volumes you can grow and snapshot",
 pred:"Your /var/lib/postgresql filesystem is 95% full on a plain partition, and the disk has no free space after it. What are your options, and how would LVM have changed them?",
 basics:`<p><b>LVM</b> (Logical Volume Manager) adds a layer between disks and filesystems. Disks or partitions become <b>physical volumes</b> (PVs). PVs are pooled into a <b>volume group</b> (VG). From the pool you carve <b>logical volumes</b> (LVs), which you format and mount like partitions. The point: an LV can be grown, moved to another disk, or snapshotted while in use, and a VG can span several disks.</p>`,
 why:`<p>Partitions are hard to resize once filesystems sit on them, especially when the free space is not right after the partition that needs it. LVM turns that into one command. A <b>generic scenario</b> admins see constantly: a database volume nears full at night. With LVM and free space in the VG (or a new disk added to the VG), the admin runs <code>lvextend -r</code> and the filesystem grows online in seconds, with no restart. Without LVM, the options are downtime, moving data, or symlink hacks.</p>
<p>LVM snapshots also mattered in one well-known outage: in the GitLab.com database incident of 31 January 2017 (lap A4), the data was recovered from an LVM snapshot taken about six hours earlier for staging, because the regular backups had not been working.</p>`,
 how:`<p><b>Extents:</b> a VG is divided into physical extents (4 MiB by default). An LV is a list of extents, possibly spread across PVs. Growing an LV means adding extents; they do not need to be next to each other.</p>
<p><b>The commands follow a pattern:</b> <code>pv*</code>, <code>vg*</code>, <code>lv*</code> with <code>create</code>, <code>s</code> (short list), <code>display</code>, <code>extend</code>, <code>reduce</code>, <code>remove</code>.</p>
<p><b>Growing:</b> <code>lvextend -r -L +10G vg/lv</code>. The <code>-r</code> resizes the filesystem too (calls resize2fs or xfs_growfs). Without <code>-r</code>, the LV grows but the filesystem does not, and <code>df</code> shows no change.</p>
<p><b>Adding a disk:</b> <code>pvcreate /dev/vdc</code>, <code>vgextend vg /dev/vdc</code>, then extend LVs. <b>Removing a disk</b> online: <code>pvmove /dev/vdb</code> (moves its extents to other PVs), <code>vgreduce vg /dev/vdb</code>.</p>
<p><b>Snapshots:</b> a classic (thick) snapshot is copy-on-write: it stores the original version of blocks that change after it was taken. It needs space for those changes; if that fills, the snapshot becomes invalid. Snapshots slow writes and are not backups (same disks). Use them for a consistent point in time to back up from, or before a risky upgrade, then remove them.</p>
<p><b>Thin provisioning:</b> a thin pool lets LVs promise more space than exists. Efficient, but if the pool fills, every thin volume in it can stop writing. Monitor pool usage (<code>lvs</code> Data%).</p>`,
 code:[{t:"Build a VG and LV, then grow it online",src:`sudo pvcreate /dev/vdb /dev/vdc
sudo vgcreate data /dev/vdb /dev/vdc
sudo lvcreate -n pg -L 1G data
sudo mkfs.xfs /dev/data/pg
sudo mkdir -p /srv/pg && sudo mount /dev/data/pg /srv/pg
sudo pvs; sudo vgs; sudo lvs           # short summaries; vgs shows VFree
# grow while mounted and in use:
sudo lvextend -r -L +500M data/pg      # -r grows XFS too
df -h /srv/pg
sudo lvextend -r -l +100%FREE data/pg  # use all remaining space in the VG`,note:"Prefer growing in steps and leaving some VG space free: it is your emergency reserve and room for snapshots."},
 {t:"Snapshot before a risky change, then roll back or drop it",src:`sudo lvcreate -s -n pg-before -L 300M data/pg     # snapshot with 300 MB for changes
sudo lvs data                                       # Data% shows how full the snapshot is
# ... run the risky upgrade ...
# keep the change: drop the snapshot
sudo lvremove -y data/pg-before
# OR roll back: unmount, merge the snapshot into the origin
sudo umount /srv/pg
sudo lvconvert --merge data/pg-before
sudo mount /dev/data/pg /srv/pg
# move data off a disk online (e.g. replacing it):
sudo pvmove /dev/vdb && sudo vgreduce data /dev/vdb && sudo pvremove /dev/vdb`,note:"Mounting an XFS snapshot next to its origin needs <code>-o nouuid</code>, because both carry the same filesystem UUID."}],
 breaks:[
 ["lvextend succeeded but df shows the old size","Filesystem not resized","Run <code>resize2fs /dev/vg/lv</code> (ext4) or <code>xfs_growfs /mountpoint</code> (XFS); use <code>-r</code> next time"],
 ["'Insufficient free space' when extending","VG has no free extents","<code>vgs</code> VFree is 0. Add a disk: pvcreate, vgextend; or grow the underlying cloud disk then <code>pvresize</code>"],
 ["Snapshot shows 'Invalid' or Data% 100","Snapshot ran out of space for changed blocks","It is lost. Size snapshots for the expected change rate or extend them (<code>lvextend</code>) while active; remove when done"],
 ["Writes hang on several volumes at once","Thin pool full","<code>lvs</code> shows the pool at 100% Data or Meta. Extend the pool; set <code>thin_pool_autoextend_threshold</code> in lvm.conf"],
 ["VG missing after moving disks to a new server","VG not activated","<code>sudo vgscan; sudo vgchange -ay</code>; check <code>pvs</code> sees all PVs"]],
 prod:`<p>Most RHEL-family and many Ubuntu server installs put the OS on LVM by default, so you will meet it on day one. A common layout keeps separate LVs for <code>/</code>, <code>/var</code>, <code>/var/log</code> and <code>/home</code>, so a runaway log cannot fill root, with some VG space left unallocated.</p>
<p>In the cloud, the usual growth path is: enlarge the cloud volume, <code>growpart</code> the partition, <code>pvresize</code>, <code>lvextend -r</code>. All online. Database teams often prefer filesystem or storage-level snapshots coordinated with the database (lap A4) over raw LVM snapshots.</p>`,
 apply:`<p>Create a VG from two lab disks, an XFS LV mounted at <code>/srv/pg</code>, and a loop writing a file every second into it. Grow the LV twice while the loop runs, take a snapshot, delete files, and roll back with a merge. Then move the LV off one disk with <code>pvmove</code> and remove that disk from the VG.</p>`,
 quiz:[{q:"You ran 'lvextend -L +5G vg/data' without -r. What else is needed before df shows the extra space?",o:["Reboot","Grow the filesystem with resize2fs or xfs_growfs","Run pvcreate","Remount read-only"],a:1,w:"lvextend grows the block device; the filesystem must be grown separately unless -r is used."},
  {q:"What is the main risk of a classic LVM snapshot left in place for weeks?",o:["It encrypts the volume","It fills with changed blocks, becomes invalid, and slows writes meanwhile","It deletes the origin","It cannot be mounted"],a:1,w:"Copy-on-write snapshots grow with every change to the origin and add write overhead."},
  {q:"You need to replace a failing disk that is part of a VG with free space elsewhere. Which command moves its data off while the system runs?",o:["vgremove","pvmove","lvreduce","dd"],a:1,w:"pvmove relocates extents from one PV to others in the same VG, online."}],
 watch:"lvm tutorial pvcreate vgcreate lvcreate lvextend snapshot"},

{id:"a3c3",hat:"p",t:"Software RAID with mdadm: surviving a dead disk",
 pred:"A RAID 5 array of four 8 TB disks loses one disk. While it rebuilds onto a replacement, what could go wrong, and how long might the rebuild take?",
 basics:`<p><b>RAID</b> combines several disks so the system keeps working when one fails (except RAID 0) or gets faster. <b>mdadm</b> manages Linux software RAID; arrays appear as <code>/dev/md0</code> and so on. <b>RAID is not a backup</b>: deleting a file or a ransomware attack is faithfully copied to every disk at once.</p>`,
 why:`<p>Disks fail. At fleet scale it is routine: Backblaze publishes yearly drive statistics from its data centres, with annualised failure rates commonly around 1 to 2% per drive model, and higher for some. A server with eight disks will lose one eventually. RAID turns that into a ticket instead of an outage, but only if someone notices the degraded array and replaces the disk before a second one fails.</p>
<p>A <b>generic scenario</b> that happens far too often: a RAID 1 server runs degraded for months because nobody monitored <code>/proc/mdstat</code>, then the second disk dies and the data is gone. The RAID did its job; the monitoring did not exist.</p>`,
 how:`<table><tbody>
<tr><td><b>RAID 0</b></td><td>Striping. Speed and full capacity, <b>no redundancy</b>: one disk lost = all data lost.</td></tr>
<tr><td><b>RAID 1</b></td><td>Mirror. Survives one disk of two. Capacity = one disk. Common for OS disks.</td></tr>
<tr><td><b>RAID 5</b></td><td>Striping with one parity block. Survives one failure. Capacity = n-1 disks. Slow small writes (read-modify-write).</td></tr>
<tr><td><b>RAID 6</b></td><td>Two parity blocks. Survives two failures. Capacity = n-2. Preferred over RAID 5 for large disks.</td></tr>
<tr><td><b>RAID 10</b></td><td>Mirrors striped together. Fast, survives one failure per mirror pair. Capacity = half. Common for databases.</td></tr>
</tbody></table>
<p><b>Why RAID 5 on big disks is risky:</b> a rebuild must read every sector of every surviving disk. With 8 TB disks at around 150 to 200 MB/s, that is at least half a day of heavy reads even on an idle array, longer under load. Any second failure or an unreadable sector during that window can lose data. RAID 6 or RAID 10 shrink that risk.</p>
<p><b>States in /proc/mdstat:</b> <code>[UU]</code> = all members up; <code>[U_]</code> = one missing (degraded); <code>recovery = 37.2%</code> = rebuilding. <code>mdadm --detail /dev/md0</code> gives State, failed and spare devices.</p>
<p><b>Replacing a disk:</b> mark it failed, remove it, add the new one: the array rebuilds automatically. A <b>hot spare</b> added in advance starts the rebuild without waiting for a human.</p>
<p><b>Monitoring:</b> <code>mdadm --monitor</code> (the mdmonitor service) sends mail or runs a program when an array degrades; set <code>MAILADDR</code> in <code>/etc/mdadm/mdadm.conf</code>. Monthly <b>scrubs</b> (<code>echo check > /sys/block/md0/md/sync_action</code>; Debian schedules one) find bad sectors before a rebuild does.</p>`,
 code:[{t:"Create a RAID 1, fail a disk, replace it",src:`sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/vdd /dev/vde
cat /proc/mdstat                         # watch the initial sync
sudo mkfs.ext4 /dev/md0 && sudo mkdir -p /mirror && sudo mount /dev/md0 /mirror
sudo mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf   # RHEL: /etc/mdadm.conf
sudo update-initramfs -u                  # so the array assembles at boot (RHEL: dracut -f)
# simulate a failure:
sudo mdadm /dev/md0 --fail /dev/vde
cat /proc/mdstat                          # [U_] degraded, data still readable
sudo mdadm /dev/md0 --remove /dev/vde
sudo wipefs -a /dev/vde                   # pretend it is a new disk (lab only)
sudo mdadm /dev/md0 --add /dev/vde        # rebuild starts
watch -n2 cat /proc/mdstat`,note:"Saving the array in mdadm.conf and updating the initramfs keeps the name stable as /dev/md0; otherwise it may come back as /dev/md127."},
 {t:"Check health and set up alerts (read-only first)",src:`cat /proc/mdstat
sudo mdadm --detail /dev/md0 | grep -E "State|Devices|Failed|Spare|Rebuild"
grep -E "^MAILADDR|^PROGRAM" /etc/mdadm/mdadm.conf
systemctl status mdmonitor 2>/dev/null || systemctl status mdadm 2>/dev/null
sudo mdadm --monitor --scan --oneshot --test   # sends a test alert for each array
cat /sys/block/md0/md/mismatch_cnt             # after a scrub: non-zero needs a look`,note:"Test the alert path once. An alert that goes to a mailbox nobody reads is the same as no alert."}],
 breaks:[
 ["Array shows [U_] and nobody knew","No monitoring on degraded state","Set MAILADDR or PROGRAM, enable mdmonitor, add a monitoring check on /proc/mdstat; replace the disk now"],
 ["Array came back as /dev/md127 after reboot, mount failed","Array not in mdadm.conf / initramfs","<code>mdadm --detail --scan</code> into mdadm.conf, rebuild initramfs, mount by filesystem UUID"],
 ["Rebuild crawling at a few MB/s","Rebuild throttled to protect running workload","<code>cat /proc/sys/dev/raid/speed_limit_min</code>; raise it temporarily if the risk window matters more than performance"],
 ["Second disk errors during RAID 5 rebuild","Latent bad sectors found only when every sector is read","Stop and copy what you can; restore from backup. Prevention: RAID 6 or 10 and regular scrubs"],
 ["Replaced the wrong physical disk","Mapped /dev name to slot by guessing","Match by serial: <code>lsblk -o NAME,SERIAL</code>, <code>smartctl -i</code>, and the bay LED (<code>ledctl locate=</code>, lap A13)"]],
 prod:`<p>Bare-metal servers use either software RAID (mdadm, ZFS) or a <b>hardware RAID controller</b> with its own cache and tools (Dell PERC with perccli, Broadcom MegaRAID with storcli, HPE Smart Array): lap A13. ZFS combines RAID, volume management and checksums, and is popular on storage servers and Proxmox.</p>
<p>In the cloud you rarely build RAID: the provider's block storage is already replicated. What stays the same everywhere: monitoring for degraded states, replacement by serial number, and separate backups (lap A4).</p>`,
 apply:`<p>Build a RAID 1 from two lab disks, put a filesystem with a test file on it, fail one disk, prove the file is still readable, replace the disk and time the rebuild. Configure a <code>PROGRAM</code> in mdadm.conf that writes a line to a log file and show it fires when you fail a disk again.</p>`,
 quiz:[{q:"Six 4 TB disks in RAID 6. Usable capacity?",o:["24 TB","20 TB","16 TB","12 TB"],a:2,w:"RAID 6 gives n-2 disks of capacity: 4 x 4 TB = 16 TB."},
  {q:"A user deletes a folder on a RAID 1 array. What can RAID do to recover it?",o:["Restore it from the mirror","Nothing: the deletion was written to both disks","Rebuild it from parity","Undo the last write"],a:1,w:"RAID protects against disk failure, not deletion, corruption or ransomware. That is what backups are for."},
  {q:"/proc/mdstat shows md0 ... [2/1] [U_]. What does it mean?",o:["Array healthy","Array degraded: one of two members missing","Array rebuilding at 50%","RAID 0"],a:1,w:"[2/1] means 2 devices expected, 1 working; [U_] marks the missing one."}],
 watch:"mdadm raid tutorial replace failed disk raid 1 5 6 10 explained"},

{id:"a3c4",hat:"p",t:"Full disks: grow online, and find what is eating space",
 pred:"df says /var is 100% full. You delete a 20 GB log file with rm, but df still shows 100%. Why, and how do you get the space back without a reboot?",
 basics:`<p>A full disk is one of the most common causes of outages: databases stop accepting writes, services cannot write logs or temp files, and package updates fail half-way. The fix has two parts: <b>get space now</b> (safely), and <b>fix what filled it</b> so it does not happen again tomorrow.</p>`,
 why:`<p>Full disks rarely come from nowhere. Usual culprits: logs without rotation, a debug log level left on, core dumps, old kernels, Docker images and build caches, database WAL or binlogs piling up because replication or archiving is broken, and backup files written to the same disk they back up. This card is a <b>generic scenario</b> built from those causes; each one appears in the lab.</p>
<p>The trap in the prediction is real and frequent: deleting a log file that a running process still has open frees nothing. The process keeps writing to the deleted file, and the space only returns when the process closes it.</p>`,
 how:`<p><b>Find it, top down:</b> <code>df -hT</code> (which filesystem), then <code>du -xh --max-depth=1 /var | sort -h</code> (which directory; <code>-x</code> stays on one filesystem), repeat downward. <code>ncdu -x /</code> does the same interactively.</p>
<p><b>Deleted but open files:</b> <code>sudo lsof +L1</code> lists open files with zero links (deleted). Restart or reload the process, or truncate through <code>/proc</code>: <code>: > /proc/PID/fd/N</code>. For live logs, truncate instead of deleting: <code>truncate -s 0 file.log</code>.</p>
<p><b>df and du disagree</b> for three usual reasons: deleted-but-open files, files hidden under a mount point (written to <code>/data</code> before the disk was mounted there), and ext4's reserved 5% (root can still write when users see "full").</p>
<p><b>Grow online:</b> on a cloud or VM disk that was enlarged:</p>
<table><tbody>
<tr><td>1. partition</td><td><code>growpart /dev/vda 3</code> (package cloud-guest-utils or cloud-utils-growpart)</td></tr>
<tr><td>2. LVM (if used)</td><td><code>pvresize /dev/vda3</code>, then <code>lvextend -r -l +100%FREE vg/lv</code></td></tr>
<tr><td>3. filesystem (if no LVM)</td><td><code>resize2fs /dev/vda3</code> (ext4) or <code>xfs_growfs /</code> (XFS takes the mount point)</td></tr>
</tbody></table>
<p><b>Prevent:</b> logrotate (daily, compress, keep N), journald limits (lap A2), separate <code>/var/log</code> volume, alerts at 80% and 90%, and a <b>forecast</b> of when the disk fills at the current rate (lap A16).</p>`,
 code:[{t:"Find what fills the disk (read-only)",src:`df -hT -x tmpfs; df -i -x tmpfs
sudo du -xh --max-depth=1 / 2>/dev/null | sort -h | tail -10
sudo du -xh --max-depth=1 /var 2>/dev/null | sort -h | tail -10
sudo find / -xdev -type f -size +500M -printf "%s %p\\n" 2>/dev/null | sort -n | tail | numfmt --field=1 --to=iec
sudo lsof +L1 2>/dev/null | awk 'NR==1 || $7>100000000'   # deleted but still open, over 100 MB
journalctl --disk-usage
docker system df 2>/dev/null
ls /boot; dpkg -l "linux-image-*" 2>/dev/null | grep ^ii | wc -l   # old kernels`,note:"Work top down and stay on one filesystem with <code>-x</code>, or du wanders into /proc and network mounts and wastes minutes."},
 {t:"Free space safely and grow online",src:`# a live log: truncate, do not rm
sudo truncate -s 0 /var/log/app/debug.log
# a deleted file still held open by PID 1234 on fd 7:
sudo sh -c ': > /proc/1234/fd/7'      # or restart that service
sudo journalctl --vacuum-size=500M
sudo apt-get autoremove --purge       # old kernels and unused packages (dnf autoremove on RHEL)
docker image prune -a --filter "until=168h"   # images unused for 7 days
# disk was enlarged in the hypervisor/cloud: grow without downtime
lsblk                                  # vda now bigger than vda3 + others
sudo growpart /dev/vda 3
sudo pvresize /dev/vda3 && sudo lvextend -r -l +100%FREE ubuntu-vg/ubuntu-lv
df -h /`,note:"Never 'clean up' database files, WAL or binlogs by hand to free space: that corrupts the database. Fix the archiving or replication that stopped them being removed."}],
 breaks:[
 ["Deleted a big file, df unchanged","A process still holds it open","<code>lsof +L1</code> shows it. Restart or reload the process, or truncate via /proc/PID/fd"],
 ["du total much smaller than df used","Files hidden under a mount point, or deleted-open files","Bind-mount root elsewhere to look under mounts: <code>mount --bind / /mnt; du -xsh /mnt/data</code>"],
 ["Postgres or MySQL disk keeps growing","WAL/binlog retained because a replica or archive_command is failing","Check replication slots and archiver status; fix the consumer. Do not delete WAL files manually"],
 ["growpart says 'NOCHANGE'","Disk not actually enlarged yet, or kernel has not seen the new size","Check provider console; <code>echo 1 > /sys/class/block/vda/device/rescan</code> on SCSI; <code>lsblk</code> again"],
 ["Root full only for normal users, root can still write","ext4 reserved blocks (5%)","<code>tune2fs -l DEV | grep -i reserved</code>. Useful safety margin on root; lower it on large data disks"]],
 prod:`<p>Teams alert on disk usage percentage and on <b>time-to-full</b> (Prometheus <code>predict_linear(node_filesystem_avail_bytes[6h], 4*3600) < 0</code> means "full within 4 hours at this rate"), which catches fast growth that a static 90% alert misses until too late. Logs are shipped off the host and kept short locally.</p>
<p>Growing is preferred over cleaning when data is legitimate, because cleaning under pressure is where people delete the wrong thing. Write cleanup steps into a runbook in advance, with what is safe to delete and what never is.</p>`,
 apply:`<p>In the lab, a service called <code>noisy</code> fills <code>/var/log/noisy</code>. Find it, prove that <code>rm</code> of its log frees nothing while it runs, free the space without stopping the service, add a logrotate rule with <code>copytruncate</code> or a reload, then enlarge the VM's disk and grow the root LV online.</p>`,
 quiz:[{q:"You rm'd a 20 GB log file, but df is unchanged. What is the most likely reason?",o:["df caches results for an hour","The writing process still has the deleted file open","The file was in the trash","ext4 needs fsck"],a:1,w:"The inode is freed only when the last open handle closes. lsof +L1 finds such files."},
  {q:"The cloud disk was enlarged from 50 to 100 GB. Root is ext4 directly on /dev/vda1, no LVM. What are the steps?",o:["Reboot only","growpart /dev/vda 1, then resize2fs /dev/vda1","mkfs.ext4 again","lvextend -r"],a:1,w:"Grow the partition to fill the disk, then grow the filesystem. Both work online."},
  {q:"A Postgres server's disk fills with WAL files. What is the right first move?",o:["Delete old files in pg_wal","Find why WAL is retained (stuck replication slot or failing archive_command) and fix it","Restart the server","Disable WAL"],a:1,w:"Removing WAL by hand can corrupt the database. Retention has a cause that must be fixed."}],
 watch:"linux disk full troubleshooting du df lsof deleted files growpart resize2fs"}
],
lab:{t:"Build a storage stack, survive a disk failure, and fix a full disk live",where:"~/pitstop-labs/sys/a3",
 pred:"Before starting: when you fail one disk of the RAID 1 that holds your LVM volume, what will the running file-writing loop notice, if anything?",
 setupNote:`<p>One Vagrant VM (Ubuntu 24.04, 2 GB RAM) named <b>stor1</b>, with its OS on LVM and <b>four extra 1 GB virtual disks</b> (vdb, vdc, vdd, vde, each with a distinct serial). A service called <code>noisy</code> writes a growing log to <code>/var/log/noisy</code> and is preinstalled but stopped. Needs VirtualBox or libvirt and about 3 GB free RAM. up.sh takes a snapshot named <code>clean</code>. For the last step, <code>./grow-disk.sh</code> in the lab folder (run on your machine, not in the VM) enlarges the VM's OS disk by 2 GB while it runs.</p>`,
 setup:`cd ~/pitstop-labs/sys/a3 && ./up.sh`,
 steps:[
 {s:"Map the VM's storage: every disk with its serial, the OS partitions, the LVM layout, filesystems and mount points, and free space in the VG.",ok:"A diagram or table from disk to mount point, matching lsblk -f and vgs.",h:["<code>lsblk -o NAME,SIZE,SERIAL,FSTYPE,MOUNTPOINTS</code>","<code>sudo pvs; sudo vgs; sudo lvs</code>"]},
 {s:"Create a RAID 1 (/dev/md0) from vdd and vde, make it an LVM PV in a new VG 'data', create a 500 MB XFS LV 'app' mounted at /srv/app by UUID, and make the array persist across reboots.",ok:"After a reboot, /proc/mdstat shows md0 [UU] and /srv/app is mounted.",h:["mdadm.conf plus <code>update-initramfs -u</code>.","Stack order: disks, md0, PV, VG, LV, filesystem."]},
 {s:"Start a loop writing a timestamp to /srv/app/ticks every second. Grow the LV twice while it runs, then fail vde, remove it, re-add it and watch the rebuild.",ok:"The ticks file has no gap longer than 2 seconds across both grows and the disk failure; mdstat returned to [UU].",h:["<code>lvextend -r</code> grows XFS online.","<code>mdadm /dev/md0 --fail /dev/vde --remove /dev/vde</code>, then <code>--add</code>."]},
 {s:"Start the noisy service and let it fill /var. Find it, show that rm of its log does not free space, free it without stopping the service, and add a logrotate rule that prevents a repeat.",ok:"df shows space recovered while systemctl is-active noisy says active; logrotate -d shows your rule.",h:["<code>lsof +L1</code>","Truncate via <code>/proc/PID/fd/N</code>; logrotate with <code>copytruncate</code> or a postrotate reload."]},
 {s:"Run ./grow-disk.sh from the host, then grow the VM's root filesystem online by 2 GB. Finally run ./check.sh.",ok:"df -h / shows about 2 GB more with no reboot; ./check.sh passes every step.",h:["<code>growpart</code>, <code>pvresize</code>, <code>lvextend -r</code>.","<code>lsblk</code> before and after each step shows which layer still has to grow."]}
 ],
 accept:["Your storage map before and after, with every command you ran.","The ticks file excerpt proving no interruption during grows and the disk failure.","A one-page 'disk full' runbook: how to find the cause, what is safe to clear, what never is, and how to grow online."],
 stretch:"Replace mdadm with a ZFS mirror on the same two disks (zpool create, zfs create, zfs snapshot), compare the commands for failing and replacing a disk, and write three lines on when you would choose each.",
 done:"Paste your storage map, the gap check on the ticks file, and check.sh output."},
boss:["Draw the storage stack of a server using RAID 1, LVM and XFS, and explain what each layer protects against and what it does not.","A database volume is 95% full at night. Walk through, with commands, how you would get space safely and grow it without downtime, on LVM and without LVM.","Explain why df and du can disagree and give the command that proves each cause."]
});
