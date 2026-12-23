/* Lap: Spanning tree and loops (n5). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n5",track:"net",name:"Spanning tree and loops",
goal:"Explain why a layer-2 loop melts a network, cause a broadcast storm in the lab and stop it, and predict which switch becomes root and which port blocks.",
res:[["Linux kernel docs: bridge, including STP","https://www.kernel.org/doc/html/latest/networking/bridge.html"],["bridge(8) man page: port state, cost, priority, guard, root_block","https://man7.org/linux/man-pages/man8/bridge.8.html"],["ip-link(8): bridge options (stp_state, priority, forward_delay)","https://man7.org/linux/man-pages/man8/ip-link.8.html"],["Containerlab documentation","https://containerlab.dev/"],["Cisco Packet Tracer (Rapid PVST+, PortFast, BPDU guard practice)","https://www.netacad.com/cisco-packet-tracer"],["Cisco CCNA exam topics","https://learningnetwork.cisco.com/s/ccna-exam-topics"],["Videos: spanning tree root bridge election and port roles","https://www.youtube.com/results?search_query=spanning+tree+protocol+root+bridge+election+port+roles+ccna"]],
work:"With permission and read-only access, run show spanning-tree summary and show spanning-tree vlan 1 (or your user VLAN) on an access switch. Write down which switch is root, whether the mode is PVST, Rapid PVST or MST, which ports are blocking or alternate, and whether user ports have PortFast and BPDU guard. Ask a network engineer why the root is where it is.",
cards:[
{id:"n5c1",hat:"p",t:"Why a layer-2 loop takes everything down",
 pred:"A cable is plugged into two wall sockets that lead to the same switch, with no loop protection. One PC sends one ARP broadcast. What happens in the next second, and why doesn't it fade away on its own?",
 basics:`<p>A <b>loop</b> exists when there are two or more paths between switches. Loops are useful for redundancy, but Ethernet frames have <b>no TTL</b> (time to live) field, so a broadcast caught in a loop is copied and forwarded forever. That is a <b>broadcast storm</b>. Spanning Tree Protocol (STP) exists to break loops by blocking ports.</p>`,
 why:`<p>In November 2002, Beth Israel Deaconess Medical Center in Boston lost most of its network for about four days. The hospital's CIO, John Halamka, described it publicly afterwards (CIO magazine ran the story as "All Systems Down" in 2003): the network had grown into a large flat layer-2 design, and spanning tree could not keep it stable once heavy traffic arrived. Staff went back to paper orders and runners. The lasting fix was a redesign with routed (layer 3) boundaries, so a layer-2 problem could not spread across the whole campus. It is still the standard lesson in why loops and flat networks are dangerous.</p>`,
 how:`<p><b>Three things go wrong at once in a loop:</b></p>
<table><tbody>
<tr><td>Broadcast storm</td><td>Each switch floods every broadcast out all other ports, including back into the loop. Copies multiply until links and switch CPUs are saturated.</td></tr>
<tr><td>MAC table instability</td><td>Copies of a host's frames arrive on different ports, so the switch keeps moving that MAC between ports ("MAC flapping") and sends traffic the wrong way.</td></tr>
<tr><td>Duplicate frames</td><td>Hosts receive the same frame several times; protocols and CPUs struggle.</td></tr>
</tbody></table>
<p><b>Why it doesn't stop:</b> IP packets have a TTL that routers decrement, so a routing loop eventually drops packets. Ethernet frames have nothing like that; switches forward them unchanged.</p>
<p><b>Why it hurts everyone:</b> broadcasts go to every port in the VLAN, so every host's CPU and every link in the VLAN suffers, and a switch's management CPU (which handles broadcasts like ARP) can lock up, so you can't even log in to fix it.</p>`,
 code:[{t:"Spot a storm from a Linux host or bridge",src:`# broadcast/multicast and total packet rates on an interface, sampled twice
IF=eth1
a=$(cat /sys/class/net/$IF/statistics/rx_packets); sleep 1; b=$(cat /sys/class/net/$IF/statistics/rx_packets)
echo "packets/s: $((b - a))"
ip -s link show $IF                 # 'mcast' counts multicast and broadcast received
bridge monitor fdb                  # MACs jumping between ports = a loop
top -bn1 | head -15                 # CPU on the bridge or host
# Cisco: show interfaces | include rate|broadcast ; show mac address-table move update ;
#        show logging | include MACFLAP`,note:"In a storm, packets per second on every port in the VLAN jump by orders of magnitude, and MACFLAP or 'host moving' messages fill the switch log."}],
 breaks:[
 ["Whole VLAN unusable, switch CPU at 100 percent, can't log in","Broadcast storm from a loop","Console in (not SSH); find ports with huge broadcast rates; shut one link in the loop"],
 ["Switch log full of MAC flapping between two ports","Loop through those ports","The two ports named in the log are in the loop; trace where they lead"],
 ["Storm started when someone connected a small desk switch","Desk switch has two cables back to the wall, or loops through an IP phone","Find the port where the new device appeared (MAC table, LLDP); BPDU guard would have shut it (card 3)"]],
 prod:`<p>Modern designs keep layer-2 domains small: VLANs end at the access or distribution layer and everything above is routed. Where layer 2 must span switches, teams run Rapid STP everywhere, put user ports in PortFast with BPDU guard, and add storm control as a safety net. Many data centres replace STP with routed fabrics or link aggregation, which keeps redundancy without blocked links.</p>`,
 apply:`<p>Draw three switches in a triangle with a PC on one of them. Track one ARP broadcast through the first three forwarding steps and count the copies after each step. Then mark which single port, if blocked, would stop the storm.</p>`,
 quiz:[{q:"Why does a broadcast in a layer-2 loop circulate forever?",o:["Switches retransmit lost frames","Ethernet frames have no TTL, so nothing drops them","ARP keeps resending","STP sends it back"],a:1,w:"IP has a TTL; Ethernet doesn't. Switches forward the frame unchanged each time."},
  {q:"Which symptom points most directly to a loop rather than congestion?",o:["High latency to one website","MAC addresses flapping between two ports","CRC errors on one port","DHCP pool full"],a:1,w:"Copies of the same frames arriving on different ports make the switch move MACs back and forth."},
  {q:"During a storm, SSH to the switch times out. Best way in?",o:["Wait for it to clear","The console port","Reboot the core","Telnet"],a:1,w:"The console doesn't depend on the flooded network."}],
 watch:"broadcast storm layer 2 loop explained mac flapping"},

{id:"n5c2",hat:"p",t:"How spanning tree picks a root and blocks ports",
 pred:"Three switches, all with default priority, are in a triangle. Which one becomes root? On each non-root switch, which port is kept, and where does the block happen?",
 basics:`<p><b>Spanning Tree Protocol</b> (IEEE 802.1D) makes switches agree on one loop-free tree. They elect a <b>root bridge</b>, each other switch picks its best path to the root, and any port that would create a loop is <b>blocked</b>. Switches exchange <b>BPDUs</b> (bridge protocol data units) every 2 seconds to do this.</p>`,
 why:`<p>Spanning tree runs by default on almost every managed switch, and it decides which links actually carry traffic. If the root ends up on an old access switch in a corner (because it has the lowest MAC address), all traffic bends through it. That is a generic but classic misdesign, and it is why engineers always set the root deliberately. Predicting STP's choices is a standard CCNA skill and a daily NOC one.</p>`,
 how:`<p><b>1. Elect the root:</b> lowest <b>bridge ID</b> wins. Bridge ID = priority (default 32768, set in steps of 4096) + MAC address. With equal priorities, the <b>lowest MAC</b> wins. (Cisco adds the VLAN number to the priority, so VLAN 1 shows 32769.)</p>
<p><b>2. Root port</b> on every non-root switch: the port with the lowest total <b>path cost</b> to the root. Ties break on the neighbour's bridge ID, then the neighbour's port ID.</p>
<p><b>3. Designated port</b> on every link: the end with the lowest cost to the root (all ports on the root are designated).</p>
<p><b>4. Everything else blocks.</b> In a triangle, the link between the two non-root switches has one blocked end: the switch with the higher bridge ID blocks.</p>
<table><tbody>
<tr><td>Link speed</td><td>10 Mbps</td><td>100 Mbps</td><td>1 Gbps</td><td>10 Gbps</td></tr>
<tr><td>802.1D short cost</td><td>100</td><td>19</td><td>4</td><td>2</td></tr>
</tbody></table>
<p>(Newer "long" costs are 20,000 for 1 Gbps and 2,000 for 10 Gbps; all switches must use the same method.)</p>
<p><b>Classic STP timers and states:</b> blocking → listening (15 s forward delay) → learning (15 s) → forwarding. Max age 20 s. A failure that has to wait out max age takes up to <b>50 s</b> to recover; a new link takes 30 s to forward. That slowness is why Rapid STP exists (card 3).</p>`,
 code:[{t:"Kernel STP on a Linux bridge (what the lab uses)",src:`ip link set br0 type bridge stp_state 1            # enable 802.1D STP
ip link set br0 type bridge priority 4096           # make this switch the root (lower wins)
ip -d link show br0 | grep -oE '(bridge_id|root_id|root_port|root_path_cost) [^ ]*'
bridge -d link show                                 # each port: state forwarding/blocking/..., cost, priority
bridge link set dev eth2 cost 50                    # raise a port's cost to move the blocked port
# Cisco: spanning-tree vlan 1 root primary   (or: spanning-tree vlan 1 priority 4096)
#        show spanning-tree vlan 1 ; show spanning-tree root`,note:"Linux shows bridge IDs as priority.MAC in hex, for example 1000.aa:c1:ab:00:00:01 for priority 4096."}],
 breaks:[
 ["Traffic takes a long, odd path through an old switch","That switch became root by lowest MAC","<code>show spanning-tree root</code>; set primary and secondary root on core switches"],
 ["New link blocks instead of the old one","Costs or bridge IDs favour the old path","Compare root path cost per port; adjust cost or priority deliberately"],
 ["Hosts take 30 s to get a link (DHCP times out at boot)","Classic STP listening and learning on an access port","Use PortFast (edge port) on host ports, or run RSTP"],
 ["Root changes every time a switch reboots","No priorities set, so election depends on MACs","Set priorities: 4096 on primary core, 8192 on secondary"]],
 prod:`<p>Standard practice: put the root on the core or distribution switch (priority 4096), a secondary root on its partner (8192), and leave access switches at default. Document the expected root and blocked links per VLAN, and alert on topology changes (frequent TCNs mean a flapping port somewhere).</p>`,
 apply:`<p>For a square of four switches A, B, C, D (A–B, B–C, C–D, D–A, all 1 Gbps) with MACs ending 01, 02, 03, 04 and default priorities, work out the root, every root port, every designated port and the blocked port. Then make C the root and redo it.</p>`,
 quiz:[{q:"All switches use priority 32768. Which becomes root?",o:["The one with the highest MAC","The one with the lowest MAC","The one with the most ports","The newest one"],a:1,w:"Bridge ID = priority + MAC. Equal priority, so the lowest MAC wins."},
  {q:"Under classic 802.1D, how long does a new port take to start forwarding?",o:["Immediately","About 2 s","About 30 s (listening + learning)","About 2 minutes"],a:2,w:"Two forward-delay periods of 15 s each."},
  {q:"On a triangle with root S1, which link has a blocked port?",o:["S1–S2","S1–S3","S2–S3, at the switch with the higher bridge ID","None; triangles are loop-free"],a:2,w:"Both non-root switches use their direct link to S1 as root port; the S2–S3 link is redundant, and the worse switch blocks its end."}],
 watch:"spanning tree root bridge election root port designated port blocked port example"},

{id:"n5c3",hat:"p",t:"Rapid STP, edge ports and the guard features",
 pred:"A user plugs a small home switch into their desk port, and it starts sending BPDUs with priority 0. What happens to your network, and which feature on the access port would have stopped it?",
 basics:`<p><b>Rapid STP</b> (RSTP, 802.1w, now part of 802.1D-2004) converges in about a second or two instead of 30 to 50. <b>Edge ports</b> (Cisco: PortFast) go straight to forwarding because they face hosts, not switches. <b>Guard</b> features protect the tree from devices that shouldn't take part in it.</p>`,
 why:`<p>Without guards, any device that speaks STP can change your topology. A generic but well-known scenario: someone connects a switch with priority 0 to an access port; it wins the root election, the core starts sending traffic through a desk switch, and the whole campus slows down. BPDU guard on access ports turns that into "one port shut down, one log message".</p>`,
 how:`<p><b>RSTP port roles:</b> root, designated, <b>alternate</b> (a ready backup path to the root) and <b>backup</b>. States are just discarding, learning, forwarding. When the root port fails, the alternate takes over almost immediately, and new links use a quick proposal/agreement handshake instead of timers.</p>
<p><b>Per-VLAN variants:</b> Cisco runs one tree per VLAN: PVST+ (classic) and <b>Rapid PVST+</b> (default on many current Cisco switches). <b>MSTP</b> (802.1s) maps many VLANs onto a few trees and is the multi-vendor choice.</p>
<table><tbody>
<tr><td>PortFast / edge port</td><td>Host port forwards immediately; no topology change on link flap</td></tr>
<tr><td>BPDU guard</td><td>Shut (err-disable) the port if any BPDU arrives: for host ports</td></tr>
<tr><td>Root guard</td><td>Block the port if a superior BPDU arrives: keeps the root where you put it</td></tr>
<tr><td>Loop guard</td><td>If BPDUs stop on a blocked port, don't move it to forwarding (protects against one-way links)</td></tr>
<tr><td>BPDU filter</td><td>Stops sending and receiving BPDUs: dangerous, can hide loops; avoid unless you know why</td></tr>
</tbody></table>
<p><b>Linux equivalents:</b> the kernel bridge runs classic STP only; RSTP or MSTP needs the userspace daemon mstpd. Per-port <code>guard on</code> is BPDU guard (the port is disabled when a BPDU arrives), <code>root_block on</code> is root guard.</p>`,
 code:[{t:"Cisco access and uplink protection (Packet Tracer supports these)",src:`spanning-tree mode rapid-pvst
! on the core switch only:
spanning-tree vlan 10,20 root primary
interface range Gi1/0/1 - 46
 switchport mode access
 spanning-tree portfast
 spanning-tree bpduguard enable
interface Gi1/0/48
 ! downlink toward a switch that must never be root
 spanning-tree guard root
end
show spanning-tree summary
show interfaces status err-disabled`,note:"Err-disabled ports stay down until someone runs shutdown / no shutdown, or errdisable recovery is configured."},
 {t:"Linux bridge equivalents",src:`bridge link set dev eth3 guard on        # BPDU guard: host port
bridge link set dev eth4 root_block on   # root guard: downlink
bridge -d link show dev eth3             # shows 'guard on' and the port state
# a disabled port comes back with: ip link set eth3 down; ip link set eth3 up`,note:"Test BPDU guard in the lab by making a host run its own STP bridge on the port and watching the switch port go to disabled."}],
 breaks:[
 ["Access port suddenly err-disabled","BPDU guard caught a switch or a bridging device (VM host, phone in bridge mode)","<code>show interfaces status err-disabled</code> and the log; remove the device, then re-enable the port"],
 ["Root moved to an access switch","A device with lower priority joined, no root guard","<code>show spanning-tree root</code> shows the new root and port; add root guard on downlinks, BPDU guard on access"],
 ["Loop appeared after a fibre went one-way","Blocked port stopped hearing BPDUs and started forwarding","Enable loop guard (and UDLD on Cisco fibre links)"],
 ["Mixed vendors, VLANs blocked oddly","PVST+ on one side, MSTP or RSTP on the other","Standardise the STP mode, or configure MST regions carefully"]],
 prod:`<p>A typical campus template: Rapid PVST+ or MSTP; root and secondary on the core pair; every user port with PortFast and BPDU guard; root guard on downlinks to access switches; errdisable recovery after a few minutes for BPDU guard if the team prefers self-healing. Templates live in config management so every switch gets the same protection.</p>`,
 apply:`<p>Write an access switch template (Cisco syntax) for 48 user ports and 2 uplinks with Rapid PVST+, PortFast, BPDU guard and loop guard on the uplinks. For each line, write one sentence on the failure it prevents.</p>`,
 quiz:[{q:"Which feature shuts an access port when a BPDU arrives on it?",o:["Root guard","BPDU guard","Loop guard","BPDU filter"],a:1,w:"BPDU guard err-disables the port; root guard only blocks superior BPDUs."},
  {q:"Why is PortFast safe on host ports but dangerous on switch-to-switch links?",o:["Hosts don't need VLANs","Hosts can't create loops, but a switch link that skips STP checks can","PortFast lowers speed","It disables BPDUs"],a:1,w:"PortFast skips listening and learning; on a link to another switch that can create a loop before STP blocks it."},
  {q:"Roughly how fast does RSTP replace a failed root port with an alternate?",o:["50 s","30 s","About a second or two","It never does"],a:2,w:"The alternate port is pre-computed and moves to forwarding almost immediately."}],
 watch:"rstp rapid pvst portfast bpdu guard root guard explained"},

{id:"n5c4",hat:"p",t:"Finding and stopping a storm in production",
 pred:"Every user in one building reports the network is down, the access switches' CPUs are at 100 percent, and SSH is timing out. What are your first three moves?",
 basics:`<p>A loop in production rarely announces itself as a loop. It shows up as "everything is down", high CPU, and full links. Stopping it fast means breaking the loop first (shut one port), and understanding it second.</p>`,
 why:`<p>Storms are among the fastest outages to spread and among the fastest to fix once found. This is a generic but typical NOC scenario: during an office move, someone plugs a patch cord between two wall sockets "to tidy it", or an IP phone and PC are cabled into each other in a loop, on a switch where BPDU guard was never enabled. The difference between a five-minute and a five-hour outage is a practised method.</p>`,
 how:`<p><b>The method:</b></p>
<table><tbody>
<tr><td>1. Get in</td><td>Console cable, or out-of-band management, because the in-band network is flooded.</td></tr>
<tr><td>2. Find hot ports</td><td>Look for ports with huge input broadcast rates (<code>show interfaces | include line protocol|broadcast|input rate</code>) and the MACFLAP log, which names two ports.</td></tr>
<tr><td>3. Break the loop</td><td>Shut one of the suspect ports, preferably an access port, not an uplink. Watch CPU and rates fall within seconds.</td></tr>
<tr><td>4. Trace and fix</td><td>Follow the port to the desk, find the cable or device, remove it.</td></tr>
<tr><td>5. Prevent</td><td>BPDU guard on access ports, storm control, RSTP; write a short postmortem.</td></tr>
</tbody></table>
<p><b>Storm control</b> (Cisco: <code>storm-control broadcast level 1.00</code>) drops broadcast traffic above a percentage of link bandwidth on a port. It doesn't fix the loop, but it keeps a storm from taking the CPU and the rest of the VLAN with it. Set it with care: 1 percent of a 1 Gbps port is 10 Mbps of broadcasts, plenty for normal ARP and DHCP.</p>
<p><b>Why it may happen even with STP:</b> unmanaged switches that drop BPDUs, BPDU filter configured, one-way fibre links, or a device bridging two ports (a VM host or a misconfigured server with two NICs bridged).</p>`,
 code:[{t:"Storm triage commands (Cisco) and the Linux lab equivalents",src:`! Cisco
show processes cpu sorted | include CPU
show logging | include MACFLAP|LOOP|STORM
show interfaces counters | include Gi1/0/1[0-9]
show spanning-tree detail | include ieee|occurr|from|is exec
interface Gi1/0/17
 shutdown
! prevention on access ports
interface range Gi1/0/1 - 46
 storm-control broadcast level 1.00
 storm-control action trap
! Linux lab: per-port packet rate and the fix
for p in eth1 eth2 eth3; do echo "$p $(cat /sys/class/net/$p/statistics/rx_packets)"; done
ip link set eth3 down`,note:"'show spanning-tree detail' tells you how many topology changes happened and which port last caused one: a quick pointer to a flapping or looped port."}],
 breaks:[
 ["Storm stops when you shut a port, comes back when you re-enable it","The loop is through that port's far side","Trace the cable to the desk; look for two connections from the same device or a desk switch"],
 ["Storm with STP running everywhere","An unmanaged switch or bridging device drops BPDUs, or BPDU filter is on","Find the port with MAC flapping; check for BPDU filter; enable BPDU guard on access ports"],
 ["Storm control drops ARP during normal busy hours","Threshold too low","Check normal broadcast rates in monitoring first; raise the level"],
 ["Topology changes every few minutes, no storm","A port without PortFast flapping (desk PC sleeping)","<code>show spanning-tree detail</code> names the port; enable PortFast on host ports"]],
 prod:`<p>NOCs keep console or out-of-band access to every core and distribution switch for exactly this. Monitoring alerts on broadcast rate spikes, CPU and STP topology change counts. After a storm, the postmortem usually ends with the same three actions: BPDU guard on every access port, storm control, and a check that no unmanaged switches are in use.</p>`,
 apply:`<p>Write a one-page storm runbook for your lab network: how to get in, which commands to run, what to look for in the output, which port to shut first and why, and what to configure afterwards. You will test it in the lab.</p>`,
 quiz:[{q:"In a storm, what should you shut first if you have the choice?",o:["The core uplink","An access port named in the MAC flapping logs","All ports","The management VLAN"],a:1,w:"Shut the smallest thing that breaks the loop; an access port named in the logs is the usual culprit."},
  {q:"What does storm control do?",o:["Prevents loops","Drops broadcast or multicast above a set rate on a port","Speeds up STP","Encrypts BPDUs"],a:1,w:"It limits the damage of a storm, but the loop still has to be found and removed."},
  {q:"A loop forms through a cheap desk switch even though STP is enabled on all managed switches. Most likely reason?",o:["STP only works on fibre","The desk switch doesn't pass BPDUs, so managed switches don't see the loop","VLAN 1 is used","DHCP snooping is off"],a:1,w:"If BPDUs don't cross the loop, STP can't detect it. BPDU guard and storm control help here."}],
 watch:"troubleshoot broadcast storm switch loop storm control cisco"}
],
lab:{t:"Melt a triangle, then let spanning tree save it",where:"~/pitstop-labs/net/n5",
 pred:"With STP off, the sw2–sw3 link is brought up for 15 seconds. Predict the packets per second you will see on sw1's ports, what h1's ping to h2 will do, and what happens to the MAC tables.",
 setupNote:`<p>Containerlab on Linux (Docker, containerlab, sudo). About 1.5 GB RAM; the storm step uses a lot of CPU for a few seconds, so close heavy apps. Nodes: <b>sw1</b>, <b>sw2</b>, <b>sw3</b>, Linux nodes (ghcr.io/hellt/network-multitool or Alpine with iproute2) each with a bridge br0, cabled in a triangle (sw1:eth1–sw2:eth1, sw1:eth2–sw3:eth1, sw2:eth2–sw3:eth2); hosts <b>h1</b> on sw1:eth3 (10.0.0.1/24), <b>h2</b> on sw2:eth3 (10.0.0.2/24), <b>h3</b> on sw3:eth3 (10.0.0.3/24). At start STP is off on all bridges and the sw2–sw3 link is down, so there is no loop. <code>./storm.sh</code> brings that link up for 15 seconds and then down again, as a safety limit. <code>./rogue.sh</code> makes h1 run its own STP bridge with priority 0 on its port. The lab uses the kernel's classic STP; Packet Tracer is the alternative for Rapid PVST+, PortFast and Cisco BPDU guard.</p>`,
 setup:`cd ~/pitstop-labs/net/n5 && ./up.sh
docker exec -it clab-n5-sw1 sh
docker exec -it clab-n5-h1 sh`,
 steps:[
 {s:"Baseline: start <code>ping -D 10.0.0.2</code> on h1 and record packets per second on sw1's three ports (sample rx_packets twice, one second apart). Record sw1's FDB.",ok:"Baseline rates (tiny) and an FDB with each host's MAC on one port.",h:["The counter-sampling loop from card 4 works inside the switch node."]},
 {s:"Storm: write your prediction, then run <code>./storm.sh</code>. During the 15 seconds, sample rates on sw1, watch <code>bridge monitor fdb</code>, and watch h1's ping.",ok:"Measured packets per second during the storm (orders of magnitude above baseline), MAC moves seen in the FDB monitor, and what the ping did. Prediction compared with the result.",h:["If the laptop struggles, that is the lesson: the switch CPUs in a real storm suffer the same way.","After 15 s storm.sh takes the link down; rates should fall at once."]},
 {s:"Spanning tree: enable STP on all three bridges, then bring the sw2–sw3 link up permanently (<code>ip link set eth2 up</code> on both). Every 5 seconds for 40 seconds, record port states with <code>bridge -d link show</code>. Identify the root, each root port, and the blocked port.",ok:"A timeline of port states through listening and learning to forwarding (about 30 s), the root named with its bridge ID, and exactly one blocked port, matching your prediction from bridge IDs.",h:["<code>ip -d link show br0</code> shows bridge_id and root_id.","Predict the blocked port first from the MACs, then check."]},
 {s:"Take control: make sw1 the root with priority 4096; predict which port now blocks; verify. Then raise a cost to move the blocked port somewhere else and explain why it moved.",ok:"sw1 is root; the blocked port is where you predicted; after the cost change it moves, with your explanation in terms of root path cost.",h:["<code>ip link set br0 type bridge priority 4096</code> on sw1.","<code>bridge link set dev ethX cost N</code>"]},
 {s:"Failure and guard: with ping running from h2 to h3, take down a forwarding link in the tree and time the outage from ping -D timestamps. Then enable <code>guard on</code> for every host port, run <code>./rogue.sh</code>, and show sw1 disabling h1's port. Then run <code>./check.sh</code>.",ok:"Measured convergence time (tens of seconds with classic STP) and the reason; h1's port disabled by the guard; <code>./check.sh</code> passes (STP on everywhere, sw1 root at 4096, one blocked port, guard on host ports, h2 and h3 reachable).",h:["Classic STP waits for max age and forward delays; compare with what RSTP would do.","After the guard test, stop rogue.sh and bounce h1's port to restore it."]}
 ],
 accept:["Storm evidence: baseline vs storm packet rates, MAC flapping lines, ping behaviour.","STP evidence: root, roles and the blocked port before and after your changes, each matching a written prediction.","Your storm runbook from card 4, tested against this lab, with one correction you made after testing it."],
 stretch:"Run mstpd (userspace RSTP for Linux bridges) on the three switches, repeat the link-failure test, and compare convergence time with the kernel's classic STP. Or build the same triangle in Packet Tracer with Rapid PVST+ and compare.",
 done:"Paste ./check.sh output, your storm measurements and your convergence time."},
boss:["Explain, without notes, why a layer-2 loop causes a broadcast storm and MAC flapping, and why it never fades away on its own.","Given four switches in a square with known MACs and priorities, name the root, the root ports, the designated ports and the blocked port, with reasons.","You are paged: one building is down and the access switches' CPUs are at 100 percent. Talk through your first ten minutes, command by command."]
});
