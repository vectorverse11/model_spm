# VMTM web app on the Synology NAS, reached over the Tailscale VPN

VMTM is a **web application**. It runs on the office Synology NAS, and staff open it in a browser on:
- Windows laptops and PCs (Edge or Chrome)
- iPads (Safari)
- Android tablets (Chrome)

It works the same in the office and outside it. Outside the office, the **Tailscale** VPN app connects
the device securely to the NAS. **No port is opened on the office router**, so the NAS stays invisible
to the internet.

```
 Windows PC / iPad / Android tablet
   browser ── Tailscale (encrypted VPN) ──▶ NAS: Tailscale Serve (HTTPS)
                                                  │
                                                  ▼
                                    vmtm-server (web app + calculations + PDF reports)
                                                  │
                                                  ▼
                                    vmtm-db (PostgreSQL: staff, clients, tests, reports)
```

| Part | Technology | Where |
|---|---|---|
| Screens | React (in `desktop/src`), built into the server image | served by the NAS |
| Server | FastAPI (Python) + the calculation engines | NAS, Docker container `vmtm-server` |
| Database | PostgreSQL 16 | NAS, Docker container `vmtm-db` |
| VPN + HTTPS | Tailscale (Synology package) | NAS + every staff device |

> **Never deployed anything before?** Follow **[NAS_SETUP_GUIDE.md](NAS_SETUP_GUIDE.md)** instead. It's the
> same set-up, written click by click for first-timers. This page is the technical reference.

**Accounts are staff-only.** There is no open sign-up:
- The first person creates the **administrator** account.
- The administrator adds staff on the **Staff** page.
- Each new member sets their own password with a 6-digit code.

---

## 1. What you need

| # | Item | Notes |
|---|---|---|
| 1 | **Synology NAS** with DSM 7.2 or later | Container Manager and Tailscale packages from Package Center |
| 2 | **An administrator account on the NAS** | To install packages and use SSH |
| 3 | **A Tailscale account** | Sign up at tailscale.com with the company Google or Microsoft account. The free plan covers a few users; above that, Tailscale charges per user — check tailscale.com/pricing first |
| 4 | **Two random secrets**: database password and `JWT_SECRET` | Generated in step 3.3; keep them in a password manager |
| 5 | Optional: **a mailbox that can send e-mail (SMTP)**, e.g. `no-reply@7frames.co.in` | So codes for new staff and password resets are e-mailed. Without it, the administrator sees each code on the Staff page and gives it to the person |
| 6 | **Off-site backup**: Hyper Backup to Synology C2 or a USB disk | Section 7 |

SMTP settings for common providers (if you use e-mail):

| Provider | SMTP_HOST | SMTP_PORT | SMTP_SECURITY | Password |
|---|---|---|---|---|
| Google Workspace | smtp.gmail.com | 587 | starttls | App Password (needs 2-step verification) |
| Microsoft 365 | smtp.office365.com | 587 | starttls | Mailbox password; SMTP AUTH must be enabled for the mailbox |
| Zoho Mail (India) | smtp.zoho.in | 465 | ssl | App-specific password |

---

## 2. Prepare the NAS

1. **Package Center → install "Container Manager".**
2. **File Station:** in the `docker` shared folder (Container Manager creates it), create the folder
   `vmtm`, and inside it the folders `pgdata` and `backups`.
3. **Control Panel → Terminal & SNMP → tick "Enable SSH service"** (port 22). It is needed for a
   few commands below. You can switch it off again at the end.

---

## 3. Install VMTM on the NAS

1. Download the code: https://github.com/vectorverse11/model_spm/archive/refs/heads/main.zip
2. Unzip it on your PC. Upload the **contents** of the `model_spm-main` folder to
   `/docker/vmtm/app` with File Station. Check that this file exists:
   `/docker/vmtm/app/deploy/docker-compose.yml`
3. **Create the settings file.** In `/docker/vmtm/app/deploy`, make a copy of `.env.example` named
   `.env` and fill it in. To make each secret, run this on any PC with Python:
   ```
   python -c "import secrets; print(secrets.token_urlsafe(32))"
   ```
   - `POSTGRES_PASSWORD=` a new secret
   - `JWT_SECRET=` a different new secret
   - `SMTP_...` the mailbox details, or leave `SMTP_HOST=` empty to start without e-mail

   Never share or commit `.env`, because it holds passwords.
