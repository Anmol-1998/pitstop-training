/* Lap: Zero: how computers and the internet work (f1). Shared foundation, fresher entry point. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"f1",track:"core",name:"Zero: how computers and the internet work",
goal:"Explain what a computer does from power button to running program, move around a Linux shell without fear, and describe what happens when you open a website.",
res:[["Linux Journey: free beginner lessons (command line, processes, networking)","https://linuxjourney.com/"],["The Linux command line for beginners (Ubuntu tutorial)","https://ubuntu.com/tutorials/command-line-for-beginners"],["MDN: How does the internet work?","https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/How_does_the_Internet_work"],["Julia Evans: networking and Linux zines and posts","https://jvns.ca/"],["GitLab: postmortem of the 31 January 2017 database outage","https://about.gitlab.com/blog/2017/02/10/postmortem-of-database-outage-of-january-31/"],["Meta: more details about the 4 October 2021 outage","https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/"],["Videos: how computers work, beginner","https://www.youtube.com/results?search_query=how+computers+work+cpu+ram+storage+beginner"]],
work:"With permission from your lead or IT team, open the system information on your work machine (Task Manager on Windows, Activity Monitor on macOS, or top and lsblk on Linux) and write down its CPU, RAM, disk and the five processes using the most memory. Ask one colleague how a request travels from a user's browser to your company's main website, and draw it.",
cards:[
{id:"f1c1",hat:"p",t:"What a computer actually does",
 pred:"A laptop with 8 GB of RAM becomes very slow when you open 40 browser tabs, but the disk still has 200 GB free. Why does free disk space not help?",
 basics:`<p>Every computer has the same four parts. The <b>CPU</b> runs instructions. <b>RAM</b> (memory) holds the programs and data in use right now; it is fast and is wiped when power goes off. <b>Storage</b> (SSD or hard disk) keeps files when power is off; it is much slower than RAM. The <b>operating system</b> (Windows, Linux, macOS) shares these parts between programs.</p>`,
 why:`<p><b>A generic scenario</b> (not a specific incident), and one of the most common helpdesk tickets in the world: "my computer is slow". A user has 8 GB of RAM, a browser with dozens of tabs, a video call and a spreadsheet. Memory fills up. The operating system starts moving pages of memory out to disk (swap on Linux, the page file on Windows). Disk is thousands of times slower than RAM for this kind of access, so everything stalls.</p>
<p>A support person who knows the four parts checks memory first and closes tabs or adds RAM. One who does not reinstalls the browser, runs a virus scan, and the problem comes back next week. Every later lap (servers, containers, cloud VMs) uses these same four parts, only bigger and shared.</p>`,
 how:`<p><b>Rough speeds</b> (order of magnitude, they vary by hardware): reading from CPU cache takes about 1 nanosecond, from RAM about 100 nanoseconds, from an NVMe SSD about 100 microseconds (1,000 times slower than RAM), and from a spinning hard disk about 10 milliseconds (100,000 times slower than RAM).</p>
<p><b>Booting</b>, step by step:</p>
<table><tbody>
<tr><td><b>1. Firmware</b></td><td>Power on. The UEFI (older: BIOS) firmware on the motherboard tests the hardware (POST) and finds a boot disk.</td></tr>
<tr><td><b>2. Boot loader</b></td><td>A small program (GRUB on Linux, Windows Boot Manager) loads the OS kernel from disk into RAM.</td></tr>
<tr><td><b>3. Kernel</b></td><td>The core of the OS starts, finds devices and loads their drivers.</td></tr>
<tr><td><b>4. First process</b></td><td>On Linux, <code>systemd</code> (process ID 1) starts services: networking, logging, the login screen.</td></tr>
<tr><td><b>5. You</b></td><td>You log in; your programs start as processes.</td></tr>
</tbody></table>
<p><b>Units:</b> 1 byte = 8 bits. 1 KB = 1,000 bytes; 1 KiB = 1,024 bytes. Disks are sold in GB (powers of 1,000), while many tools show GiB (powers of 1,024), which is why a "1 TB" disk shows about 931 GiB. Network speeds are in bits: a 100 Mbps link moves about 12.5 megabytes per second.</p>`,
 code:[{t:"Look at your own machine (Linux, read-only)",src:`lscpu | head -20          # CPU model, cores, threads
free -h                   # RAM: total, used, available; swap in use?
lsblk                     # disks and partitions
df -h /                   # how full the main disk is
uptime                    # how long since boot, and load average
cat /proc/loadavg         # the same load numbers, raw
top -o %MEM               # live view sorted by memory (press q to quit)`,note:"In <code>free -h</code>, look at the 'available' column, not 'free': Linux uses spare RAM as disk cache and gives it back when programs need it."},
 {t:"The same on Windows (PowerShell, read-only)",src:`Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores
Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize, FreePhysicalMemory
Get-Volume | Select-Object DriveLetter, Size, SizeRemaining
Get-Process | Sort-Object WorkingSet -Descending | Select-Object -First 5 Name, WorkingSet`,note:"Memory sizes here are in kilobytes or bytes. Task Manager (Ctrl+Shift+Esc) shows the same in a friendlier view."}],
 breaks:[
 ["Everything slow, disk light busy, lots of RAM used","Memory full, the OS is swapping to disk","<code>free -h</code> shows swap in use and low 'available'; Task Manager shows memory near 100%. Fix: close programs, find the memory hog, add RAM"],
 ["One program slow, CPU fan loud","A process using 100% of a CPU core","<code>top</code> sorted by CPU; on Windows, Task Manager CPU column. Fix: close or restart that program, then find why"],
 ["Cannot save files, apps crash on start","Disk full","<code>df -h</code> shows 100%; Windows shows a red bar on the drive. Fix: delete or move large files (find them with <code>du</code>)"],
 ["PC powers on but shows no logo, beeps","Firmware POST failed: RAM, graphics or power","Count the beeps and look them up for that motherboard maker; reseat RAM. This is covered in the IT support lap"],
 ["'1 TB disk only shows 931 GB'","GB versus GiB units, not a fault","1,000,000,000,000 / 1,073,741,824 = 931. Nothing to fix"]],
 prod:`<p>Servers are the same four parts, larger. A cloud VM type is sold as a number of virtual CPUs and an amount of RAM, and teams pick sizes by watching CPU, memory and disk use over time. Monitoring tools (node_exporter with Prometheus, Windows Performance Monitor, cloud dashboards) graph exactly the numbers you saw in <code>free</code>, <code>top</code> and <code>df</code>.</p>
<p>The usual production rule: alert when disk use passes about 80 to 90%, when memory is so low that the kernel starts killing processes (the OOM killer), and when CPU stays saturated. Each of those is this card at scale.</p>`,
 apply:`<p>Run the Linux or Windows commands above on your own machine. Write a five-line "machine card": CPU model and cores, total and available RAM, disk size and percent used, uptime, and the top memory process. Then say which part you would upgrade first and why.</p>`,
 quiz:[{q:"A laptop slows down badly when many programs are open. free -h shows swap heavily used and 200 MB available. What is the cause?",o:["The disk is too small","RAM is full and the OS is swapping to disk","The CPU is too old","The network is slow"],a:1,w:"Swap use with little available memory means the system is moving memory pages to the much slower disk."},
  {q:"Which is true about RAM and storage?",o:["RAM keeps data when power is off","Storage is faster than RAM","RAM is fast and temporary; storage is slower and permanent","They are the same thing"],a:2,w:"RAM is wiped at power-off and is roughly 1,000 times faster than an SSD for random access."},
  {q:"Your internet plan is 100 Mbps. About how fast can a file download, in megabytes per second?",o:["100 MB/s","12.5 MB/s","1 MB/s","800 MB/s"],a:1,w:"Network speeds are in bits. 100 megabits divided by 8 is 12.5 megabytes, before overhead."}],
 watch:"how a computer works cpu ram storage boot process explained beginner"},

{id:"f1c2",hat:"p",t:"Files, users, permissions and processes",
 pred:"You run a program and it says 'Permission denied' when it tries to write to /var/log/app.log. Name two different ways this could be fixed, and which one is safer.",
 basics:`<p>A <b>file</b> lives in a <b>directory</b> (folder), and every file has an <b>owner</b> and <b>permissions</b> that say who may read, write or run it. A <b>process</b> is a running program; each has a process ID (PID) and runs as some user, with that user's permissions. On Linux everything starts from <code>/</code> (the root directory); on Windows each drive has its own root, like <code>C:\\</code>.</p>`,
 why:`<p><b>A real case: Toy Story 2 (Pixar, 1998).</b> According to accounts later given by Pixar staff, a delete command was run on the file server that held the film's files, and most of the work disappeared from the shared drives. The backups had been failing without anyone noticing. Most of the lost work was recovered because the supervising technical director had a copy at home, made so she could work remotely after having a baby.</p>
<p>Three lessons from one story: the command line does exactly what you type, permissions decide how much one command can destroy, and a backup you have never restored is only a hope. All three come up again and again in this course.</p>`,
 how:`<p><b>Linux layout</b> (the parts you need first): <code>/home/NAME</code> your files; <code>/etc</code> configuration; <code>/var/log</code> logs; <code>/tmp</code> temporary files; <code>/usr/bin</code> programs. A path starting with <code>/</code> is <b>absolute</b>; anything else is <b>relative</b> to where you are now.</p>
<p><b>Permissions</b>: <code>ls -l</code> shows something like <code>-rw-r----- 1 alex staff 1200 report.txt</code>. After the file type come three groups of three: owner (<code>rw-</code> read and write), group (<code>r--</code> read only), everyone else (<code>---</code> nothing). As numbers, r=4, w=2, x=1, so <code>rw-r-----</code> is <b>640</b> and <code>rwxr-xr-x</code> is <b>755</b>. For a directory, x means "may enter".</p>
<p><b>root</b> (Linux) and <b>Administrator</b> (Windows) bypass most checks. <code>sudo</code> runs one command as root. Use it only when you know why you need it; "Permission denied, so add sudo" is how mistakes become disasters.</p>
<p><b>Processes</b>: each has a PID, a parent, an owner, and uses CPU and memory. <code>ps</code> lists them, <code>kill PID</code> asks one to stop (signal 15, TERM), and <code>kill -9 PID</code> forces it (signal 9, KILL, no chance to clean up). Programs that run in the background as services are managed by <code>systemd</code> on Linux and the Services console on Windows.</p>`,
 code:[{t:"Move around and read permissions",src:`pwd                        # where am I?
ls -la                     # list everything here, with permissions and owners
cd /var/log && ls -l       # go to the log directory and look
cd ~                       # back to your home directory
mkdir -p practice/notes    # make directories
echo "hello" > practice/notes/a.txt   # create a file
ls -l practice/notes/a.txt
chmod 600 practice/notes/a.txt        # only you can read and write it
stat practice/notes/a.txt             # full details: size, owner, permissions, times
id                         # who am I, which groups am I in?`,note:"<code>~</code> means your home directory. <code>-p</code> makes parent directories as needed and does not complain if they exist."},
 {t:"See and stop processes",src:`ps aux --sort=-%cpu | head -10   # top CPU users
pgrep -a python                 # find processes by name
sleep 600 &                     # start a harmless background process
jobs; echo "last PID: $!"
kill %1                         # stop it politely (TERM)
systemctl status ssh            # a service managed by systemd (name varies: ssh or sshd)
journalctl -u ssh -n 20         # that service's last 20 log lines`,note:"Always try a plain <code>kill</code> first. Use <code>kill -9</code> only if the process ignores it."}],
 breaks:[
 ["'Permission denied' writing a file","The process user lacks write permission on the file or its directory","<code>ls -l FILE</code> and <code>ls -ld DIR</code>, then <code>id</code>. Fix: give the right user or group access (<code>chown</code>, <code>chmod</code>); avoid running the whole program as root"],
 ["'Permission denied' running a script","No execute (x) bit","<code>ls -l script.sh</code> shows no x. Fix: <code>chmod +x script.sh</code>, or run <code>bash script.sh</code>"],
 ["'No such file or directory' but you can see it","Wrong current directory, relative path, or a typo in case (Linux is case-sensitive)","<code>pwd</code>, then use the absolute path; <code>ls</code> to check exact spelling"],
 ["Process will not die","It is stuck in the kernel (state D) or is a zombie (state Z)","<code>ps -o pid,stat,cmd -p PID</code>. D usually means waiting on disk or network; a zombie disappears when its parent collects it or exits"],
 ["Deleted a big file but the disk is still full","A running process still has the file open","<code>sudo lsof +L1</code> lists deleted-but-open files. Fix: restart that process"]],
 prod:`<p>Real teams follow <b>least privilege</b>: each service runs as its own unprivileged user (for example <code>www-data</code> for a web server), with write access only where it must write. People log in as themselves and use <code>sudo</code>, which is logged, instead of sharing the root password.</p>
<p>Backups are tested by actually restoring them on a schedule. Many teams copy the 3-2-1 rule: three copies, on two kinds of media, one off-site. You will build and test a restore in the sysadmin track.</p>`,
 apply:`<p>Create a directory <code>~/practice/secret</code> containing one file. Set permissions so only you can read the file and only you can enter the directory. Prove it by trying to read it as another user (<code>sudo -u nobody cat ~/practice/secret/FILE</code>) and paste the error. Then start a <code>sleep 600</code>, find its PID two different ways, and stop it.</p>`,
 quiz:[{q:"A file shows -rw-r--r--. Who can change its contents?",o:["Everyone","Only the owner","The owner and the group","Nobody"],a:1,w:"Only the owner's group of three has w. Group and others have r only."},
  {q:"A web app cannot write to its log file. A colleague says 'just run it as root'. Why is that a poor fix?",o:["Root is slower","Any bug in the app could then damage the whole system","Root cannot write logs","It is not possible"],a:1,w:"Least privilege limits the damage of a bug or an attacker. Grant the app user write access to the one directory it needs."},
  {q:"You deleted a 20 GB log file but df still shows the disk full. What is the most likely reason?",o:["The delete failed","A process still has the file open, so its space is not freed","df is cached","The file went to the recycle bin"],a:1,w:"Linux frees the space only when the last open handle closes. lsof +L1 shows such files."}],
 watch:"linux file permissions chmod processes ps kill beginner tutorial"},

{id:"f1c3",hat:"p",t:"The command line without fear",
 pred:"You have two terminal windows open, one on a test server and one on a production server. Before running a command that deletes data, what three checks would you do?",
 basics:`<p>A <b>shell</b> (bash, zsh, PowerShell) reads a line you type, runs it, and prints the result. Commands take <b>options</b> (<code>-l</code>, <code>--help</code>) and <b>arguments</b> (file names). The command line is faster than clicking for repeated work, it can be scripted, and it is the only interface on most servers.</p>`,
 why:`<p><b>A real case: GitLab, 31 January 2017.</b> Engineers were fighting a database replication problem late at night. One of them meant to delete the data directory on the secondary database server, but ran the command in the terminal connected to the <b>primary</b>. About 300 GB of production data was removed before he stopped it. GitLab then found that its backup methods had not been working as expected, and restored from a copy taken about six hours earlier, so roughly six hours of new projects, issues, comments and user accounts were lost. GitLab published the full postmortem and even streamed the recovery.</p>
<p>The command itself was correct. The problem was <b>where</b> it ran. The habits in this card (check the host, check the path, prefer reversible steps) exist because of incidents like this one.</p>`,
 how:`<p><b>Read the prompt.</b> <code>alex@web-01:~/app$</code> means user alex, on host web-01, in directory ~/app, as a normal user (<code>$</code>; <code>#</code> means root). Many teams colour production prompts red for this reason.</p>
<p><b>Get help without leaving the terminal:</b> <code>man ls</code> (manual), <code>ls --help</code>, <code>tldr ls</code> (short examples, if installed). PowerShell: <code>Get-Help Get-Process -Examples</code>.</p>
<p><b>Pipes and redirects</b> join small tools together: <code>|</code> sends one command's output into the next; <code>&gt;</code> writes output to a file (replacing it); <code>&gt;&gt;</code> appends; <code>2&gt;</code> redirects errors. Example: <code>grep ERROR app.log | wc -l</code> counts error lines.</p>
<p><b>Habits that prevent disasters:</b></p>
<table><tbody>
<tr><td>Before deleting</td><td>Run <code>hostname</code> and <code>pwd</code>. Run <code>ls</code> with the same pattern first to see what would match.</td></tr>
<tr><td>Prefer reversible</td><td>Move to a trash or backup directory (<code>mv</code>) instead of <code>rm</code> when unsure.</td></tr>
<tr><td>Ask first</td><td>Use <code>rm -i</code> or <code>cp -i</code> to confirm each file.</td></tr>
<tr><td>Tab completion</td><td>Press Tab to complete paths. It prevents typos and proves the path exists.</td></tr>
<tr><td>History</td><td>Up arrow and Ctrl+R search old commands; read them before pressing Enter.</td></tr>
</tbody></table>
<p><b>Remote machines:</b> <code>ssh user@host</code> opens a shell on another computer; <code>scp</code> or <code>rsync</code> copies files. Everything you type then runs <b>there</b>.</p>`,
 code:[{t:"Finding things: the daily toolkit",src:`find ~ -name "*.log" -mtime -1        # .log files changed in the last day
find / -xdev -size +500M 2>/dev/null  # files bigger than 500 MB on this disk
du -sh /var/log/* | sort -h | tail    # which directories are biggest
grep -rn "timeout" /etc/ssh/          # search inside files, show line numbers
head -20 file.txt; tail -f app.log    # start of a file; follow a log live (Ctrl+C stops)
less /var/log/syslog                  # page through (/ searches, q quits)
history | tail -20                    # what did I run?`,note:"<code>2&gt;/dev/null</code> throws away 'permission denied' noise. <code>-xdev</code> stays on one disk."},
 {t:"A safe delete, step by step",src:`hostname; pwd                 # 1. right machine, right directory?
ls -l old-reports/*.csv       # 2. see exactly what the pattern matches
mkdir -p ~/trash
mv old-reports/*.csv ~/trash/ # 3. reversible first
# a week later, when nothing broke:
rm -r ~/trash/*`,note:"The same pattern goes to <code>ls</code> first and to <code>mv</code> second, so you delete exactly what you looked at."}],
 breaks:[
 ["'command not found'","Program not installed, or not in PATH, or a typo","<code>which NAME</code>, <code>echo $PATH</code>. Install it (<code>apt install</code>) or call it by full path"],
 ["Terminal seems frozen","A program is waiting for input, or running long","Ctrl+C stops it; if you pressed Ctrl+S, press Ctrl+Q to unfreeze output"],
 ["Output went into a file and overwrote it","Used <code>&gt;</code> instead of <code>&gt;&gt;</code>","Restore from backup or version control. Add <code>set -o noclobber</code> to make bash refuse to overwrite"],
 ["Command did something on the wrong server","Several terminals, no host check","Prevention: check <code>hostname</code>, colour production prompts, close terminals you are not using"],
 ["Pattern matched more than expected","Wildcard (<code>*</code>) or a space in a file name","Run <code>ls</code> with the pattern first; quote names with spaces: <code>\"my file.txt\"</code>"]],
 prod:`<p>Teams reduce shell risk with process, not just care: production access through named accounts and logged sessions, change requests for destructive work, a second person watching during risky commands, and scripts that are reviewed and tested instead of typed live. After the 2017 outage GitLab wrote about improving backup monitoring and testing restores regularly.</p>
<p>You will still type commands on live systems. The habits above (prompt, <code>hostname</code>, <code>ls</code> before <code>rm</code>) are what professionals do every time, and interviewers notice them.</p>`,
 apply:`<p>Without a mouse for 30 minutes: create a directory tree with 20 files (use <code>touch file{1..20}.txt</code>), find the five largest files under your home directory, count how many lines in a log contain "error" (any case), and safely "delete" all files matching one pattern using the ls-then-mv method. Paste the commands you used.</p>`,
 quiz:[{q:"Your prompt shows root@db-prod-1:/var/lib/postgresql#. What should you notice?",o:["Nothing special","You are root, on a production database host, in its data area: be very careful","You are on your laptop","You are in your home directory"],a:1,w:"The prompt tells you who, where and in which directory. # means root."},
  {q:"What does grep ERROR app.log | wc -l do?",o:["Deletes error lines","Counts lines containing ERROR","Writes errors to a file","Shows the first error"],a:1,w:"grep selects matching lines; the pipe sends them to wc -l, which counts lines."},
  {q:"Before rm -r build/*, what is the best safety check?",o:["Run it twice","Run ls build/* and hostname/pwd first","Add sudo","Use -f"],a:1,w:"Seeing exactly what the pattern matches, on the machine and directory you expect, prevents the GitLab-style mistake."}],
 watch:"linux command line basics for beginners navigation pipes grep find"},

{id:"f1c4",hat:"p",t:"How the internet works: from URL to page",
 pred:"You type example.com in a browser and press Enter. List every step you can think of before the page appears, in order.",
 basics:`<p>Every device on a network has an <b>IP address</b> (like <code>93.184.215.14</code>). <b>DNS</b> turns names (example.com) into IP addresses, like a phone book. <b>TCP</b> gives a reliable connection between two programs, identified by IP address and <b>port</b> (443 for HTTPS). <b>HTTP</b> is the language the browser and web server speak over that connection; <b>TLS</b> encrypts it (the S in HTTPS).</p>`,
 why:`<p><b>A real case: Facebook, Instagram and WhatsApp, 4 October 2021.</b> All three disappeared for about six hours. Meta's own write-up says a command issued during routine maintenance, meant to check backbone capacity, accidentally disconnected Meta's data centres from each other, and an audit tool that should have stopped it had a bug. Meta's DNS servers are built to stop advertising their routes (BGP) when they cannot reach the data centres, so the rest of the internet could no longer even find facebook.com. DNS lookups failed worldwide, and recovery was slowed because engineers' own tools ran on the same network.</p>
<p>One outage touches every layer in this card: routing (BGP), DNS, and the applications on top. Knowing the steps from URL to page tells you which layer a fault is in.</p>`,
 how:`<p><b>From URL to page</b>, simplified:</p>
<table><tbody>
<tr><td><b>1. DNS</b></td><td>The browser asks a resolver (often your router or ISP, or 1.1.1.1 or 8.8.8.8) for example.com's IP. The resolver asks the root servers, then the .com servers, then example.com's own name servers, and caches the answer for its TTL (for example 300 seconds).</td></tr>
<tr><td><b>2. Route</b></td><td>Your PC sees the IP is not on its local network and sends packets to the default gateway (your router). Routers across the internet pass them along, choosing paths with BGP between networks.</td></tr>
<tr><td><b>3. TCP</b></td><td>Three-way handshake to port 443: SYN, SYN-ACK, ACK. One round trip, often 10 to 200 ms depending on distance.</td></tr>
<tr><td><b>4. TLS</b></td><td>The server proves who it is with a certificate; both sides agree on keys. Another round trip with TLS 1.3.</td></tr>
<tr><td><b>5. HTTP</b></td><td>The browser sends <code>GET / HTTP/1.1</code> with a Host header; the server replies <code>200 OK</code> and the HTML.</td></tr>
<tr><td><b>6. More requests</b></td><td>The HTML names images, CSS and scripts; the browser fetches each (reusing connections).</td></tr>
</tbody></table>
<p><b>Addresses you will meet:</b> <code>127.0.0.1</code> is "this machine" (loopback). <code>192.168.x.x</code>, <code>10.x.x.x</code> and <code>172.16-31.x.x</code> are private ranges used inside homes and offices; your router translates them to one public address (NAT). IPv6 addresses look like <code>2606:4700::1111</code>.</p>
<p><b>Status codes:</b> 2xx success, 3xx redirect, 4xx your request was wrong (404 not found, 403 forbidden), 5xx the server failed (500 error, 502/503/504 a proxy could not get a good answer from the app behind it).</p>`,
 code:[{t:"Watch each step happen",src:`ip -br addr                     # my IP addresses (Windows: ipconfig)
ip route | grep default         # my default gateway
getent hosts example.com        # DNS: name to IP using the system resolver
dig +short example.com          # the same, asking DNS directly (package dnsutils)
ping -c 3 example.com           # is it reachable, how long is a round trip?
tracepath -n example.com        # routers along the path (Windows: tracert)
curl -v https://example.com -o /dev/null   # DNS, TCP connect, TLS, HTTP, all shown`,note:"In the <code>curl -v</code> output, find the lines for 'Connected to', the TLS handshake, the request line starting with &gt;, and the status line starting with &lt;."},
 {t:"Time each phase of one request",src:`curl -s -o /dev/null -w "dns %{time_namelookup}s  connect %{time_connect}s  tls %{time_appconnect}s  first byte %{time_starttransfer}s  total %{time_total}s\\n" https://example.com`,note:"Each number is cumulative from the start. A large DNS time points at the resolver; a large gap before first byte points at the server."}],
 breaks:[
 ["'Server not found' / 'DNS_PROBE_FINISHED_NXDOMAIN'","DNS failed: typo, resolver down, or the domain really does not exist","<code>getent hosts NAME</code> fails; try <code>dig @1.1.1.1 NAME</code>. If that works, your resolver is the problem"],
 ["'Connection timed out'","Packets get no answer: firewall drop, wrong route, server down","<code>ping</code> and <code>tracepath</code> to see where it stops; compare with another network (phone hotspot)"],
 ["'Connection refused'","The host answered but nothing listens on that port","Right host, wrong port, or the service is stopped. Check the port and the service"],
 ["Certificate warning","Wrong time on your PC, expired certificate, or interception","Check your clock first; <code>curl -v</code> shows the certificate dates and name"],
 ["502 or 504 from a website","A proxy or load balancer could not get an answer from the app behind it","The site's problem, not yours, if other sites work. Report it with the time and URL"]],
 prod:`<p>Real websites put several layers in this path: a CDN (Cloudflare, Akamai, CloudFront) close to users, a load balancer, then many application servers and a database. Each adds a place where a request can fail, and each writes logs. When users say "the site is down", teams check the same steps in order: does DNS resolve, does TCP connect, does TLS succeed, what status code comes back, and from where.</p>
<p>Large companies run DNS on several providers or networks so one failure cannot make them unfindable, and keep emergency access paths that do not depend on the production network, a lesson many took from the 2021 outage.</p>`,
 apply:`<p>Run the timing command against three sites: one near you, one far away (for example a site hosted in another continent), and one you use at work. Write a table of DNS, connect, TLS and first-byte times and explain the biggest difference. Then draw the path from your browser to one site, naming each device you know of.</p>`,
 quiz:[{q:"ping 1.1.1.1 works, but every website fails with 'server not found'. Which step is failing?",o:["TCP","DNS","HTTP","The cable"],a:1,w:"Reaching an IP proves routing works. 'Server not found' means names are not turning into addresses."},
  {q:"A site returns 503. Whose problem is it, most likely?",o:["Your browser","The website's servers","Your DNS","Your Wi-Fi"],a:1,w:"5xx codes mean the server side failed. Your request reached them and got an answer."},
  {q:"Why can a DNS failure make a big company completely unreachable, even if its servers are running?",o:["DNS encrypts traffic","Without DNS, browsers cannot find the IP addresses to connect to","DNS stores the web pages","DNS is the firewall"],a:1,w:"Clients need the name-to-IP answer first. In 2021 Meta's DNS routes were withdrawn, so nobody could look up its names."}],
 watch:"what happens when you type a url in the browser dns tcp http explained"}
],
lab:{t:"Zero lab: find your way around a Linux box and its network",where:"~/pitstop-labs/core/f1",
 pred:"Before starting: a process on the lab box is using a full CPU core and one directory is filling the disk. Which two commands will you run first to find each?",
 setupNote:`<p>The lab runs on Docker Compose (8 GB RAM, about 2 GB disk). It starts three containers on a private Docker network: <b>box</b> (an Ubuntu 24.04 shell you work in, user <code>learner</code> with sudo, with planted files, a runaway CPU process named <code>spinner</code>, and a directory filling up with logs), <b>web</b> (an nginx web server reachable from box as <code>web.lab</code> on port 80, plus one page on a second port), and <b>dns</b> (a small dnsmasq server that box uses as its resolver, serving the <code>.lab</code> names). Nothing leaves your machine. <code>./down.sh</code> removes everything.</p>`,
 setup:`cd ~/pitstop-labs/core/f1 && ./up.sh
# then open a shell inside the lab box:
docker compose exec box bash`,
 steps:[
 {s:"Orientation: inside box, find out who you are, which host you are on, the CPU count, total RAM, disk use of /, and how long the box has been up. Write them in ~/answers/machine.txt, one per line.",ok:"machine.txt has six lines and each value matches the box.",h:["<code>id</code>, <code>hostname</code>, <code>nproc</code>, <code>free -h</code>, <code>df -h /</code>, <code>uptime</code>.","Container uptime is the uptime of the host kernel: note that in your answer."]},
 {s:"Files: somewhere under /srv/data is a file named invoice-*.csv that is world-readable but should be readable only by its owner. Find it, fix its permissions to 600, and note its full path in ~/answers/files.txt.",ok:"The file has mode 600 and its path is in files.txt.",h:["<code>find /srv/data -name 'invoice-*.csv' -perm -o=r</code>","<code>stat -c '%a %n' FILE</code> shows the numeric mode."]},
 {s:"Processes: find the process using the most CPU, record its name, PID and owner, and stop it politely. Confirm it is gone.",ok:"spinner is no longer running; processes.txt names it with the PID you saw.",h:["<code>ps aux --sort=-%cpu | head</code> or <code>top</code>.","<code>kill PID</code>, then <code>pgrep -a spinner</code> returns nothing."]},
 {s:"Disk: one directory under /var/log is filling the disk. Find which, find the largest file in it, and free the space safely (move it to /tmp/old-logs first, then truncate the live file with : > FILE).",ok:"df -h / shows the space recovered; disk.txt names the directory and file.",h:["<code>sudo du -sh /var/log/* | sort -h | tail -3</code>","If the space does not come back after deleting, a process holds the file open: <code>sudo lsof +L1</code>."]},
 {s:"Network: from box, find your own IP, your default gateway and your DNS server. Resolve web.lab, fetch its home page with curl -v, and time the request phases. Then find the second port web listens on and fetch the page there.",ok:"network.txt has your IP, gateway, resolver, web.lab's IP, the HTTP status line, and the second port's page title. Run ./check.sh on the host and every step shows PASS.",h:["<code>ip -br addr</code>, <code>ip route</code>, <code>cat /etc/resolv.conf</code>.","<code>getent hosts web.lab</code>, then <code>curl -v http://web.lab/</code>.","Try <code>nc -zv web.lab 1-10000 2&gt;&amp;1 | grep succeeded</code> to find open ports on your own lab host (only ever scan machines you own)."]}
 ],
 accept:["All five answer files in ~/answers inside box, and ./check.sh shows PASS for each step.","A one-page cheat sheet in your own words: ten commands you used, each with one line on when to use it.","A drawing of the lab: three containers, their IPs, and the path of your curl request including the DNS lookup."],
 stretch:"Do the same five tasks on a Windows machine you own using PowerShell only (Get-Process, Stop-Process, Get-ChildItem -Recurse, Resolve-DnsName, Test-NetConnection, Invoke-WebRequest), and write the PowerShell equivalent next to each Linux command on your cheat sheet.",
 done:"Paste the output of ./check.sh and your cheat sheet."},
boss:["Explain, without notes, what happens from pressing the power button to seeing a login screen, naming the firmware, boot loader, kernel and first process.","Read this permission string and say who can do what: drwxr-x---. Then explain why running a service as root to fix 'Permission denied' is a poor choice.","Walk through every step from typing example.com to seeing the page, and for three of the steps name an error a user would see if that step failed."]
});
