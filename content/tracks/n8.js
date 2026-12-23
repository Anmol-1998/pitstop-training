/* Lap: OSPF (n8). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n8",track:"net",name:"OSPF",
goal:"Bring up single-area OSPF across several routers, read neighbours, the database and the routes it produces, steer traffic with cost, and fix a neighbour that won't form.",
res:[["RFC 2328: OSPF version 2","https://www.rfc-editor.org/rfc/rfc2328"],["FRR docs: OSPFv2 (ospfd)","https://docs.frrouting.org/en/latest/ospfd.html"],["FRR docs: VTY shell (vtysh)","https://docs.frrouting.org/en/latest/vtysh.html"],["Containerlab: FRR lab examples","https://containerlab.dev/lab-examples/frr01/"],["Cisco Packet Tracer","https://www.netacad.com/cisco-packet-tracer"],["Cisco CCNA exam topics (OSPFv2 single area)","https://learningnetwork.cisco.com/s/ccna-exam-topics"],["Videos: OSPF neighbor states and troubleshooting","https://www.youtube.com/results?search_query=ospf+neighbor+states+exstart+troubleshooting+ccna"]],
work:"With permission and read-only access, run show ip ospf neighbor and show ip ospf interface brief on one router or layer 3 switch at work. Note each neighbour's state and router ID, the area of each interface, its cost, and whether it is the DR, BDR or point-to-point. Draw the OSPF neighbours as a small diagram. Change nothing.",
cards:[
{id:"n8c1",hat:"p",t:"Link-state routing: how OSPF builds its map",
 pred:"Two paths from R1 to R3: one through a single 1 Gbps link, the other through two 10 Gbps links. With OSPF's default settings, which path wins, and is that what you want?",
 basics:`<p><b>OSPF</b> (Open Shortest Path First) is a <b>link-state</b> routing protocol. Each router describes its own links in messages called <b>LSAs</b>, floods them to every router in the area, and every router builds the same map (the <b>link-state database</b>, LSDB). Each router then runs the <b>SPF</b> algorithm (Dijkstra) on that map to find its shortest paths.</p>`,
 why:`<p>Static routes don't react to failures (N7). OSPF does: when a link fails, the routers at each end flood a new LSA, every router recalculates, and traffic moves within seconds. It is the most common routing protocol inside enterprise networks and the one CCNA tests in depth. A generic but very common misconfiguration is the one in the prediction: OSPF's default reference bandwidth is 100 Mbps, so every link at 100 Mbps or faster gets cost 1, and OSPF treats a 1 Gbps and a 10 Gbps link as equal.</p>`,
 how:`<p><b>Router ID:</b> a 32-bit number written like an IP address, unique per router. Set it by hand (<code>ospf router-id 1.1.1.1</code>); otherwise it is picked from interface addresses, and changes when they change.</p>
<p><b>Cost:</b> each interface's cost = reference bandwidth ÷ interface bandwidth, minimum 1. Default reference 100 Mbps: 10 Mbps → 10, 100 Mbps → 1, 1 Gbps → 1, 10 Gbps → 1. With <code>auto-cost reference-bandwidth 100000</code> (100 Gbps, set on every router): 1 Gbps → 100, 10 Gbps → 10. A path's cost is the sum of outgoing interface costs; the lowest total wins.</p>
<p><b>The prediction, worked:</b> default settings: one 1 Gbps hop = cost 1, two 10 Gbps hops = cost 2, so the slower path wins. With reference 100 Gbps: 100 versus 10 + 10 = 20, so the fast path wins.</p>
<p><b>Areas:</b> large networks split into areas to keep databases small. <b>Area 0</b> is the backbone; every other area must connect to it. A router with interfaces in two areas is an <b>ABR</b>; a router injecting external routes (statics, BGP) is an <b>ASBR</b>. CCNA focuses on single-area OSPF.</p>
<table><tbody>
<tr><td>Type 1, Router LSA</td><td>Each router's own links, inside one area</td></tr>
<tr><td>Type 2, Network LSA</td><td>A multi-access segment, sent by its DR</td></tr>
<tr><td>Type 3, Summary LSA</td><td>Routes from another area, sent by an ABR</td></tr>
<tr><td>Type 5, External LSA</td><td>Routes from outside OSPF (redistributed), sent by an ASBR</td></tr>
</tbody></table>
<p><b>Distance and timers:</b> OSPF's administrative distance is 110. LSAs are refreshed every 30 minutes and expire after 60 if not refreshed.</p>`,
 code:[{t:"Look at the map OSPF built (FRR vtysh, read-only)",src:`show ip ospf                       # router ID, areas, SPF runs, reference bandwidth
show ip ospf database              # every LSA in the LSDB, by type and advertising router
show ip ospf database router 2.2.2.2   # one router's links and costs
show ip ospf interface eth1        # area, cost, network type, timers, DR/BDR
show ip ospf route                 # what SPF computed
show ip route ospf                 # what went into the routing table (O routes)
# Cisco: show ip ospf database ; show ip ospf interface brief ; show ip route ospf`,note:"Every router in an area should show the same LSDB. If two routers disagree, flooding is broken somewhere between them."}],
 breaks:[
 ["Traffic prefers a slow link over a fast path","Default reference bandwidth makes fast links all cost 1","<code>show ip ospf interface</code> shows cost 1 everywhere; set the same reference bandwidth on all routers"],
 ["Router ID changes after an interface change, neighbours reset","Router ID not set by hand","<code>show ip ospf</code>; set <code>ospf router-id</code> and clear the process in a maintenance window"],
 ["Routes from area 1 missing in area 2","Area 2 not connected to area 0","Check every non-backbone area touches area 0 through an ABR"],
 ["Costs inconsistent between routers","Reference bandwidth set on some routers only","Compare <code>show ip ospf</code> on each; set it everywhere"]],
 prod:`<p>Enterprise teams set router IDs on loopback addresses, use one reference bandwidth everywhere (often 100 Gbps or more), keep areas few and simple, and use point-to-point network types on router links to avoid DR elections. Monitoring alerts on neighbour state changes and on SPF runs per hour, because frequent SPF runs mean something is flapping.</p>`,
 apply:`<p>For the lab's square of four routers (all links equal), work out every path from r1 to r3's LAN and their costs, with the default reference bandwidth and then with 100 Gbps. Then change one link's cost so only the path through r2 is used, and predict the new routing table on r1.</p>`,
 quiz:[{q:"With the default reference bandwidth (100 Mbps), what is the OSPF cost of a 10 Gbps interface?",o:["1","10","100","0.01"],a:0,w:"100 Mbps ÷ 10,000 Mbps is below 1, and the minimum cost is 1."},
  {q:"What does every router in one OSPF area share?",o:["The same routing table","The same link-state database","The same router ID","The same interface costs"],a:1,w:"The LSDB is the same; each router runs SPF from its own position, so routing tables differ."},
  {q:"What is an ABR?",o:["A router redistributing BGP","A router with interfaces in area 0 and another area","The DR on a LAN","A router with the highest router ID"],a:1,w:"Area Border Routers connect areas to the backbone and send type 3 summaries."}],
 watch:"ospf explained link state lsa lsdb spf cost reference bandwidth"},

{id:"n8c2",hat:"p",t:"Neighbours and adjacency: the state machine",
 pred:"Two routers' OSPF neighbour state is stuck at ExStart. What does that state mean, and what one mismatch most often causes it?",
 basics:`<p>OSPF routers must become <b>neighbours</b> before they swap LSAs. They discover each other with <b>Hello</b> packets every 10 seconds (on Ethernet) sent to 224.0.0.5, check that key settings match, and then exchange databases until they are fully <b>adjacent</b> (state Full).</p>`,
 why:`<p>"A neighbour won't come up" is the most common OSPF ticket, and the state it is stuck in tells you which check failed. A generic but classic case: a new link between a router and a firewall or a tunnel never reaches Full and sits in ExStart or Exchange, because one side has MTU 1500 and the other 1400. Hellos pass (they are small), but database description packets are rejected. Knowing the state machine turns that into a two-minute fix.</p>`,
 how:`<table><tbody>
<tr><td>Down</td><td>No Hello heard yet (or dead timer expired)</td></tr>
<tr><td>Init</td><td>Hello received, but my router ID isn't in it yet: one-way so far</td></tr>
<tr><td>2-Way</td><td>Each sees itself in the other's Hello. On a LAN, DROthers stay here with each other: normal</td></tr>
<tr><td>ExStart</td><td>Choosing who leads the database exchange</td></tr>
<tr><td>Exchange</td><td>Swapping database descriptions (DBD) listing LSAs</td></tr>
<tr><td>Loading</td><td>Requesting the LSAs they are missing</td></tr>
<tr><td>Full</td><td>Databases synchronised: adjacency complete</td></tr>
</tbody></table>
<p><b>Must match in Hellos</b> or no neighbour forms: area ID, Hello and Dead intervals (defaults 10 and 40 seconds on broadcast and point-to-point links), subnet and mask (on broadcast networks), authentication type and key, stub area flags. Router IDs must be <b>unique</b>.</p>
<p><b>Must match later:</b> interface <b>MTU</b> is checked in DBD packets; a mismatch leaves the neighbour stuck in ExStart or Exchange. Network types should match too: one side broadcast and the other point-to-point can form an adjacency but produce wrong routes.</p>
<p><b>DR and BDR:</b> on multi-access segments (Ethernet with several routers), routers elect a Designated Router and Backup by highest priority (default 1; 0 means never), then highest router ID. Everyone goes Full with the DR and BDR only. There is no pre-emption: a better router joining later does not take over. On a link with only two routers, set point-to-point to skip the election.</p>`,
 code:[{t:"Read neighbour state and the reason it's stuck",src:`show ip ospf neighbor              # neighbour ID, priority, State/role, dead time, address, interface
show ip ospf neighbor detail
show ip ospf interface eth1        # timers, area, network type, MTU check, DR/BDR
# turn on targeted debugging briefly, then read the log
configure terminal
debug ospf packet hello
debug ospf event
end
show logging                       # or the FRR log file; look for 'mismatch' messages
# Cisco: show ip ospf neighbor ; debug ip ospf adj ; debug ip ospf hello`,note:"Debug output can be large on busy routers. In production, debug one neighbour or interface, for a short time, with permission."}],
 breaks:[
 ["No neighbour at all (not even Init)","Hellos not arriving: interface not in OSPF, passive, ACL or firewall blocking protocol 89, or link down","<code>show ip ospf interface</code>; tcpdump for <code>proto ospf</code> on the link"],
 ["Stuck in Init","Hellos arrive one way only","Check filters on the far side; capture on both ends"],
 ["Hellos seen but no neighbour forms","Mismatched area, Hello/Dead timers, subnet, or authentication","Debug hello shows which; align settings"],
 ["Stuck in ExStart or Exchange","MTU mismatch","Compare MTU on both interfaces; fix it (or <code>ip ospf mtu-ignore</code> as a temporary workaround)"],
 ["Neighbours flap, odd LSAs","Duplicate router ID","<code>show ip ospf</code> on each router; log warns about duplicates; make IDs unique"],
 ["Two routers on a LAN stay at 2-Way with each other","Normal for two DROthers","Check they are Full with the DR and BDR"]],
 prod:`<p>NOCs alert on OSPF neighbour state changes (syslog messages such as Cisco's %OSPF-5-ADJCHG, or FRR's "Neighbor ... Full to Down" logs, or SNMP traps). Templates for router links set point-to-point network type, matching MTU, and authentication, so most mismatches can't happen by accident.</p>`,
 apply:`<p>Write a one-page cheat sheet: each OSPF state, what it means, and the top cause when a neighbour is stuck in it, with the command that confirms it. You will use it during the lab's fault rounds.</p>`,
 quiz:[{q:"A neighbour is stuck in ExStart. Most likely cause?",o:["Area mismatch","MTU mismatch","Router is down","Hello timer mismatch"],a:1,w:"Area and timer mismatches stop the neighbour before 2-Way. MTU is checked during the DBD exchange."},
  {q:"On an Ethernet segment with four OSPF routers, two DROthers show 2-Way with each other. Is that a fault?",o:["Yes, they must be Full","No, DROthers only go Full with the DR and BDR","Yes, it means an MTU mismatch","Only if the DR is down"],a:1,w:"2-Way between DROthers is normal and expected."},
  {q:"Which setting does NOT need to match for an OSPF neighbour to form?",o:["Area ID","Hello and Dead intervals","Router ID","Authentication"],a:2,w:"Router IDs must be different (unique), not equal."}],
 watch:"ospf neighbor states adjacency exstart exchange full dr bdr"},

{id:"n8c3",hat:"p",t:"Configuring OSPF: interfaces, passive ports, cost and defaults",
 pred:"You enable OSPF on a router's LAN interface facing 200 user PCs. What problem does that create, and which single setting fixes it while still advertising the LAN?",
 basics:`<p>Configuring OSPF means three things: give the router an ID, put the right interfaces into an area, and make interfaces that face users <b>passive</b> (advertise the subnet, but send no Hellos there). After that, cost changes steer traffic and a default route can be shared with every router.</p>`,
 why:`<p>Small config choices decide how robust OSPF is. Sending Hellos onto a user LAN invites anyone with a laptop to form a neighbour and inject routes, a generic but well-known risk that passive interfaces and authentication remove. Using loopbacks as router IDs, point-to-point links and consistent reference bandwidth avoids most of the faults in card 4.</p>`,
 how:`<p><b>Two ways to put interfaces in an area:</b> under the interface (<code>ip ospf area 0</code>, the modern and clearer form) or with <code>network 10.0.12.0/24 area 0</code> under <code>router ospf</code> (matches any interface whose address falls in that range). Don't mix them on one router.</p>
<p><b>Passive interfaces:</b> the subnet is still advertised, but no Hellos are sent or accepted, so no neighbour can form there. Use on every LAN with only hosts. Many teams make passive the default and un-passive only router links.</p>
<p><b>Loopback:</b> a /32 on <code>lo</code> in OSPF gives each router a stable, always-up address to manage it by, and is a natural router ID.</p>
<p><b>Point-to-point:</b> <code>ip ospf network point-to-point</code> on links with exactly two routers: no DR election, faster adjacency.</p>
<p><b>Steering:</b> <code>ip ospf cost 50</code> on an interface makes paths through it less attractive. Equal-cost paths are all installed (ECMP) and traffic is shared between them per flow.</p>
<p><b>Default route:</b> on the edge router with an internet route, <code>default-information originate</code> advertises 0.0.0.0/0 into OSPF (only if it has a default itself; <code>always</code> advertises regardless). Other routers then learn an <code>O*E2</code> default.</p>
<p><b>Authentication:</b> MD5 per interface (<code>ip ospf authentication message-digest</code> plus a key), or a key chain with HMAC-SHA in newer versions. Both ends must match.</p>`,
 code:[{t:"FRR: a complete router config (r1 in the lab)",src:`configure terminal
interface lo
 ip address 1.1.1.1/32
 ip ospf area 0
interface eth1
 description link to r2
 ip ospf area 0
 ip ospf network point-to-point
interface eth2
 description link to r4
 ip ospf area 0
 ip ospf network point-to-point
interface eth3
 description user LAN
 ip ospf area 0
 ip ospf passive
router ospf
 ospf router-id 1.1.1.1
 auto-cost reference-bandwidth 100000
end
write memory
show ip ospf neighbor
show ip route ospf`,note:"The FRR daemons file must have <code>ospfd=yes</code>. A router ID change takes effect after <code>clear ip ospf process</code>, which resets every adjacency on that router."},
 {t:"Cisco IOS equivalent (Packet Tracer)",src:`router ospf 1
 router-id 1.1.1.1
 auto-cost reference-bandwidth 100000
 passive-interface default
 no passive-interface Gi0/0
 no passive-interface Gi0/1
 network 10.0.12.0 0.0.0.255 area 0
 network 10.0.14.0 0.0.0.255 area 0
 network 10.1.0.0 0.0.0.255 area 0
 network 1.1.1.1 0.0.0.0 area 0
interface Gi0/0
 ip ospf network point-to-point
end
show ip protocols
show ip ospf interface brief`,note:"Cisco's network statement uses wildcard masks (N6). The number after 'router ospf' is a local process ID and need not match between routers."}],
 breaks:[
 ["LAN subnet missing from other routers' tables","LAN interface not in OSPF at all (passive is fine, absent is not)","<code>show ip ospf interface</code> doesn't list it; add <code>ip ospf area 0</code>"],
 ["Router link made passive by a 'passive default' template","Forgot to un-passive the link","Neighbour never forms; <code>show ip ospf interface</code> says passive; remove passive on that link"],
 ["Other routers don't get a default route","<code>default-information originate</code> without a default on the edge router","Add a default on the edge, or use 'always' deliberately"],
 ["Traffic doesn't share two equal paths","Costs differ slightly, or maximum-paths set to 1","Compare total costs with <code>show ip ospf route</code>; align costs"],
 ["Neighbour drops after enabling authentication on one side","Key or type mismatch","Configure both ends in the same change window; check key IDs"]],
 prod:`<p>Production OSPF configs come from templates in config management (Ansible, Nornir) with the same router-ID scheme, reference bandwidth, passive default and authentication everywhere. Changes that touch costs are planned with a before-and-after path check, because one cost change can move a lot of traffic.</p>`,
 apply:`<p>Write full FRR configs for all four lab routers on paper (loopbacks, point-to-point links, passive LANs, reference bandwidth), then apply them in the lab. Make r4 originate a default route and show it in r1's table.</p>`,
 quiz:[{q:"What does a passive OSPF interface do?",o:["Nothing; it is removed from OSPF","Advertises its subnet but sends no Hellos, so no neighbour forms there","Forms neighbours but advertises nothing","Only receives LSAs"],a:1,w:"The subnet is still in OSPF; only neighbour formation is blocked."},
  {q:"What does 'default-information originate' (without 'always') require?",o:["An OSPF area 1","A default route already in the router's own table","A loopback","BGP"],a:1,w:"Without 'always', it only advertises a default if the router has one."},
  {q:"Why set 'ip ospf network point-to-point' on a link between exactly two routers?",o:["It encrypts the link","It skips the DR/BDR election and speeds adjacency","It increases the cost","It is required for area 0"],a:1,w:"With two routers there is no need for a DR; point-to-point is simpler and faster."}],
 watch:"ospf configuration passive interface default-information originate lab"},

{id:"n8c4",hat:"p",t:"Fixing a neighbour that won't form",
 pred:"You're given a router whose neighbour to R2 is down. Write the order of checks you'd run, from the cable up to OSPF settings, before you look at anything else.",
 basics:`<p>OSPF faults are found fastest with a fixed checklist: layer 1 and 2 first, then IP, then the OSPF settings that must match, then what OSPF is advertising. Every step has one command that proves or rules it out.</p>`,
 why:`<p>The job-ready bar for this track includes fixing four of five planted faults in a 60-minute lab with a written log, and OSPF neighbour faults are a staple of those exams and of real NOC shifts. This card's scenario is generic, but it is exactly what the lab's fault rounds do: a random mismatch is planted, and you find it with the checklist, writing each command and result as you go.</p>`,
 how:`<table><tbody>
<tr><td>1. Link</td><td>Interface up/up both ends? <code>show interface brief</code></td></tr>
<tr><td>2. IP</td><td>Same subnet, can ping the neighbour's interface address? <code>ping</code></td></tr>
<tr><td>3. OSPF on the interface</td><td>Listed, in the right area, not passive? <code>show ip ospf interface IF</code></td></tr>
<tr><td>4. Hellos</td><td>Arriving and leaving? <code>tcpdump -ni IF proto ospf</code></td></tr>
<tr><td>5. Hello parameters</td><td>Area, Hello/Dead timers, mask, authentication match? Compare <code>show ip ospf interface</code> on both ends; debug hello names the mismatch</td></tr>
<tr><td>6. Database exchange</td><td>Stuck in ExStart/Exchange? Compare MTU</td></tr>
<tr><td>7. Identity</td><td>Router IDs unique? <code>show ip ospf</code> on both</td></tr>
<tr><td>8. Routes</td><td>Full but routes missing? Check passive vs not-in-OSPF, network types, LSDB contents</td></tr>
</tbody></table>
<p><b>Write a log as you go:</b> time, command, what it showed, what that rules out. It keeps you from re-checking things, and it is what a reviewer (or the next shift) reads.</p>
<p><b>Change one thing at a time</b>, and re-check the neighbour state after each change. Fixing two things at once hides which one was the fault.</p>`,
 code:[{t:"Two-ended comparison in one go (FRR, run on both routers)",src:`show interface brief
show ip ospf interface eth1
show ip ospf neighbor
show ip ospf | include Router ID
show running-config ospfd
# Linux shell on the router node
ip -br addr show eth1
ip link show eth1 | grep -o 'mtu [0-9]*'
tcpdump -ni eth1 -c 6 -vv proto ospf      # Hello contents: area, timers, router ID, auth type`,note:"tcpdump -vv decodes OSPF Hellos: you can read both routers' area, timers and authentication type straight from the wire."}],
 breaks:[
 ["Hellos leave both sides, no neighbour","One of the Hello parameters differs","tcpdump -vv on the link shows both Hellos; compare area, intervals, mask, auth"],
 ["Neighbour forms and drops every 40 s","Hellos lost one way, or a dead interval shorter than the far side's hello","Neighbour dead timer counting down to 0; compare timers; check for drops"],
 ["Full adjacency, but a LAN route missing","LAN interface not in OSPF (not just passive)","LSDB lacks the prefix: <code>show ip ospf database router RID</code>"],
 ["Route present but path unexpected","Cost on one interface changed","<code>show ip ospf interface</code> costs along both paths; <code>show ip ospf route</code>"]],
 prod:`<p>On real networks you often can't change the far end yourself (another team, a provider, a firewall). That makes the two-ended comparison a conversation: collect your side's facts, ask for theirs, compare. Change windows for OSPF fixes are usually short, because a wrong change can drop adjacencies across a site.</p>`,
 apply:`<p>Practise the checklist in the lab's fault rounds with a timer running. For each fault, your log must show the command that found it, the fix, and the command that proved the fix.</p>`,
 quiz:[{q:"tcpdump on a link shows Hellos from both routers with area 0.0.0.0 and 0.0.0.1. What's the fault?",o:["MTU mismatch","Area mismatch","Duplicate router ID","Passive interface"],a:1,w:"The area ID in Hellos must match for the neighbour to form."},
  {q:"A neighbour sits in Init on R1. What does that tell you?",o:["Everything is fine","R1 hears R2's Hellos, but R2 isn't listing R1, so R1's Hellos aren't reaching R2 (or R2 rejects them)","MTU mismatch","The DR is down"],a:1,w:"Init means one-way; look at the path from R1 to R2 and at R2's view."},
  {q:"Why change only one thing at a time while fixing a neighbour?",o:["Routers allow one change per minute","So you know which change fixed it and don't introduce new faults","It is faster","OSPF requires it"],a:1,w:"One change, one test keeps the cause clear and the log honest."}],
 watch:"ospf troubleshooting neighbor not forming checklist lab"}
],
lab:{t:"Four routers, one area: build OSPF, steer it, then fix planted faults",where:"~/pitstop-labs/net/n8",
 pred:"In a square of four routers with equal costs, how many paths will r1 install to r3's LAN, and what happens to them when you raise the cost on r1's link to r4?",
 setupNote:`<p>Containerlab on Linux (Docker, containerlab, sudo). About 2 GB RAM. Nodes: <b>r1</b> to <b>r4</b> (FRR, quay.io/frrouting/frr, daemons with zebra and ospfd on, IP forwarding on) cabled in a square: r1:eth1–r2:eth1 (10.0.12.0/24, .1 and .2), r2:eth2–r3:eth1 (10.0.23.0/24, .2 and .3), r3:eth2–r4:eth1 (10.0.34.0/24, .3 and .4), r4:eth2–r1:eth2 (10.0.14.0/24, .4 and .1). Loopbacks 1.1.1.1 to 4.4.4.4/32. LANs: r1:eth3 10.1.0.1/24 with host <b>h1</b> 10.1.0.10; r3:eth3 10.3.0.1/24 with host <b>h3</b> 10.3.0.10 (ghcr.io/hellt/network-multitool). r4 has a static default route to a blackhole standing in for the internet. At start: addresses only, no OSPF. <code>./break.sh</code> plants three random faults from a pool (area, timers, MTU, passive link, authentication, duplicate router ID, network type); <code>./break.sh reveal</code> lists them after you finish. Packet Tracer alternative: four 2911 routers and two PCs.</p>`,
 setup:`cd ~/pitstop-labs/net/n8 && ./up.sh
docker exec -it clab-n8-r1 vtysh
docker exec -it clab-n8-h1 bash`,
 steps:[
 {s:"Build OSPF: configure all four routers (router ID from the loopback, every link point-to-point in area 0, LANs passive, loopbacks in OSPF, reference bandwidth 100000). Make r4 originate a default route.",ok:"<code>show ip ospf neighbor</code> shows two Full neighbours on every router; h1 pings h3; r1, r2 and r3 have an O*E2 default via OSPF.",h:["Use the r1 config from card 3 as a template.","If a neighbour doesn't form, compare <code>show ip ospf interface</code> on both ends before changing anything."]},
 {s:"Read the result: on r1 show the LSDB, the OSPF routes, and the routes to 10.3.0.0/24. Explain the two equal-cost paths. Traceroute from h1 to h3 several times.",ok:"r1 shows 10.3.0.0/24 with two next hops (via r2 and via r4) and you explain the equal costs; the LSDB lists four router LSAs.",h:["<code>show ip route 10.3.0.0/24</code> shows both next hops.","traceroute may show one path each time; ECMP hashes per flow."]},
 {s:"Steer and fail: raise the cost on r1:eth2 (towards r4) so only the r2 path is used; predict r1's table first. Then, with a ping running from h1, take r1:eth1 down and measure the outage from ping timestamps. Restore.",ok:"After the cost change one next hop remains; on failure traffic moves to the r4 path within about the dead interval or faster, with your measured time and explanation.",h:["Interface down on a point-to-point link is detected at once; a silent failure waits for the dead timer (40 s by default).","Compare with the static-route blackhole in N7."]},
 {s:"Fault rounds: run <code>./break.sh</code>, start a 30-minute timer, and find and fix all three faults using card 4's checklist. Keep a written log: time, command, result, conclusion.",ok:"All adjacencies back to Full and h1 reaching h3 within 30 minutes; a log entry per fault with the finding command, the fix and the proof; <code>./break.sh reveal</code> matches your findings.",h:["Start with <code>show ip ospf neighbor</code> on every router and list which adjacencies are missing or stuck.","The stuck state tells you which class of fault to look for (card 2)."]},
 {s:"Run <code>./break.sh</code> once more for a second round (aim for under 20 minutes), then run <code>./check.sh</code>.",ok:"<code>./check.sh</code> passes: four routers with unique router IDs, every link adjacency Full, LANs passive and advertised, default route learned on r1 to r3, h1 reaches h3.",h:["If you get stuck for more than 10 minutes on one fault, write down what you have ruled out, then move on and come back."]}
 ],
 accept:["Final FRR configs for all four routers, committed to a repo with a one-page diagram (routers, links, addresses, costs, router IDs).","Your fault logs for both rounds, with times, commands, findings, fixes and proofs.","The failover measurement and the cost-steering before/after, each with your explanation."],
 stretch:"Move r3's LAN and the r2–r3 and r3–r4 links into area 1 so r2 and r4 become ABRs. Show the type 3 LSAs in r1's database, then summarise area 1 on the ABRs (area 1 range) and show the effect on r1's table.",
 done:"Paste ./check.sh output, show ip ospf neighbor from r1, and your fault logs with times."},
boss:["Explain, without notes, how OSPF goes from two routers being cabled together to both having full routes: Hellos, the states, the database exchange, flooding and SPF.","A neighbour is stuck in each of these states in turn: none, Init, 2-Way on a point-to-point link, ExStart. Give the most likely cause of each and the command that confirms it.","Given a square of four routers with costs on each link, calculate r1's best path and next hops to r3's LAN, then say what changes if one link fails."]
});
