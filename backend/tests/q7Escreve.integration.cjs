const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),dotenv=require('dotenv'),{Client}=require('pg')
test('migração Q7 converte Com apoio, limpa detalhe, preserva Escreve e é idempotente (rollback)',async()=>{
 const e=dotenv.parse(fs.readFileSync(__dirname+'/../.env_dev'));assert.equal(e.PILOTO_PG_HOST,'172.17.2.42');assert.equal(e.PILOTO_PG_DB,'dbsemecel')
 const db=new Client({host:e.PILOTO_PG_HOST,port:Number(e.PILOTO_PG_PORT)||5432,database:e.PILOTO_PG_DB,user:e.PILOTO_PG_USER,password:e.PILOTO_PG_PASSWORD});await db.connect()
 try{await db.query('BEGIN');await db.query("SET LOCAL lock_timeout='5s'")
 const op=(await db.query("SELECT o.* FROM public.avaliacao_aplicador_opcoes o JOIN public.avaliacao_aplicador_perguntas p USING(id_pergunta) WHERE p.codigo='ESCRITA_NOME'")).rows
 const com=op.find(o=>o.codigo==='COM_APOIO'),escreve=op.find(o=>o.codigo==='SEM_APOIO'),nao=op.find(o=>o.codigo==='NAO_ESCREVE');assert.ok(com&&escreve&&nao)
 const id=(await db.query('SELECT id_resposta FROM public.avaliacao_aplicador_respostas WHERE id_pergunta=$1 LIMIT 1',[com.id_pergunta])).rows[0].id_resposta
 await db.query("UPDATE public.avaliacao_aplicador_respostas SET id_opcao=$1,nome_escrito='NOME_COMPLETO' WHERE id_resposta=$2",[com.id_opcao,id])
 const sql=fs.readFileSync(__dirname+'/../../docs/migracoes-prod/2026-11-25-q7-escreve-nao-escreve.sql','utf8').replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'')
 await db.query(sql)
 const row=(await db.query('SELECT id_opcao,nome_escrito FROM public.avaliacao_aplicador_respostas WHERE id_resposta=$1',[id])).rows[0];assert.equal(row.id_opcao,nao.id_opcao);assert.equal(row.nome_escrito,null)
 const ativas=(await db.query('SELECT codigo,descricao FROM public.avaliacao_aplicador_opcoes WHERE id_pergunta=$1 AND ativo ORDER BY ordem',[com.id_pergunta])).rows
 assert.deepEqual(ativas,[{codigo:'SEM_APOIO',descricao:'Escreve'},{codigo:'NAO_ESCREVE',descricao:'Não escreve'}])
 const checksum=async()=> (await db.query("SELECT md5(string_agg(row_to_json(r)::text,'' ORDER BY id_resposta)) hash FROM public.avaliacao_aplicador_respostas r")).rows[0].hash
 const antes=await checksum();await db.query(sql);assert.equal(await checksum(),antes)
 }finally{await db.query('ROLLBACK');await db.end()}
})
