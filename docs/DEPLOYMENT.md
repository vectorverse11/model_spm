# VMTM — Windows application and NAS server: setup and deployment

VMTM has two parts:

| Part | Where it runs | What it does |
|---|---|---|
| **VMTM desktop app** (`desktop/`) | Each Windows PC | Splash, login, material set-up, test selection, client, inputs and results side by side, reports |
| **VMTM server** (`server/` + the engines in the repository root) | Synology NAS, in Docker | Accounts and password-reset e-mails, the database, all calculations and the PDF reports |

The desktop app never calculates by itself. It sends the inputs to the server, so every PC
uses the same, versioned engine, and everything is stored in one place on the NAS.

```
 Windows PCs (VMTM app)  ──HTTPS / HTTP, office LAN──▶  NAS: vmtm-server ──▶ vmtm-db (PostgreSQL)
                                                              │
                                                              └──SMTP──▶ company mail server (OTP e-mails)
```

---

## 1. What you need

| # | Item | Why | Who provides it |
|---|---|---|---|
| 1 | **Database: PostgreSQL 16** | Stores users, clients, tests, every saved revision (inputs + results + software version) and the PDF reports | Runs automatically as the `db` container (no installation of your own) |
| 2 | **A mailbox that can send e-mail over SMTP**, e.g. `no-reply@7frames.co.in` | Sends the 6-digit password-reset code (OTP) | Your mail provider. You need: SMTP host, port, security (STARTTLS or SSL), user name and an **app password** |
| 3 | **Outgoing SMTP allowed from the NAS** (port 587 or 465) | So the server can reach the mail server | Office router / firewall |
| 4 | **Two random secrets**: `POSTGRES_PASSWORD` and `JWT_SECRET` | Database password and the key that signs logins | You generate them (command in `.env.example`) |
| 5 | **Container Manager** on the NAS (DSM 7.2 or later) | Runs the two containers | DSM Package Center |
| 6 | **Section catalogue** (uprights, beams, hook connectors) | Fills "Select from list" | You (see section 6) |
| 7 | Recommended: **HTTPS** through the DSM reverse proxy | Passwords and client data are encrypted on the network | DSM (section 4) |
| 8 | Recommended: **Hyper Backup to Synology C2** | Off-NAS copy of the nightly database backup | DSM (section 5) |

SMTP settings for common providers:

| Provider | SMTP_HOST | SMTP_PORT | SMTP_SECURITY | Password |
|---|---|---|---|---|
| Google Workspace | smtp.gmail.com | 587 | starttls | App Password (needs 2-step verification) |
| Microsoft 365 | smtp.office365.com | 587 | starttls | Mailbox password; SMTP AUTH must be enabled for the mailbox |
| Zoho Mail (India) | smtp.zoho.in | 465 | ssl | App-specific password |

**Checklist**
- [ ] SMTP host, port, security, user and app password for the sending mailbox
- [ ] Container Manager installed
- [ ] Two secrets generated and kept in a password manager

---

## 2. Install the server on the NAS

1. In DSM, create the folder `docker/vmtm` on volume 1. Inside it, create `pgdata` and `backups`.
2. Download the repository zip (`main.zip`) and unzip it to `/volume1/docker/vmtm/app`.
   `docker-compose.yml` should then be at `/volume1/docker/vmtm/app/deploy/docker-compose.yml`.
3. In `/volume1/docker/vmtm/app/deploy`, copy `.env.example` to `.env` and fill in every value.
   Generate each secret with:
   ```bash
   python -c "import secrets; print(secrets.token_urlsafe(32))"
   ```
4. **Container Manager → Project → Create.** Set:
   - Name: `vmtm`
   - Path: `/volume1/docker/vmtm/app/deploy`
   - Source: *use the existing docker-compose.yml*

   The first start builds the server image. All the Python packages it needs are available
   pre-built for the DS223's ARM processor, so nothing is compiled. It takes a few minutes.
