const { test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')

test('rota exige superadmin, identificação válida e confirmação explícita', async () => {
  const auth = require('../dist/middleware/auth')
  const permissions = require('../dist/services/permissions')
  const service = require('../dist/services/transferenciaAluno')
  const originals = [auth.authMiddleware, permissions.isSuperadmin, permissions.usuarioTemPerfil, service.transferirAluno]
  let calls = 0
  auth.authMiddleware = (req, res, next) => {
    if (!req.headers['x-test-role']) return res.sendStatus(401)
    req.professor = { cpf: '12345678901', permissoes: { superadmin: req.headers['x-test-role'] === 'superadmin' } }
    next()
  }
  permissions.isSuperadmin = () => false
  permissions.usuarioTemPerfil = async () => false
  service.transferirAluno = async (_pool, id) => {
    calls++
    if (id === 99) throw new service.AlunoNaoEncontrado('Aluno não encontrado')
    return { id_aluno: id, situacao: 'TRANSFERIDO', vinculosRemovidos: 2 }
  }
  let server
  try {
    const app = express()
    app.use(express.json())
    app.use('/api/superadmin', require('../dist/routes/superadmin').default)
    server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
    const request = (id, role, body = { confirmar: true }) => fetch(
      `http://127.0.0.1:${server.address().port}/api/superadmin/alunos/${id}/transferencia`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(role ? { 'x-test-role': role } : {}) }, body: JSON.stringify(body)
      })
    assert.equal((await request(1)).status, 401)
    assert.equal((await request(1, 'administrador')).status, 403)
    assert.equal((await request('abc', 'superadmin')).status, 400)
    assert.equal((await request(-1, 'superadmin')).status, 400)
    assert.equal((await request(1, 'superadmin', {})).status, 400)
    assert.equal((await request(1, 'superadmin', { confirmar: 'true' })).status, 400)
    assert.equal(calls, 0)
    assert.equal((await request(99, 'superadmin')).status, 404)
    const result = await request(1, 'superadmin')
    assert.equal(result.status, 200)
    assert.equal((await result.json()).aluno.situacao, 'TRANSFERIDO')
    assert.equal(calls, 2)
  } finally {
    if (server) await new Promise(resolve => server.close(resolve))
    ;[auth.authMiddleware, permissions.isSuperadmin, permissions.usuarioTemPerfil, service.transferirAluno] = originals
    await require('../dist/services/pgPool').getPgPool().end()
  }
})
