/* Lap: IPv6 (n2). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n2",track:"net",name:"IPv6",
goal:"Read and write IPv6 addresses fluently, configure SLAAC and DHCPv6, read neighbour discovery, and route IPv6 with static routes and OSPFv3.",
res:[["RFC 8200: IPv6 specification","https://www.rfc-editor.org/rfc/rfc8200"],["RFC 4861: Neighbor Discovery","https://www.rfc-editor.org/rfc/rfc4861"],["RFC 4862: Stateless address autoconfiguration (SLAAC)","https://www.rfc-editor.org/rfc/rfc4862"],["RFC 8415: DHCPv6","https://www.rfc-editor.org/rfc/rfc8415"],["RFC 4890: what ICMPv6 a firewall must allow","https://www.rfc-editor.org/rfc/rfc4890"],["FRR docs: IPv6 router advertisements","https://docs.frrouting.org/en/latest/ipv6.html"],["FRR docs: OSPFv3 (ospf6d)","https://docs.frrouting.org/en/latest/ospf6d.html"],["Google IPv6 adoption statistics","https://www.google.com/intl/en/ipv6/statistics.html"],["Videos: IPv6 for CCNA, SLAAC and NDP","https://www.youtube.com/results?search_query=ipv6+ccna+slaac+ndp+dhcpv6+explained"]],
work:"With permission, check whether your office or home network has IPv6: run ip -6 addr and ip -6 route on your machine and note the prefix length, whether the address came from SLAAC or DHCPv6, and which router is the default. Ask your network team whether IPv6 is enabled on purpose or by accident. Read-only.",
cards:[
{id:"n2c1",hat:"p",t:"IPv6 addresses: reading, shortening and types",
 pred:"Shorten 2001:0db8:0000:0000:0000:ff00:0042:8329 as far as the rules allow. Then say why a LAN almost always uses /64.",
 basics:`<p>An <b>IPv6 address</b> is 128 bits, written as eight groups of four hex digits separated by colons. It has the same idea as IPv4: a <b>prefix</b> names the network, the rest names the interface. Every IPv6 interface has several addresses at once, and that is normal.</p>`,
 why:`<p>IPv4 ran out (see N1), and large networks now run IPv6 every day. Google's public statistics page has shown India among the highest-adoption countries for years, largely because big mobile operators such as Reliance Jio run IPv6 by default; check the live per-country map for today's figure. In a NOC you will see IPv6 in logs, routing tables and firewall rules whether or not your own office uses it, and "I don't do IPv6" is no longer an acceptable answer at interview.</p>`,
 how:`<p><b>Shortening rules:</b> drop leading zeros in each group (<code>0db8</code> → <code>db8</code>), and replace <b>one</b> run of all-zero groups with <code>::</code>. So the example becomes <code>2001:db8::ff00:42:8329</code>. Using <code>::</code> twice is illegal, because the length would be ambiguous.</p>
<p><b>Why /64:</b> the first 64 bits are the network (routing prefix + subnet), the last 64 the interface ID. SLAAC needs a /64 to build interface IDs, so LANs use /64 even though it holds 2^64 addresses. A site typically gets a /48 (65,536 /64s) or a /56 (256 /64s) from its ISP.</p>
<table><tbody>
<tr><td>::1/128</td><td>Loopback</td></tr>
<tr><td>fe80::/10</td><td>Link-local: on every interface, never routed; routing protocols and neighbour discovery use it</td></tr>
<tr><td>2000::/3</td><td>Global unicast (public, routable)</td></tr>
<tr><td>fc00::/7 (fd00::/8 used)</td><td>Unique local (ULA): private, like RFC 1918</td></tr>
<tr><td>ff00::/8</td><td>Multicast: ff02::1 all nodes, ff02::2 all routers, ff02::1:ffXX:XXXX solicited-node</td></tr>
<tr><td>2001:db8::/32</td><td>Documentation (RFC 3849)</td></tr>
</tbody></table>
<p>There is <b>no broadcast</b> in IPv6. Multicast does that job, more selectively.</p>
<p><b>Subnetting</b> is easier than in IPv4: with a /48, the fourth group is the subnet number. 2001:db8:abcd:<b>0010</b>::/64 is subnet 16 (hex 10).</p>`,
 code:[{t:"Read your own IPv6 state (read-only)",src:`ip -6 addr                     # global, link-local (fe80::), temporary addresses
ip -6 route                    # 'default via fe80::...' is normal: gateways are link-local
python3 -c "import ipaddress as i; a=i.ip_address('2001:0db8:0000:0000:0000:ff00:0042:8329'); print(a.compressed); print(a.exploded)"
python3 -c "import ipaddress as i; print(list(i.ip_network('2001:db8:abcd::/48').subnets(new_prefix=64))[16])"
ping -c2 ff02::1%eth0          # every IPv6 node on that link answers (use your interface name)`,note:"The <code>%eth0</code> is a zone index: link-local and link-scoped multicast addresses are only meaningful together with an interface."}],
 breaks:[
 ["Address rejected as invalid","Two '::' in one address, or a group with more than 4 hex digits","Expand it with Python's exploded form, then shorten again properly"],
 ["ping fe80::1 says 'Invalid argument'","Link-local needs the interface","<code>ping fe80::1%eth0</code>"],
 ["Host has only fe80:: addresses","No router advertisement or DHCPv6 on the link","<code>rdisc6 eth0</code> (ndisc6 package) to ask for an RA; check the router side"],
 ["Firewall rule for one host stops matching","Host uses temporary (privacy) addresses that change daily","Match the /64 or use a stable address for servers (static or DHCPv6 reservation)"]],
 prod:`<p>Teams plan IPv6 per site: one /48 per site, one /64 per VLAN, with the VLAN number encoded in the subnet group (VLAN 10 → 2001:db8:1:10::/64) so addresses are readable. Servers get static or reserved addresses; clients use SLAAC with privacy addresses. Most networks run <b>dual stack</b> (IPv4 and IPv6 side by side), so every change and firewall rule needs both versions.</p>`,
 apply:`<p>Shorten five addresses and expand five others by hand, then check with Python. Plan /64s for VLANs 10, 20, 30 and 99 inside 2001:db8:42::/48 with the VLAN number visible in each prefix.</p>`,
 quiz:[{q:"Which is a correct short form of 2001:0db8:0000:0001:0000:0000:0000:0001?",o:["2001:db8::1::1","2001:db8:0:1::1","2001:db8:1::1","2001:db8::1:0:0:0:1"],a:1,w:"Drop leading zeros; replace only the longest zero run (the last three groups before the final 1) with ::."},
  {q:"Which address type do routers use as the next hop in IPv6 routing tables?",o:["Global unicast only","Link-local (fe80::)","Broadcast","Unique local only"],a:1,w:"Routers advertise themselves from link-local addresses, so default routes usually read 'via fe80::...'."},
  {q:"An ISP gives your site a /56. How many /64 LANs can you make?",o:["56","64","256","65,536"],a:2,w:"64 − 56 = 8 bits of subnet space: 2^8 = 256."}],
 watch:"ipv6 address types shortening rules explained"},

{id:"n2c2",hat:"p",t:"Neighbour discovery: how IPv6 finds routers and neighbours",
 pred:"IPv6 has no ARP. How does a host find its neighbour's MAC address and its default router?",
 basics:`<p><b>Neighbour Discovery (ND)</b> is a set of ICMPv6 messages that replace ARP and add router discovery. A host asks "where are the routers?" and routers announce themselves and the prefixes on the link. It is defined in RFC 4861.</p>`,
 why:`<p>Because ND carries both neighbour lookup and the default gateway, blocking ICMPv6 breaks IPv6 completely, a common mistake carried over from IPv4 habits. A second classic problem is a <b>rogue router advertisement</b>: a device (a misconfigured PC sharing its connection, or an attacker) announces itself as a router and pulls traffic to itself. That is a generic scenario, but frequent enough that switches have a feature for it (RA Guard, RFC 6105).</p>`,
 how:`<table><tbody>
<tr><td>Router Solicitation (RS)</td><td>ICMPv6 type 133</td><td>Host to ff02::2: "routers, speak up"</td></tr>
<tr><td>Router Advertisement (RA)</td><td>134</td><td>Router to ff02::1 (every 200 to 600 s by default, or in reply to RS): prefix, flags, router lifetime, MTU, DNS (RDNSS)</td></tr>
<tr><td>Neighbour Solicitation (NS)</td><td>135</td><td>"Who has 2001:db8:1::20?" sent to that address's solicited-node multicast, not to everyone</td></tr>
<tr><td>Neighbour Advertisement (NA)</td><td>136</td><td>"I do, my MAC is ..."</td></tr>
<tr><td>Redirect</td><td>137</td><td>"Use a better next hop"</td></tr>
</tbody></table>
<p><b>Duplicate Address Detection (DAD):</b> before using a new address, the host sends an NS for it from :: (the unspecified address). If anyone answers, the address is a duplicate and is not used.</p>
<p><b>Solicited-node multicast:</b> ff02::1:ff + last 24 bits of the address. For 2001:db8:1::20 it is ff02::1:ff00:20. Only hosts whose addresses end the same way process the NS, which is why ND is quieter than ARP broadcasts.</p>
<p><b>Router lifetime:</b> an RA with lifetime 0 means "I am not a default router". A host's default route comes from RAs, never from DHCPv6.</p>`,
 code:[{t:"Watch ND happen",src:`# terminal 1: capture neighbour discovery on your interface
sudo tcpdump -ni eth0 'icmp6 and (ip6[40] >= 133 and ip6[40] <= 137)'
# terminal 2: clear the cache and trigger lookups
sudo ip -6 neigh flush dev eth0
ping -c1 fe80::1%eth0            # NS then NA appear (use your router's address)
rdisc6 eth0                      # sends an RS and prints the RA (package ndisc6)
ip -6 neigh                      # REACHABLE, STALE, FAILED entries, like ip neigh for ARP`,note:"ip6[40] is the first byte after the 40-byte IPv6 header: the ICMPv6 type. This filter works when there are no extension headers."}],
 breaks:[
 ["IPv6 dead after a 'hardening' firewall change","ICMPv6 blocked, so ND and RAs fail","<code>nft list ruleset</code>; allow ICMPv6 types 133 to 137 on the link, plus types 1 to 4 everywhere (RFC 4890)"],
 ["Hosts suddenly route through a random PC","Rogue RA from that PC","<code>rdisc6 eth0</code> shows two routers; find the MAC; enable RA Guard on the switch"],
 ["New address shows 'dadfailed'","Duplicate address on the link","<code>ip -6 addr</code> shows the flag; find the other host with NS captures"],
 ["Neighbour stuck in FAILED or INCOMPLETE","Layer 2 problem, or the neighbour filters NS","Check link and VLAN first; capture to see whether NS leaves and NA returns"]],
 prod:`<p>Access switches use <b>RA Guard</b> (only uplink ports may send RAs) and <b>ND inspection</b> or <b>IPv6 snooping</b>, the IPv6 versions of DHCP snooping and DAI (N6). Routers set RA intervals and lifetimes deliberately; two routers on a LAN both sending RAs is a common cause of hosts picking the wrong gateway.</p>`,
 apply:`<p>Capture ND on your own machine (or in the lab) while bringing an interface down and up. Label each RS, RA, NS (including DAD from ::) and NA, and write the solicited-node address for one of your addresses.</p>`,
 quiz:[{q:"What is the solicited-node multicast address for 2001:db8:1::a:20?",o:["ff02::1","ff02::1:ff0a:20","ff02::2","ff02::1:ff00:20"],a:1,w:"ff02::1:ff + the last 24 bits. The last 24 bits of ...:000a:0020 are 0a:0020, written ff0a:20."},
  {q:"A router sends RAs with router lifetime 0. What do hosts do?",o:["Use it as the default router","Use its prefix but not use it as a default router","Ignore all of the RA","Send DHCPv6 requests"],a:1,w:"Lifetime 0 means 'not a default router'; prefix information can still be used for addresses."},
  {q:"Which change most likely breaks IPv6 on a LAN while IPv4 keeps working?",o:["Blocking ICMPv6","Blocking TCP 443","Changing DNS","Lowering IPv4 MTU"],a:0,w:"ND and RAs are ICMPv6. Without them hosts can't find neighbours or routers."}],
 watch:"ipv6 neighbor discovery protocol ns na rs ra explained"},

{id:"n2c3",hat:"p",t:"SLAAC and DHCPv6: how hosts get addresses",
 pred:"A router's RA has the A flag set and the M flag clear. Where does a laptop get its address, its default gateway and its DNS server?",
 basics:`<p><b>SLAAC</b> (stateless address autoconfiguration) lets a host build its own address from the prefix in an RA. <b>DHCPv6</b> is a server-based alternative, like DHCP in IPv4. Flags in the RA tell hosts which method to use.</p>`,
 why:`<p>Address assignment is where IPv6 surprises IPv4 engineers. A real, well-known example: Android does not support stateful DHCPv6 address assignment; its developers chose SLAAC on purpose, and this is recorded in a long-running public Android issue-tracker discussion. A network that offers only stateful DHCPv6 leaves every Android phone without a global IPv6 address. Picking the method is a design decision, not a default.</p>`,
 how:`<p><b>RA flags:</b></p>
<table><tbody>
<tr><td>A (autonomous, per prefix)</td><td>Host may build an address from this prefix (SLAAC)</td></tr>
<tr><td>M (managed)</td><td>Get addresses from a DHCPv6 server (stateful)</td></tr>
<tr><td>O (other config)</td><td>Get other settings, like DNS, from DHCPv6 (stateless DHCPv6)</td></tr>
</tbody></table>
<p><b>Three common setups:</b> SLAAC only (DNS via the RDNSS option in the RA, RFC 8106); SLAAC + stateless DHCPv6 (A=1, O=1); stateful DHCPv6 (M=1, A=0). In every case the <b>default gateway comes from the RA</b>, because DHCPv6 has no gateway option. A DHCPv6 address is a /128 with no on-link prefix; the RA's prefix information supplies that.</p>
<p><b>Interface IDs:</b> the old EUI-64 method builds the last 64 bits from the MAC (insert ff:fe in the middle and flip the 7th bit): MAC 52:54:00:12:34:56 → 5054:ff:fe12:3456. It exposes the MAC, so modern systems use stable random IDs (RFC 7217) plus short-lived temporary addresses for outgoing connections (RFC 8981).</p>
<p><b>DHCPv6 basics:</b> client uses UDP 546, server 547; messages Solicit, Advertise, Request, Reply. Clients are identified by a DUID, not a MAC, which matters when you make reservations.</p>`,
 code:[{t:"FRR: SLAAC on one LAN, stateful DHCPv6 on another",src:`! vtysh on the router
configure terminal
interface eth1
 ipv6 address 2001:db8:1::1/64
 ipv6 nd prefix 2001:db8:1::/64
 ipv6 nd rdnss 2001:db8:1::53
 no ipv6 nd suppress-ra
exit
interface eth3
 ipv6 address 2001:db8:2::1/64
 ipv6 nd prefix 2001:db8:2::/64 no-autoconfig
 ipv6 nd managed-config-flag
 no ipv6 nd suppress-ra
end
show ipv6 nd ra-interfaces
show interface eth1`,note:"FRR suppresses RAs by default, so nothing happens until <code>no ipv6 nd suppress-ra</code>. Cisco equivalent: <code>ipv6 unicast-routing</code> globally, then <code>ipv6 nd managed-config-flag</code> and <code>ipv6 nd prefix ... no-autoconfig</code> on the interface."},
 {t:"dnsmasq as a small DHCPv6 server",src:`# /etc/dnsmasq.conf on the server host (address 2001:db8:2::53/64 on eth1)
interface=eth1
dhcp-range=2001:db8:2::100,2001:db8:2::1ff,64,12h
dhcp-option=option6:dns-server,[2001:db8:2::53]
log-dhcp
# then: dnsmasq -d   (foreground, prints every Solicit/Advertise/Request/Reply)`,note:"The router still sends the RA with M=1; dnsmasq only hands out addresses and DNS."}],
 breaks:[
 ["Phones get no global IPv6 address, laptops do","Network uses stateful DHCPv6 only; Android doesn't do it","Offer SLAAC (A flag) on that VLAN, with RDNSS for DNS"],
 ["DHCPv6 address present but no default route","Hosts ignore RAs, or the RA has lifetime 0","<code>ip -6 route</code>; on Linux check <code>accept_ra</code> (must be 2 if forwarding is on)"],
 ["Host gets two addresses from two prefixes","Two routers advertising different prefixes","<code>rdisc6</code> shows both; remove the rogue RA or set one to suppress"],
 ["DHCPv6 reservation never matches","Reserved by MAC, but the client sends a DUID","Read the DUID from server logs (<code>log-dhcp</code>) and reserve by it"]],
 prod:`<p>Enterprises often use SLAAC with RDNSS for clients and DHCPv6 reservations or static addresses for servers. Some regulated environments want stateful DHCPv6 for address logging, then accept the Android gap or log ND tables from switches instead. Write the choice down per VLAN in the address plan.</p>`,
 apply:`<p>In the lab, bring up LAN1 with SLAAC and LAN2 with stateful DHCPv6. Capture the RA on each and show the A and M flags in the tcpdump output (<code>tcpdump -vv</code> prints them). Compare the addresses each host gets.</p>`,
 quiz:[{q:"Where does a host using stateful DHCPv6 learn its default gateway?",o:["From the DHCPv6 Reply","From router advertisements","From DNS","It has to be static"],a:1,w:"DHCPv6 has no gateway option. The default route always comes from RAs."},
  {q:"An RA has M=0, O=1, and the prefix has A=1. What does the host do?",o:["Stateful DHCPv6 for address and DNS","SLAAC for the address, DHCPv6 only for DNS and other settings","Nothing until a static address is set","SLAAC only, no DHCPv6"],a:1,w:"That is stateless DHCPv6: SLAAC address, other options from DHCPv6."},
  {q:"What does EUI-64 make of MAC 52:54:00:12:34:56?",o:["5254:00ff:fe12:3456","5054:00ff:fe12:3456","5254:0012:3456:fffe","fe80::5254:12:3456"],a:1,w:"Insert ff:fe in the middle and flip the 7th bit of the first byte: 0x52 becomes 0x50."}],
 watch:"slaac vs dhcpv6 stateful stateless m o flags explained"},

{id:"n2c4",hat:"p",t:"Routing IPv6: static routes and OSPFv3",
 pred:"Two routers each have one IPv6 LAN. What is the least you must configure so hosts on each LAN can ping each other, and what changes if you use OSPFv3 instead?",
 basics:`<p>IPv6 routing works like IPv4: longest prefix match, static routes, dynamic protocols. <b>OSPFv3</b> is the IPv6 version of OSPF (N8 covers OSPF in depth). Routers must have IPv6 forwarding turned on, which is off by default on most systems.</p>`,
 why:`<p>Dual-stack networks fail in a subtle way: when IPv6 is half-working (address present, route broken), clients try IPv6 first and wait for it to time out. That is why browsers and operating systems implement <b>Happy Eyeballs</b> (RFC 8305), racing IPv4 and IPv6 connections. Users see "the internet is slow", not "IPv6 is broken". A NOC engineer who checks IPv6 routes as routinely as IPv4 ones finds that fault quickly.</p>`,
 how:`<p><b>Static route:</b> prefix and next hop. The next hop can be the neighbour's global address, or its link-local address plus the outgoing interface (link-local alone is ambiguous).</p>
<p><b>OSPFv3 differences from OSPFv2:</b> runs per link, not per subnet; neighbours talk using link-local addresses and multicast ff02::5 (all OSPF routers) and ff02::6 (DRs); the router ID is still a 32-bit dotted number and must be set by hand if the router has no IPv4 address; authentication uses IPsec or the authentication trailer (RFC 7166), not OSPFv2's keys. Defined in RFC 5340.</p>
<p><b>Forwarding:</b> Linux needs <code>net.ipv6.conf.all.forwarding=1</code>. When forwarding is on, Linux ignores RAs unless <code>accept_ra=2</code>. Cisco needs <code>ipv6 unicast-routing</code>, and without it the router acts as a host.</p>
<p><b>MTU:</b> IPv6 routers never fragment. Too-big packets are dropped with an ICMPv6 "Packet Too Big", so blocking ICMPv6 breaks large transfers. The minimum IPv6 MTU is 1280 bytes.</p>`,
 code:[{t:"FRR: static routes, then OSPFv3",src:`! r1, static version
configure terminal
ipv6 route 2001:db8:2::/64 2001:db8:12::2
end
show ipv6 route

! r1, OSPFv3 version (remove the static route first)
configure terminal
no ipv6 route 2001:db8:2::/64 2001:db8:12::2
router ospf6
 ospf6 router-id 1.1.1.1
exit
interface eth2
 ipv6 ospf6 area 0
 ipv6 ospf6 network point-to-point
exit
interface eth1
 ipv6 ospf6 area 0
 ipv6 ospf6 passive
end
show ipv6 ospf6 neighbor
show ipv6 route ospf6`,note:"The FRR daemons file must have <code>ospf6d=yes</code>. Older FRR versions used <code>interface eth2 area 0.0.0.0</code> under <code>router ospf6</code>; current docs use the interface form shown."}],
 breaks:[
 ["Routes present, pings across routers fail","IPv6 forwarding off on a router","<code>sysctl net.ipv6.conf.all.forwarding</code>; set 1. Cisco: <code>ipv6 unicast-routing</code>"],
 ["OSPFv3 never starts on a router with no IPv4","No router ID","<code>show ipv6 ospf6</code>; set <code>ospf6 router-id</code>"],
 ["Static route with fe80:: next hop not installed","Link-local next hop needs an interface","<code>ipv6 route PREFIX fe80::2 eth2</code>"],
 ["Small pings work, large transfers hang","ICMPv6 Packet Too Big filtered","<code>ping -6 -M do -s 1452 DEST</code>; allow ICMPv6 type 2"],
 ["Hosts slow to connect everywhere","IPv6 address present but no working IPv6 route","<code>curl -6 -v</code> vs <code>curl -4 -v</code>; fix the route or stop advertising the prefix"]],
 prod:`<p>Production networks run OSPFv3 or IS-IS for IPv6 inside, BGP at the edge, and monitor IPv6 reachability separately from IPv4, because one can break while the other works. Change templates include both address families, and firewall reviews check that ICMPv6 rules follow RFC 4890.</p>`,
 apply:`<p>In the lab, connect LAN1 and LAN2 with one static route on each router, prove it works, then replace the statics with OSPFv3 and prove that the routes now show as learned. Explain why the next hop in the OSPFv3 routes is a link-local address.</p>`,
 quiz:[{q:"OSPFv3 neighbours form, but show ipv6 route lists next hops like fe80::a8c1:abff:fe12:3456. Is that a fault?",o:["Yes, next hops must be global","No, OSPFv3 uses link-local addresses for neighbours and next hops","Yes, the router ID is wrong","Only on Cisco"],a:1,w:"Routers learn neighbours on link-local addresses; that is normal and expected."},
  {q:"A Linux router has IPv6 forwarding on and stops getting its default route from the upstream RA. Why?",o:["OSPFv3 is off","With forwarding on, Linux ignores RAs unless accept_ra=2","DHCPv6 is required","The MTU is 1280"],a:1,w:"Routers normally don't take RAs; accept_ra=2 overrides that."},
  {q:"Which ICMPv6 type must never be blocked if large transfers are to work?",o:["Echo request (128)","Packet Too Big (2)","Redirect (137)","Router Solicitation (133)"],a:1,w:"IPv6 routers don't fragment; path MTU discovery depends on Packet Too Big."}],
 watch:"ospfv3 configuration ipv6 static route lab"}
],
lab:{t:"Two IPv6 LANs: SLAAC, DHCPv6, static routes, then OSPFv3",where:"~/pitstop-labs/net/n2",
 pred:"FRR suppresses router advertisements by default. What will h1's IPv6 addresses look like before you change anything, and what will change after?",
 setupNote:`<p>Containerlab on Linux (Docker, containerlab, sudo to deploy). About 1.5 GB RAM. Nodes: <b>r1</b> and <b>r2</b> (FRR, quay.io/frrouting/frr, daemons file with zebra, staticd and ospf6d on; IPv6 forwarding on). Transit r1:eth2 to r2:eth2 is 2001:db8:12::/64 (r1 ::1, r2 ::2). <b>LAN1</b>: r1:eth1 (2001:db8:1::1/64) to host <b>h1</b>, which accepts RAs. <b>LAN2</b>: r2:eth1 (2001:db8:2::1/64) to <b>sw2</b> (Linux bridge node), which joins host <b>h2</b> and <b>d2</b>, a DHCPv6 server (dnsmasq, 2001:db8:2::53/64). Hosts need a DHCPv6 client and rdisc6, which ghcr.io/hellt/network-multitool does not ship, so use an Alpine image with the dhcpcd and ndisc6 packages added (the README names the client command). At start: addresses on routers only, RAs suppressed, no routes between LANs. Packet Tracer alternative: two routers with ipv6 unicast-routing, two PCs set to auto config.</p>`,
 setup:`cd ~/pitstop-labs/net/n2 && ./up.sh
docker exec -it clab-n2-r1 vtysh
docker exec -it clab-n2-h1 bash`,
 steps:[
 {s:"Baseline: on h1 and h2 run <code>ip -6 addr</code> and <code>ip -6 route</code>. On r1 run <code>show interface eth1</code> in vtysh. Record what exists and explain why h1 has only a link-local address.",ok:"A short table of addresses per node, and the reason: no RA on the link.",h:["Look for 'scope link' vs 'scope global'.","<code>rdisc6 eth1</code> on h1 should get no answer yet."]},
 {s:"SLAAC on LAN1: enable RAs on r1:eth1 with prefix 2001:db8:1::/64 and RDNSS. Capture on h1 with <code>tcpdump -ni eth1 -vv icmp6</code> and find the RA, its flags, and the DAD NS for h1's new address.",ok:"h1 has a global 2001:db8:1::/64 address and a default route via r1's fe80:: address; your capture shows RA and DAD.",h:["<code>no ipv6 nd suppress-ra</code> under the interface.","If h1 still ignores RAs, check <code>sysctl net.ipv6.conf.eth1.accept_ra</code>."]},
 {s:"Stateful DHCPv6 on LAN2: on r2:eth1 set the prefix with no-autoconfig and the managed flag; start dnsmasq on d2; run the DHCPv6 client on h2. Capture Solicit, Advertise, Request, Reply.",ok:"h2 has an address between 2001:db8:2::100 and ::1ff (a /128), plus a default route learned from r2's RA.",h:["dnsmasq -d on d2 prints each DHCPv6 message.","Explain why h2's DHCPv6 address is a /128 while it can still reach other LAN2 hosts directly."]},
 {s:"Static routing: add one static route on each router so h1 can ping h2. Then delete one and show which direction breaks, using tcpdump on r2:eth1.",ok:"h1 pings h2 with both statics; with one removed you show echo requests arriving and no replies leaving (or the reverse).",h:["<code>ipv6 route 2001:db8:2::/64 2001:db8:12::2</code> on r1.","Return traffic needs its own route."]},
 {s:"OSPFv3: remove the statics, run OSPFv3 area 0 on the transit (point-to-point) and LAN interfaces (passive). Verify neighbours and learned routes, then run <code>./check.sh</code>.",ok:"<code>show ipv6 ospf6 neighbor</code> is Full on both routers, h1 pings h2, no static IPv6 routes remain, and <code>./check.sh</code> passes.",h:["Set <code>ospf6 router-id</code> on each router (1.1.1.1 and 2.2.2.2).","If the neighbour stays down, compare <code>show ipv6 ospf6 interface eth2</code> on both sides: area, network type, timers."]}
 ],
 accept:["Captures (tcpdump text is fine) showing an RA with its flags, a DAD NS, and the four DHCPv6 messages, each labelled.","The FRR configs for both routers (show running-config), with SLAAC, the RA flags for DHCPv6, and OSPFv3.","A paragraph explaining where h1 and h2 each got their address, default gateway and DNS server."],
 stretch:"Add a second router on LAN1 that also sends RAs with a different prefix, watch h1 take two addresses and two default routes, then stop it with lifetime 0 or by suppressing its RAs. Explain how RA Guard on a real switch would have prevented it.",
 done:"Paste ./check.sh output, show ipv6 ospf6 neighbor from both routers, and your address-source paragraph."},
boss:["Explain, without notes, how a laptop joining an IPv6 LAN gets its address, default gateway and DNS under SLAAC with RDNSS, and under stateful DHCPv6. Name each message.","Shorten three addresses and expand two, then name the type of each: fe80::1, 2001:db8::5, fd12:3456::1, ff02::2, ::1.","A dual-stack office reports 'slow internet' and you suspect IPv6. List the checks you would run, in order, and what each result would prove."]
});