5. Check that the server is running. From any office PC, open `http://<NAS-IP>:8000/health`.
   It should show `{"status":"ok","version":"1.0.0",...}`.
6. The server prints any setting problems in its log (**Container Manager → Container →
   vmtm-server-1 → Log**), for example a missing `SMTP_HOST`.

The same steps over SSH:
```bash
cd /volume1/docker/vmtm/app/deploy
sudo docker compose up -d --build
sudo docker compose logs -f server
```

**Checklist**
- [ ] `/health` answers from an office PC
- [ ] The log shows no `SETTINGS:` warnings
- [ ] `.env` is readable only by administrators (it holds passwords)

---

## 3. Install the desktop app on each Windows PC

1. On GitHub, open **Actions → "Desktop app (Windows installer)" → the latest successful run**.
   Download the artifact **VMTM-Windows-installer**. It contains `VMTM-Setup-1.0.0.exe`.
   You can also start a new build there with **Run workflow**.
2. Run the installer on each PC. It is not code-signed, so Windows SmartScreen may show
   "Windows protected your PC". Click **More info → Run anyway**. (A code-signing
   certificate removes this warning. It is optional.)
3. Start **VMTM**. On the login screen, click **Server settings** and enter the server address,
   for example `https://vmtm.7frames.local` or `http://192.168.1.20:8000`. Then click
   **Save and test connection**.
4. Each user signs up with their `@7frames.co.in` address. Only that domain is accepted.

**Checklist**
- [ ] Installer downloaded from the latest green run
- [ ] Server address saved on each PC ("Connected — server software v…")
- [ ] Each user has signed up and logged in once

---

## 4. Security

- **HTTPS (recommended).** In DSM, go to **Control Panel → Login Portal → Advanced → Reverse Proxy → Create**:
  - Source: HTTPS, host `vmtm.<your-domain>`, port 443
  - Destination: HTTP, `localhost`, port 8000

  Then assign a certificate under **Control Panel → Security → Certificate**, and use the
  `https://` address in the app.
- **Keep it on the office network.** In **Control Panel → Security → Firewall**, allow port
  8000 (or 443) only from the office subnet. Do not forward these ports on the router.
- Passwords are stored as bcrypt hashes. Password-reset codes:
  - are stored only as a keyed hash
  - expire after 10 minutes
  - allow at most 5 tries
  - can be re-sent only after 60 seconds
- The "forgot password" screen gives the same answer whether or not an account exists.
- **To disable a user** (for example someone leaving), run:
  ```bash
  sudo docker exec -it vmtm-db-1 psql -U vmtm -d vmtm -c "update users set is_active=false where email='name@7frames.co.in';"
  ```

---

## 5. Backups (data-loss protection)

The NAS has a single disk, so a backup *off* the NAS is essential.

1. **Nightly database dump.** In DSM, go to **Control Panel → Task Scheduler → Create →
   Scheduled Task → User-defined script**:
   - User: `root`
   - Schedule: daily, 01:30
   - Script:
     ```bash
     sh /volume1/docker/vmtm/app/deploy/backup.sh
     ```
   The script writes `backups/vmtm_YYYY-MM-DD_HHMM.dump` and keeps 30 days of dumps.
2. **Off-NAS copy.** In **Hyper Backup**, create a task to **Synology C2 Storage** that
   includes `/docker/vmtm/backups` and `/docker/vmtm/app/deploy/.env`, and enable
   client-side encryption.
3. **Test a restore** once, into a scratch database:
   ```bash
   sudo docker exec -it vmtm-db-1 createdb -U vmtm vmtm_restore_test
   sudo docker exec -it vmtm-db-1 pg_restore -U vmtm -d vmtm_restore_test /backups/<file>.dump
   ```

**Checklist**
- [ ] A dump file appears in `backups/` the next morning
- [ ] Hyper Backup to C2 succeeds
- [ ] One test restore done

