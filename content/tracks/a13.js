/* Lap: Server hardware (a13). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a13",track:"sys",name:"Server hardware",
goal:"Work on real servers: read POST and beep codes, set BIOS/UEFI options deliberately, replace a disk in a RAID set safely, and manage a machine remotely through its BMC (IPMI, iDRAC, iLO, Redfish).",
res:[["DMTF Redfish standard","https://www.dmtf.org/standards/redfish"],["ipmitool (project and docs)","https://github.com/ipmitool/ipmitool"],["OpenStack sushy-tools (Redfish emulator)","https://docs.openstack.org/sushy-tools/latest/"],["Arch Wiki: UEFI","https://wiki.archlinux.org/title/Unified_Extensible_Firmware_Interface"],["Arch Wiki: RAID (mdadm)","https://wiki.archlinux.org/title/RAID"],["Linux kernel docs: md (software RAID)","https://docs.kernel.org/admin-guide/md.html"],["Videos: iDRAC and iLO basics","https://www.youtube.com/results?search_query=idrac+ilo+ipmi+basics+server+remote+management"]],
work:"With your lead's OK, ask to shadow a data-centre or IT colleague during one hardware task (a disk swap, a server install, a firmware update). Before it, write down the steps you expect; afterwards, compare with what they actually did. Touch nothing yourself unless invited.",
cards:[
{id:"a13c1",hat:"p",t:"Power on to OS: POST, firmware and boot",
 pred:"A server powers on, fans roar, but nothing appears on screen and it beeps in a pattern. What are the first three things you check, in order?",
 basics:`<p>When a computer powers on, its <b>firmware</b> (BIOS, or today <b>UEFI</b>) runs <b>POST</b> (power-on self-test): it checks the CPU, memory and key devices, then finds a boot device and hands over to the bootloader (GRUB, Windows Boot Manager). Failures before the OS loads are reported by <b>beep codes</b>, LED or LCD codes, or POST codes on a small display, because there is no OS to log anything yet.</p>`,
 why:`<p>Data-centre technicians and junior sysadmins are the people called when a server won't come up. Reading the code instead of guessing saves hours: a memory error code means reseat or swap DIMMs, not reinstall the OS. Vendors document their codes, and the server's BMC usually logs the same event in plain text.</p>
<p><b>A generic scenario (not a specific incident):</b> after a memory upgrade a server beeps and shows nothing. The BMC's system event log says "Memory configuration error: DIMM A3". The new module was in the wrong slot for the CPU's channel layout. Moving it per the vendor's population guide fixed it in five minutes.</p>`,
 how:`<p><b>Boot sequence:</b> power supply good signal → CPU starts firmware → memory training and POST (seconds to minutes on servers with lots of RAM) → option ROMs (RAID controller, NICs) → boot device from the boot order → bootloader → kernel.</p>
<p><b>UEFI vs legacy BIOS:</b> UEFI boots from an EFI System Partition (FAT32, <code>/boot/efi</code>) using boot entries stored in NVRAM; it supports GPT disks over 2 TB and <b>Secure Boot</b> (only signed bootloaders and kernels run). Legacy BIOS reads the first sector (MBR). A disk installed in one mode won't boot in the other.</p>
<p><b>BIOS/UEFI settings worth knowing:</b> boot order and mode; Secure Boot; virtualisation (VT-x/AMD-V, VT-d/IOMMU); power profile (performance vs power saving, which affects latency); memory mode; SATA mode (AHCI vs RAID); TPM; and a setup password. Record settings before changing them, and change one at a time.</p>
<p><b>Order of checks for no-POST:</b> power (PSU LEDs, both feeds), the BMC event log, the code on the display or beep pattern against the vendor's table, then minimum configuration: one CPU, one DIMM, no add-in cards, and add parts back one at a time.</p>`,
 code:[{t:"From a running Linux system: firmware, boot mode and entries",src:`[ -d /sys/firmware/efi ] && echo UEFI || echo "Legacy BIOS"
mokutil --sb-state                       # Secure Boot enabled?
sudo efibootmgr -v                       # UEFI boot entries and order
sudo dmidecode -t bios -t system | grep -E 'Vendor|Version|Release Date|Manufacturer|Product|Serial'
sudo dmidecode -t memory | grep -E 'Locator|Size|Speed|Part Number' | grep -v 'No Module'
journalctl -b -k | grep -iE 'mce|edac|dmar|firmware bug' | head`,note:"dmidecode reads the firmware's own hardware table: serial numbers, BIOS version and which DIMM is in which slot. Asset management and support calls start here."},
 {t:"Fix a broken boot entry (UEFI)",src:`sudo efibootmgr                           # list: Boot0001* debian, BootOrder: ...
sudo efibootmgr -o 0001,0002              # change order
sudo efibootmgr -c -d /dev/sda -p 1 -L debian -l '\\EFI\\debian\\shimx64.efi'   # recreate an entry
sudo grub-install --target=x86_64-efi --efi-directory=/boot/efi && sudo update-grub   # from a rescue boot, chrooted`,note:"After a motherboard replacement the NVRAM boot entries are often gone even though the disk is fine. Recreating the entry is the fix, not reinstalling."}],
 breaks:[
 ["No video, beep pattern","Memory, CPU or GPU failure detected by POST","Vendor beep/POST code table; BMC event log; reseat DIMMs; minimum configuration"],
 ["'No bootable device' after board replacement","UEFI boot entries lived in the old board's NVRAM","Boot a rescue USB, recreate with efibootmgr or reinstall GRUB to the ESP"],
 ["Boots from installer USB but not disk","Boot mode mismatch (installed UEFI, firmware set to legacy, or the reverse)","<code>/sys/firmware/efi</code> check from rescue; match the firmware mode to the install"],
 ["Very long POST after adding RAM","Memory training on large or new configurations","Expected the first time; check the BMC log for memory errors if it repeats"],
 ["Kernel won't load after enabling Secure Boot","Unsigned kernel module or bootloader","<code>mokutil --sb-state</code>; use signed shim/kernel; enrol a key for custom modules"]],
 prod:`<p>Data-centre teams keep firmware settings as a standard per server model and apply them with vendor tools (Dell's racadm and server configuration profiles, HPE's iLO RESTful interface, Lenovo XClarity) or Redfish scripts, so 100 servers are identical. Changes and firmware updates go through change control. Spare parts, serial numbers and warranty status live in an asset system, because a support call needs the service tag first.</p>`,
 apply:`<p>Run the first code block on your own machine (or a lab VM) and write a one-page "server passport": vendor, model, serial, BIOS version and date, boot mode, Secure Boot state, every DIMM slot and its module, and the boot order.</p>`,
 quiz:[{q:"A server beeps and shows nothing on screen. Where is the most useful plain-text clue?",o:["/var/log/syslog","The BMC's system event log (SEL)","The application log","DNS"],a:1,w:"The OS never started; the BMC records hardware events independently."},
  {q:"After replacing a motherboard, the server says 'no bootable device' but the disks are fine. Likely fix?",o:["Reinstall the OS","Recreate the UEFI boot entry (efibootmgr) or reinstall GRUB to the ESP","Replace the disks","Change DNS"],a:1,w:"UEFI boot entries are stored in the board's NVRAM, which was replaced."},
  {q:"What does Secure Boot do?",o:["Encrypts the disk","Allows only signed bootloaders and kernels to run","Speeds up POST","Sets a BIOS password"],a:1,w:"It verifies signatures in the boot chain against trusted keys."}],
 watch:"server post codes uefi boot process secure boot explained"},

{id:"a13c2",hat:"s",t:"Out-of-band management: BMC, IPMI, iDRAC, iLO, Redfish",
 pred:"A server in another city has frozen and doesn't answer SSH. Nobody is on site. How can you see its screen and power-cycle it?",
 basics:`<p>Servers have a small separate computer on the motherboard called the <b>BMC</b> (baseboard management controller). It has its own network port and stays on whenever the server has power, even if the OS has crashed or the server is "off". Through it you can power on, off or reset the server, see the screen (virtual console), mount an ISO, read sensors and hardware logs. Vendors brand it: Dell <b>iDRAC</b>, HPE <b>iLO</b>, Lenovo <b>XClarity Controller</b>, Supermicro IPMI. The standard protocols are <b>IPMI</b> (old) and <b>Redfish</b> (modern REST API).</p>`,
 why:`<p>Out-of-band access is what lets one admin run hundreds of servers in a data centre they rarely visit: reinstall an OS, fix a boot problem or power-cycle a hung machine from home.</p>
<p>It is also one of the most dangerous interfaces in the building, because it controls the machine below the OS. <b>A real case:</b> in December 2021 the Iranian security firm Amnpardaz reported malware it named <b>iLOBleed</b>, hidden in HPE iLO firmware, that had been used to wipe servers' disks; it survived OS reinstalls because it lived in the BMC. In 2023 the US NSA and CISA published guidance on hardening BMCs: isolate them on a management network, change default credentials, and update their firmware.</p>`,
 how:`<p><b>What a BMC offers:</b> power control; virtual console (HTML5 KVM); virtual media (mount an ISO over the network to install an OS); sensor readings (temperatures, fan speeds, voltages, PSU status); the <b>System Event Log (SEL)</b>; serial-over-LAN; firmware updates; hardware inventory.</p>
<p><b>IPMI</b> (UDP 623): <code>ipmitool</code> talks to any IPMI BMC. IPMI 2.0 has known design weaknesses (for example, the RAKP handshake lets an attacker retrieve a password hash to crack offline), so it should be disabled or confined to an isolated network.</p>
<p><b>Redfish</b>: HTTPS + JSON, defined by the DMTF. Resources such as <code>/redfish/v1/Systems/1</code> describe the server; POST actions reset it. Scriptable with curl or Python, and supported by iDRAC 9, iLO 5/6, XCC and others.</p>
<p><b>Hardening checklist:</b> dedicated management VLAN reachable only from admin hosts or a jump box; unique strong passwords (never vendor defaults such as Supermicro's old ADMIN/ADMIN); disable IPMI-over-LAN if Redfish is used; current firmware; directory/LDAP login with MFA where supported; send BMC logs to central logging.</p>`,
 code:[{t:"ipmitool against a BMC (lab simulator or your own kit)",src:`H=172.31.0.10; U=admin; P='lab-password'
ipmitool -I lanplus -H $H -U $U -P "$P" chassis status          # power state, last power event
ipmitool -I lanplus -H $H -U $U -P "$P" sdr elist                # all sensors with readings
ipmitool -I lanplus -H $H -U $U -P "$P" sel elist | tail          # hardware event log
ipmitool -I lanplus -H $H -U $U -P "$P" chassis power cycle      # hard power cycle
ipmitool -I lanplus -H $H -U $U -P "$P" chassis bootdev pxe       # next boot from network
ipmitool -I lanplus -H $H -U $U -P "$P" sol activate              # serial console (~. to exit)`,note:"Use -E with the IPMI_PASSWORD environment variable instead of -P on shared machines: -P leaves the password in shell history and the process list."},
 {t:"The same through Redfish (curl + jq)",src:`R=https://172.31.0.11:8000; A='admin:lab-password'
curl -sk -u $A $R/redfish/v1/Systems | jq '.Members'
SYS=$(curl -sk -u $A $R/redfish/v1/Systems | jq -r '.Members[0]."@odata.id"')
curl -sk -u $A $R$SYS | jq '{PowerState, Model, SerialNumber, BiosVersion, Status}'
curl -sk -u $A -X POST -H 'Content-Type: application/json' \\
  -d '{"ResetType":"ForceRestart"}' $R$SYS/Actions/ComputerSystem.Reset
curl -sk -u $A $R/redfish/v1/Managers | jq '.Members'          # the BMC itself`,note:"-k skips certificate checks, acceptable only in a lab. Real BMCs should get proper certificates (lap A7) so you can drop -k."}],
 breaks:[
 ["Can't reach the BMC at all","BMC on a different VLAN, dedicated vs shared port setting, or no IP configured","Check the switch port and VLAN; on the server, <code>ipmitool lan print 1</code> from the OS shows the BMC's IP settings"],
 ["Virtual console blank or won't launch","Old BMC firmware with Java-based console, or browser blocks it","Update BMC firmware (HTML5 console); use serial-over-LAN as a fallback"],
 ["BMC unresponsive while the server runs","BMC hung","<code>ipmitool mc reset cold</code> from the OS or network; it doesn't affect the running host"],
 ["BMC found on the internet in a scan","Management port exposed","Move to an isolated VLAN immediately, rotate credentials, update firmware, check the SEL and logs for logins"]],
 prod:`<p>Fleets of servers are managed through vendor consoles (Dell OpenManage Enterprise, HPE OneView, Lenovo XClarity) or Redfish automation, with BMCs on a separate out-of-band network, often reached through a dedicated firewall and jump host. Provisioning systems (MAAS, Foreman, Ironic in OpenStack) use IPMI or Redfish to power-cycle machines and boot installers automatically. BMC firmware is patched like any other system.</p>`,
 apply:`<p>In the lab, write a script <code>oob.sh</code> that, given a BMC address, prints power state, model, serial, BIOS version and the last five SEL entries, using Redfish if available and ipmitool otherwise. Unreachable BMCs must produce a clear error.</p>`,
 quiz:[{q:"Why can a BMC power-cycle a server whose OS has frozen?",o:["It uses SSH","It is a separate controller with its own power and network, independent of the OS","It reboots the network switch","It sends Ctrl+Alt+Del over RDP"],a:1,w:"The BMC runs on standby power and controls the board directly."},
  {q:"What is the main security rule for BMC interfaces?",o:["Expose them on HTTPS only","Keep them on an isolated management network, with unique passwords and current firmware","Use IPMI instead of Redfish","Disable logging"],a:1,w:"BMCs control the machine below the OS, so isolation, credentials and patching matter most."},
  {q:"Which is the modern, REST-based standard for server management?",o:["SNMP v1","IPMI 1.5","Redfish","Telnet"],a:2,w:"Redfish (DMTF) uses HTTPS and JSON; IPMI is the older binary protocol."}],
 watch:"idrac ilo bmc ipmi redfish explained out of band management"},

{id:"a13c3",hat:"p",t:"Hardware RAID: replace a failed disk safely",
 pred:"A RAID 5 array of four disks reports one disk failed. You pull a disk, and the whole array goes offline. What went wrong?",
 basics:`<p><b>RAID</b> combines several disks so a failure doesn't lose data (except RAID 0). <b>Hardware RAID</b> uses a controller card (Dell PERC, HPE Smart Array, Broadcom MegaRAID) with its own processor and often a battery- or flash-backed cache; the OS sees one virtual disk. Software RAID (Linux mdadm, from lap A3) does the same in the OS. Both have the same rule: replace only the failed disk, and only after you're sure which one it is.</p>`,
 why:`<p>Disk replacement is one of the most common data-centre tasks, and one of the easiest ways to destroy data: pulling the wrong disk from a degraded array turns one failure into two. Technicians are trained to identify the disk three ways before touching it.</p>
<p><b>A generic scenario (not a specific incident):</b> a technician is told "disk 2 failed". The controller numbers bays from 0; the label on the chassis numbers them from 1. They pull the healthy disk in bay 2, the degraded RAID 5 loses a second member and goes offline. Recovery needs the vendor's help or a restore from backup. Blinking the bay LED from the controller would have prevented it.</p>`,
 how:`<p><b>Levels:</b> RAID 1 (mirror, survives 1 failure); RAID 5 (striped with parity, survives 1, slow rebuilds on large disks); RAID 6 (two parity blocks, survives 2, preferred for large disks); RAID 10 (striped mirrors, fast, survives one per mirror pair).</p>
<p><b>Rebuild risk:</b> during a rebuild every remaining disk is read in full. A 16 TB disk at around 150 MB/s takes more than a day to rebuild, under load longer. A second failure or an unreadable sector during that time can lose a RAID 5 array. That's why large arrays use RAID 6 or RAID 10, and why RAID is never a backup.</p>
<p><b>Safe replacement procedure:</b> (1) confirm the failed disk in the controller tool: slot, serial number, state; (2) check backups are current; (3) light the bay's locate LED from the controller or BMC; (4) match the serial on the physical disk label if visible; (5) hot-swap only if the chassis supports it; (6) insert a disk of equal or larger size and the same type; (7) confirm the rebuild started (some controllers need the new disk assigned as a hot spare or the array told to rebuild); (8) monitor until it completes; (9) close the ticket with old and new serials.</p>
<p><b>Hot spares</b> start rebuilding automatically when a member fails, shrinking the window of risk.</p>`,
 code:[{t:"Controller tools (vendor CLIs, names vary by model)",src:`# Broadcom/LSI MegaRAID and Dell PERC (storcli / perccli use the same syntax)
storcli64 /c0 show                         # controller, virtual drives, physical drives summary
storcli64 /c0 /eall /sall show all | grep -E 'Slot|State|SN|Media Error|Predictive'
storcli64 /c0 /e32 /s2 start locate        # blink bay LED of enclosure 32 slot 2
storcli64 /c0 /e32 /s2 show rebuild        # rebuild progress after replacement
# HPE Smart Array
ssacli ctrl all show config
ssacli ctrl slot=0 pd all show status
ssacli ctrl slot=0 pd 1I:1:3 modify led=on`,note:"Always read the serial number from the tool and match it to the physical disk. Slot numbering differs between controller, chassis label and BMC on some models."},
 {t:"Practise the same procedure with software RAID on loop devices",src:`for i in 0 1 2 3; do truncate -s 512M /tmp/d$i.img; done
L=$(for i in 0 1 2 3; do sudo losetup -f --show /tmp/d$i.img; done)
sudo mdadm --create /dev/md0 --level=5 --raid-devices=3 --spare-devices=0 $(echo $L | cut -d' ' -f1-3)
cat /proc/mdstat; sudo mdadm --detail /dev/md0
sudo mdadm /dev/md0 --fail $(echo $L | cut -d' ' -f2)      # simulate a failure
sudo mdadm /dev/md0 --remove $(echo $L | cut -d' ' -f2)
sudo mdadm /dev/md0 --add $(echo $L | cut -d' ' -f4)       # "insert" the replacement
watch cat /proc/mdstat                                       # rebuild progress`,note:"Loop devices let you practise fail, remove, add and rebuild without real disks. The steps and the 'which disk is it?' discipline are the same as on a hardware controller."}],
 breaks:[
 ["Array offline after pulling a disk","Wrong disk pulled from an already degraded array","Re-insert the pulled healthy disk immediately; controller may import it; then follow the procedure. Prevent with locate LED and serial match"],
 ["New disk inserted, no rebuild","Controller sees it as foreign or unconfigured","Clear foreign config or assign as hot spare in the controller tool; check size and type match"],
 ["Rebuild very slow","Rebuild rate set low to protect performance, or heavy load","Controller rebuild rate setting; schedule load away; monitor"],
 ["Second disk fails during rebuild","Rebuild stress on old disks from the same batch","Restore from backup; use RAID 6 and hot spares for large arrays; replace disks before they're all the same age"]],
 prod:`<p>Data centres run disk swaps from tickets that include the server, bay, serial number and the locate-LED step, and most vendors ship a replacement disk under warranty within hours or days. Monitoring watches controller and disk status through the BMC, SNMP or vendor agents. Many modern servers and cloud-style setups skip hardware RAID and use software layers (ZFS, Ceph, mdadm) that give more visibility, but the replacement discipline is the same.</p>`,
 apply:`<p>Write a disk replacement runbook for a hardware RAID server: pre-checks, identification (three ways), physical steps, rebuild verification, ticket close-out. Then follow it exactly on the loop-device RAID 5 in the lab.</p>`,
 quiz:[{q:"RAID 5 with one failed disk. What does pulling a second, healthy disk do?",o:["Nothing","Takes the array offline: RAID 5 survives only one failure","Starts a rebuild","Converts to RAID 0"],a:1,w:"RAID 5 has one parity block per stripe; two missing disks means data can't be reconstructed."},
  {q:"Why is RAID 6 preferred over RAID 5 for large disks?",o:["Faster writes","It survives a second failure or read error during the long rebuild","Uses fewer disks","Needs no controller"],a:1,w:"Large disks mean long rebuilds; RAID 6 keeps redundancy during them."},
  {q:"Best way to be sure you're pulling the right disk?",o:["Count bays from the left","Blink the locate LED from the controller and match the serial number","Pull the one that's warmest","Ask the user"],a:1,w:"The controller and the disk's serial are authoritative; bay numbering can differ."}],
 watch:"replace failed disk hardware raid perc storcli locate led rebuild"},

{id:"a13c4",hat:"p",t:"Parts, firmware and a safe hardware change",
 pred:"A vendor releases a BIOS update that fixes a security flaw. You run 20 identical servers. How do you roll it out, and what is your plan if a server doesn't come back?",
 basics:`<p>Server parts are standard and modular: CPUs, memory modules (DIMMs, usually registered ECC on servers), disks, PSUs (often two, for redundancy), fans, network and RAID cards. Each part and the board have <b>firmware</b> (BIOS/UEFI, BMC, RAID controller, NIC, disk) that vendors update to fix bugs and security flaws. A safe hardware change follows the same rules as a software change: plan, one at a time, verify, roll back.</p>`,
 why:`<p>Firmware updates fix real problems: CPU microcode for speculative-execution flaws (Spectre and Meltdown in 2018 needed both OS and microcode updates), disk firmware bugs that cause drives to fail at a fixed power-on hour (lap A14), NIC firmware that hangs links. They also carry risk: an interrupted BIOS flash can leave a board unbootable. Vendors provide recovery paths, and admins plan for them.</p>`,
 how:`<p><b>ECC memory:</b> servers use error-correcting memory that fixes single-bit errors and detects double-bit ones. Corrected errors are logged (EDAC on Linux, the BMC SEL); a DIMM with rising corrected errors is replaced before it causes an uncorrectable error and a crash.</p>
<p><b>Redundant PSUs:</b> two PSUs on two separate power feeds (A and B). One failing should raise an alert, not an outage. Test by unplugging one during a maintenance window.</p>
<p><b>Firmware rollout:</b> read the release notes (fixes, known issues, required order: often BMC first, then BIOS, then others); check the update is for the exact model; update one server, reboot, verify (POST, OS boots, services, sensors, SEL clean); then a small batch; then the rest, with VMs migrated off first (lap A12). Keep the previous version available; many BMCs keep a backup firmware image for rollback.</p>
<p><b>Handling parts:</b> ESD strap, power off and unplug unless the part is hot-swap (disks, PSUs, fans usually are; DIMMs and CPUs are not), follow the vendor's memory population guide, record serials of removed and installed parts.</p>`,
 code:[{t:"Inventory firmware and parts from Linux",src:`sudo dmidecode -t bios | grep -E 'Version|Release'            # BIOS version
sudo ipmitool mc info | grep -E 'Firmware Revision|Manufacturer'   # BMC firmware (local, via /dev/ipmi0)
grep -m1 microcode /proc/cpuinfo                                # CPU microcode revision
ethtool -i enp3s0 | grep -E 'driver|firmware-version'           # NIC firmware
sudo smartctl -i /dev/sda | grep -E 'Model|Serial|Firmware'     # disk firmware
sudo edac-util -v 2>/dev/null || grep . /sys/devices/system/edac/mc/mc*/ce_count   # corrected memory errors
sudo ipmitool sdr type 'Power Supply'                           # PSU status`,note:"Save this output per server before and after a firmware rollout. The diff is your evidence that the update applied."},
 {t:"Firmware updates on Linux with fwupd (where the vendor supports LVFS)",src:`fwupdmgr get-devices          # devices fwupd can update
fwupdmgr refresh              # fetch metadata from LVFS
fwupdmgr get-updates          # what's available
sudo fwupdmgr update          # apply (often needs a reboot)
fwupdmgr get-history          # what was applied and when`,note:"Many desktops and some servers are on LVFS. Enterprise servers more often use vendor tools (Dell DSU, HPE SPP) or update through the BMC's Redfish UpdateService."}],
 breaks:[
 ["Server won't POST after a BIOS update","Interrupted or incompatible flash","Vendor recovery: BIOS recovery jumper, dual-BIOS or BMC-based recovery; this is why you update one server first"],
 ["Rising corrected memory errors on one DIMM","DIMM degrading","EDAC counts or SEL entries name the slot; schedule a replacement before an uncorrectable error"],
 ["Alert: PSU redundancy lost","One PSU failed or its feed is down","<code>ipmitool sdr type 'Power Supply'</code>; check the feed and cable; swap the hot-swap PSU"],
 ["New DIMMs not all detected","Wrong slots for the CPU's channels, or mixed types","Vendor population guide; <code>dmidecode -t memory</code>; all modules same type and speed"]],
 prod:`<p>Teams keep a firmware baseline per server model, update quarterly or when a security advisory requires it, use vendor bundles (Dell Repository Manager, HPE Service Pack for ProLiant, Lenovo XClarity), and track parts and warranty in an asset system. CPU microcode is usually delivered through the OS package manager (intel-microcode, amd64-microcode) as well as BIOS updates. Every hardware change has a ticket with serials, so the next person knows the machine's history.</p>`,
 apply:`<p>Write a firmware rollout plan for 20 identical servers: pre-checks, order of components, pilot, batches, verification checklist per server, rollback/recovery, and how you'd record what was done.</p>`,
 quiz:[{q:"Why update one server before the rest?",o:["Licences","A bad firmware or failed flash affects one machine, not the fleet, and you learn the steps","It is faster overall","Vendors require it"],a:1,w:"A pilot limits damage and reveals problems before the wide rollout."},
  {q:"EDAC shows a steadily rising corrected-error count on DIMM B2. What should you do?",o:["Ignore it, ECC corrected it","Schedule a replacement of that DIMM before it causes an uncorrectable error","Disable ECC","Update DNS"],a:1,w:"Rising corrected errors predict failure; replace in a planned window."},
  {q:"Which parts are usually hot-swappable in a rack server?",o:["CPUs and DIMMs","Disks, PSUs and fans","The motherboard","The BIOS chip"],a:1,w:"Disks, PSUs and fans are designed for hot-swap; CPUs and DIMMs need power off."}],
 watch:"server firmware update best practices ecc memory errors redundant power supply"}
],
lab:{t:"Simulated BMCs and a RAID replacement drill",where:"~/pitstop-labs/sys/a13",
 pred:"Before starting: list three ways to identify the failed disk before pulling it, and say which one you trust most and why.",
 setupNote:`<p>Real server hardware is optional for this lab. Docker Compose runs: <b>bmc-ipmi</b> (OpenIPMI's <code>ipmi_sim</code> simulated BMC on UDP 623 at 172.31.0.10, user admin, password in the README), <b>bmc-redfish</b> (OpenStack <code>sushy-emulator</code> with the fake driver, serving Redfish on https://172.31.0.11:8000), and a <b>tools</b> container with ipmitool, curl and jq. The RAID drill uses loop devices and mdadm on your own Linux machine (sudo; up.sh creates the image files under the lab folder, down.sh removes them). If you own an old server or a desktop with a BMC, the README lists extra read-only steps for real kit. About 1 GB RAM.</p>`,
 setup:`cd ~/pitstop-labs/sys/a13 && ./up.sh`,
 steps:[
 {s:"From the tools container, use ipmitool against bmc-ipmi: chassis status, sensor list, SEL. Then power the simulated server off and on, and set the next boot device to PXE.",ok:"Your output shows the power state changing and the boot device set; the SEL shows the events.",h:["<code>docker compose exec tools bash</code>","<code>-I lanplus</code> is needed for IPMI 2.0."]},
 {s:"Do the same through Redfish on bmc-redfish: list systems, read model, power state and BIOS version, and send a ForceRestart. Write oob.sh from card 2 so it works against both BMCs.",ok:"oob.sh prints power state, model and last events for each BMC, and prints a clear error for an unreachable address.",h:["Follow @odata.id links; don't hard-code system IDs.","Test the error path with a wrong IP like 172.31.0.99."]},
 {s:"Security review: list everything wrong with the lab BMCs' setup as if they were real (network exposure, credentials, protocols, certificates) and write the hardening steps.",ok:"A list of at least five findings, each with the fix and why it matters.",h:["Is IPMI-over-LAN needed if Redfish works?","Who can reach UDP 623 and TCP 8000?"]},
 {s:"RAID drill: up.sh created four loop disks and a RAID 5 /dev/md127 from three of them with a filesystem and test data. The checker marks one member as failed. Identify it three ways, remove it, add the spare, and watch the rebuild to completion. Verify the test data checksum.",ok:"mdadm --detail shows clean with 3 active devices; the test data's sha256 matches the original; your runbook shows each step's command and output.",h:["<code>cat /proc/mdstat</code>, <code>mdadm --detail</code>, and <code>mdadm --examine</code> on each member.","The original checksum is in the lab folder's data.sha256."]},
 {s:"Write the disk replacement and firmware rollout runbooks (cards 3 and 4) into the lab's work/ folder, then run ./check.sh.",ok:"./check.sh passes every step: BMC actions seen, oob.sh present and working, array clean, data intact, runbooks present.",h:["The checker only checks that the runbooks exist and mention identification and rollback; a person reviews the content."]}
 ],
 accept:["oob.sh in your portfolio repo, working against IPMI and Redfish.","A disk replacement runbook and a firmware rollout runbook.","A server passport (card 1 apply) for your own machine."],
 stretch:"If you have access to an old server (second-hand Dell, HPE or Supermicro): with the owner's permission, reset the BMC to a known config, put it on an isolated network, update its firmware, and repeat steps 1 and 2 against real hardware.",
 done:"Paste your oob.sh output for both BMCs, the security findings, and the rebuild evidence with the checksum."},
boss:["Explain what happens from pressing the power button to the kernel starting, and how you'd diagnose a server that beeps and shows nothing.","What is a BMC, what can it do, and how should it be protected? Use the iLOBleed case.","Walk through replacing a failed disk in a hardware RAID 5 server, including how you make sure you pull the right one and what you check afterwards."]
});
