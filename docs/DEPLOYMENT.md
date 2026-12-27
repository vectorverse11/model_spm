# VMTM web app on the Synology NAS, reached over the Synology VPN Server (OpenVPN)

VMTM is a **web application**. It runs on the office Synology NAS, and staff open it in a browser on:
- Windows laptops and PCs (Edge or Chrome)
- iPads (Safari)
- Android tablets (Chrome)

In the office, staff open `http://<NAS-IP>:8000`. Outside the office, they connect the free
**OpenVPN Connect** app to the NAS's own **Synology VPN Server** and open `http://10.8.0.1:8000`.
Only the VPN port (**UDP 1194**) is forwarded on the office router; VMTM and DSM are never exposed to
the internet. Everything used is free.

```
 In the office:   browser ──────── office LAN ───────────────▶ NAS :8000
 Outside:         browser ── OpenVPN (encrypted, UDP 1194) ──▶ NAS VPN Server (10.8.0.1) ──▶ :8000
                                                                     │
                                       vmtm-server (web app + calculations + PDF reports)
                                                                     │
                                       vmtm-db (PostgreSQL: staff, clients, tests, reports)
```

| Part | Technology | Where |
|---|---|---|
| Screens | React (in `desktop/src`), built into the server image | served by the NAS |
| Server | FastAPI (Python) + the calculation engines | NAS, Docker container `vmtm-server` |
| Database | PostgreSQL 16 | NAS, Docker container `vmtm-db` |
| VPN | Synology VPN Server (OpenVPN) + Synology DDNS | NAS; OpenVPN Connect on every staff device used outside the office |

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
| 1 | **Synology NAS** with DSM 7.2 or later | Container Manager and VPN Server packages from Package Center |
| 2 | **An administrator account on the NAS** | To install packages and use SSH |
| 3 | **A public IPv4 address** on the office internet connection (not CGNAT), and access to the router | To forward UDP 1194 to the NAS and reserve the NAS's LAN address |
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

## 4. Access from outside the office: Synology VPN Server (OpenVPN)

Click-by-click version: [NAS_SETUP_GUIDE.md](NAS_SETUP_GUIDE.md), Parts 0 and 7–11.

1. **Public IP:** the router's WAN IP must equal the address whatismyip.com shows. If not (CGNAT),
   ask the internet provider for a public IP.
2. **DDNS:** Control Panel → External Access → DDNS → Add → Synology, e.g. `7frames-vmtm.synology.me`.
3. **Router:** DHCP reservation for the NAS; forward **UDP 1194 → NAS:1194**. Forward nothing else.
4. **VPN Server** package → **OpenVPN**:
   - enable; dynamic IP `10.8.0.1`; port 1194 UDP; AES-256-GCM (or AES-256-CBC); SHA512
   - compression **off**; "Allow clients to access server's LAN" **off** (clients reach only the NAS)
   - PPTP and L2TP/IPSec **off**
5. **Export configuration** → in `VPNConfig.ovpn` replace `YOUR_SERVER_IP` in the `remote` line with
   the DDNS name → distribute it (inside the company) as `VMTM-7FRAMES.ovpn`.
6. **Per staff member who works outside:** a DSM user (e.g. `priya.vpn`) in group *users* with
   **No access** to every shared folder and **Deny** on every application; then VPN Server →
   **Privilege** → **OpenVPN** only.
7. **Auto block:** Control Panel → Security → Protection → 10 attempts in 5 minutes, expire after 1 day.
8. **Devices:** OpenVPN Connect (openvpn.net/client, App Store, Google Play) → Upload File → the
   `.ovpn` → VPN user name and password. VMTM address with the VPN on: `http://10.8.0.1:8000`.
   Add both addresses to the home screen (Safari: Share → Add to Home Screen; Chrome: ⋮ → Add to
   Home screen / Install app; Edge: ⋯ → Apps → Install).

If VMTM says it cannot reach the server: outside the office, connect the VPN; in the office, use the
office address with the VPN off.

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

When someone leaves, also disable their VPN account: **DSM → Control Panel → User & Group → the user → Edit → Disable this account**.

---

## 6. Security checklist

- [ ] The router forwards **only UDP 1194** to the NAS (never 8000, 443, 5000 or 5001).
- [ ] QuickConnect and DSM's automatic router configuration (UPnP) are off.
- [ ] VPN Server: PPTP and L2TP/IPSec off; OpenVPN privilege only for staff VPN accounts; auto block on.
- [ ] Two-step sign-in (Secure SignIn) for NAS administrators. If enforced, enforce it for the
      administrators group only, because OpenVPN Connect can't answer a two-step prompt.
- [ ] DSM updates installed (the VPN is the one open door).
- [ ] `JWT_SECRET` and `POSTGRES_PASSWORD` are long random strings, stored in a password manager.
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
