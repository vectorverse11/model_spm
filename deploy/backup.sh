#!/bin/sh
# Nightly database backup. Schedule it in DSM → Control Panel → Task Scheduler
# (user: root):   sh /volume1/docker/vmtm/app/deploy/backup.sh
# Hyper Backup then copies /volume1/docker/vmtm/backups to Synology C2.
set -eu
STAMP=$(date +%Y-%m-%d_%H%M)
docker exec vmtm-db-1 pg_dump -U vmtm -d vmtm -Fc -f "/backups/vmtm_${STAMP}.dump"
# keep 30 days of dumps on the NAS
find /volume1/docker/vmtm/backups -name 'vmtm_*.dump' -mtime +30 -delete
