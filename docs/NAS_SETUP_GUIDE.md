# Putting VMTM on the office Synology NAS — a guide for first-timers

This guide takes you from zero to VMTM running on the office NAS and opening on any staff device:
Windows laptop or PC, iPad or Android tablet, in the office or outside it. You don't need any
experience: every click is written out. **Do the parts in order.** Each part ends with a check, so
you know it worked before you move on.

**What you'll end up with**
- VMTM runs on the NAS, 24 hours a day.
- Staff open it at a private address like `https://office-nas.tail1234.ts.net`.
- That address works only on devices that have the **Tailscale** app (the VPN) and belong to your
  staff. To everyone else on the internet the NAS is invisible: **nothing is opened on the office
  router**.

**Time needed:** about 1½–2 hours the first time, most of it waiting for things to install.

**Before you start, have ready:**
- [ ] The NAS switched on and connected to the office router with a network cable
- [ ] A Windows PC **in the office**, on the same network as the NAS
- [ ] The NAS administrator user name and password (the one used to set up the NAS)
- [ ] The company **Google Workspace** or **Microsoft 365** login of the person who will manage
      Tailscale (if your company e-mail is neither, read the note in Part 6 first)
- [ ] Python installed on the PC (you already have it from running VMTM locally)

> Words you'll meet:
> **DSM** = the NAS's own website where you manage it.
> **Package Center** = the NAS's app store.
> **Container Manager** = the NAS app that runs VMTM.
> **Tailscale** = the VPN.
> **tailnet** = your company's private Tailscale network.

---

## Part 1 — Log in to the NAS (DSM)

1. On the office PC, open **Chrome** or **Edge**.
2. In the address bar, type **`find.synology.com`** and press Enter. Your NAS appears in the list.
   Click **Connect**.
   - If it isn't found: type the NAS address directly, for example `http://192.168.1.3:5000`. You
     mentioned `192.168.1.3` earlier; use the NAS's real IP if different.
3. If the browser warns "Not secure" or about a certificate, click **Advanced → Proceed**. This is
   normal for the NAS's own page on the office network.
4. Log in with the NAS administrator user name and password.
5. **Write down the NAS's IP address:**
   - Click the **Main Menu** (the grid icon, top-left) → **Control Panel → Network → Network
     Interface**.
   - Click **LAN 1** (or the connected one). Note the **IP address**, e.g. `192.168.1.3`. You'll
     need it below.

**Recommended: make sure the IP never changes.**
1. On that same screen, select **LAN 1 → Edit**.
2. If **"Get network configuration automatically (DHCP)"** is selected, ask whoever manages the office
   router to give the NAS a fixed address ("DHCP reservation"). It's a one-time, two-minute job for
   them. You can also continue without this for now.

**Check:** you can see the DSM desktop.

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
     new staff on screen. You can add e-mail later (Part 11).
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
   **Don't fill it in yet.** Do it in Part 8 over the secure address.

**If it doesn't appear:**
- In **Container → vmtm-server-1**, click **Details → Log**. Send me a screenshot of the last lines.
- A red line about `.env`, or "set POSTGRES_PASSWORD", means the settings file isn't in **deploy** or
  wasn't named exactly `.env`.

**Check:** the VMTM set-up page opens at `http://<NAS-IP>:8000` from an office PC.

---

## Part 6 — Create the Tailscale account (the VPN)

> **Which login?** Tailscale accounts sign in through Google, Microsoft, Apple or GitHub, or with a
> passkey. Best: create it with the company **Google Workspace** or **Microsoft 365** login, so every
> `@7frames.co.in` colleague can join easily. If your company e-mail is hosted elsewhere (e.g. Zoho),
> tell me before you continue and I'll give you the right option.
>
> **Price:** the free plan covers a small number of users. Check **tailscale.com/pricing** for your
> team size before inviting everyone.

1. On the PC, go to **https://login.tailscale.com/start**.
2. Click **Sign up with Google** (or **Microsoft**) and sign in with the company account of the
   person who will manage access, for example the VMTM administrator.
