const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),dotenv=require('dotenv'),{Pool}=require('pg')
const pm=require('../dist/services/pgPool')
const report=require('../dist/services/relatorioTerceiraAvaliacao')
const regras=require('../dist/services/avaliacaoTurmas')
test('DEV somente leitura: multietapas, coorte PAEE e índices individuais',async()=>{
 const env=dotenv.parse(fs.readFileSync(__dirname+'/../.env_dev'))
 assert.equal(env.PILOTO_PG_HOST,'172.17.2.42');assert.equal(env.PILOTO_PG_DB,'dbsemecel')
 const pool=new Pool({host:env.PILOTO_PG_HOST,database:env.PILOTO_PG_DB,user:env.PILOTO_PG_USER,password:env.PILOTO_PG_PASSWORD,options:'-c default_transaction_read_only=on'})
 const original=pm.getPgPool;pm.getPgPool=()=>pool
 try{
  const turma= regras.turmaIncluiQuinto.replaceAll('public.etapas','etapas_fixture').replaceAll('public.multietapas','multietapas_fixture')
  const casos=await pool.query(`WITH etapas_fixture(id_etapa,descricao) AS (VALUES (4,'4º Agrupamento'),(5,'5º Agrupamento')),
    multietapas_fixture(id_multi_etapa,id_etapa_1,id_etapa_2,id_etapa_3,id_etapa_4,id_etapa_5) AS
      (VALUES (1,4,5,NULL::int,NULL::int,NULL::int),(2,4,NULL::int,NULL::int,NULL::int,NULL::int))
    SELECT n,${turma} AS turma,${regras.alunoDoQuinto} AS aluno
    FROM (VALUES (1,5,NULL::int,'5º Agrupamento'),(2,4,NULL::int,'4º Agrupamento'),
      (3,NULL::int,1,'5º Agrupamento'),(4,NULL::int,1,'4º Agrupamento'),(5,NULL::int,2,'4º Agrupamento')) x(n,id_etapa,id_multi_etapa,serie)
    CROSS JOIN LATERAL (SELECT x.id_etapa,x.id_multi_etapa) t CROSS JOIN LATERAL (SELECT x.serie) a ORDER BY n`)
  assert.deepEqual(casos.rows.map(r=>r.turma&&r.aluno),[true,false,true,false,false])
  const paee=await report.carregarRelatorioPaee(),geral=await report.carregarRelatorioTerceiraAvaliacao()
  const marcados=await pool.query(`SELECT DISTINCT nc.id_aluno FROM public.aluno_necessidades_contexto nc
    JOIN public.turmas t ON t.id_turma=nc.id_turma JOIN public.escolas e ON e.id_escola=t.id_escola
    WHERE nc.paee IS TRUE AND e.projeto='PJINSTFONI'`)
  const ids=new Set(marcados.rows.map(r=>r.id_aluno))
  assert.equal(new Set(paee.criancas.map(c=>c.alunoId)).size,paee.criancas.length)
  for(const c of paee.criancas){
   assert.ok(ids.has(c.alunoId));assert.equal(c.notas.length,9)
   if(c.mediaExata!==null)assert.ok(Math.abs(c.contribuicoes.reduce((s,n)=>s+n,0)-c.mediaExata)<1e-8)
  }
  const referencia=await pool.query(`SELECT count(DISTINCT a.id_aluno)::int n FROM public.avaliacao_aplicador_aplicacoes a
    JOIN public.turmas t USING(id_turma) JOIN public.escolas e ON e.id_escola=t.id_escola JOIN public.etapas et ON et.id_etapa=t.id_etapa
    WHERE a.id_fase=$1 AND a.status='CONCLUIDA' AND e.projeto='PJINSTFONI' AND et.projeto='PJINSTFONI'
    AND NOT (a.id_aluno=ANY($2::int[]))`,[paee.faseId,[...ids]])
  assert.equal(geral.base,referencia.rows[0].n)
  console.log(JSON.stringify({criancasPaee:paee.criancas.length,avaliacoesGerais:geral.base,casosMultietapas:casos.rows.length}))
 }finally{pm.getPgPool=original;await pool.end()}
})
