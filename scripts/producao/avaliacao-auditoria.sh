#!/bin/bash
set -Eeuo pipefail
[[ $(hostname -s) == semecel01 ]] || { echo 'Auditoria exclusiva do banco de Produção.'; exit 1; }
: "${FONICA_RELEASE_DIR:?Use fonica-update executar}"
runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -d projPiloto <<'SQL'
BEGIN READ ONLY;
SELECT current_database() AS banco;
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema='public' AND table_name='usuarios_acessos'
ORDER BY ordinal_position;
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint WHERE conrelid='public.usuarios_acessos'::regclass ORDER BY conname;
SELECT indexname, indexdef FROM pg_indexes
WHERE schemaname='public' AND tablename='usuarios_acessos' ORDER BY indexname;
SELECT to_regclass('public.avaliacao_final_responsaveis') AS responsaveis,
       to_regclass('public.avaliacao_final_respostas') AS respostas;
SELECT grantee, table_name, privilege_type FROM information_schema.role_table_grants
WHERE table_schema='public' AND table_name IN ('usuarios_acessos','avaliacao_final_responsaveis','avaliacao_final_respostas')
ORDER BY table_name,grantee,privilege_type;
SELECT usename, application_name, count(*) FROM pg_stat_activity WHERE datname=current_database() GROUP BY usename,application_name ORDER BY usename,application_name;
SELECT perfil, ativo, (id_escola IS NULL) AS sem_escola, count(*)
FROM public.usuarios_acessos GROUP BY perfil, ativo, (id_escola IS NULL) ORDER BY perfil, ativo, sem_escola;
SELECT o.codigo, o.ativo, count(r.id_resposta) AS respostas
FROM public.avaliacao_aplicador_perguntas p
JOIN public.avaliacao_aplicador_opcoes o USING(id_pergunta)
LEFT JOIN public.avaliacao_aplicador_respostas r ON r.id_pergunta=p.id_pergunta AND r.id_opcao=o.id_opcao
WHERE p.codigo='ESCRITA_NOME' GROUP BY o.codigo,o.ativo ORDER BY o.codigo;
ROLLBACK;
SQL