---

## 6. Section catalogue (Select from list) and steel grades

The catalogue lives in the database. It is first filled from `server/vmtm/seed_data.json`
(the values from the design file). To add or update entries, write a JSON file in the same
format, with only the keys you need:

```json
{
  "UPRIGHT_DATA":   [{"label": "Upright 90 x 1.6mm", "type": "90 x 1.6", "D": 65.2, "W": 90, "b": 51.8, "t": 1.6, "code": "PI1"}],
  "BEAM_DATA":      [{"label": "RFB 100 - 1.5mm", "type": "RFB 100", "H": 100, "W": 50, "t": 1.5, "code": "ELLI"}],
  "CONNECTOR_DATA": [{"label": "4 Lip Connector", "type": "4 Lip Connectors", "lips": 4, "H": 230, "D": 63, "W": 41, "t": 4, "code": "4L"}]
}
```

Load it with:
```bash
sudo docker cp my_sections.json vmtm-server-1:/tmp/my_sections.json
sudo docker exec vmtm-server-1 python -m vmtm.seed --file /tmp/my_sections.json
```

Entries are matched by `label` (sections) or `grade` (steel). Existing entries are updated,
and new ones are added. The app shows them after the next login.

---

## 7. Versions and exact reproduction

- The version is in the `VERSION` file (now `1.0.0`). The server image is tagged with it
  (`vmtm-server:1.0.0`), and the desktop installer carries the same number.
- Every saved revision stores **all inputs**, the key results and the **software version**.
- Every PDF footer reads:
  ```
  Report R-0007 · Project P-2026-0142 · Software v1.3.0 · Generated 21-10-2026 14:32 by A. Sharma
  ```
  The PDF itself and its SHA-256 are stored in the database.
- The server only issues a report for a revision saved with its own version. A revision
  from an older version can be:
  - reproduced on that version's server, or
  - saved again to create a new revision with the current version.

**Releasing a new version**
1. Change the engines or the app.
2. Raise `VERSION` and `desktop/package.json` `version` to the same number (CI checks that
   they match).
3. Merge to `main`. CI builds the new Windows installer.
4. On the NAS, unzip the new code into `app`, set `VMTM_VERSION` in `.env`, then run:
   ```bash
   sudo docker compose up -d --build
   ```

**Keep the old images.** Never run `docker image prune -a`. `docker image ls vmtm-server`
lists the versions you have.

**To re-run an old project on its exact version** (for example v1.0.0), start that image
next to the current one, on port 8001:
```bash
sudo docker run -d --rm --name vmtm-v1.0.0 --network vmtm_default -p 8001:8000 \
  --env-file /volume1/docker/vmtm/app/deploy/.env \
  -e DATABASE_URL="postgresql+psycopg://vmtm:<POSTGRES_PASSWORD>@db:5432/vmtm" \
  vmtm-server:1.0.0
```
Then point one PC's app at `http://<NAS-IP>:8001`, open the project and run it. If a later
version changed the database tables, restore that period's backup into a separate database
and point `DATABASE_URL` at it instead. Stop the old server with:
```bash
sudo docker stop vmtm-v1.0.0
```

---

## 8. Development (for whoever maintains the code)

```bash
# server (SQLite file in the repository root; OTP codes printed in the console)
pip install -r requirements.txt -r server/requirements-dev.txt
cd server && DEV_MAIL_ECHO=1 uvicorn vmtm.main:app --reload --port 8000

# desktop app (in a second terminal)
cd desktop && npm install
npm run dev                  # in the browser, at http://localhost:5173
npm run build && npx electron .   # as the desktop app

# tests
python -m pytest -q tests                # engines
cd server && python -m pytest -q tests   # API (SQLite; set VMTM_TEST_DATABASE_URL to use PostgreSQL)
```

The Streamlit app (`streamlit run app.py`) still works as before. It uses the same engines.
