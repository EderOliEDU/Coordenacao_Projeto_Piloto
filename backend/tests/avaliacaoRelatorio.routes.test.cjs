const { test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')

test('relatório exige perfil da Avaliação e limita as turmas por vínculo', async () => {
  const auth = require('../dist/middleware/auth')
  const db = require('../dist/services/pgPool')
  const originais = [auth.authAvaliacao, auth.getAuthenticatedCpf, db.getPgPool]
  let chamadaRelatorio
  auth.authAvaliacao = (req, res, next) => {
    if (!req.headers['x-perfil']) return res.sendStatus(401)
    req.professor = { cpf: String(req.headers['x-perfil']) }
    next()
  }
  auth.getAuthenticatedCpf = req => req.professor.cpf
  db.getPgPool = () => ({ query: async (sql, valores) => {
    if (sql.includes('SELECT perfil FROM public.usuarios_acessos')) {
      const perfis = { super: 'SUPERADMIN', aplicador: 'APLICADOR', coordenador: 'COORDENADOR', sem: 'ADMIN' }
      return { rows: perfis[valores[0]] ? [{ perfil: perfis[valores[0]] }] : [] }
    }
    if (sql.includes('SELECT 1 FROM public.atribuicao_professor ap JOIN')) return { rowCount: valores[0] === 'professor' ? 1 : 0 }
    chamadaRelatorio = { sql, valores }
    return { rows: [] }
  } })
  let server
  try {
    const app = express()
    app.use('/api/avaliacao-final', require('../dist/routes/avaliacaoFinal').default)
    server = await new Promise(resolve => { const instancia = app.listen(0, '127.0.0.1', () => resolve(instancia)) })
    const request = (perfil, ano = '2026') => fetch(`http://127.0.0.1:${server.address().port}/api/avaliacao-final/relatorio/resultados?ano=${ano}`, { headers: perfil ? { 'x-perfil': perfil } : {} })
    assert.equal((await request()).status, 401)
    assert.equal((await request('sem')).status, 403)
    assert.equal((await request('super', '0')).status, 400)
    assert.equal((await request('super')).status, 200)
    assert.deepEqual(chamadaRelatorio.valores, [2026, 'super', true, false])
    for (const perfil of ['aplicador', 'coordenador', 'professor']) {
      assert.equal((await request(perfil)).status, 200)
      assert.deepEqual(chamadaRelatorio.valores, [2026, perfil, false, perfil === 'aplicador'])
      assert.match(chamadaRelatorio.sql, /responsavel\.cpf_aplicador=\$2/)
      assert.match(chamadaRelatorio.sql, /u\.id_escola=t\.id_escola/)
      assert.match(chamadaRelatorio.sql, /ap\.id_turma=t\.id_turma/)
      assert.match(chamadaRelatorio.sql, /etapa_quinto/)
    }
  } finally {
    if (server) await new Promise(resolve => server.close(resolve))
    ;[auth.authAvaliacao, auth.getAuthenticatedCpf, db.getPgPool] = originais
  }
})
