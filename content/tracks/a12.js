/* Lap: Virtualisation (a12). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a12",track:"sys",name:"Virtualisation",
goal:"Run virtual machines on KVM or Proxmox, size them sensibly, use snapshots without abusing them, and move a VM between hosts.",
res:[["libvirt documentation","https://libvirt.org/docs.html"],["libvirt: guest migration","https://libvirt.org/migration.html"],["Proxmox VE documentation","https://pve.proxmox.com/pve-docs/"],["Arch Wiki: libvirt","https://wiki.archlinux.org/title/Libvirt"],["Arch Wiki: QEMU","https://wiki.archlinux.org/title/QEMU"],["CISA: ESXiArgs ransomware advisory (AA23-039A)","https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-039a"],["Videos: KVM and libvirt on Linux","https://www.youtube.com/results?search_query=kvm+libvirt+virsh+tutorial+linux"]],
work:"With your lead's OK, find out read-only which hypervisor your company's servers run on (VMware, Hyper-V, Proxmox, KVM, or a cloud), how many VMs share a host, and how VM backups are taken. Ask one infra engineer what their last host failure looked like.",
cards:[
{id:"a12c1",hat:"p",t:"Hypervisors, KVM and what a VM really is",
 pred:"A host has 16 CPU threads and 64 GB RAM. How many 4-vCPU, 8 GB VMs can it run? Give a safe answer and an aggressive one, and say what breaks first.",
 basics:`<p>A <b>virtual machine (VM)</b> is a full computer simulated in software: its own CPU, memory, disks and network card, running its own operating system. A <b>hypervisor</b> shares one physical <b>host</b> between many VMs. On Linux, <b>KVM</b> is the kernel's hypervisor, <b>QEMU</b> emulates the devices, and <b>libvirt</b> (with the <code>virsh</code> command) manages them. Proxmox VE is a Debian-based platform that wraps KVM with a web interface, clustering and backups.</p>`,
 why:`<p>Almost every server today is a VM, whether in a company's own racks (VMware, Hyper-V, Proxmox) or in the cloud (AWS EC2 runs on its Nitro hypervisor, derived from KVM). A sysadmin who understands what's underneath can explain why a VM is slow when the host is overloaded, plan capacity, and recover when a host fails.</p>
<p>Junior sysadmin and data-centre roles routinely list VMware or Hyper-V; KVM and Proxmox teach the same concepts with free tools.</p>`,
 how:`<p><b>Hardware support:</b> modern CPUs have virtualisation extensions (Intel VT-x, AMD-V) that let guest code run directly on the CPU at near-native speed. Check with <code>grep -cE 'vmx|svm' /proc/cpuinfo</code>; enable it in the BIOS if missing.</p>
<p><b>vCPUs:</b> each vCPU is a thread on the host, scheduled like any process. <b>Overcommit</b> (more vCPUs than host threads) is normal: ratios of 2:1 to 4:1 are common for light workloads. Too much shows up as <b>CPU steal</b> or ready time: the guest wants to run but the host has no free core.</p>
<p><b>Memory:</b> overcommitting RAM is riskier. The host can swap, balloon (a driver in the guest gives memory back) or merge identical pages (KSM), but when real demand exceeds RAM, the host's OOM killer may kill a whole VM. A safe rule: guest RAM total under host RAM minus a few GB for the host.</p>
<p><b>Devices:</b> emulated devices (e1000, IDE) are slow; <b>virtio</b> paravirtual devices (virtio-net, virtio-blk/scsi) are fast and standard. Disks are files (qcow2 supports snapshots and thin provisioning; raw is simplest and fastest) or volumes (LVM, ZFS, Ceph).</p>
<p><b>Worked example:</b> 16 threads, 64 GB. Reserve 2 threads and 4 GB for the host. Safe: memory limits you to 7 VMs at 8 GB (56 GB), using 28 vCPUs (about 2:1, fine). Aggressive with ballooning: maybe 9 to 10, at the risk of host OOM when all are busy.</p>`,
 code:[{t:"Is this machine ready for KVM, and what's running?",src:`grep -cE 'vmx|svm' /proc/cpuinfo      # >0 means VT-x/AMD-V present
lsmod | grep kvm                         # kvm_intel or kvm_amd loaded
virt-host-validate qemu                  # libvirt's own readiness check
virsh list --all                         # VMs and state
virsh dominfo web1                       # vCPUs, memory, autostart
virsh domstats web1 --vcpu --balloon     # live CPU time and memory use
virsh nodeinfo; free -h                  # host CPUs and RAM`,note:"Run virt-host-validate first on any new host: it reports missing hardware support, IOMMU and cgroup problems in one go."},
 {t:"Create a VM from a cloud image",src:`cd /var/lib/libvirt/images
sudo wget https://cloud.debian.org/images/cloud/bookworm/latest/debian-12-genericcloud-amd64.qcow2
sudo qemu-img create -f qcow2 -b debian-12-genericcloud-amd64.qcow2 -F qcow2 web1.qcow2 20G   # thin overlay
sudo virt-install --name web1 --memory 2048 --vcpus 2 --disk web1.qcow2,bus=virtio \\
  --network network=default,model=virtio --os-variant debian12 --import \\
  --cloud-init root-ssh-key=$HOME/.ssh/id_ed25519.pub --noautoconsole
virsh domifaddr web1                     # the VM's IP on the default NAT network`,note:"The overlay disk stores only the changes from the base image, so ten VMs can share one base. Never edit or delete the base while overlays use it."}],
 breaks:[
 ["'KVM acceleration not available'","VT-x/AMD-V disabled in BIOS, or running inside a VM without nested virtualisation","<code>virt-host-validate</code>; enable in firmware; for nested, <code>cat /sys/module/kvm_intel/parameters/nested</code>"],
 ["VM slow, its own CPU looks idle","Host overcommitted: high steal time","In the guest, <code>top</code> shows %st; on the host, <code>virsh domstats --vcpu</code> and host load; move or resize VMs"],
 ["A VM vanished; host log shows OOM kill","Memory overcommitted beyond physical RAM","<code>journalctl -k | grep -i oom</code> on the host; reduce allocations or add RAM"],
 ["Disk I/O poor","Emulated IDE/SATA bus or e1000 NIC instead of virtio","<code>virsh dumpxml VM | grep -E \"bus=|model type\"</code>; switch to virtio (guest needs drivers)"]],
 prod:`<p>Real clusters size hosts with headroom for one host failure (N+1): if one host dies, the others must be able to run its VMs. VMware vSphere (with HA and DRS), Microsoft Hyper-V with Failover Clustering, Proxmox VE and Nutanix are the common on-premises platforms; Broadcom's 2023 acquisition of VMware and its licensing changes pushed many companies to evaluate Proxmox and Hyper-V. Teams track host CPU ready/steal and memory pressure as standard metrics.</p>`,
 apply:`<p>For a host with 32 threads and 128 GB RAM, plan placement for: 4 web VMs (2 vCPU, 4 GB), 2 database VMs (8 vCPU, 32 GB), 1 monitoring VM (2 vCPU, 8 GB). State the overcommit ratio, the memory headroom, and whether a second identical host could absorb all of them if this one failed.</p>`,
 quiz:[{q:"A guest's top shows 30% in the 'st' column. What does it mean?",o:["Disk wait","CPU steal: the hypervisor didn't schedule this VM when it wanted to run","Swap","Network"],a:1,w:"Steal time is time the vCPU was ready but the host gave the core to someone else."},
  {q:"Which is riskier to overcommit on a KVM host?",o:["vCPUs","Memory","Network bandwidth","Disk names"],a:1,w:"CPU overcommit causes slowness; memory overcommit can cause swapping or the host killing VMs."},
  {q:"Why use virtio devices?",o:["They are required for Windows","They are paravirtual and much faster than emulated hardware","They encrypt traffic","They avoid licences"],a:1,w:"virtio avoids emulating real hardware, cutting overhead for disk and network."}],
 watch:"kvm qemu libvirt explained virtio overcommit"},

{id:"a12c2",hat:"p",t:"Snapshots: useful, dangerous, not backups",
 pred:"Before patching a VM you take a snapshot. Three months later the VM's disk is full and slow. What happened?",
 basics:`<p>A <b>snapshot</b> freezes a VM's disk (and optionally memory) at a point in time, so you can roll back. Most snapshots work by <b>copy-on-write</b>: the original disk becomes read-only and new writes go to a delta file. Rolling back throws the delta away; deleting a snapshot merges the delta back.</p>`,
 why:`<p>Snapshots are the best "undo" button before a risky change. They are also a classic way to hurt yourself: forgotten snapshots grow until the datastore fills, slow every disk read, and they live on the same storage as the VM, so they are lost with it.</p>
<p><b>A real case:</b> in February 2023 the <b>ESXiArgs</b> ransomware campaign encrypted thousands of internet-exposed, unpatched VMware ESXi hosts, exploiting an old OpenSLP vulnerability for which a patch had existed since 2021. It encrypted VM configuration and disk files on the host itself. Snapshots stored on those hosts gave no protection. CISA and the FBI issued an advisory and a recovery script. Two lessons: hypervisor management interfaces must never be exposed to the internet and must be patched, and backups must live somewhere else.</p>`,
 how:`<p><b>Internal vs external (qcow2):</b> internal snapshots live inside the qcow2 file; external snapshots create a new overlay file and leave the original as a read-only backing file. A <b>chain</b> base ← snap1 ← snap2 means every read may walk several files.</p>
<p><b>Disk-only vs with memory:</b> a disk-only snapshot of a running VM is <b>crash-consistent</b> (like pulling the plug). For databases, use the <b>QEMU guest agent</b> to freeze filesystems (fsfreeze) during the snapshot, or stop the service, to get an application-consistent copy.</p>
<p><b>Lifecycle rule:</b> take a snapshot right before a change, verify the change, delete (merge) the snapshot within days. Never keep snapshots as long-term history.</p>
<p><b>Backups are different:</b> a backup is a copy on separate storage, with retention and restore tests (lap A4). Proxmox Backup Server, Veeam and restic can use snapshots as the consistent source for a backup, then copy the data away.</p>`,
 code:[{t:"Snapshot before a change, roll back or merge after",src:`virsh snapshot-create-as web1 pre-patch "before apt upgrade" --disk-only --atomic --quiesce   # needs qemu-guest-agent in the guest
virsh snapshot-list web1 --tree
virsh domblklist web1                    # disk now points at the new overlay file
qemu-img info --backing-chain /var/lib/libvirt/images/web1.pre-patch    # see the chain
# change went well: merge the overlay back into the base and drop the snapshot record
virsh blockcommit web1 vda --active --pivot --verbose
virsh snapshot-delete web1 pre-patch --metadata`,note:"--quiesce asks the guest agent to freeze filesystems so the snapshot is consistent. Without the agent, drop --quiesce and accept a crash-consistent copy."},
 {t:"Find forgotten snapshots and their size",src:`for vm in $(virsh list --all --name); do
  n=$(virsh snapshot-list "$vm" --name 2>/dev/null | grep -c .)
  [ "$n" -gt 0 ] && echo "$vm: $n snapshot(s)" && virsh snapshot-list "$vm" --parent
done
sudo du -h /var/lib/libvirt/images/* | sort -h | tail
df -h /var/lib/libvirt/images`,note:"Run this weekly, or turn it into a monitoring check: alert on any snapshot older than 7 days."}],
 breaks:[
 ["Datastore full, VMs paused","Forgotten snapshot deltas grew with every write","List snapshots; free space; commit/delete old snapshots (needs free space to merge, so act early)"],
 ["VM disk reads slow over time","Long snapshot chain: each read walks several files","<code>qemu-img info --backing-chain</code>; commit the chain"],
 ["Database corrupt after rolling back","Crash-consistent snapshot taken mid-write","Use the guest agent's quiesce, or stop the DB before snapshotting; restore from a proper backup"],
 ["Host lost, snapshots gone too","Snapshots live on the same storage","Back up to separate storage and test restores"]],
 prod:`<p>VMware admins run reports for snapshots older than a few days, because large deltas are a known cause of datastore outages. Proxmox teams use Proxmox Backup Server, which snapshots, copies and deduplicates to another machine. Change procedures say "snapshot, change, verify, delete snapshot" as explicit steps. Management interfaces (ESXi, vCenter, Proxmox web UI, iDRAC) sit on a separate management network, never on the internet.</p>`,
 apply:`<p>Write a snapshot policy (one paragraph): when to take one, maximum age, who deletes it, how forgotten snapshots are detected, and why snapshots don't count as backups. Test the detection loop in the lab.</p>`,
 quiz:[{q:"Why are snapshots not backups?",o:["They are too small","They usually depend on the original disk and live on the same storage, so they fail with it","They are encrypted","They can't be restored"],a:1,w:"A backup is an independent copy elsewhere; a snapshot is a delta on top of the original."},
  {q:"What does --quiesce add to a disk snapshot?",o:["Compression","The guest agent freezes filesystems so the snapshot is consistent","Encryption","Memory state"],a:1,w:"Quiescing flushes and freezes writes inside the guest during the snapshot."},
  {q:"In the ESXiArgs campaign (2023), what did the attackers exploit?",o:["A new zero-day in Windows","Unpatched, internet-exposed ESXi hosts with an OpenSLP flaw patched in 2021","Stolen cloud keys","Phishing"],a:1,w:"CISA's advisory describes exploitation of unpatched ESXi with exposed services."}],
 watch:"vm snapshot vs backup copy on write qcow2 blockcommit"},

{id:"a12c3",hat:"p",t:"Virtual networking and storage for VMs",
 pred:"A new VM gets an IP like 192.168.122.50 and can reach the internet, but no other machine on the office LAN can reach it. Why?",
 basics:`<p>Each VM gets a virtual network card plugged into a <b>virtual switch</b> on the host. libvirt's <code>default</code> network is a private NAT network (192.168.122.0/24): VMs reach out through the host, but nothing outside can reach in. A <b>bridge</b> instead connects VMs to the physical LAN as if they had their own cable. Disks come from a <b>storage pool</b>: a directory of image files, an LVM volume group, ZFS, NFS, iSCSI or Ceph.</p>`,
 why:`<p>Most "my VM can't be reached" and "my VM is slow" tickets are about the network mode or the storage underneath. Moving VMs between hosts (next card) also needs both hosts to see the same networks and either shared storage or a disk copy, so these choices decide what you can do later.</p>`,
 how:`<p><b>Network modes:</b> <i>NAT</i> (default network, dnsmasq gives DHCP, host masquerades; good for labs); <i>bridged</i> (Linux bridge br0 enslaving the physical NIC; VMs get LAN addresses from the office DHCP); <i>isolated</i> (VMs only talk to each other); <i>VLAN-aware bridge</i> (tag each VM's port with a VLAN, as in the Networking track).</p>
<p><b>Storage choices:</b> local files are simple and fast, but the VM is tied to that host. <b>Shared storage</b> (NFS, iSCSI SAN, Ceph) lets any host run the VM and enables live migration without copying disks, at the cost of a network dependency. Thin provisioning lets you give out more disk than you have; monitor real usage or the pool fills and every VM on it pauses.</p>
<p><b>Disk cache modes:</b> <code>cache=none</code> with <code>io=native</code> is the usual safe choice for servers; <code>writeback</code> is faster but risks data loss on host power failure without a battery-backed cache.</p>`,
 code:[{t:"Inspect networks and storage",src:`virsh net-list --all; virsh net-dumpxml default    # NAT network, DHCP range
ip -br link show type bridge; bridge link            # host bridges and attached ports (vnetN = VM NICs)
virsh domiflist web1                                  # which network/bridge each VM NIC uses
virsh pool-list --all; virsh pool-info default        # capacity, allocation, available
virsh vol-list default --details                      # each disk: capacity vs real allocation
sudo iptables -t nat -S | grep 192.168.122 || sudo nft list ruleset | grep -A3 192.168.122   # the NAT rule`,note:"The gap between capacity and allocation in vol-list is your thin-provisioning risk: if every VM filled its disk, would the pool hold it?"},
 {t:"Bridge a VM onto the LAN (NetworkManager)",src:`sudo nmcli connection add type bridge ifname br0 con-name br0 ipv4.method auto
sudo nmcli connection add type bridge-slave ifname enp3s0 master br0
sudo nmcli connection up br0          # the host's IP moves to br0; do this from the console, not over SSH
virsh attach-interface web1 bridge br0 --model virtio --persistent
virsh domifaddr web1 --source arp`,note:"Moving the host's IP to a bridge drops its network briefly. On a remote server, do it from an out-of-band console (lap A13) or with a scheduled rollback."}],
 breaks:[
 ["VM reachable from host, not from LAN","VM is on the NAT network","Attach to a bridge, or add a port forward on the host"],
 ["Host lost network after creating bridge","Host IP still on the physical NIC, or bridge not up","Console access; move IP config to br0; check <code>nmcli connection show</code>"],
 ["All VMs paused at once","Thin storage pool ran out of space","<code>virsh pool-info</code>, <code>df -h</code>; free space, then <code>virsh resume</code>; alert on pool usage"],
 ["Bridged VM gets no DHCP lease","Wi-Fi NICs can't be bridged normally; or switch port security limits MACs","Use a wired NIC; check the switch's MAC limits; capture DHCP with tcpdump on br0"]],
 prod:`<p>Production clusters use VLAN-aware bridges or Open vSwitch, a dedicated storage network, and shared storage (Ceph in Proxmox clusters, SANs in VMware shops) so that any host can run any VM. Separate networks for management, storage, migration and VM traffic are standard. Thin provisioning is used everywhere and monitored closely.</p>`,
 apply:`<p>Draw the lab's network and storage: each VM, its NIC, the bridge or NAT network, the host's physical NIC, and the storage pool with capacity vs allocation. Mark which VMs could move to another host without copying disks.</p>`,
 quiz:[{q:"A VM on libvirt's default network can reach the internet but nobody can reach it. Why?",o:["Firewall in the VM","The default network is NAT: outbound only, through the host","DNS","It has no IP"],a:1,w:"NAT hides VMs behind the host; use a bridge or port forward for inbound access."},
  {q:"What does shared storage enable?",o:["Faster CPUs","Moving or restarting VMs on another host without copying disks","Free licences","Snapshots"],a:1,w:"All hosts see the disk, so only memory and state need to move."},
  {q:"Every VM on a host paused at once and the pool shows 100% allocated. Cause?",o:["CPU overcommit","Thin-provisioned storage ran out of real space","Network loop","Expired licence"],a:1,w:"When the backing storage fills, QEMU pauses guests to avoid corrupting writes."}],
 watch:"libvirt networking nat vs bridge storage pools explained"},

{id:"a12c4",hat:"p",t:"Move a VM between hosts: live migration and recovery",
 pred:"A host needs a firmware update and reboot. Its 10 VMs must stay up. What has to be true for that to be possible?",
 basics:`<p><b>Live migration</b> moves a running VM from one host to another with only a brief pause, so you can patch or repair a host without downtime. <b>Cold migration</b> moves a stopped VM. When a host dies unexpectedly, <b>high availability (HA)</b> restarts its VMs on other hosts (that is a restart, not a live move).</p>`,
 why:`<p>Hosts need patching, firmware and hardware replacement (laps A13 to A15). Without migration, each of those means downtime for every VM on the host. With it, a host is "evacuated" during the day and nobody notices. Interviewers often ask how you'd patch a hypervisor without an outage.</p>`,
 how:`<p><b>Live migration, step by step:</b> the destination starts an empty VM; memory pages are copied over the network while the VM keeps running; pages the guest changes ("dirty") are copied again in rounds; when the remaining dirty set is small, the VM pauses for milliseconds to a second, the last pages and CPU state move, and the VM resumes on the destination.</p>
<p><b>Requirements:</b> compatible CPUs (or a common CPU model in the VM definition), the same networks (bridge names) on both hosts, access to the disks (shared storage, or copy them with <code>--copy-storage-all</code>, much slower), and a fast migration network. A 16 GB VM over 10 Gbit/s needs roughly 13 seconds of copying at best; over 1 Gbit/s, over two minutes, and a VM writing memory faster than the link can't converge.</p>
<p><b>Maintenance pattern:</b> put the host in maintenance mode (no new VMs), migrate everything off, patch and reboot, verify, bring it back, repeat for the next host. Cluster capacity must allow one host to be empty (N+1).</p>
<p><b>Cold move or recovery:</b> copy the disk image and the VM definition (<code>virsh dumpxml</code>), define it on the new host, start it. This also restores a VM from backup onto a different host.</p>`,
 code:[{t:"Live migrate with libvirt",src:`# Both hosts reachable by SSH as a user allowed to manage libvirt
virsh migrate --live --persistent --undefinesource --verbose web1 qemu+ssh://kvm2/system
# Without shared storage, copy disks during the move (slower):
virsh migrate --live --persistent --undefinesource --copy-storage-all --verbose web1 qemu+ssh://kvm2/system
virsh -c qemu+ssh://kvm2/system list          # web1 now runs on kvm2
virsh domjobinfo web1                          # during a migration: data remaining, dirty rate`,note:"Keep a ping running to the VM during the migration and count lost replies. That's your measured downtime."},
 {t:"Cold move or restore onto another host",src:`virsh dumpxml web1 > web1.xml                         # the VM definition
virsh shutdown web1
rsync -aS --progress /var/lib/libvirt/images/web1.qcow2 kvm2:/var/lib/libvirt/images/   # -S keeps it sparse
scp web1.xml kvm2:
ssh kvm2 'virsh define web1.xml && virsh start web1'
# if the disk has a backing file, copy the base image too (qemu-img info --backing-chain)`,note:"The XML references disk paths, bridge names and CPU models. If any differ on the new host, edit the XML before defining."}],
 breaks:[
 ["Migration fails: CPU incompatible","Hosts have different CPU generations and the VM uses host-passthrough","Use a common named CPU model in the VM definition (e.g. a baseline from <code>virsh cpu-baseline</code>)"],
 ["Migration never completes","VM dirties memory faster than the link copies it","<code>virsh domjobinfo</code>; use a faster migration network, allow post-copy or auto-converge, or migrate at a quieter time"],
 ["VM moved but has no network","Bridge name or network missing on destination","Same bridge names on all hosts; <code>virsh domiflist</code>"],
 ["Cold-moved VM won't boot: disk not found","XML points to a path or backing file not present","<code>qemu-img info --backing-chain</code>; copy the base; fix paths in XML"]],
 prod:`<p>vSphere vMotion, Hyper-V Live Migration and Proxmox's migrate command do the same thing with a GUI and cluster checks. Teams patch hypervisors host by host with this pattern, keep N+1 capacity, use a dedicated migration network, and test HA by actually pulling a host's power in a maintenance window. In the cloud, the provider does live migration for you during its own maintenance, and you see it only as a notice.</p>`,
 apply:`<p>In the lab, live-migrate a VM while pinging it every 0.2 s and running a small write load inside it. Report the migration time, the number of lost pings, and how the time changes when you add --copy-storage-all.</p>`,
 quiz:[{q:"What makes a live migration finish?",o:["The VM is shut down","Dirty memory shrinks enough to copy the rest during a very short pause","The disk is deleted","DNS updates"],a:1,w:"Pre-copy rounds shrink the remaining dirty pages; then a brief stop-and-copy completes it."},
  {q:"A VM uses host-passthrough CPU mode and migration to an older host fails. Fix?",o:["Add RAM","Use a common CPU model both hosts support","Disable networking","Use a bigger disk"],a:1,w:"The destination must offer every CPU feature the guest sees."},
  {q:"Why keep N+1 capacity in a VM cluster?",o:["For licences","So one host can be emptied for maintenance or fail without losing VMs","For faster disks","To use more power"],a:1,w:"The remaining hosts must absorb the VMs of one missing host."}],
 watch:"kvm live migration explained virsh migrate pre-copy"}
],
lab:{t:"Two hypervisors: build, snapshot, break, migrate",where:"~/pitstop-labs/sys/a12",
 pred:"Before starting: estimate how long a live migration of a 1 GB VM takes over the lab's virtual network, and how many pings you'll lose. Write the number down.",
 setupNote:`<p>Vagrant brings up two Debian VMs, <b>kvm1</b> and <b>kvm2</b> (4 GB RAM, 2 vCPU each), with <b>nested virtualisation</b>, libvirt and QEMU installed, a bridge <code>br-lab</code> on a shared private network, SSH keys exchanged so libvirt can migrate between them, and a small Debian cloud image in kvm1's default pool. Your host must support nested virtualisation (Linux with KVM: check <code>/sys/module/kvm_intel/parameters/nested</code> or <code>kvm_amd</code>). Needs about 10 GB RAM and 20 GB disk. No shared storage, so migrations copy disks. On a Linux host without Vagrant, you can instead use your own libvirt plus a second machine.</p>`,
 setup:`cd ~/pitstop-labs/sys/a12 && ./up.sh`,
 steps:[
 {s:"On kvm1 (vagrant ssh kvm1): run virt-host-validate, then create guest 'web1' (1 vCPU, 1 GB, virtio disk and NIC, on br-lab) from the cloud image with an overlay disk. Install nginx inside it.",ok:"virsh list shows web1 running; curl from kvm2 to web1's address returns the nginx page.",h:["Card 1's virt-install command; change --network to bridge=br-lab.","cloud-init can install nginx: --cloud-init user-data=... or SSH in and apt install."]},
 {s:"Take a quiesced disk-only snapshot 'pre-change', then break web1 (delete /etc/nginx). Roll back to the snapshot and prove nginx works again. Then commit or delete the snapshot so no chain remains.",ok:"After rollback, curl works; virsh snapshot-list web1 is empty and qemu-img info shows no extra overlay.",h:["Install qemu-guest-agent in web1 for --quiesce.","Reverting external snapshots in libvirt can be awkward: shut down, point the disk back at the base file, or use an internal snapshot for this step."]},
 {s:"Fill the default pool: create a thin 20 GB disk on a pool backed by a small (2 GB) loop-file filesystem the lab provides at /srv/smallpool, attach it to web1 and write to it until the pool fills. Observe and record what happens to web1, then recover.",ok:"virsh list shows web1 paused when the pool filled; after freeing space and virsh resume, it runs; your note quotes the log line.",h:["Inside web1: <code>dd if=/dev/zero of=/mnt/fill bs=1M</code> on the new disk.","<code>virsh domblkerror web1</code> shows the reason."]},
 {s:"Live-migrate web1 to kvm2 with --copy-storage-all while pinging it every 0.2 s from kvm2. Record migration time and lost pings, then migrate back.",ok:"web1 runs on kvm2 then back on kvm1; you report measured time and lost pings next to your prediction.",h:["<code>ping -i 0.2 IP | ts</code> or just count 'no answer' lines.","Watch <code>virsh domjobinfo web1</code> during the move."]},
 {s:"Cold-move a second VM 'db1' to kvm2 using dumpxml and rsync, including its backing image. Then run ./check.sh.",ok:"db1 is defined and running on kvm2, not defined on kvm1, and ./check.sh passes every step.",h:["Copy the base image before the overlay.","Edit the XML if disk paths differ."]}
 ],
 accept:["A capacity plan for the apply task in card 1.","A snapshot policy and the detection loop script in your portfolio repo.","Migration measurements (time, lost pings) with your prediction and an explanation of the difference."],
 stretch:"Install Proxmox VE in two nested VMs instead, form a cluster, and repeat the migration from the web UI. Compare what Proxmox checks for you before migrating.",
 done:"Paste your migration numbers, the paused-VM evidence and the check.sh output."},
boss:["Explain how KVM, QEMU and libvirt fit together, and what vCPU and memory overcommit cost.","Explain why snapshots are not backups, using copy-on-write and the ESXiArgs case.","Walk through patching a three-host cluster with no VM downtime: requirements, steps and what could stop a migration."]
});
