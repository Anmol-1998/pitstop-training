/* Lap: Linux, hardware and the network underneath (l12). Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"l12",name:"Linux, hardware and the network underneath",
goal:"Diagnose a machine and its network from the cable up: chips, drivers, kernel logs, addresses, routes and packets.",
res:[["Julia Evans: networking zines and posts","https://jvns.ca/categories/networking/"],["Arch Wiki: network configuration (excellent for any distro)","https://wiki.archlinux.org/title/Network_configuration"],["tcpdump man page and filter syntax","https://www.tcpdump.org/manpages/tcpdump.1.html"],["Brendan Gregg: Linux performance tools","https://www.brendangregg.com/linuxperf.html"],["Videos: Linux networking with ip, ss, tcpdump","https://www.youtube.com/results?search_query=linux+networking+ip+command+ss+tcpdump+tutorial"]],
work:"Next time something network-related breaks at work (a VPN, a container that can't reach a database, a slow API), walk it bottom-up with the commands from this lap before asking anyone, and write down which layer it was. With your lead's OK, sit in on how your infra or IT team diagnoses one network issue.",
cards:[
{id:"l12c1",hat:"p",t:"Troubleshoot bottom-up, one layer at a time",
 pred:"Your PC's wired internet is dead, but your phone on the same router works. List, in order, the first five things you would check.",
 basics:`<p>A network connection is a stack of layers, each depending on the one below. <b>Physical</b> (cable, port, chip) → <b>link</b> (Ethernet frames between neighbours, MAC addresses) → <b>network</b> (IP addresses, routes) → <b>transport</b> (TCP/UDP ports) → <b>application</b> (DNS, TLS, HTTP). If a lower layer is broken, everything above it fails too, often with misleading errors.</p>`,
 why:`<p>"The internet is down" is a symptom, not a diagnosis. Engineers who guess (restart the router, reinstall the driver, change DNS) waste hours. Engineers who walk the layers in order find the fault in minutes, because each check <b>rules out everything below it</b>.</p>
<p><b>A real case, from a real home desktop PC</b>: wired internet died while the phone worked. Walking up the layers: the cable was plugged in and Linux showed the interface "connected", but the kernel log showed the network chip had stopped responding (<code>NETDEV WATCHDOG … transmit queue 0 timed out</code>, then <code>Can't reset secondary PCI bus, detach NIC</code>). The router, DNS and settings were never the problem. Checking DNS first would have found nothing.</p>
<p>The same method works on servers, containers and cloud VMs. Only the tools change.</p>`,
 how:`<p>Ask one question per layer, and don't move up until the answer is yes:</p>
<table><tbody>
<tr><td><b>1. Physical</b></td><td>Is there a link? Is the chip alive?</td><td><code>ip -br link</code> (state UP/DOWN), <code>cat /sys/class/net/IF/carrier</code> (1 = cable signal), <code>journalctl -k</code></td></tr>
<tr><td><b>2. Link</b></td><td>What speed and duplex? Any errors?</td><td><code>ethtool IF</code>, <code>ethtool -S IF</code>, <code>ip -s link show IF</code></td></tr>
<tr><td><b>3. Address</b></td><td>Do I have an IP on the right subnet?</td><td><code>ip -br addr</code>, <code>nmcli device show IF</code></td></tr>
<tr><td><b>4. Route</b></td><td>Which way do packets leave? Can I reach the gateway?</td><td><code>ip route</code>, <code>ip route get 1.1.1.1</code>, <code>ping GATEWAY</code></td></tr>
<tr><td><b>5. Internet</b></td><td>Can I reach an outside IP?</td><td><code>ping -c3 1.1.1.1</code>, <code>tracepath -n 1.1.1.1</code></td></tr>
<tr><td><b>6. DNS</b></td><td>Do names resolve?</td><td><code>resolvectl query example.com</code>, <code>dig example.com</code></td></tr>
<tr><td><b>7. App</b></td><td>Does the service answer?</td><td><code>curl -v https://example.com</code>, <code>ss -tnp</code></td></tr>
</tbody></table>
<p><b>The split test:</b> ping an IP (1.1.1.1) and a name (example.com). IP works but name fails → DNS. Both fail → layer 4 or below. This one test halves the search space.</p>
<p><b>Compare with a known-good device</b> on the same router, cable or Wi-Fi. If the phone works, the router and ISP are fine, so the fault is between the PC and the router.</p>`,
 code:[{t:"One-shot bottom-up health check (read-only, no sudo)",src:`#!/usr/bin/env bash
# usage: ./netcheck.sh enp3s0
IF=$1
echo "== 1 physical";  ip -br link show "$IF"; echo "carrier=$(cat /sys/class/net/$IF/carrier 2>/dev/null)"
journalctl -k -b --no-pager | grep -E "$IF|r8169|e1000|igc|iwlwifi" | tail -5
echo "== 2 link";      ethtool "$IF" 2>/dev/null | grep -E "Speed|Duplex|Link detected"
ip -s link show "$IF" | sed -n "3,6p"        # RX/TX bytes, errors, drops
echo "== 3 address";   ip -br addr show "$IF"
echo "== 4 route";     ip route; ip route get 1.1.1.1
GW=$(ip route | awk '/^default/{print $3; exit}'); ping -c2 -W2 "$GW" | tail -1
echo "== 5 internet";  ping -c3 -W2 1.1.1.1 | tail -1
echo "== 6 dns";       getent hosts example.com || echo "DNS FAILED"
echo "== 7 app";       curl -s -o /dev/null -m 8 -w "https %{http_code} in %{time_total}s\\n" https://example.com`,note:"Each section answers one layer's question. Read the output top to bottom and stop at the first failure."}],
 breaks:[
 ["Interface says connected, but nothing loads","The driver lost contact with the chip; the UI shows stale state","<code>journalctl -k</code> shows watchdog/reset errors. Fix: full power-off (PSU off), then test cable and port; repeated freezes mean replace the NIC (USB adapter)"],
 ["Pages fail but ping 1.1.1.1 works","DNS broken","<code>resolvectl status</code>, try <code>dig @1.1.1.1 example.com</code>. If that works, your configured DNS server is the fault"],
 ["Works for small requests, big downloads hang","MTU or path-MTU black hole (often VPNs, PPPoE)","<code>ping -M do -s 1472 1.1.1.1</code> fails while smaller sizes work. Lower the MTU or fix ICMP filtering"],
 ["Everything slow, link flaps in the log","Bad cable, connector or port; duplex problem","<code>journalctl -k | grep 'Link is'</code> shows Down/Up repeating; <code>ethtool</code> shows 100Mb/Half on a gigabit chip. Swap cable, then port"],
 ["Only one site fails","That site, or the path to it, not your machine","<code>curl -v</code> to see which phase fails (DNS, connect, TLS, HTTP); <code>tracepath</code> for where packets stop"]],
 prod:`<p>On servers the same layers apply, but the physical layer is someone else's: the cloud provider's virtual NIC (ENA on AWS, virtio elsewhere). Your first checks are still interface state, addresses, routes, security groups (a firewall you don't see on the box), then DNS.</p>
<p>In Kubernetes or Docker, add the container's own network namespace: <code>docker exec CONTAINER ip addr</code>, <code>nsenter</code>, and the bridge/veth pairs on the host. Most "container can't reach the DB" incidents are DNS, a wrong network, or a firewall rule, found in that order.</p>
<p>Write your findings as a timeline with evidence (log lines, command output). That habit turns a fix into a postmortem and an interview story.</p>`,
 apply:`<p>Save the script above as <code>~/bin/netcheck.sh</code>, make it executable, and run it against your wired interface and your current working interface. Paste both outputs into the explain-back box with one sentence per layer saying pass or fail.</p>`,
 quiz:[{q:"ping 1.1.1.1 works, but ping example.com says 'Temporary failure in name resolution'. Which layer failed?",o:["Physical","Routing","DNS","TLS"],a:2,w:"An IP is reachable, so physical, link, address and routing work. Only name resolution failed."},
  {q:"Your phone works on the same router; your PC doesn't. What does that rule out?",o:["The PC's network chip","The router and the internet connection","The cable","Nothing"],a:1,w:"The router and ISP are proven good by the phone. The fault is in the PC, its cable, or the router port it uses."},
  {q:"Linux shows the wired interface as 'connected', but the kernel log has 'NETDEV WATCHDOG: transmit queue 0 timed out'. What's the most likely situation?",o:["DNS is down","The chip or driver has hung; the connected status is stale","The router blocked the PC","The website is down"],a:1,w:"The watchdog fires when the chip stops sending. Higher-level status can lag behind or be wrong."}],
 watch:"linux network troubleshooting step by step ip route ping dns"},

{id:"l12c2",hat:"p",t:"Network chips, drivers and the kernel log",
 pred:"Your network chip froze and Linux couldn't reset it. Why might a normal restart not fix it, while switching off the power supply does?",
 basics:`<p>A <b>NIC</b> (network interface card) is the chip that turns data into signals on the cable. The <b>driver</b> is the kernel code that talks to it (Realtek chips use <code>r8169</code>, Intel uses <code>e1000e</code> or <code>igc</code>). The <b>kernel log</b> is where drivers report problems; read it with <code>journalctl -k</code> or <code>dmesg</code>.</p>`,
 why:`<p>When hardware misbehaves, the application only sees timeouts. The real evidence is in the kernel log, and most engineers never look there. Knowing how to read it, and how to tell a dying chip from a bad cable from a driver bug, is what separates "I restarted it and it worked" from an actual diagnosis.</p>
<p>The case from the previous card, as the kernel recorded it (Realtek RTL8168h on a desktop board, driver r8169):</p>
<pre>enp3s0: NETDEV WATCHDOG: CPU: 0: transmit queue 0 timed out 5433 ms
0000:03:00.0: not ready 1023ms after bus reset; waiting
…  not ready 65535ms after bus reset; giving up
enp3s0: Can't reset secondary PCI bus, detach NIC</pre>
<p>Read it like a story: the chip stopped sending for over 5 seconds, the kernel reset the PCI bus and waited, doubling each time, for about a minute, then gave up and detached the device. Nothing above that layer could ever work.</p>`,
 how:`<p><b>Identify the hardware and driver:</b> <code>lspci -nnk</code> lists PCI devices with vendor:device IDs (Realtek 8168 is <code>10ec:8168</code>) and the driver in use. USB devices: <code>lsusb</code>. Interface names like <code>enp3s0</code> encode the location: Ethernet, PCI bus 3, slot 0.</p>
<p><b>Link negotiation:</b> both ends agree speed and duplex automatically. Gigabit Ethernet needs all <b>4 wire pairs</b>; 100 Mbps needs only 2. A gigabit chip that comes up at 100 Mbps usually means a damaged pair, a poor connector, an old Cat5 cable or a 100 Mbps router port. <b>Half duplex</b> (can't send and receive at once) on modern gear points to failed auto-negotiation and causes collisions and errors. In the case above, the log showed <code>Link is Up - 100Mbps/Full</code> earlier and <code>100Mbps/Half</code> on the day of the failures, plus about 25 Down/Up flaps in 6 minutes: a strong hint to test the cable and port too.</p>
<p><b>Error counters:</b> <code>ip -s link</code> shows RX/TX errors and drops; <code>ethtool -S IF</code> shows chip-specific counters (CRC errors point to cable or interference).</p>
<p><b>Power management:</b> PCIe <b>ASPM</b> lets links sleep to save power, and is a known trigger for hangs on some chips (try <code>pcie_aspm=off</code> as a kernel parameter). A chip can also stay powered while the PC is "off" (standby power, Wake-on-LAN), so a hung chip may survive a reboot. Switching off the PSU for 30 seconds clears it.</p>`,
 code:[{t:"Read the hardware story (read-only)",src:`lspci -nnk | grep -iA3 -E 'ethernet|network'     # chip, IDs, driver
journalctl -k -b --no-pager | grep -iE 'r8169|e1000|igc|enp|eth|link is' | tail -30
# across all boots, not just this one:
journalctl _TRANSPORT=kernel --since "-30 days" --no-pager | grep -E 'WATCHDOG|detach NIC|Link is (Up|Down)' | tail -40
# how often did the link flap, per hour?
journalctl _TRANSPORT=kernel --since "-7 days" -o short-iso --no-pager | grep 'Link is Down' | cut -c1-13 | uniq -c
ip -s link show enp3s0          # errors and drops
sudo ethtool enp3s0             # speed, duplex, auto-negotiation
sudo ethtool -S enp3s0 | grep -iE 'err|drop|crc|miss'
cat /sys/module/pcie_aspm/parameters/policy; grep -o pcie_aspm=off /proc/cmdline`,note:"Note <code>journalctl -k</code> only shows the current boot. Use <code>_TRANSPORT=kernel --since</code> to see history across reboots, which is where patterns show up."},
 {t:"Beyond the network: quick hardware health",src:`sudo smartctl -H -A /dev/nvme0     # disk health (package smartmontools)
journalctl -k --no-pager | grep -iE 'i/o error|ata[0-9]|nvme.*(timeout|reset)'   # disk trouble
journalctl -k --no-pager | grep -iE 'mce|machine check|edac'                      # CPU/memory errors
sensors                            # temperatures (package lm-sensors)
free -h; uptime                    # memory and load
journalctl -b -1 -n 50 --no-pager  # last lines before the previous boot ended (crash clue)`,note:"Same method: the kernel log first, then the device's own health counters."}],
 breaks:[
 ["Gigabit chip shows 100 Mbps","Damaged pair, bad crimp, Cat5 cable, or 100 Mbps port","Swap the cable (Cat5e or better), try another router port; re-check <code>ethtool</code>"],
 ["Link flaps Down/Up repeatedly","Loose connector, bad cable, failing port, or energy-saving negotiation","Count flaps per hour from the log; test the same cable on another device; swap one thing at a time"],
 ["Watchdog timeout then 'detach NIC'","Chip or driver hang; PCIe power state problem","Full power-off; try <code>pcie_aspm=off</code>; check for a newer kernel or the vendor driver; if it repeats, replace with a USB or PCIe NIC"],
 ["Interface missing after an update","Driver not loaded or firmware missing","<code>lspci -nnk</code> shows no 'driver in use'; check <code>journalctl -k</code> for firmware errors; boot the previous kernel from GRUB"],
 ["Random crashes, not just network","Memory, power or heat","Run memtest86+, check <code>sensors</code>, look for MCE/EDAC lines, check <code>journalctl -b -1</code>"]],
 prod:`<p>In data centres, NICs report the same counters to monitoring (node_exporter exposes <code>node_network_receive_errs_total</code> and friends), and alerts fire on rising error rates or link flaps long before users notice. Cloud VMs hide the physical layer, but the virtual NIC still has drop counters, and instance types have <b>network bandwidth limits</b> that look like "slow network" when you hit them.</p>
<p>Good practice when hardware is suspected: change <b>one variable at a time</b> (cable, then port, then device), write down each result, and keep the kernel log lines as evidence. Repeated hardware faults are fixed by replacement, not tuning: a USB 3 gigabit Ethernet adapter costs a few hundred rupees.</p>`,
 apply:`<p>Run the "hardware story" commands on your machine. Produce a 5-line report: chip and driver, current negotiated speed and duplex, how many link flaps and watchdog events in the last 7 days (per day), whether ASPM is off, and your conclusion about what to swap first.</p>`,
 quiz:[{q:"A gigabit NIC negotiates only 100 Mbps. What's the most likely first suspect?",o:["DNS","The cable or connector (gigabit needs all 4 pairs)","The web browser","The firewall"],a:1,w:"100 Mbps works with 2 pairs; a damaged pair or a poor crimp often drops the link to 100."},
  {q:"Why can a hung NIC survive a reboot but not a full power-off?",o:["Reboots don't reload drivers","The chip can stay powered on standby power (e.g. Wake-on-LAN) during a reboot","Linux caches the error","The BIOS saves it"],a:1,w:"Cutting the PSU removes standby power and fully resets the chip."},
  {q:"You want link-flap history across the last week, including previous boots. Which command?",o:["journalctl -k","journalctl _TRANSPORT=kernel --since \"-7 days\"","dmesg | tail","ip link"],a:1,w:"journalctl -k is the current boot only; _TRANSPORT=kernel with --since spans boots (if the journal is persistent)."}],
 watch:"read linux kernel log dmesg journalctl network driver ethtool"},

{id:"l12c3",hat:"p",t:"Addresses, DHCP, ARP, routes and NAT",
 pred:"Suppose a PC reaches the internet through a phone over USB tethering (the case from card 1). Trace the path a packet to 1.1.1.1 takes, and say which device rewrites its source address.",
 basics:`<p>An <b>IP address with a prefix</b> like <code>192.168.1.20/24</code> means "my address is .20, and everyone from 192.168.1.0 to 192.168.1.255 is on my local network". Anything outside that range goes to the <b>default gateway</b> (usually the router). <b>DHCP</b> hands out these settings automatically when you plug in.</p>`,
 why:`<p>Most "can't connect" problems at the network layer are one of four things: no address (DHCP failed), wrong subnet, wrong or missing route, or NAT/firewall in the way. Docker networks, VPNs, Kubernetes pods, cloud VPCs and your home Wi-Fi all use exactly these mechanisms. If you can read <code>ip addr</code> and <code>ip route</code> fluently, you can debug all of them.</p>
<p>A typical developer machine is a good example: alongside the physical port it has Docker bridges (<code>docker0</code> at 172.17.0.1/16, <code>br-…</code> at 172.18.0.1/16), a libvirt bridge (<code>virbr0</code>, 192.168.122.1/24), veth pairs for containers, and perhaps a USB tethering interface from a phone. Each is a small network with its own subnet and routes.</p>`,
 how:`<p><b>DHCP</b> (4 messages, "DORA"): Discover (broadcast: anyone?), Offer, Request, Acknowledge. You get an address, prefix, gateway and DNS servers, with a lease time. No DHCP answer means a self-assigned 169.254.x.x address, or no IPv4 at all.</p>
<p><b>ARP</b>: to send to a local IP, the PC needs the neighbour's MAC address. It broadcasts "who has 192.168.1.1?" and caches the reply (<code>ip neigh</code>). A FAILED or INCOMPLETE entry for the gateway means layer 2 is broken.</p>
<p><b>Routing</b>: for each packet the kernel picks the most specific matching route (longest prefix). <code>default</code> matches everything. With two interfaces, the lower <b>metric</b> wins. <code>ip route get 1.1.1.1</code> shows the exact decision.</p>
<p><b>NAT</b>: private ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16; RFC 1918) aren't routable on the internet. Your router rewrites the source to its public IP and tracks the connection so replies come back. With USB tethering, the phone does NAT for the PC, and the home router does NAT again: <b>double NAT</b>. Many ISPs add a third layer (CGNAT, 100.64.0.0/10), which is why you can't host a server from home without a tunnel.</p>`,
 code:[{t:"Read your own network (read-only)",src:`ip -br addr                 # every interface and its address/prefix
ip route                    # routing table: default route, metrics, connected subnets
ip route get 1.1.1.1        # which interface and source address this packet would use
ip neigh                    # ARP/neighbour cache: who is REACHABLE, STALE, FAILED
nmcli device show enp3s0 | grep -E 'IP4|DHCP|DNS'   # what DHCP gave this interface
resolvectl status | sed -n '1,25p'                  # which DNS servers each link uses
curl -s https://ifconfig.me; echo                    # your public IP as the internet sees it`,note:"Compare the private address on your interface with the public IP: every device between them that changed the address is doing NAT."},
 {t:"Fix routing by hand (temporary, lost at reboot)",src:`sudo ip route add default via 192.168.1.1 dev enp3s0 metric 50   # prefer wired
sudo ip route del default via 192.168.1.1 dev enp3s0             # undo
sudo ip addr add 192.168.1.50/24 dev enp3s0                      # static test address
sudo ip addr flush dev enp3s0                                     # remove all addresses
sudo dhclient -v enp3s0   # or: nmcli device reapply enp3s0     # watch DHCP happen`,note:"Hand changes are for diagnosis. Make permanent changes in NetworkManager (nmcli connection modify) or netplan so they survive a reboot."}],
 breaks:[
 ["Address is 169.254.x.x or missing","DHCP got no answer (link problem, DHCP server down, wrong VLAN)","<code>journalctl -u NetworkManager | grep -i dhcp</code>; fix the link first; try <code>nmcli device reapply IF</code>"],
 ["Can ping the gateway, not the internet","Wrong or missing default route, or the router's upstream is down","<code>ip route</code> has no default, or it points at the wrong interface; check metrics with two connections"],
 ["Gateway shows FAILED in ip neigh","Layer 2 broken: cable, wrong VLAN, port security","Go back down a layer: link, carrier, cable"],
 ["Container can't reach host service on 127.0.0.1","Inside the container, 127.0.0.1 is the container itself","Use the bridge address (e.g. 172.17.0.1) or host.docker.internal; bind the service to that interface"],
 ["Two networks with the same subnet (VPN vs home)","Overlapping ranges: the kernel can't tell them apart","Change one network's range (e.g. Docker's default-address-pools)"]],
 prod:`<p>In AWS, a VPC is this card at scale: subnets with CIDR ranges, route tables (a public subnet routes 0.0.0.0/0 to an internet gateway, a private one to a NAT gateway), and security groups. Kubernetes gives every pod its own IP and uses routing or overlays between nodes. Docker's default 172.17.0.0/16 clashes with some corporate VPNs, a common production surprise.</p>
<p>Plan address ranges before building anything multi-network, and keep a written map of which range belongs to what.</p>`,
 apply:`<p>Draw your machine's network as it is right now: every interface from <code>ip -br addr</code>, its subnet, the default route and metric, the gateway, and each NAT step out to your public IP (<code>curl ifconfig.me</code>). Explain which interface your traffic currently leaves through, and why.</p>`,
 quiz:[{q:"Two interfaces both have a default route, with metrics 100 and 600. Which is used?",o:["The one added last","The metric 100 route","Both equally","The one with the larger subnet"],a:1,w:"Lower metric wins among equally specific routes. ip route get confirms the choice."},
  {q:"Inside a Docker container, curl http://127.0.0.1:5432 fails though Postgres runs on the host. Why?",o:["Postgres is down","127.0.0.1 inside the container is the container's own loopback","DNS failed","The port is wrong"],a:1,w:"Each network namespace has its own loopback. Reach the host via the bridge address or host.docker.internal."},
  {q:"Your interface shows 169.254.12.7/16. What happened?",o:["The router gave a public IP","DHCP failed and the OS self-assigned a link-local address","IPv6 is active","NAT is working"],a:1,w:"169.254.0.0/16 is link-local self-assignment when no DHCP answer arrives."}],
 watch:"ip addressing subnet cidr dhcp arp nat explained"},

{id:"l12c4",hat:"p",t:"See the packets: tcpdump, sockets, firewalls, MTU",
 pred:"A client says 'connection timed out' to your API, but your server logs show nothing at all. Where would you look, and what tool would prove where the packets stop?",
 basics:`<p><b>tcpdump</b> records packets on an interface, so you can see what really happened instead of guessing. <b>ss</b> lists sockets: what's listening on which port, and which connections are open. A <b>firewall</b> (nftables, ufw, a cloud security group) decides which packets are allowed.</p>`,
 why:`<p>Logs tell you what the application saw. Packets tell you what the network did. When the logs are silent, the request never reached the app: it was dropped by a firewall, routed elsewhere, or never left the client. A two-minute capture settles arguments that otherwise take days ("it's the network" / "it's your code").</p>
<p>Wireshark and tcpdump are standard tools for network, SRE and security teams, and reading a TCP handshake is a basic skill in any of those roles.</p>`,
 how:`<p><b>TCP handshake</b> on the wire: client sends <code>[S]</code> (SYN), server replies <code>[S.]</code> (SYN-ACK), client sends <code>[.]</code> (ACK). Then data <code>[P.]</code>, then <code>[F.]</code> (FIN) or <code>[R]</code> (reset).</p>
<p><b>Reading failures:</b> SYN with no reply → dropped by a firewall or routing (shows as "timed out"). SYN answered by <b>RST</b> → nothing listening on that port ("connection refused"). Handshake fine, then silence on large packets → MTU problem.</p>
<p><b>ss</b>: <code>ss -tlnp</code> = TCP, listening, numeric, with process. A service bound to <code>127.0.0.1:8080</code> is reachable only from the same machine; <code>0.0.0.0:8080</code> listens on all interfaces. That one detail explains many "works locally, not from outside" bugs.</p>
<p><b>MTU</b>: the largest packet a link carries (1500 bytes on Ethernet; less on VPNs and PPPoE). If a bigger packet hits a smaller link and the ICMP "fragmentation needed" message is blocked, the connection hangs after the handshake: a <b>path-MTU black hole</b>. Test with <code>ping -M do -s 1472</code> (1472 + 28 header bytes = 1500).</p>
<p><b>Firewalls</b>: Ubuntu uses nftables underneath (ufw is a front end). Docker adds its own rules, and published ports can bypass ufw, a well-known surprise.</p>`,
 code:[{t:"Capture and read a real handshake",src:`# terminal 1: capture traffic to/from port 443 on your active interface
IF=$(ip route get 1.1.1.1 | awk '{for(i=1;i<=NF;i++) if($i=="dev") print $(i+1)}')
sudo tcpdump -i "$IF" -n -c 20 'tcp port 443 and host 1.1.1.1'
# terminal 2: make one request
curl -s -o /dev/null https://1.1.1.1
# look for: [S] then [S.] then [.]  (SYN, SYN-ACK, ACK)`,note:"<code>-n</code> skips DNS lookups (faster, no extra noise). <code>-c 20</code> stops after 20 packets. Add <code>-w out.pcap</code> to save for Wireshark."},
 {t:"Who is listening, and is the firewall in the way?",src:`ss -tlnp                       # listening TCP sockets with process names (sudo shows all)
ss -tnp state established      # open connections
sudo nft list ruleset | head -60   # the real firewall rules (includes Docker's)
sudo ufw status verbose            # if ufw is used
ping -M do -s 1472 -c2 1.1.1.1     # path MTU 1500 OK?
ping -M do -s 1372 -c2 1.1.1.1     # try smaller if the first fails`,note:"If a service doesn't show in <code>ss -tlnp</code>, no firewall change will help. If it shows on 127.0.0.1 only, change the bind address."}],
 breaks:[
 ["'Connection refused' instantly","Nothing listening on that IP:port (RST reply)","<code>ss -tlnp | grep PORT</code>; check the bind address (127.0.0.1 vs 0.0.0.0)"],
 ["'Timed out' after a long wait","SYN dropped: firewall, security group, wrong route","tcpdump on the server: no SYN arriving → upstream firewall/route; SYN arriving but no reply → local firewall"],
 ["Handshake works, then large responses hang","Path-MTU black hole","<code>ping -M do -s</code> sizes to find the limit; set the MTU or MSS clamping on the tunnel"],
 ["Port open in ufw but still blocked or still open unexpectedly","Docker inserts its own nftables/iptables rules","Inspect <code>nft list ruleset</code>; bind published ports to 127.0.0.1 when they shouldn't be public"],
 ["tcpdump shows nothing","Wrong interface, or traffic on another path (VPN, tether)","<code>ip route get DEST</code> to find the interface; capture on <code>-i any</code>"]],
 prod:`<p>In production, packet capture is used sparingly (it can include sensitive data, so restrict and delete captures). Teams lean on flow logs (VPC flow logs show accepted/rejected connections without payloads), load balancer logs, and metrics like TCP retransmits. Still, when two teams disagree, a capture on both ends is the deciding evidence.</p>
<p>Firewall rules belong in code (Terraform security groups, nftables files in config management), reviewed like any change. "Temporarily" opening a port by hand is a common source of exposure.</p>`,
 apply:`<p>Capture one HTTPS request to 1.1.1.1 with tcpdump and label each line of the handshake. Then start <code>python3 -m http.server 8080 --bind 127.0.0.1</code>, show it with <code>ss -tlnp</code>, and explain why another device on your network can't reach it. Change the bind address and prove the difference.</p>`,
 quiz:[{q:"A client's SYN packets reach the server (seen in tcpdump) but no SYN-ACK goes back. Where's the problem most likely?",o:["DNS","The server's local firewall or the service not listening","The client's browser","TLS"],a:1,w:"The packet arrived, so upstream routing works. Either a local firewall drops it, or nothing listens (that would usually send RST, so a silent drop points to the firewall)."},
  {q:"ss shows 127.0.0.1:8080 LISTEN. A colleague on the LAN can't connect. Why?",o:["Port 8080 is blocked by default","The service only listens on loopback","Their DNS is wrong","MTU"],a:1,w:"Bind to 0.0.0.0 or the LAN address to accept outside connections (and then consider the firewall)."},
  {q:"ping -M do -s 1472 fails but -s 1372 works. What does that suggest?",o:["Packet loss","The path MTU is below 1500 (e.g. a VPN or PPPoE link)","DNS failure","The server is down"],a:1,w:"Some link on the path carries less than 1500 bytes. Large packets need fragmentation or a smaller MSS."}],
 watch:"tcpdump tutorial tcp handshake syn ack reading packets"}
],
lab:{t:"Diagnose your machine, then build and break a network",where:"your own Linux machine (sudo needed for part B)",
 pred:"Before starting: which layer do you think caused your PC's wired internet failures, and what evidence would prove you wrong?",
 setupNote:`<p>Part B builds a small network inside your own PC using Linux network namespaces: isolated network stacks, like containers without the container. It needs sudo and changes nothing outside the namespaces. The last line removes everything.</p>`,
 setup:`# Part B setup: two "machines" (namespaces) joined by a virtual cable (veth pair)
sudo ip netns add client
sudo ip netns add server
sudo ip link add veth-c type veth peer name veth-s
sudo ip link set veth-c netns client
sudo ip link set veth-s netns server
sudo ip -n client addr add 10.10.0.2/24 dev veth-c
sudo ip -n server addr add 10.10.0.1/24 dev veth-s
sudo ip -n client link set veth-c up; sudo ip -n client link set lo up
sudo ip -n server link set veth-s up; sudo ip -n server link set lo up
sudo ip netns exec client ping -c2 10.10.0.1            # should work
sudo ip netns exec server python3 -m http.server 8080 --bind 10.10.0.1 &
sudo ip netns exec client curl -s 10.10.0.1:8080 | head -3

# clean up everything when done:
# sudo pkill -f "http.server 8080"; sudo ip netns del client; sudo ip netns del server`,
 steps:[
 {s:"Part A1: run the bottom-up check (card 1's script) on your wired interface and on a second path (Wi-Fi or a USB tether). Write pass or fail per layer for each.",ok:"Two outputs with a pass/fail line per layer, and the first failing layer named for the wired interface.",h:["Find interface names with <code>ip -br link</code>.","If the wired chip is detached, layer 1 fails and everything above is meaningless: say so."]},
 {s:"Part A2: build the evidence timeline from the kernel log for the last 7 days: every watchdog event, every 'detach NIC', link flaps per hour, and each negotiated speed/duplex.",ok:"A table of timestamps with the exact log lines, and a count of flaps per day.",h:["Use <code>journalctl _TRANSPORT=kernel --since \"-7 days\" -o short-iso</code>.","<code>grep 'Link is Up'</code> shows the negotiated speed and duplex each time.","<code>cut -c1-13 | uniq -c</code> groups by hour."]},
 {s:"Part A3: one variable at a time: test the same cable and router port on another device; then a different cable; then a different port. Record each result.",ok:"A three-row table (what changed, result) and a conclusion naming the most likely faulty part, with your confidence.",h:["Full power-off (PSU switched off for 30 s) before testing the PC's port.","Check <code>ethtool</code> speed each time: 1000Mb/s Full is the goal on a gigabit chip and router."]},
 {s:"Part B1: run the setup. Then break it four ways, one at a time, predicting the symptom before each: set a wrong prefix (/32) on the client; take the server's link down; add an nftables drop rule for port 8080 in the server namespace; set MTU 1400 on one side and test ping -M do -s 1472.",ok:"For each break: your prediction, the actual error message, the command that proved the cause, and the fix.",h:["Wrong prefix: <code>sudo ip -n client addr flush dev veth-c; sudo ip -n client addr add 10.10.0.2/32 dev veth-c</code>, then check <code>ip -n client route</code>.","Firewall: <code>sudo ip netns exec server nft add table inet f; … add chain inet f in '{ type filter hook input priority 0; }'; … add rule inet f in tcp dport 8080 drop</code>.","Compare 'refused' (RST) with 'timed out' (drop) using tcpdump inside the server namespace."]},
 {s:"Part B2: add a third namespace 'router' between two subnets (10.10.0.0/24 and 10.20.0.0/24), enable forwarding in it, add routes, and make client reach a server on the second subnet. Then add NAT (masquerade) on the router and show with tcpdump that the server sees the router's address.",ok:"client pings and curls the server across the router; a tcpdump on the server shows the source address before and after enabling NAT.",h:["<code>sudo ip netns exec router sysctl -w net.ipv4.ip_forward=1</code>","Client needs <code>default via 10.10.0.1</code>; the server needs a route back (or NAT makes that unnecessary: explain why).","NAT: an nftables nat table with a postrouting chain and <code>masquerade</code> on the outgoing veth."]}
 ],
 accept:["An incident report for a network fault on your PC (or the case in card 1, if yours has none): symptom, timeline with log evidence, what was ruled out and how, root cause with a confidence level, and the fix or replacement plan.","A script (lab.sh) that builds the three-namespace network from scratch and tears it down cleanly, committed to a repo.","A one-page cheat sheet in your own words: one command per layer and what a failure looks like."],
 stretch:"Add packet loss and delay with tc netem on the router (sudo ip netns exec router tc qdisc add dev veth-r2 root netem delay 100ms loss 10%) and measure how curl and a TCP download behave. Then run Paperly's Postgres in the server namespace and the app in the client namespace.",
 done:"Paste your incident report summary, the four break/fix results, and the NAT before/after evidence."},
boss:["Walk through, from memory, the bottom-up checks for 'wired internet doesn't work', naming one command and one failure sign per layer.","Explain what 'NETDEV WATCHDOG… transmit queue timed out' followed by 'detach NIC' means, and why a full power-off can fix what a reboot doesn't.","A container can't reach a Postgres server on the host. List the five most likely causes in the order you'd check them, with the command for each."]
});
