/* Lap: Hardware network faults (a15). Sysadmin track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"a15",track:"sys",name:"Hardware network faults",
goal:"Diagnose a network card that drops or freezes, from the hardware side: link speed and duplex, cable and port, driver and firmware, power saving, and when to stop tuning and replace it.",
res:[["Arch Wiki: Network configuration / Ethernet","https://wiki.archlinux.org/title/Network_configuration/Ethernet"],["ethtool man page","https://man7.org/linux/man-pages/man8/ethtool.8.html"],["Linux kernel docs: interface statistics","https://docs.kernel.org/networking/statistics.html"],["Linux kernel docs: kernel parameters (pcie_aspm and others)","https://docs.kernel.org/admin-guide/kernel-parameters.html"],["tc-netem man page (simulate loss and corruption)","https://man7.org/linux/man-pages/man8/tc-netem.8.html"],["Linux kernel docs: PCI Express ASPM and power management","https://docs.kernel.org/power/pci.html"],["Videos: Ethernet autonegotiation and duplex mismatch","https://www.youtube.com/results?search_query=ethernet+auto+negotiation+duplex+mismatch+explained"]],
work:"With your lead's OK, run the read-only link checks from this lap (ethtool, ip -s link, kernel log) on your own work machine and note its negotiated speed, duplex and error counters. If your team has a network or desk-side support person, ask how they test a suspect cable or wall port.",
cards:[
{id:"a15c1",hat:"p",t:"Speed, duplex, cables and link flaps",
 pred:"A desktop with a gigabit network chip shows '100Mbps/Half' and the link goes down and up every few minutes. Name the three physical things you would test, in order, and what result would clear each one.",
 basics:`<p>When you plug in an Ethernet cable, the network card and the switch or router port <b>auto-negotiate</b>: they agree the fastest <b>speed</b> both support (10, 100, 1000 Mbit/s or more) and the <b>duplex</b>: full (send and receive at the same time) or half (take turns, like a walkie-talkie). A <b>link flap</b> is the link going down and coming back. Cables, connectors and ports are the most common cause of both problems.</p>`,
 why:`<p>Desk-side support, data-centre technicians and sysadmins all meet this. The symptom users report is vague ("the internet is slow", "calls drop"), but the evidence is precise and sits in two places: <code>ethtool</code> and the kernel log.</p>
<p><b>The case for this lap (a real home desktop PC):</b> the onboard Realtek gigabit chip (RTL8168h, Linux driver <code>r8169</code>) froze three times. The kernel log on the day of the last freeze showed the link negotiating only <b>100 Mbit/s, half duplex</b>, and about <b>25 link flaps</b> before the chip stopped responding. A gigabit chip on a gigabit router port should come up at 1000 Mbit/s full duplex. That alone made the cable and the router port suspects, alongside the chip itself. The rest of the case runs through this lap.</p>`,
 how:`<p><b>Why 100 instead of 1000:</b> 10/100 Mbit Ethernet uses 2 of the 4 wire pairs in a cable; gigabit (1000BASE-T) needs <b>all 4</b>. One broken or badly crimped pair, an old Cat5 cable, a damaged connector or a 100 Mbit port makes the link fall back to 100. Many chips also "downshift" to 100 when they see errors at 1000.</p>
<p><b>Why half duplex is a red flag:</b> modern ports are full duplex. Half duplex appears when auto-negotiation fails on one side (for example one end forced to a fixed speed) and the other end falls back to the safe guess: half duplex. A <b>duplex mismatch</b> (one end full, one half) works for small traffic but collapses under load with late collisions, CRC errors and retransmits.</p>
<p><b>Cable categories:</b> Cat5e or better for gigabit up to 100 m; Cat6 for headroom. Flat and very thin patch cables, long runs near power cables, and cheap connectors fail more often.</p>
<p><b>What flaps look like:</b> <code>r8169 ... enp3s0: Link is Down</code> then <code>Link is Up - 100Mbps/Half - flow control off</code>. Count them per hour. A few a month is noise; 25 in a short period is a fault.</p>
<p><b>Error counters:</b> <code>ip -s link</code> (RX/TX errors, dropped); <code>ethtool -S</code> (chip-specific: rx_crc_errors, align_errors, tx collisions). Rising CRC or alignment errors mean corrupted frames on the wire: cable, connector, port or interference.</p>`,
 code:[{t:"Read the link (read-only)",src:`IF=enp3s0
ethtool $IF | grep -E 'Speed|Duplex|Auto-negotiation|Link detected|Advertised link modes|Link partner advertised' -A1
ip -s -s link show $IF                       # RX/TX errors, dropped, carrier changes
cat /sys/class/net/$IF/carrier_changes       # how many times the link went up or down since boot
sudo ethtool -S $IF | grep -iE 'err|crc|align|collis|drop|miss'
# link history across boots, and flaps per hour:
journalctl _TRANSPORT=kernel --since "-7 days" -o short-iso --no-pager | grep -E "$IF: Link is (Up|Down)" | tail -20
journalctl _TRANSPORT=kernel --since "-7 days" -o short-iso --no-pager | grep "$IF: Link is Down" | cut -c1-13 | uniq -c`,note:"'Link partner advertised link modes' shows what the other end (switch or router port) offers. If the partner offers 1000baseT/Full and you still get 100, suspect the cable."},
 {t:"Test by changing one thing at a time",src:`# 1. Known-good cable (Cat5e/Cat6, short), same port: re-check
sudo ethtool -r enp3s0                 # restart auto-negotiation
sleep 5; ethtool enp3s0 | grep -E 'Speed|Duplex'
# 2. Same cable, a different router/switch port
# 3. Same cable and port with a different device (laptop): does it get 1000/Full?
# Never force speed/duplex on one end only. If you must test forcing, do both ends:
# sudo ethtool -s enp3s0 speed 100 duplex full autoneg off    (diagnosis only; undo with autoneg on)
sudo ethtool -s enp3s0 autoneg on`,note:"Forcing one end while the other auto-negotiates is the classic way to create a duplex mismatch. Keep auto-negotiation on both ends unless you control both and have a reason."}],
 breaks:[
 ["Gigabit chip at 100 Mbit/s","Broken pair, bad crimp, Cat5 cable, or 100 Mbit port","Partner advertised modes in <code>ethtool</code>; swap to a known-good Cat5e/Cat6 cable; try another port"],
 ["Half duplex on modern gear","Auto-negotiation failed (one side forced, or bad cable)","<code>ethtool</code> on the host and the switch port status; set both to auto; replace the cable"],
 ["Slow under load, fine for ping","Duplex mismatch: collisions and CRC errors at volume","<code>ethtool -S</code> collision/CRC counters rise during a large download; fix negotiation"],
 ["Link flaps every few minutes","Loose or damaged connector, failing port, power-saving negotiation, or a failing chip","Flaps per hour from the log; swap cable, then port, then test another device on the same cable and port"],
 ["CRC errors rising, link stable","Electrical noise or a marginal cable","Re-route away from power cables; replace with a shielded or better-category cable"]],
 prod:`<p>In offices and data centres, the switch side is checked too: the network team reads the port's speed, duplex, error counters and flap history (<code>show interface</code> on Cisco and similar). Cable testers (from simple continuity testers to certifiers like Fluke's) prove a run. Monitoring alerts on interface errors and carrier changes via SNMP or node_exporter (<code>node_network_carrier_changes_total</code>). A technician's first rule: change one variable at a time and write down each result.</p>`,
 apply:`<p>Run the read-only block on your own machine. Write five lines: negotiated speed and duplex, what the link partner advertises, carrier changes since boot, error counters, and flaps per day for the last week. Say whether anything is suspicious and why.</p>`,
 quiz:[{q:"A gigabit NIC and a gigabit router port negotiate 100 Mbit/s full duplex. Most likely cause?",o:["DNS","A cable or connector problem: gigabit needs all 4 pairs","The browser","The kernel version"],a:1,w:"10/100 uses two pairs; one bad pair forces a fallback to 100."},
  {q:"One end is forced to 100/Full with auto-negotiation off; the other is on auto. What usually happens?",o:["Both run 100/Full","The auto side falls back to half duplex: a duplex mismatch","The link runs at 1000","Nothing connects"],a:1,w:"Without negotiation replies, the auto side assumes half duplex, causing a mismatch."},
  {q:"Which counter points most directly at a bad cable or connector?",o:["TX bytes","CRC (FCS) errors","ARP entries","Uptime"],a:1,w:"CRC errors mean frames were corrupted in transit, typically electrical or cabling faults."}],
 watch:"ethernet autonegotiation duplex mismatch link flapping cable test"},

{id:"a15c2",hat:"p",t:"When the chip itself hangs: watchdog, PCIe reset, detach",
 pred:"The kernel log says 'NETDEV WATCHDOG: transmit queue 0 timed out', then 'Can't reset secondary PCI bus, detach NIC'. In plain words, what happened, and why can no setting in the network manager fix it?",
 basics:`<p>The network card sits on the <b>PCI Express (PCIe)</b> bus and is driven by a kernel <b>driver</b>. The kernel keeps a <b>watchdog</b> on each transmit queue: if the card hasn't sent anything it was given for several seconds, the kernel declares a <b>transmit timeout</b> and asks the driver to reset the chip. If even a reset fails, the driver gives up and <b>detaches</b> the device: as far as Linux is concerned, the card is gone.</p>`,
 why:`<p>This is the moment the problem stops being "the network" and becomes "the hardware or its driver". Network settings, DNS and routes can't help a card the kernel has stopped talking to.</p>
<p><b>The case, continued:</b> each of the three freezes on the home desktop followed the same pattern in the kernel log:</p>
<pre>r8169 0000:03:00.0 enp3s0: NETDEV WATCHDOG: CPU: 0: transmit queue 0 timed out 5433 ms
r8169 0000:03:00.0: not ready 1023ms after bus reset; waiting
r8169 0000:03:00.0: not ready 2047ms after bus reset; waiting
...
r8169 0000:03:00.0: not ready 65535ms after bus reset; giving up
r8169 0000:03:00.0 enp3s0: Can't reset secondary PCI bus, detach NIC</pre>
<p>Read it as a story: the chip stopped sending for over 5 seconds; the kernel reset the PCI bus and waited, doubling the wait each time, for about a minute; the chip never answered; Linux detached it. The desktop environment may still show the cable as "connected" for a while, because that status is stale.</p>`,
 how:`<p><b>Identify the hardware precisely:</b> <code>lspci -nnk</code> gives the vendor:device ID (Realtek RTL8111/8168 family is <code>10ec:8168</code>), the subsystem, and the driver in use. The PCI address (<code>03:00.0</code>) matches the kernel log lines. <code>ethtool -i</code> shows driver and firmware versions.</p>
<p><b>Causes of a transmit hang:</b> a driver bug for that chip revision; chip firmware; PCIe power-state transitions (next card); electrical problems on the board; a chip that is failing. Link problems (card 1) can trigger driver paths that expose bugs, so a bad cable and a hang can be related.</p>
<p><b>Why a reboot may not clear it:</b> the chip can keep standby power while the PC is "off" or rebooting (for Wake-on-LAN). A <b>full power-off</b> (switch off the power supply or unplug for 30 seconds) truly resets it.</p>
<p><b>Driver options on Linux:</b> the in-kernel <code>r8169</code> driver supports the whole Realtek family and improves with each kernel release; Realtek also ships an out-of-tree <code>r8168</code> driver that some users find more stable on particular revisions, at the cost of rebuilding it (often via DKMS) on every kernel update. Trying a newer kernel (for example Ubuntu's HWE kernel) is a cleaner first test.</p>
<p><b>Recover without rebooting (sometimes):</b> unbind and rebind the driver, or remove the device from the PCI bus and rescan. If the chip doesn't answer config-space reads, only a power cycle helps.</p>`,
 code:[{t:"Identify the chip and read its failure history",src:`lspci -nnk -s 03:00.0                  # vendor:device ID, subsystem, driver in use
ethtool -i enp3s0                        # driver, version, firmware-version, bus-info
uname -r                                 # kernel version (driver version follows it)
# every watchdog and detach across the last 30 days, with boot boundaries:
journalctl _TRANSPORT=kernel --since "-30 days" -o short-iso --no-pager | grep -E 'NETDEV WATCHDOG|after bus reset|detach NIC|r8169.*(firmware|rtl_)'
journalctl --list-boots | tail -10       # match freezes to boots
sudo lspci -vv -s 03:00.0 | grep -E 'LnkCap|LnkSta|LnkCtl|DevSta'   # PCIe link width, speed, ASPM state, errors`,note:"LnkSta shows the PCIe link speed and width the chip trained at; DevSta shows error bits (CorrErr, UnsupReq). A chip that keeps dropping off the bus may show errors here before it fails."},
 {t:"Try to recover a detached NIC without a reboot",src:`# 1) rebind the driver (works if the chip still answers)
echo 0000:03:00.0 | sudo tee /sys/bus/pci/drivers/r8169/unbind
echo 0000:03:00.0 | sudo tee /sys/bus/pci/drivers/r8169/bind
# 2) remove from the bus and rescan
echo 1 | sudo tee /sys/bus/pci/devices/0000:03:00.0/remove
echo 1 | sudo tee /sys/bus/pci/rescan
ip -br link; journalctl -k -n 20 --no-pager
# 3) if the device doesn't come back: full power-off (PSU switch or unplug, 30 s)`,note:"If step 2 brings the device back but it hangs again within hours, you have confirmed a recurring hardware or driver fault, not a one-off."}],
 breaks:[
 ["'transmit queue timed out' then link works again","Driver reset the chip successfully","Count occurrences; if repeating, test a newer kernel and power-saving settings (card 3)"],
 ["'Can't reset secondary PCI bus, detach NIC'","Chip stopped answering on the PCIe bus","Full power-off; rescan test; if it repeats, plan a replacement NIC"],
 ["Interface gone after reboot, back after unplugging power","Chip held in a bad state by standby power","Disable Wake-on-LAN if unused; full power-off; repeated events point to hardware"],
 ["Problem started after a kernel update","Driver regression for this chip revision","Boot the previous kernel from GRUB; search the kernel bug tracker for the chip ID; report with logs"],
 ["Desktop says 'connected', nothing works","UI status is stale after the device detached","Trust the kernel log and <code>ip -br link</code>, not the tray icon"]],
 prod:`<p>On servers, NICs are usually Intel, Broadcom, Mellanox/NVIDIA or similar server-class parts with vendor support, and a hang triggers a ticket with the vendor including the kernel log, <code>ethtool -i</code> and firmware versions. Teams pin known-good kernel and firmware combinations, roll updates through a pilot group, and keep spare NICs. Bonding two NICs (active-backup) means one hung card doesn't take the server offline.</p>`,
 apply:`<p>From the lab's sample log (or your own machine), write the failure story in your own words for each event: time, what the kernel did, how long it waited, the outcome, and what the user would have seen at that moment.</p>`,
 quiz:[{q:"What does 'NETDEV WATCHDOG: transmit queue 0 timed out' mean?",o:["DNS timed out","The card didn't send queued packets for several seconds, so the kernel will reset it","The cable is unplugged","The router rebooted"],a:1,w:"The transmit watchdog fires when the hardware stops completing transmissions."},
  {q:"After 'detach NIC', why might a normal reboot not fix it while unplugging power does?",o:["The kernel caches the error","The chip keeps standby power during reboots, so it isn't fully reset","The BIOS saves it","DNS"],a:1,w:"Standby power (for Wake-on-LAN) can keep the chip in its hung state."},
  {q:"Which command shows the driver and firmware version of an interface?",o:["ip route","ethtool -i IF","ping","ss -tlnp"],a:1,w:"ethtool -i reports driver, version, firmware-version and bus-info."}],
 watch:"linux netdev watchdog transmit timeout r8169 realtek pcie reset"},

{id:"a15c3",hat:"p",t:"Power saving: ASPM, EEE and Wake-on-LAN",
 pred:"In the case, the owner added pcie_aspm=off to the kernel command line and the chip still froze. Does that prove power saving was not the cause? What else could still be saving power?",
 basics:`<p>Modern hardware saves power by putting idle parts to sleep. Three features matter for network cards. <b>ASPM</b> (Active State Power Management) lets the PCIe link between the chip and the motherboard enter low-power states (L0s, L1). <b>EEE</b> (Energy-Efficient Ethernet, IEEE 802.3az) lets the Ethernet link itself idle between packets. <b>Wake-on-LAN</b> keeps part of the chip powered when the PC is off so a network packet can wake it. Each can expose bugs in certain chips.</p>`,
 why:`<p>Power-state transitions are a well-known trigger for NIC hangs, and the kernel and drivers contain many "quirks" that disable a feature for a specific chip. A sysadmin should know how to test each one, and how to read a negative result correctly.</p>
<p><b>The case, continued:</b> after the second freeze the owner added <code>pcie_aspm=off</code>. The third freeze still happened. Careful reading of the kernel documentation matters here: <code>pcie_aspm=off</code> means the kernel will <b>not touch</b> ASPM configuration and leaves whatever the firmware (BIOS) set unchanged. So it does not guarantee ASPM is off. The test that settles it is to read the link's actual state (<code>lspci -vv</code>, the <code>LnkCtl: ASPM</code> field). EEE and Wake-on-LAN were also not ruled out. A negative test only rules out what it actually changed.</p>`,
 how:`<p><b>ASPM:</b> check what the link supports (<code>LnkCap: ASPM L0s L1</code>) and what is enabled (<code>LnkCtl: ASPM Disabled</code> or <code>L1 Enabled</code>). Control options: the BIOS setting (often under PCIe or power management); the kernel's global policy (<code>/sys/module/pcie_aspm/parameters/policy</code>: default, performance, powersave); <code>pcie_aspm.policy=performance</code> on the command line; and per device <code>/sys/bus/pci/devices/ADDR/link/l1_aspm</code> on newer kernels. The r8169 driver itself also manages ASPM for some chip versions.</p>
<p><b>EEE:</b> <code>ethtool --show-eee IF</code>; disable with <code>ethtool --set-eee IF eee off</code>. EEE mismatches between a NIC and a switch are a known source of link flaps and short dropouts.</p>
<p><b>Wake-on-LAN and standby:</b> <code>ethtool IF | grep Wake-on</code>; <code>g</code> means magic-packet wake is on. Disable with <code>ethtool -s IF wol d</code> if unused (and in the BIOS), which also removes the standby power path that can keep a hung chip hung.</p>
<p><b>Runtime PM:</b> <code>/sys/bus/pci/devices/ADDR/power/control</code> set to <code>auto</code> lets the kernel suspend the device; <code>on</code> keeps it awake.</p>
<p><b>Make settings persistent:</b> kernel parameters in <code>/etc/default/grub</code> then <code>update-grub</code>; ethtool settings through a small systemd service or udev rule that runs ethtool at boot (NetworkManager supports some ethtool options natively, but not all, so check your version).</p>`,
 code:[{t:"See every power-saving state on the NIC (read-only)",src:`A=0000:03:00.0; IF=enp3s0
sudo lspci -vv -s $A | grep -E 'LnkCap:|LnkCtl:'           # ASPM supported vs actually enabled
cat /sys/module/pcie_aspm/parameters/policy                 # kernel ASPM policy ([default] marked)
cat /proc/cmdline                                           # is pcie_aspm=... set?
ls /sys/bus/pci/devices/$A/link/ 2>/dev/null && grep . /sys/bus/pci/devices/$A/link/*aspm* 2>/dev/null
sudo ethtool --show-eee $IF                                 # Energy-Efficient Ethernet status
ethtool $IF | grep -i wake-on                               # Wake-on-LAN (d = disabled, g = magic packet)
cat /sys/bus/pci/devices/$A/power/control                   # runtime PM: auto or on`,note:"Write down every value before changing anything. That list is your baseline, and the only way to know later what a test really changed."},
 {t:"Change one power setting per test, and make it stick",src:`# Test A: force ASPM off for this device's link (newer kernels expose per-link controls)
echo 0 | sudo tee /sys/bus/pci/devices/0000:03:00.0/link/l1_aspm
# Test B: disable EEE
sudo ethtool --set-eee enp3s0 eee off
# Test C: disable Wake-on-LAN and runtime PM
sudo ethtool -s enp3s0 wol d
echo on | sudo tee /sys/bus/pci/devices/0000:03:00.0/power/control
# Persist ethtool settings with a small systemd unit:
sudo tee /etc/systemd/system/nic-tune.service >/dev/null <<'EOF'
[Unit]
Description=NIC power settings for enp3s0
After=network-pre.target
[Service]
Type=oneshot
ExecStart=/usr/sbin/ethtool --set-eee enp3s0 eee off
ExecStart=/usr/sbin/ethtool -s enp3s0 wol d
[Install]
WantedBy=multi-user.target
EOF
sudo systemctl enable --now nic-tune.service`,note:"Run each test for long enough to mean something. If freezes happened about once every few days, a one-hour test proves nothing; record the test start time and the next failure."}],
 breaks:[
 ["pcie_aspm=off set, LnkCtl still shows L1 Enabled","Firmware enabled ASPM and the kernel was told not to touch it","Disable ASPM in the BIOS, or use per-link l1_aspm control or pcie_aspm.policy=performance; re-check LnkCtl"],
 ["Short dropouts every few minutes with a particular switch","EEE negotiation issue between NIC and switch","<code>ethtool --show-eee</code>; disable EEE on the NIC (or the switch port) and compare flap counts"],
 ["Setting works until reboot","ethtool changes are not persistent","systemd unit, udev rule or NetworkManager ethtool properties"],
 ["After a change, failures stop for a day then return","Test period too short to conclude anything","Compare against the baseline failure rate; run each test for several times the usual gap between failures"]],
 prod:`<p>Server builds usually set the BIOS power profile to "performance" for latency-sensitive workloads, which disables most PCIe and CPU power saving, and document it in the build standard. Laptops and desktops keep power saving on for battery and noise, so these bugs appear more often there. When teams find a chip-specific problem, they push a fix via configuration management to every affected model and record the reason, so nobody "cleans it up" later.</p>`,
 apply:`<p>Record your machine's baseline (first code block). Then write a test plan for a NIC that freezes about every three days: which single setting each test changes, how long each test runs, what result would count as "fixed", and when you would stop testing and replace the hardware.</p>`,
 quiz:[{q:"pcie_aspm=off is on the kernel command line. Is ASPM guaranteed off?",o:["Yes","No: the kernel leaves firmware's ASPM settings unchanged; check LnkCtl","Only on Intel","Only after two reboots"],a:1,w:"The kernel docs describe pcie_aspm=off as not touching ASPM configuration, leaving firmware settings in place."},
  {q:"Which feature lets the Ethernet link itself idle between packets?",o:["ASPM","Energy-Efficient Ethernet (802.3az)","Wake-on-LAN","Jumbo frames"],a:1,w:"EEE is the Ethernet-level low-power idle; ASPM is the PCIe link between chip and board."},
  {q:"A setting change is followed by 24 hours without a freeze. Freezes previously came every 3 days. What can you conclude?",o:["It's fixed","Nothing yet: the test is shorter than the normal gap","The cable is fine","Replace the NIC"],a:1,w:"A test must run several times longer than the usual interval between failures to mean anything."}],
 watch:"pcie aspm energy efficient ethernet disable linux nic dropping"},

{id:"a15c4",hat:"p",t:"Isolate, work around, replace, and write it up",
 pred:"You've seen a NIC freeze three times, with a 100/Half link and flaps before the last one. Power-saving tests didn't settle it. The user needs to work today. What do you do now, and what do you do this week?",
 basics:`<p>Hardware faults are diagnosed by <b>isolation</b>: change one component at a time (cable, port, device, driver) until the fault moves or disappears. Meanwhile the user needs a <b>workaround</b> (another path to the network). Finally you <b>decide</b>: fix, replace, or keep watching, and write a short <b>incident report</b> so the next person doesn't start from zero.</p>`,
 why:`<p>Engineers lose days tuning settings on hardware that should simply be replaced, or replace expensive parts when the fault was a cable. A disciplined isolation plan finds the faulty part with the fewest swaps, and a clear write-up turns one painful week into a reusable runbook and a good interview story.</p>
<p><b>The case, concluded so far:</b> the owner needed to keep working, so they used <b>USB tethering</b> from a phone: a different network chip (the phone's), a different path (mobile data or the phone's Wi-Fi), and a USB connection instead of the onboard NIC. Work continued while the wired fault stayed open. The remaining isolation steps were: a known-good Cat5e/Cat6 cable, a different router port, testing the same cable and port with a laptop, and if the onboard chip still failed, a USB 3 gigabit Ethernet adapter or a PCIe NIC (a different chip and driver) as a cheap, permanent replacement.</p>`,
 how:`<p><b>Isolation plan (ordered by cost and likelihood):</b></p>
<table><tbody>
<tr><td>1. Cable</td><td>Swap to a known-good short Cat5e/Cat6 cable. Expect 1000/Full and zero flaps if the cable was the fault</td></tr>
<tr><td>2. Port</td><td>Same good cable, another router/switch port</td></tr>
<tr><td>3. Other device</td><td>Same cable and port with a laptop: if the laptop also gets 100/Half, the fault is upstream (cable run, port, router)</td></tr>
<tr><td>4. Different NIC in the same PC</td><td>USB or PCIe adapter: if it runs clean on the same cable and port, the onboard chip or its driver is the fault</td></tr>
<tr><td>5. Driver/kernel</td><td>Only if you need the onboard chip: newer kernel, or vendor driver, each as a separate test</td></tr>
</tbody></table>
<p><b>Workarounds:</b> USB tethering (shows up as <code>usb0</code> or <code>enx...</code>, driver <code>rndis_host</code> or <code>cdc_ncm</code>, and the phone does NAT); Wi-Fi; a USB Ethernet adapter. Check the default route uses the workaround interface (<code>ip route get 1.1.1.1</code>).</p>
<p><b>When to stop tuning:</b> after the cheap tests, if the same chip keeps detaching, replace it. A USB 3 gigabit adapter costs little compared with the hours already spent; on a server, a supported NIC or a warranty claim. Record the decision and the evidence.</p>
<p><b>Incident report:</b> symptom; impact; timeline with exact log lines; what was tested and what each test ruled out (and did not rule out); root cause with a confidence level; workaround; permanent fix; follow-ups.</p>`,
 code:[{t:"Confirm the workaround path and compare NICs",src:`ip -br link; ip -br addr                     # onboard (enp3s0), tether (usb0/enx...), adapter (enx...)
ethtool -i usb0 2>/dev/null | head -3        # tether driver: rndis_host or cdc_ncm
ip route; ip route get 1.1.1.1               # which interface traffic actually uses
# compare link quality of two wired NICs on the same cable/port:
for i in enp3s0 enx001122334455; do echo "== $i"; ethtool $i 2>/dev/null | grep -E 'Speed|Duplex|Link detected'; cat /sys/class/net/$i/carrier_changes 2>/dev/null; done
# simple throughput test against another machine on the LAN running 'iperf3 -s':
iperf3 -c 192.168.1.10 -t 20             # expect roughly 900+ Mbit/s on a clean gigabit link`,note:"A clean gigabit link with iperf3 shows around 930 to 940 Mbit/s. Around 94 Mbit/s means you're at 100 Mbit/s; much lower, or many retransmits (Retr column), suggests errors."},
 {t:"Collect the evidence bundle for the report",src:`OUT=nic-evidence-$(date +%F); mkdir -p $OUT
lspci -nnk > $OUT/lspci.txt
ethtool -i enp3s0 > $OUT/ethtool-i.txt 2>&1; ethtool enp3s0 > $OUT/ethtool.txt 2>&1
sudo ethtool -S enp3s0 > $OUT/ethtool-S.txt 2>&1
ip -s -s link > $OUT/ip-s-link.txt
journalctl _TRANSPORT=kernel --since "-30 days" -o short-iso --no-pager | grep -E 'r8169|enp3s0|NETDEV|bus reset|detach' > $OUT/kernel-nic.log
cat /proc/cmdline > $OUT/cmdline.txt; uname -a > $OUT/uname.txt
sudo lspci -vv -s 03:00.0 > $OUT/lspci-vv.txt
tar czf $OUT.tgz $OUT && echo "saved $OUT.tgz"`,note:"This bundle is what a vendor, a kernel bug report or a colleague needs. It also proves your timeline. Remove anything private (MAC addresses, hostnames) before sharing outside."}],
 breaks:[
 ["Laptop on the same cable and port also gets 100/Half","Fault is the cable run, wall socket or router port","Swap cable, then port; test the router port with a known-good cable"],
 ["USB adapter on the same cable runs 1000/Full, clean","Onboard chip or its driver is the fault","Keep the adapter as the fix, or test a newer kernel if the onboard chip is needed"],
 ["Tether works but some sites fail","Phone's mobile network NAT/CGNAT or DNS","<code>resolvectl status</code>, <code>ip route get</code>; expected limits of tethering"],
 ["USB adapter disconnects randomly too","USB power management or a weak port","Use a rear USB 3 port; disable USB autosuspend for it; check <code>journalctl -k</code> for USB resets"]],
 prod:`<p>In companies the same pattern applies with more structure: a ticket with the evidence bundle, the network team checking the switch port, a vendor case for the NIC or the whole machine under warranty, a temporary workaround (another port, a spare laptop, a USB adapter), and a short postmortem if users were affected. Teams that keep runbooks for "NIC drops" find the fault in one visit instead of three.</p>`,
 apply:`<p>Write the full incident report for the case in this lap, using only the facts given (three freezes, the log pattern, pcie_aspm=off with no effect, 100/Half with about 25 flaps, tethering as a workaround). Mark clearly what is proven, what is suspected, and the next three tests with their expected results.</p>`,
 quiz:[{q:"A laptop on the same cable and router port also negotiates 100/Half. What does that tell you?",o:["The PC's NIC is faulty","The fault is upstream of the PC: cable, socket or port","DNS is broken","Nothing"],a:1,w:"A different device shows the same symptom on the same path, so the path is the common factor."},
  {q:"iperf3 shows about 94 Mbit/s between two gigabit machines. What does that suggest?",o:["Normal gigabit","The link negotiated 100 Mbit/s","CPU overload","Wi-Fi interference"],a:1,w:"About 94 Mbit/s is the practical maximum of a 100 Mbit/s link."},
  {q:"After cable and port swaps, the onboard NIC still detaches every few days; a USB gigabit adapter on the same cable is clean for two weeks. Best decision?",o:["Keep tuning kernel parameters indefinitely","Keep the adapter as the fix and record the evidence; optionally test a newer kernel later","Replace the router","Reinstall the OS"],a:1,w:"The evidence isolates the onboard chip or driver; replacement is cheaper than more tuning."}],
 watch:"troubleshoot network card dropping isolate cable port nic usb ethernet adapter"}
],
lab:{t:"Diagnose a dropping NIC from evidence and simulation",where:"~/pitstop-labs/sys/a15",
 pred:"Before starting: rank cable, router port, onboard chip and driver as the cause of this lap's case, with a percentage for each. You'll revisit it at the end.",
 setupNote:`<p>No special hardware needed. up.sh creates two network namespaces on your own Linux machine, <b>pc</b> (10.15.0.2/24) and <b>router</b> (10.15.0.1/24), joined by a veth pair (<code>pc-eth0</code> / <code>rt-eth0</code>), and starts a small iperf3 server in router. It also unpacks <code>samples/</code>: an anonymised kernel log reconstructed from this lap's case (three watchdog/detach events, link messages at 1000/Full and 100/Half, a burst of about 25 flaps), plus <code>lspci -vv</code> and <code>ethtool</code> outputs from a desktop with an RTL8168h. A helper <code>./fault.sh</code> injects simulated faults into the veth link: <code>flap</code> (link down/up on a timer), <code>corrupt</code> (tc netem corruption, like a bad cable), <code>loss</code>, and <code>slow</code> (rate limit to 100 Mbit/s). Needs sudo, iproute2, iperf3, ethtool and tc. down.sh removes everything. If you own a spare desktop and cables, the README lists optional real-hardware steps.</p>`,
 setup:`cd ~/pitstop-labs/sys/a15 && ./up.sh`,
 steps:[
 {s:"Read samples/kernel.log. Build a timeline: each watchdog event, each 'detach NIC', each negotiated speed/duplex, and flaps per hour. Count the flaps before the last freeze.",ok:"work/timeline.md has a table of timestamps and exact log lines, the speed/duplex history, and the flap count before the last freeze (about 25).",h:["<code>grep -E 'Link is (Up|Down)' samples/kernel.log | cut -c1-13 | uniq -c</code>","Match each watchdog line to the bus-reset lines that follow it."]},
 {s:"Read samples/lspci-vv.txt and samples/cmdline.txt. Decide whether ASPM was actually disabled on the NIC's link despite pcie_aspm=off, and explain why with the exact LnkCtl line.",ok:"work/aspm.md quotes LnkCap and LnkCtl and states correctly whether ASPM was enabled, citing the kernel's meaning of pcie_aspm=off.",h:["Look for 'ASPM L1 Enabled' or 'ASPM Disabled' on the LnkCtl line.","pcie_aspm=off leaves firmware settings unchanged."]},
 {s:"In the namespaces, get a baseline: run iperf3 from pc to router for 10 s and record throughput and retransmits. Then run ./fault.sh corrupt and repeat; then ./fault.sh slow; then ./fault.sh loss. Predict each result before running.",ok:"work/sim.md has baseline and three fault runs with throughput, retransmits and the interface error counters, each next to your prediction.",h:["<code>sudo ip netns exec pc iperf3 -c 10.15.0.1 -t 10</code>","<code>sudo ip netns exec pc ip -s link show pc-eth0</code> for counters; netem corruption shows up as TCP retransmits."]},
 {s:"Run ./fault.sh flap for two minutes while a ping runs from pc. Count link flaps from carrier_changes and the kernel log, and measure how much ping loss each flap caused.",ok:"Your count of flaps matches carrier_changes, and you report lost pings per flap.",h:["<code>sudo ip netns exec pc cat /sys/class/net/pc-eth0/carrier_changes</code> before and after.","<code>ping -D</code> prints timestamps."]},
 {s:"Write the incident report for the case (card 4 apply) using your timeline and ASPM finding, with the next three tests and expected results. Revisit your opening percentages. Then run ./check.sh.",ok:"work/incident.md separates proven, suspected and next tests; ./check.sh passes every step.",h:["The checker verifies your flap count, ASPM verdict and simulation evidence; a person reviews the report."]}
 ],
 accept:["An incident report for the case: timeline with log lines, what each test ruled out (and didn't), cause with a confidence level, workaround and permanent fix.","A 'NIC drops' runbook: commands per step, expected results, and the replace-or-keep decision rule.","Simulation results showing what corruption, a 100 Mbit link, loss and flaps look like in iperf3 and the counters."],
 stretch:"With a spare desktop or laptop and your own router: deliberately use a damaged or Cat5 cable (or cut one pair of an old cable you own), record the negotiated speed and error counters, then swap to a good cable and record the difference.",
 done:"Paste your flap count, ASPM verdict with the LnkCtl line, the simulation table and the check.sh output."},
boss:["Explain why a gigabit NIC might negotiate 100 Mbit/s half duplex, and the three physical tests you'd run, in order, with the result that clears each.","Read aloud the sequence 'NETDEV WATCHDOG... not ready after bus reset... detach NIC' and explain each step, and why a full power-off can fix what a reboot doesn't.","Explain why pcie_aspm=off not helping does not prove ASPM was irrelevant, and how you'd prove the NIC's real power-saving state."]
});