4. **Container Manager → Project → Create:**
   - Project name: `vmtm`
   - Path: `/docker/vmtm/app/deploy`
   - Source: **Use existing docker-compose.yml**

   Then click **Next → Done**. The first start builds the image: the screens, then the server. It
   takes about 5–15 minutes on the NAS. Later starts take seconds.
5. **Check it.** From a PC in the office, open `http://<NAS-IP>:8000`. The VMTM screen
   **"Set up VMTM — administrator account"** appears. Don't fill it in yet; you'll do that in step 5.1.
   If it doesn't appear, look at **Container Manager → Container → vmtm-server-1 → Log**.

The same steps over SSH, if you prefer:
```
cd /volume1/docker/vmtm/app/deploy
sudo docker compose up -d --build
sudo docker compose logs -f server
```

---

## 4. Tailscale: secure access from anywhere

### 4.1 Put the NAS on Tailscale
1. **Package Center → search "Tailscale" → Install → Open → Log in.** Sign in with the company
   Tailscale account and approve the NAS.
2. In the **Tailscale admin console** (login.tailscale.com):
   - **Machines → the NAS → ⋯ → Disable key expiry.** Without this, the NAS drops off the VPN
     after a few months.
   - **DNS → enable MagicDNS** and **enable HTTPS Certificates**.

