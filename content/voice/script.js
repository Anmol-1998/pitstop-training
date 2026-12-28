/* What the voice says in each lesson, and the captions. */
window.PIT_SAY={
"rotating": [
"This is a normal morning on an online shop, and every line in this log is one request: where it came from, what it asked for, how it went, which account, and which browser. There are a couple of failed logins, and that's fine. People mistype passwords all the time.",
"Then, at ten forty-one, failed logins jump. So you look at the IP column, hoping to find the culprit, and every single attempt comes from a different address. This is where a lot of people get stuck, because there's no one address to blame.",
"The first instinct is to block those addresses anyway. But the attacker is renting thousands of them for a few dollars, and each one you block is replaced within seconds. So you'd be busy all morning, and you'd have changed nothing.",
"So here's the trick. Stop looking at what keeps changing, and ask what stays the same. Count the failed logins by account, and suddenly it's obvious: sixteen failures, all on one account, neha thirty. The addresses change, but the target doesn't.",
"Now count the same failures by browser. Real customers use Chrome, or Safari, or Firefox, but every one of these says python-requests. That's a script, and it ties all sixteen addresses together. And notice, none of them had a session cookie, because they never opened the login page first.",
"Now take that clue and search the whole log, successes included, because this is the moment that matters. At ten fifty-two, one attempt returns three-oh-two, which means the login worked. The same address then reads the customer's saved addresses and orders. So this isn't an attack on a login any more. It's an account takeover.",
"Put it together, and you have a case. Seventeen addresses, but one actor. One target, one tool, no session cookies, and a success at ten fifty-two, followed by someone reading private data. And that's how real incident teams find the person behind it: they follow the thing that didn't rotate.",
"So what do you do, and in what order? First save the logs, because they're your evidence. Then cut off access: end neha's sessions, and force a password reset. Block the tool and protect the target, tell the customer, and then fix the real cause, with a limit per account, a second login step, and an alert. Rotating addresses only beat you if the address is the only thing you look at.",
"Now it's your turn. Level two of the log hunt is exactly this attack, in a new log. And then levels three and four take the easy clues away."
],
"login": [
"Let's follow one login, all the way through Paperly's real code. The browser sends the email and the password to slash login, and because it travels over HTTPS, nobody on the network can read it. Go's router then hands the request to the login handler.",
"Now, before it even touches the database, Paperly asks one question: has this address tried too often? It allows ten attempts in fifteen minutes, and after that you get a four twenty-nine, too many requests. Why check this first? Because it's cheap, and it protects the expensive work that comes next.",
"Next, the email is tidied up and looked up in the database. And notice the dollar-one in the query. It's a placeholder, so whatever you type is always treated as data, and never as a command, which is why SQL injection can't happen here. What comes back isn't the password. It's only a hash of it.",
"Now bcrypt compares what you typed with that hash, and it does it slowly, on purpose. A few tens of milliseconds is nothing to you, logging in once. But to an attacker who stole the database and wants to try billions of guesses, it turns hours of work into years.",
"And if something is wrong? The email might not exist, the account might be switched off, or the password might be wrong, but you always see the same message, after the same short wait of a quarter of a second. That way, nobody can use the login form to find out who has an account.",
"If it all matches, Paperly creates a session. It makes a long random token for you, but it stores only a hash of that token in the database, along with an expiry date seven days away. So even if the sessions table leaks one day, nobody can use it to log in as you.",
"The real token goes to your browser in a cookie, and the cookie carries three flags. HttpOnly means JavaScript can't read it. Secure means it only travels over HTTPS. And SameSite Lax means other websites can't get your browser to send it along with their forms, which stops most cross-site tricks.",
"From then on, every request brings the cookie back, and Paperly hashes it and looks for a session that matches and hasn't expired. That's all \"being logged in\" really means. And when you log out, that row is deleted, so a stolen cookie stops working right away.",
"Now it's your turn. Three questions, without looking. If the database leaks, what does an attacker get? What can a script in the page still do, even though it can't read the cookie? And does a failed login really always take the same time? The login lab puts you inside this code."
],
"idor": [
"Asha is logged in to a shop, and she opens her order. Look at the address: slash orders, slash one-oh-four-two. She sees her name, where she lives, and what she bought, and so far, everything is as it should be.",
"Now, what happens if she changes that two to a three? The server checks that she's logged in, and she is. So it runs the same query with the new number, and shows her Rohan's order: his name, his home address, his phone. One digit, and she's reading a stranger's private life.",
"An attacker wouldn't do that by hand, of course. They'd write a five-line loop that asks for every order from one to fifty thousand. Ten minutes later they have every customer's name, address and shopping history. And all of it comes from one missing condition.",
"A common reaction is to use long random ids that nobody can guess. And that does make the loop harder. But ids leak, in emails, in screenshots, in logs, in links people share, and once someone has one, the hole is still wide open. Hard to guess is not the same as not allowed.",
"The real fix is surprisingly small. You put the logged-in user into the query itself: give me the order with this id, and belonging to this person. For someone else's order, the database simply finds nothing, and the server answers four-oh-four. So the rule lives where the data is read, and nobody has to remember it.",
"But why four-oh-four, not found, instead of four-oh-three, forbidden? Well, think about what each one tells an attacker. Forbidden says: this order exists, it's just not yours. Not found says nothing at all.",
"And it's not only about viewing. Every route that takes an id needs the same check: cancelling an order, changing an address, downloading an invoice. Admin pages need it too, on the server, on every request, because hiding a button in the page is decoration. It isn't security.",
"Now it's your turn. Does Paperly check who owns an order, on every route that takes a number? Don't guess, and don't trust your memory. Prove it in the lab, with two users, and a test that expects four-oh-four."
],
"blast": [
"Suppose a bug lets an attacker run their own code inside Paperly. Every app has bugs, so let's plan for it. The interesting question isn't how they got in. It's what they can reach from where they landed, and that's called the blast radius.",
"In a careless setup, they can reach almost everything. The container runs as root, on a full copy of Ubuntu, with the database password baked in, and the app connects as the owner of the database. So from one bug they get a shell, they download their tools, they read every secret, and they can delete your tables.",
"So let's take that away, one step at a time. Step one: run as an ordinary user, not as root. Now they can't install anything or change system files, and breaking out to the host gets much harder. And it costs you one line in the Dockerfile.",
"Step two. Go builds a single file that needs nothing around it, so why ship an operating system at all? With a distroless or empty image there's no shell, no curl and no package manager. The attacker arrives, and there's nothing there to work with.",
"Step three: make the file system read-only, and drop the special powers that Linux gives to processes. So they can't leave a file behind to come back with, and the kernel itself says no to most of what they'd like to do.",
"Step four is in the database. The app's user can read and change rows in its own tables, and nothing more, while changes to the tables themselves run under a different user. So now, even a successful injection can't drop a table or look into another schema.",
"And step five: secrets are handed over when the app starts. They're never inside the image, and they're changed regularly, so a leak hurts for a while, and not forever. Put all five together, and the same bug gives the attacker one small process, with almost nothing useful around it.",
"Now it's your turn. Open Paperly's real Dockerfile, and its database permissions. Which of these five steps are already done? Guess first, and then go and look."
],
"pct": [
"Each of these dots is one login. The ones on the left were fast, the ones on the right were slow, and the scale is logarithmic. Most of them crowd together on the left, but look at those few, far out on the right. They're the interesting ones.",
"Now, the average is 74 milliseconds, and that sounds perfectly fine. But look at where that line actually sits. Almost no login took 74 milliseconds! A few very slow ones have dragged the average to the right, so it ends up describing nobody.",
"So let's ask a better question. If I line everyone up from fastest to slowest, who's standing in the middle? That's p50, the median, and it's 27 milliseconds. Half the logins were faster, and half were slower, so that really is your typical user.",
"And if you walk further along that line? At p95 you're at 276 milliseconds, and at p99 you're at 1104. So one login in twenty took longer than 276, and the slowest of all took 1536. Those dots are real people, staring at a spinner.",
"And that slow tail is rarely just bad luck. Something is making those requests wait: a lock in the database, a pause to clean up memory, or a queue for the CPU, because bcrypt is slow on purpose. Often your slowest users are also your best customers, the ones with the biggest carts.",
"Now watch what happens under heavier load. The median barely moves, from 27 to 33. But p99 jumps from 1104 to 2866! So if your dashboard only shows the typical request, it looks calm, exactly when your slowest users are suffering most.",
"So how do you measure this properly? You record how many requests fell into each range of times, a histogram, because those counts can be added up across servers. Percentiles can't. An average of two p99s is simply a wrong number. And whenever you quote one, say how many requests it came from, and over how long.",
"Now it's your turn. How slow will Paperly's login be at p95, with twenty people at once, if bcrypt's cost is ten? And if it's twelve? Write both numbers down first, and then measure them in the monitoring lab."
],
"ir": [
"It's two in the morning, and an alert goes off. An admin account has logged in from a country it has never logged in from, and seconds later, it gave itself a new role. What you do in the next hour decides whether this stays small, or becomes a disaster.",
"First, is it real? Maybe the admin is travelling, or someone planned a change. But if you can't rule it out within a few minutes, treat it as an incident. Pick one person to make decisions, open one channel, and start writing down what happens, and when.",
"And before you change anything at all, save the evidence: the logs, the disks, the audit tables in the database. Attackers delete logs, and so do kind, helpful engineers who restart things.",
"Now stop the damage. Disable the account, end its sessions, revoke its keys, and block whatever stays the same, because addresses rotate. You don't understand everything yet, and that's all right. Understanding can wait. The damage won't.",
"With the bleeding stopped, you can ask how big this is. When did they first appear? Which other accounts and tools are connected to them? And what did they read, or change? This is where the audit log is worth its weight in gold.",
"Then close the way in, whatever it was: a stolen password, an old library, a leaked key. Remove anything they left behind, like a new admin user. And change every secret they could have seen, not only the one you know they used.",
"Now you can recover. Restore what was damaged, bring things back, and then watch closely for the next few days, because people who found one way in will often try it again, or try the spare one they left.",
"And within a few days, sit down together and write it up, without blaming anyone. What happened, and when? What caused it, what went well, and where did you just get lucky? Then a short list of fixes, each with an owner and a date. That's how one bad night makes the whole system stronger.",
"Now it's your turn. In the checkpoint, with AI off, you'll write down that first hour, minute by minute, for a different story. Then pick a level from the log hunt, and write it up as if it had really happened."
],
"race": [
"There's one pen left in stock, and two customers press Place order in the very same millisecond. Each request runs in its own transaction, and each does the obvious thing: read the stock, check it, and write it back. So what goes wrong?",
"Well, both of them read the stock, and both see a one. In Postgres, by default, neither can see what the other hasn't finished yet. So both of them conclude, quite reasonably, that there's enough.",
"Then both write zero, both create an order, and both commit. You've just sold the same pen twice. And notice what didn't happen: nothing crashed, and no error was logged. That's what makes race conditions so dangerous. They're silent.",
"So let's try again, but this time, reading the row also locks it. That's select for update. Buyer A gets the lock, and buyer B has to wait. A writes zero and commits, and only then does B get to look, and B sees zero, and is told it's sold out. That's correct, and the price is that B had to wait.",
"There's another way, and it's rather elegant. You check and change in one single statement: reduce the stock, but only where there's enough left. If no row changed, there wasn't enough. There's no gap between reading and writing, so there's nowhere for a race to hide.",
"But locks bring a problem of their own. Say A locks the pen and then wants the notebook, while B locks the notebook and then wants the pen. Now each is waiting for the other, forever. Postgres notices, and stops one of them. The fix is simple: everybody locks in the same order, and that's why Paperly sorts by SKU first.",
"And the last race is with yourself. The network is slow, so you click again, and now the same order arrives twice. So you give each checkout its own key, and tell the database that key must be unique. The second click doesn't make a second order. It just gets the first one back.",
"Now it's your turn. In the lab, you'll send fifty checkouts at the last pen, all at once. Then you'll take the lock away, on a branch you can throw away, and watch it sell too many. But predict the numbers first."
],
"pool": [
"These ten boxes are the connections your app keeps open to its database. Every query borrows one for a few milliseconds, and then gives it back. Right now a few are busy, nobody is waiting, and the pages are fast.",
"Now an admin opens a big sales report. That query takes thirty seconds, and for all of that time it holds on to one connection. Is that a problem? Not yet. There are nine left.",
"But then it's the end of the month, and ten admins open that same report. Now all ten connections are taken, each by a slow query, for thirty seconds.",
"So what happens to everyone else? Checkout, login, product pages: they all need a connection, so they all wait, and the line grows every second. And here's the strange part. The database isn't even busy. It's at thirty percent. The bottleneck is the pool.",
"Then the waiting requests start to time out, and customers see errors. From the outside, the site is down, and yet every single part of it looks healthy. This is one of the most common outages there is, and it's baffling, unless you know to look at the pool.",
"So how do you prevent it? Give every query a time limit, so none can hold a connection forever. Give reports their own small pool, or their own copy of the database, so they can never take connections away from checkout. And put an alert on how long requests wait for one, so you see it coming.",
"Now it's your turn. In the lab, you'll find out how big Paperly's pool really is, cause this very outage on purpose, and then prove your fix, with numbers."
],
"edge": [
"Someone on their phone, at address forty-nine dot two zero five dot twelve dot eight, types in the name of your shop. And before a single line of your code runs, quite a lot has to happen. Let's walk through it.",
"First, the name has to become a number, and that's DNS. The answer gets remembered for a while, and that's why, when you change a record, some people still see the old one for a bit.",
"Then the phone and the server say hello, in three steps. That's a whole trip there and back before anyone has asked for anything, which is why it pays to keep connections open and use them again.",
"Then comes TLS. The browser says which site it wants, the proxy shows a certificate for that name, the browser checks it, and they agree on keys. From here on, nobody in between can read or change a thing.",
"Now the proxy passes the request on to your app, but it does that over a new connection, one it opens itself. So look at it from the app's side. The caller is at ten dot zero dot zero dot five. That's the proxy! Unless you tell it otherwise, every customer now seems to come from the same address.",
"And that quietly breaks anything that uses the customer's address. A limit of ten logins per address becomes ten logins for everybody together. Your audit log records the proxy, and not the person. Nothing crashes. It just stops meaning what you think it means.",
"The proxy does pass along the real address, in a header called X-Forwarded-For. But anyone can send that header, so an attacker can write whatever they like in it, and change it every time. So you trust it only when the connection really comes from your proxy, and you take the last address on the right, the one your own proxy added.",
"Now it's your turn. Put a proxy called Caddy in front of Paperly, read the function that finds the customer's address, and see what happens to the login limiter. Prove it with two clients, before you fix it."
],
"oidc": [
"When you press Sign in with some provider, a careful little dance begins. Paperly sends your browser over there with a few things: who's asking, where to come back to, two random values, and a hash of a secret that it keeps to itself. Each one of these stops a particular attack, so let's see which.",
"You log in over there, at the provider. And the nice thing is that Paperly never sees your password. All the rules about passwords and second steps are somebody else's job.",
"Now the provider sends you back, carrying a code that only lives for a moment. Could an attacker have it sent to their own site instead? That's exactly why the return address has to be registered in advance, letter for letter, with no wildcards.",
"Paperly now checks that the random state that came back is the one it sent. Why does that matter? Because otherwise, someone could trick you into finishing a login that they started. You'd be signed in to their account without noticing, and anything you saved would go to them.",
"Next, Paperly's server swaps the code for tokens, talking to the provider directly, and it sends along that secret it kept. So even if somebody stole the code on the way, it's useless to them, because they don't have the secret that goes with it.",
"Then it looks hard at the token. Is it really signed by the provider? Is it meant for Paperly, is it still valid, and does the second random value match? A perfectly genuine token that was made for some other app still has to be turned away.",
"And finally, Paperly makes its own ordinary session, a cookie with a row in the database, just like before. So the provider proves who you are, and Paperly stays in charge of its own session. That's why logging out still works instantly.",
"Now it's your turn. In the lab, you'll run an identity provider called Keycloak on your own machine, connect it to Paperly on a branch, and write tests for the three ways it should say no: a changed state, the wrong audience, and a token that has expired."
],
"deploy": [
"The simplest way to put out a new version is to stop the old one, and start the new one. But for a few seconds in between, nobody is listening, and any request that was halfway through gets cut off. If you were paying at that moment, you see an error.",
"Part of that is easy to fix. When the old version is told to stop, it can stop taking new requests, finish the ones it has, and then leave. That's called a graceful shutdown, and Paperly already does it. But if the new one isn't ready yet, there's still a gap.",
"So close the gap. Start the new version right next to the old one, and wait until it says it's ready, meaning it can really reach its database. Then you switch all the traffic over in one step, and the old one finishes up and stops. That's blue-green.",
"Canary is more careful still. You send just five percent of people to the new version, and you watch. Are there more errors than before? Is it slower? If it holds up, you go to twenty-five, then fifty, and then everybody.",
"Now say it doesn't hold up, and the errors jump to four percent. Because only a few people were on it, the damage is small, and you roll back automatically. Most of your users never knew that anything happened.",
"But there's a catch. Going back only works if the old version still understands the database. If the new release renamed or dropped a column, the old code breaks the moment it returns. So you change the database in small steps, spread over several releases: first add, then move, and only remove at the very end.",
"Now it's your turn. In the lab, you'll count how many requests fail during a plain redeploy. Then you'll build a blue-green switch, and get that number down to zero, while a load test keeps running the whole time."
],
"tether": [
"A desktop PC at home lost its network. The network chip froze, Linux tried to reset it, gave up, and disconnected it. The connection was still in the list, but nothing could get through. So how did this PC get back online?",
"It borrowed a phone. When USB tethering is switched on, the phone looks to Linux like a brand new network card. So the PC did what it does with any network: it asked for an address, and it got one, on the phone's own little network.",
"Now, for every packet, Linux looks at its table of routes and asks: which way? The default route now points to the phone. You can ask it yourself, with ip route get. And disconnecting the broken card mattered, because it took the dead route out of the running.",
"Then the phone does something clever. The PC's address means nothing outside, so the phone swaps in its own, and remembers the swap, so that replies find their way back. That's network address translation, and to everyone else, the PC is hidden behind the phone.",
"The phone passes it on over Wi-Fi to the router at home. Wi-Fi is shared, everybody talks over the same air, so it's a little slower and a little less even than a cable. But in this case, the tests showed that nothing was being lost.",
"And then the home router does the same swap all over again, with its own public address. So this traffic has been translated twice. Many internet providers add a third layer on top, and that's why hosting a server at home usually needs some kind of tunnel.",
"But there's a twist. The PC also received IPv6 addresses, and there, usually, nobody translates anything. Those addresses may be reachable straight from the internet. So don't count on being hidden. With IPv6, it's the firewall that protects your open ports.",
"Now it's your turn. Draw this path for your own machine, with every address filled in. Three commands will tell you: ip addr, ip route get, and curl ifconfig dot me. Then look at whether anything on your PC is listening on IPv6, and whether your firewall knows about it."
],
"use": [
"People say the site is slow, and the guessing begins. More servers? A cache? Restart it? Let's not guess. Let's take each resource in turn, and ask three things: how busy is it, is anything waiting, and are there errors? That's the USE method, and it often takes only minutes.",
"Start with the CPU. It's seventy percent idle, so that looks fine. But the load is twelve, on a machine with four cores. How can things be waiting, when the CPU is free? Because they're waiting for something else. So we make a note of that, and we keep going.",
"Next, memory. Only three hundred megabytes are free, and that looks alarming. But look at the column called available: nine gigabytes. Linux simply uses spare memory to remember files, and gives it back when it's needed. So memory is fine.",
"Now the disk. And here, each write takes eighty milliseconds, on a drive where you'd expect about one, and there's a long queue. That's it! Everything is standing in line for the disk, and it explains the first clue too: high load, and an idle CPU.",
"Do we stop here? No, we finish the round. The network is quiet, and nothing is being sent twice. So one crowded resource explains everything we saw. If we'd stopped at the CPU, we might have bought more servers, and it wouldn't have helped at all.",
"Now comes the real question: why is the disk so busy? It turns out that a new job updates every row of a big table, every single minute. So the fix isn't better hardware. You do the work in small batches, at a quiet time, and you add the index that was missing.",
"Now it's your turn. In the lab, you'll push the CPU, the memory and the disk, one after another, and learn which numbers move for each. Then you'll load your own app, and find its real bottleneck."
],
"f1c4": [
"You type example dot com, press Enter, and in well under a second there's a page. It feels like one thing. But several separate systems just worked together, always in the same order, and if you know that order, you can tell which one broke.",
"Computers don't connect to names. They connect to numbers. So the first step is to ask DNS: what's the address of example dot com? If that fails, no website will open by its name, even though your internet connection is perfectly fine.",
"With the address in hand, your computer opens a connection to it, on port 443. Then the two sides agree on encryption, and the server shows a certificate to prove who it is. So if you ever see a certificate error, it tells you something: you did reach a server, but it couldn't prove its name.",
"And only now does the browser actually ask for the page. The server replies with a number and some content. Two hundred means all is well. Numbers in the four hundreds mean that something was wrong with the request, and in the five hundreds, the server itself went wrong.",
"Here's that first step, all on its own. Dig asks DNS for the address: one name goes in, and one address comes out. And if nothing came out? Then you'd stop right here, and fix that, before you touched anything else.",
"Curl can put a stopwatch on every step. These times all count from the start, so you subtract to see each one. The name took twelve milliseconds, and the connection thirty more. But the first byte came at nine hundred. So the network was quick, and it was the server that took its time.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"f2c3": [
"Someone says: I can't print. Now that could be the program, the queue, the driver, the network, or the printer itself. You could try things at random. Or you could ask a few good questions, and each one can cut that list in half.",
"So here's the first. Can anyone else print to it? If nobody can, look at the printer, or the network. If everyone else can, look at this one PC. You haven't touched anything yet, and half the possible causes are gone.",
"Next, what exactly do you see? Is there an error, is the job stuck, or does nothing happen at all? And what changed lately: a new laptop, a moved desk, a new password? Write down the exact words of the error, because a summary loses the clue.",
"Then make the smallest change that fits what you know. Ask the person to print something themselves, not just a test page from your side. And when they say it works, write down the cause, so the next person can start where you finished.",
"Let's look at this PC. The first job has an error, and two more are standing behind it. Meanwhile, other people are printing on the same printer without any trouble. So the evidence points to this one queue.",
"Remove only the job that's stuck, and the other two print straight away. You could have restarted the whole service, and that would work too. But on a shared server it interrupts everybody, so you try the small change first.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"f3c1": [
"This little script tidies up old files, and it has run without a problem for a year. But one of its lines is dangerous, and it's just waiting for a day when something before it goes wrong.",
"Suppose the settings file is missing one night. Then the folder name is empty. You might expect the script to stop, but Bash doesn't. It carries on, and what was meant to be a folder is now just slash star. That's everything, at the very top of the disk.",
"So how do you protect yourself? Start with set dash e u o pipefail. The e stops when a command fails, the u stops when a variable was never set, and pipefail catches a failure in the middle of a chain. But notice what none of them catches: a variable that is set, but empty.",
"So you guard the line itself. Colon question mark tells Bash: if this is missing or empty, stop right here. Then check that the folder is where you expect it to be. And use quotes, so that a name with a space stays in one piece.",
"Here's a habit worth having. Put the word echo in front of the dangerous command, and Bash prints what it would do, without doing it. And look at what it prints. The name was empty, so the target has become the top of the whole disk.",
"And now with the guard in place. The same empty name comes in, but this time Bash prints a message and stops, and the delete line is never reached. A loud failure in the middle of the night is so much better than a silent disaster.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"f4c2": [
"Here's a real case. The network chip in a home PC froze three times in one week. Someone turned off power saving, and it didn't help. That sounds like no progress. But it is progress, because now we know one thing that it isn't.",
"So make a list of what it could be: the cable, the port, the driver, the firmware, or the chip itself. Then, for each one, ask: if this were the cause, what would I expect to see? If a guess doesn't predict anything, you have no way to test it.",
"Now, which test comes first? Pick the one that rules out the most, for the least effort. Swapping the cable takes a minute, and it separates the cable from everything else. Reinstalling the system takes hours, and tells you very little.",
"If it freezes again with the new cable, cross the cable off, and move on. But be careful with a fault that comes and goes. One quiet day proves nothing. You need to wait longer than the usual gap between two failures.",
"So before we change anything, we write down how things are. The connection runs at one hundred megabits, half duplex, on a chip that can do a thousand. And the log shows twenty-five drops. That already points to a bad link, and we haven't needed a theory yet.",
"Now we change one thing only, the cable, and run the same command. A thousand megabits, full duplex. So the cable explains the slow link. Does it also explain the freezes? We don't know that yet. That takes a week of watching, so we write that down too.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"f5c2": [
"You've been asked to run a script that deletes old data for about thirty customers. And the first problem is right there in the sentence. About? Before anything runs, you need the exact list, a second pair of eyes, and a way back.",
"A good plan answers five questions. What exactly is going to change? What could go wrong? How will you know that it worked? When do you stop? And how do you undo it?",
"That last one is where people fool themselves. A way back that you've never tried is only a hope. So restore one customer from the backup before you begin, and time it. If one takes an hour, then thirty might take more than a day.",
"Then go slowly. Do one, and check it. Then five, and then the rest. If the list turns out to be wrong, you've hurt one customer, and not thirty. And let somebody else look at that first result, because you'll see what you expect to see.",
"Now, a dry run. It prints what would be deleted, and it touches nothing. The list should have thirty names on it. It has thirty-one, and one of them is marked active. So we stop here, and nobody has been harmed.",
"The list gets corrected, and we run just the first one, and check it. It answers normally, so the next group can begin. And if it hadn't? We would have restored it and stopped, exactly as the plan says.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s1c1": [
"An attacker logs in to a company's VPN with a stolen password. A week later, all the file servers are encrypted. We tend to remember only that last step. But every step before it was a chance to notice.",
"First, they look around. Who works here, which machines are there, and who's an admin? Then they look for more power, often by stealing passwords from the first machine they reached. And they use ordinary tools for all of this, so it looks like ordinary work.",
"With an admin account, they move from machine to machine. And before encrypting anything, many groups copy the data out, so they can threaten to publish it. They go after the backups too. Think about why: backups are what lets you refuse to pay.",
"There's a shared language for this, called MITRE ATT and CK. A tactic is what they want, like getting passwords. A technique is how they got it. And because everyone uses the same names, you can compare incidents, and see which steps you would have missed.",
"Here are five lines, from five different systems, sorted by time. Take any one of them alone, and you could explain it away. But read them in order, and they tell a story: a new country, then some looking around, and then an admin on a server.",
"Now, next to each line, write down the tactic, and ask: did we get an alert? There was exactly one, and it was the last. So where would you add the next? The cheapest place is the very first line: a login from a new country, with no second step.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s2c2": [
"Five hundred failed logins, in ten minutes. Is somebody guessing one person's password? Are they trying a few passwords on everybody? Or is it just a phone that still has an old password? The number is the same in all three. The shape is not.",
"Windows writes down every failure as event 4625, and every success as 4624. So take the failures, and group them, by account and by where they came from. One account with many tries is brute force. Many accounts, with a few tries each, is a spray.",
"There's more in there. The logon type tells you how they tried. Two is at the keyboard, three is over the network, and ten is remote desktop. So if you see type ten from somewhere on the internet, your remote desktop is open to the world.",
"And each failure has a reason. One code means that the name doesn't exist, and another means that the name was right, but the password was wrong. Lots of unknown names look like somebody guessing from a list. Real names look like somebody who did their homework.",
"So let's group our five hundred. One address tried two hundred and fifty different accounts, and each of them exactly twice. That's a password spray. And the small number is deliberate, because two tries never lock an account.",
"But now comes the question that matters most. Did any of them work? Search for successes from that same address, and there's one, eleven minutes after it began. A moment ago this was noise. Now it's an incident, and that account comes first.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s3c3": [
"You threw an attacker out of a Linux server, and you changed every password. And the next morning, they're back. How? They never needed the password. Before they left, they had built themselves another door.",
"One such door is a key. Add a line to a file called authorized keys, and its owner can log in with no password at all. Changing passwords doesn't touch it. So look in that file for every user, and don't forget root.",
"Another is a timer. A scheduled job can start a program every few minutes, so you delete the program, and the job just fetches it again. That's why you look for the thing that starts it, and not only for the thing that's running.",
"They might add a user, change a start-up script, or swap out a system program. Your package tools can tell you when a file isn't what it was when it was installed. But if they had root, it's safer to build the server again than to clean it.",
"So let's list what changed in the last week, only in the places where things get started. Two entries stand out: a new service called sys update, and root's own key file. And both changed at quarter past four, exactly when the attacker was active.",
"Before you delete anything, look inside. That service runs a hidden program from the temporary folder, and starts it again, forever. Keep a copy and its hash, because that's your evidence. Then remove it, and look for the same name on all your other servers.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s4c2": [
"When one program starts another, it becomes its parent. Draw that out, and you get a tree of who started what. Why do security teams care so much about it? Because very often, the parent tells you more than the program itself.",
"On a normal desktop, Explorer starts the programs you click on, and a program called Services starts all of those svchost processes. Once you know these ordinary pairs, a strange one jumps out at you.",
"Word opening a document is normal. PowerShell is normal too, for an administrator. But Word starting PowerShell? That usually means that a document just ran some code. Neither program is bad. It's the relationship that's wrong.",
"So start from the suspicious one, and walk in both directions. Go up, and you learn how it got in. Go down, and you learn what it did. Sysmon records both for you, with a unique id for every process.",
"Here's the tree for one alert. Outlook opened a Word document. Word started PowerShell, with its window hidden. And PowerShell started a program, out of the temporary folder. Read it from top to bottom, and you've just read the whole attack.",
"And every line gives you something to do next. Who else got that email? What did the hidden command actually say? Is that program running anywhere else? So the tree isn't the answer. It's your list of questions.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s5c1": [
"A company sends all of its logs into one system, a SIEM. And still, a breach goes unnoticed for months, even though the evidence was sitting in there the whole time. How can that be? Because collecting logs is only the first of five steps.",
"First, the logs have to arrive. If an agent stopped last Tuesday, you get silence, and silence looks a lot like safety. Then each line has to be split into fields. Get the time zone wrong, and an event ends up hours away from where you're looking.",
"Next, logs are only kept for so long. If the breach began a year ago, and you keep ninety days, then the beginning is simply gone. And logs that just sit there don't raise an alarm by themselves. Somebody has to write a rule.",
"And at the end, a person has to act. If a rule fires two hundred times a day, the real one drowns. So a SIEM works when every source is watched, every rule has an owner, and every alert is worth reading.",
"So let's ask the manager which agents are connected. Two are active, and the database server is not. And nothing raised an alarm about it, because a missing log isn't an event. That's why this is the first thing to check, every day.",
"Then test the whole chain, on purpose. Fail a login on the web server, and see whether an alert shows up. It did, within seconds, so for this source, every step works. Now do the same for every source that matters.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s6c1": [
"PowerShell downloaded a file from the internet, on a developer's laptop. Is that an attack? Or is that a developer having a normal day? Triage is how you decide which, quickly, and write down why.",
"Start with the event itself, and not just the title of the alert. Which user, which command, which address, and at what time? The title is somebody's summary. The event is the evidence.",
"Now compare it with what's normal. Has this person done it before? Do the other developers do it? A command typed into a terminal at noon is one thing. The same command, started by a Word document at three in the morning, is quite another.",
"Then look a few minutes ahead. Did the file run? Did it connect to somewhere new? And then you pick one of three answers. It's a real attack. It's a false alarm. Or the rule was right, but this is allowed, and we call that benign.",
"So let's look back thirty days, for the same user and the same site. There are fourteen earlier downloads, all during working hours, and the file is a signed release of a tool everyone knows. This looks like a normal day.",
"Now take one minute, and write it down: the verdict, the evidence, and what would change your mind. If the same alert fires tomorrow, the next person begins with your answer, instead of starting from nothing.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s7c3": [
"A phishing email contains one bad address. So you block it, and the attacker moves on to the next one. But people reuse things. So that one address might lead you to others, ones they've prepared but haven't used yet.",
"How? You ask what else is connected to it. Which server did it point to? What other names point there? Which files have talked to it? Each connection is a pivot, a step from one clue to the next.",
"But careful, because not every connection means something. At a big hosting company, thousands of strangers share the same server. If an address has fifty thousand names on it, then sharing it tells you nothing at all.",
"So finish by being honest about three things: what you know, what you believe, and how sure you are. To be really confident, you want several clues that don't depend on each other. One shared address isn't enough, and you should say so.",
"Let's do it. We take the domain, look up where it used to point, and ask who else lives there. Six names come back, all registered in the same week, all looking alike. A small number, and the same timing: that's a strong connection.",
"And now it pays off. We search our own network for the new names, and one of our users visited the second one. Nobody had reported an email about it. So one reported message just led us to a victim we didn't know we had.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s8c1": [
"Someone receives a file. It has a PDF icon, and it's called invoice dot PDF. So is it a PDF? Well, the icon and the name are just labels, and the sender chose both of them. What's inside is much harder to fake.",
"Windows likes to hide the endings it knows. So a file called invoice dot PDF dot EXE shows up as invoice dot PDF. And a program can wear any icon it wants, including that one.",
"But most kinds of files begin with a few fixed bytes, a bit like a signature. A PDF starts with percent PDF. A Windows program starts with M Z. A zip starts with P K, and so do modern Word files, because on the inside, they are zips.",
"There's also a way to name the exact file, whatever it's called: its hash. You can search for that on other machines, and in threat databases. And search for the hash, don't upload the file itself, because an upload might hand private data to strangers.",
"So on a separate machine, made for this, we ask the file command to read those first bytes. The name says PDF. The content says Windows program. And there's your answer, and you never had to open it.",
"Now take its hash, and look for it everywhere else. Two more machines have it, under different names. The name changed, and the hash didn't. And that's exactly why you search by hash.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s9c1": [
"An email says that it comes from your IT helpdesk. But the From line is written by whoever sent it, just like the return address on the back of an envelope. By itself, it proves nothing.",
"So the receiving server checks three things. SPF asks: is this server allowed to send for that domain? DKIM checks a signature. And DMARC asks the important one: did either of those pass, for the same domain that you see in the From line?",
"Why does that last part matter so much? Because an attacker can own a domain, and set up SPF for it perfectly. So SPF passes! But it passes for their domain, and not for yours. That's why the match is what counts.",
"So look for the results that your own server added, near the top, because anything lower down could have been written by the sender. And remember that a look-alike name can pass all three. So read the spelling, too.",
"Here we pull out only the lines we need. From shows our own domain, and the return path is a stranger. And then the result settles it: SPF passed, for the stranger, and DMARC failed, for us. So it's a fake.",
"But if it failed, why was it delivered? Look at our own DMARC record. The policy is none, which means: just tell me about it. Moving that to quarantine, and then to reject, asks other servers to stop these. Read the reports first, though, or you might block your own mail.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s10c3": [
"In Active Directory, anyone who's signed in can ask for a ticket to any service. That isn't a bug. It's how it was designed. But part of that ticket is locked with a key, made from the password of the service account. And that's where the trouble starts.",
"An attacker collects a few of these tickets, and takes them home. Now they can guess passwords on their own computer, as fast as they like. You'll see no failed logins, and nothing gets locked. A weak password falls. A long random one doesn't.",
"So what can you see? Only the asking: event 4769, on the domain controller. One person, asking for many different services, in a short time, is strange. And so is the old RC4 encryption, written as zero x seventeen, in a modern network.",
"Noticing it is good, but making it pointless is better. Let Windows manage those accounts, with a long random password that it changes by itself. Remove the service names you no longer need, and give each account only the rights it uses.",
"Let's group those requests by user. Most people asked for a handful. But one account asked for thirty-eight, in two minutes, and every one of them with RC4. People don't work like that.",
"Now turn it around, and list your own service accounts by the age of their passwords. The oldest was set nine years ago, and it belongs to an admin. So that's the one you change today, and then you move it to a managed account.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s11c2": [
"Every minute, all night long, a computer makes a small encrypted connection to the same address, with nobody sitting at it. You can't read what it says. But listen to the rhythm. Malware often checks in on a timer, and that's called beaconing.",
"Zeek watches the network, and writes one line for each connection: who called whom, when, for how long, and how much was said. It doesn't keep the content, so months of history fit on one disk, and you can search all of it.",
"Now, people are irregular, and timers are not. So take the gaps between the connections, and ask how much they vary. If they hardly vary at all, compared with the average, then it's a machine that's calling.",
"But plenty of good things are regular too: updates, monitoring, chat apps. So what you get is a list, and not a verdict. Then you ask: do we know this address? Does anyone else here talk to it? And when did it start?",
"For every pair, we count the connections, and we measure how much the gaps vary. The one on top has five hundred and forty of them, almost perfectly even. And only one computer in the whole building talks to that address.",
"So we look up its name. It's a domain that we first saw last Tuesday, and nobody else has ever used it. That's enough. Isolate the computer, and go and find the program that's making the calls.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s12c2": [
"You write a really good detection for one SIEM. Then your company switches to another, and it's worthless. Sigma solves that. You describe what you're looking for once, in a simple text file, and a converter turns it into whatever your system understands.",
"The first part says what kind of event you need: say, a program starting on Windows. Notice that it doesn't name a tool. Whether that comes from Sysmon or from the Security log is up to your own setup.",
"The second part says what to look for. Here, the program is PowerShell, and its command contains the encoded flag. Then one line, the condition, puts the pieces together, and you can add a filter for the cases that you know are fine.",
"But PowerShell accepts short forms. Dash e, and dash e n c, both mean the same thing. So a rule that only knows one spelling is easy to walk around. Look for behaviour that's hard to change, and cover the variations.",
"So we run the converter, for a system like Elastic, and out comes a query with the right field names. Change the target, and the very same file gives you a query for a different product.",
"And now, test it, on a recorded attack, and on a normal day. It finds the attack. It also flags two normal things, and it misses the short dash e. So the rule isn't finished. You add that case, and you test it again.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s13c2": [
"The scanner has come back with nine hundred findings. Forty of them score nine or higher, and you have time for about twenty. So you sort by the score, and start at the top. That feels right. But it isn't.",
"The score tells you how bad a flaw could be. It doesn't tell you whether anybody is using it, or whether they could even reach your machine. Risk is all three together: how bad, how used, and how exposed.",
"And two free lists can help you. One is called KEV, and it names the flaws that are being used in real attacks. The other is EPSS, and it estimates how likely a flaw is to be used in the next thirty days.",
"Then ask where it lives. The same flaw is far more urgent on a server facing the internet than on a test machine in a corner. And what does the machine hold? One that's full of customer files matters more than an empty one.",
"So we join the scan with that list, and with what we know about our own machines. And now something else rises to the top: the file transfer server. If we'd sorted by score alone, it would have been below forty others.",
"And when someone says that it's fixed? Scan it again. This one now shows the new version, so you can close it, and write down how many days it was open. A closed ticket isn't proof. A clean scan is.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s14c4": [
"It's late, and a phone keeps asking: is this you? Approve, or deny. They refuse thirty times. And then, tired and confused, they tap approve, just to make it stop. The attacker had the password all along. Now they're in.",
"The trouble is that a simple button asks you to judge, with nothing to go on. So it helps if you have to type a number that's shown on the login screen. And security keys go further still, because they only work on the real site.",
"Now, what does a clever attacker do first? Within minutes, they add their own phone. So if you only reset the password, they're still in. You have to look at which sign-in methods were added after that tap.",
"So the order matters. End every session. Then reset the password. Then remove any sign-in method that the user doesn't recognise. And finally, check what the account did, including new mail rules that quietly hide or forward messages.",
"Let's look at the log. One user: thirty denials in twenty minutes, and then a success, from a country they've never used. Those denials were the warning. An alert after five of them would have come in time.",
"And what changed on the account after that? Four minutes later, a new phone was added, and the user says that it isn't theirs. If we hadn't checked, we'd have reset the password, and the attacker would still have been approving logins.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"s15c2": [
"A Linux server is talking to an attacker, right now. You want that to stop. But you also want to know what they did, and some of the ways to stop them would erase the answer.",
"Switch it off, and you lose everything in memory: what was running, what was connected, sometimes even keys. Pull the cable, and the memory stays, but now you can't get in either. A firewall rule is kinder. It cuts them off, and it leaves a door for you.",
"So what do you collect first? Whatever disappears first. Connections and running programs change every second, while files on a disk can wait. There's a name for that: the order of volatility.",
"And write down everything you do, with the time, in UTC. Because you leave marks too, and later, someone will need to tell yours from theirs. But if they're destroying data as you watch, then stop them first, and accept what you lose.",
"So these rules drop everything, except what comes from you. And notice what's missing. There's no line that keeps existing connections alive, and that's on purpose, because the attacker has one open.",
"Now save the fragile things, and save them to your own computer, not to the disk you're investigating. Then take a hash of every file. Later, that hash is how you show that nothing has changed since you collected it.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n1c2": [
"Here's an address: 172 dot 16 dot 45 dot 130, slash 27. Which network is it in, what's the broadcast address, and which ones can you use? It looks like you need pages of binary. You don't. You need one number, and it's called the block size.",
"Slash 27 means that twenty-seven of the thirty-two bits are taken by the network. That leaves five for the hosts. And two to the power of five is thirty-two. So the networks come in steps of thirty-two.",
"So let's count in thirty-twos: zero, thirty-two, sixty-four, ninety-six, one twenty-eight, one sixty. Where does our one thirty fit? Between one twenty-eight and one sixty. So the network starts at one twenty-eight.",
"And the broadcast is the last one before the next block: one fifty-nine. Everything in between is yours to use, from one twenty-nine to one fifty-eight. That's thirty addresses, because the first and the last are taken.",
"Python can check this for us, but do it by hand first, and then look. It says one twenty-eight for the network, one fifty-nine for the broadcast, and thirty hosts. All three match.",
"Now you try one. Ten dot zero dot five dot seventy-seven, slash 28. What's the block size? Sixteen. So count: sixty-four, eighty, and seventy-seven is in between. So the network is sixty-four, the broadcast is seventy-nine, and there are fourteen hosts.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n2c3": [
"In IPv6, a device can make up its own address, or it can ask a server for one. How does it know which to do? The router tells it, in one message, called a router advertisement, and it comes down to a few small flags inside.",
"The first way is called SLAAC. The router announces the front half of the address, and the laptop makes up the second half by itself. There's no server, and nobody keeps a list of who has what.",
"The second way is DHCP version 6. Now a server hands out the addresses, and keeps a record. But here's a surprise: it never tells you the default gateway. That always comes from the router.",
"So here are the flags. A says: build your own address from this. M says: get your address from the server. And O says: get only the other things from the server, such as DNS. And it's perfectly normal to end up with both kinds of address at once.",
"This command asks the router for its message, and prints it. The prefix is marked for automatic addresses, and managed says no. So the laptops here make their own. DNS is in there as well, so this network doesn't need a server at all.",
"Now look at the laptop. Its address starts with that same front half. And its default route goes to something starting with f e eighty, which is the router's local address. That looks odd the first time you see it, but in IPv6, it's completely normal.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n3c1": [
"A new PC has a gigabit network port, but it only connects at a hundred megabits. Nothing is broken enough to raise an alarm. Downloads are just a bit slow. So where would you look? Very often, it's the cable.",
"Inside that cable there are eight wires, in four pairs. A hundred megabits needs only two of those pairs, and gigabit needs all four. So if one wire breaks in a pair that wasn't being used, the slower speed still works perfectly.",
"And that one fact explains most of these cases. A broken wire, a bent pin, a badly made plug, or an old cable with only two pairs: they all stop gigabit, and leave a hundred working. And length matters too, because the limit is a hundred metres.",
"Sometimes a person did it, by setting the speed by hand. If one side is fixed, and the other is on automatic, they can end up disagreeing about who may talk, and then you get errors when it's busy. So leave both on automatic, and fix the cable.",
"Ethtool shows what the two sides agreed on. The PC offers gigabit, and so does the switch, and yet they settled on a hundred. Both ends can do it. So what's left? The thing in between.",
"We put in a cable that we know is good, and look again. A thousand! Now do one more thing: put a label on the old cable, and cut the plug off. Otherwise, somebody will put it back in the box.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n4c1": [
"A switch has just been switched on, and it knows nothing at all. Now PC A, on port one, sends something to PC B. The switch has to send it somewhere, but its table is empty. So what does it do?",
"First, it looks at who sent it. This came in on port one, and it came from A, so now it knows where A is, and it writes that down. A switch always learns from the sender, and never from the receiver.",
"But it still doesn't know where B is. So it does the only thing it can: it sends it out of every other port. That's called flooding. B answers, and everybody else ignores it.",
"And now watch, because B's answer comes in on port two. So the switch learns B as well. From here on, A and B talk through just those two ports. If it hears nothing for about five minutes, it forgets again.",
"Here, a Linux machine is playing the switch, and its table is still empty. Now, before you look, make a guess. After A pings B, how many entries will there be? One, or two?",
"Two! Because the reply is a frame as well, and the switch learned from that one too. And if you ever see one address jumping back and forth between two ports, start looking for a loop.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n5c1": [
"Someone sees a loose cable, and helpfully plugs it into the wall. But the other end was already plugged in. So now there's a loop, from the switch back to itself. And within a second, the whole floor has lost its network.",
"Why does that happen? One PC asks everybody a question, a perfectly normal broadcast. The switch copies it to every other port. One of those copies goes around the loop, and comes back, and gets copied again. And again.",
"An IP packet has a counter that makes it die eventually. An Ethernet frame has no such thing. So these copies go around forever, and new ones keep joining in, until somebody pulls the cable. That's a broadcast storm.",
"Switches can protect themselves, though. With spanning tree, they talk to each other, notice the loop, and switch one link off. It isn't wasted, it's waiting as a spare. And on ports for ordinary PCs, a guard can shut the port as soon as another switch shows up.",
"In the lab, we join two switches with two cables, and leave that protection off. Then we send one single ping. Now look at the counter, one second later: more than a hundred thousand packets. From one question.",
"Now we turn spanning tree on. One of the ports goes to blocking, and the counter goes quiet. Unplug the cable that's in use, and the spare takes over. The same two cables, and no storm.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n6c2": [
"Someone wants better Wi-Fi, so they bring in a router from home, and plug it in. The next morning, half the PCs on that floor have no internet, and the other half are fine. And of course, nobody touched the network.",
"So think about what happens when a PC starts. It calls out: can someone give me an address? The company's server answers. But now the home router answers as well. And the PC usually takes whoever is first. For half of them, that was the wrong one.",
"And the home router says: send your traffic to me. So those PCs are now sending everything to a little box that leads nowhere. And notice, an attacker could do exactly the same on purpose, and quietly read it all on the way through.",
"The fix lives in the switch. You tell it which port leads to the real server, and on every other port, it throws those answers away. People can still plug in a router. But nobody will ever hear it.",
"On one of those PCs, we look at the address and the gateway, and the address is from a range that your company doesn't use at all. That's the giveaway. And the hardware address of that gateway will tell us where to look next.",
"We ask the switch: where is this address? Port fourteen. Now we turn on the protection, and trust only the port that leads to the server. The stranger's answers get dropped, and the PCs recover as soon as they ask again.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n7c1": [
"A router receives a packet for ten dot one dot two dot seventy-seven. It looks in its table, and four different routes match. But it can only pick one. So which? The rule is lovely and simple: the most specific one wins.",
"The number after the slash says how many bits have to match. More bits means a smaller, more exact group. So a slash twenty-four beats a sixteen, and a sixteen beats an eight. And slash zero matches everything, and loses to everyone.",
"So let's try a few. Ten dot one dot nine dot one doesn't fit the slash twenty-four, so the slash sixteen wins. And eight dot eight dot eight dot eight fits nothing but the default, so off it goes to the internet provider.",
"Notice that the order in the table means nothing at all. A firewall is read from top to bottom, but this isn't. And if two sources offer the very same route, there's a separate number, called administrative distance, that decides which one gets in.",
"In a big table, don't work it out by eye. Just ask. The command route get tells you exactly what would happen to one address. Here, it picks R4, just as we predicted.",
"Now we add a route for that one single address, a slash thirty-two. Everything else is the same, and yet the decision has changed. And that's how one forgotten test route can send one server's traffic somewhere strange, for years.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n8c2": [
"OSPF routers share one map of the network. But before they'll share it, two neighbours go through a series of steps, like people getting to know each other. And if they get stuck, the step they're stuck on usually tells you what's wrong.",
"Each router keeps saying hello. If you see the state init, it means: I can hear you, but you don't seem to hear me. So look for traffic that only gets through one way, perhaps because a firewall is blocking the other direction.",
"On a shared network, two routers become the leaders, and the ordinary ones stay at a step called two-way with each other. That's on purpose. So two-way isn't always a problem. It depends on which two you're looking at.",
"If they're stuck at ExStart, it's nearly always the packet size. The hellos are small, so they get through. But the next messages say how big a packet can be, and if the other side's number is larger than its own, a router ignores them.",
"So we ask R1 about its neighbours. R2 is there, so the hellos are working. But the state is ExStart, and it stays there. And without looking at anything else, you already have a suspect.",
"We compare the two sides. Fifteen hundred here, and nine thousand there. Make them the same, and seconds later they're full neighbours. So always put the two ends side by side, because most OSPF problems are simply a mismatch.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n9c2": [
"Every PC knows one address for the way out, the gateway. If that router dies, the PCs just keep sending to it. And there may be a second router standing right beside it, ready to help. They have no idea that it's there.",
"So here's the idea behind VRRP. The two routers share one virtual address, and the PCs use that. The router with the higher priority owns it, and once a second it tells the other one: I'm still here.",
"And if B hears nothing for about three seconds, it takes the address over. The hardware address moves along with it, so the PCs don't have to learn anything new. They miss a few seconds, and then they carry on.",
"But what happens when A comes back? It has the higher priority, so it grabs the address again, and that can mean a second short break. So either you switch that off, or you make A wait until it knows its routes again.",
"Right now, A holds the shared address, and B doesn't. So start a ping from one of the PCs, to something out beyond the gateway, and leave it running. And now, we stop router A.",
"Three replies went missing, and then it carried on. B has the address now. But test the harder case too. What if A is alive, but its own internet link is down? Unless it's watching that link, A keeps the address, and everything goes nowhere.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n10c3": [
"Your router knows two ways to reach the same network. One of them crosses two other networks, and the other crosses three. So which is better? BGP doesn't measure speed at all. It works its way down a fixed list of questions.",
"It compares one thing at a time, and it stops at the first difference. And your own preference comes before the length of the path. So if you say that you like one better, that beats the shorter one. There are more questions, but these decide most cases.",
"So say that you want to send your traffic out through provider B. You raise the local preference on everything you learn from B. The normal value is one hundred, so you make it two hundred. And because your routers share that number, they all agree.",
"But here's the thing. You decide how traffic leaves, and other people decide how it comes back. You can make one path look longer, by repeating your own number in it. But that's only a hint, and they're free to ignore it.",
"Here are the two paths. The one through A is marked as the best, and the router even tells you why: its list of networks is shorter, two numbers against three.",
"Now we set that preference to two hundred for B. The longer path is now the best one, and look, the reason has changed as well. The router always tells you why it chose. So read that word before you change anything.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n11c1": [
"A new PC has no address, so it can't talk to anyone in particular. It simply calls out: is there a DHCP server here? A server offers an address, the PC says yes please, and the server confirms it. Discover, offer, request, acknowledge.",
"But that first call is a broadcast, and routers don't pass broadcasts on. So if the server is in a different network, how could that PC ever reach it?",
"The router helps out. It hears the call, and sends it on to the server as an ordinary packet. That's a relay. And it writes its own address inside, so the server knows which network the question came from.",
"And that little detail matters, because it's how the server picks the right address to hand out. A question from the ten dot zero dot ten network gets an address from that range. Put the wrong relay address in there, and the PC gets nothing.",
"Let's listen in on the server while a PC asks. All four messages are there. And look at where the question comes from: the router's address. That's the relay, doing its job.",
"Now we stop the relay, and try again. The PC keeps on calling, and hears nothing. And the server? It sees nothing at all. That difference tells you where to look. The server is fine. The question never arrived.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n12c1": [
"A firewall blocks everything that comes in from the internet. And yet, people inside are browsing the web, and web pages are clearly coming in. So if inbound is blocked, how do the answers get through?",
"The firewall keeps a list. When a PC opens a connection, that gets written down. And when something arrives, the firewall checks: is this an answer to one of ours? If it is, it's let through. If it isn't, it has to face the rules.",
"And where should those rules start? By blocking everything, and then allowing what you need. If you forget something, it stops working, and somebody tells you. Do it the other way around, and what you forgot is an open door that nobody mentions.",
"Then think in zones, by how much you trust them: the inside, the internet, and a place in the middle for public servers. The rule that matters most is that those public servers can't open a connection to the inside.",
"And this short set of rules does it. By default, everything is dropped. The first rule lets answers through, and the second lets people inside open web pages. Nothing here mentions replies, because the first rule already takes care of them.",
"From the inside, the page loads. From the outside, a connection to the PC just times out. And you want to test both, because showing that something is allowed is only half the job. Show that the block works too.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n13c2": [
"One connection fails at once: refused. Another one hangs for two minutes, and then gives up. To the person waiting, they're both just broken. But on the wire, they're completely different, and they point you to different places.",
"A TCP connection starts with three little packets. The client says: can we talk? The server says: yes, we can. And the client says: good. After that, the data starts to flow.",
"Now, if nothing is listening on that port, the server's machine sends back a reset. It's an honest no, and that's why it's instant. So the network works, and the machine is up. Go and look at the service.",
"But if there's no answer at all, the client tries again, after one second, then two, then four. Somebody threw the packet away, or the answer got lost on its way back. So now you look at firewalls and routes, and leave the service alone.",
"Let's watch a closed port. One packet goes out, marked S, for the opening question. And in less than a millisecond, an R comes back, for reset. That's a refusal, and it couldn't be clearer.",
"And now a firewall drops it. The same question goes out again, and again, with longer gaps, and nothing comes back. So listen on the server as well. If the question arrives there, it's the answer that's getting lost. If it doesn't, it was dropped on the way in.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n14c1": [
"An office puts up eight Wi-Fi access points, all of them on channel six. At nine in the morning everyone starts work, and the Wi-Fi crawls. They bought more access points, and it got no faster. Why?",
"Because on one channel, only one device can talk at a time, and everyone else who can hear it has to wait. So eight access points on one channel don't give you eight times the speed. They all share the same turn.",
"In the 2.4 gigahertz band there are only three channels that don't overlap: one, six and eleven. You might think that the ones in between would help. They're worse. They don't even take turns, they just talk over each other.",
"So give neighbours different channels, and only reuse one when it's far away. Move people to five gigahertz, where there are many more. And turn the power down. That sounds backwards, but now they don't shout into each other's rooms.",
"Let's scan from one desk. Four of our own access points are here, all strong, and all on channel six. So the signal is excellent, and the network is still slow. A strong signal doesn't mean that the air is free.",
"And here's the same desk, after a better plan: channels one, six and eleven, and most laptops on five gigahertz. And measure it at nine in the morning, not at night. The problem was busy air, so test it when it's busy.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n15c2": [
"You connect two offices with WireGuard. The interface is up, and the other side is in the list. But nothing gets through, and there's no error anywhere. WireGuard is quiet by design. So you have to know what to ask.",
"Each side has a private key, which it never shows to anyone, and a public key, which it gives to the other side. There are no user names. And if one letter of that key is wrong, the other side just ignores you, without a word.",
"Then there's a list, called allowed IPs, and it does two jobs. On the way out, it decides which partner gets the packet. On the way in, it rejects anything from an address that isn't on it. So one mistake can break either direction.",
"If there's never been a handshake, it's nearly always one of three things. The port is blocked, or the address is wrong. A key doesn't match. Or nobody has tried yet, because WireGuard says nothing at all until there's something to send.",
"So look at the counters. We've sent some data, we've received nothing, and there's no handshake. So we're knocking, and nobody's opening. The next question is whether our knocking even reaches the other side.",
"It does. The packets arrive at B, so the port is open. But B ignores them, so now we compare the keys, and the key that B has for A is an old one. Fix it, and seconds later, there's a handshake.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"n16c4": [
"You need to add one log server to two hundred routers. By hand, that takes days, and you'll miss a few. With a script, it takes minutes. But then a mistake reaches all of them in minutes too. So the more speed you have, the better your brakes need to be.",
"Start by writing the change once, as a template, and put whatever differs, like names and addresses, into a list. Keep both in git. Then every change has an author, a reason, and a way back.",
"Before you change anything, back up every router. Then do a trial run that shows you exactly which lines would change, and where. If you expected two lines, and you see forty, then stop.",
"Now, one router. Then ten. Then the rest. And after each group, check that routing still works. If a check fails, the run stops by itself, so nobody has to be quick and clever at three in the morning.",
"So here's the trial run, on one router. It shows two new lines, exactly what we wanted. And remember, nothing has been changed yet.",
"And now for real, in groups. In the second group, one router fails its check, and the whole run stops there. So you have one router to repair. It could have been two hundred.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a1c2": [
"A team shares a folder. Asha makes a file, and Ravi can't edit it. So someone opens it up to everybody, and yes, it works. But now, every user on that server can change those files. There's a better way, and it isn't much harder.",
"Every file has an owner and a group, and there are three sets of permissions: for the owner, for the group, and for everyone else. Reading counts four, writing two, and running one. So seven seven zero means: everything for the owner and the group, and nothing for anybody else.",
"So why was Ravi locked out? Because a new file normally gets the group of whoever made it, and not the group of the team. There's a special bit for this, called setgid. Set it on the folder, and new files take the folder's group instead.",
"And there's one more trap. A setting called umask takes permissions away from new files, and often, that includes writing for the group. So you give the folder a default rule, and then it no longer matters what anybody's own setting is.",
"Four commands, then. Make the folder, give it to the group, set two seven seven zero, where that two is the special bit, and add the default rule. And see that small letter s in the listing? That tells you that it's on.",
"Now test it as real people, and not as root. Asha makes a file, Ravi adds a line, and it works. Then try someone who's not in the team: permission denied. Always test the no, as well as the yes.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a2c4": [
"You added a disk to a server, and later you took it out again. After the next restart, the server stops, and asks for a root password that nobody knows. All the data is fine. There's just one wrong line, in one file.",
"Starting up is a chain, and the last message tells you how far you got. If you're seeing messages from systemd, then the firmware, the boot loader and the kernel have all done their part. So don't go and reinstall the boot loader. Look further along.",
"So how do you get in? At the start menu, you can edit the line and ask for a plain root shell. Or you start from a rescue disk. Both of them need someone at the console, and that's exactly why you have to protect the console.",
"Then fix the line. And if it's a disk that the system can live without, add the word nofail. Then a missing disk gives you a warning, and not a dead server. And check that file before you restart, not after.",
"From that shell, we ask Linux to check the list, and it says: this one disk, I can't find it. So that's our line. The main disk is read-only at this point, so we have to make it writable first.",
"We check again, and it's clean. So we save, and restart, and the server comes up. Now you can put the line back, with nofail this time, and run the same check before you ever restart again.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a3c4": [
"The disk is a hundred percent full. You find a log of twenty gigabytes, and you delete it. You look again: still a hundred percent. The file is gone from the folder. So where did the space go?",
"In Linux, a file's name is just a label that points at the data. Deleting takes away the label. But the data stays, for as long as any program still has it open. And your application is still writing, into a log that no longer has a name.",
"So the space comes back when the program lets go. Restart it, or ask it to open its logs again. And if you can't do either, you can still empty the file, by reaching it through the program that holds it.",
"Next time, don't delete a log that's in use. Empty it. Better still, let logrotate handle it, because it does this properly. And set an alert for a disk that's filling up, not for one that's already full.",
"Here are two tools that disagree. One asks the disk, and it says full. The other adds up all the files that it can see, and finds far less. And that gap between them is the clue: something was deleted, and it's still open.",
"So we ask for open files that have no name, and there it is: Java, twenty-one gigabytes, deleted. We restart that service, and the space is back at once. No reboot needed.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a4c1": [
"Your only database server dies at five in the afternoon. The last good backup is from two in the morning, and restoring it takes four hours. So here are the two questions that matter. How much have you lost, and when are you back?",
"Everything since two in the morning is gone. That's fifteen hours of work, and that's what the recovery point tells you. And you're back at nine in the evening, four hours later, and that's the recovery time.",
"These two numbers are promises, and it's the business that should choose them. How many hours of orders can we afford to lose? How long can we be closed? Smaller numbers cost more money, so agree on them before the bad day.",
"Then keep three copies, on two kinds of storage, with one of them somewhere else. And because of ransomware, one more: a copy that nobody can change or delete, not even an administrator whose password was stolen.",
"So when was our last backup? Two this morning. It's four in the afternoon now, so if the server died this minute, we'd lose fourteen hours. If you promised one hour, then you're breaking that promise already, and nobody has noticed.",
"And a backup only counts once you've restored it. So restore it, somewhere separate, and time it. This one took forty-one minutes, and the number of rows matches. Now you have a real number, and not just a hope.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a5c2": [
"You need to change one line, on forty servers. By hand, you'll miss one, mistype another, and get interrupted halfway through. And next month, nobody will know which ones are right.",
"With Ansible, you don't write down the steps. You describe how things should be: this file says this, and this service is running. Then it looks at each server, and changes only what's different.",
"So what happens if you run it twice? The second time, nothing changes, because everything is already as you described. And that means you can run it every single night. If somebody fiddled with a server by hand, it's put back, and you're told.",
"Some things should only happen after a change. nginx has to reload when its settings change, and otherwise it shouldn't be bothered. So the task tells a handler, and the handler runs once, at the end, and only if something really changed.",
"First, a trial run. It shows what would happen: one line, on web one. Nothing has been touched. It takes a few seconds, so make it a habit.",
"And now for real. The first run changes one thing, and reloads. And the second run says: changed equals zero. I like that zero. It's your proof that the servers are exactly as you described them.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a6c3": [
"You're connected to a server in another city, and you're about to block all incoming traffic. Think about that for a second. One wrong rule, and the connection you're sitting on is gone, and so is your way back in.",
"So the order matters: first allow, and block last. Keep the connections that are already open. Let the machine talk to itself. Let yourself in, from your own network. And only then, drop everything else.",
"And plan for being wrong. Save the rules as they are now, and set a timer that puts them back in five minutes. Then make the change. If you lock yourself out, you just wait. And if it's all fine, you cancel the timer.",
"Here's an easy mistake. Your connection still works, so you think it's fine. But open connections are allowed to stay, so that proves nothing. Open a second window, and connect again. Only a new connection tests the new rule.",
"So we save the old rules, and start the timer. And now we load the new ones. From this moment, the worst thing that can happen to us is waiting five minutes.",
"From the second window, a new connection works. And from another machine, the database port no longer answers. We wanted both of those. So cancel the timer, and make sure that the rules load when the server starts.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a7c1": [
"You install a new certificate. It's valid, and it hasn't expired. One browser opens the site without any trouble. But a script refuses it, and so does a phone. So the certificate is fine. What's missing is something that belongs beside it.",
"Your device trusts a short list of root authorities, and they hardly ever sign a website directly. A root signs an intermediate, and the intermediate signs yours. And your device has to be able to follow every link in that chain.",
"Now, devices keep the roots, but not the ones in the middle. So your server has to send its own certificate, and the intermediate along with it. Some browsers will go and find a missing one by themselves, and that's why it worked for you.",
"And if the chain is complete, there are three more things to check. Is the name on it the one that people type in? Are the dates right? And does the private key belong to it? Each has its own error message.",
"So let's see what the server sends. There's only one certificate, number zero, and then nothing. And the last line says that it can't find who signed it. So that's it: the middle one is missing.",
"We point nginx at the full chain, test it, and reload. Now two certificates come back, and the check says OK. And always test this from the command line, because a browser can hide it from you.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a8c3": [
"Every time someone changes teams, an admin goes through their access, folder by folder. And things get forgotten. After two years, there's somebody who can open the files of every team they've ever been in.",
"So here's a cleaner way. One group is for the job, like Finance Staff. Another group is for the access, like can read the finance folder. You put people into the job group, and you put the job group into the access group.",
"Folders only ever know about access groups. And now you can answer two questions quickly. What can this person open? Look at their job group. And who can open this folder? Look at its access group.",
"Say that Asha moves from Finance to HR. You take her out of one group, and put her into another, and everything follows: folders, printers, applications. She'll notice it the next time she signs in, because that's when groups are read.",
"Two commands, and Asha has moved. We check what she's in now, and it's right. We never touched a single folder, so there was nothing to forget.",
"And now the other question. Who can open this folder, counting everyone who's there through a job group? You have the names in seconds. Send that list to the owner of the folder every few months, and ask: is this right?",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a9c1": [
"You set up a new policy for the Sales laptops, and all of them get it, except one. Now, the policy can't be broken, because it works everywhere else. So the useful question is: what's different about this one laptop?",
"A laptop asks the domain which policies apply to it, and then applies them in a fixed order: local, site, domain, and then the unit it's in. The later ones win. And it asks again, about every hour and a half.",
"So what could go wrong? The laptop might be in a different unit. A filter might leave it out. It might not be able to reach the domain. Or somebody put a setting for computers in a place where only people live.",
"You could stare at the policy editor for an hour. Or you could ask the laptop. It knows which policies it used, which ones it refused, and why, and one command prints all of that.",
"So we ask. And the Sales policy isn't in either list. If it had been filtered out, it would be there, with a reason. So this laptop has never even heard of it. And that tells us to look at where it lives.",
"And there it is: still in the default place, where every new machine lands. We move it to the Sales unit, and restart it, and look again. Now the policy is applied.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a10c2": [
"An attacker has the right password. A second step at login stops most of them. But it only helps if it's asked for everywhere. One old mail protocol that doesn't ask is like a locked front door, with the side door open.",
"Conditional Access is a list of if and then. If this person opens this app, from this place, then ask for this. You can block, you can allow, or you can ask for more. And if several rules match, all of them count.",
"So which rules come first? Ask everyone for a second step. Ask administrators for a stronger one, like a security key. And block the old protocols, because they can't ask at all. Those three stop most attacks on passwords.",
"But a bad rule can lock out every administrator, and that includes you. So keep two emergency accounts outside the rules, with their keys in a safe place, and an alert if they're ever used. And try every new rule in report-only mode first.",
"We let this one run for a week, just watching. It would have blocked forty-one sign-ins. And most of them come from one account. Can you guess? It's the office printer, which emails its scans using an old protocol. Nobody had thought of the printer.",
"So we give the printer a proper way to send mail, we update two phones, and we look again. Zero. Now it's safe to turn the rule on. The emergency accounts are still outside it, and we've just tried one of them.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a11c3": [
"Someone sends an email that claims to be from your boss, from a server you don't own. And email was built without any way to check that. So three small DNS records add it, and each one does a different job.",
"The first is SPF, and it's simply a list of the servers that may send for you. The receiver looks at who's delivering, and checks the list. But it has a weak spot. If a message is forwarded, a different server delivers it, and SPF often fails.",
"The second is DKIM. Your server signs every message, and the key to check that signature is in DNS. If someone changes the message on the way, the signature breaks. If it's only passed along, it usually survives.",
"And the third is DMARC, which ties it together. Did one of those two pass, for the very domain that people see in the From line? And if not, what should be done: nothing, put it aside, or refuse it? It also sends you reports.",
"So let's look at ours. SPF is there, and so is DKIM. DMARC is there too, but the policy says none. So a fake message fails the check, and gets delivered anyway. And this is where a lot of companies stop.",
"The reports show a sender we'd forgotten: our own newsletter. If we refused everything today, the newsletter would vanish. So first we set up its signature, then we watch for two clean weeks, and then we move up, one step at a time.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a12c2": [
"Before updating a virtual machine, you took a snapshot. Very sensible. The update went well, and you forgot all about it. Three months later, the storage is full, and the machine is slow.",
"So what is a snapshot, really? It doesn't copy the disk. It freezes it, and from then on, every change goes into a second file. That file grows every day, and to read something, the machine may have to look in both.",
"Which also means that a snapshot isn't a backup. Those changes are useless without the original disk, and both of them live in the same place. If that storage dies, they die together. A backup is a full copy, somewhere else.",
"So use them like this. Take one, make your change, test it, and then decide, on the same day: go back, or keep it. Put the date in the name, and once a week, go looking for old ones.",
"Here we list the chain of files. The machine is running on a file of changes, on top of the original. That file has grown to a hundred and eighty gigabytes. And the name on it says September.",
"Now we fold the changes back into the original, while the machine keeps running. That takes a while, so watch it. But first, take a backup, and check that there's enough room, because the original is going to grow. And at the end, delete the old file.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a13c3": [
"Four disks work together, and one of them has failed. So you pull it out, and everything goes offline. You pulled the wrong one. The set could live without one disk. You just made it two.",
"How does that happen? Slot numbers sometimes start at zero, and sometimes at one, and labels are wrong. So take the serial number that the software gives you, and find the same number on the disk itself. Then make its light blink, just to be sure.",
"Before you touch it, three questions. Is the backup recent? Are the other disks healthy? And is the new one the right kind? Because rebuilding reads every other disk, from end to end, and that's a hard day for a disk that's already weak.",
"With big disks, it can take most of a day, or longer. And until it's done, a RAID five set has no protection left at all. That's why the large ones use RAID six, which can lose two.",
"On this server, the third disk is marked with an F, for failed. We ask for its serial number, write it down, and go and find that same number on the label.",
"Take it out of the set in the software first, and only then with your hands. Put in the new one, and the rebuild begins: about eleven hours. Leave the machine in peace. And when you see all four U's, you're protected again.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a14c1": [
"You ask a disk whether it's healthy, and it says: passed. Two weeks later, it's dead. Did it lie? Not exactly. That word only means that it hasn't crossed a limit set by its own maker. And those limits are generous.",
"So look at the numbers behind it. On a hard disk, three of them matter: spots that were already replaced, spots that it can't read right now, and data that it couldn't recover. For all three, the number you want is zero.",
"But the number alone isn't the whole story. Eight replaced spots, and still eight after six months? Keep an eye on it. From zero to forty unreadable ones in a single week? That disk is dying. So save the numbers every day, and watch how they move.",
"One of them, number one nine nine, isn't even about the disk. It counts errors on the cable. So if that one climbs, change the cable first. And SSDs are different: they mostly tell you how much of their life is used up.",
"So here's our disk. The first command says passed. The second tells the truth: forty spots that it can't read. Trust that last column, and not the headline.",
"Now we ask it to read its whole surface, and it stops, at a spot that it can't get past. And that settles it. Check your backup today, and then replace the disk. Don't wait for it to say failed.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a15c2": [
"A real PC at home lost its network. Switching it off and on again in the settings did nothing at all. The kernel log explains why. The network chip had stopped answering the computer altogether.",
"Here's how that works. The driver hands packets to the chip, and expects them to go out. If they just sit there for a few seconds, a timer goes off in the kernel. NETDEV WATCHDOG simply means: I gave it work, and it never finished.",
"So the driver tries to reset the chip. And if that fails, it tries to reset the connection that the chip sits on. If that fails as well, it gives up, and lets go of the device. And now, the switch in your settings has nothing left to switch.",
"How you bring it back tells you something. If a normal restart fixes it, the chip was stuck. If only pulling the power cord fixes it, then the chip held on to its bad state even with the PC off, because it was still getting standby power. So write down which one it was.",
"Search the log for that interface, and there are three lines, in order. The timer goes off, the reset fails, and the device is let go. The first line has the time on it. So now, look at what happened in the minutes just before.",
"You can take the device off the bus, and tell Linux to look again. Sometimes it comes back, and you've saved yourself a restart. But if it keeps happening, use a USB adapter today, and plan to replace the card. A chip that freezes three times is trying to tell you something.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"a16c3": [
"One disk is seventy percent full, and it grows by one percent every day. Another is ninety-two percent full, and it hasn't grown in a month. Now, the usual alert goes off at ninety. So which one does it warn you about? The wrong one.",
"So don't ask how full it is. Ask when it'll be full. Take the last few days, draw a line through them, and see where that line reaches the top. Now you have a time. And time is what you need, to decide what to do.",
"If it's full in four days, that's a ticket, for working hours. If it's full in four hours, that's worth waking someone up. It's the same idea, with a different answer. And keep a plain limit too, at ninety-five, just as a safety net.",
"Real disks aren't straight lines, of course. A nightly backup grows, and then it's deleted. If you only looked at the last hour, you'd panic every night. So look back over a stretch that's longer than the cycle, like several days.",
"This query takes three days of free space, and asks where it'll be in four. If the answer is below zero, the disk will be full. The database disk comes back negative. And the one at ninety-two percent isn't even in the list.",
"And that same line becomes the alert. It has to stay true for an hour, so that a short bump doesn't wake anybody. And when it does go off, find out what's growing. A bigger disk only buys you time.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the lap, answer the questions on the card, and run its lab yourself."
],
"airflow": [
"Every night, a job adds up yesterday's sales, and stores the total. One scheduled command can do that. But then one night it fails halfway, somebody runs it again, and now the total is too high. So what would have helped?",
"Airflow runs steps in order, tries again when one of them fails, and remembers every run. You describe the steps, and what depends on what. That description is called a DAG.",
"Here's the idea that takes a moment to sink in. Every run belongs to a piece of data, and not to the moment it runs. Tuesday's run handles Tuesday, even if you start it on Thursday. So never ask for today's date inside the job. Use the date that Airflow gives you.",
"And make every step safe to repeat. Delete that day's rows, and then write them again, as one unit. Run it once, or run it five times, and the result is the same. The word for that is idempotent.",
"So here's the task. It takes its date from Airflow, removes that day, and writes it again. And because both happen together, a crash in between leaves the old total just where it was.",
"Now we run the twenty-second of December twice, and compare. The same total, both times. If we had simply added rows, there would be two. And that's the kind of mistake that can quietly double a report.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"star": [
"Your shop's database is built for taking orders, quickly and correctly. But reports ask different questions: sales by category, by month, by city. The same tables can answer those too, but you'll need a lot of joins, and a lot of patience.",
"So split the data in two. Facts are things that happened, with numbers in them: one line sold, how many, and for how much. Dimensions describe them: which product, which customer, which day. Put the facts in the middle, with the dimensions around them, and it looks like a star.",
"Before you do anything else, finish this sentence: one row is one what? One order? Or one line of an order? If you mix those up, your sums will be wrong. It's called the grain, and it's the most important decision you'll make.",
"And what if a product moves from Pens to Gifts? You could overwrite it, and then last year's report changes. Or you could add a new row, with dates, and keep both, so that old sales stay under Pens. That second way is called type two.",
"Now, sales by category and month takes just two joins, and it reads almost like the question itself. And every other report has the same shape. You pick the dimensions you want, and you add up the facts.",
"Here's how it goes wrong. Someone joined orders to their lines, and then added up the order total. So an order with three lines was counted three times. The total is too high, and there's no error at all. So always check a sum against a number you trust.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"warehouse": [
"You ask your production database for the total sales of the last three years. It thinks for minutes, and the whole shop slows down. The database isn't bad. It's just built for a different job.",
"So what's the difference? PostgreSQL keeps a whole row together, and that's perfect for opening one order. A warehouse keeps each column together. So to add up the amounts, it reads the amounts, and simply skips the other forty-eight columns.",
"And there's a bonus. The values in one column look alike. A country column might say India a million times in a row, and that squeezes down to almost nothing. Less to read means faster answers, and often a smaller bill.",
"Then store every day as its own piece. If you ask about last week, it opens seven of them, and leaves the rest alone. But only if you ask for a date. Without that, it reads everything, and in some warehouses you pay for every byte.",
"You can try this on your own computer. DuckDB is a small database that works this way. We point it at one file, and it adds up twenty million rows, in a fraction of a second.",
"And how did it do that? Ask it to explain. It read two columns, the country and the amount, and it used the date to skip most of the file. That's the whole trick: not reading. And in an interview, say it with your own numbers.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"dbt": [
"Ten different reports all count active customers, and each one has its own SQL for it. Then the definition changes, and somebody updates seven of them. So now two dashboards disagree, in the same meeting, and nobody believes either one.",
"With dbt, you write each step just once, as a select statement in a file, and that's called a model. Other steps refer to it by name. And dbt works out the order, and builds the tables for you.",
"Inside a model, you don't write the real name of a table. You write ref. It looks like a small thing, but now dbt knows what depends on what. It can draw you the map, and it can build everything in a test area, far away from production.",
"Then you write down what has to be true: this id is unique, that column is never empty. And dbt turns each of those lines into a query that goes looking for rows that break it. It all lives in git, so a change gets reviewed, like any other code.",
"One command builds everything, in the right order, and tests each step as it goes. All green. So the report was built only from things that passed.",
"Now somebody adds a join, and it quietly repeats some customers. The test fails: sixty-two ids are no longer unique. And dbt refuses to build anything that depends on it. So the mistake is found here, and not by your manager.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"quality": [
"The pipeline finished, with no errors. And half of yesterday's rows are missing. The code worked. The data didn't. So a green light tells you that the code ran. It doesn't tell you that the answer is right.",
"So what would you check? Is it fresh? Is there about as much as usual? Are the important fields filled in? Are the keys unique? And do the totals match the source? Those five catch most problems, and each of them is one short query.",
"And where do you check? Before anyone can see it. Load the new data into a holding table, run the checks there, and only then swap it in. If something fails, people keep yesterday's correct numbers, and that's far better than today's wrong ones.",
"But not every problem should stop everything. Payments that appear twice? Yes, stop. Ten percent fewer rows than usual? It might just be a holiday, so give a warning. Decide that in advance, and give every check an owner.",
"This query compares yesterday with the same weekday, over the last four weeks. The answer is point five two, so only about half. And the same weekday matters, because if you compare a Sunday with a Monday, you'll be woken up for nothing.",
"So the check runs before publishing, and it fails the job. Readers still see the day before. And the cause? One of two files arrived late. When it's there, you simply run that day again.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"kafka": [
"Someone places an order. Now the email service wants to know, and so do stock, analytics, and the fraud checks. If checkout has to call each of them, one slow email service slows down every sale. And if one of them is down, the order might fail.",
"So let's turn it around. Checkout writes one event into Kafka, and moves on. You can picture Kafka as a notebook, where events are written in order. Each listener reads at its own speed, and remembers which page it's on. And reading doesn't erase anything, so a new listener can start from page one.",
"One notebook can't keep up with everyone, so a topic is split into several, called partitions. But then, order is only kept within one of them. So how do you keep the events of one order together? You give them the same key, and the same key always goes to the same partition.",
"Now say a listener handles an event, and crashes just before it writes down its page. When it's back, it reads that same event again. And that's normal, and it's called at least once. So you make it safe to handle an event twice, for example by remembering its id.",
"We send two events with the same key, and the reader shows us where they landed. The same partition, both of them, and in the order that we sent them.",
"And how do you know that all is well? Look at the lag, the number of events that a listener hasn't read yet. Email is up to date. Analytics is twelve thousand behind, on one partition. If the lag keeps on growing, that's the first thing to put an alert on.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"fastapi": [
"What does a small service really do? It takes a request, checks it, does the work, and gives a clear answer. And most bugs live at the edges: bad input, a slow database, something that isn't there. FastAPI helps you with the first of those. The rest is your design.",
"You describe the input as a class. The quantity, you say, must be greater than zero. So if somebody sends minus five, it's refused with a 422, before your code has even started. And that same class writes the documentation page for you.",
"Your function needs a database connection, but it doesn't go and get one. It just says that it needs one, and FastAPI hands it over, and puts it back afterwards. So in a test, you can hand it a different one, and that's what makes this easy to test.",
"Now here's a trap. All your async functions share one thread. So if one of them calls something slow, and doesn't wait politely, then everybody waits. Either use an async driver, or write a plain function, because FastAPI gives those a thread of their own.",
"Let's start it, and send two requests. The good one comes back with 201. The bad one gets a 422, and it says exactly which field was wrong. You wrote one line of rules for that, and not a single if.",
"And now let's fall into that trap on purpose. Ten requests, all at once, to an async function that blocks for one second. It takes ten seconds. Wait properly, and the same ten take about one. Measure it yourself, and you have a before and after for your resume.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"pytest": [
"You change one line, and something far away breaks. Without tests, a customer finds it. With tests, you find it, in seconds. And they're often the first thing that an interviewer opens in your repository.",
"A good test has three parts. You set things up, you do one single thing, and you check the result. And name it after the behaviour, so that when it fails, the name alone tells you what went wrong.",
"So where do bugs like to live? Right at the boundary. Say that there's ten percent off, over one thousand. Then test nine ninety-nine, exactly one thousand, and one thousand and one. That middle one is where people disagree about what over means.",
"You can replace the database with a fake one, and it's fast. But a fake agrees with everything you say. It won't notice wrong SQL. So keep pure logic in quick tests, and run the database parts against a real PostgreSQL, in a container.",
"Here, one test runs with three different values. Two pass, and one fails, and it tells us which: at exactly one thousand, we got nine hundred. Somebody wrote greater or equal, where it should have been just greater.",
"One character changes, we run it again, and all three pass. And now the best part. The test stays. If somebody brings that bug back next year, it fails before the code ever gets in.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"javaspring": [
"In a Spring application, you write a controller, and you write a service. But look closely, and nobody ever creates them. And still, it all works. So something must be building your objects, and joining them together.",
"When it starts, Spring looks for the classes that you've marked. It makes one of each, and hands them to whoever needs them. All you do is say what you need, in the constructor. That's dependency injection, and really, that's all it is.",
"But notice: one of each. There's one service object for the whole application, and many requests are using it at the same moment. So never keep something about one user in a field, because the next request would write right over it.",
"And because the service gets its database code from outside, a test can hand it a different one. If you've met Laravel's service container, this is exactly the same idea, with other names.",
"Here's a complete endpoint. The record describes the answer, and Spring turns it into JSON. The id comes out of the address. And there isn't a single line about connecting things together.",
"It works. So now let's break it, and take the mark off the service. Spring refuses to start, and tells you why. Read that message slowly. It says exactly which constructor needed what, and that saves you an hour, one day.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"javamoney": [
"How much is one tenth plus two tenths? For a computer that's using a double, it's not quite three tenths. One tenth can't be written exactly in binary. The error is tiny. But add up a million rows, and your report no longer matches the bank.",
"So keep whole paise, in a long, and there's nothing to round. Or use BigDecimal. But then make it from text, compare with compareTo, and whenever you divide, say how it should be rounded.",
"Now for an old idea that still works beautifully. A ledger writes every movement down twice. You spend four hundred and fifty on food, so food goes up, and the bank goes down. The two add up to zero. And if they don't, you know at once.",
"And if you made a mistake? You don't change the old lines. You add an entry that cancels them, and then the right one. So the history stays, and you can always explain how a number came to be.",
"Let's run it. The double is wrong, in the very last digits. Equals says that two fifty and two point five are different, because it counts the decimals too, while compareTo says that they're the same. And a hundred divided by three simply throws an error.",
"And here's a query that I like very much. Show me every entry that doesn't add up to zero. Run it after each import. No rows? Then everything balances. One line, and it's a great thing to show in an interview.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"javatx": [
"You're importing a hundred rows, and number sixty is broken. You want all of them, or none. In Spring, you mark the method as transactional, and Spring takes care of it. At the end it commits, or it undoes everything.",
"But how does it do that? Spring puts a wrapper around your object. A call from outside meets the wrapper first. The wrapper starts the transaction, runs your method, and then commits. So it's the wrapper doing the work, and not your method.",
"And now you can see the trap coming. If one method calls another in the same class, that call never meets the wrapper. So the mark on the second method does nothing at all. No warning, no error. Move it to another class, and it works.",
"There's a second one. By default, Spring undoes things for runtime exceptions, but not for the checked ones, like an IOException. Those still commit whatever was written. If you don't want that, you have to say so, with rollbackFor.",
"So here's a test. It imports a file with a broken last row, and then it counts. We hope for zero. It says fifty-nine. Everything before the error is still there, so the transaction never existed.",
"We turn on the log for transactions, and there's nothing in it about our import. That's our proof. So we move the method into its own service, and now the log shows it, and the test passes.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"javan1": [
"A page shows two hundred entries, each with its lines. On your laptop, it's instant. With real data, it takes three seconds. And the code looks so innocent: it's just a loop that asks each entry for its lines.",
"Here's what's really going on. The entries come with one query. But the lines are lazy, so they're only fetched when you touch them. And your loop touches every single one. Two hundred entries, and two hundred and one queries.",
"So tell it in advance. Fetch the entries, together with their lines, in one single query with a join. In Spring Data you write join fetch, or you name what you need, with an entity graph.",
"Then why not always load everything? Because then every page pays for things that it doesn't show. So keep lazy as the default, and choose for each query. And for a report, ask only for the columns that you need.",
"Let's see it. We turn on the statistics, and open the page: two hundred and one statements. So don't guess about this, ever. Count.",
"We switch to the new method, and open the page again. One. And now write a test that fails if that number goes up, because the next small change could bring it back, and nobody would notice.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"dockerimg": [
"You change one line of code. And the build downloads every library all over again, and takes four minutes. And the image is more than a gigabyte. Both of those problems come from the way that one file is written.",
"Every instruction makes a layer, and Docker reuses a layer if nothing in it has changed. But once one of them changes, everything after it has to be built again. So put the things that hardly ever change at the top.",
"That means: copy only the list of libraries, install them, and then copy your code. Now a change in the code only touches the last step. If you copy everything first, then the smallest change throws all of that away.",
"And to make it small, use two stages. The first one has all the tools, and builds the program. The second starts clean, and takes only the result. So it's smaller, and there's less in it for an attacker. And run it as an ordinary user, not as root.",
"This one is for a Python service. The libraries get installed in the first stage. The second one copies just the finished environment, and your code, and then it switches to a normal user.",
"Now we change one line, and build again. Cached, cached, cached, and two seconds later, it's done. Write down the size, before and after. Those two numbers are a line on your resume, and one that you can defend.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cicd": [
"The test passed on your laptop, and the site broke anyway. Well, your laptop has your settings, your versions, and your data. So the pipeline has one job: to check it the same way, every time, somewhere clean.",
"Each time you push, a fresh machine takes the code, starts a real database, and runs the tests. If anything fails, that change can't go in. And you find out within minutes, while you still remember what you did.",
"Then you build the image, once, and you name it after the commit. You test that image, and you release that same image. If you build it again for production, then you're releasing something that nobody has ever tested.",
"And after the release, look. Does the new version answer? Are there more errors than before? And going back should be one step: start the previous image. So practise that, before the day you need it.",
"This is the whole file. It runs on every push, it gives your tests a real PostgreSQL, and it names the image after the commit. It's about twenty lines, and you can explain each one of them.",
"Now let's make it fail, on purpose. We break one rule, and push it on a branch. The run goes red, it names the test, and the merge button is blocked. If you've never seen your pipeline say no, you don't know yet that it can.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"k8s": [
"With Kubernetes, you don't say what to do. You say what you want: three copies of this. And it keeps comparing that with what's really there, and fixing the difference, over and over. If a copy dies, it starts another. That one idea explains nearly everything else.",
"There are three words you need. A pod is one running copy. A deployment keeps the right number of them, on the right version. And because pods come and go, a service gives them one address that never changes.",
"Then there are two questions that Kubernetes keeps asking. Are you ready? If not, it sends no traffic, and leaves you alone. Are you alive? If not, it restarts you. So never check the database in that second one, or one database problem will restart everything you have.",
"And you tell it how much memory a pod needs, and how much it may use at most. If it goes over, it gets killed, and you'll see that as OOM killed. It's one of the most common things to go wrong.",
"So let's release a version that can't start. The new pod crashes, again and again, so it never becomes ready. And the old ones just keep on answering. Your users notice nothing. The release simply waits.",
"We read the log of the one that crashed, and a setting is missing. One command takes us back, and then we can fix it calmly. Describe, logs, and events: those three answer most of your questions, so learn them first.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"awsbasics": [
"AWS has hundreds of services, and that list can be frightening. But an ordinary backend uses about five: something to run your code, a database, a place for files, a private network, and the permissions that hold it all together.",
"So who can reach what? The load balancer sits where the internet can get to it. The app and the database sit in a private part, where it can't. And then small rules say who may talk to whom, so the database listens only to the app.",
"And how does your app prove who it is? You could give it a key. But the best place for a key is nowhere. So you give the app a role, and AWS keeps handing it short-lived credentials. There's nothing to leak, and nothing to change.",
"Give each role only what it needs: this one bucket, and only reading. And set an alert on your spending, before you create anything at all. A forgotten database costs money every hour, whether you use it or not.",
"Here's such a permission. Reading, from one folder, in one bucket, and that's all. If somebody breaks into the app, that's everything they get. And writing this by hand is a common question in interviews.",
"Now let's try it. Who am I? Good. Can I read an invoice? Yes. Can I delete it? No, and the message even names the permission that's missing. Once you've learned to read those errors, they're actually very clear.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"terraform": [
"You set up your cloud by clicking around, and it works. Then somebody asks for a second one, just the same, for testing. Do you remember every setting? With Terraform, it's all written in files, so you can read it, review it, and build it again.",
"Terraform looks at three things: your files, its own notes about what it made, and what's really out there. And the difference between them is the plan. So you always see what's going to happen, before it does.",
"Those notes are called the state, and they deserve some care. They connect your files to the real things, and they can contain passwords. So keep them out of git, in shared storage that's encrypted and locked, so that two people can't change things at once.",
"Now, some changes happen in place. But others mean: delete it, and make a new one. For a web server, who cares? For a database, it means that your data is gone. The plan always says which one it is. So read that last line, every single time.",
"Somebody changed the name of the database, in the file. It looks harmless, doesn't it? But the plan says: must be replaced. One to add, and one to destroy. Say yes to that, and your database is deleted.",
"So you add prevent destroy to anything that holds data. And now that same mistake is just an error message. And when you're practising, keep it small, and destroy it all at the end, so that nothing goes on costing you money.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"rediscache": [
"A product page asks the database for the same product, a thousand times a minute, and the answer changes once a week. That's a lot of asking. So keep a copy in Redis, in memory, and most of those questions never reach the database.",
"It works like this. Look in the cache first. If it isn't there, ask the database, keep the answer for a while, and hand it back. That's called cache-aside. And that little time limit is your safety net.",
"But what if the price changes, while the cache still has the old one? You delete the entry when you save, and the time limit catches whatever you missed. And at checkout, always read the real price, from the database.",
"Now here's something less obvious. A popular entry expires. At that very moment, a hundred requests find it missing, and all of them run to the database. That's a stampede. So let one of them fetch it, while the others wait for a moment.",
"Let's watch it happen. A hundred threads, an empty cache, and a database that needs a fifth of a second. The simple version asks the database a hundred times, for the very same product.",
"Now only the one who holds the lock may ask. And there's a detail that matters: once you have the lock, look in the cache again, because someone may have just filled it. The result is one single question. Leave out that second look, and sometimes you get two.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"micro": [
"Checkout calls the recommendations service. And one day, that service takes thirty seconds to answer. So checkout waits. Soon it's full of waiting requests, and nobody can buy anything at all, because of a feature that nobody needed.",
"So every call to another service needs a limit. Three hundred milliseconds, say, and then you carry on without it. Don't trust the default in your library. Many of them wait far too long, and some of them wait forever.",
"Should you try again? Only if it's safe to do twice, only once or twice, and after a random little wait. Because think about this: three services in a row, each trying three times. One request has become twenty-seven, by the time it reaches the last.",
"And if most calls are failing, then stop asking for a while. That's a circuit breaker. After a pause, you let one call through, to see. But ask yourself first whether you need separate services at all, because one well-organised application is so much simpler.",
"Now we slow the recommendations down to five seconds, and let fifty people check out at once. Almost all of them wait for five seconds or more, for a page that doesn't even need it.",
"And then we add a limit of three hundred milliseconds, and a breaker. The first few wait for three hundred. Then the breaker opens, and everyone else is quick. The page just leaves out the suggestions. And nobody misses them.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"apistyles": [
"REST, gRPC, and GraphQL. All three let one program ask another one for something. So what's the difference? It's who decides the shape of the answer, how it travels, and who can use it easily. So you choose for the people who'll be calling you.",
"With REST, everything has its own address, and you use the ordinary verbs of the web. Every tool understands it, and caches just work. The weak spot is a screen that needs three calls, or one that gets far more than it shows.",
"With gRPC, you write the messages down in a file, and the code for both sides is made for you. The messages are small, and they can stream in both directions. But a browser can't call it directly. It needs a helper in between.",
"With GraphQL, the caller says exactly which fields it wants, all in one request. That's lovely, if you have an app with many screens. But you pay for it, because one innocent question can turn into hundreds of database queries. So you need limits.",
"Here's a detail that catches people out. In gRPC, a field is known by its number, and not by its name. Add a new number, and old callers don't mind. But use an old number again, and they'll read the wrong thing. So mark it as reserved.",
"Here's the same question, asked in all three. Now practise saying your choice in one sentence. Something like: gRPC between our own services, for speed and a strict contract, and REST at the edge, because that's what browsers and partners speak.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"nosql": [
"People ask: SQL, or NoSQL? That's not a very useful question. Ask this instead: what will I want to know from this data, and what must always be true? Most of the time, the answer picks the database for you.",
"A document database, like MongoDB, keeps one thing together with all of its parts. So opening an order, with every line in it, is a single read. And that's a good fit if you nearly always want the whole thing.",
"DynamoDB finds one item by its key, at a steady speed, however big it gets. But you have to choose those keys for the questions that you know today. And if a new kind of question comes along next year? Then you may need another index, or another table.",
"But what if every product has different details? You don't need a new database for that. PostgreSQL has a column type called JSONB, and you keep your joins and your transactions. So start there, and only move when you can name the thing it can't do.",
"Pens have ink, and notebooks have pages, and here they both sit in the same column. That little at sign with an arrow means contains. And with an index on it, the answer is quick. We never needed a second database.",
"And how did MongoDB find these orders? Let's ask. It read forty-eight thousand documents, to give us three. We add an index on the customer, and now it reads three. So it's the same lesson as in SQL. Always look at the plan.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sparkskew": [
"A Spark job says that a hundred and ninety-nine out of two hundred tasks are done. And then the last one runs for another forty minutes. So you add more machines, and nothing changes. Why? Because one task can't be shared.",
"Say you're counting clicks for each ad. All the rows for one ad have to be on the same machine, so Spark sends them across the network, sorted by their key. That's a shuffle, and it's usually the most expensive part of the whole job.",
"But what if one ad has most of the clicks? Then one task gets most of the rows. That's skew, and it's very common, because a few campaigns are always huge. The average looks fine. But the biggest task decides when you're done.",
"If you're joining with a small table, send that one to every machine, and there's no need to move the big one. And if a single key is huge, add a random number to it, and add things up in two steps. Newer versions of Spark can also split big join pieces by themselves.",
"Here are two million rows, and nine out of ten belong to one single ad. We count what landed where. One piece has one point eight million, and the others have about thirty thousand. And there's your slow task.",
"Now we add a random number, from zero to seven, and count again. The largest is down to about seven hundred thousand. That's better, but it isn't even, because a few of those pieces landed together. So measure it. Don't assume.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"iceberg": [
"Imagine a table that's really just a folder full of files. One night, a job starts replacing yesterday's files, and halfway through, it crashes. So what does somebody see, if they open that folder now? Half of the old data, half of the new, and nothing to warn them.",
"What Iceberg does about it is surprisingly simple. It keeps a list, and that list says which files belong to the table. You write the new files off to the side, and then you switch to a new list, in one single step. So a reader sees the old table, or the new one, and never something in between.",
"And the old lists stay around for a while. So you can look at the table as it was yesterday, or go back, after a bad job. Just remember to clean them up now and then, or your storage will keep on growing.",
"It's also open. Spark can use the same table, and so can Trino, and Snowflake, so you're not tied to one company. People call this a lakehouse: cheap files, that behave like a warehouse. The other one you'll hear about is Delta Lake.",
"You can try it on your own laptop. We add three orders, and then we delete one. Each change made a snapshot. And the table now has two rows.",
"Now let's go back in time, and read the first snapshot. The order that we deleted is there again! And then we add a column, and not one file is rewritten. On a huge table, that takes a moment, instead of a whole night.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"mcpserver": [
"You want an assistant to know what's in stock. And the next assistant wants to know, and the one after that. Do you really want to build that connection every time? MCP is one shared way of doing it. You write your tools once, and any assistant that speaks it can use them.",
"A server offers two kinds of things: tools, which do something, and resources, which are there to be read. Each one has a name, a description, and its inputs. And the model reads that description to decide when to use it. So write it with care.",
"Now, here's the important part. The model only asks. It's your code that runs. So it's your code that has to check who this is, and what they're allowed to do. A rule in the prompt won't protect you, because the text on some web page can talk a model into things.",
"So begin with tools that only read. If a tool changes something, ask the person first, set limits, and keep a log. And a few clear tools work better than thirty that all sound the same.",
"Here's the entire server. The types tell the assistant what to send, and the text under the function becomes the description. A small warning: many tutorials still say FastMCP. In version two of the Python library, it's called MCP Server.",
"Now a little client starts it up, asks which tools there are, and calls one. A product that we know gives twelve. And one that we don't know gives a clear answer, not a crash. So test the no just as carefully as the yes.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"aicoding": [
"Some companies now let you use an AI assistant in one of the coding rounds. Others forbid it, and will turn you down for it. So the first step is always the same. Ask: what are the rules for this round?",
"And if it's allowed, think about what they're looking for. The assistant can write the code, so the code proves very little. They're watching whether you understand the problem, whether you notice when it's wrong, and whether you can explain every single line.",
"So say your plan first. Then ask for one small piece, read it out loud, test it, and go on. If you ask for everything at once, you'll get two hundred lines that you can't defend, with ten minutes left on the clock.",
"And it always sounds sure of itself, even when it's wrong. So go looking for the usual things: empty input, the edges, errors that get swallowed, a function that doesn't exist. Finding one of those out loud is the best thing you can possibly show.",
"Let's try it. You ask for a function that reserves an item, and you get this back. It reads really well. So stop, right here, and find the problem, before I tell you. Two buyers can both read one. And then both of them take it.",
"So you say what's wrong, you ask for the fix in one sentence, and you read what comes back. Now one statement checks and changes together. And the test you write yourself: two buyers, one pen, and exactly one of them gets it. That's what they came to see.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"machine": [
"Many product companies in India have a machine coding round. You build a small program that works: a parking lot, a bill splitter, a rate limiter. It has to run, and it has to be easy to change. And something clever, but half finished, will fail.",
"So before you type anything, ask what has to work at the end. Write down three things that you'll build, and three that you won't. No database, and no web page, unless they ask for it. And say it out loud, so that nobody's surprised later.",
"Then look for the nouns and the verbs. For a bill splitter, there's a person, a bill, and a balance. Who's responsible for what? And if there's a rule that may well change, like how to split, then put it behind a small interface.",
"Get the simplest case working in the first twenty minutes, and then add to it. That way, when the time runs out, you still have something that runs. Keep the money in whole paise, and make sure that the balances always add up to zero.",
"The heart of it is small. But there's one thing that people miss. Split a hundred rupees between three people, and it doesn't come out even. So the first one pays one paisa more, and the sum stays exactly zero.",
"Two bills, and then we settle up. The balances add up to zero, and two payments clear everything. And finish by telling them what you'd do next, and what would break first. That conversation is half of the round.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdurl": [
"Somebody asks you to design a URL shortener. Don't draw anything yet. Ask. How many links are there? How often are they opened? Do they expire, and do we count the clicks? They want to see how you think, so think out loud.",
"Then some rough numbers. A hundred million new links a month comes to about forty a second. And if each one is opened a hundred times? Then that's about four thousand reads a second. So this is really a problem about reading, and what matters is a fast redirect.",
"How long does a code have to be? Seven characters, from sixty-two letters and digits, gives you three and a half trillion. You can count upwards, or pick at random and check that it's free. But if you just count, then anyone can walk through all of your links.",
"And behind it, there's one small table: the code, the long address, and two dates. The code is the key, so finding it is a single read. PostgreSQL is plenty to begin with. And put a cache in front, because a few links get nearly all the clicks.",
"Let's follow one click. The code is in the cache, so the database isn't even touched. And we answer with 302, a temporary redirect. Why temporary? Because then the browser comes back to us every time, and we can count. With 301, it might remember, and we'd never see it again.",
"Then comes the harder question: how do several servers make codes, without ever clashing? You give each of them its own block of numbers, and they only come back when they've run out. And if a server dies, the rest of its block is lost. And that's perfectly fine.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdlimit": [
"Before anything else, what are we limiting? One user, one key, or one address? And why are we doing it: to protect the servers, to be fair, or to stop somebody guessing passwords? Because each of those reasons leads to a different answer.",
"The obvious way is to count requests in every minute. So what if somebody sends a hundred at the very end of one minute, and another hundred at the start of the next? That's two hundred, in two seconds. And your counter thinks that everything's fine.",
"So picture a bucket, with a hundred tokens in it. Every request takes one out, and they drip back in at a steady pace. A short burst is fine. A long one isn't. And all you have to remember for each client is two numbers: how many are left, and when you last looked.",
"Now, if every server keeps its own bucket, then your real limit is many times bigger. So you keep it in Redis. And you read it, change it, and write it back in one single step, with a small script. Otherwise, two servers will read the same number.",
"When someone's over the limit, answer with 429, and tell them when to come back. A good client will wait. And if you don't tell them? They'll try again straight away, and make it all worse.",
"And here's the follow-up they love. What if Redis is down, and you can't count? Do you let everybody in, or nobody? For a product page, let them in. For a login, keep a small limit on every server. There isn't one right answer. So say what you'd choose, and why.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdclicks": [
"Count the clicks for each ad, every minute, and send somebody a bill for them. If it's a few minutes late, that's fine. If it's wrong, it isn't. So say that early on, because it decides everything else: first correct, and then fast.",
"Ten thousand clicks a second is more than eight hundred million a day. You can't add those up at the moment someone asks. So you write every click down in a log, and as they come in, you add them up into small rows.",
"But networks repeat themselves. So give every click an id, at the moment it happens, and ignore the ones you've already seen. And make each step safe to do twice. That means: replace the total for that minute. Don't add to it.",
"Now imagine that a phone was offline, and sends its clicks three hours later. Which minute do they belong to? The one when they happened, not the one when they arrived. So you wait a little before you close a minute, and every night you count once more, and correct it.",
"And then there's one huge campaign, with half of all the clicks. If you split the work by ad, then one worker drowns. So add a small number to its key, spread it out over several, and put the parts together at the end.",
"And have you ever fixed something like this at work? A job that counted twice, or a report that didn't match? Then this is the moment to say so. Real experience beats any drawing.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdstock": [
"At noon, everyone presses buy. And two things have to be true: you never sell more than you have, and you don't fall over. The first is about being correct, and the second is about load. They're two separate problems, so solve them separately.",
"First, being correct. You check and take away in one single statement. If a row changed, you got one. If it didn't, it's sold out. This is the heart of any shop.",
"But paying takes minutes. So you reserve the phone, you give the buyer ten minutes, and if they don't pay, it goes back. And every step is only allowed from the right place, so nothing can jump from cancelled to paid.",
"Now for the load. Fifty thousand people all want to change the same row, so they have to go one after another. So only let in as many as you can handle. A waiting room is honest, and the database never even sees the crowd.",
"So let's walk through noon. The page comes from the cache. The waiting room lets people in, a few at a time. And when it's all gone, the waiting room says so. More than forty thousand people never touched the database.",
"Then they might ask: why not keep the stock in the cache? To show roughly how many are left, sure. To decide who gets one? No. If the cache is wrong, then you've just sold a phone that you don't have. And finish with what you'd measure: failed payments, and how long people wait.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdnotify": [
"Checkout has to send an email. If it calls the email company itself, and they're slow today, then your buyer waits. So checkout only writes a note, that a message has to go out. Somebody else will send it.",
"Emails, text messages and push notifications all have different limits, and different prices, and they fail in different ways. So give each of them its own queue, and its own workers. Then if text messages are slow, your emails don't care.",
"And before you send anything, ask. Has this person turned it off? Is it the middle of the night, where they are? Have they had five of these today? Keep those rules in one place, and check them just before sending, because things may have changed since.",
"If it fails, try again, and wait longer each time. After a few tries, put it aside, in what's called a dead-letter queue, and tell a person. And give every message its own key, so that trying again never means sending it twice.",
"Now here's a story. Marketing puts two million emails into the queue. And right behind them comes a login code. At five hundred a second, that code waits for more than an hour, and nobody can log in.",
"So urgent messages get their own queue, with their own workers, and a code is out within a second, whatever marketing is doing. Then the last question: what if the email company itself is down? You switch to another one. And you make sure that they don't both send it.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdpay": [
"Let a company like Razorpay or Stripe take the card, on their own page. You never see the number, so you can never lose it. So what's left for you? To know, at any moment, exactly where every payment stands.",
"A payment gets created, then it's pending, and then it succeeds, or it fails. Later, it might be refunded. So allow only those steps, and check them inside the update itself. Then an old message that turns up late can't turn a refund back into a success.",
"After paying, somebody might close their browser. So you can't count on it coming back. The provider also calls your server directly, with a signed message, called a webhook. So check that signature, and keep the id, so that hearing it twice changes nothing.",
"And write every movement down as two lines that add up to zero. The customer paid, and the provider owes us. Now you can say where any single rupee is. If all you have is one column with a balance, you can't.",
"Now the bad moment. The customer pays, and your server dies before it could save that. The order says pending, and somebody's angry. What saves you? The provider sends its message again. A job asks about old payments. And at night, a comparison finds whatever is left.",
"Every morning, you put their list next to yours. Four differences today, and one of them is a payment that they have, and you don't. So you mark it as paid. And in an interview, bring this up yourself. It shows that you've thought about the day when everything else fails.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdfeed": [
"A feed shows you posts from the people you follow. So when do you put it together? You could prepare everybody's feed at the moment someone posts. Or you could build it when they open the app. And that one choice is really the whole question.",
"Think about how people behave. They might open the app twenty times a day, and post once a week. So do the work when somebody posts. Then every follower has a list that's ready, and opening the app is one quick read.",
"But now a star posts a photo, and she has twenty million followers. That's twenty million writes, for one photo. The queue fills up, and everybody else's posts are late as well.",
"So you do both. For ordinary people, you copy. For stars, you don't. When you open the app, it takes your ready list, and adds the latest from the few stars that you follow. Two or three more reads, and you've avoided millions of writes.",
"And don't ask for page two by its number, because new posts keep pushing everything down, and you'd see some of them twice. Say: give me twenty posts, older than this one. That's called a cursor.",
"And what if somebody deletes a post? It's already in thousands of lists. So do you go and find them all? No. The lists only hold ids. So when you load the posts, that one just isn't there, and you skip it. A simple rule when reading often saves you a lot of work when writing.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sdchat": [
"You could ask the server every second: anything new? But that's wasteful, because the answer is nearly always no. With a WebSocket, the connection stays open, and either side can speak at any time. So every person is attached to one particular server.",
"Say that Asha is on server one, and Ravi is on server seven. How does her message find him? You keep a table of who is where. So server one saves the message, looks up Ravi, and hands it over to server seven.",
"And notice the order. You save it first, and only then do you tell Asha that it was sent. If Ravi is offline, it waits for him, and his phone gets a nudge. And when he's back, he asks for everything after the last one that he saw.",
"In which order should they appear? Not by the clock, because the clocks on phones are wrong. So each message in a conversation gets the next number. And if Ravi has number five, and then gets number seven, he knows that he's missing one.",
"Asha is in a lift when she presses send. There's no answer, so her phone tries again. But it made up an id the first time, and it uses that same one now. So the server says: I have that already. And Ravi sees one message, and not two.",
"And then a server crashes, and fifty thousand people reconnect at once. If they all do it in the same second, the next one goes down too. So every phone waits for a random moment first. Then it asks for whatever it missed, and nothing is lost.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cphash": [
"Find two prices that add up to exactly five hundred. The obvious way is to try every pair. But with two hundred thousand prices, that's twenty billion of them. It's correct, and it'll never finish.",
"So let's stand on just one price: three hundred and twenty. What would it need? One hundred and eighty. So the question has changed. It's no longer about pairs. It's simply this: have I seen a hundred and eighty before? And a hash map answers that in one step.",
"And if the list is sorted, you don't even need that. Put one finger at the start, and one at the end. Is the sum too small? Move the left one up. Too big? Move the right one down. And every move rules out one number, for good.",
"So how do you know when to use which? If you hear pair, or duplicate, or count, or have I seen, then think of a hash map. If it's sorted, and you're comparing two ends, then think of two pointers.",
"Here it is, in one pass. And look at the order: first we look for what we need, and only then do we store the price that we're on. That way, a price can never be paired with itself. And that's exactly the case that they'll check.",
"Let's walk through it. Three twenty: we need one eighty, and we haven't seen it. Two fifty: we need another two fifty, and there's only this one. One eighty: we need three twenty, and yes, there it was, right at the start. Say it out loud, just like this.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cpwindow": [
"You want the longest stretch of a log with at most two errors in it. The slow way starts counting again from every single line. But think about it. The next answer shares almost everything with the last one. So why throw that away?",
"Instead, keep a window, with two ends. Move the right end forward, one line at a time. And if there are suddenly three errors in it, move the left end forward, until there are two again. And all along, remember the longest one you've seen.",
"There's a loop inside a loop, so surely it's slow? Look again. The left end only ever moves forward. So every line comes in once, and goes out once. With a hundred thousand lines, that's two hundred thousand steps, at the very most.",
"A stack is a close relative. It's for things that are waiting for something: an open bracket, waiting for its partner, or a cold day, waiting for a warmer one. When that finally comes, you take off everything that it answers. Each one goes on once, and comes off once.",
"In this code, a one means an error. The window grows with every line, and shrinks only when there are too many. And notice where we update the answer. After the shrinking, when the window is allowed again.",
"Zero, one, zero, one, zero, and we'll allow just one error. When we meet the second one, the left end has to move past the first. And the best that we ever had is three. If you get nervous, draw this table. It keeps you honest.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cpsearch": [
"I'm thinking of a number between one and a million, and I'll only tell you higher, or lower. How many questions do you need? Twenty. That's binary search. It works whenever one answer lets you throw half of it away.",
"But here's where it gets interesting. Parcels have to go out within five days, and in order. What's the smallest truck that will do? Well, if ten works, then eleven works too. So the answers go: no, no, no, yes, yes. And all we need is the first yes.",
"So take it in two parts. First, a small function that answers one question: would this size work? And then, the search for the smallest one that says yes. If you keep those two apart, most of the mistakes simply disappear.",
"And the famous mistake is being off by one. So decide what your two ends mean, and stick to it. Here, high always works. So if the middle works, it becomes high. If it doesn't, low goes one above it. And when they meet, you're done.",
"So where do we start? The smallest truck still has to carry the heaviest parcel. And the largest that we could ever need carries it all in one day. We search between those two. And the function inside just counts the days.",
"Parcels of three, two, two, four, one, and four, in three days. We begin between four and sixteen. Ten works. Seven works. Five doesn't, and six does. So the answer is six. And it only took four checks.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cptree": [
"A tree is a value, with a smaller tree on the left, and another one on the right. So most answers sound the same. Ask the left, ask the right, and combine. You don't have to follow every step in your head. You trust that each half does its job.",
"So always begin with the empty one. How tall is a tree that isn't there? Zero. If that's right, and the combining is right, then the whole thing is right.",
"Now, in a binary search tree, everything on the left is smaller, and everything on the right is larger. So if you visit the left, then yourself, and then the right, the values come out in order. And the third one that you visit is the third smallest.",
"But if the question says level by level, or shortest, then don't go deep. Go wide, with a queue. Take one out, and put its children in. So you'll see the whole first level, and then the whole second.",
"This one walks left, itself, right, with its own stack, and stops as soon as it has counted enough. Why not simply recursion? Because if the tree is one long line of three thousand, you'd run into Python's limit. Say that out loud, and you'll stand out.",
"There's a six on top, with a three and an eight below it, and a one and a four under the three. We go left, as far as we can, so six, three and one are waiting. Then we take them off: one, three, four. And that's the third. We never even looked at the eight.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cpgraph": [
"You want the ten largest, out of a million numbers. Do you have to sort them all? No. Keep only ten, in a heap, with the smallest of them on top. If a new number beats that one, swap it in. If it doesn't, forget about it.",
"Now, some problems are really about how things are connected. Services that need each other, pages with links, squares on a grid. Once you can see the dots and the lines, the same few methods solve nearly all of them.",
"But be careful. If there's a loop in there, you could walk around it forever. So mark where you've been. Go deep if you want to see everything. And go wide, with a queue, if you want the shortest way.",
"And what if some things have to come before others? Count what each one is still waiting for. Start everything that's waiting for nothing. And each time one is done, the others count down. If you get stuck before the end, there's a loop, and no order exists.",
"Here, for every service, we write down what it needs. And the clever part is the last line. If we've started fewer than there are, then the rest are stuck in a loop.",
"The first example gives us C, then B, then A. But in the second one, C also needs A. So nobody is waiting for nothing, and nothing can begin. And this, by the way, is how Airflow and dbt decide what to run first. So say that, too.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cpback": [
"Some questions ask for every possible combination. And there's one pattern for it. You choose something, you solve the rest, and then you take it back, and choose the next. And that taking it back is what people forget.",
"But combinations grow terribly fast. With just twenty things, there are over a million. So stop early. If the sum is already too big, there's no point in going any deeper. And in an interview, say how many there could be, before you write any code.",
"Now, for bookings and meetings, there's a trick that you'll use again and again. Sort them by when they start. After that, you only ever have to compare with the last one that you kept. And a messy problem becomes one simple pass.",
"And say you want to fit in as many meetings as you can. Then always take the one that ends first, because it leaves the most room for the rest. But always explain why the simple choice is safe. And if you can't, then maybe it isn't.",
"Sort, and look at the last one that we kept. If the new one starts before that one ends, they overlap, so we stretch it. And notice the max. The new one might be completely inside the old one, and that's the trap.",
"Nine to twelve, and then ten to eleven. Without that max, the end would become eleven, and an hour of your meeting has just disappeared. With it, it stays at twelve. So test this case first, and say why you picked it.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"cpdp": [
"You have notes of one, three, and four, and you need to pay six. Take the biggest one each time: four, one, one. That's three notes. But three and three is only two! So grabbing the biggest wasn't safe.",
"So let's think from the end. The last note you add is a one, a three, or a four. So the best way to make six is one more than the best way to make five, or three, or two. If you know the small answers, then the big one is easy.",
"And before you write any code, finish this sentence: best of n is the smallest number of notes that make n. If you can't say it clearly, the code won't work either. An interviewer cares more about that sentence than about your loop.",
"Written the simple way, it asks for the same small answers millions of times. So remember each of them, or fill in a table, starting from zero. It's the same idea. But it goes from forever, to a moment.",
"Here's that table, from zero up to the amount. In the beginning, everything's impossible, except for zero. And if the last one is still impossible at the end, we give back minus one. People forget that case.",
"So read it from left to right. Six looks back at five, at three, and at two. And the smallest of those is one, over at three. So the answer for six is two. Draw this on the board. It's how you'll catch your own mistakes.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sqlwindow": [
"You want the two best products for every day. So you group by day and product, you sort, and you say limit two. And you get two rows. Two in total, and not two for each day. So somehow, you have to count inside each day.",
"And that's what a window function does. It lets a row look at the rows around it, without squashing them all into one. Partition by says who belongs together, order by says in which order, and every row stays, with one extra column.",
"But what if two products tie? Row number just says one, and two. Rank says one, one, three. And dense rank says one, one, two. So ask which of those they want. That question alone tells them that you've done this before.",
"There's one catch. You can't filter on that rank in the same query, because it's worked out after the where. So you put the query into a with block, and you filter in the next one.",
"So here's the shape: first add up, then rank, then filter. Three small steps, each with a clear name. Interviewers like it, because they can follow it.",
"And sum works in the same way. Order it by day, and every row gets the total so far. But one warning. If two rows have the same day, they both get the same total. So add up each day first.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"sqlnull": [
"You're looking for customers who have never ordered. You know that there are some. And the query gives you nothing. There's no error, just an empty list. And one missing value did all of that.",
"Null isn't zero, and it isn't empty text. It means: we don't know. So is five different from something that we don't know? Nobody can say. So the answer is also: we don't know. And where only keeps the rows that are definitely true.",
"Now, not in means: different from every single one on the list. But if there's a null on that list, then nobody can ever prove that they're different from it. And so nobody gets through.",
"Not exists asks something much simpler. Is there an order for this customer? Yes, or no. And a null can't confuse that. So make it your habit, and you'll never have to think about this again.",
"Three customers. Only the first one has ordered, and one of the orders has no customer at all. Not in finds nobody. Not exists finds both of the others. Try it yourself, because once you've seen it, you won't forget it.",
"And while we're here: count star counts the rows, but count of a column skips the empty ones. And so does an average, so a missing score isn't a zero. So say which one you mean, and watch your interviewer relax.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"storystar": [
"They'll hear ten people today say that they're good with databases. And they'll remember the one who said: a report took twelve seconds, and I got it under a tenth of a second. And then told them how.",
"So a story needs a shape. What was happening? What did you decide, and what did you do? How did it end, with a number? And what would you do differently today? It's that last part that makes you sound senior.",
"Give the background twenty seconds, and not more. Then spend your time on what you did, and why you did it. Say I for your part, and we for the team's. Because they're not hiring your team. They're hiring you.",
"And after the story, they'll ask why. Three times. Why did you do it that way? What else did you consider? And how did you know that it worked? If you can't answer those, pick another story. Or go and find out first.",
"Listen to this one. We had a problem with a Spark job, it was giving wrong numbers, so we fixed it, and it's fine now. Every word of that is true. And there's nothing in it to remember, and nothing about you.",
"And now this one. Our hourly job added its totals again whenever it was re-run, so some numbers were twice as high as they should be. I changed it to replace each hour, so running it twice gives the same answer. And next time, I'd compare the totals first. Can you hear the difference? Now put in your own, and keep it true.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"offer": [
"The recruiter asks what you expect. And if you say a low number now, it's very hard to raise it later. So ask for their range first. And if they insist, give a range that you'd really be happy with, based on what the market pays.",
"Then, when an offer comes, look inside the big number. The fixed part is certain. The variable part may never come. Shares may turn out to be worth nothing. And a joining bonus might have to be paid back. So compare the certain part first.",
"And when should you talk about it? When they've chosen you, and you haven't said yes. Thank them, ask for it in writing, and ask for a day or two. Nobody reasonable takes back an offer because you asked politely.",
"Then give one number, and one reason. Another offer, or what similar jobs pay, or how big the role is. And then, stop talking. And never make up another offer. They may check, and you'd lose their trust before you've even started.",
"Try saying it out loud. Thank you, I'd really like to join. Based on the role, and on what similar ones pay, I was hoping for this fixed amount. Is there any room? And now, be quiet. It feels like a very long time. Let them speak.",
"And if there's no more money, ask about something else. A review after six months, in writing. A joining bonus. Days at home. And decide in advance what's the lowest you'd accept. Then you're choosing calmly, and nobody's rushing you.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"gorace": [
"In Go, you write the word go in front of a call, and it runs alongside everything else. That's a goroutine. They're so cheap that a web server uses at least one for every request. So Paperly does this already, whether you noticed or not.",
"So let's start a thousand of them, and let each one add one to a number. We should get a thousand. We got nine hundred and ninety-seven. And then, nine hundred and ninety-six. It's different every time, and there's no error at all.",
"What's happening? Adding one is really three steps: read it, add one, write it back. Two of them both read five, and both of them write six. So one has disappeared. It's the two buyers and the last pen again, only this time in memory.",
"So how do you fix it? You could use a lock, so that only one can touch it at a time. You could give the number to one goroutine, and send it messages, through a channel. And for a simple counter, there's an atomic number. Whatever you pick, keep the locked part short.",
"And you don't have to guess. Go can watch for this. Run it with the race detector, and it tells you which line was reading, and which line was writing. In Paperly, make test race does that for the whole project.",
"We put a lock around the addition. Now it's a thousand, every single time, and the race detector is silent. So go and look at the login limiter in Paperly. There's a map in there that every request uses. Can you find its lock?",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"goctx": [
"Somebody opens a slow page, and after two seconds, they give up and leave. But your server has no idea. It carries on, for another thirty seconds, holding a database connection. For nobody.",
"So in Go, every request carries a context. When the customer leaves, that context is cancelled. And if you pass it along to everything you call, then all of those stop too. That's why you see it everywhere, as the first argument.",
"But why wait for them to give up? You can say it yourself: this may take two seconds. When the time is up, the query is cancelled, and the connection is free again.",
"And there's a quieter problem. Imagine a goroutine that's waiting for a message, and nobody will ever send it. It waits forever. A few of those every minute, and after a week, your memory is full. So every one of them needs a way to stop.",
"Here, we ask PostgreSQL to sleep for thirty seconds, and we give it two. After two, it's back, with a clear error. And notice, the database has stopped as well, and not only our code.",
"Now open one of the handlers in Paperly, and follow the context with your eyes. Does it reach every query? Then search for the word background. That's a fresh one, that ignores the customer. It's right when you start up, and nearly always wrong inside a request.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"goerr": [
"In Go, there are no exceptions for ordinary failures. A function gives you a result, and an error, and you decide right there. And yes, it looks repetitive. But it also means that somebody has thought about every single thing that can go wrong.",
"Now, an error that says not found tells you nothing. But load product, pen one, not found? That tells you everything. So as it travels up, each step adds a few words. And that percent w keeps the original one safe inside.",
"Because further up, you want to ask: is this product missing, or is the whole database down? And please don't compare the text. Use errors is. It looks through all the wrapping, until it finds the original.",
"And then, either write it in the log, or pass it on. But never both. Otherwise, one failure shows up five times, and in the middle of the night you'll think that you have five problems. Usually it's the one at the very top who writes it down.",
"And that one also decides what the customer sees. If it's missing, a 404. For anything else, a 500, with a number to ask about, and the details stay in the log. Nobody outside should ever see your SQL.",
"So here's a missing product, and here's a database that has stopped. The same page, and two different answers. And look at that line in the log. It reads like a path, from the outside in: the product, the query, and the cause. And you never needed a debugger.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"nodeloop": [
"Node runs your JavaScript on one single thread. So how can it serve thousands of people? Because most of the time, a request is only waiting, usually for a database. And while that one waits, Node looks after another.",
"Whatever is finished goes into a queue. And the loop takes the next piece, runs it to the end, and takes another. To the end. Those are the words that matter, because nothing can interrupt it.",
"So what if one piece takes very long? A loop over ten million items, or a huge file, read the wrong way? Then it doesn't just hold up that request. It holds up everybody. So split it up, or stream it, or give the heavy work to another thread.",
"Python's asyncio is the same idea, and it has the same trap. But Go is different. Its goroutines are spread over all of your processors, so one busy loop doesn't stop the rest. And knowing that difference makes a good answer in an interview.",
"So we set a timer, for a hundred milliseconds. And then we keep the loop busy, for two whole seconds. When does the timer go off? After two thousand. It was ready a long time ago. But nobody was free to run it.",
"And here's a question that they love. In which order will these print? Say it, before you look. First the script itself, all the way to the end. Then the promises. And then the timers, even the one that says zero.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"mysqlinno": [
"If you know PostgreSQL, you already know most of MySQL. The joins, the indexes, the transactions, they're all there. But a few things are different, and they cause real trouble. So of course, those are the ones that people ask about.",
"InnoDB keeps your rows in the order of their primary key. If the keys keep growing, each new row goes at the end, and that's quick. But random ones land all over the place, so pages split, and memory fills up. So use a key that grows, or a UUID that begins with the time.",
"And every other index stores that primary key, and then goes to find the row with it. So a long key makes every index bigger. But if the index already has all that you asked for, it can skip that second step.",
"By default, a transaction keeps seeing the same picture, from its first read to its last. And when it locks rows, it can lock the gaps in between them as well, so nobody can squeeze in a new one. That prevents surprises. It can also give you deadlocks that you'd never see in PostgreSQL.",
"Explain looks different, too. Look at the column called type. If it says all, it's reading the whole table. We add an index, and now it says ref, and the number of rows has dropped from half a million, to twelve.",
"And two last things. Use utf8mb4, because the older utf8 can't even store an emoji. And by default, MySQL doesn't care about upper and lower case. So two spellings of one email address count as the same person. In PostgreSQL, they'd be two.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"clouds": [
"All of the big clouds have the same five things: somewhere to run your containers, a managed database, a place for files, a private network, and permissions. So once you know what each one is for, a new cloud is mostly just new names.",
"In every one of them, your app can have an identity, so there's no password to keep. In AWS it's a role. In Azure it's a managed identity. And in Google Cloud it's a service account. Learn this one first, because it's where most people lose their time.",
"How do you keep things apart? AWS uses accounts. Google puts everything in a project. And Azure puts it in a resource group, inside a subscription. Delete that project, or that group, and all of it is gone. And when you're only practising, that's really handy.",
"So what if they ask about Azure, and you've only used AWS? Don't pretend. Say: I've deployed this on AWS, I know what the same pieces are called in Azure, and last weekend, I ran the same container there. It's believable. And it really does only take a weekend.",
"Take the image from your Docker task. One command runs it, and you get an address back. And when nobody's using it, it can go down to zero copies. If you leave out that flag about the public, then only people who've signed in can reach it.",
"And now the very same image, on Azure. And when you're done, delete the whole group, so that nothing keeps running. And before you start with either of them, set an alert on your budget.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"snowflake": [
"In Snowflake, your data sits in one place, and separate computers come and read it. Those computers are called a virtual warehouse. And you can start several of them, on the same data. So a big finance report never slows down the loading.",
"And a warehouse costs money for every second that it's awake, and at least a minute each time it wakes up. Asleep, it costs nothing. So your bill isn't really about how much data you have. It's about how long you keep it awake.",
"So should you take a bigger one? The next size has twice the power, for twice the price. If your query now takes half as long, you've paid about the same, and waited less. If it isn't any faster, you've only paid more. So measure it.",
"The data is kept in many small pieces, and each one remembers its lowest and its highest value. So ask for one date, and most of the pieces are never even opened. There are no indexes to look after. But if you hide the date inside a function, you can spoil it.",
"So here we make a small one, that goes to sleep after a minute, and wakes up by itself. That one setting saves more money than most clever tuning. And if you don't set it, it can stay awake for much longer.",
"Somebody deleted rows, ten minutes ago. So we read the table as it was back then, and we put them back. And if you want a full copy for testing, you have it in a second, because it shares the same data, until one of them changes.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"databricks": [
"Databricks is a place to run Spark. It gives you notebooks, scheduled jobs, permissions, and tables that behave themselves. So if you already know Spark, then you have the hard half.",
"Teams often work in three layers. Bronze keeps everything, exactly as it came in. Silver is clean, with no repeats, and the right types. And gold is ready for a report. And if you ever find out that the cleaning was wrong? You just build silver again, from bronze.",
"Then there's Delta Lake. It puts a log beside your files, and that log says which of them belong to the table. So a write happens completely, or not at all, and you can look back at older versions. If that sounds like Iceberg, it should. It's the same idea.",
"Now say that a corrected row comes in. If we have that order, we update it. If we don't, we add it. Merge does both, in one step. And if you run it twice, you get the same result, and that's exactly what you want.",
"So we take the newest version of every order from bronze, and merge it into silver. And notice that we remove the repeats first. If we didn't, two rows would match the same order, and merge would stop with an error.",
"And if a load went wrong? Look at the history. Version twelve was the bad one, so we go back to eleven, fix the job, and run it again. But it isn't a backup, because old files get cleaned up after a while. Be ready to explain that difference.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
],
"agentgraph": [
"A simple agent is just a loop. Ask the model, run a tool, ask again. And that works, until somebody has to approve something, and they answer tomorrow. A loop that lives in memory can't wait for a day.",
"So you draw the steps as a graph. Each step is a function. It gets the state, and it gives back what has changed. Arrows say what comes next, and some of them depend on the state. And now you can draw it, and test every step by itself.",
"Then something called a checkpointer saves that state after every step. If the server restarts, it carries on from there. And each conversation has its own thread id. For the real thing, save it in a database, and not in memory.",
"Do you always need this? No. If the steps are always the same, then plain code is easier to test. Use a graph when the path depends on what you find, or when it has to stop and wait. Companies like that answer much more than: I use the framework for everything.",
"So here, we look up the order, and then we ask. Interrupt stops everything, and hands back the question. And the state tells us which step comes next. Now you can close it all, and go home.",
"The next day, we continue, with the answer. It's no. So the graph goes to stop, and nothing is refunded. But one warning. The step that asked will run again, from its beginning. So don't put anything before the question that must only ever happen once.",
"Now it's your turn. Close this, and explain the idea out loud, as if to a friend, in one minute, and without any notes. Then open the practice task, build it on your own machine, and compare the result with what you predicted."
]
};