3. If it asks a few questions (how you'll use Tailscale), answer them; **"for work"** is fine.
4. It may offer to add a first device. You can skip this. The NAS comes in the next part.

**Check:** you can see the **Tailscale admin console** (`login.tailscale.com/admin`).

---

## Part 7 — Put the NAS on Tailscale and give VMTM its secure address

### 7.1 Install Tailscale on the NAS
1. In DSM: **Main Menu → Package Center** → search **Tailscale** → **Install**.
2. When it's installed, click **Open**. A Tailscale page opens. Click **Log in**.
3. A Tailscale sign-in page opens. Sign in with the **same account** as in Part 6, then click
   **Connect** to approve the NAS.
4. In the Tailscale admin console, click the **Machines** tab. The NAS is now listed, e.g.
   **`office-nas`**.

### 7.2 Two settings in the Tailscale admin console
1. **Stop the NAS from dropping off after a few months.** On the **Machines** tab, find the NAS row,
   click the **⋯** (three dots) at the right, and choose **Disable key expiry**.
2. **Turn on secure addresses.** Click the **DNS** tab:
   - Under **MagicDNS**, if it isn't already on, click **Enable MagicDNS**.
   - Under **HTTPS Certificates**, click **Enable HTTPS** and confirm.
   - Note the **Tailnet name** shown on this page, e.g. `tail1234.ts.net`.

The VMTM address will be:
**`https://<nas-machine-name>.<tailnet-name>`**, for example **`https://office-nas.tail1234.ts.net`**.
To see it exactly: **Machines → click the NAS** and look for its full domain name (it ends in
`.ts.net`). Write it down.

### 7.3 Connect the secure address to VMTM (no typing commands needed)
This tells Tailscale on the NAS: "send the secure address to VMTM". You do it once, from DSM.
1. **Main Menu → Control Panel → Task Scheduler.**
2. Click **Create → Triggered Task → User-defined script.**
3. On the **General** tab:
   - **Task:** `VMTM secure address`
   - **User:** `root`
   - **Event:** `Boot-up`
   - Make sure **Enabled** is ticked.
4. On the **Task Settings** tab, paste this into **User-defined script** (one line):
   ```
   /var/packages/Tailscale/target/bin/tailscale serve --bg http://localhost:8000
   ```
5. Click **OK**. If DSM warns about running as root, click **OK** and enter your password.
6. Now run it once straight away: in the Task Scheduler list, **select "VMTM secure address"** and
   click **Run**. Confirm with **OK**.

### 7.4 Check it from the PC
1. Install Tailscale on this PC: go to **https://tailscale.com/download**, click **Windows**, run the
   installer, and click through it. A Tailscale icon appears near the clock; you may need the
   **^** arrow to see it.
2. Click the **Tailscale icon → Log in**, and sign in with the same account. It shows **Connected**.
3. In the browser, open **`https://<your-nas-address>.ts.net`**, the address from 7.2. The first time
   it can take 10–30 seconds while the certificate is created.

You should see the VMTM **"Set up VMTM — administrator account"** page, with a padlock in the
address bar.

**If it doesn't open:**
- **Is Tailscale connected on the PC?** Look at the tray icon.
- **Did the task run?** In **Task Scheduler**, select the task, click **Action → View result**. If it
  says the option `--bg` is unknown: **Package Center → Tailscale → Update**, then **Run** the task
  again.
- **Was HTTPS enabled** in step 7.2?

**Check:** VMTM opens at the `https://…ts.net` address on the PC.

---

## Part 8 — Create the VMTM administrator and the staff accounts

1. At the secure address, on **"Set up VMTM — administrator account"**, enter:
   - **Full name**
   - Your **@7frames.co.in e-mail**
   - A **strong password**, entered twice: at least 8 characters, with letters and numbers. Better: 12+.

   Click **Create administrator account**. This page only ever appears once. From now on there's no
   open sign-up.
2. You're now logged in as the administrator. Click **Staff** at the top right.
3. For each colleague, under **Add a staff member**: enter their **Full name** and **company e-mail**
   (tick **Administrator** only for someone who should also manage staff), then click **Add and send
   code**.
4. Because e-mail isn't set up yet, VMTM shows a **6-digit code** on screen. Give it to that person
   **directly**, in person or by phone, not in a group chat. The code is valid for 72 hours.
   If it expires, press **Send new code** next to their name.
5. Each colleague (after Part 9) opens VMTM → **Set or reset password** → **I already have a code**.
   They enter their e-mail, the code and a new password, click **Save password**, and log in.

**Check:** the Staff page lists everyone. Those who have set a password show **Active**.

---

## Part 9 — Set up each staff device

Do this once per device. Each person needs to be in your Tailscale network first:
- In the **Tailscale admin console → Users → Invite users**, enter their e-mail and click **Send
  invites**. They receive an e-mail and accept it.
- With a company Google Workspace or Microsoft 365 account, colleagues on the same domain may be able
  to join just by signing in.

### Windows laptop or PC
1. Go to **https://tailscale.com/download → Windows**, then install.
2. **Tailscale icon (near the clock) → Log in** with their company account. It shows **Connected**.
3. Open **Edge** or **Chrome** and go to the VMTM address (`https://…ts.net`).
4. Optional, so it looks like an app:
   - **Edge:** **⋯ → Apps → Install VMTM**
   - **Chrome:** **⋮ → Cast, save and share → Install page as app**

   An icon appears in the Start menu.

### iPad
1. **App Store** → search **Tailscale** → **Get**.
2. Open Tailscale → **Get started / Log in** → sign in with the company account.
3. When iPad asks **"Tailscale would like to add VPN configurations"**, tap **Allow**, then enter the
   iPad passcode.
4. Make sure the switch in Tailscale is **On (Connected)**.
5. Open **Safari** and go to the VMTM address.
6. Tap the **Share** button (square with arrow) → **Add to Home Screen** → **Add**. A VMTM icon
   appears on the home screen.

### Android tablet
1. **Google Play** → search **Tailscale** → **Install**.
2. Open Tailscale → **Get started / Sign in** → sign in with the company account.
3. When Android asks **"Connection request — Tailscale wants to set up a VPN"**, tap **OK**.
4. Make sure it shows **Connected**.
5. Open **Chrome** and go to the VMTM address.
6. Tap **⋮ → Add to Home screen** (or **Install app**) → **Install**.

**Every time staff use VMTM:** Tailscale must be connected. This works in the office, at home or at a
client's site, on Wi-Fi or mobile data. If VMTM says it **"cannot reach the server"**, open the
Tailscale app and connect.

**Also set on every device:** a screen lock (PIN, Face ID, fingerprint or Windows Hello). Anyone who
picks up an unlocked, connected device could open VMTM.

---

## Part 10 — Backups (do this before entering real client data)

### 10.1 Nightly backup of the database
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

### 10.2 A copy away from the NAS (protects against a broken NAS, theft or fire)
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

### 10.3 A UPS (recommended)
A small UPS for the NAS and the router keeps VMTM running through short power cuts and protects the
database from sudden switch-offs.

---

## Part 11 — Security checklist (10 minutes)

- [ ] **Router:** no port forwarding to the NAS. If someone manages the router, ask them to confirm
      that nothing forwards to `192.168.1.3` (or your NAS IP), especially ports 5000, 5001, 8000
      and 443.
- [ ] **DSM → Control Panel → External Access → Router Configuration:** the list is empty.
- [ ] **DSM → Control Panel → External Access → QuickConnect:** QuickConnect makes the NAS's login
      page reachable from the internet. If nobody needs it, **untick "Enable QuickConnect"** and
      click **Apply**. If staff use it for other Synology apps (Drive, Photos), use those over
      Tailscale instead, then turn it off.
- [ ] **DSM → Control Panel → User & Group:** the built-in user **admin** is **Disabled**, and every
      NAS user has a strong password.
- [ ] Secure SignIn (Part 2) is on for every NAS administrator.
- [ ] The two VMTM secrets and the Hyper Backup encryption password are in a password manager.
- [ ] When someone leaves:
  - VMTM → **Staff → Disable**
  - Tailscale admin console → **Users → ⋯ → Remove**

### Adding e-mail later (optional)
So that VMTM e-mails the codes itself, including "forgot password" for staff:
1. Ask your e-mail provider for the SMTP details of a sending mailbox, e.g. `no-reply@7frames.co.in`.
   The provider table is in `docs/DEPLOYMENT.md`.
2. Edit `.env`: make the new file in Notepad as in 5.2, now with the SMTP lines filled in, and upload
   it with **Overwrite**.
3. **Container Manager → Project → vmtm → Action → Stop**, then **Action → Start**.

---

## Part 12 — Day-to-day and updates

- **Restarting the NAS** is fine. VMTM and the secure address start again by themselves.
- **Is it running?** Container Manager → Container: `vmtm-server-1` and `vmtm-db-1` show **Running**.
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

Send a screenshot of:
- **Container Manager → Container → vmtm-server-1 → Details → Log** (the last lines), or
- the error message on the screen,

and say which Part and step you were on. **Never send the contents of `.env`** or your passwords.
