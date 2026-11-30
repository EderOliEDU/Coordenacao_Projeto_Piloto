#!/bin/bash
# Backup próprio de Produção antes da publicação. Não executa migração ou UPDATE.
set -Eeuo pipefail
[[ $(hostname -s) == semecel01 ]] || { echo 'Exclusivo do banco de Produção.'; exit 1; }
: "${FONICA_RELEASE_DIR:?Use fonica-update executar}"
umask 077
exec 8>/run/lock/fonica-update-db.lock
flock -n 8 || { echo 'Outra atualização do banco está em execução.'; exit 1; }
backup=$(mktemp -d /var/backups/projeto-piloto-transferencias-XXXXXXXX)
chown postgres:postgres "$backup"
runuser -u postgres -- pg_dump -Fc -d projPiloto -f "$backup/producao.dump"
runuser -u postgres -- pg_restore --list "$backup/producao.dump" >/dev/null
sha256sum "$backup/producao.dump" > "$backup/producao.dump.sha256"
printf '%s\n' "$FONICA_RELEASE_SHA" > "$backup/release-sha.txt"
echo "Backup de Produção validado: $backup. Nenhum dado alterado."
