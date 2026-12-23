/* Lap: Switch security and ACLs (n6). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n6",track:"net",name:"Switch security and ACLs",
goal:"Stop rogue DHCP servers, ARP spoofing and unknown devices at the access port, and write standard and extended ACLs that block and allow exactly what they should.",
res:[["nftables wiki: bridge filtering and matching","https://wiki.nftables.org/wiki-nftables/index.php/Main_Page"],["bridge(8) man page: fdb, learning, locked ports","https://man7.org/linux/man-pages/man8/bridge.8.html"],["US Senate Commerce Committee: kill chain analysis of the 2013 Target breach","https://www.commerce.senate.gov/services/files/24d3c229-4f2f-405d-b8db-a3a67f183883"],["FRR docs: access lists (route filtering, not packet filtering)","https://docs.frrouting.org/en/latest/filter.html"],["Cisco Packet Tracer","https://www.netacad.com/cisco-packet-tracer"],["Cisco CCNA exam topics","https://learningnetwork.cisco.com/s/ccna-exam-topics"],["Videos: DHCP snooping, dynamic ARP inspection, port security","https://www.youtube.com/results?search_query=dhcp+snooping+dynamic+arp+inspection+port+security+ccna+lab"]],
work:"With permission and read-only access, check one access switch: show port-security, show ip dhcp snooping, show ip arp inspection, and show access-lists (or your vendor's equivalents). Note which protections are on, which ports are trusted, and whether the counters show any violations or drops. Ask the network team which ACLs protect servers from user VLANs. Report gaps to them; change nothing.",
cards:[
{id:"n6c1",hat:"p",t:"Port security: control which devices may use a port",
 pred:"An attacker plugs a laptop into a meeting-room port and runs a tool that sends thousands of frames per second from random MAC addresses. What happens to the switch, and what simple limit would stop it?",
 basics:`<p><b>Port security</b> limits which MAC addresses may send on a switch port, and how many. If a frame arrives from a MAC that isn't allowed, the port drops it, logs it, or shuts down. It is the first, simplest control at the edge of the network.</p>`,
 why:`<p>Access ports sit in meeting rooms, reception areas and empty desks. A generic but realistic scenario: a visitor plugs a laptop into a free wall socket and gets a normal office IP in the staff VLAN. A <b>MAC flooding</b> tool such as macof can fill a switch's MAC table in seconds; once it is full, the switch floods unknown unicast to every port in the VLAN, so the attacker can capture other people's traffic. Port security caps both risks with a few lines of config.</p>`,
 how:`<p><b>What you can set per port:</b> the maximum number of MACs (1 for a PC, 2 or 3 for a phone with a PC behind it), specific allowed MACs, or <b>sticky</b> learning (the first MACs seen are remembered and saved in the config).</p>
<table><tbody>
<tr><td>protect</td><td>Drop frames from unknown MACs silently</td></tr>
<tr><td>restrict</td><td>Drop, log and count violations</td></tr>
<tr><td>shutdown (default)</td><td>Err-disable the whole port until an engineer re-enables it</td></tr>
</tbody></table>
<p><b>Limits:</b> MAC addresses are easy to fake, so port security stops accidents and lazy attacks, not a determined attacker who copies a printer's MAC. The stronger control is <b>802.1X</b> (the device authenticates before the port opens), often with MAC authentication bypass for printers and cameras.</p>
<p><b>Linux equivalent (used in the lab):</b> turn off learning on the port, add the allowed MAC as a static FDB entry, and drop other source MACs with an nftables bridge rule. Linux also has <code>locked</code> ports for 802.1X-style use.</p>`,
 code:[{t:"Cisco port security (works in Packet Tracer)",src:`interface Gi0/5
 switchport mode access
 switchport access vlan 10
 switchport port-security
 switchport port-security maximum 2
 switchport port-security mac-address sticky
 switchport port-security violation restrict
end
show port-security
show port-security interface Gi0/5
show port-security address`,note:"Port security needs a static access (or trunk) port; it won't enable on a port left in dynamic DTP mode."},
 {t:"Linux bridge equivalent",src:`# allow only one MAC on eth5
bridge link set dev eth5 learning off
bridge fdb add aa:c1:ab:00:00:05 dev eth5 master static
nft add table bridge sec
nft add chain bridge sec fwd '{ type filter hook forward priority 0; policy accept; }'
nft add rule bridge sec fwd iifname "eth5" ether saddr != aa:c1:ab:00:00:05 counter drop
nft list chain bridge sec fwd          # counters show violations`,note:"The counter on the drop rule plays the role of Cisco's violation count in restrict mode."}],
 breaks:[
 ["User's port goes err-disabled after plugging in a dock","Dock adds a new MAC beyond the maximum (shutdown mode)","<code>show port-security interface</code> shows the violation; raise the maximum or clear the sticky MAC, then shut/no shut"],
 ["Phone works, PC behind it doesn't","Maximum set to 1, phone took the slot","Set maximum 2 (or 3) on phone ports"],
 ["Device replaced, port stays dead","Sticky MAC saved for the old device","<code>clear port-security sticky interface</code> and let it learn the new one"],
 ["Port security on, attacker still gets in with a cloned MAC","MAC spoofing defeats port security","Use 802.1X; profile devices; alert on the same MAC on two ports"]],
 prod:`<p>Common practice: port security with restrict and a sensible maximum on user ports as a baseline, 802.1X with a RADIUS server (Cisco ISE, Aruba ClearPass, FreeRADIUS) where the organisation can support it, and unused ports shut and placed in a parking VLAN. Violations go to syslog and the SIEM, where a security team can see them.</p>`,
 apply:`<p>Write the config for three port types on one switch: a single PC, a phone with a PC behind it, and a meeting-room port. Choose a maximum, sticky or not, and a violation mode for each, with one line of reasoning per choice.</p>`,
 quiz:[{q:"Which violation mode logs and drops unknown MACs but keeps the port up?",o:["protect","restrict","shutdown","sticky"],a:1,w:"restrict drops and logs; protect drops silently; shutdown disables the port."},
  {q:"Why does MAC flooding let an attacker see other users' traffic?",o:["It changes VLANs","A full MAC table makes the switch flood unknown unicast to all ports","It disables STP","It breaks ARP"],a:1,w:"Once the table is full, new destinations are unknown and get flooded out every port in the VLAN."},
  {q:"What defeats port security most easily?",o:["Changing IP address","Copying an allowed device's MAC address","Using IPv6","Using Wi-Fi"],a:1,w:"MAC addresses can be set in software. 802.1X is the stronger control."}],
 watch:"port security cisco sticky mac violation modes mac flooding"},

{id:"n6c2",hat:"p",t:"DHCP snooping: only trusted ports may hand out addresses",
 pred:"Someone plugs a home Wi-Fi router into an office port. Half the PCs on that floor lose internet the next morning. Explain why, and which switch feature prevents it.",
 basics:`<p>Any device can answer a DHCP request. A <b>rogue DHCP server</b> hands out wrong addresses, a wrong gateway or a wrong DNS server. <b>DHCP snooping</b> makes the switch trust DHCP server replies only on ports you mark as trusted (uplinks toward the real server) and drop them everywhere else.</p>`,
 why:`<p>The home-router case is generic, but every NOC sees it: the router's LAN side runs its own DHCP server, and clients that renew their lease take whichever offer arrives first. Those clients get 192.168.0.x addresses and a gateway that leads nowhere. The same trick on purpose is an attack: a rogue server sets itself as the gateway or DNS server and quietly sits in the middle of every connection.</p>`,
 how:`<p><b>DHCP recap:</b> client sends Discover (broadcast, UDP 68 → 67), servers send Offer, client sends Request, server sends Ack. Server messages come <b>from UDP port 67</b>.</p>
<p><b>Snooping rules:</b> on <b>untrusted</b> ports (all access ports), drop server messages (Offer, Ack, Nak). On <b>trusted</b> ports (uplinks, the port to the real server), allow everything. The switch also rate-limits DHCP on untrusted ports (for example 15 packets per second) to stop starvation attacks, where a tool requests thousands of leases to empty the pool.</p>
<p><b>The binding table:</b> while snooping, the switch records each lease: MAC, IP, VLAN, port, lease time. That table is what <b>Dynamic ARP Inspection</b> (card 3) and IP Source Guard check against, so snooping is the foundation of both.</p>
<p><b>Option 82:</b> by default Cisco snooping inserts option 82 (relay agent information) into client requests. Some DHCP servers reject requests carrying it without a relay address, so <code>no ip dhcp snooping information option</code> is a common fix when clients stop getting addresses after snooping is turned on.</p>`,
 code:[{t:"Cisco DHCP snooping (Packet Tracer supports the basics)",src:`ip dhcp snooping
ip dhcp snooping vlan 10,20
no ip dhcp snooping information option
interface Gi0/1
 description uplink to core / DHCP server
 ip dhcp snooping trust
interface range Gi0/2 - 24
 ip dhcp snooping limit rate 15
end
show ip dhcp snooping
show ip dhcp snooping binding
show ip dhcp snooping statistics`,note:"Enable snooping on the VLANs too; the global command alone does nothing."},
 {t:"Linux bridge equivalent: drop DHCP server replies from untrusted ports",src:`# eth2 faces the real DHCP server; every other port is untrusted
nft add table bridge sec
nft add chain bridge sec fwd '{ type filter hook forward priority 0; policy accept; }'
nft add rule bridge sec fwd iifname != "eth2" udp sport 67 udp dport 68 counter drop
nft list chain bridge sec fwd
# watch offers arriving at a client
tcpdump -eni eth1 'udp port 67 or udp port 68'`,note:"This copies the core rule of snooping (trusted vs untrusted). It does not build a binding table; the lab uses static bindings where DAI needs them."}],
 breaks:[
 ["Clients get 192.168.0.x or 192.168.1.x addresses","Rogue DHCP server (home router) on an access port","Client lease file or <code>ipconfig /all</code> shows the server IP; find its MAC; shut that port; enable snooping"],
 ["After enabling snooping, nobody gets an address","Uplink not trusted, or the server rejects option 82","<code>show ip dhcp snooping statistics</code> shows drops; trust the uplink; disable option 82 insertion if needed"],
 ["Access port err-disabled for DHCP rate","Client or attack exceeded the rate limit","Log names the port; investigate the device; raise the limit for legitimate busy ports (APs)"],
 ["Binding table empty after a reload","Bindings are in memory only","Configure the snooping database to save to flash or a server"]],
 prod:`<p>DHCP snooping is enabled on every user VLAN in most managed networks, with trust only on uplinks. Teams keep the binding database persistent, feed snooping and DAI drops to syslog, and treat a rogue DHCP alert as a security event, not just a network one.</p>`,
 apply:`<p>In the lab, run the rogue server, capture both Offers arriving at a client with <code>tcpdump -eni</code>, and note which one wins. Then add the snooping rule and prove the rogue Offer is dropped (rule counter rises, client only sees the real server).</p>`,
 quiz:[{q:"Which ports should be trusted for DHCP snooping?",o:["All access ports","Ports toward the legitimate DHCP server or relay, usually uplinks","Ports with phones","None"],a:1,w:"Only ports that lead to the real server may send Offers and Acks."},
  {q:"After enabling DHCP snooping, clients stop getting addresses, and the server logs show requests with option 82. Likely fix?",o:["Disable STP","Stop the switch inserting option 82 (or configure the server to accept it)","Add more VLANs","Shorten the lease time"],a:1,w:"Some servers drop requests with option 82 from a switch that is not a relay."},
  {q:"Which other features depend on the DHCP snooping binding table?",o:["STP and VTP","Dynamic ARP Inspection and IP Source Guard","OSPF and BGP","PoE and LLDP"],a:1,w:"Both check traffic against the MAC/IP/port bindings learned by snooping."}],
 watch:"dhcp snooping rogue dhcp server explained lab"},

{id:"n6c3",hat:"p",t:"Dynamic ARP Inspection: stop ARP spoofing",
 pred:"An attacker on your VLAN sends ARP replies saying the gateway's IP lives at the attacker's MAC. What do victims do with that, and what can the switch check to stop it?",
 basics:`<p><b>ARP spoofing</b> (ARP poisoning) is lying in ARP: "the gateway is at my MAC". Hosts believe it, update their ARP caches, and send their traffic to the attacker, who can read or change it and pass it on. <b>Dynamic ARP Inspection</b> (DAI) makes the switch check every ARP message on untrusted ports against the DHCP snooping bindings and drop lies.</p>`,
 why:`<p>ARP has no authentication, so ARP spoofing works on any flat LAN without protection, and tools that do it are free and easy to use. A generic scenario: a contractor's laptop on the guest-free office VLAN runs a spoofing tool "for testing"; for an hour, every user's traffic to the internet passes through that laptop, and nobody notices until certificate warnings start appearing. DAI turns the attack into dropped packets and a log line.</p>`,
 how:`<p><b>The attack:</b> the attacker sends gratuitous ARP replies: sender IP 10.0.10.1 (the gateway), sender MAC = attacker. Victims overwrite their entry for 10.0.10.1. The attacker also lies to the gateway about the victims to see both directions.</p>
<p><b>DAI checks</b> on untrusted ports: is there a snooping binding for this sender IP with this sender MAC on this port and VLAN? If not, drop and log. Trusted ports (uplinks, the router) are not checked. Hosts with static IPs have no binding, so they need an <b>ARP ACL</b> entry, or they are blocked.</p>
<p><b>Extra validation</b> (optional): check that the Ethernet source MAC matches the ARP sender MAC, and drop invalid IPs such as 0.0.0.0 or broadcast. DAI also rate-limits ARP on untrusted ports (15 per second by default on Cisco).</p>
<p><b>IP Source Guard</b> is the IP-layer sibling: it drops IP packets whose source IP and MAC don't match the binding for that port.</p>
<p><b>Linux equivalent in the lab:</b> nftables bridge rules that drop ARP claiming the gateway's IP unless it arrives on the gateway's port, plus per-port IP/MAC pairs for hosts.</p>`,
 code:[{t:"Cisco DAI",src:`ip arp inspection vlan 10
ip arp inspection validate src-mac ip
interface Gi0/1
 ip arp inspection trust
! a static host with no DHCP binding
arp access-list STATIC-HOSTS
 permit ip host 10.0.10.5 mac host aabb.cc00.0005
ip arp inspection filter STATIC-HOSTS vlan 10
end
show ip arp inspection statistics vlan 10
show ip arp inspection interfaces`,note:"Turn DHCP snooping on first. Without bindings, DAI drops every ARP from untrusted DHCP clients."},
 {t:"Linux bridge equivalent and a spoof test",src:`# on the switch: only the gateway's port (eth1) may claim 10.0.10.1
nft add rule bridge sec fwd iifname != "eth1" arp saddr ip 10.0.10.1 counter drop
# per-port binding for h1 on eth3
nft add rule bridge sec fwd iifname "eth3" arp saddr ip != 10.0.10.11 counter drop
# on the attacker (lab only): claim the gateway's IP with gratuitous ARP
ip addr add 10.0.10.1/32 dev eth1
arping -U -c 3 -I eth1 10.0.10.1
# on a victim: did the gateway's MAC change?
ip neigh show 10.0.10.1`,note:"Run the spoof only inside the lab. Doing it on any network you don't own is an attack."}],
 breaks:[
 ["Users see the gateway's MAC change, then certificate warnings","ARP spoofing on the VLAN","<code>ip neigh</code> / <code>arp -a</code> on victims show the attacker's MAC; find its port; enable DAI"],
 ["After enabling DAI, a printer with a static IP goes offline","No snooping binding for a static host","<code>show ip arp inspection statistics</code> shows drops; add an ARP ACL entry or a static binding"],
 ["Uplink drops ARP after DAI is enabled","Uplink not trusted","Trust uplinks and router ports"],
 ["Port err-disabled for ARP rate","ARP burst above the limit (a busy server, or a scan)","Check the device; raise the limit on that port if legitimate"]],
 prod:`<p>DHCP snooping plus DAI on user VLANs is a common baseline in enterprises and a frequent audit item. Wi-Fi controllers do similar checks for wireless clients. Encryption at higher layers (HTTPS, TLS) limits the damage when spoofing does succeed, which is why both layers matter.</p>`,
 apply:`<p>In the lab, run the spoof, show the victim's ARP entry changing and its traffic going through the attacker (tcpdump on the attacker), then add the DAI-equivalent rules and show the spoof failing while normal traffic keeps working.</p>`,
 quiz:[{q:"What does DAI check an ARP message against?",o:["The routing table","The DHCP snooping binding table (and ARP ACLs)","The MAC address table","DNS records"],a:1,w:"It compares sender IP and MAC with the binding for that port and VLAN."},
  {q:"DAI is enabled, and a server with a static IP loses connectivity. Why?",o:["The server's cable","No DHCP binding exists for it, so its ARPs are dropped","STP blocked it","Its VLAN was deleted"],a:1,w:"Static hosts need an ARP ACL entry or static binding."},
  {q:"Which ports should be trusted for DAI?",o:["Every port","Uplinks and router-facing ports","User ports only","Ports with PoE"],a:1,w:"Trusted ports are not inspected; uplinks carry ARP for many hosts and must be trusted."}],
 watch:"arp spoofing dynamic arp inspection explained lab"},

{id:"n6c4",hat:"p",t:"ACLs: standard, extended, and where to put them",
 pred:"Users in 10.0.10.0/24 must reach the web server 10.0.20.10 on port 80 only. Write the rule in words, and say which interface and direction you would apply it on.",
 basics:`<p>An <b>access control list</b> (ACL) is an ordered list of permit and deny rules that a router or switch checks against packets. A <b>standard</b> ACL matches only the source address. An <b>extended</b> ACL matches protocol, source, destination and ports. Rules are checked top to bottom; the first match wins; anything not matched is denied by an invisible final rule.</p>`,
 why:`<p>ACLs and firewalls are how networks are split into zones. The US Senate Commerce Committee's 2014 analysis of the 2013 Target breach describes attackers entering with credentials stolen from an HVAC contractor and then reaching the point-of-sale systems that held card data; the report points to weak separation between those parts of the network among the missed opportunities. You can read the report (linked in this lap's resources). Precise rules between zones are the everyday version of that lesson.</p>`,
 how:`<p><b>Wildcard masks</b> (Cisco): the inverse of the subnet mask. /24 → <code>0.0.0.255</code>; /26 → <code>0.0.0.63</code>; one host → <code>host 10.0.20.10</code> (or 0.0.0.0); anything → <code>any</code>. A 0 bit means "must match", a 1 bit means "don't care".</p>
<table><tbody>
<tr><td>Standard</td><td>numbers 1 to 99, 1300 to 1999, or named</td><td>source only</td><td>place close to the <b>destination</b> (otherwise it blocks the source from everything)</td></tr>
<tr><td>Extended</td><td>100 to 199, 2000 to 2699, or named</td><td>protocol, source, destination, ports</td><td>place close to the <b>source</b> (drop unwanted traffic early)</td></tr>
</tbody></table>
<p><b>Rules:</b> one ACL per interface, per direction, per protocol. <b>Inbound</b> is checked as packets enter the interface, <b>outbound</b> as they leave. Order matters: put specific rules before general ones. Because of the implicit deny, an ACL with only deny lines blocks everything; end with a permit if that's what you mean.</p>
<p><b>Stateless:</b> classic router ACLs don't track connections, so return traffic must be allowed by the other direction's rules (or with the <code>established</code> keyword for TCP). Firewalls (N12) and nftables with <code>ct state</code> are stateful.</p>
<p><b>On Linux routers</b> the ACL is an nftables rule set. Note: FRR's <code>access-list</code> command filters <b>routes</b> (for route maps and distribute lists), not packets.</p>`,
 code:[{t:"Cisco: standard and extended ACLs (Packet Tracer)",src:`! standard: only the first half of VLAN 10 may reach the server LAN (applied near the destination)
access-list 10 permit 10.0.10.0 0.0.0.127
interface Gi0/1
 ip access-group 10 out
! extended named ACL, near the source
ip access-list extended USERS-TO-SERVERS
 permit tcp host 10.0.10.11 host 10.0.20.10 eq 80
 permit icmp 10.0.10.0 0.0.0.255 host 10.0.20.10 echo
 deny   ip 10.0.10.0 0.0.0.255 10.0.20.0 0.0.0.255 log
 permit ip any any
interface Gi0/0.10
 ip access-group USERS-TO-SERVERS in
end
! hit counters per line:
show access-lists
show ip interface Gi0/0.10 | include access list`,note:"The final 'permit ip any any' keeps internet and other traffic working; without it the implicit deny blocks everything not listed."},
 {t:"The same policy with nftables on a Linux/FRR router",src:`nft add table inet acl
nft add chain inet acl fwd '{ type filter hook forward priority 0; policy accept; }'
nft add rule inet acl fwd ct state established,related accept
nft add rule inet acl fwd ip saddr 10.0.10.11 ip daddr 10.0.20.10 tcp dport 80 accept
nft add rule inet acl fwd ip saddr 10.0.10.0/24 ip daddr 10.0.20.10 icmp type echo-request accept
nft add rule inet acl fwd ip saddr 10.0.10.0/24 ip daddr 10.0.20.0/24 counter log prefix "ACL-DENY " drop
nft list ruleset -a                      # rules with handles and counters
# test from hosts: curl -m 3 http://10.0.20.10 ; ping -c2 10.0.20.10 ; nc -zv -w 3 10.0.20.10 443`,note:"nftables is stateful here (ct state), so replies don't need their own rules. Always test both what should pass and what should fail."}],
 breaks:[
 ["After applying an ACL, everything through the interface stops","Only deny lines, so the implicit deny blocks the rest","<code>show access-lists</code>: no hits on permits; add the permits you need, ending with an explicit permit if appropriate"],
 ["Rule exists but never matches","A broader rule above it matches first, or wrong direction or interface","Hit counters per line; reorder; check in vs out with a packet walk"],
 ["Standard ACL blocks users from the internet too","Placed near the source, so it blocks all their traffic","Move standard ACLs close to the destination, or use an extended ACL"],
 ["Wildcard 0.0.0.192 used for a /26","Subnet mask typed instead of wildcard","/26 wildcard is 0.0.0.63"],
 ["TCP replies blocked with a stateless ACL on the return path","Return traffic not permitted","Add 'established' for TCP, or use a stateful firewall"]],
 prod:`<p>Teams keep ACLs in version control with a comment per line (ticket number, owner), review changes as diffs, and test them with a list of flows that must pass and must fail before and after. Hit counters show unused lines to clean up. Large environments move zone rules to firewalls (N12) and keep router ACLs for simple infrastructure protection, such as limiting who can SSH to network devices.</p>`,
 apply:`<p>Write an extended ACL in Cisco syntax and an nftables equivalent for: h1 may reach the server on 80 and 443; the whole user subnet may ping it; nothing else from users may reach the server subnet; everything else is allowed. Write a test table of six flows with expected results, then test them in the lab.</p>`,
 quiz:[{q:"What is the wildcard mask for 10.0.10.64/26?",o:["255.255.255.192","0.0.0.63","0.0.0.192","0.0.0.127"],a:1,w:"/26 mask is 255.255.255.192; the inverse is 0.0.0.63."},
  {q:"Where should a standard ACL usually be placed?",o:["Close to the source","Close to the destination","On every interface","On the loopback"],a:1,w:"It matches only the source, so placing it near the source would block that source from everywhere."},
  {q:"An extended ACL has permit tcp any host 10.0.20.10 eq 80 as line 20 and deny ip any any as line 10. What happens to HTTP traffic to the server?",o:["Allowed","Denied: line 10 matches first","Allowed only if logged","Depends on direction"],a:1,w:"First match wins. Line 10 matches everything before line 20 is reached."}],
 watch:"standard vs extended acl wildcard mask placement ccna"}
],
lab:{t:"Rogue DHCP, ARP spoofing, a locked port and a server ACL",where:"~/pitstop-labs/net/n6",
 pred:"The attacker node will run a rogue DHCP server and then an ARP spoof. For each attack, predict what a victim host will see and which single rule on the switch would stop it.",
 setupNote:`<p>Containerlab on Linux (Docker, containerlab, sudo). About 2 GB RAM. All attacks run only between lab containers. Nodes: <b>sw1</b>, a Linux node with bridge br0 and nftables (Alpine or network-multitool with nft installed), ports eth1 to r1, eth2 to dhcp, eth3 to h1, eth4 to h2, eth5 to evil; <b>r1</b> (FRR, quay.io/frrouting/frr, with nftables available) as gateway 10.0.10.1/24 on eth1 and 10.0.20.1/24 on eth2; <b>dhcp</b> (dnsmasq at 10.0.10.2, pool .100 to .199, reservations by MAC: h1 = 10.0.10.11, h2 = 10.0.10.12; the lab sets fixed MACs); <b>h1</b>, <b>h2</b> (DHCP clients, ghcr.io/hellt/network-multitool); <b>evil</b> (network-multitool plus dnsmasq and arping) with helper <code>./evil.sh dhcp|arp|stop</code>; <b>srv</b> on r1:eth2 at 10.0.20.10 running a web server on 80 and 443. Packet Tracer alternative for Cisco syntax: port security, DHCP snooping and ACLs (check whether your Packet Tracer version supports DAI).</p>`,
 setup:`cd ~/pitstop-labs/net/n6 && ./up.sh
docker exec -it clab-n6-sw1 sh
docker exec -it clab-n6-h2 sh`,
 steps:[
 {s:"Baseline: on h1 and h2 renew DHCP (<code>udhcpc -i eth1 -n -q</code> or the README's command), record address, gateway and DNS, and ping srv. Record sw1's FDB.",ok:"h1 = 10.0.10.11 and h2 = 10.0.10.12 from 10.0.10.2, both ping srv.",h:["Capture on h2 with <code>tcpdump -eni eth1 port 67 or port 68</code> to see the four DHCP messages."]},
 {s:"Rogue DHCP: run <code>./evil.sh dhcp</code>, release and renew on h2 several times while capturing. Then add the snooping-equivalent rule on sw1 (only eth2 may send from UDP 67) and renew again.",ok:"Before: two Offers seen, and at least once h2 takes the rogue lease (wrong gateway). After: only the real Offer reaches h2, and the rule counter shows the rogue Offers dropped.",h:["The rogue server offers a different range and evil's own address as gateway; that's how you tell them apart.","<code>nft list chain bridge sec fwd</code> shows counters."]},
 {s:"ARP spoof: stop the rogue DHCP, run <code>./evil.sh arp</code>, and show h1's ARP entry for 10.0.10.1 switching to evil's MAC (<code>ip neigh</code>, <code>tcpdump -eni eth1 arp</code>). Then add the DAI-equivalent rules on sw1 and repeat.",ok:"Before: h1's gateway entry shows evil's MAC. After: the entry stays r1's MAC (flush it once to be sure) and the ARP rule counter rises.",h:["Only r1's port (eth1) may send ARP claiming 10.0.10.1.","Add per-port bindings for h1 (eth3) and h2 (eth4) as a second layer."]},
 {s:"Port security: lock eth5 to evil's current MAC (learning off, static FDB, nft drop for other source MACs). On evil, change its MAC (<code>ip link set eth1 address 02:00:00:00:66:66</code>) and try to ping r1.",ok:"With the original MAC evil can ping r1; with the new MAC its frames are dropped, and the drop counter shows it.",h:["Bring evil's interface down before changing the MAC, then up again."]},
 {s:"Server ACL on r1: write nftables rules so h1 reaches srv on 80 and 443, the whole 10.0.10.0/24 may ping srv, and nothing else from 10.0.10.0/24 reaches 10.0.20.0/24. Test six flows from h1 and h2 against your test table. Then run <code>./check.sh</code>.",ok:"Every flow in your test table matches its expected result, and <code>./check.sh</code> passes (rogue DHCP offers and gateway ARP spoofs blocked at sw1, eth5 locked, h1 reaches srv on 80, h2 can ping srv but not reach port 80).",h:["Start with ct state established,related accept.","Test with <code>curl -m 3</code>, <code>nc -zv -w 3</code> and <code>ping -c2</code>."]}
 ],
 accept:["Before-and-after evidence (captures, ip neigh output, rule counters) for rogue DHCP, ARP spoofing and the locked port.","The nftables rule sets for sw1 and r1, commented line by line, plus the Cisco equivalents you would use on real switches.","A flow test table for the ACL with expected and actual results."],
 stretch:"Replace the static ARP rules with a small script that reads dnsmasq's lease file and generates per-port IP/MAC rules (a do-it-yourself binding table), and explain what it still misses compared with real DHCP snooping plus DAI.",
 done:"Paste ./check.sh output, the rule counters after each attack, and your ACL test table."},
boss:["Explain, without notes, how a rogue DHCP server and an ARP spoof each hijack traffic, and exactly what DHCP snooping and DAI check to stop them.","Write, from memory, a named extended ACL that lets one host reach a server on TCP 443, lets a subnet ping it, and blocks everything else to it. Say where you'd apply it and why.","DHCP snooping was just enabled and nobody on the VLAN gets an address. List the three most likely causes and how you would confirm each."]
});
