/* Lap: IT support and the helpdesk (f2). Shared foundation, CompTIA A+ level. Rich format. */
window.PIT_NEW=window.PIT_NEW||[];
window.PIT_NEW.push({
id:"f2",track:"core",name:"IT support and the helpdesk",
goal:"Diagnose PC hardware, repair or reinstall an operating system without losing data, fix the everyday account, printer and peripheral tickets, and handle a user and a ticket calmly and safely.",
res:[["CompTIA A+ exam objectives (Core 1 and Core 2)","https://www.comptia.org/certifications/a"],["Microsoft Learn: Windows Recovery Environment (WinRE)","https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/windows-recovery-environment--windows-re--technical-reference"],["Microsoft: CrowdStrike issue impacting Windows endpoints (July 2024)","https://support.microsoft.com/en-us/topic/kb5042421-crowdstrike-issue-impacting-windows-endpoints-causing-an-0x50-or-0x7e-error-message-on-a-blue-screen-b1c700e0-7317-4e95-aeee-5d67dd35b92f"],["Microsoft: Windows Print Spooler remote code execution (CVE-2021-34527)","https://msrc.microsoft.com/update-guide/vulnerability/CVE-2021-34527"],["CUPS documentation (Linux and macOS printing)","https://www.cups.org/documentation.html"],["Arch Wiki: S.M.A.R.T. disk health","https://wiki.archlinux.org/title/S.M.A.R.T."],["Professor Messer: free CompTIA A+ training videos","https://www.professormesser.com/free-a-plus-training/"]],
work:"With your IT team's permission, shadow the helpdesk for one hour, or read ten closed tickets (with personal data hidden). For each, note the category, how long it took, and what the first useful question was. If you raise tickets yourself, rewrite your next one using the ticket template from card 4.",
cards:[
{id:"f2c1",hat:"p",t:"PC hardware and how to diagnose it",
 pred:"A desktop powers on, the fans spin, but the screen stays black and it beeps three times. What are your first three checks, in order, and why that order?",
 basics:`<p>A PC is a <b>motherboard</b> that connects a <b>CPU</b>, <b>RAM</b> sticks, <b>storage</b> (SSD or hard disk), a <b>power supply</b> (PSU), a <b>graphics</b> output (built into the CPU or a separate card) and ports (USB, network, audio). When it starts, the firmware runs <b>POST</b> (power-on self-test). If a part fails POST, the board signals with beeps or a coloured light, before any operating system loads.</p>`,
 why:`<p><b>A generic scenario</b> (not a specific incident), typical of a first-line support week: a user's desktop "will not turn on" after an office move. A rushed technician orders a new motherboard. A careful one notices the PC powers on and beeps, which proves the PSU and board are alive, looks up the beep pattern (a memory error on that board), reseats the RAM stick that was knocked loose in transit, and closes the ticket in ten minutes at no cost.</p>
<p>Hardware diagnosis is mostly about <b>ruling things out in cheap order</b>: power before parts, reseat before replace, swap with a known-good part before ordering. The same habit drives the troubleshooting lap later in this foundation.</p>`,
 how:`<p><b>No power at all</b> (no fans, no lights): wall socket and power strip, PSU switch on the back, the power cable, the front-panel button cable. A PSU tester or a known-good PSU settles it.</p>
<p><b>Power but no picture</b>: monitor on the right input, cable in the graphics card (not the motherboard port) if one is fitted, then POST signals. Beep codes and debug LEDs differ by firmware maker; look them up for that exact board. Common meanings: memory, graphics, CPU. First action for memory: reseat, then test one stick at a time.</p>
<p><b>Boots but unstable</b> (random crashes, freezes):</p>
<table><tbody>
<tr><td>Memory</td><td>Run MemTest86+ (Linux, from a USB stick) or Windows Memory Diagnostic. Any error means replace that stick.</td></tr>
<tr><td>Heat</td><td>CPU near or above 90 to 100 C under load points to dust, a dried thermal paste or a failed fan. Check with <code>sensors</code> or the vendor tool.</td></tr>
<tr><td>Disk</td><td>S.M.A.R.T. counters: reallocated or pending sectors, media errors, a falling "percentage used" spare on NVMe. <code>smartctl</code> reads them.</td></tr>
<tr><td>Power</td><td>A weak PSU fails under load (games, compiles). Swap with a known-good one.</td></tr>
</tbody></table>
<p><b>Safety and care</b>: switch off and unplug before opening; touch bare metal or wear an anti-static strap before handling parts; never open a PSU (its capacitors can hold a dangerous charge); back up data before any disk work.</p>
<p><b>Inventory</b>: support work starts with knowing what you are looking at: model, serial number, CPU, RAM, disk, firmware version and warranty status.</p>`,
 code:[{t:"Hardware inventory and health (Linux)",src:`sudo dmidecode -t system | grep -E "Manufacturer|Product|Serial"   # make, model, serial
sudo dmidecode -t memory | grep -E "Size|Speed|Locator" | grep -v "No Module"
lscpu | grep -E "Model name|^CPU\\(s\\)"
lsblk -o NAME,SIZE,MODEL,ROTA      # ROTA 1 = spinning disk, 0 = SSD
sudo smartctl -H -A /dev/sda       # health verdict and attributes (smartmontools)
sudo smartctl -a /dev/nvme0        # NVMe health log
sensors                            # temperatures and fan speeds (lm-sensors)
journalctl -k -b -p err --no-pager # kernel errors this boot (disk, memory, USB)`,note:"For SATA disks, watch Reallocated_Sector_Ct and Current_Pending_Sector. Any rising non-zero value means plan a replacement and back up now."},
 {t:"The same on Windows (PowerShell, read-only)",src:`Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer, Model, TotalPhysicalMemory
Get-CimInstance Win32_BIOS | Select-Object SerialNumber, SMBIOSBIOSVersion
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, HealthStatus, Size
Get-PhysicalDisk | Get-StorageReliabilityCounter | Select-Object Wear, ReadErrorsTotal, Temperature
Get-WinEvent -FilterHashtable @{LogName="System"; Level=1,2} -MaxEvents 20 | Format-Table TimeCreated, ProviderName, Id -AutoSize`,note:"Some counters need an elevated (Run as administrator) PowerShell. msinfo32 and Device Manager show the same in a window."}],
 breaks:[
 ["Nothing happens on power button","No mains power, PSU switch off, PSU dead, front-panel cable loose","Try a known-good socket and cable, check the PSU switch; a PSU tester or swap confirms"],
 ["Fans spin, black screen, beeps","POST failure, usually RAM or graphics","Look up the beep or LED code for that board; reseat RAM; test one stick; try onboard video"],
 ["Random reboots under load","Overheating or a weak PSU","Watch temperatures under load; clean dust and fans; swap the PSU"],
 ["Very slow, clicking noise, files corrupt","Failing hard disk","<code>smartctl</code> shows reallocated or pending sectors; copy data off first (<code>ddrescue</code> for a failing disk), then replace"],
 ["USB device not detected","Bad cable or port, power draw, missing driver","Try another port and cable; <code>lsusb</code> and <code>journalctl -k</code> on Linux; Device Manager on Windows shows a warning icon"]],
 prod:`<p>In companies, hardware support is driven by an <b>asset inventory</b> (often in the ticketing or endpoint tool: Intune, Jamf, Lansweeper, GLPI, Snipe-IT) that records model, serial, user and warranty. Under warranty, the vendor replaces the part; the technician's job is a clear diagnosis that gets the replacement approved quickly.</p>
<p>Most organisations do not repair laptops at component level. They keep spare machines, swap the user onto one within an hour, and send the faulty one for repair or reimaging. The skill that matters is fast, evidence-based diagnosis and protecting the user's data.</p>`,
 apply:`<p>Build an inventory card for a computer you own: make, model, serial, firmware version, CPU, RAM sticks and slots, disks with type and health verdict, current temperatures. Use the commands for your OS. Then write which single part you would expect to fail first on that machine and what evidence you would watch for.</p>`,
 quiz:[{q:"A PC powers on with fans spinning and beeps, but shows nothing. What does that already prove?",o:["The PSU is dead","Power reaches the board and the firmware is running POST","The operating system is corrupt","The monitor is broken"],a:1,w:"Beeps come from the firmware during POST, so power and the board are working. The code points to the failing part."},
  {q:"A laptop's disk shows a rising Reallocated_Sector_Ct. What do you do first?",o:["Defragment it","Back up the user's data, then plan a replacement","Reinstall Windows","Ignore it until it fails"],a:1,w:"Reallocated sectors mean the disk is wearing out. Data first, then hardware."},
  {q:"A desktop reboots only during heavy work. Which two suspects come first?",o:["DNS and DHCP","Heat and the power supply","The keyboard and mouse","The user's password"],a:1,w:"Load raises heat and power draw. Watch temperatures, clean, and try a known-good PSU."}],
 watch:"pc troubleshooting no post beep codes ram reseat comptia a plus"},

{id:"f2c2",hat:"p",t:"Install, repair and recover an operating system",
 pred:"Thousands of company laptops show a blue screen on every boot after an automatic update. They are encrypted with BitLocker. What do you need, per laptop, to fix them by hand, and why is that hard at scale?",
 basics:`<p>An <b>operating system</b> lives on a disk divided into <b>partitions</b>. Modern PCs use <b>UEFI</b> firmware and a <b>GPT</b> partition table (older ones: BIOS and MBR). There is a small EFI system partition with the boot loader, the main OS partition, and on Windows a recovery partition with <b>WinRE</b> (the Windows Recovery Environment). <b>Disk encryption</b> (BitLocker on Windows, FileVault on macOS, LUKS on Linux) protects data if the laptop is stolen, but also means a repair needs the recovery key.</p>`,
 why:`<p><b>A real case: CrowdStrike, 19 July 2024.</b> A faulty content update for CrowdStrike's Falcon sensor, a security agent that runs inside the Windows kernel, made affected Windows machines crash with a blue screen at every boot. Microsoft estimated about 8.5 million Windows devices were affected. Airlines, hospitals, banks and broadcasters were disrupted. The published manual fix was: boot into Safe Mode or WinRE, delete the faulty channel file (matching <code>C-00000291*.sys</code>) from <code>C:\\Windows\\System32\\drivers\\CrowdStrike</code>, and reboot. On BitLocker-encrypted machines, technicians first needed each machine's 48-digit recovery key.</p>
<p>That is exactly the A+ skill set: boot into recovery, reach a command prompt, unlock an encrypted disk, change one file, and do it calmly, many times, with the recovery keys you hopefully stored somewhere reachable.</p>`,
 how:`<p><b>Windows recovery ladder</b> (least to most destructive):</p>
<table><tbody>
<tr><td><b>1. Safe Mode</b></td><td>Starts with minimal drivers. From WinRE: Troubleshoot, Advanced options, Startup Settings. Good for removing a bad driver or app.</td></tr>
<tr><td><b>2. WinRE tools</b></td><td>Startup Repair, System Restore (roll back to a restore point), Uninstall Updates, Command Prompt. WinRE appears automatically after two or three failed boots.</td></tr>
<tr><td><b>3. File repair</b></td><td><code>sfc /scannow</code> and <code>DISM /Online /Cleanup-Image /RestoreHealth</code> repair damaged system files; <code>chkdsk C: /f</code> fixes file-system errors.</td></tr>
<tr><td><b>4. Reset</b></td><td>"Reset this PC", keeping or removing files.</td></tr>
<tr><td><b>5. Reimage</b></td><td>Clean install from USB media or the company's deployment tool, then restore data.</td></tr>
</tbody></table>
<p><b>BitLocker</b>: the recovery key is a 48-digit number tied to a key ID shown on screen. In companies it is stored in Active Directory, Microsoft Entra ID (Intune) or a management tool; for personal devices, often in the user's Microsoft account. In WinRE, unlock with <code>manage-bde -unlock C: -RecoveryPassword KEY</code>.</p>
<p><b>Linux recovery</b>: hold Shift or Esc at boot for the GRUB menu, choose an older kernel or recovery mode; or boot a live USB, mount the disk, and fix files from there (for example a broken <code>/etc/fstab</code>).</p>
<p><b>Before any reinstall</b>: confirm the backup, record licence and product keys, export browser bookmarks and app settings, and note installed software. A reinstall that loses the user's files is a worse incident than the original fault.</p>`,
 code:[{t:"Windows: check and repair from an elevated prompt",src:`sfc /scannow                                   # verify and repair system files
DISM /Online /Cleanup-Image /RestoreHealth     # repair the component store, then rerun sfc
chkdsk C: /scan                                # online file-system scan
manage-bde -status                             # is BitLocker on? which volumes?
manage-bde -protectors -get C:                 # shows the recovery key ID (needs admin)
reagentc /info                                 # is WinRE enabled, and where is it?
bcdedit /enum                                  # boot configuration entries
wevtutil qe System /q:"*[System[(EventID=41)]]" /c:5 /f:text   # unexpected shutdowns (Kernel-Power 41)`,note:"Run these in an elevated Command Prompt or PowerShell. In WinRE the system drive letter may not be C: there: check with <code>diskpart</code> then <code>list volume</code>."},
 {t:"Linux: rescue a system that will not boot",src:`# from a live USB session:
lsblk -f                                   # find the root partition (and LUKS containers)
sudo cryptsetup open /dev/nvme0n1p3 root   # unlock if encrypted (asks for the passphrase)
sudo mount /dev/mapper/root /mnt           # or: sudo mount /dev/nvme0n1p2 /mnt
sudo nano /mnt/etc/fstab                   # fix a bad mount line, for example
for d in dev proc sys; do sudo mount --bind /$d /mnt/$d; done
sudo chroot /mnt                           # now commands run inside the installed system
update-grub                                # rebuild the boot menu (Debian/Ubuntu)
exit; sudo umount -R /mnt`,note:"A bad line in /etc/fstab is one of the most common reasons a Linux system drops to an emergency shell. Adding <code>nofail</code> to non-essential mounts prevents it."}],
 breaks:[
 ["Blue screen on every boot after an update or new driver","Faulty driver or kernel-mode software","WinRE: Safe Mode, then uninstall the driver or update; the stop code and the minidump in C:\\Windows\\Minidump name the culprit"],
 ["BitLocker recovery screen appears unexpectedly","Firmware update, TPM change, boot order or hardware change","Get the key by its key ID from AD, Entra ID or the user's account; after unlocking, suspend and resume protection around firmware updates"],
 ["'No bootable device'","Boot order changed, disk failed, or EFI partition damaged","Check the firmware boot order and that the disk appears; <code>bcdboot C:\\Windows</code> from WinRE rebuilds the boot files"],
 ["Linux drops to emergency mode","Bad /etc/fstab line or a missing disk","The console names the failed mount; fix fstab, add <code>nofail</code> for optional disks"],
 ["Windows very slow after an upgrade","Driver issues, indexing, or disk near full","Task Manager disk and CPU columns; Device Manager for warning icons; free space and update drivers from the vendor"]],
 prod:`<p>Companies avoid hand repairs by managing machines centrally: Intune or Configuration Manager for Windows, Jamf for Macs, and imaging tools to rebuild a laptop in under an hour. Recovery keys are escrowed automatically, and staged rollouts of updates (a small ring first, then everyone) limit how many machines one bad update can hit.</p>
<p>After July 2024, many teams reviewed whether they could still reach recovery keys when servers and identity systems were down too, and whether their own updates went out in stages. Microsoft also published a USB recovery tool for the CrowdStrike issue, which shows the trade-off: automating a fix still needed someone to touch each machine.</p>`,
 apply:`<p>On a virtual machine (VirtualBox, Hyper-V or the lab's VM), install an OS from an ISO, take a snapshot, then break it on purpose: delete the boot entry or add a bad line to /etc/fstab. Recover it using only recovery tools, not the snapshot. Write the steps you took and how long it took.</p>`,
 quiz:[{q:"After an update, a laptop blue-screens at every boot. Which step comes first?",o:["Reinstall Windows","Boot into WinRE and use Safe Mode or Uninstall Updates","Replace the disk","Reset the user's password"],a:1,w:"Use the least destructive fix first. Safe Mode or removing the update keeps the user's data and setup."},
  {q:"A laptop shows the BitLocker recovery screen. Where does a company technician usually find the key?",o:["On a sticker under the laptop","In Active Directory, Entra ID or the device management tool, looked up by key ID","The user's Wi-Fi password","It cannot be recovered"],a:1,w:"Managed devices escrow the key to the directory or management tool. The key ID on screen identifies which key."},
  {q:"Why did the July 2024 CrowdStrike fix take days for many companies?",o:["The fix needed new hardware","Each machine needed someone to boot it into recovery, often with a BitLocker key","Microsoft had to release Windows 12","DNS was down"],a:1,w:"Machines crashed before they could receive a remote fix, so many needed hands-on recovery, one by one."}],
 watch:"windows recovery environment safe mode bitlocker recovery key sfc dism"},

{id:"f2c3",hat:"p",t:"Accounts, printers and peripherals: the everyday tickets",
 pred:"A user says 'I cannot print'. Write the first four questions or checks you would make before touching any settings.",
 basics:`<p>Most helpdesk tickets are not exotic. They are: "I am locked out", "I cannot reach the shared drive", "the printer is not working", "my headset or second screen does not work". In a company, accounts usually live in a <b>directory</b> (Active Directory or Microsoft Entra ID), files in <b>shares</b> mapped as drive letters, and printers behind a <b>print server</b> or on the network directly.</p>`,
 why:`<p><b>A real case: PrintNightmare (CVE-2021-34527), July 2021.</b> Microsoft disclosed a remote code execution flaw in the Windows Print Spooler service, the background service that queues print jobs and installs printer drivers, and runs with SYSTEM privileges. Exploit code was public before a full patch was ready. Microsoft's workarounds were to disable the Print Spooler or block inbound remote printing until patched, and it later tightened who may install printer drivers. Long-standing advice is to keep the spooler off on servers that do not print, such as domain controllers.</p>
<p>The lesson for support staff: the "boring" printer service is privileged software. Restarting the spooler fixes many stuck queues, but letting any user install any driver is a security decision, not just a convenience.</p>`,
 how:`<p><b>Accounts</b>: a lockout usually follows several wrong passwords (a common policy is 5 to 10 attempts). Frequent repeat lockouts often come from an old password saved on a phone or mapped drive. Before any reset, <b>verify identity</b> by your organisation's process (call back on a number from the directory, a manager confirmation, or a self-service portal), never by "the caller sounds right".</p>
<p><b>Shares and mapped drives</b>: <code>\\\\server\\share</code> mapped as <code>S:</code>. "Cannot reach S:" walks the usual stack: is the user on the network or VPN, does the name resolve, does the user still have permission (group membership), is the saved credential stale.</p>
<p><b>Printing</b>, in order:</p>
<table><tbody>
<tr><td>1. Scope</td><td>One user or everyone? One printer or all? Everyone and one printer points at the printer.</td></tr>
<tr><td>2. Printer itself</td><td>Powered, online, paper, toner, error on its panel, reachable (<code>ping</code> its IP).</td></tr>
<tr><td>3. Queue</td><td>A stuck job blocks everything behind it. Clear the job; restart the spooler (Windows) or <code>cupsd</code> (Linux/macOS).</td></tr>
<tr><td>4. Driver and port</td><td>Correct driver for that model, correct IP or hostname in the port. A DHCP printer that changed address breaks every client: give printers fixed addresses or reservations.</td></tr>
</tbody></table>
<p><b>Peripherals</b>: monitors (cable, input, display settings, dock firmware), USB devices (port, power, driver), audio (default device in sound settings, app's own device setting), Bluetooth (re-pair). Device Manager on Windows and <code>lsusb</code> or <code>journalctl -k</code> on Linux show whether the OS sees the device at all.</p>`,
 code:[{t:"Windows: accounts, shares and printing (PowerShell)",src:`whoami /groups                                  # which groups is this user in?
net user USERNAME /domain                       # account status, lockout, password expiry (domain)
Get-ADUser USERNAME -Properties LockedOut, PasswordLastSet, LastBadPasswordAttempt   # RSAT module
Unlock-ADAccount USERNAME                        # after identity is verified
Get-SmbMapping; Test-NetConnection fileserver -Port 445
Get-Printer | Select-Object Name, PortName, DriverName, PrinterStatus
Get-PrintJob -PrinterName "Office-2F"           # what is stuck in the queue?
Restart-Service Spooler                          # clears many stuck queues
Get-Service Spooler | Select-Object Status, StartType`,note:"Unlocking or resetting is a privileged action: do it only through your team's process and after identity checks."},
 {t:"Linux and macOS: CUPS printing",src:`lpstat -p -d            # printers, their state, and the default
lpstat -o               # queued jobs
cancel -a PRINTERNAME   # clear the queue
lp -d PRINTERNAME /etc/hostname     # send a test page
sudo systemctl restart cups
sudo tail -50 /var/log/cups/error_log
# the CUPS web console on the same machine: http://localhost:631`,note:"<code>cupsenable PRINTERNAME</code> re-enables a printer CUPS paused after errors, a common cause of 'jobs sit forever'."}],
 breaks:[
 ["User locked out again every morning","An old password saved on a phone, laptop or mapped drive retrying","Domain controller event 4740 names the source computer; remove the stale credential there"],
 ["All jobs stuck in queue","One corrupt or huge job blocking the queue, or a paused printer","Cancel the top job; restart Spooler or CUPS; <code>cupsenable</code>"],
 ["Printer works for some PCs, not others","Printer changed IP (DHCP), or different drivers per PC","<code>ping</code> the old and new IP; reserve its address; deploy one driver centrally"],
 ["'Cannot reach S:' at home only","VPN not connected, or share name not resolvable off-site","Connect VPN; <code>Test-NetConnection server -Port 445</code>; check name resolution"],
 ["Second monitor black after docking","Dock firmware, cable, or display settings","Win+P to choose extend; try the cable directly; update dock firmware from the vendor"]],
 prod:`<p>Mature teams cut these tickets at the source: self-service password reset with MFA, printers deployed by policy (Group Policy or Intune) with fixed addresses, the Print Spooler disabled on servers that do not print, and standard docks and headsets so drivers are known. Knowledge-base articles for the top ten tickets let first-line staff fix most issues in one call.</p>
<p>Helpdesk password resets are a known attack path (see the next card), so organisations with good security require strong identity checks for resets and MFA changes, even when that annoys callers.</p>`,
 apply:`<p>In the lab, fix three tickets: a stuck CUPS queue, a locked-out Linux account, and a user who cannot write to a shared folder. For each, write the ticket note: what you checked, what you found, what you changed, and how you confirmed it worked.</p>`,
 quiz:[{q:"Every user on one floor cannot print to one printer; other printers work. Where do you look first?",o:["Each user's PC","The printer itself and its queue","The domain controller","The users' passwords"],a:1,w:"Many users, one printer: the common element is the printer or its queue."},
  {q:"A caller says they are the finance director, locked out, and in a hurry. What is the correct action?",o:["Reset at once because they are senior","Follow the identity verification process before any reset","Give them a colleague's account","Disable MFA for them"],a:1,w:"Urgency and seniority are classic social engineering levers. Verification applies to everyone."},
  {q:"Why was disabling the Print Spooler recommended on domain controllers in 2021?",o:["It saves disk space","The spooler runs as SYSTEM and had a remote code execution flaw, and DCs rarely need to print","Printers were obsolete","It speeds up logins"],a:1,w:"Turning off an unneeded privileged service removes the attack surface entirely."}],
 watch:"helpdesk troubleshooting printer spooler account lockout active directory"},

{id:"f2c4",hat:"p",t:"Tickets and helping a user calmly",
 pred:"A caller is angry: their laptop died an hour before a client presentation. What do you say in the first 30 seconds, and what do you write in the ticket?",
 basics:`<p>A <b>ticket</b> is the written record of one request or problem: who, what, when, how urgent, what was done. Helpdesks run in <b>tiers</b>: tier 1 takes calls and fixes common issues, tier 2 handles harder ones, tier 3 is the specialist or engineering team. A <b>service level agreement</b> (SLA) sets how fast tickets must be answered and resolved by priority.</p>`,
 why:`<p><b>A real case: MGM Resorts, September 2023.</b> MGM's systems were disrupted for days by a ransomware attack. Widely published reports, citing the attackers' own claims, say entry began with a phone call to the IT help desk by someone impersonating an employee whose details were found online, who persuaded staff to reset access. MGM later reported a significant financial impact in its filings. The details of the call come from attacker claims and press reports, so treat them as reported, not proven.</p>
<p>The point stands either way: the helpdesk is a security control. Being helpful and calm with users, and firm about verification, are both part of the same job.</p>`,
 how:`<p><b>Priority = impact x urgency.</b> Impact: one person, a team, the whole company. Urgency: can it wait, or is work stopped. A common matrix gives P1 (company-wide outage, respond in minutes) to P4 (one user, low urgency, respond in days). One VIP with a broken mouse is not a P1; a broken payroll run the day before payday may be.</p>
<p><b>The call</b>:</p>
<table><tbody>
<tr><td>1. Acknowledge</td><td>"That sounds stressful with your presentation in an hour. Let's get you working." Name the goal, not the blame.</td></tr>
<tr><td>2. Verify</td><td>Identity check by your process, before any account change.</td></tr>
<tr><td>3. Workaround first</td><td>A loaner laptop or web access to the files gets them to the meeting; the root cause can wait.</td></tr>
<tr><td>4. Ask, don't assume</td><td>When did it start, what changed, any error message (ask for a photo), who else is affected.</td></tr>
<tr><td>5. Set expectations</td><td>"I'll call you back by 2:30 with an update", and then do.</td></tr>
</tbody></table>
<p><b>A good ticket</b> lets a stranger continue without calling the user again: summary line, user and asset, impact and priority, exact symptom and error text, steps already tried with results, current state, next step and owner. Write facts, not feelings ("user is difficult" never belongs in a ticket; tickets can be read by the user and by auditors).</p>
<p><b>Escalate</b> when the fix needs rights or skills you do not have, when you pass a time box (for example 20 minutes for tier 1), or when it looks like a security incident (unexpected MFA prompts, a ransom note, a missing laptop). Escalation with a clear note is good work, not failure.</p>`,
 code:[{t:"A ticket template you can paste",src:`Summary:   Laptop LT-0423 will not boot, blue screen, user has client meeting 15:00
User:      R. Sharma, Finance, ext 4417 (identity verified: call-back to directory number)
Impact:    1 user, work stopped, time-critical  -> Priority P2
Symptom:   Blue screen at every boot since 13:40, stop code CRITICAL_PROCESS_DIED (photo attached)
Tried:     Hard power-off and restart (same); WinRE opens, Startup Repair failed
Workaround: Loaner LT-0517 issued 13:55, OneDrive files confirmed available
Next step: Tier 2 to collect minidump and repair or reimage LT-0423  (owner: desktop team)
Updates:   13:58 user informed; next update promised by 16:00`,note:"Every line answers a question the next person would otherwise have to ask the user."},
 {t:"Gather facts for a ticket quickly (Windows, read-only)",src:`hostname; whoami
systeminfo | findstr /B /C:"OS Name" /C:"OS Version" /C:"System Boot Time"
ipconfig /all | findstr /C:"IPv4" /C:"DNS Servers" /C:"Default Gateway"
Get-WinEvent -LogName System -MaxEvents 30 | Where-Object LevelDisplayName -eq "Error" | Format-Table TimeCreated, ProviderName, Message -Wrap`,note:"Paste results into the ticket instead of paraphrasing them. Exact error text is searchable; 'it said something about drivers' is not."}],
 breaks:[
 ["Ticket bounces between teams for days","No clear owner or vague description","Every ticket has one named owner and a next step; reassign with a note saying why"],
 ["User calls three times for updates","No expectation set, no proactive update","Promise a time for the next update and keep it, even if the update is 'still working on it'"],
 ["Same issue fixed again and again","Only the symptom was fixed","Open a problem record to find the root cause; write a knowledge-base article"],
 ["Account reset for an impersonator","Verification skipped under pressure","Follow the process for everyone; report suspicious calls to security at once"],
 ["Angry user, call goes badly","Arguing, jargon, or blame","Acknowledge, restate the goal, give a workaround and a time; escalate to a lead if abusive"]],
 prod:`<p>Real helpdesks use ticketing tools such as ServiceNow, Jira Service Management, Freshservice, Zendesk or open-source GLPI and osTicket, and follow ITIL terms: an <b>incident</b> (something broke), a <b>service request</b> (something wanted, like a new laptop), a <b>problem</b> (the underlying cause of repeated incidents) and a <b>change</b> (a planned modification). Metrics include first-contact resolution, time to resolve per priority and customer satisfaction.</p>
<p>After high-profile help-desk social engineering cases, many organisations added stricter checks for password and MFA resets: video verification, manager approval, or in-person checks for privileged accounts. Expect these rules and follow them.</p>`,
 apply:`<p>Take three problems from your own life or work (a printer, a slow laptop, a forgotten password) and write each as a ticket using the template. Then role-play one call with a friend as an upset user, or aloud, playing both sides: practise acknowledge, verify, workaround, ask, set expectations. Write down the one sentence that calmed the call most.</p>`,
 quiz:[{q:"One user's mouse is broken; separately, the whole sales team cannot log in to the CRM. Which is higher priority?",o:["The mouse, because the user called first","The CRM, because a whole team's work is stopped","They are equal","Whichever is easier"],a:1,w:"Priority is impact times urgency. A team blocked outranks one user with a workaround (a spare mouse)."},
  {q:"Which ticket note is best?",o:["User says PC broken, fixed it","Tried stuff, still bad, user annoyed","Outlook crashes on open since 09:10; safe mode works; disabled add-in X; confirmed with user 09:40","Called user"],a:2,w:"Specific symptom, time, what was tried, the change made, and confirmation. Anyone can continue from it."},
  {q:"While fixing a slow PC, you see a ransom note file on the desktop. What do you do?",o:["Delete it and continue","Disconnect from the network if your process says so and escalate to security immediately","Tell the user to ignore it","Reinstall Windows"],a:1,w:"Possible ransomware is a security incident. Contain per process and escalate; do not destroy evidence."}],
 watch:"helpdesk customer service skills ticket writing itil incident priority"}
],
lab:{t:"Helpdesk shift: work a ticket queue on a lab PC and print server",where:"~/pitstop-labs/core/f2",
 pred:"Before starting: five tickets are waiting. Which do you expect to take longest, and which would you do first if two were urgent?",
 setupNote:`<p>Core lab on Docker Compose (8 GB RAM): <b>pc1</b> (an Ubuntu "user PC" you reach with <code>docker compose exec pc1 bash</code>, with planted faults: a locked user account <code>rsharma</code>, a CUPS queue with a stuck job, a shared folder the user cannot write to, a disk near full, and a wrong DNS server), <b>printsrv</b> (a CUPS print server with a virtual PDF printer named <code>Office-2F</code>, so printed jobs appear as PDF files in <code>./output</code>), and <b>fileserver</b> (a Samba share <code>\\\\fileserver\\finance</code>). The ticket queue is a folder of text files in <code>./tickets</code>, and you answer in <code>./tickets/notes</code>. Faults are drawn at random from a pool on each <code>./up.sh</code>.</p>
<p>Optional Windows part: <code>./up.sh --windows</code> starts a Windows evaluation VM with Vagrant (needs about 16 GB RAM and 40 GB disk; evaluation licences last 90 to 180 days depending on the edition). It adds a stuck Print Spooler queue and a driver you remove from Safe Mode.</p>`,
 setup:`cd ~/pitstop-labs/core/f2 && ./up.sh
ls tickets/            # read the queue
docker compose exec pc1 bash`,
 steps:[
 {s:"Triage: read all five tickets and give each a priority (P1 to P4) with one line of reasoning based on impact and urgency. Write it to tickets/notes/triage.txt before fixing anything.",ok:"triage.txt has five priorities, each with impact and urgency stated.",h:["Ask: how many people are blocked, and is there a workaround?","A ticket from a senior person is not automatically higher priority."]},
 {s:"Ticket: 'rsharma cannot log in'. Verify identity using the method in the ticket's instructions, then find why the account is locked or expired and fix it.",ok:"rsharma can log in (check.sh tests it); your note says how identity was verified and what you changed.",h:["<code>sudo passwd -S rsharma</code>, <code>sudo chage -l rsharma</code>, <code>sudo faillock --user rsharma</code>.","<code>sudo faillock --user rsharma --reset</code> or <code>sudo chage -E -1 rsharma</code> depending on the cause."]},
 {s:"Ticket: 'Nothing prints'. Find why jobs to Office-2F are stuck, clear the queue, and print a test page that appears in ./output.",ok:"A new PDF exists in ./output and lpstat -o is empty.",h:["<code>lpstat -p -d</code> and <code>lpstat -o</code> on pc1.","A paused printer needs <code>cupsenable Office-2F</code>; a stuck job needs <code>cancel</code>.","Check which server pc1 is pointing at: <code>lpstat -v</code>."]},
 {s:"Tickets: 'cannot save to the finance share' and 'PC very slow and websites fail'. Fix both, one at a time, writing what you checked before changing anything.",ok:"rsharma can write a file to the finance share; pc1 resolves web names; disk use is below 80%.",h:["<code>id rsharma</code> versus the share's group; <code>smbclient //fileserver/finance -U rsharma</code>.","<code>cat /etc/resolv.conf</code>, <code>getent hosts fileserver</code>.","<code>df -h</code>, then <code>du -sh</code> on the biggest directories."]},
 {s:"Close out: write a final note for each ticket using the card 4 template, and a two-line handover for the next shift listing anything still open.",ok:"Five complete ticket notes and a handover. ./check.sh shows PASS for every step.",h:["Each note: symptom, what you tried, what fixed it, how you confirmed with the user.","If something could not be fixed, say who owns it next."]}
 ],
 accept:["Five ticket notes in tickets/notes that another technician could read without asking you anything, and ./check.sh passing.","A short knowledge-base article for the most common fault you met: symptom, checks, fix, prevention.","If you ran the Windows part: a note on how you reached Safe Mode and removed the driver."],
 stretch:"Install GLPI or osTicket from the lab's optional compose profile, enter your five tickets there with categories and priorities, and export a report of time to resolve per priority.",
 done:"Paste ./check.sh output, your triage list and the best ticket note you wrote."},
boss:["A PC has power and beeps but shows no picture. Explain your diagnosis order and why each step comes before the next.","Describe the Windows recovery ladder from least to most destructive, and what you must have in hand before working on a BitLocker-encrypted laptop.","A caller who says they are an executive demands an urgent MFA reset. Talk through exactly what you do and what you write in the ticket."]
});
