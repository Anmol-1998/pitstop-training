/* Lap: Routing basics (n7). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n7",track:"net",name:"Routing basics",
goal:"Read any routing table, predict the path a packet will take by longest prefix match, configure static and floating static routes, and find routing loops and missing return routes.",
res:[["FRR docs: static routes (staticd)","https://docs.frrouting.org/en/latest/static.html"],["FRR docs: zebra, the routing table and show ip route","https://docs.frrouting.org/en/latest/zebra.html"],["RFC 1812: requirements for IPv4 routers","https://www.rfc-editor.org/rfc/rfc1812"],["RIPE NCC: YouTube hijacking, a RIPE NCC RIS case study (2008)","https://www.ripe.net/publications/news/industry-developments/youtube-hijacking-a-ripe-ncc-ris-case-study"],["ip-route(8) man page","https://man7.org/linux/man-pages/man8/ip-route.8.html"],["Containerlab documentation","https://containerlab.dev/"],["Cisco CCNA exam topics","https://learningnetwork.cisco.com/s/ccna-exam-topics"],["Videos: routing table, longest prefix match, administrative distance","https://www.youtube.com/results?search_query=routing+table+longest+prefix+match+administrative+distance+ccna"]],
work:"With permission and read-only access, run show ip route (or ip route on a Linux server) on one router or server at work. Identify the default route, two connected routes, any static routes, and which protocol supplied the rest. For one internal destination, predict the next hop by longest prefix match, then confirm with show ip route ADDRESS or ip route get ADDRESS. Change nothing.",
cards:[
{id:"n7c1",hat:"p",t:"What a router does: the routing table and longest prefix match",
 pred:"A router has routes for 10.0.0.0/8, 10.1.0.0/16, 10.1.2.0/24 and 0.0.0.0/0. Which one is used for a packet to 10.1.2.77? To 10.1.9.1? To 8.8.8.8?",
 basics:`<p>A <b>router</b> connects networks. For every packet it looks up the destination IP in its <b>routing table</b>, picks a route, and sends the packet to that route's <b>next hop</b> out of an interface. When several routes match, the <b>most specific one</b> (longest prefix) wins.</p>`,
 why:`<p>Longest prefix match decides where traffic goes, on a home router and on the whole internet. On 24 February 2008, Pakistan Telecom announced 208.65.153.0/24, part of YouTube's address space, intending to block YouTube inside Pakistan. The announcement leaked to the global internet. Because a /24 is more specific than the /22 YouTube was announcing, routers worldwide preferred it, and much of the world's YouTube traffic went to Pakistan for about two hours. RIPE NCC published a timeline from its route collectors (in this lap's resources). The same rule picks the path in every lab you build.</p>`,
 how:`<p><b>Where routes come from:</b></p>
<table><tbody>
<tr><td>C / L</td><td>Connected and local: every up interface with an address adds its subnet (C) and its own /32 (L on Cisco)</td></tr>
<tr><td>S</td><td>Static: typed by an engineer</td></tr>
<tr><td>O, B, R, D</td><td>Learned by OSPF, BGP, RIP, EIGRP</td></tr>
<tr><td>S* / default</td><td>0.0.0.0/0: matches everything, used only when nothing more specific matches</td></tr>
</tbody></table>
<p><b>Longest prefix match:</b> 10.1.2.77 matches /8, /16, /24 and /0; the /24 is longest, so it wins. 10.1.9.1 matches /8, /16 and /0 → the /16. 8.8.8.8 matches only /0 → default route. Specificity always beats everything else (distance and metric only matter between routes of the <b>same</b> prefix length).</p>
<p><b>What happens to the packet at each router:</b> look up the route, decrement the <b>TTL</b> (drop it and send ICMP Time Exceeded if it reaches 0), ARP for the next hop if needed, rewrite the Ethernet header (new source and destination MAC), and send. The IP source and destination don't change (unless NAT is involved).</p>
<p><b>Each router decides alone.</b> A route on router A says nothing about router B. Replies need their own routes back: the most common cause of one-way reachability.</p>`,
 code:[{t:"Read routing tables in FRR and Linux",src:`# FRR (vtysh)
show ip route                 # codes: C connected, L local, S static, O OSPF, B BGP; > selected, * installed
show ip route 10.1.2.77       # which route matches this address, and its next hop
show ip route summary         # counts per source
# Linux
ip route
ip route get 10.1.2.77        # the kernel's exact decision: via, dev, src
# Cisco: show ip route ; show ip route 10.1.2.77 ; show ip cef 10.1.2.77`,note:"'show ip route ADDRESS' and 'ip route get' are the fastest way to answer 'where will this packet go?' without guessing."}],
 breaks:[
 ["Traffic to one subnet goes somewhere unexpected","A more specific route exists (a forgotten static or a learned /24 or /32)","<code>show ip route ADDRESS</code> shows which prefix wins; remove or fix it"],
 ["Ping works one way only","Missing return route on some router along the path","Check routes for the source subnet on every router on the way back"],
 ["Packets die with 'Time to live exceeded'","Routing loop: routers point at each other","traceroute shows the same two hops repeating"],
 ["Connected route missing","Interface down, or address not configured","<code>show interface brief</code>; bring it up or add the address"]],
 prod:`<p>Production routers carry thousands of routes, mostly learned by OSPF and BGP; engineers rarely read the whole table. They ask targeted questions: "which route does this address hit?", "where did that route come from?", "when did it last change?". Monitoring tracks route counts per source, because a sudden drop or jump often means a protocol problem.</p>`,
 apply:`<p>Run <code>ip route</code> and <code>ip route get</code> for three destinations on your own machine (a LAN address, a Docker container address if you have one, and 8.8.8.8). For each, write which route matched and why it was the longest match.</p>`,
 quiz:[{q:"Routes: 10.0.0.0/8 via A, 10.20.0.0/16 via B, 0.0.0.0/0 via C. Where does a packet to 10.20.5.5 go?",o:["A","B","C","Load-shared between A and B"],a:1,w:"10.20.0.0/16 is the longest matching prefix."},
  {q:"In the 2008 YouTube incident, why did traffic prefer the leaked route?",o:["It had a lower metric","It was a more specific prefix (/24 vs /22)","It was newer","Pakistan Telecom had higher bandwidth"],a:1,w:"Longest prefix match: a /24 beats a /22 everywhere it is accepted."},
  {q:"What changes in a packet as it passes through a router (no NAT)?",o:["Source and destination IP","TTL and the Ethernet MAC addresses","Only the destination IP","Nothing"],a:1,w:"The router decrements TTL and writes a new layer-2 header; IP addresses stay the same."}],
 watch:"how routers forward packets routing table longest prefix match"},

{id:"n7c2",hat:"p",t:"Static routes and default routes",
 pred:"Three routers in a line: R1 – R2 – R3, with a LAN on R1 and a LAN on R3. Exactly which static routes do you need for the two LANs to ping each other? Count them.",
 basics:`<p>A <b>static route</b> is a route an engineer types: "to reach this network, send to this next hop". A <b>default route</b> (0.0.0.0/0) is the catch-all: "anything I don't know, send here". Static routes are simple and predictable but don't react to failures on their own.</p>`,
 why:`<p>Static routes are everywhere: branch routers with one uplink, firewalls pointing at the internet, servers with a route to a management network, cloud route tables. A generic but very common ticket: a new subnet is added at a branch, a static route is added on the core towards it, and nothing works, because nobody added the route back on the branch. Counting routes in both directions before you start avoids it.</p>`,
 how:`<p><b>Forms of a static route:</b></p>
<table><tbody>
<tr><td>Next hop</td><td><code>ip route 10.3.0.0/24 10.0.12.2</code></td><td>Router finds the exit interface by looking up 10.0.12.2 (a <b>recursive lookup</b>)</td></tr>
<tr><td>Exit interface</td><td><code>ip route 10.3.0.0/24 eth2</code></td><td>Fine on point-to-point links; on Ethernet it makes the router ARP for every destination</td></tr>
<tr><td>Both</td><td><code>ip route 10.3.0.0/24 10.0.12.2 eth2</code></td><td>Explicit and safe</td></tr>
<tr><td>Default</td><td><code>ip route 0.0.0.0/0 10.0.12.2</code></td><td>Branch and edge routers</td></tr>
<tr><td>Blackhole</td><td><code>ip route 10.3.0.0/22 blackhole</code> (Cisco: Null0)</td><td>Drop traffic for a summary you don't fully use</td></tr>
</tbody></table>
<p><b>Counting the prediction:</b> R1 needs a route to R3's LAN; R3 needs a route to R1's LAN; R2 needs routes to both LANs (it knows the transit links as connected, but neither LAN). That's 4 routes. With defaults, R1 and R3 could each use one default towards R2, and R2 still needs both LAN routes.</p>
<p><b>Next hop must be reachable:</b> a static route is installed only if its next hop resolves through another route (usually a connected one). If the interface towards the next hop goes down, the route is withdrawn.</p>`,
 code:[{t:"Static routes in FRR (vtysh), Linux and Cisco",src:`! FRR on R1
configure terminal
ip route 10.3.0.0/24 10.0.12.2
ip route 0.0.0.0/0 10.0.12.2
end
show ip route static
show running-config staticd
# Linux (lost at reboot, good for tests)
ip route add 10.3.0.0/24 via 10.0.12.2 dev eth2
ip route del 10.3.0.0/24
# Cisco
#   ip route 10.3.0.0 255.255.255.0 10.0.12.2
#   ip route 0.0.0.0 0.0.0.0 10.0.12.2`,note:"FRR's staticd needs to be enabled in the daemons file (it is on by default in recent versions). Routes added with Linux ip route are not shown as FRR statics; they appear as kernel routes (K)."}],
 breaks:[
 ["Static route configured but not in the table","Next hop not reachable (interface down, typo in the next hop)","<code>show ip route static</code> shows it inactive; <code>show ip route NEXTHOP</code>"],
 ["Branch reachable from HQ but not the reverse","Return route or default missing on the branch","<code>show ip route HQ-SUBNET</code> on the branch"],
 ["Traffic loops between two routers","Each has a static or default pointing at the other for that destination","traceroute shows two hops alternating; fix the wrong route"],
 ["High ARP traffic, odd delays on an Ethernet link","Static route to an exit interface only, on a multi-access link","Add the next-hop address to the route"]],
 prod:`<p>Small sites often run entirely on statics: a default route to the ISP and a few routes to the VPN. Larger networks use statics only at the edges (default to the internet, routes to partners), redistribute them into OSPF or BGP where needed, and keep them in config management so they are reviewed and reproducible.</p>`,
 apply:`<p>For the lab's three routers, write every static route needed for h1 and h3 to talk, before touching the lab. Mark which ones could be replaced by default routes, and which could not.</p>`,
 quiz:[{q:"A static route to 10.9.0.0/24 via 10.0.12.2 shows as inactive. Most likely reason?",o:["The destination is down","The next hop 10.0.12.2 is not reachable from this router","Static routes need OSPF","The prefix is too long"],a:1,w:"A static route is only installed when its next hop resolves through another route."},
  {q:"R1 – R2 – R3, LANs on R1 and R3, no defaults. How many static routes are needed for the LANs to communicate?",o:["2","3","4","6"],a:2,w:"R1 one, R3 one, R2 two (one per LAN)."},
  {q:"What does a blackhole (Null0) static route do?",o:["Sends traffic to the default route","Silently drops matching traffic","Logs traffic","Load-balances traffic"],a:1,w:"It discards matching packets, often used for summaries to prevent loops."}],
 watch:"static route configuration next hop exit interface default route ccna"},

{id:"n7c3",hat:"p",t:"Administrative distance, metrics and floating static routes",
 pred:"A router learns 10.3.0.0/24 from OSPF and also has a static route for 10.3.0.0/24 with distance 200. Which one is used, and when would the other one take over?",
 basics:`<p>When a router has several routes to the <b>same prefix</b> from different sources, it picks the source it trusts most: the lowest <b>administrative distance</b> (AD). Within one protocol, the lowest <b>metric</b> wins. A <b>floating static</b> route has a deliberately high AD so it is used only when the main route disappears.</p>`,
 why:`<p>Floating statics are the cheapest form of backup: a branch with a main link and a backup link (or a 4G modem) uses a normal route over the main link and a floating static over the backup. But static routes can't see failures beyond their next hop, so a backup that never takes over is a classic surprise. This is a generic scenario, and the lab reproduces it.</p>`,
 how:`<table><tbody>
<tr><td>Connected</td><td>0</td></tr>
<tr><td>Static</td><td>1</td></tr>
<tr><td>eBGP</td><td>20</td></tr>
<tr><td>EIGRP (internal)</td><td>90</td></tr>
<tr><td>OSPF</td><td>110</td></tr>
<tr><td>IS-IS</td><td>115</td></tr>
<tr><td>RIP</td><td>120</td></tr>
<tr><td>iBGP</td><td>200</td></tr>
</tbody></table>
<p>These are the Cisco defaults; FRR uses the same values. <b>Order of decision:</b> longest prefix first, then lowest AD, then lowest metric. ECMP: equal routes from the same protocol can all be installed and traffic shared across them.</p>
<p><b>Floating static:</b> <code>ip route 10.3.0.0/24 10.0.13.2 200</code>. With AD 200 it loses to OSPF (110) and to a normal static (1), sits unused, and is installed only when the better route is withdrawn.</p>
<p><b>The trap:</b> a static route is withdrawn only when its <b>next hop</b> becomes unreachable, usually because the local interface goes down. If the failure is further away (R2's link to R3 breaks, but R1–R2 stays up), R1's primary static stays installed and traffic is blackholed at R2. Fixes: a dynamic protocol (OSPF notices in seconds), <b>BFD</b>, or Cisco <b>IP SLA</b> tracking that removes the route when a probe fails.</p>`,
 code:[{t:"Primary and floating static in FRR",src:`! R1
configure terminal
! primary via R2 (AD 1), then backup direct to R3 (AD 200)
ip route 10.3.0.0/24 10.0.12.2
ip route 10.3.0.0/24 10.0.13.2 200
end
! both are listed; the selected one has '>'
show ip route 10.3.0.0/24
! simulate the primary interface failing (on R1's shell): ip link set eth2 down
! Cisco floating static and tracking
!   ip route 10.3.0.0 255.255.255.0 10.0.13.2 200
!   ip sla 1
!    icmp-echo 10.3.0.1 source-interface Gi0/1
!   ip sla schedule 1 life forever start-time now
!   track 1 ip sla 1 reachability
!   ip route 10.3.0.0 255.255.255.0 10.0.12.2 track 1`,note:"The return path needs the same treatment: R3 also needs a primary and a floating route back to R1's LAN, or failover is one-way."}],
 breaks:[
 ["Backup link never used during an outage","Failure was beyond the next hop, so the primary static stayed installed","<code>show ip route PREFIX</code> still shows the primary; use tracking, BFD, or a routing protocol"],
 ["Backup used, but only one direction works","Floating route added on one end only","Check the far router's route back over the backup"],
 ["Floating static used even when the main link is fine","AD not set (defaults to 1), so it competes as an equal","<code>show ip route</code> shows two next hops; add the AD"],
 ["Static route overrides OSPF unexpectedly","Static AD 1 beats OSPF 110 for the same prefix","Remove the static, or give it a higher AD if it is meant as backup"]],
 prod:`<p>Branches commonly combine a dynamic protocol over the main link with a floating static over a backup or 4G link, plus tracking so the backup takes over on real failures. Teams test failover on a schedule (pull the main link in a maintenance window), because untested backups often fail exactly when needed.</p>`,
 apply:`<p>In the lab, add a primary and floating static on both R1 and R3, then test two failures: R1's link to R2 going down, and R2's link to R3 going down. Record which one fails over and which one blackholes, and explain why.</p>`,
 quiz:[{q:"Same prefix learned via OSPF (AD 110) and a static route (AD 1). Which is used?",o:["OSPF, because it's dynamic","The static route","Both, load-shared","Whichever was learned first"],a:1,w:"Lowest AD wins for the same prefix: static 1 beats OSPF 110."},
  {q:"Routes: 10.3.0.0/16 via OSPF and 10.3.0.0/24 static with AD 250. Packet to 10.3.0.5?",o:["OSPF /16, lower AD","Static /24, longer prefix","Dropped","Load-shared"],a:1,w:"Longest prefix is decided before AD. AD only compares routes for the same prefix."},
  {q:"R1's primary static points at R2. The R2–R3 link fails; R1–R2 stays up. What happens to R1's floating static via R3?",o:["It takes over immediately","It stays unused; traffic is blackholed at R2","R1 reboots","OSPF takes over"],a:1,w:"R1's next hop (R2) is still reachable, so the primary static stays. Tracking, BFD or a routing protocol is needed."}],
 watch:"administrative distance floating static route ip sla tracking"},

{id:"n7c4",hat:"p",t:"Troubleshooting routing: traceroute, loops and one-way paths",
 pred:"traceroute from h1 to h3 shows R1, R2, R1, R2, R1 ... until it gives up. What is wrong, and on which router would you look first?",
 basics:`<p><b>traceroute</b> sends packets with TTL 1, 2, 3 ... Each router that drops a packet because its TTL ran out sends back an ICMP "Time Exceeded", revealing itself. The list of replies is the path. It is the main tool for routing faults, used together with <code>show ip route</code> on each hop.</p>`,
 why:`<p>Routing faults look alike from the user's side ("can't reach the server"), but they fall into a few patterns: no route, wrong route, loop, missing return route, or a filter. A generic but typical ticket: after a maintenance window, one subnet is unreachable from a branch; traceroute shows the path alternating between two core routers, and a leftover static route on one of them is the cause. Five minutes with traceroute and route lookups, hop by hop, finds it.</p>`,
 how:`<p><b>Reading traceroute:</b></p>
<table><tbody>
<tr><td>Path stops at hop N, then * * *</td><td>Hop N has no route onwards, or something after it drops traffic (or the next hop doesn't send ICMP)</td></tr>
<tr><td>Two hops repeat</td><td>Routing loop: they point at each other for this destination</td></tr>
<tr><td>Reaches the destination network but no final reply</td><td>Host down, host firewall, or <b>no return route</b> from there</td></tr>
<tr><td>Some * in the middle, then later hops answer</td><td>That router just rate-limits or doesn't send ICMP; not a fault</td></tr>
</tbody></table>
<p><b>The hop-by-hop method:</b> on each router along the path, run <code>show ip route DEST</code>: does it have a route, and does the next hop match the next router you expect? Then repeat for the <b>return</b> direction with the source address. Most faults show up at the first router whose answer surprises you.</p>
<p><b>One-way paths:</b> if requests arrive (seen with tcpdump at the destination) but replies never return, the return route is missing or goes another way. On Linux, <b>reverse path filtering</b> (<code>rp_filter=1</code>) drops packets that arrive on an interface the router wouldn't use to reply, which silently breaks asymmetric paths.</p>`,
 code:[{t:"Hop-by-hop routing triage",src:`# from the source host
traceroute -n 10.3.0.10            # -n: no DNS lookups
mtr -n -c 20 10.3.0.10             # loss and latency per hop (if mtr is installed)
# on each router along the path (FRR vtysh)
show ip route 10.3.0.10            # forward direction
show ip route 10.1.0.10            # return direction, from this router's point of view
# on a Linux router
ip route get 10.3.0.10 from 10.1.0.10 iif eth1   # the decision for a forwarded packet
sysctl net.ipv4.conf.all.rp_filter net.ipv4.ip_forward
tcpdump -ni eth1 icmp              # do requests arrive? do replies leave?`,note:"Always check both directions. A perfect forward path with a missing return route looks exactly like 'the server is down'."}],
 breaks:[
 ["traceroute alternates between two routers","Loop: wrong static or default on one of them","<code>show ip route DEST</code> on both; one points back at the other"],
 ["traceroute reaches the last router, destination silent","Missing return route, host firewall, or host down","tcpdump on the destination: requests arrive? replies leave? Then check the return route"],
 ["Requests reach a Linux router, never forwarded","IP forwarding off, or rp_filter drops an asymmetric path","<code>sysctl net.ipv4.ip_forward</code>, <code>rp_filter</code>; <code>nstat</code> or <code>ip -s link</code> drop counters"],
 ["Path changes every few seconds","Routes flapping (a link or protocol instability)","Route uptime in <code>show ip route</code>; logs of interface and neighbour changes"]],
 prod:`<p>NOCs combine traceroute and mtr from several vantage points (a monitoring server, a looking glass, the user's machine) with route lookups on the devices. For internet paths, public looking glasses and route collectors (RIPE RIS, RouteViews) show what other networks see. Keep a written hop list in the ticket: it makes the handover to the next engineer much faster.</p>`,
 apply:`<p>Run <code>traceroute -n 8.8.8.8</code> and <code>mtr -n -c 20 8.8.8.8</code> from your own machine. Label your router, your ISP's first hop and any hop with stars, and explain whether the stars are a fault.</p>`,
 quiz:[{q:"traceroute shows hops 1 to 3 fine, then * * * for every later hop, and the destination never answers. Best next step?",o:["Replace the cable at hop 1","Check hop 3's route to the destination and the return route from beyond it","Reboot the destination","Lower the MTU"],a:1,w:"Hop 3 is the last router that answers; check its forward route and the path back."},
  {q:"A middle hop shows * * * but later hops and the destination answer. What does that usually mean?",o:["A routing loop","That router doesn't send or rate-limits ICMP Time Exceeded; not a fault","The destination is down","The path is asymmetric"],a:1,w:"Later hops answering proves traffic passes through; the router just doesn't reply to traceroute."},
  {q:"tcpdump on a server shows echo requests arriving from h1 but no replies leaving. Most likely?",o:["The forward route is wrong","The server has no route back to h1 (or a firewall drops it)","The switch is looping","DNS is broken"],a:1,w:"Arrival proves the forward path. No reply points to the server's return route or a local filter."}],
 watch:"traceroute explained ttl routing loop troubleshooting"}
],
lab:{t:"Three routers: statics, a loop, longest match and a backup that fails",where:"~/pitstop-labs/net/n7",
 pred:"r2 starts with one wrong static route. Before looking, what would traceroute from h1 to h3 show if r2's route for h3's LAN pointed back at r1?",
 setupNote:`<p>Containerlab on Linux (Docker, containerlab, sudo). About 1.5 GB RAM. Nodes: <b>r1</b>, <b>r2</b>, <b>r3</b> (FRR, quay.io/frrouting/frr, staticd on, IP forwarding on). Links: r1:eth2 – r2:eth1 (10.0.12.0/30: r1 .1, r2 .2); r2:eth2 – r3:eth1 (10.0.23.0/30: r2 .1, r3 .2); backup r1:eth3 – r3:eth3 (10.0.13.0/30: r1 .1, r3 .2). LANs: r1:eth1 10.1.0.1/24 with host <b>h1</b> 10.1.0.10; r3:eth2 10.3.0.1/24 with host <b>h3</b> 10.3.0.10 (hosts ghcr.io/hellt/network-multitool, with traceroute). At start only connected routes exist, except a planted wrong static on r2: 10.3.0.0/24 via 10.0.12.1 (back to r1). Packet Tracer alternative: three 2911 routers and two PCs with the same addressing.</p>`,
 setup:`cd ~/pitstop-labs/net/n7 && ./up.sh
docker exec -it clab-n7-r1 vtysh
docker exec -it clab-n7-h1 bash`,
 steps:[
 {s:"Read the tables: on each router run <code>show ip route</code>. Write which networks each router knows and how. Then list, on paper, every static route needed for h1 and h3 to reach each other via r2.",ok:"A table of known routes per router, and a written list of four static routes (r1 one, r2 two, r3 one).",h:["Connected routes appear as C (and L for the router's own address).","Spot the S route on r2 and decide whether it is right."]},
 {s:"Add the statics on r1 and r3, and the missing one on r2. Test from h1 with ping and <code>traceroute -n 10.3.0.10</code>. Find and fix the planted loop.",ok:"Before the fix, traceroute shows r1 and r2 alternating (or TTL exceeded); after the fix, h1 reaches h3 via r1, r2, r3.",h:["<code>show ip route 10.3.0.10</code> on r2 tells you where it sends that traffic.","Remove the wrong route with <code>no ip route 10.3.0.0/24 10.0.12.1</code>."]},
 {s:"Longest prefix: on r1 add <code>ip route 10.3.0.10/32 10.0.13.2</code>. Predict the path from h1 to h3 and to r3's 10.3.0.1, then traceroute both. Explain the return path and remove the /32.",ok:"Traffic to 10.3.0.10 goes via the backup link, traffic to 10.3.0.1 via r2; you explain that replies still come back via r2 (an asymmetric path) and whether anything dropped them.",h:["If replies vanish, check <code>sysctl net.ipv4.conf.all.rp_filter</code> on r3.","Asymmetric paths are legal in routing but trip up stateful firewalls and rp_filter."]},
 {s:"Floating statics: on r1 add a route to 10.3.0.0/24 via 10.0.13.2 with distance 200; on r3 a route to 10.1.0.0/24 via 10.0.13.1 with distance 200. With a continuous ping from h1, take r1:eth2 down. Then bring it back and instead take r2:eth2 down.",ok:"First failure: the floating routes take over and the ping recovers. Second failure: the ping stops and does not recover; you explain why r1's primary route stayed installed.",h:["Watch <code>show ip route 10.3.0.0/24</code> on r1 during each failure.","Take interfaces down from the router's Linux shell: <code>ip link set eth2 down</code>."]},
 {s:"Restore all links, leave primary and floating routes in place, and run <code>./check.sh</code>.",ok:"<code>./check.sh</code> passes: h1 and h3 reach each other via r2, no wrong static on r2, floating statics with distance 200 present on r1 and r3, and failover works when r1:eth2 goes down.",h:["check.sh takes r1:eth2 down briefly itself to test failover, then restores it."]}
 ],
 accept:["Route tables before and after, with the four primary statics and two floating statics explained line by line.","traceroute output for the loop, the fixed path, and the longest-prefix experiment, each explained.","A short failure report: which failure the floating static handled, which it didn't, and two ways to fix the second (tracking/BFD, or a routing protocol)."],
 stretch:"Make the floating static react to the remote failure: try FRR's BFD support for static routes if your FRR version documents it (check the static routes page), or replace the statics with OSPF and repeat both failures. Compare recovery times.",
 done:"Paste ./check.sh output, your loop traceroute, and your failure report."},
boss:["Explain, without notes, how a router chooses between 10.0.0.0/8, 10.1.0.0/16 and 0.0.0.0/0 for three different destinations, and where administrative distance and metric come in.","Draw three routers in a line with a LAN at each end and write every static route needed, including the return path. Then add a floating backup and explain when it would and wouldn't take over.","A user can't reach a server; traceroute stops at the second router. Talk through your hop-by-hop checks in both directions, with commands."]
});
