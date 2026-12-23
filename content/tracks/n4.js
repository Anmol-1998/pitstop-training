/* Lap: Switching and VLANs (n4). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n4",track:"net",name:"Switching and VLANs",
goal:"Explain how a switch learns and forwards frames and how ARP finds neighbours; build access ports, VLANs and 802.1Q trunks, and route between VLANs.",
res:[["Linux kernel docs: bridge (VLAN filtering, FDB)","https://www.kernel.org/doc/html/latest/networking/bridge.html"],["bridge(8) man page: bridge vlan, bridge fdb, bridge link","https://man7.org/linux/man-pages/man8/bridge.8.html"],["RFC 826: ARP","https://www.rfc-editor.org/rfc/rfc826"],["FRR docs: zebra interfaces","https://docs.frrouting.org/en/latest/zebra.html"],["Containerlab: Linux nodes","https://containerlab.dev/manual/kinds/linux/"],["Cisco Packet Tracer (free with a NetAcad account)","https://www.netacad.com/cisco-packet-tracer"],["Cisco CCNA exam topics","https://learningnetwork.cisco.com/s/ccna-exam-topics"],["Videos: VLANs, trunks and router on a stick","https://www.youtube.com/results?search_query=vlan+trunk+802.1q+router+on+a+stick+ccna"]],
work:"With permission, ask for read-only access to one access switch (or sit with a network engineer). Run show vlan brief, show interfaces trunk and show mac address-table for one port you know (your own desk). Write down your port's VLAN, the trunk it goes up, and which VLANs that trunk allows. Change nothing.",
cards:[
{id:"n4c1",hat:"p",t:"Frames and MAC learning: how a switch decides",
 pred:"A switch has just booted and its MAC table is empty. PC A sends a frame to PC B. Which ports does the frame leave through, and what does the switch learn?",
 basics:`<p>Inside a LAN, data travels as <b>Ethernet frames</b> addressed by <b>MAC address</b> (48 bits, like <code>52:54:00:ab:cd:01</code>). A <b>switch</b> keeps a <b>MAC address table</b> (also called the CAM table or FDB): which MAC lives behind which port. It learns from the <b>source</b> address of every frame and forwards using the <b>destination</b>.</p>`,
 why:`<p>Most layer-2 tickets ("can ping some PCs but not others", "traffic going to the wrong place", "the network is slow and every port is busy") come down to how the MAC table is filled and when the switch floods. This is a generic scenario but a frequent one: a device moved desks, its old MAC entry pointed at the wrong port until it aged out, and a few minutes of "random" loss followed. Knowing the learning rules explains it in one sentence.</p>`,
 how:`<p><b>Frame layout:</b> destination MAC (6 bytes), source MAC (6), EtherType (2; 0x0800 IPv4, 0x86DD IPv6, 0x0806 ARP, 0x8100 VLAN tag), payload (46 to 1500 bytes), FCS checksum (4). Minimum frame 64 bytes, maximum 1518 untagged.</p>
<p><b>MAC addresses:</b> the first 3 bytes are the vendor's OUI. <code>ff:ff:ff:ff:ff:ff</code> is broadcast. Multicast MACs have the lowest bit of the first byte set (01:00:5e:... for IPv4, 33:33:... for IPv6).</p>
<p><b>The switch's rules, per frame:</b></p>
<table><tbody>
<tr><td>Learn</td><td>Record source MAC → incoming port (and VLAN). Refresh the timer.</td></tr>
<tr><td>Known unicast</td><td>Send only out the port in the table.</td></tr>
<tr><td>Unknown unicast, broadcast, multicast</td><td><b>Flood</b> out every port in the same VLAN except the one it came in.</td></tr>
<tr><td>Same port</td><td>Destination is behind the incoming port: drop (filter).</td></tr>
<tr><td>Age</td><td>Entries expire after 300 seconds idle by default.</td></tr>
</tbody></table>
<p>So in the prediction: A's frame floods to every port (B is unknown), and the switch learns A's port. When B replies, the switch already knows A, sends the reply only to A's port, and learns B.</p>
<p><b>A switch floods within a VLAN only.</b> Each VLAN is a separate broadcast domain with its own MAC table.</p>`,
 code:[{t:"Watch learning on a Linux bridge (lab or any Linux box with a bridge)",src:`bridge fdb show br br0 | grep -v permanent     # learned MACs per port (and VLAN)
ip -d link show br0 | grep -o 'ageing_time [0-9]*'   # in centiseconds: 30000 = 300 s
bridge monitor fdb                               # live: entries added and removed
# Cisco equivalents
#   show mac address-table dynamic
#   show mac address-table address 5254.00ab.cd01
#   show mac address-table aging-time`,note:"'permanent' entries are the bridge's own ports. Learned entries carry the port and, with VLAN filtering, the VLAN ID."}],
 breaks:[
 ["Device moved desks, loses traffic for a few minutes","Stale MAC entry still points at the old port","<code>show mac address-table address MAC</code>; it clears when the device sends (learning moves it) or after aging"],
 ["Every port sees lots of unknown unicast","MAC table full (too many MACs, or a MAC flooding attack), so the switch floods","Table usage near the limit; port security limits MACs per port (N6)"],
 ["Same MAC appears on two ports, flapping","A loop (N5) or a duplicate MAC (cloned VMs)","Switch logs 'MAC flapping' or 'host moving'; check STP and VM MAC settings"]],
 prod:`<p>NOC engineers use the MAC table every day to find where a device is plugged in: look up the MAC, follow the port; if it is a trunk, go to the next switch and repeat. Tools like NetBox, LibreNMS or vendor controllers do the same lookup automatically across the network.</p>`,
 apply:`<p>Find your own PC's MAC (<code>ip link</code>) and vendor OUI. In the lab, clear the FDB on a switch, ping between two hosts, and record the order in which entries appear. Explain each entry using the rules above.</p>`,
 quiz:[{q:"A switch receives a frame for a destination MAC it has not learned. What does it do?",o:["Drops it","Floods it out all ports in that VLAN except the incoming one","Sends it to the router","Sends an ARP request"],a:1,w:"Unknown unicast is flooded within the VLAN until the destination is learned."},
  {q:"What does a switch learn from each frame?",o:["The destination MAC and port","The source MAC and the incoming port","The IP address","The VLAN name"],a:1,w:"Learning uses the source address; forwarding uses the destination."},
  {q:"Default MAC aging time on most switches and on Linux bridges?",o:["30 s","120 s","300 s","4 hours"],a:2,w:"300 seconds is the common default; ARP caches on routers often last much longer."}],
 watch:"how switches work mac address table learning flooding"},

{id:"n4c2",hat:"p",t:"ARP: from IP address to MAC address",
 pred:"Host 10.0.10.11 pings 10.0.10.12 on the same subnet, then pings 8.8.8.8. For each, whose MAC address goes in the destination field of the frame?",
 basics:`<p>Hosts address each other by IP, but switches deliver by MAC. <b>ARP</b> (Address Resolution Protocol) fills the gap: a host broadcasts "who has 10.0.10.12?" and the owner replies with its MAC. The answer is cached in the <b>ARP table</b> (neighbour table).</p>`,
 why:`<p>ARP sits under every IPv4 connection, so its failures look like anything: "ping works one way", "the server is unreachable after an IP change", "traffic goes to the wrong box". It is also trusted blindly, which is why ARP spoofing is a classic attack (N6 covers the defence). This is a generic scenario, but a familiar one: after a server is replaced with the same IP, other hosts keep sending to the old MAC until their ARP entries expire, unless the new server sends a gratuitous ARP.</p>`,
 how:`<p><b>Same subnet:</b> the host ARPs for the destination IP itself. Destination MAC = the other host's MAC.</p>
<p><b>Different subnet:</b> the host ARPs for its <b>default gateway</b>. Destination MAC = the router's MAC; destination IP stays 8.8.8.8. The MAC changes at every router hop; the IP does not (except where NAT rewrites it).</p>
<p><b>Messages:</b> request to ff:ff:ff:ff:ff:ff (broadcast, EtherType 0x0806); reply sent unicast back. <b>Gratuitous ARP</b>: a host announces its own IP/MAC unasked, after boot or failover, so neighbours update their caches. <b>Proxy ARP</b>: a router answers for addresses behind it, which can hide a wrong mask.</p>
<p><b>Cache timers:</b> Linux keeps entries REACHABLE for tens of seconds, then STALE and re-checks on use; Cisco routers keep ARP entries 4 hours by default. A switch's MAC table (300 s) and a router's ARP cache (hours) expiring at different times is a known cause of one-way flooding in some designs.</p>`,
 code:[{t:"See ARP happen",src:`ip neigh                                   # REACHABLE, STALE, FAILED, INCOMPLETE
sudo ip neigh flush dev eth1               # clear the cache on one interface
sudo tcpdump -eni eth1 arp                 # -e prints MAC addresses
ping -c1 10.0.10.12                        # watch: request (broadcast) then reply (unicast)
arping -c2 -I eth1 10.0.10.12              # ARP-level ping (iputils)
# Cisco: show ip arp ; show ip arp 10.0.10.12 ; clear ip arp 10.0.10.12`,note:"<code>tcpdump -e</code> is the key flag: without it you never see the MAC addresses that layer 2 actually uses."}],
 breaks:[
 ["Gateway entry FAILED or INCOMPLETE","Layer 2 path to the gateway broken: wrong VLAN, trunk missing the VLAN, cable","Capture: ARP requests leave, no reply. Check VLAN and trunk config (cards 3 and 4)"],
 ["Server replaced, some clients can't reach it for hours","Clients or routers cached the old MAC","<code>ip neigh</code> shows the old MAC; send gratuitous ARP (<code>arping -U</code>) or clear caches"],
 ["Two MACs answer for one IP","Duplicate IP, or ARP spoofing","<code>arping</code> shows replies from two MACs; find both by MAC table lookup"],
 ["Host with a wrong mask still works through the router","Proxy ARP on the router is answering for it","Router ARP table shows its own MAC for remote IPs; fix the mask, then consider disabling proxy ARP"]],
 prod:`<p>When chasing a device, NOC engineers go IP → MAC (router's ARP table) → port (switch MAC table). Failover systems (VRRP in N9, clustered firewalls) depend on gratuitous ARP to move traffic in seconds. In IPv6, neighbour discovery does this job (N2).</p>`,
 apply:`<p>On your machine, flush the ARP cache for your interface, capture with <code>tcpdump -eni</code>, and open a website. Label the ARP request and reply, and show that the frame to the website carries the router's MAC while the IP header carries the website's address.</p>`,
 quiz:[{q:"A host pings 8.8.8.8. What destination MAC is in the frame leaving the host?",o:["8.8.8.8's MAC","Broadcast ff:ff:ff:ff:ff:ff","The default gateway's MAC","The switch's MAC"],a:2,w:"Off-subnet traffic is framed to the gateway; the IP destination stays 8.8.8.8."},
  {q:"Why does a failed-over server send a gratuitous ARP?",o:["To get an IP address","To update neighbours' ARP caches with its MAC for that IP","To find the gateway","To test its cable"],a:1,w:"It tells everyone the IP now lives at this MAC, without waiting for caches to expire."},
  {q:"An ARP request is sent to which destination MAC?",o:["The target's MAC","ff:ff:ff:ff:ff:ff","01:00:5e:00:00:01","The gateway's MAC"],a:1,w:"The requester doesn't know the MAC yet, so it broadcasts; the reply is unicast."}],
 watch:"arp explained gratuitous arp proxy arp wireshark"},

{id:"n4c3",hat:"p",t:"VLANs, access ports and 802.1Q trunks",
 pred:"Two switches each have a PC in VLAN 10 and a PC in VLAN 20, joined by one cable. What must be true of that cable's ports for both VLANs to work, and what would make VLAN 20 alone fail?",
 basics:`<p>A <b>VLAN</b> splits one physical switch into several separate LANs. Ports in VLAN 10 can't talk to ports in VLAN 20 at layer 2. An <b>access port</b> belongs to one VLAN and carries untagged frames to an end device. A <b>trunk</b> carries many VLANs between switches by adding an <b>802.1Q tag</b> to each frame that says which VLAN it belongs to.</p>`,
 why:`<p>VLANs separate departments, guests, phones, cameras and management, and limit how far broadcasts travel. The most common VLAN fault in a NOC is mundane: a new VLAN was created on the access switch but not allowed on the trunk to the core, so devices in it get no DHCP address. It is a generic scenario, and you will see it in your first months. Native VLAN mismatches and leftover VLAN 1 defaults are the next most common, and also security problems.</p>`,
 how:`<p><b>802.1Q tag:</b> 4 bytes inserted after the source MAC: TPID 0x8100, then 3 bits priority (PCP, used by QoS in N9), 1 bit DEI, and a 12-bit <b>VLAN ID</b>: 1 to 4094 usable (0 and 4095 reserved).</p>
<p><b>Access port:</b> receives untagged frames, puts them in its VLAN; strips the tag on the way out. The end device never sees a tag.</p>
<p><b>Trunk:</b> sends tagged frames for each allowed VLAN, plus one <b>native VLAN</b> sent untagged (VLAN 1 by default on Cisco). Both ends must agree on the allowed list and the native VLAN.</p>
<p><b>Rules of thumb:</b> restrict trunks to the VLANs needed (<code>switchport trunk allowed vlan</code>); change the native VLAN to an unused one; don't use VLAN 1 for users; turn off trunk auto-negotiation (DTP) on Cisco with <code>switchport nonegotiate</code>; shut and park unused ports in a dead VLAN. Double-tagging (VLAN hopping) attacks rely on the attacker's access VLAN matching the trunk's native VLAN.</p>
<p><b>One VLAN = one subnet = one gateway</b> is the normal design. Mixing two subnets in one VLAN, or one subnet across two VLANs, causes confusing faults.</p>`,
 code:[{t:"Linux bridge as a VLAN switch (what the lab uses)",src:`ip link add br0 type bridge vlan_filtering 1
ip link set br0 up
for p in eth1 eth2 eth3 eth4; do ip link set "$p" master br0; ip link set "$p" up; done
# access ports: eth2 in VLAN 10, eth3 in VLAN 20 (remove the default VLAN 1)
bridge vlan del dev eth2 vid 1; bridge vlan add dev eth2 vid 10 pvid untagged
bridge vlan del dev eth3 vid 1; bridge vlan add dev eth3 vid 20 pvid untagged
# trunk on eth4: VLANs 10 and 20 tagged
bridge vlan del dev eth4 vid 1; bridge vlan add dev eth4 vid 10; bridge vlan add dev eth4 vid 20
bridge vlan show`,note:"'pvid untagged' makes an access port. A VLAN listed without flags is tagged, which makes a trunk member."},
 {t:"The same on Cisco IOS (practise in Packet Tracer)",src:`vlan 10
 name STAFF
vlan 20
 name VOICE
interface Gi0/2
 switchport mode access
 switchport access vlan 10
interface Gi0/24
 switchport mode trunk
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20
 switchport nonegotiate
end
show vlan brief
show interfaces trunk`,note:"<code>show interfaces trunk</code> lists allowed, active and forwarding VLANs per trunk: the first command for any 'one VLAN doesn't work across switches' ticket."}],
 breaks:[
 ["New VLAN works on one switch, not across switches","VLAN not allowed on the trunk, or not created on the far switch","<code>show interfaces trunk</code> / <code>bridge vlan show dev TRUNK</code>; add the VLAN on both ends"],
 ["Device in the right VLAN gets no DHCP address","Port in the wrong VLAN, or trunk to the DHCP server's side missing the VLAN","<code>show vlan brief</code>, the MAC table, then the trunk path"],
 ["CDP log: native VLAN mismatch","The two trunk ends use different native VLANs; untagged traffic leaks between VLANs","Set the same native VLAN both ends"],
 ["Port won't come up as a trunk to another vendor","DTP auto-negotiation isn't supported by the other side","Configure trunk mode explicitly on both ends"]],
 prod:`<p>Teams keep a VLAN plan alongside the address plan: VLAN ID, name, subnet, gateway, DHCP scope, which switches carry it. Trunks are pruned to the VLANs needed, user ports get a voice VLAN for phones, and changes to trunks are reviewed carefully because one typo (<code>allowed vlan 30</code> instead of <code>allowed vlan add 30</code>) replaces the list and drops every other VLAN.</p>`,
 apply:`<p>Write the VLAN plan for a small office: staff, voice, guest Wi-Fi, cameras, printers and management, each with VLAN ID, name, subnet and gateway. Then write the Cisco trunk config for the uplink, allowing only those VLANs with a parked native VLAN.</p>`,
 quiz:[{q:"How many bits are in the 802.1Q VLAN ID, and how many VLANs are usable?",o:["8 bits, 254","12 bits, 4094","16 bits, 65,534","10 bits, 1022"],a:1,w:"12 bits gives 4096 values; 0 and 4095 are reserved."},
  {q:"An engineer types 'switchport trunk allowed vlan 30' on a trunk carrying 10 and 20. What happens?",o:["VLAN 30 is added","The list becomes only VLAN 30, so 10 and 20 drop","Nothing until reload","An error message"],a:1,w:"Without 'add', the command replaces the allowed list."},
  {q:"Which frames cross a trunk untagged?",o:["None","Frames in the native VLAN","Broadcasts","Frames in VLAN 4095"],a:1,w:"Only the native VLAN is sent untagged; all other VLANs are tagged."}],
 watch:"vlan access port trunk 802.1q native vlan explained"},

{id:"n4c4",hat:"p",t:"Routing between VLANs",
 pred:"Hosts in VLAN 10 and VLAN 20 must talk. What device does that, how many cables does it need, and what IP does each host use as its gateway?",
 basics:`<p>VLANs are separate layer-2 networks, so traffic between them must be <b>routed</b>. Two common ways: a <b>router on a stick</b> (one router port, a trunk, one subinterface per VLAN) or a <b>layer 3 switch</b> with an <b>SVI</b> (a virtual interface per VLAN). Either way, each VLAN's gateway is an IP on that router or switch.</p>`,
 why:`<p>"VLAN 20 can't reach the printer in VLAN 10" is a daily NOC ticket. The cause is usually one of five things in a fixed order: host settings, access port VLAN, trunk allowed list, the gateway interface (missing, down or wrong subnet), or a filter between VLANs. Having that order in your head turns a vague ticket into five quick checks. This is a generic scenario, used throughout the lab.</p>`,
 how:`<p><b>Router on a stick:</b> the switch port to the router is a trunk. The router has subinterfaces, for example <code>eth1.10</code> (VLAN 10, 10.0.10.1/24) and <code>eth1.20</code> (VLAN 20, 10.0.20.1/24). A frame from h1 (VLAN 10) to h2 (VLAN 20) goes up the trunk tagged 10, the router routes it and sends it back down tagged 20. Simple and cheap, but all inter-VLAN traffic shares one link.</p>
<p><b>Layer 3 switch:</b> <code>interface Vlan10</code> with the gateway IP, and <code>ip routing</code> enabled. Routing happens in switch hardware at line rate; this is the normal design in offices and campuses.</p>
<p><b>Packet walk, h1 10.0.10.11 → h2 10.0.20.12:</b> h1 sees h2 is off-subnet, ARPs for 10.0.10.1, sends the frame to the router's MAC in VLAN 10. The router looks up 10.0.20.0/24 (connected on eth1.20), ARPs for h2 in VLAN 20, and forwards with its own MAC as source. Two ARP exchanges, two VLANs, one routing decision.</p>
<p><b>Checklist for "VLAN A can't reach VLAN B":</b> host IP/mask/gateway → access port VLAN → trunk allows both VLANs → gateway interface up with the right subnet → routing enabled → ACL or firewall between VLANs.</p>`,
 code:[{t:"FRR router on a stick (subinterfaces made in Linux, addressed in FRR)",src:`# on the router node (Linux shell)
ip link add link eth1 name eth1.10 type vlan id 10
ip link add link eth1 name eth1.20 type vlan id 20
ip link set eth1 up; ip link set eth1.10 up; ip link set eth1.20 up
sysctl -w net.ipv4.ip_forward=1
# then in vtysh
#   configure terminal
#   interface eth1.10
#    ip address 10.0.10.1/24
#   interface eth1.20
#    ip address 10.0.20.1/24
#   end
#   show interface brief
#   show ip route connected`,note:"The switch port facing eth1 must be a trunk carrying VLANs 10 and 20 tagged."},
 {t:"Cisco: router on a stick and SVI versions",src:`! router on a stick
interface Gi0/0.10
 encapsulation dot1Q 10
 ip address 10.0.10.1 255.255.255.0
interface Gi0/0.20
 encapsulation dot1Q 20
 ip address 10.0.20.1 255.255.255.0
! layer 3 switch
ip routing
interface Vlan10
 ip address 10.0.10.1 255.255.255.0
 no shutdown`,note:"An SVI stays down until the VLAN exists and at least one port in it is up (a common surprise in Packet Tracer)."}],
 breaks:[
 ["Hosts reach their gateway but not the other VLAN","Routing off (ip_forward=0, no 'ip routing'), or the other gateway interface down","<code>sysctl net.ipv4.ip_forward</code>; <code>show ip route</code> lists both connected subnets?"],
 ["One VLAN can't reach its own gateway","Subinterface tagged with the wrong VLAN ID, or VLAN missing on the trunk","<code>ip -d link show eth1.20</code> shows the VLAN id; <code>tcpdump -eni eth1 vlan</code> shows tags arriving"],
 ["SVI shows down/down","VLAN not created, or no active port in it","<code>show vlan brief</code>; bring up a port in the VLAN"],
 ["Inter-VLAN traffic slow at busy times","Router on a stick: one link carries all routed traffic twice","Interface load on the trunk; move routing to a layer 3 switch"]],
 prod:`<p>Campus networks route between VLANs on layer 3 switches (distribution or core), often with a firewall between sensitive zones such as servers, cameras and guests. Router on a stick remains common in small branches and in labs. Gateway redundancy (two layer 3 switches sharing one gateway IP with VRRP or HSRP) comes in N9.</p>`,
 apply:`<p>In the lab, trace one ping from h1 (VLAN 10) to h4 (VLAN 20 on the other switch). Capture with <code>tcpdump -eni</code> on the trunk links and show the VLAN tag changing from 10 to 20 at the router, and the source MAC changing to the router's.</p>`,
 quiz:[{q:"In router on a stick, how does the router know which VLAN a frame belongs to?",o:["By the source IP","By the 802.1Q tag on the trunk","By the MAC address","It doesn't need to"],a:1,w:"Each subinterface matches one VLAN tag on the trunk."},
  {q:"h1 in VLAN 10 pings h2 in VLAN 20. What does h1 ARP for?",o:["h2's IP","Its default gateway's IP","The switch","Nothing; it uses broadcast"],a:1,w:"h2 is off-subnet, so h1 needs the gateway's MAC."},
  {q:"Both gateways answer pings, but VLAN 10 still can't reach VLAN 20 through a Linux router. Most likely?",o:["Wrong VLAN on the trunk","IP forwarding disabled on the router","Duplex mismatch","DNS"],a:1,w:"Reaching both gateways proves layer 2 on both sides; the router isn't forwarding between them."}],
 watch:"inter vlan routing router on a stick vs layer 3 switch svi"}
],
lab:{t:"Two switches, two VLANs, one router on a stick",where:"~/pitstop-labs/net/n4",
 pred:"VLAN 10 works across both switches at the start, VLAN 20 doesn't. Name three places the fault could be before you look.",
 setupNote:`<p>Containerlab on Linux (Docker, containerlab, sudo). About 1.5 GB RAM. Nodes: <b>sw1</b> and <b>sw2</b>, Linux nodes (ghcr.io/hellt/network-multitool or Alpine with iproute2 and bridge) each running a VLAN-filtering bridge br0; <b>r1</b> (FRR, quay.io/frrouting/frr) router on a stick on sw1:eth1, with eth1.10 = 10.0.10.1/24 configured and eth1.20 missing; hosts <b>h1</b> (VLAN 10, 10.0.10.11) and <b>h2</b> (VLAN 20, 10.0.20.12) on sw1:eth2 and eth3; <b>h3</b> (VLAN 10, 10.0.10.13) and <b>h4</b> (VLAN 20, 10.0.20.14) on sw2:eth2 and eth3; trunk sw1:eth4 to sw2:eth1. Planted faults: the sw1 trunk allows only VLAN 10, and sw2's host ports are still in default VLAN 1. Packet Tracer alternative: two 2960 switches, one 2911 router, four PCs, same plan.</p>`,
 setup:`cd ~/pitstop-labs/net/n4 && ./up.sh
docker exec -it clab-n4-sw1 sh
docker exec -it clab-n4-r1 vtysh`,
 steps:[
 {s:"Map it: on sw1 and sw2 run <code>bridge vlan show</code> and <code>bridge fdb show br br0</code>. On r1 run <code>show interface brief</code>. Draw the topology with VLANs per port and mark everything that disagrees with the plan.",ok:"A diagram listing each port as access (VLAN n) or trunk (VLANs ...), with the planted faults circled.",h:["A port showing 'PVID Egress Untagged' is acting as an access port in that VLAN.","Compare the trunk's VLAN list on both ends."]},
 {s:"MAC learning: flush sw1's FDB (<code>bridge fdb flush dev eth2</code> etc., or restart the bridge), ping h3 from h1, and record entries as they appear, with VLAN IDs. Capture on the trunk with <code>tcpdump -eni eth4</code> and find the VLAN 10 tag on the ARP broadcast.",ok:"FDB entries for h1 and h3 learned in VLAN 10 on the right ports, and a captured frame showing 'vlan 10'.",h:["<code>bridge monitor fdb</code> in a second shell shows learning live."]},
 {s:"Fix VLAN 20 at layer 2: put sw2's host ports in their VLANs, add VLAN 20 to the trunk on both switches. Prove h2 and h4 can ping each other.",ok:"h2 pings h4; <code>bridge vlan show</code> on both trunk ends lists 10 and 20 tagged.",h:["Remove VLAN 1 from access ports: <code>bridge vlan del dev eth3 vid 1</code>.","The trunk needs VLAN 20 on sw1:eth4 and sw2:eth1."]},
 {s:"Inter-VLAN routing: add eth1.20 on r1 (Linux VLAN device, then the address in vtysh), make sure sw1:eth1 is a trunk for 10 and 20, and check forwarding. Ping h4 from h1.",ok:"h1 pings h4 across VLANs; <code>show ip route connected</code> on r1 lists both subnets.",h:["<code>ip link add link eth1 name eth1.20 type vlan id 20</code> on r1's shell.","If gateways answer but VLANs can't reach each other, check <code>sysctl net.ipv4.ip_forward</code> on r1."]},
 {s:"Trace and verify: capture on sw1:eth1 while h1 pings h4 and show the tag change from 10 to 20 and the MAC change. Then run <code>./check.sh</code>.",ok:"Capture explained line by line, and <code>./check.sh</code> passes (same-VLAN pings across the trunk, inter-VLAN pings through r1, access ports have no VLAN 1, trunk carries exactly 10 and 20).",h:["<code>tcpdump -eni eth1 icmp</code> on sw1 shows both tagged directions."]}
 ],
 accept:["Topology diagram with VLANs, trunks, gateways and the two planted faults marked.","The final bridge and FRR configs, saved as a script that rebuilds the switches from scratch.","A capture excerpt showing one ping crossing from VLAN 10 to VLAN 20, with each frame labelled (tag, source MAC, destination MAC)."],
 stretch:"Add a VLAN 99 for management on both switches and the trunk, give sw1 and sw2 an address in it, and make sure no user VLAN can reach it. Then set the trunk's native VLAN to an unused ID and explain why that blocks double-tagging attacks.",
 done:"Paste ./check.sh output, your diagram, and the labelled capture."},
boss:["Explain, without notes, what a switch does with a frame for an unknown destination, a broadcast, and a known destination, and how it learns.","Walk a ping from a host in VLAN 10 to a host in VLAN 20 on another switch through a router on a stick: every ARP, every tag, every MAC change.","A new VLAN works on one access switch but devices in it on the next switch get no DHCP. List your checks in order with the command for each."]
});
