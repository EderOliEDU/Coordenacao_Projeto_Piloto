#!/bin/bash
set -Eeuo pipefail
[[ $(hostname -s) == semecel01 ]] || { echo 'Operação exclusiva do banco de Produção.'; exit 1; }
: "${FONICA_RELEASE_DIR:?Use fonica-update executar}"
runuser -u postgres -- psql -X -1 -v ON_ERROR_STOP=1 -d projPiloto <<'SQL'
GRANT SELECT, INSERT, UPDATE ON public.avaliacao_final_responsaveis TO userprojetopiloto;
GRANT SELECT, INSERT, UPDATE ON public.avaliacao_final_respostas TO userprojetopiloto;
SQL
echo 'Permissões necessárias da aplicação configuradas.'