### 4.2 Give VMTM an HTTPS address
Connect to the NAS by SSH, with PuTTY or Windows Terminal: `ssh <your-nas-admin>@<NAS-IP>`. Then run:
```
sudo tailscale serve --bg http://localhost:8000
```
If `tailscale` is not found, use the full path:
```
sudo /var/packages/Tailscale/target/bin/tailscale serve --bg http://localhost:8000
```
It prints the address, for example **`https://nas-name.tailxxxx.ts.net`**. That is the VMTM address
for all staff, and it stays the same after restarts. If the command reports an unknown option, update
the Tailscale package to the latest version (Package Center, or Tailscale's Synology instructions),
then run it again.

To check it, run `sudo tailscale serve status`.

### 4.3 Add each staff device
1. **Admin console → Users → Invite users:** invite each staff member's company e-mail.
2. On each device, install **Tailscale**:
   - Windows: tailscale.com/download
   - iPad: App Store
   - Android: Google Play

   Then sign in with the company account and leave Tailscale **connected**.
3. Open the VMTM address (`https://nas-name.tailxxxx.ts.net`) in the browser.
4. Make it one tap away:
   - **iPad (Safari):** Share → **Add to Home Screen**
   - **Android (Chrome):** ⋮ → **Add to Home screen / Install app**
   - **Windows (Edge or Chrome):** ⋯ → **Apps → Install VMTM**, or bookmark it

Staff use the same address in the office and outside it. If VMTM says it cannot reach the server,
check that Tailscale is connected.

---

## 5. First use: administrator and staff

1. Open the VMTM address. On the **"Set up VMTM — administrator account"** screen, the administrator
   enters their name, `@7frames.co.in` e-mail and a password. This screen appears only once, on a new
   installation. After that, sign-up is closed.
2. Click **Staff** (top right) → **Add a staff member** → name and e-mail → **Add and send code**.
   - **E-mail set up:** the person receives an e-mail with a 6-digit code, valid for 72 hours.
   - **No e-mail:** the code is shown on screen. Give it to the person directly, never in a group chat.
3. The staff member opens VMTM → **Set or reset password** → **I already have a code**. They enter their
   e-mail, the code and a new password, then log in.

The **Staff** page also lets the administrator:

| Action | What it does |
|---|---|
| **Send password code** | For someone who forgot their password. Without e-mail, the code is shown on screen |
| **Unlock** | After 5 wrong passwords an account is locked for 15 minutes. Unlock ends the lock early |
| **Make admin / Remove admin** | VMTM always keeps at least one active administrator |
| **Disable / Enable** | When someone leaves. They are logged out at once; their saved tests and reports keep their name |

When someone leaves, also remove them from Tailscale: **admin console → Users → ⋯ → Remove**.

---

## 6. Security checklist

- [ ] **No port forwarding** to the NAS on the office router (no 8000, 443, 5000 or 5001 from the internet).
- [ ] **Control Panel → Security → Firewall:** allow port 8000 only from the office network.
      Tailscale traffic arrives inside the NAS, so it is not affected.
- [ ] `JWT_SECRET` and `POSTGRES_PASSWORD` are long random strings, stored in a password manager.
- [ ] Tailscale key expiry is disabled for the NAS, and only staff are in the tailnet.
- [ ] SSH on the NAS switched off again when not needed.
- [ ] Each staff device has a screen lock (PIN, Face ID or Windows Hello). Anyone holding an unlocked,
      connected device can open VMTM.

What VMTM does itself:
- Passwords are stored as bcrypt hashes.
- Codes are stored only as a keyed hash. Reset codes expire after 10 minutes, invitation codes
  after 72 hours, and each code allows at most 5 tries.
- An account is locked for 15 minutes after 5 wrong passwords.
- Logins expire after 12 hours.
- Client data is never cached by the browser.
- The pages cannot be embedded in other sites.

---

## 7. Backups (data-loss protection)

1. **Nightly database dump.** **Control Panel → Task Scheduler → Create → Scheduled Task →
   User-defined script**:
   - User: `root`
   - Schedule: daily, 01:30
   - Script:
     ```
     sh /volume1/docker/vmtm/app/deploy/backup.sh
     ```
   It writes `backups/vmtm_YYYY-MM-DD_HHMM.dump` and keeps 30 days of dumps.
2. **Copy off the NAS.** In **Hyper Backup**, back up `/docker/vmtm/backups` and
   `/docker/vmtm/app/deploy/.env` to **Synology C2** (or a USB disk kept elsewhere), with client-side
   encryption on.
3. **Test a restore once**, into a scratch database:
   ```
   sudo docker exec -it vmtm-db-1 createdb -U vmtm vmtm_restore_test
   sudo docker exec -it vmtm-db-1 pg_restore -U vmtm -d vmtm_restore_test /backups/<file>.dump
   ```
4. A **UPS** for the NAS and the router keeps VMTM reachable through short power cuts.

---

## 8. Updating to a new version

1. Download the new `main.zip` and upload its contents over `/docker/vmtm/app`. Keep your `.env`.
2. If the `VERSION` file changed, set `VMTM_VERSION` in `.env` to the same number.
3. **Container Manager → Project → vmtm → Action → Build** (or over SSH:
   `sudo docker compose up -d --build` in `/volume1/docker/vmtm/app/deploy`).

Database changes are applied automatically at start-up. Staff just reload the page.

**Keep the old images.** Never run `docker image prune -a`. Each saved revision records the software
version, and the server only issues a report for a revision saved with its own version. To reproduce an
old project exactly, start that version's image next to the current one, on port 8001:
```
sudo docker run -d --rm --name vmtm-v1.0.0 --network vmtm_default -p 8001:8000 \
  --env-file /volume1/docker/vmtm/app/deploy/.env \
  -e DATABASE_URL="postgresql+psycopg://vmtm:<POSTGRES_PASSWORD>@db:5432/vmtm" \
  vmtm-server:1.0.0
```
Then open `http://<NAS-IP>:8001` from the office. Stop it afterwards with `sudo docker stop vmtm-v1.0.0`.

**Releasing a version (for whoever maintains the code):** raise `VERSION` and `desktop/package.json`
`version` to the same number (CI checks they match), then merge to `main`.

---

## 9. Section catalogue and steel grades

The catalogue is in the database:
- It starts from `server/vmtm/seed_data.json`.
- Customised sections are added when a beam test is saved with "Add these sections to the catalogue"
  ticked.
- The **Remove** button next to each list removes an entry.

To load many entries at once, write a JSON file in the same format as the seed file (only the keys you
need) and run:
```
sudo docker cp my_sections.json vmtm-server-1:/tmp/my_sections.json
sudo docker exec vmtm-server-1 python -m vmtm.seed --file /tmp/my_sections.json
```

---

## 10. Optional: Windows desktop app

The browser is the normal way to use VMTM. The Windows desktop app in `desktop/` still works: its
installer is built by GitHub Actions under **"Desktop app (Windows installer)"**. On its login screen,
choose **Server settings** and enter the VMTM address.

---

## 11. Development (for whoever maintains the code)

```
# server (SQLite file in the repository root; codes printed in the console)
pip install -r requirements.txt -r server/requirements-dev.txt
cd server && DEV_MAIL_ECHO=1 uvicorn vmtm.main:app --reload --port 8000

# screens with live reload (second terminal), at http://localhost:5173
cd desktop && npm install && npm run dev

# or the whole web app on one PC: double-click start_vmtm.bat (Windows), then http://localhost:8000

# tests
python -m pytest -q tests                # engines
cd server && python -m pytest -q tests   # API (set VMTM_TEST_DATABASE_URL to use PostgreSQL)
```
