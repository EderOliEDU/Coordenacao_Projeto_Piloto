#!/usr/bin/env bash
# Publica a página de acompanhamento das avaliações, sem alterações no banco.
set -Eeuo pipefail
umask 077
APP=/opt/projeto_piloto_app/app
EXPECTED="${FONICA_RELEASE_SHA:?Use fonica-update executar}"
[[ $EUID -eq 0 ]] || { echo 'Execute com sudo no servidor de produção.'; exit 1; }
[[ "$EXPECTED" =~ ^[0-9a-f]{40}$ ]] || { echo 'SHA inválido.'; exit 1; }
hostname -I | tr ' ' '\n' | grep -Fx '192.168.0.122' >/dev/null || { echo 'Servidor diferente da produção.'; exit 1; }
exec 9>/run/lock/fonica-update-app.lock
flock -n 9 || { echo "Outra atualização está em execução."; exit 1; }
cd "$APP"
# Arquivos de ambiente e override permanecem fora da atualização.
[[ -f compose.override.yml && -f nginx.prod.override.conf ]] || { echo 'Configuração local de produção ausente.'; exit 1; }
[[ -z "$(git diff --name-only | sed '/^nginx.prod.override.conf$/d')" && -z "$(git diff --cached --name-only)" ]] || { echo 'Há alterações locais não previstas; publicação interrompida.'; exit 1; }
git fetch "${FONICA_GITHUB_MIRROR:?}" "$EXPECTED"
[[ "$(git rev-parse FETCH_HEAD)" == "$EXPECTED" ]] || { echo 'A main diverge do release esperado.'; exit 1; }
git merge-base --is-ancestor HEAD "$EXPECTED" || { echo 'Histórico de produção divergente.'; exit 1; }
BACKUP="/opt/projeto_piloto_app/releases/acompanhamento-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP"
BEFORE="$(git rev-parse HEAD)"
printf '%s\n' "$BEFORE" > "$BACKUP/commit-before.txt"
cp -p compose.override.yml nginx.prod.override.conf "$BACKUP/"
find . -maxdepth 2 -type f \( -name '.env' -o -name '.env_*' -o -name '.env.*' \) -exec sha256sum {} + > "$BACKUP/env.sha256"
tar --exclude='*/node_modules' --exclude='*/dist' -czf "$BACKUP/code-before.tar.gz" backend frontend docs scripts .git
tag="rollback-acompanhamento-$(date +%Y%m%d%H%M%S)"
docker image tag "$(docker inspect -f '{{.Image}}' app-backend-prod-1)" "app-backend-prod:$tag"
docker image tag "$(docker inspect -f '{{.Image}}' app-frontend-prod-1)" "app-frontend-prod:$tag"
printf '{"services":{"backend-prod":{"image":"app-backend-prod:%s"},"frontend-prod":{"image":"app-frontend-prod:%s"}}}\n' "$tag" "$tag" > "$BACKUP/rollback.compose.json"
SOURCE_CHANGED=0
rollback() {
  local code=$?
  trap - ERR
  if [[ $SOURCE_CHANGED -eq 1 ]]; then
    echo 'Restaurando código e imagens anteriores; banco e áudios preservados.'
    if [[ "$(git rev-parse HEAD)" == "$EXPECTED" ]]; then
      git update-ref HEAD "$BEFORE" "$EXPECTED" || echo 'Falha ao restaurar a referência Git anterior.'
    fi
    git restore --source="$BEFORE" --staged --worktree -- . || echo 'Falha ao restaurar os arquivos versionados.'
    cp -p "$BACKUP/nginx.prod.override.conf" nginx.prod.override.conf
    docker compose -f compose.yml -f compose.override.yml -f "$BACKUP/rollback.compose.json" --profile prod up -d --no-deps --no-build --pull never frontend-prod || true
  fi
  echo "Publicação interrompida. Backup: $BACKUP"
  exit "$code"
}
trap rollback ERR
git restore -- nginx.prod.override.conf
SOURCE_CHANGED=1
git merge --ff-only "$EXPECTED"
cp -p "$BACKUP/nginx.prod.override.conf" nginx.prod.override.conf
cmp compose.override.yml "$BACKUP/compose.override.yml"
sha256sum --check "$BACKUP/env.sha256"
docker compose --profile prod config --quiet
# Compile antes de substituir os serviços em execução.
docker compose --profile prod build frontend-prod
docker compose --profile prod up -d --no-deps --no-build frontend-prod
for attempt in {1..15}; do
  health="$(curl -s --max-time 5 http://127.0.0.1:5173/api/health || true)"
  front="$(curl -s --max-time 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:5173/inicio || true)"
  auth="$(curl -s --max-time 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:5173/api/superadmin/alunos || true)"
  if [[ "$health" == *'"ok":true'* && "$front" == 200 && "$auth" == 401 ]]; then break; fi
  sleep 2
done
[[ "$health" == *'"ok":true'* && "$front" == 200 && "$auth" == 401 ]]
docker exec app-frontend-prod-1 nginx -t
docker exec app-frontend-prod-1 sh -c 'grep -l "acompanhamento-resultados" /usr/share/nginx/html/assets/*.css >/dev/null && grep -l "Acompanhamento das avaliações" /usr/share/nginx/html/assets/*.js >/dev/null'
docker exec app-frontend-prod-1 sh -c 'grep -l "pif-fonica-navigation" /usr/share/nginx/html/assets/*.css >/dev/null && grep -l "pif-fonica-navigation" /usr/share/nginx/html/assets/*.js >/dev/null'

docker exec app-frontend-prod-1 test -s /usr/share/nginx/html/logo_instrucao_fonica.svg
docker exec app-frontend-prod-1 sh -c 'grep -l "logo_instrucao_fonica.svg" /usr/share/nginx/html/assets/*.js >/dev/null'

for endpoint in /api/superadmin/alunos/1/transferencia /api/avaliacao-final/cadastros/alunos/1/transferencia; do
 status=$(curl -s --max-time 10 -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"confirmar":true}' "http://127.0.0.1:5173$endpoint")
 [[ "$status" == 401 ]] || { echo "Falha na proteção da rota: $endpoint ($status)"; false; }
done
docker exec app-backend-prod-1 sh -c 'test -f /app/dist/services/transferenciaAluno.js && grep -q "/cadastros/alunos/:alunoId/transferencia" /app/dist/routes/avaliacaoFinal.js'
docker exec app-frontend-prod-1 sh -c 'grep -l "Registrar transferência para fora da rede" /usr/share/nginx/html/assets/*.js >/dev/null'


public="$(curl -s --max-time 20 -o /dev/null -w '%{http_code}' https://fonica.rondonopolis.mt.gov.br/inicio || true)"
[[ "$public" == 200 ]]
echo "Publicação concluída: $EXPECTED. HTTP público: $public. Backup: $BACKUP"
