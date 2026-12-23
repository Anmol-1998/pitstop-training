/* Lap: Addressing and subnetting (n1). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n1",track:"net",name:"Addressing and subnetting",
goal:"Subnet any IPv4 address by hand in under a minute, plan an address scheme with VLSM, and spot a wrong mask on a live network.",
res:[["RFC 4632: CIDR, the prefix notation used everywhere","https://www.rfc-editor.org/rfc/rfc4632"],["RFC 1918: private address ranges","https://www.rfc-editor.org/rfc/rfc1918"],["IANA IPv4 special-purpose address registry","https://www.iana.org/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml"],["RFC 3021: /31 prefixes on point-to-point links","https://www.rfc-editor.org/rfc/rfc3021"],["Python ipaddress module (check your answers)","https://docs.python.org/3/library/ipaddress.html"],["Cisco CCNA exam topics","https://learningnetwork.cisco.com/s/ccna-exam-topics"],["Containerlab documentation","https://containerlab.dev/"],["Videos: subnetting fast, block size method","https://www.youtube.com/results?search_query=subnetting+fast+block+size+method+ccna"]],
work:"With permission, ask for your team's IP address plan (a spreadsheet, NetBox or other IPAM tool). Pick five subnets, and for each work out by hand the network, broadcast, usable range and host count, then compare with the plan. Note any subnet that is nearly full or overlaps another. Read-only: change nothing.",
cards:[
{id:"n1c1",hat:"p",t:"IPv4 addresses, binary and prefixes",
 pred:"An address is written 192.168.1.20/24. What does the /24 tell a computer, and how many usable host addresses does that network have?",
 basics:`<p>An <b>IPv4 address</b> is 32 bits, written as four numbers (octets) from 0 to 255, like <code>192.168.1.20</code>. The <b>prefix</b> (the <code>/24</code>) says how many of the leading bits name the <b>network</b>; the rest name the <b>host</b> inside it. The same thing written as a mask is <code>255.255.255.0</code>.</p>`,
 why:`<p>Every device decides "is this destination on my own network, or do I send it to the gateway?" using only its address and prefix. A wrong prefix makes that decision wrong, and the result is a host that can reach some neighbours and not others, which is one of the most confusing faults a NOC sees.</p>
<p>Addresses are also scarce. IANA handed the last five /8 blocks of IPv4 space to the five regional internet registries on 3 February 2011, and APNIC (which serves India) reached its last /8 shortly after, in April 2011. Since then, every public IPv4 address is rationed, so networks are carved into small, exact subnets, and NAT hides private ones. You can check both events on the IANA and APNIC websites.</p>`,
 how:`<p><b>Binary per octet:</b> the bit values are 128 64 32 16 8 4 2 1. So 192 = 128+64 = <code>11000000</code>, and 20 = 16+4 = <code>00010100</code>.</p>
<p><b>Prefix to mask:</b> a /24 is 24 ones then 8 zeros: <code>255.255.255.0</code>. A /26 is 26 ones: <code>255.255.255.192</code> (the last octet is 11000000).</p>
<table><tbody>
<tr><td>/24</td><td>255.255.255.0</td><td>256 addresses</td><td>254 hosts</td></tr>
<tr><td>/25</td><td>.128</td><td>128</td><td>126</td></tr>
<tr><td>/26</td><td>.192</td><td>64</td><td>62</td></tr>
<tr><td>/27</td><td>.224</td><td>32</td><td>30</td></tr>
<tr><td>/28</td><td>.240</td><td>16</td><td>14</td></tr>
<tr><td>/29</td><td>.248</td><td>8</td><td>6</td></tr>
<tr><td>/30</td><td>.252</td><td>4</td><td>2</td></tr>
</tbody></table>
<p><b>Host count:</b> with h host bits, there are 2^h addresses and 2^h − 2 usable hosts. The first address is the <b>network address</b> (all host bits 0) and the last is the <b>broadcast</b> (all host bits 1). Exceptions: a <b>/31</b> has 2 usable addresses on point-to-point links (RFC 3021), and a <b>/32</b> is a single host, used for loopbacks.</p>
<p><b>Same network test:</b> AND both addresses with the mask. If the results match, they are on the same subnet and talk directly (using ARP). If not, traffic goes to the default gateway.</p>`,
 code:[{t:"Convert and check with the shell and Python",src:`# decimal to binary, one octet
echo "obase=2; 192" | bc          # 11000000
# prefix facts from Python's standard library
python3 -c "import ipaddress as i; n=i.ip_interface('192.168.1.20/24').network; print(n, n.netmask, n.num_addresses-2, 'hosts')"
# are two hosts on the same subnet?
python3 -c "import ipaddress as i; print(i.ip_address('192.168.1.200') in i.ip_network('192.168.1.0/25'))"   # False
# what prefix does my machine use?
ip -br addr`,note:"Use the tools to check answers, never to replace doing it by hand. The exam and the NOC floor both expect mental subnetting."}],
 breaks:[
 ["Host reaches the internet but not a printer on the same floor","Its mask is too small (e.g. /25 instead of /24), so it sends local traffic to the gateway, which may not route it back","<code>ip -br addr</code> on both hosts; compare prefixes with the plan; fix the mask"],
 ["Host reaches neighbours but not the internet","Gateway address is outside the host's subnet, so the default route can't be installed","<code>ip route</code> has no default; Linux says 'Nexthop has invalid gateway' when adding it"],
 ["Two hosts with the same IP, both drop out at random","Duplicate address (static IP inside the DHCP pool)","<code>arping -D -I IF ADDR</code> detects a duplicate; reserve static ranges outside the pool"],
 ["Address ends in .0 or .255 refused","It is the network or broadcast address of that subnet (only on /24 and some others)","Work out the subnet boundaries first; on a /23, x.x.1.0 and x.x.0.255 are valid hosts"]],
 prod:`<p>Real teams keep addresses in an <b>IPAM</b> tool (NetBox, phpIPAM, Infoblox) or at least a version-controlled spreadsheet, so nobody picks a "free" address by pinging it. Common conventions: gateway is the first usable address (.1), infrastructure (switches, APs) gets a fixed low range, DHCP gets a pool, and point-to-point router links use /31 or /30.</p>
<p>Cloud VPCs use the same CIDR rules; AWS reserves 5 addresses in each subnet, not 2, so a /28 gives 11 usable hosts there. Always read the platform's rules.</p>`,
 apply:`<p>Without tools, write 192, 172, 10, 224 and 240 in binary, then convert /19, /22, /27 and /30 to dotted masks and host counts. Then check every answer with the Python one-liner above and note which ones you got wrong and why.</p>`,
 quiz:[{q:"How many usable host addresses are in a /27?",o:["32","30","62","14"],a:1,w:"5 host bits: 2^5 = 32 addresses, minus network and broadcast = 30."},
  {q:"A host is 192.168.1.200/25 with gateway 192.168.1.1. What happens?",o:["Everything works","It can reach the internet but not .1 to .127","The gateway is not in its subnet (.128 to .255), so it has no working default route","It gets a 169.254 address"],a:2,w:"A /25 starting at .128 covers .128 to .255. The gateway .1 is in the other half, so the host can't reach it directly."},
  {q:"Which mask matches /20?",o:["255.255.240.0","255.255.224.0","255.255.248.0","255.255.0.0"],a:0,w:"20 bits = 8 + 8 + 4. The third octet has 4 ones: 11110000 = 240."}],
 watch:"ipv4 address binary subnet mask explained ccna"},

{id:"n1c2",hat:"p",t:"Subnetting in under a minute: the block size method",
 pred:"Without a calculator: what are the network address, broadcast address and usable range of 172.16.45.130/27?",
 basics:`<p><b>Subnetting</b> means splitting a network into smaller ones by moving the prefix to the right. Each subnet starts at a multiple of the <b>block size</b>, the number of addresses in it. Once you know the block size, everything else is arithmetic you can do in your head.</p>`,
 why:`<p>NOC tickets arrive as raw addresses: "10.20.37.9 can't reach the file server". Before anything else you need to know which subnet that is, which gateway and VLAN it belongs to, and whether the server is local or routed. Engineers who can do that in seconds triage faster, and CCNA and Network+ both test it under time pressure. The job-ready bar for this track is 10 problems in 10 minutes without a calculator.</p>
<p>A generic but very common scenario: a ticket says a new camera "has no network". The installer set 10.20.47.255/20 by hand, because "only .255 on a /24 is special". On a /20, 10.20.47.255 is the broadcast address of 10.20.32.0/20, so the camera can never work. Meanwhile 10.20.40.255/20 would be a perfectly good host. Only quick subnetting tells you which.</p>`,
 how:`<p><b>Step 1: find the interesting octet</b>, the one where the prefix stops. /17 to /24 is the third octet, /25 to /32 the fourth.</p>
<p><b>Step 2: block size = 256 − mask value in that octet.</b> /27 → mask .224 → block 32.</p>
<p><b>Step 3: network = largest multiple of the block not above the address.</b> 130: multiples of 32 are 0, 32, 64, 96, 128, 160. So the network is .128.</p>
<p><b>Step 4: broadcast = next network − 1</b> = 160 − 1 = .159. <b>Usable</b> = .129 to .158.</p>
<p><b>Worked examples:</b></p>
<table><tbody>
<tr><td>192.168.10.77/26</td><td>block 64</td><td>net .64</td><td>bcast .127</td><td>hosts .65 to .126</td></tr>
<tr><td>10.0.0.200/29</td><td>block 8</td><td>net .200</td><td>bcast .207</td><td>hosts .201 to .206</td></tr>
<tr><td>10.20.37.9/20</td><td>block 16, third octet</td><td>net 10.20.32.0</td><td>bcast 10.20.47.255</td><td>4094 hosts</td></tr>
</tbody></table>
<p><b>How many subnets?</b> Borrowing n bits gives 2^n subnets. A /24 cut into /27s gives 2^3 = 8 subnets of 32 addresses.</p>
<p><b>Which prefix for N hosts?</b> Smallest h with 2^h − 2 ≥ N. 50 hosts → h = 6 → /26 (62 hosts).</p>`,
 code:[{t:"A drill you can run anywhere (checks your answers)",src:`#!/usr/bin/env bash
# drill.sh: prints a random address, you answer, it checks
for i in 1 2 3 4 5 6 7 8 9 10; do
  A="10.$((RANDOM%256)).$((RANDOM%256)).$((RANDOM%256))"; P=$((17 + RANDOM%14))
  read -p "$A/$P  network broadcast (space separated): " N B
  python3 - "$A/$P" "$N" "$B" <<'EOF'
import ipaddress, sys
n = ipaddress.ip_interface(sys.argv[1]).network
ok = sys.argv[2] == str(n.network_address) and sys.argv[3] == str(n.broadcast_address)
print("OK" if ok else "WRONG: " + str(n.network_address) + " " + str(n.broadcast_address))
EOF
done`,note:"Time yourself with <code>time ./drill.sh</code>. The target is 10 correct in 10 minutes, then faster."}],
 breaks:[
 ["Answer is off by one block","Took the next multiple instead of the one at or below the address","Network must be ≤ the address; list multiples of the block and pick the last one not above it"],
 ["Wrong octet worked on a /20","Applied the block to the fourth octet","/17 to /24 → third octet; the fourth octet of the network is 0 and of the broadcast 255"],
 ["Host count off by two","Forgot to subtract network and broadcast, or subtracted on a /31","2^h − 2, except /31 (2 usable) and /32 (1)"],
 ["A /22 'can't start' at 10.1.2.0","/22 blocks are 4 in the third octet: 0, 4, 8 ...","10.1.2.0 lies in 10.1.0.0/22; ask whether the plan meant /23"]],
 prod:`<p>In practice you subnet mentally to triage, then confirm in IPAM or with <code>ipcalc</code> or <code>sipcalc</code> before changing anything. Change requests usually include the exact subnet, gateway and VLAN, and reviewers check the arithmetic.</p>
<p>Firewall rules and route filters are written as prefixes too, so the same skill decides whether a rule like <code>10.20.32.0/20</code> covers the camera at 10.20.37.9 (it does).</p>`,
 apply:`<p>Do 20 problems by hand (use the drill script or make your own), timing each set of 10. Record your time and error count. Repeat on three different days until you hit 10 in 10 minutes with no mistakes.</p>`,
 quiz:[{q:"What is the network address of 10.0.0.200/29?",o:["10.0.0.192","10.0.0.200","10.0.0.196","10.0.0.208"],a:1,w:"Block size 8. 200 is a multiple of 8 (25 × 8), so the network is .200 and the broadcast .207."},
  {q:"You need a subnet for 50 hosts with the least waste. Which prefix?",o:["/25","/27","/26","/28"],a:2,w:"/27 gives 30 (too few); /26 gives 62, the smallest that fits."},
  {q:"Is 10.20.47.255/20 a usable host address?",o:["Yes, it ends in 255 but the prefix is /20","No, it is the broadcast address of 10.20.32.0/20","No, it is the network address","Yes, any address except .0 works"],a:1,w:"The /20 runs 10.20.32.0 to 10.20.47.255. The last address is the broadcast."}],
 watch:"subnetting in your head block size magic number method"},

{id:"n1c3",hat:"p",t:"VLSM and summarisation: plan without waste",
 pred:"You get 10.50.0.0/24 for an office: Sales needs 100 hosts, Engineering 50, Management 20, plus two router links. How would you carve it, and in what order?",
 basics:`<p><b>VLSM</b> (variable-length subnet masking) means using different prefix sizes in one plan, so each subnet is just big enough. <b>Summarisation</b> (aggregation) is the reverse: describing several neighbouring subnets as one bigger prefix, so routers carry fewer routes.</p>`,
 why:`<p>A plan that gives every department a /24 wastes space and runs out fast; a plan that packs subnets in random order leaves holes that can't be summarised. Both mistakes are cheap on paper and expensive once hundreds of devices use the addresses, because renumbering a live network means touching every static IP, DHCP scope, firewall rule and route.</p>
<p>This is a generic scenario, but one most network teams have lived: a branch grew from 30 to 80 users, its /26 filled, and the only free space was not adjacent, so the branch ended up with two unrelated subnets, two DHCP scopes and twice the firewall rules.</p>`,
 how:`<p><b>VLSM rule: allocate the largest subnet first</b>, each on its own block boundary.</p>
<table><tbody>
<tr><td>Sales, 100 hosts</td><td>/25 (126)</td><td>10.50.0.0/25</td><td>.1 to .126</td></tr>
<tr><td>Engineering, 50</td><td>/26 (62)</td><td>10.50.0.128/26</td><td>.129 to .190</td></tr>
<tr><td>Management, 20</td><td>/27 (30)</td><td>10.50.0.192/27</td><td>.193 to .222</td></tr>
<tr><td>Link 1</td><td>/30 (2)</td><td>10.50.0.224/30</td><td>.225, .226</td></tr>
<tr><td>Link 2</td><td>/30</td><td>10.50.0.228/30</td><td>.229, .230</td></tr>
<tr><td>Free</td><td></td><td>10.50.0.232/29, 10.50.0.240/28</td><td>kept for growth</td></tr>
</tbody></table>
<p>Smallest-first would leave gaps that no /25 could fit in later.</p>
<p><b>Summarisation:</b> write the networks in binary and keep the bits they share. 10.1.0.0/24, 10.1.1.0/24, 10.1.2.0/24, 10.1.3.0/24 share the first 22 bits → <code>10.1.0.0/22</code>. 172.16.8.0/24 to 172.16.15.0/24 (8 networks starting at 8) → <code>172.16.8.0/21</code>. A clean summary needs a power-of-two count of networks starting on a matching boundary: 10.1.1.0 to 10.1.4.0 cannot be one /22.</p>
<p><b>Risk:</b> a summary can cover addresses you don't have. A router advertising 10.1.0.0/22 attracts traffic for 10.1.3.0 even if that subnet is gone, so routers add a discard (Null0 or blackhole) route for the summary to drop it instead of looping.</p>`,
 code:[{t:"Check a VLSM plan for overlaps and size with Python",src:`#!/usr/bin/env python3
# plancheck.py: reads lines "name,prefix,hosts_needed"
import ipaddress, sys
rows = [l.strip().split(",") for l in open(sys.argv[1]) if l.strip() and not l.startswith("#")]
nets = []
for name, pfx, need in rows:
    n = ipaddress.ip_network(pfx)          # raises if host bits are set
    usable = n.num_addresses - (0 if n.prefixlen >= 31 else 2)
    print(name.ljust(12), str(n).ljust(18), "usable", usable, "OK" if usable >= int(need) else "TOO SMALL")
    for other_name, o in nets:
        if n.overlaps(o): print("  OVERLAPS", other_name)
    nets.append((name, n))
print("summary of all:", list(ipaddress.collapse_addresses(n for _, n in nets)))`,note:"<code>ip_network</code> refuses '10.50.0.130/26' because host bits are set, which catches the most common planning typo."}],
 breaks:[
 ["New subnet won't fit though there is 'enough' free space","Free space is fragmented by small-first allocation","Draw the /24 as 256 cells; re-plan largest-first; keep growth room next to each big subnet"],
 ["Router refuses 10.50.0.130/26 as a network","Not on a /26 boundary (0, 64, 128, 192)","Use 10.50.0.128/26"],
 ["Traffic to a deleted subnet loops between two routers","Summary route attracts it, specific route is gone, default points back","Add a discard route for the summary (<code>ip route 10.1.0.0/22 Null0</code> on Cisco, <code>blackhole</code> in FRR)"],
 ["Summary hides a subnet that lives elsewhere","Summary covers a range split across sites","Summarise only contiguous ranges owned by one site; check with <code>collapse_addresses</code>"]],
 prod:`<p>Good plans are hierarchical: one block per site (for example a /16 per region, a /20 per site), then per-function subnets inside. That lets each site be summarised as a single route, keeps routing tables small and makes firewall rules readable. Teams document the plan before building, review it like code, and leave every site room to double.</p>`,
 apply:`<p>Plan 10.60.0.0/23 for: Staff 200 hosts, Wi-Fi guests 120, Servers 25, Printers 10, Cameras 40, and three router links as /31. Write it in the plancheck format, run the script, and fix until it passes. Then write the single summary route for the whole site.</p>`,
 quiz:[{q:"Which single prefix summarises 172.16.8.0/24 through 172.16.15.0/24?",o:["172.16.0.0/20","172.16.8.0/21","172.16.8.0/22","172.16.8.0/20"],a:1,w:"8 networks starting at 8 share the first 21 bits. /22 covers only 4, and 172.16.8.0/20 isn't on a /20 boundary."},
  {q:"Why allocate the largest subnets first in VLSM?",o:["Routers require it","Large blocks need aligned boundaries; allocating them first avoids fragmentation","It saves bandwidth","DHCP needs it"],a:1,w:"A /25 must start at .0 or .128. Small subnets placed first can break both halves."},
  {q:"A router advertises 10.1.0.0/22 but 10.1.3.0/24 was removed. Traffic for 10.1.3.5 loops. Best fix?",o:["Lower the MTU","Add a discard (Null0/blackhole) route for the summary","Remove the default route everywhere","Use a /32"],a:1,w:"The discard route catches anything in the summary with no more specific route and drops it instead of bouncing it back."}],
 watch:"vlsm subnetting example route summarization ccna"},

{id:"n1c4",hat:"p",t:"Special ranges and reading a broken address",
 pred:"A user's laptop shows 169.254.33.9. Another device shows 100.72.4.1 as its WAN address. What does each tell you?",
 basics:`<p>Some IPv4 ranges are reserved for special jobs: private networks, loopback, link-local self-assignment, carrier NAT, documentation and multicast. Recognising them on sight tells you a lot about a fault before you run a single command.</p>`,
 why:`<p>Addresses are clues. A 169.254 address means DHCP failed. A 100.64 to 100.127 WAN address means the ISP uses carrier-grade NAT, so port forwarding from the internet won't work. A 172.17 address on a laptop that suddenly can't reach a 172.17 office server means Docker's default bridge overlaps the corporate range. Each of these is a ticket you can solve in minutes if you know the range.</p>
<p>The Docker overlap is a generic but real pattern: Docker's default bridge uses 172.17.0.0/16, and Docker documents the <code>default-address-pools</code> setting precisely so teams can move it away from their own ranges.</p>`,
 how:`<table><tbody>
<tr><td>10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16</td><td>Private (RFC 1918). Note 172.16/12 is 172.16.0.0 to 172.31.255.255, not just 172.16.x</td></tr>
<tr><td>100.64.0.0/10</td><td>Shared address space for carrier-grade NAT (RFC 6598): 100.64.0.0 to 100.127.255.255</td></tr>
<tr><td>127.0.0.0/8</td><td>Loopback; never leaves the host</td></tr>
<tr><td>169.254.0.0/16</td><td>Link-local, self-assigned when DHCP fails (RFC 3927); also cloud metadata at 169.254.169.254</td></tr>
<tr><td>192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24</td><td>Documentation only (RFC 5737); use these in examples</td></tr>
<tr><td>224.0.0.0/4</td><td>Multicast (OSPF uses 224.0.0.5 and .6)</td></tr>
<tr><td>240.0.0.0/4, 0.0.0.0/8, 255.255.255.255</td><td>Reserved, "this network", limited broadcast</td></tr>
</tbody></table>
<p><b>Reading a broken address, in order:</b> is it in a special range? Is it inside the subnet the plan says it should be? Is the mask the same as its neighbours'? Is the gateway inside its subnet? Is it a duplicate? Five questions find most addressing faults.</p>`,
 code:[{t:"Classify any address quickly",src:`python3 -c "
import ipaddress, sys
for a in sys.argv[1:]:
    ip = ipaddress.ip_address(a)
    print(a.ljust(16), 'private' if ip.is_private else 'public', 'link-local' if ip.is_link_local else '', 'loopback' if ip.is_loopback else '', 'multicast' if ip.is_multicast else '')
" 169.254.33.9 100.72.4.1 172.31.9.9 8.8.8.8 224.0.0.5
# duplicate address detection on a LAN (no reply = free)
sudo arping -D -c 2 -I eth0 192.168.1.50`,note:"Python reports 100.64.0.0/10 as neither private nor global; treat it as carrier NAT space."}],
 breaks:[
 ["Laptop shows 169.254.x.x","No DHCP reply: link down, wrong VLAN, DHCP server or relay down","Check link first, then the switchport VLAN, then the DHCP server or ip helper"],
 ["Port forwarding from the internet never works at a branch","WAN address is in 100.64.0.0/10: the ISP does CGNAT","Ask the ISP for a public IP, or use a VPN or tunnel outbound"],
 ["Laptop on VPN can't reach 172.17.5.10","Docker bridge 172.17.0.0/16 on the laptop wins the route","<code>ip route get 172.17.5.10</code> shows docker0; move Docker with default-address-pools"],
 ["Rule for 172.16.0.0/16 misses 172.20.x.x hosts","Thought 172.16/12 meant 172.16 only","Use the full /12 if you mean all RFC 1918 172 space"]],
 prod:`<p>Teams publish a range map: which RFC 1918 block is offices, which is data centres, which is cloud, which is VPN clients, and which ranges are banned because of Docker, Kubernetes or partners. Mergers and VPNs to partners fail most often on overlapping private ranges, which is why big organisations pick less common blocks (such as parts of 10.0.0.0/8 far from 10.0.0.0/16).</p>`,
 apply:`<p>List every address on your own machine (<code>ip -br addr</code>) and your public address (<code>curl -s ifconfig.me</code>). Classify each by range, and say which device does NAT between your private address and the public one, and whether your ISP uses CGNAT.</p>`,
 quiz:[{q:"A device's WAN interface shows 100.80.12.7. What does that most likely mean?",o:["It has a public IP","The ISP uses carrier-grade NAT","DHCP failed","It is a multicast address"],a:1,w:"100.64.0.0/10 is shared address space for carrier-grade NAT (RFC 6598)."},
  {q:"Which address is inside RFC 1918 private space?",o:["172.32.1.1","172.31.200.1","100.64.0.1","192.169.0.1"],a:1,w:"172.16.0.0/12 runs to 172.31.255.255. 172.32 is public; 100.64 is CGNAT space; 192.169 is public."},
  {q:"Which range should you use in documentation and training examples?",o:["10.0.0.0/8","8.8.8.0/24","192.0.2.0/24","127.0.0.0/8"],a:2,w:"RFC 5737 reserves 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24 for documentation."}],
 watch:"special ipv4 address ranges rfc1918 apipa cgnat explained"}
],
lab:{t:"Fix the wrong masks, then plan a site",where:"~/pitstop-labs/net/n1",
 pred:"Two hosts in this lab have addressing faults. Before looking, which symptom would you expect from a host whose mask is too small, and which from one whose gateway is outside its subnet?",
 setupNote:`<p>Runs in Containerlab on Linux (Docker plus containerlab installed; deploying needs sudo). About 1 GB RAM. Nodes: <b>r1</b> (FRR router, image quay.io/frrouting/frr) with eth1 = 10.1.10.1/24 (LAN A) and eth2 = 10.1.20.1/26 (LAN B); <b>sw1</b> (Linux bridge node) joining r1:eth1, h1 and h2 on LAN A; hosts <b>h1</b>, <b>h2</b>, <b>h3</b> (image ghcr.io/hellt/network-multitool). h1 is correct (10.1.10.11/24, gateway .1). h2 is planted wrong (10.1.10.200/25). h3 on LAN B, directly on r1:eth2, is planted wrong (10.1.20.70/26). The folder also holds <code>drill.sh</code> (the subnetting drill), <code>plancheck.py</code> and an empty <code>plan.csv</code> to fill in. Packet Tracer alternative: one router, one switch, three PCs with the same addresses.</p>`,
 setup:`cd ~/pitstop-labs/net/n1 && ./up.sh
# open a shell on a node:
docker exec -it clab-n1-h1 bash
docker exec -it clab-n1-r1 vtysh    # FRR's Cisco-like CLI`,
 steps:[
 {s:"Map the lab: on every node, record address, prefix and default route (<code>ip -br addr</code>, <code>ip route</code>; on r1 <code>show interface brief</code> and <code>show ip route</code> in vtysh). Write the network, broadcast and usable range for each by hand.",ok:"A table with every interface, its subnet worked out by hand, and a note on which values disagree with the design in the README.",h:["h2's /25 covers .128 to .255. Is .1 inside it?","h3's /26 must be inside 10.1.20.0/26, which is .0 to .63."]},
 {s:"Predict, then test: from h1 ping h2 and h3; from h2 ping h1 and r1; from h3 ping r1. Explain every failure in one sentence each before you fix anything.",ok:"Each ping result matches a written prediction, or you explain why your prediction was wrong.",h:["On h2, <code>ip route</code> probably has no default: try adding it and read the error.","Run <code>tcpdump -ni eth1 arp</code> on h1 while h2 pings it: does h2 even ARP for h1?"]},
 {s:"Fix h2 and h3 with correct addresses from their subnets (keep h3 out of r1's .1). Re-test all pings.",ok:"All hosts ping each other and r1.",h:["<code>ip addr flush dev eth1; ip addr add ADDR/PREFIX dev eth1; ip route replace default via GW</code>","Changes are lost on redeploy; that's fine for this lab."]},
 {s:"Plan a site: fill <code>plan.csv</code> for 10.50.0.0/24 with Sales 100, Engineering 50, Management 20, Voice 12, and two router links (/30 or /31), largest first. Run <code>python3 plancheck.py plan.csv</code>.",ok:"plancheck prints OK for every row, no OVERLAPS, all inside 10.50.0.0/24.",h:["Format: name,prefix,hosts_needed","After the four LANs you should still have a free /28 or more."]},
 {s:"Timed drill: run <code>time ./drill.sh</code> three times. Then run <code>./check.sh</code>.",ok:"Your best run is 10 of 10 correct, your times are recorded, and <code>./check.sh</code> passes (hosts reachable, addresses inside their designed subnets, plan.csv valid).",h:["If you are slower than 10 minutes, redo the block-size table from memory first."]}
 ],
 accept:["Your corrected address table with network, broadcast and range for each interface, worked by hand.","plan.csv for 10.50.0.0/24 passing plancheck, plus the summary route.","Three drill times, the best at 10 of 10 within 10 minutes."],
 stretch:"Add a third LAN behind r1 for 10.1.30.0/27 with a host, then work out the one summary route that covers LANs A, B and C (or prove that none fits cleanly, and say which prefix you would have picked instead).",
 done:"Paste ./check.sh output, your fault explanations for h2 and h3, and your best drill time."},
boss:["Subnet 172.16.45.130/27, 10.20.37.9/20 and 192.168.7.66/30 aloud from memory: network, broadcast, usable range and host count for each.","Explain exactly what a host does differently when its mask is /25 instead of /24, and which neighbours it can and cannot reach.","Plan 10.70.0.0/24 for 60, 28, 12 and 5 hosts plus two /31 links, largest first, and say what space is left."]
});
