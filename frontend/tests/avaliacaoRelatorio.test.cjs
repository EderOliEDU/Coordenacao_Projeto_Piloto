const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const codigo = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/pages/AvaliacaoRelatorio.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }
}).outputText
const modulo = { exports: {} }
vm.runInNewContext(codigo, { module: modulo, exports: modulo.exports, require: nome => {
  if (nome === '../api/client') return { default: {} }
  if (nome === './AvaliacaoFormulario') return { questoes: [] }
  if (nome === './AvaliacaoAcompanhamento' || nome.endsWith('.css')) return {}
  return require(nome)
} })

test('conta apenas alternativas válidas e preserva resposta de índice zero', () => {
  const questao = { id: 'nome', opcoes: ['primeira', 'segunda', 'terceira'] }
  const registros = [{ aluno: { respostas: { nome: 0 } } }, { aluno: { respostas: { nome: 1 } } }, { aluno: { respostas: {} } }, { aluno: { respostas: { nome: 99 } } }]
  const resumo = modulo.exports.resumirQuestao(registros, questao)
  assert.deepEqual(Array.from(resumo.quantidades), [1, 1, 0])
  assert.equal(resumo.respondidas, 2)
  assert.equal(resumo.pendentes, 2)
})

test('não cria respostas quando não há alunos', () => {
  const resumo = modulo.exports.resumirQuestao([], { id: 'nome', opcoes: ['sim', 'não'] })
  assert.equal(resumo.respondidas, 0)
  assert.equal(resumo.pendentes, 0)
})
