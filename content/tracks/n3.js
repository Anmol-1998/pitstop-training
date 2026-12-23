/* Lap: Physical layer (n3). Networking track. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"n3",track:"net",name:"Physical layer",
goal:"Choose copper, fibre and optics for a link, size a PoE budget, patch and label a rack, and read interface error counters to find a bad cable, port or duplex setting.",
res:[["Arch Wiki: Ethernet configuration (speed, duplex, offloads)","https://wiki.archlinux.org/title/Network_configuration/Ethernet"],["Linux ethtool man page (speed, duplex, counters, optics)","https://man7.org/linux/man-pages/man8/ethtool.8.html"],["Power over Ethernet overview (802.3af/at/bt classes)","https://en.wikipedia.org/wiki/Power_over_Ethernet"],["Fibre optic multimode and single-mode overview","https://en.wikipedia.org/wiki/Multi-mode_optical_fiber"],["Containerlab: link impairments with tools netem","https://containerlab.dev/cmd/tools/netem/set/"],["FRR docs: zebra and show interface","https://docs.frrouting.org/en/latest/zebra.html"],["Videos: ethernet cabling, fibre and SFP basics","https://www.youtube.com/results?search_query=ethernet+cable+categories+fiber+sfp+explained+network%2B"]],
work:"With permission and an escort, look at one network rack or comms cupboard at work. Note the patch panels, cable labels, switch models, uplink optics (copper, SFP or SFP+, multimode or single-mode) and whether the PoE switch powers phones, cameras or access points. If you have read-only switch access, run show interfaces counters errors (Cisco) or the vendor equivalent and list any port with rising errors. Touch nothing.",
cards:[
{id:"n3c1",hat:"p",t:"Copper: cable categories, pairs and the 100 metre rule",
 pred:"A gigabit PC only ever links at 100 Mbps. Name three physical causes, and the one fact about gigabit Ethernet that explains most of them.",
 basics:`<p>Office Ethernet uses <b>twisted-pair copper</b> cable with eight wires in four twisted pairs, ending in RJ45 plugs. Cables are graded by <b>category</b> (Cat5e, Cat6, Cat6a): higher categories carry higher speeds over the same distance. A link is the cable plus the two ports, and both ends agree speed and duplex by <b>auto-negotiation</b>.</p>`,
 why:`<p>Many "network is slow" tickets are cables. The shared troubleshooting case in this course is a home PC whose network chip froze three times: its link only ever negotiated 100 Mbps, ran half duplex on one day, and flapped about 25 times before the last freeze. A gigabit chip at 100 Mbps is a classic sign of a cable or connector fault, which is why the next tests were cable and port before driver and firmware. (Card 4 works the counters for the same case.)</p>`,
 how:`<table><tbody>
<tr><td>Cat5e</td><td>1 Gbps to 100 m</td><td>the minimum for new gigabit runs</td></tr>
<tr><td>Cat6</td><td>1 Gbps to 100 m; 10 Gbps to about 55 m</td><td></td></tr>
<tr><td>Cat6a</td><td>10 Gbps to 100 m</td><td>common for new office and Wi-Fi 6/7 AP runs</td></tr>
</tbody></table>
<p><b>The 100 metre rule:</b> a channel is at most 100 m: up to 90 m of fixed cable in the wall (permanent link) plus up to 10 m of patch cords in total.</p>
<p><b>Pairs:</b> 10BASE-T and 100BASE-TX use 2 pairs; <b>1000BASE-T uses all 4 pairs</b> in both directions. One broken pair or a bad crimp means the link can fall back to 100 Mbps, or fail to link at gigabit at all.</p>
<p><b>Wiring:</b> both ends wired T568B (or both T568A) gives a straight-through cable, which is what you use almost everywhere. Modern ports do <b>auto-MDIX</b>, so crossover cables are rarely needed.</p>
<p><b>Duplex:</b> full duplex sends and receives at once. If one end is forced to 100/full and the other auto-negotiates, the auto side falls back to <b>half</b> duplex: a <b>duplex mismatch</b>. The link works, slowly, with errors on both ends.</p>
<p><b>Testing:</b> a basic tester checks the wire map (opens, shorts, swapped pairs); a certifier (for example Fluke DSX) proves a run meets its category; many switches have a built-in cable diagnostic (TDR) that estimates the distance to a fault.</p>`,
 code:[{t:"Check speed, duplex and negotiation on Linux (read-only except the last line)",src:`ethtool eth0 | grep -E 'Speed|Duplex|Auto-negotiation|Link detected|Advertised link modes' -A1
ip -s link show eth0                     # errors and drops
journalctl -k --no-pager | grep -i 'link is up'   # speed and duplex at every link-up
# Cisco: show interfaces Gi1/0/5 | include duplex|errors|CRC
# Cisco: test cable-diagnostics tdr interface Gi1/0/5   (then: show cable-diagnostics tdr)
# test only: force a speed (normally leave auto-negotiation on, both ends)
sudo ethtool -s eth0 speed 1000 duplex full autoneg on`,note:"Never force speed or duplex on just one end. Leave both on auto, or force both identically."}],
 breaks:[
 ["Gigabit port links at 100 Mbps","Broken pair, bad crimp, Cat5 cable, or a 100 Mbps device at the far end","Swap the patch cord; test the run; try another port; check the far end's capability"],
 ["Link works but slow, errors climbing on both ends","Duplex mismatch: one side forced, the other auto","Late collisions on the half-duplex side, CRC/runts on the full side; set both to auto"],
 ["Link flaps up and down","Loose or damaged connector, cable crushed, or run over 100 m","Count flaps in the log; wiggle-test with permission; certify the run; check length with TDR"],
 ["No link at all","Open pair, wrong port, port shut or err-disabled, dead NIC","Tester wire map; check the switchport status; try a known-good cable and device"]],
 prod:`<p>Structured cabling is installed by contractors and certified per run, with test reports kept. Network teams own the patching: short, labelled patch cords, cable managers, and a change record for every move. Field engineers carry a cable tester and spare cords, because swapping a cord is the cheapest first test.</p>`,
 apply:`<p>On your own PC, run the ethtool and journalctl commands above. Write the negotiated speed and duplex, every distinct "Link is Up" line in the log, and whether your link matches the best speed both ends support.</p>`,
 quiz:[{q:"Why can a damaged cable still give a working link at 100 Mbps but not at 1 Gbps?",o:["100 Mbps uses fibre","1000BASE-T needs all four pairs; 100BASE-TX needs only two","1 Gbps needs crossover cables","100 Mbps has no auto-negotiation"],a:1,w:"With one bad pair, gigabit can't run, but 100 Mbps uses only two pairs."},
  {q:"One end is forced to 100/full, the other is on auto. What happens?",o:["Both run 100/full","The auto side picks 100/half: a duplex mismatch with errors","No link","Both run 1000/full"],a:1,w:"Without negotiation from the forced side, the auto side assumes half duplex."},
  {q:"What is the maximum length of a standard twisted-pair Ethernet channel?",o:["55 m","90 m","100 m","300 m"],a:2,w:"100 m total: up to 90 m permanent link plus up to 10 m of cords."}],
 watch:"ethernet cable cat5e cat6 cat6a explained pairs auto negotiation duplex mismatch"},

{id:"n3c2",hat:"p",t:"Fibre and optics: SFPs, wavelengths and light levels",
 pred:"You need a 10 Gbps link between two buildings 2 km apart. Can you use the same optics and cable as between two racks 50 m apart? Why not?",
 basics:`<p><b>Fibre</b> carries light instead of electricity, so it goes further and ignores electrical interference. <b>Multimode</b> fibre is for short runs inside a building; <b>single-mode</b> goes kilometres. Switches take pluggable <b>optics</b> (transceivers) such as SFP and SFP+ modules, and the optic must match the fibre type and distance.</p>`,
 why:`<p>Optics and fibre are where small details cause outages: the wrong optic type, transmit and receive swapped, or a dirty connector. A generic but very common scenario: an uplink starts taking errors after a cabinet is tidied. The optic's own monitoring shows receive power far below normal. The cause is a dusty connector, fixed by inspecting and cleaning both ends, not by replacing the switch. Field teams learn "inspect, clean, inspect" as a rule.</p>`,
 how:`<table><tbody>
<tr><td>SFP</td><td>1 Gbps</td><td>1000BASE-SX (850 nm, multimode, ~550 m), 1000BASE-LX (1310 nm, single-mode, 10 km)</td></tr>
<tr><td>SFP+</td><td>10 Gbps</td><td>10GBASE-SR (850 nm multimode: about 300 m on OM3, 400 m on OM4), 10GBASE-LR (1310 nm single-mode, 10 km)</td></tr>
<tr><td>SFP28</td><td>25 Gbps</td><td>server and leaf links</td></tr>
<tr><td>QSFP28</td><td>100 Gbps</td><td>spine and core links</td></tr>
</tbody></table>
<p><b>Fibre types:</b> multimode OM3/OM4 (aqua jacket) for short runs; single-mode OS2 (yellow jacket) for long runs. Connectors are mostly <b>LC</b> duplex. A link needs a pair: each end's Tx goes to the other end's Rx.</p>
<p><b>Light levels (DOM/DDM):</b> most optics report temperature, voltage, transmit power and receive power in dBm. Receive power drops with distance, splices, connectors and dirt. Compare readings with the optic's datasheet: the receive level must stay above its sensitivity with some margin. Each 3 dB is half the light.</p>
<p><b>Compatibility:</b> both ends must use the same standard (an SR optic will not talk to an LR optic). Many vendors check that an optic is "theirs" and may refuse or warn about third-party modules.</p>`,
 code:[{t:"Read optics and interface health",src:`# Linux: optic info and DOM, if the NIC and module support it
sudo ethtool -m eth2              # vendor, part number, wavelength, Tx/Rx power
# Cisco
#   show interfaces transceiver detail          (temperature, Tx, Rx in dBm, with thresholds)
#   show inventory                              (which optic is in which port)
#   show interfaces Te1/1/1 | include CRC|errors
# Juniper
#   show interfaces diagnostics optics xe-0/0/0`,note:"Record DOM readings when a link is healthy. A baseline turns 'is −9 dBm bad?' into 'it was −4 last month'."}],
 breaks:[
 ["Optic inserted, no link","Tx/Rx crossed, mismatched types (SR vs LR), or wrong fibre type","Check DOM: Rx power near the floor means no light; swap the pair at one end; confirm both part numbers"],
 ["Link up, CRC errors growing","Dirty or damaged connector, tight bend","Rx power low against baseline; inspect with a scope, clean both ends, re-check"],
 ["Optic not recognised, port err-disabled","Vendor optic check, or unsupported module","Log says unsupported transceiver; use a supported optic (some platforms have a command to allow third-party optics)"],
 ["Long link fails, short one fine with the same optics","Distance beyond the optic's reach or multimode used too far","Match the standard to the distance: LR or longer for km runs on single-mode"]],
 prod:`<p>Data centres standardise a small set of optics, keep spares, and monitor DOM through SNMP or streaming telemetry with alerts on low receive power. Fibre runs are documented with their length and loss test results. Never look into a fibre or optic: lasers on some optics are invisible and can damage eyes.</p>`,
 apply:`<p>Pick optics and cable for three links: two switches 40 m apart in one room at 10 Gbps; two buildings 3 km apart at 10 Gbps; a server to its top-of-rack switch at 25 Gbps over 3 m. Name the form factor, standard, fibre type (or copper DAC) and connector for each, with one reason.</p>`,
 quiz:[{q:"Which pair is correct for a 10 Gbps link over 2 km?",o:["10GBASE-SR on OM4","10GBASE-LR on single-mode","1000BASE-SX on OM3","Cat6a copper"],a:1,w:"SR on multimode reaches a few hundred metres; LR on single-mode reaches 10 km."},
  {q:"An uplink shows Rx power 10 dB below its baseline and rising CRC errors. First action?",o:["Replace the switch","Inspect and clean both connectors, then re-check Rx power","Reboot the switch","Force 1 Gbps"],a:1,w:"Contamination is the cheapest and most common cause of extra loss; clean, then measure."},
  {q:"One end has an SR optic, the other an LR optic. What happens?",o:["Works at reduced speed","No working link: the standards don't interoperate","Works but only on multimode","Works if auto-negotiation is on"],a:1,w:"Different wavelengths and optics: both ends must use the same standard."}],
 watch:"sfp sfp+ optics multimode single mode fiber explained"},

{id:"n3c3",hat:"p",t:"PoE budgets, racks and labels",
 pred:"A 24-port PoE+ switch has a 370 W PoE budget. You plug in 10 cameras and 8 Wi-Fi access points. Will they all power up? What do you need to know to answer?",
 basics:`<p><b>Power over Ethernet (PoE)</b> sends power down the same cable as data, so phones, cameras and access points need no separate power supply. A PoE switch has a total <b>power budget</b>, and each device draws from it. A <b>rack</b> holds switches, patch panels and cable managers in standard 19-inch slots.</p>`,
 why:`<p>Power budgets fail quietly. A generic but common scenario: a new batch of access points is installed on a switch that already powers cameras and phones; the last few ports deny power, so some APs never boot, and the ticket says "new Wi-Fi doesn't work on floor 3". The cause is arithmetic, done before the install or not at all. Labels matter for the same reason: an unlabelled patch cord is a guess at 2 a.m.</p>`,
 how:`<table><tbody>
<tr><td>802.3af (PoE)</td><td>15.4 W at the switch port</td><td>12.95 W at the device</td></tr>
<tr><td>802.3at (PoE+)</td><td>30 W</td><td>25.5 W</td></tr>
<tr><td>802.3bt Type 3</td><td>60 W</td><td>51 W</td></tr>
<tr><td>802.3bt Type 4</td><td>90 W</td><td>71.3 W</td></tr>
</tbody></table>
<p>The gap between the columns is the power lost in the cable at full length.</p>
<p><b>Budget arithmetic:</b> some switches reserve power by the device's <b>class</b> (worst case), others by actual or negotiated draw (via LLDP). Worked example with class-based reservation: 10 cameras (class 3, 15.4 W) = 154 W; 8 APs (class 4, 30 W) = 240 W; total 394 W &gt; 370 W, so about one AP (or several cameras) will be denied. With LLDP negotiation and real draw (say 7 W per camera, 18 W per AP) it is 70 + 144 = 214 W, which fits. Plan for the worst case unless you know how the switch allocates, and leave 10 to 20 percent headroom.</p>
<p><b>Racks:</b> one rack unit (1U) is 1.75 inches (44.45 mm); a full rack is usually 42U. Typical layout: patch panel, cable manager, switch, repeat, so cords stay short. Match equipment airflow to the room (front-to-back with hot and cold aisles).</p>
<p><b>Labels:</b> label both ends of every cable and every panel port with a consistent scheme (for example ANSI/TIA-606 style: room, rack, panel, port), and keep a port map. The label must tell a stranger where the other end is.</p>`,
 code:[{t:"PoE and port mapping checks",src:`# Cisco
#   show power inline                       (budget, used, remaining; per-port class and watts)
#   show power inline Gi1/0/12 detail
#   show lldp neighbors detail              (what is plugged in where, and PoE negotiation)
# Linux host: who is my switch and port? (needs lldpd running)
sudo lldpctl                              # switch name, port ID, VLAN, PoE info if offered
# quick budget helper
python3 -c "cams,aps=10,8; print('class-based W:', cams*15.4 + aps*30, 'of 370')"`,note:"LLDP from the host side is the fastest way to answer 'which switch port is this desk socket?' without tracing cables."}],
 breaks:[
 ["Some PoE devices don't power up, others do","Switch PoE budget exhausted","<code>show power inline</code> shows remaining near 0 and ports 'denied'; move devices, raise the budget (second PSU) or use negotiated allocation"],
 ["AP boots but radios run reduced","AP needs PoE+ or 802.3bt but gets 802.3af","AP logs show low-power mode; check port class and the AP's power table"],
 ["Device reboots at random under load","Marginal power: long or poor cable, or budget at the limit","Check per-port draw over time; shorten or replace cable; add headroom"],
 ["Nobody knows which port a desk socket uses","No labels or port map","Use LLDP from the device, or a tone tracer; then label and update the map"]],
 prod:`<p>Teams track PoE budgets per switch in the design document and in monitoring (SNMP exposes power used and remaining). Rack builds follow a standard elevation, and cabling changes go through change requests with before-and-after photos. NetBox is a common free tool for racks, devices, cables and port maps.</p>`,
 apply:`<p>Draw a 42U rack elevation for a small office: two 48-port PoE switches, patch panels, cable managers, a firewall, a UPS and a shelf. Then do a PoE budget for 20 phones (class 2, 7 W reserved), 12 cameras (class 3) and 10 APs (class 4) across the two switches, each with a 740 W budget, and say whether it fits with 15 percent headroom.</p>`,
 quiz:[{q:"A switch reserves power by class. Class 4 devices reserve how much at the port?",o:["15.4 W","25.5 W","30 W","60 W"],a:2,w:"802.3at class 4 is 30 W at the switch; the device receives up to 25.5 W."},
  {q:"Why do switch PoE figures (15.4 W, 30 W) exceed what the device gets (12.95 W, 25.5 W)?",o:["Marketing","Power lost in up to 100 m of cable","The switch keeps some for itself","Different voltage standards"],a:1,w:"The standard budgets for cable loss at maximum length."},
  {q:"What does 1U mean in a rack?",o:["1 inch","1.75 inches (44.45 mm) of height","One device","One patch panel port"],a:1,w:"Rack units measure height; a 42U rack has 42 such units."}],
 watch:"poe budget 802.3af at bt explained network rack cable management labeling"},

{id:"n3c4",hat:"p",t:"Interface counters: reading the evidence",
 pred:"A switchport shows thousands of CRC errors and no collisions; another shows late collisions. What does each point to?",
 basics:`<p>Every interface keeps <b>counters</b>: packets and bytes in and out, plus errors and drops. Errors mean frames arrived damaged (usually physical). Drops mean frames were fine but there was no room for them (usually congestion). Reading counters, and watching whether they <b>keep rising</b>, is the main physical-layer skill in a NOC.</p>`,
 why:`<p>The shared real case for this track: a home PC whose network chip froze three times. The link only ever negotiated 100 Mbps, was half duplex on one day, and flapped about 25 times before the last freeze. Turning off PCIe power saving did not help. Counters and logs are what turn that into a plan: the slow speed and flaps point at the cable or router port; half duplex points at negotiation; the freeze points at the chip or driver. The next tests, one at a time, are a known-good cable, another router port, forcing nothing, and then driver and firmware. Your lab and the shared troubleshooting lap work this case.</p>`,
 how:`<table><tbody>
<tr><td>CRC / FCS errors</td><td>Frame damaged in transit</td><td>Cable, connector, optic, interference, or duplex mismatch</td></tr>
<tr><td>Runts (&lt; 64 bytes)</td><td>Truncated frames</td><td>Collisions or duplex mismatch</td></tr>
<tr><td>Giants</td><td>Frames over the expected MTU</td><td>MTU mismatch (jumbo frames on one side)</td></tr>
<tr><td>Late collisions</td><td>Collision after the first 64 bytes</td><td>Duplex mismatch (on the half-duplex side) or cable too long</td></tr>
<tr><td>Output drops</td><td>Queue full</td><td>Congestion: a fast link feeding a slow one, microbursts</td></tr>
<tr><td>Input errors / overruns</td><td>Receiver couldn't keep up or frame bad</td><td>Sum of physical errors; CPU or buffer limits</td></tr>
<tr><td>Link flaps (resets, carrier transitions)</td><td>Link went down and up</td><td>Cable, connector, power saving, failing NIC or port</td></tr>
</tbody></table>
<p><b>Rates, not totals:</b> a counter of 5,000 CRC errors means nothing alone; 5,000 in the last minute is an outage. Clear counters (with permission) or sample twice and subtract.</p>
<p><b>Where to look:</b> errors are counted on the <b>receiving</b> side. A bad cable shows CRC on whichever end receives damaged frames, which may be only one end.</p>`,
 code:[{t:"Measure error rates, not totals",src:`# Linux: sample twice, 10 seconds apart
IF=eth1
a=$(cat /sys/class/net/$IF/statistics/rx_errors); sleep 10; b=$(cat /sys/class/net/$IF/statistics/rx_errors)
echo "rx_errors per 10s: $((b - a))"
ip -s -s link show $IF              # detailed RX/TX errors: crc, frame, fifo, missed
sudo ethtool -S $IF | grep -iE 'crc|err|drop|collis'
ip -ts monitor link                 # live: prints each link up/down with a timestamp
# FRR (vtysh): show interface eth1  -> counters plus 'Link ups' and 'Link downs'
# Cisco: show interfaces Gi1/0/5 ; show interfaces counters errors ; clear counters Gi1/0/5`,note:"Write down the time and value each time you sample. A timeline of counters is evidence; a single screenshot is not."}],
 breaks:[
 ["CRC errors rising on one end only","Damage in one direction: cable pair, connector or the far end's transmitter","Swap the patch cord; for fibre check the far end's Tx power and this end's Rx"],
 ["Late collisions and runts","Duplex mismatch","Check both ends' duplex; set both to auto (or both forced identically)"],
 ["Output drops, no errors","Congestion, not a fault in the cable","Compare traffic to link speed; look for a 10G-to-1G step; consider QoS (N9) or more bandwidth"],
 ["Interface resets every few minutes","Flapping link: connector, power saving, failing port or NIC","Timestamped log of downs and ups; swap one variable at a time and see if the pattern moves"],
 ["Giants counted","MTU mismatch between neighbours","Compare MTU on both ends; align them"]],
 prod:`<p>Monitoring systems (LibreNMS, Zabbix, Prometheus with SNMP exporter) poll error and discard counters every few minutes and alert on rates and on flaps. A NOC's first move on a "slow link" ticket is to pull those graphs, not to log in and guess. Physical fixes are scheduled with field staff, often with a remote-hands request in a data centre.</p>`,
 apply:`<p>On your own PC, sample rx_errors and rx_dropped twice, ten seconds apart, during a large download. Then grep your kernel log for link up/down events over the past week and make a timeline. State whether the evidence points to the cable, the port, or nothing at all.</p>`,
 quiz:[{q:"A port shows output drops rising but zero CRC errors. Most likely cause?",o:["Bad cable","Duplex mismatch","Congestion: more traffic than the link or queue can carry","Dirty fibre"],a:2,w:"Drops without errors mean healthy frames that didn't fit in the queue."},
  {q:"Late collisions on a switchport usually mean?",o:["DNS failure","Duplex mismatch","Spanning tree","Too many VLANs"],a:1,w:"Full-duplex links have no collisions; late collisions point to one side running half duplex."},
  {q:"An interface shows 12,000 CRC errors total. What should you do before concluding anything?",o:["Replace the cable","Measure the rate: sample again later or clear counters and watch","Reboot the switch","Nothing; that is normal"],a:1,w:"Totals can be months old. Only a rising rate shows a current problem."}],
 watch:"show interfaces crc errors runts late collisions explained"}
],
lab:{t:"Find the bad link, then do the paperwork a real install needs",where:"~/pitstop-labs/net/n3",
 pred:"The lab starts with two hidden faults: one link loses packets and one is throttled to 100 Mbps. How will you find which link each is on without reading the setup scripts?",
 setupNote:`<p>Containerlab on Linux (Docker, containerlab, sudo). About 1.5 GB RAM. Nodes: <b>r1</b>, <b>r2</b>, <b>r3</b> (FRR, quay.io/frrouting/frr) in a line r1–r2–r3 with static routes already working; hosts <b>h1</b> on r1 and <b>h3</b> on r3 (ghcr.io/hellt/network-multitool, includes iperf3). On start, up.sh picks one link at random and adds packet loss with <code>containerlab tools netem</code>, and limits another link to 100 Mbps. <code>./flap.sh</code> (started later) bounces one interface every few seconds. Containers can't show real CRC errors or optics, so loss and rate limits stand in for a bad cable and a 100 Mbps negotiation; the real-hardware part uses your own PC, read-only. Worksheets <code>poe.txt</code>, <code>optics.txt</code> and <code>answers.txt</code> are in the folder. Packet Tracer alternative: practise show interfaces and cable types (copper straight-through, fibre, console) on its devices.</p>`,
 setup:`cd ~/pitstop-labs/net/n3 && ./up.sh
docker exec -it clab-n3-h1 bash
sudo containerlab tools netem show -n clab-n3-r2     # allowed after you find the fault, to confirm`,
 steps:[
 {s:"Baseline and symptoms: from h1 run <code>ping -c 200 -i 0.05</code> to h3 and <code>iperf3 -c H3_ADDR -t 10</code> (iperf3 -s runs on h3). Record loss and throughput.",ok:"Numbers for end-to-end loss and throughput, and a note that both are worse than a healthy virtual link should be.",h:["A healthy veth link gives near zero loss and many Gbit/s.","Save outputs to a notes file with times."]},
 {s:"Localise: test each hop separately (h1 to r1, r1 to r2, r2 to r3, r3 to h3) with the same ping and iperf3 tests from the routers. Name the lossy link and the throttled link, with evidence.",ok:"A table per hop: loss and throughput. The two faulty links named correctly, confirmed afterwards with <code>tools netem show</code> or <code>tc -s qdisc</code> inside the node.",h:["Run iperf3 between adjacent routers: one hop at a time isolates the fault.","netem drops show in <code>tc -s qdisc show dev ethX</code> as 'dropped', not as interface CRC errors. Real cable faults show as CRC on the receiving port."]},
 {s:"Flaps: start <code>./flap.sh</code>. Find the flapping interface using <code>ip -ts monitor link</code> on the routers and FRR's <code>show interface</code> (Link ups and Link downs). Count flaps per minute, then stop it with <code>./flap.sh stop</code>.",ok:"Interface named, a timestamped list of downs and ups, a flaps-per-minute figure.",h:["Compare 'Link downs' on both ends of each link.","What would a real flap look like in the kernel log of a Linux host? (see N3 card 4 and lap l12)"]},
 {s:"Clear the faults: remove the impairments you found by setting each one back to its default of zero (for example <code>sudo containerlab tools netem set -n clab-n3-r2 -i eth2 --loss 0</code>, or <code>--rate 0</code> for no limit) and re-run the end-to-end tests.",ok:"End-to-end loss near zero and throughput back to the baseline of a healthy link.",h:["Re-measure, don't assume: the fix is proven by numbers."]},
 {s:"Paperwork and your own hardware: fill <code>poe.txt</code> (budget worked example), <code>optics.txt</code> (pick optics and cable for the three links in card 2's apply task) and <code>answers.txt</code> (faulty links, flapping interface). Add a section reading your own PC's NIC with ethtool and the kernel log. Then run <code>./check.sh</code>.",ok:"<code>./check.sh</code> passes: no netem left on any link, no flapping, h1 to h3 loss under 1 percent, and answers.txt names the right links and the right PoE total.",h:["poe.txt: show class-based and negotiated totals and the headroom.","For your PC, use the commands from card 1 and card 4 only; change nothing."]}
 ],
 accept:["A fault log: symptom, per-hop measurements, the two faulty links and the flapping interface, each with evidence and times.","A PoE budget and optics selection a reviewer can check line by line.","A one-page note on your own PC's link: speed, duplex, flaps in the last week, and what you would test first."],
 stretch:"Add 1 percent corruption on a link (containerlab tools netem set with --corruption, if your containerlab version supports it) and watch TCP throughput with iperf3. Explain why a small amount of corruption hurts TCP far more than its percentage suggests.",
 done:"Paste ./check.sh output, your per-hop table, and your PoE budget answer."},
boss:["Explain, without notes, what CRC errors, late collisions, output drops and link flaps each point to, and which end of a link counts each.","A gigabit PC links at 100 Mbps and flaps. List the tests you would run, one variable at a time, in order, and what each result would prove.","Size the PoE budget for 12 class-4 APs and 16 class-3 cameras on a 740 W switch, with reservation by class and with 15 percent headroom. Does it fit?"]
});
