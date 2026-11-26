#!/bin/bash
set -Eeuo pipefail
[[ $(hostname -s) == semecel02 ]] || { echo 'Publicação exclusiva da aplicação de Produção.'; exit 1; }
: "${FONICA_RELEASE_DIR:?Use fonica-update executar}"
docker exec -i app-backend-prod-1 node <<'JS'
const {getPgPool}=require('./dist/services/pgPool');
(async()=>{
 const pool=getPgPool();
 try {
  const client=await pool.connect();
  try {
   await client.query('BEGIN READ ONLY');
   await client.query('SELECT projeto FROM public.usuarios_acessos LIMIT 0');
   await client.query('SELECT ano,id_turma,cpf_aplicador FROM public.avaliacao_final_responsaveis LIMIT 0');
   await client.query('SELECT ano,id_turma,id_aluno,respostas FROM public.avaliacao_final_respostas LIMIT 0');
   const old=await client.query("SELECT count(*)::int AS total FROM public.avaliacao_aplicador_respostas r JOIN public.avaliacao_aplicador_perguntas p USING(id_pergunta) JOIN public.avaliacao_aplicador_opcoes o ON o.id_opcao=r.id_opcao WHERE p.codigo='ESCRITA_NOME' AND o.codigo='COM_APOIO'");
   if(old.rows[0].total!==0) throw Error('A migração da questão 7 não foi concluída.');
   await client.query('ROLLBACK');
  } finally { client.release(); }
 } finally { await pool.end(); }
})().catch(error=>{console.error(error.message);process.exitCode=1});
JS
bash "$FONICA_RELEASE_DIR/scripts/producao/questoes7-8-aplicacao.sh"
