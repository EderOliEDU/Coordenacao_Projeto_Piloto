const { test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')

test('Acompanhamento Final exige seu próprio superadmin e confirma escopo da transferência', async () => {
  const auth = require('../dist/middleware/auth')
  const db = require('../dist/services/pgPool')
  const service = require('../dist/services/transferenciaAluno')
  const originals = [auth.authAvaliacao, db.getPgPool, service.transferirAluno]
  let calls = 0
  auth.authAvaliacao = (req, res, next) => {
    if (!req.headers['x-test-role']) return res.sendStatus(401)
    req.professor = { cpf: req.headers['x-test-role'] === 'superadmin-final' ? '11111111111' : '22222222222' }
    next()
  }
  const pool = { query: async (sql, args) => {
    assert.match(sql, /projeto='PJAVAFINAL'/)
    assert.match(sql, /perfil='SUPERADMIN'/)
    assert.match(sql, /ativo=true/)
    return { rowCount: args[0] === '11111111111' ? 1 : 0 }
  } }
  db.getPgPool = () => pool
  service.transferirAluno = async (connection, id, somenteQuinto) => {
    assert.equal(connection, pool)
    assert.equal(somenteQuinto, true)
    calls++
    if (id === 99) throw new service.AlunoNaoEncontrado()
    return { id_aluno: id, situacao: 'TRANSFERIDO', vinculosRemovidos: 2 }
  }
  let server
  try {
    const app = express(); app.use(express.json())
    app.use('/api/avaliacao-final', require('../dist/routes/avaliacaoFinal').default)
    server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); })
    const request = (id, role, body = { confirmar: true }) => fetch(
      `http://127.0.0.1:${server.address().port}/api/avaliacao-final/cadastros/alunos/${id}/transferencia`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(role ? { 'x-test-role': role } : {}) }, body: JSON.stringify(body)
      })
    assert.equal((await request(1)).status, 401)
    assert.equal((await request(1, 'superadmin-fonica')).status, 403)
    assert.equal((await request(1, 'administrador-final')).status, 403)
    assert.equal((await request('abc', 'superadmin-final')).status, 400)
    assert.equal((await request(-1, 'superadmin-final')).status, 400)
    assert.equal((await request(1, 'superadmin-final', {})).status, 400)
    assert.equal((await request(1, 'superadmin-final', { confirmar: 'true' })).status, 400)
    assert.equal(calls, 0)
    assert.equal((await request(99, 'superadmin-final')).status, 404)
    const response = await request(1, 'superadmin-final')
    assert.equal(response.status, 200)
    assert.equal((await response.json()).aluno.situacao, 'TRANSFERIDO')
  } finally {
    if (server) await new Promise(resolve => server.close(resolve))
    ;[auth.authAvaliacao, db.getPgPool, service.transferirAluno] = originals
  }
})
