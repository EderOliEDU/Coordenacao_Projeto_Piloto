const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { Client } = require('pg')
const dotenv = require('dotenv')
const { transferirAluno, AlunoNaoEncontrado } = require('../dist/services/transferenciaAluno')

test('transferência remove todos os vínculos, preserva dados e reverte falhas no DEV', async t => {
  const env = dotenv.parse(fs.readFileSync(__dirname + '/../.env_dev'))
  assert.equal(env.PILOTO_PG_HOST, '172.17.2.42')
  assert.equal(env.PILOTO_PG_DB, 'dbsemecel')
  const db = new Client({ host: env.PILOTO_PG_HOST, database: env.PILOTO_PG_DB,
    user: env.PILOTO_PG_USER, password: env.PILOTO_PG_PASSWORD })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query(`CREATE TEMP TABLE alunos (id_aluno int PRIMARY KEY, nome text, inep text,
      situacao text, escola text, serie text, turma text, turno text);
      CREATE TEMP TABLE enturmacao_aluno (id_enturmacao int PRIMARY KEY, id_aluno int, id_turma int);
      CREATE TEMP TABLE etapas (id_etapa int PRIMARY KEY, descricao text);
      CREATE TEMP TABLE turmas (id_turma int PRIMARY KEY, id_etapa int);
      CREATE TEMP TABLE respostas_transferencia (id_aluno int, resposta text);
      INSERT INTO alunos VALUES (1,'Aluno teste','123','ATIVO','Escola','1','A','M'),
        (2,'Outro aluno','456','ATIVO','Outra escola','2','B','T');
      INSERT INTO enturmacao_aluno VALUES (1,1,10),(2,1,20),(3,2,30);
      INSERT INTO respostas_transferencia VALUES (1,'Resposta histórica');`)
    let released = 0
    const pool = { connect: async () => ({
      query: (sql, args) => db.query(sql === 'BEGIN' ? 'SAVEPOINT transferencia' :
        sql === 'COMMIT' ? 'RELEASE SAVEPOINT transferencia' :
        sql === 'ROLLBACK' ? 'ROLLBACK TO SAVEPOINT transferencia' : sql.replaceAll('public.', 'pg_temp.'), args),
      release: () => { released++ }
    }) }
    await t.test('aluno inexistente não altera outros registros', async () => {
      await assert.rejects(transferirAluno(pool, 99), AlunoNaoEncontrado)
      assert.equal((await db.query('SELECT count(*)::int n FROM pg_temp.enturmacao_aluno')).rows[0].n, 3)
    })
    await t.test('falha na atualização restaura vínculos já removidos', async () => {
      await db.query(`ALTER TABLE pg_temp.alunos ADD CONSTRAINT impedir_transferencia CHECK (situacao <> 'TRANSFERIDO')`)
      await assert.rejects(transferirAluno(pool, 1))
      assert.equal((await db.query('SELECT count(*)::int n FROM pg_temp.enturmacao_aluno')).rows[0].n, 3)
      assert.equal((await db.query('SELECT situacao FROM pg_temp.alunos WHERE id_aluno=1')).rows[0].situacao, 'ATIVO')
      await db.query('ALTER TABLE pg_temp.alunos DROP CONSTRAINT impedir_transferencia')
    })
    await t.test('transfere, preserva outro aluno e suas avaliações, permite repetir', async () => {
      const outro = (await db.query('SELECT * FROM pg_temp.alunos WHERE id_aluno=2')).rows
      const result = await transferirAluno(pool, 1)
      assert.equal(result.vinculosRemovidos, 2)
      assert.deepEqual((await db.query('SELECT * FROM pg_temp.alunos WHERE id_aluno=1')).rows[0], {
        id_aluno: 1, nome: 'Aluno teste', inep: '123', situacao: 'TRANSFERIDO',
        escola: null, serie: null, turma: null, turno: null
      })
      assert.deepEqual((await db.query('SELECT * FROM pg_temp.alunos WHERE id_aluno=2')).rows, outro)
      assert.deepEqual((await db.query('SELECT * FROM pg_temp.enturmacao_aluno')).rows,
        [{ id_enturmacao: 3, id_aluno: 2, id_turma: 30 }])
      assert.deepEqual((await db.query('SELECT * FROM pg_temp.respostas_transferencia')).rows,
        [{ id_aluno: 1, resposta: 'Resposta histórica' }])
      assert.equal((await transferirAluno(pool, 1)).vinculosRemovidos, 0)
    })
    await t.test('Acompanhamento Final aceita 5º agrupamento ou sem vínculo e recusa outro agrupamento', async () => {
      await db.query(`INSERT INTO etapas VALUES (1,'5º Agrupamento'),(2,'4º Agrupamento');
        INSERT INTO turmas VALUES (10,1),(20,1),(30,2);
        INSERT INTO alunos VALUES (3,'Aluno quinto','789','ATIVO','Escola','5','A','M');
        INSERT INTO enturmacao_aluno VALUES (4,3,10);`)
      await assert.rejects(transferirAluno(pool, 2, true), AlunoNaoEncontrado)
      assert.equal((await db.query('SELECT situacao FROM pg_temp.alunos WHERE id_aluno=2')).rows[0].situacao, 'ATIVO')
      assert.equal((await transferirAluno(pool, 3, true)).vinculosRemovidos, 1)
      assert.equal((await transferirAluno(pool, 1, true)).vinculosRemovidos, 0)
    })
    assert.equal(released, 7)
  } finally {
    await db.query('ROLLBACK')
    await db.end()
  }
})
