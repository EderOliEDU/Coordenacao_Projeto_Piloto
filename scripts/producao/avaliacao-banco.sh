#!/bin/bash
set -Eeuo pipefail
[[ $(hostname -s) == semecel01 ]] || { echo 'Migração exclusiva do banco de Produção.'; exit 1; }
: "${FONICA_RELEASE_DIR:?Use fonica-update executar}"
umask 077
exec 8>/run/lock/fonica-update-db.lock
flock -n 8 || { echo 'Outra atualização do banco está em execução.'; exit 1; }
backup=/var/backups/projeto-piloto/avaliacao-$(date -u +%Y%m%dT%H%M%SZ)
install -d -o postgres -g postgres -m 700 "$backup"
runuser -u postgres -- pg_dump -Fc -d projPiloto -f "$backup/producao.dump"
runuser -u postgres -- pg_restore --list "$backup/producao.dump" >/dev/null
sha256sum "$backup/producao.dump" > "$backup/producao.dump.sha256"
{
  for migration in \
    2026-11-26-avaliacao-01-acessos.sql \
    2026-11-26-avaliacao-02-formularios.sql \
    2026-11-26-avaliacao-03-perfil-professor.sql \
    2026-11-25-q7-escreve-nao-escreve.sql; do
    sed -e '/^BEGIN;$/d' -e '/^COMMIT;$/d' "$FONICA_RELEASE_DIR/docs/migracoes-prod/$migration"
  done
} | runuser -u postgres -- psql -X -1 -v ON_ERROR_STOP=1 -d projPiloto > "$backup/migracao.log" 2>&1
echo "Migração concluída. Backup: $backup"
