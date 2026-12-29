# Putting VMTM on the office Synology NAS — a guide for first-timers

This guide takes you from zero to VMTM running on the office NAS and opening on any staff device:
Windows laptop or PC, iPad or Android tablet, in the office or outside it. You don't need any
experience: every click is written out. **Do the parts in order.** Each part ends with a check, so
you know it worked before you move on.

**What you'll end up with**
- VMTM runs on the NAS, 24 hours a day.
- **In the office**, staff open **`http://192.168.1.3:8000`** (your NAS's address).
- **Outside the office**, staff first switch on the free **OpenVPN Connect** app, then open
  **`http://10.8.0.1:8000`**. The VPN is the NAS's own, free **Synology VPN Server**.
- Only **one** door is opened on the office router: the VPN's door (UDP port 1194). VMTM itself and
  the NAS's management pages are never opened to the internet.
- Nothing costs money beyond what you already have.

**Overview:** the whole process on one page is in **[deployment_flowchart.html](deployment_flowchart.html)** (open it in a browser, or print it).

**Time needed:** about 2–3 hours the first time, most of it waiting for things to install.

**Before you start, have ready:**
- [ ] The NAS switched on and connected to the office router with a network cable
- [ ] A Windows PC **in the office**, on the same network as the NAS
- [ ] The NAS administrator user name and password (the one used to set up the NAS)
- [ ] The office **router's** login (usually printed on a sticker under the router), or the person or
      internet provider who manages it
- [ ] A **Synology account** (the one used for the NAS, or create one free at account.synology.com)
- [ ] Python installed on the PC (you already have it from running VMTM locally)

> Words you'll meet:
> **DSM** = the NAS's own website where you manage it.
> **Package Center** = the NAS's app store.
> **Container Manager** = the NAS app that runs VMTM.
> **VPN Server** = the NAS app that lets staff connect securely from outside.
> **OpenVPN Connect** = the free app on each device that connects to it.
> **DDNS** = a free name (like `7frames-vmtm.synology.me`) that always points to the office, even
> when the office's internet address changes.

> **Two separate kinds of login — don't mix them up:**
> - **NAS / VPN accounts** (made in DSM): to connect the VPN from outside.
> - **VMTM accounts** (made on VMTM's **Staff** page): to use VMTM.
>
> A staff member who works outside the office needs both. Someone who only works in the office needs
> only a VMTM account.

---

## Part 0 — Check the office internet connection (10 minutes, do this first)

The VPN only works if the office internet connection has its **own public address**. Many broadband
connections share one address between many customers (called **CGNAT**). With CGNAT no VPN on the NAS
can be reached from outside.

1. On the office PC, open **https://whatismyip.com** (or search "what is my ip"). Write down the
   **IPv4** address, e.g. `103.21.45.67`.
2. Log in to the **router's** page: open `http://192.168.1.1` (the address and login are usually on
   the router's sticker). On its **Status**, **Overview** or **Internet / WAN** page, find the
   **WAN IP** or **Internet IP**.
3. Compare the two:
   - **Same number:** good, continue.
   - **Different**, or the WAN IP starts with `100.64`–`100.127`, `10.`, `172.16`–`172.31` or
     `192.168.`: the connection is behind CGNAT. Call the internet provider and ask for a **"public IP
     address"** for the connection. Some providers charge a small monthly fee for a static IP.

You can still do Parts 1–6 meanwhile, and use VMTM inside the office. Only the access from outside
(Parts 7–11) needs the public address.

**Check:** the router's WAN IP and whatismyip.com show the same number.

---

## Part 1 — Log in to the NAS (DSM)

1. On the office PC, open **Chrome** or **Edge**.
2. In the address bar, type **`find.synology.com`** and press Enter. Your NAS appears in the list.
   Click **Connect**.
   - If it isn't found: type the NAS address directly, for example `http://192.168.1.3:5000`. You
     mentioned `192.168.1.3` earlier; use the NAS's real IP if different (and use your real IP
     everywhere this guide says `192.168.1.3`).
3. If the browser warns "Not secure" or about a certificate, click **Advanced → Proceed**. This is
   normal for the NAS's own page on the office network.
4. Log in with the NAS administrator user name and password.
5. **Write down two things about the NAS:**
   - Click the **Main Menu** (the grid icon, top-left) → **Control Panel → Network → Network
     Interface**.
   - Click **LAN 1** (or the connected one) to expand it. Note the **IP address**, e.g.
     `192.168.1.3`, and the **MAC address**, e.g. `00:11:32:AB:CD:EF`. You need both in Part 8.

**Check:** you can see the DSM desktop and have written down the IP and MAC address.

---

## Part 2 — Secure the NAS administrator login (Synology Secure SignIn)

The NAS will hold client data, so protect its administrator login with a phone confirmation.

1. On your phone, install **Synology Secure SignIn** (App Store or Google Play).
2. In DSM, click your **user icon** (top-right) → **Personal → Security** tab.
3. Under **Sign-in Method**, click **2-Factor Authentication**, and follow the wizard. It shows a QR
   code; in the phone app tap **+ / Add account → scan** the QR code.
4. **Save the backup codes** the wizard shows: print them or put them in a password manager. If your
   phone is lost, they're the only way in.

**Check:** log out and log in again. DSM asks for approval on your phone.

---

## Part 3 — Install Container Manager

1. **Main Menu → Package Center.**
2. In the search box (top-left), type **Container Manager**. Click **Install**.
3. If it asks where to create the **docker** shared folder, choose **Volume 1** and click **Next /
   OK**.
4. Wait until it says **Open**. You don't need to open it yet.

**Check where the docker folder is:**
1. **Main Menu → File Station.** On the left you'll see a folder called **docker**.
2. Right-click **docker → Properties**. The **Location** should read **`/volume1/docker`**.
   - If it says `/volume2/docker` (or another number), stop and tell me. Two files need a one-line
     change first.

**Check:** Container Manager shows in Package Center as "Installed".

---

## Part 4 — Put the VMTM files on the NAS

### 4.1 Make the folders
1. In **File Station**, double-click **docker** to open it.
2. Click **Create → Create folder**, name it **`vmtm`**, then click **OK**.
3. Double-click **vmtm** to open it. Inside it, create two folders the same way:
   **`pgdata`** and **`backups`**.

Inside `vmtm` you now have `pgdata` and `backups`.

### 4.2 Upload and unpack the program
1. On the PC, download **https://github.com/vectorverse11/model_spm/archive/refs/heads/main.zip**.
   **Don't unzip it.**
2. In File Station, inside **docker → vmtm**, click **Upload → Upload - Skip**. Choose the
   downloaded **`model_spm-main.zip`**. Wait for the upload to finish.
3. Right-click **`model_spm-main.zip`** → **Extract → Extract here**. A folder **`model_spm-main`**
   appears.
4. Right-click the folder **`model_spm-main`** → **Rename** → type **`app`** → **OK**.
5. Open **app → deploy** to check. You should see **`docker-compose.yml`**, **`backup.sh`** and
   **`.env.example`**.
6. You can delete the zip: right-click **`model_spm-main.zip` → Delete**.

**Check:** `docker → vmtm` contains `app`, `pgdata` and `backups`, and `app → deploy` contains
`docker-compose.yml`.

---

## Part 5 — Create the settings file (`.env`) and start VMTM

### 5.1 Make two secret keys
1. On the PC, press the **Windows key**, type **cmd**, and press Enter.
2. Paste this line and press Enter:
   ```
   python -c "import secrets; print(secrets.token_urlsafe(32))"
   ```
   It prints a long random line, e.g. `kX3v9...`. That is **secret 1**.
3. Press the **Up arrow** and Enter again to get a different line. That is **secret 2**.
4. Store both in a password manager. Anyone who has them can read the VMTM data.

### 5.2 Write the settings file
1. On the PC, open **Notepad**.
2. Paste the following, then replace the two `PASTE-...` parts with your secrets:
   ```
   # VMTM settings
   VMTM_VERSION=1.0.0
   VMTM_PORT=8000
   POSTGRES_PASSWORD=PASTE-SECRET-1-HERE
   JWT_SECRET=PASTE-SECRET-2-HERE
   ALLOWED_EMAIL_DOMAIN=7frames.co.in
   SMTP_HOST=
   SMTP_PORT=587
   SMTP_SECURITY=starttls
   SMTP_USER=
   SMTP_PASSWORD=
   SMTP_FROM=
   ```
   - Leave `SMTP_HOST=` empty for now. VMTM works without e-mail: the administrator sees the codes for
     new staff on screen. You can add e-mail later (Part 14).
   - Don't put spaces around the `=` signs.
3. **File → Save As.** At the bottom, set **Save as type: All files (\*.\*)**. As **File name**,
   type **`.env`**, with the dot and nothing else. Save it on the Desktop.
4. In File Station, open **docker → vmtm → app → deploy** and click **Upload → Upload - Overwrite**.
   Choose the **`.env`** file from the Desktop.
5. Delete the `.env` file from the PC Desktop afterwards. The NAS has it now, and your secrets are in
   the password manager.

If you can't see `.env` in File Station after uploading: open File Station **Settings** (gear icon)
and turn on **Show hidden files**, if offered. Files starting with a dot can be hidden. The upload
still worked even if you can't see it.

### 5.3 Create the VMTM project
1. **Main Menu → Container Manager.**
2. On the left, click **Project → Create**.
3. Fill in the form:
   - **Project name:** `vmtm`, exactly this, in lower case. The backup script relies on the name.
   - **Path:** click **Set Path**, choose **docker → vmtm → app → deploy**, then click **Select**.
   - **Source:** choose **"Use existing docker-compose.yml to create the project"**. It appears
     because the file is already there.
4. Click **Next**. If a **Web portal settings** page appears, leave **"Set up web portal via Web
   Station"** **unticked**, then click **Next**.
5. On the summary page, tick **"Start the project once it is created"**, then click **Done**.
6. A window shows the build log scrolling. **The first time takes about 5–20 minutes**: the NAS
   downloads and builds everything. Wait until it says it finished (exit code 0). Don't close DSM
   during this time.

### 5.4 Check that it runs
1. In Container Manager, click **Container** on the left. You should see **`vmtm-db-1`** and
   **`vmtm-server-1`**, both **Running**. The server may show "starting" for a minute, then "healthy".
2. On the office PC, open a new browser tab and go to **`http://<NAS-IP>:8000`**
   (e.g. `http://192.168.1.3:8000`).
3. You should see the 7 FRAMES logo and **"Set up VMTM — administrator account"**.
   Continue with Part 6 to fill it in.

**If it doesn't appear:**
- In **Container → vmtm-server-1**, click **Details → Log**. Send me a screenshot of the last lines.
- A red line about `.env`, or "set POSTGRES_PASSWORD", means the settings file isn't in **deploy** or
  wasn't named exactly `.env`.

**Check:** the VMTM set-up page opens at `http://<NAS-IP>:8000` from an office PC.

---

## Part 6 — Create the VMTM administrator (you)

1. On the office PC, open **`http://192.168.1.3:8000`**. You see **"Set up VMTM — administrator
   account"**.
2. Enter:
   - **Full name**
   - Your **@7frames.co.in e-mail**
   - A **strong password**, entered twice: at least 8 characters, with letters and numbers. Better: 12+.
3. Click **Create administrator account**. You're logged in as the VMTM administrator.

This page only ever appears **once**. From now on there's no open sign-up: every other person is added
by an administrator on the **Staff** page (Part 10). Store this password in a password manager.

> Add a **second administrator** later (Part 10, tick **Administrator**), so VMTM can still be managed
> if you're away or lose your password.

**Check:** you see the VMTM home screen with **Staff** at the top right.

---

## Part 7 — Give the office a permanent internet name (Synology DDNS, free)

The office's internet address can change. A DDNS name always follows it, so the VPN keeps working.

1. In DSM: **Control Panel → External Access → DDNS** tab → **Add**.
2. Fill in:
   - **Service provider:** `Synology`
   - **Hostname:** choose a name, e.g. `7frames-vmtm`, and keep **`synology.me`** next to it
   - **Email / Synology Account:** sign in with your Synology account if asked
   - **External address (IPv4):** leave **Auto**
   - **Get a certificate from Let's Encrypt…:** **untick** it (not needed)
   - **Enable Heartbeat:** leave as it is
3. Click **Test Connection**. The status should read **Normal**. Click **OK**.

Write down the full name, e.g. **`7frames-vmtm.synology.me`**. It's needed in Part 9.

**Check:** the DDNS list shows your name with status **Normal**.

---

## Part 8 — Router: fixed address for the NAS, and the VPN door

Every router looks different; the names below are the usual ones. If the router belongs to the
internet provider and you can't log in, give this part to them: "**Please reserve 192.168.1.3 for the
NAS (MAC …) and forward UDP port 1194 to 192.168.1.3.**"

### 8.1 Keep the NAS on the same address
1. Log in to the router (`http://192.168.1.1` or the address on its sticker).
2. Find **DHCP**, **LAN**, **Address Reservation** or **Static Lease**.
3. Add a reservation: **MAC address** = the NAS's MAC from Part 1, **IP address** = `192.168.1.3`.
   Save.

### 8.2 Open only the VPN port
1. Find **Port Forwarding**, **Virtual Server**, **NAT** or **Applications & Gaming**.
2. Add one rule:

   | Field | Value |
   |---|---|
   | Name / Service | `VMTM-VPN` |
   | Protocol | **UDP** |
   | External (WAN) port | `1194` |
   | Internal IP / Server IP | `192.168.1.3` |
   | Internal port | `1194` |

3. Save, and turn the rule on if there's an **Enable** switch.

> **Forward nothing else.** Never forward 5000, 5001 (the NAS's management pages), 8000 (VMTM) or 443.
> If you find old rules pointing to the NAS, delete them.

**Check:** the router shows the reservation and the single UDP 1194 rule.

---

## Part 9 — Set up the VPN on the NAS (Synology VPN Server)

### 9.1 Install it
1. **Main Menu → Package Center** → search **VPN Server** → **Install** → **Open**.

### 9.2 Turn on OpenVPN
1. In VPN Server, click **OpenVPN** on the left.
2. Set:
   - Tick **Enable OpenVPN server**
   - **Dynamic IP address:** leave `10.8.0.1`. **Write it down**: `10.8.0.1` becomes the VMTM address
     from outside (`http://10.8.0.1:8000`)
   - **Maximum connection number:** `20`
   - **Maximum number of connections with the same account:** `3` (laptop, tablet and phone)
   - **Port:** `1194`, **Protocol:** `UDP`
   - **Encryption:** `AES-256-GCM` if it is in the list, otherwise `AES-256-CBC`
   - **Authentication:** `SHA512`
   - **Enable compression on the VPN link:** **unticked**
   - **Allow clients to access server's LAN:** **unticked**. Staff then reach only the NAS, not every
     PC and printer in the office.
   - Leave **IPv6** off.
3. Click **Apply**.

### 9.3 Turn off the older, weaker VPN types
1. Click **PPTP** on the left: make sure **Enable PPTP VPN server** is **unticked**. **Apply**.
2. Click **L2TP/IPSec**: make sure it's **unticked**. **Apply**.

### 9.4 Make the connection file for staff devices
1. Back on **OpenVPN**, click **Export configuration**. A file **`openvpn.zip`** downloads.
2. On the PC, right-click **openvpn.zip → Extract All → Extract**. Inside is **`VPNConfig.ovpn`**.
3. Right-click **VPNConfig.ovpn → Open with → Notepad**.
4. Find the line:
   ```
   remote YOUR_SERVER_IP 1194
   ```
   Replace `YOUR_SERVER_IP` with your DDNS name from Part 7:
   ```
   remote 7frames-vmtm.synology.me 1194
   ```
5. Leave every other line as it is. (A line `#redirect-gateway def1` stays with its `#`: only VMTM
   traffic goes through the VPN, so staff's normal internet stays fast.)
6. **File → Save As** → **Save as type: All files (\*.\*)** → **File name:** `VMTM-7FRAMES.ovpn` →
   **Save**.

This one file is used on every staff device. It doesn't contain any password, but keep it inside the
company (company e-mail or USB stick; never on a public website or group chat).

> If you ever change the NAS's certificate or the OpenVPN settings, export and edit the file again and
> give staff the new one.

### 9.5 Protect the VPN against password guessing
1. **Control Panel → Security → Protection** tab.
2. Under **Auto Block**, tick **Enable auto block**: **Login attempts** `10`, **Within (minutes)** `5`.
   Tick **Enable block expiration** and set `1` day. **Apply**.

**Check:** VPN Server → **Overview** shows **OpenVPN: Running**. You test it from outside in Part 11.

---

## Part 10 — Administrator: add a staff member

Do this for each person. It takes about 5 minutes each.

### 10.1 Their VMTM account (everyone)
1. In VMTM (as administrator), click **Staff** at the top right.
2. Under **Add a staff member**, enter **Full name** and **company e-mail**. Tick **Administrator** only
   for someone who should also manage staff. Click **Add and send code**.
3. Because e-mail isn't set up yet, VMTM shows a **6-digit code** on screen. Write it down for that
   person. It's valid for **72 hours**. (Expired? Press **Send new code** next to their name.)

### 10.2 Their VPN account (only for people who work outside the office)
1. In DSM: **Control Panel → User & Group → User** tab → **Create**.
2. **User information:**
   - **Name:** e.g. `priya.vpn` (their first name + `.vpn`, so you know what it's for)
   - **Description:** `VMTM VPN — Priya Shah`
   - **Email:** their company e-mail
   - **Password / Confirm password:** a strong password. Give it to them in person; they don't need to
     change it.
   - **Untick** "Send a notification mail to the newly created user". Click **Next**.
3. **Join groups:** only **users** (ticked by default). **Next**.
4. **Assign shared folders permissions:** tick **No access** for **every** folder (there's a
   **No access** column header you can tick to select them all). **Next**.
5. **User quota setting:** **Next**.
6. **Assign application permissions:** tick **Deny** for **every** application (column header). **Next**.
   The VPN is allowed separately in step 9; this stops the account from logging in to the NAS itself.
7. **User speed limit setting:** **Next** → **Done**.
8. Open **VPN Server → Privilege**.
9. On the new user's row: tick **OpenVPN** only; untick **PPTP** and **L2TP/IPSec**. Make sure every
   other user (including administrators) has **OpenVPN** unticked unless they need the VPN. **Save**.

### 10.3 Hand everything over
Give the person, **in person or by phone (never in a group chat)**:
- the **VMTM code** (10.1)
- if they work outside the office: their **VPN user name and password** (10.2) and the
  **`VMTM-7FRAMES.ovpn`** file (by company e-mail or USB stick)

Then they follow Part 11 on their devices.

**Check:** the person shows **Active** on the Staff page after they've set their password.

---

## Part 11 — Set up each staff device

### First, the VMTM password (once per person)
1. Open VMTM: in the office **`http://192.168.1.3:8000`**, outside with the VPN on
   **`http://10.8.0.1:8000`**.
2. Click **Set or reset password** → **I already have a code**.
3. Enter the company e-mail, the 6-digit code and a new password (twice) → **Save password**. Then log
   in.

### Windows laptop or PC
**For use outside the office:**
1. Go to **https://openvpn.net/client/** → download **OpenVPN Connect for Windows** → run it → **Next**
   until it's installed.
2. Open **OpenVPN Connect** → agree to the terms → **Upload File** tab → **Browse** → choose
   **`VMTM-7FRAMES.ovpn`**.
3. **Username:** their VPN user name (e.g. `priya.vpn`). Tick **Save password** and enter the VPN
   password. Click **Connect** (or **Add**, then switch it on).
4. The switch turns green: **Connected**.

**VMTM shortcut:** open **Edge** or **Chrome** at the right address (above), then
**Edge: ⋯ → Apps → Install this site as an app**, or **Chrome: ⋮ → Cast, save and share → Install page
as app**. Name it **VMTM** (office) or **VMTM (away)**. It appears in the Start menu.

### iPad
1. **App Store** → search **OpenVPN Connect** → **Get**.
2. Get the file onto the iPad: open the company e-mail with **`VMTM-7FRAMES.ovpn`**, tap the attachment
   → **Share** button → **OpenVPN** (if not in the list: **Save to Files**, then in OpenVPN Connect tap
   **Upload File → Browse** and pick it).
3. Tap **Add**. **Username:** their VPN user name; tick **Save password**, enter it → **Connect**.
4. iPad asks **"OpenVPN would like to add VPN configurations"** → **Allow** → enter the iPad passcode.
5. The switch shows **Connected**.

**VMTM shortcut:** open **Safari** at the right address → **Share** button (square with arrow) →
**Add to Home Screen** → name it **VMTM** or **VMTM (away)** → **Add**.

### Android tablet
1. **Google Play** → search **OpenVPN Connect** → **Install**.
2. Download the **`VMTM-7FRAMES.ovpn`** attachment from the company e-mail.
3. Open OpenVPN Connect → **Upload File** → **Browse** → **Downloads** → choose the file → **Import**.
4. **Username:** their VPN user name; tick **Save password**, enter it → **Add**.
5. Switch it on. Android asks **"Connection request"** → **OK**. It shows **Connected**.

**VMTM shortcut:** open **Chrome** at the right address → **⋮ → Add to Home screen** (or **Install
app**) → **Install**.

### Which address when?
| Where | VPN | VMTM address |
|---|---|---|
| In the office (office Wi-Fi or cable) | **Off** | `http://192.168.1.3:8000` |
| Anywhere else (home, site, mobile data) | **On** | `http://10.8.0.1:8000` |

Two shortcuts (**VMTM** and **VMTM (away)**) make this easy. Each one asks for the VMTM login once.

**Test the VPN properly once:** on a phone or tablet, **turn Wi-Fi off** (so it uses mobile data, like
being outside), switch the VPN on and open `http://10.8.0.1:8000`. If VMTM appears, the outside access
works.

**Also set on every device:** a screen lock (PIN, Face ID, fingerprint or Windows Hello). Anyone who
picks up an unlocked, connected device could open VMTM.

---

## Part 12 — Backups (do this before entering real client data)

### 12.1 Nightly backup of the database
1. **Control Panel → Task Scheduler → Create → Scheduled Task → User-defined script.**
2. On the **General** tab:
   - **Task:** `VMTM nightly backup`
   - **User:** `root`
3. On the **Schedule** tab: **Run on the following days: Daily**, **Time: 01:30**.
4. On the **Task Settings** tab, in **User-defined script**, paste:
   ```
   sh /volume1/docker/vmtm/app/deploy/backup.sh
   ```
5. Click **OK**.
6. Test it now: select the task, then click **Run**. After a minute, open File Station → **docker →
   vmtm → backups**. A file `vmtm_YYYY-MM-DD_HHMM.dump` should be there. Backups older than 30 days
   are removed automatically.

### 12.2 A copy away from the NAS (protects against a broken NAS, theft or fire)
1. **Package Center** → install **Hyper Backup** → **Open**.
2. Click **+ → Data backup task**.
3. Choose where to:
   - **Synology C2 Storage**: online, paid. Sign in or create a C2 account; recommended.
   - **Local folder & USB**: a USB disk you keep somewhere else.
4. Select the folders **docker → vmtm → backups** and **docker → vmtm → app → deploy** (this contains
   `.env`).
5. Click **Next**. Turn on **Enable client-side encryption** and choose an encryption password.
   **Store it in the password manager.** Without it, the backup can't be opened.
6. Set the schedule to daily, after 01:30 (e.g. 03:00). Click **Done**, then **Back up now** once.

### 12.3 A UPS (recommended)
A small UPS for the NAS and the router keeps VMTM running through short power cuts and protects the
database from sudden switch-offs.

---

## Part 13 — Security checklist (10 minutes)

- [ ] **Router:** only **UDP 1194** is forwarded to the NAS. Nothing forwards 5000, 5001, 8000 or 443.
- [ ] **DSM → Control Panel → External Access → Router Configuration:** the list is empty (the NAS
      must not open ports by itself).
- [ ] **DSM → Control Panel → External Access → QuickConnect:** QuickConnect makes the NAS's login
      page reachable from the internet. **Untick "Enable QuickConnect"** and click **Apply**, unless
      someone truly needs it.
- [ ] **VPN Server:** PPTP and L2TP/IPSec are off. On **Privilege**, only staff VPN accounts have
      **OpenVPN** ticked.
- [ ] **Auto block** is on (Part 9.5).
- [ ] **DSM → Control Panel → User & Group:** the built-in user **admin** is **Disabled**. Every NAS
      user has a strong password. Staff VPN accounts have **No access** to folders and **Deny** on
      applications.
- [ ] **Secure SignIn (Part 2)** is on for every NAS administrator. If you choose to *enforce* two-step
      sign-in (**Control Panel → Security → Account → 2-Factor Authentication**), enforce it for the
      **administrators** group only. OpenVPN Connect can't answer a two-step prompt, so staff VPN
      accounts must not be included.
- [ ] **DSM is up to date:** **Control Panel → Update & Restore** → install updates, and set it to
      install important updates automatically. The VPN is the one open door, so keep it patched.
- [ ] The two VMTM secrets, the VMTM administrator password and the Hyper Backup encryption password
      are in a password manager.

---

## Part 14 — Administrator's handbook

Keep this part for later. It covers everything the VMTM administrator does after set-up.

### Everyday tasks
| Situation | What to do |
|---|---|
| **New staff member** | Part 10 (VMTM account, plus VPN account if they work outside), then Part 11 on their devices |
| **Someone forgot their VMTM password** | VMTM → **Staff** → their row → **Send password code**. Without e-mail the code appears on your screen; give it to them in person. They choose **Set or reset password → I already have a code** |
| **"Account locked"** (5 wrong passwords) | It unlocks by itself after 15 minutes, or VMTM → **Staff** → **Unlock** |
| **New code expired** (72 hours) | VMTM → **Staff** → **Send new code** |
| **Someone forgot their VPN password** | DSM → **Control Panel → User & Group** → their `.vpn` user → **Edit** → new password → give it to them in person |
| **Someone leaves the company** | 1. VMTM → **Staff** → **Disable** (logged out at once; their saved tests and reports stay). 2. DSM → **User & Group** → their `.vpn` user → **Edit** → tick **Disable this account** → **Save** |
| **A device is lost or stolen** | Change that person's **VPN password** (DSM) and ask them to change their VMTM password (**Send password code**). If it was a laptop with saved VPN and VMTM passwords, do both today |
| **Give someone administrator rights** | VMTM → **Staff** → **Make admin**. VMTM always keeps at least one active administrator; you can't remove your own rights |
| **The VMTM administrator leaves** | First make the new person an administrator (row above), then disable the old account |
| **Who is on the VPN right now?** | DSM → **VPN Server → Connection List** (you can also disconnect someone there). **Log** shows past connections |

### Monthly checks (10 minutes)
- [ ] **File Station → docker → vmtm → backups**: there are recent `vmtm_…dump` files (one per night).
- [ ] **Hyper Backup**: the last backup says **Successful**.
- [ ] **Container Manager → Container**: `vmtm-server-1` and `vmtm-db-1` are **Running**.
- [ ] **VMTM → Staff**: nobody is listed who has left; every leaver shows **Disabled**.
- [ ] **VPN Server → Privilege** and **User & Group**: no VPN accounts for people who have left.
- [ ] **DSM → Control Panel → Update & Restore**: no pending updates.

### Adding e-mail later (optional)
So that VMTM e-mails the codes itself, including "forgot password":
1. Ask your e-mail provider for the SMTP details of a sending mailbox, e.g. `no-reply@7frames.co.in`.
   The provider table is in `docs/DEPLOYMENT.md`.
2. Make the `.env` file again in Notepad as in Part 5.2, now with the SMTP lines filled in, and upload
   it with **Overwrite**.
3. **Container Manager → Project → vmtm → Action → Stop**, then **Action → Start**.

### Restarts and updates
- **Restarting the NAS** is fine. VMTM and the VPN start again by themselves.
- **Updating VMTM to a new version:**
  1. In File Station, open **docker → vmtm**. Right-click **app → Rename** → `app-old`.
  2. Download the new `main.zip`, upload it to **docker → vmtm**, then right-click it →
     **Extract → Extract here**. Rename the new **`model_spm-main`** folder to **`app`**.
  3. Bring your settings across. Open **app-old → deploy**, right-click **`.env` → Copy to** →
     choose **docker → vmtm → app → deploy** → **OK**.
  4. **Container Manager → Project → vmtm → Action → Build.** When it finishes, staff just reload the
     page.
  5. When everything works, delete **app-old** and the zip.

  Database changes are applied automatically. **Never delete old images** in Container Manager →
  Image (`vmtm-server`). They're kept so old projects can be reproduced on the exact version that
  made their report.

---

## If something goes wrong

| Problem | Check |
|---|---|
| VMTM doesn't open in the office | Container Manager → Container: both **Running**? Right address `http://192.168.1.3:8000`? |
| OpenVPN Connect can't connect from outside | Part 0 (public IP); Part 8.2 rule saved and on; DDNS status **Normal** (Part 7); `remote` line in the `.ovpn` file has the DDNS name |
| "AUTH_FAILED" in OpenVPN Connect | Wrong VPN user name or password; **VPN Server → Privilege** has **OpenVPN** ticked for that user; the account isn't disabled; the IP isn't auto-blocked (**Control Panel → Security → Protection → Allow/Block List**) |
| VPN connected but `http://10.8.0.1:8000` doesn't open | VPN Server → OpenVPN: **Dynamic IP address** is `10.8.0.1`? Tell me, and send a screenshot of that page |
| VMTM says "Cannot reach the VMTM server" | Outside the office: switch the VPN on. In the office: switch the VPN off and use the office address |

Otherwise send a screenshot of:
- **Container Manager → Container → vmtm-server-1 → Details → Log** (the last lines),
- **VPN Server → Log**, or
- the error message on the screen,

and say which Part and step you were on. **Never send the contents of `.env`**, the `.ovpn` file or
any password.
