const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const codigo = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/pages/AvaliacaoAcompanhamento.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }
}).outputText
const modulo = { exports: {} }
const questoes = ['nome', 'desenho', 'rima', 'frase', 'letras_numeros', 'escrita', 'quantidade', 'sequencia'].map(id => ({ id }))
vm.runInNewContext(codigo, {
  module: modulo,
  exports: modulo.exports,
  require: nome => {
    if (nome === './AvaliacaoFormulario') return { questoes }
    if (nome.endsWith('.css')) return {}
    if (nome === '../api/client') return { default: {} }
    return require(nome)
  }
})

test('andamento diferencia avaliação não iniciada, rascunho e concluída', () => {
  const { situacao } = modulo.exports
  assert.equal(situacao({ respostas: {}, observacao: '' }), 'Não iniciada')
  assert.equal(situacao({ respostas: {}, observacao: 'Observação' }), 'Em andamento')
  assert.equal(situacao({ respostas: { nome: 0 }, observacao: '' }), 'Em andamento')
  const antiga = Object.fromEntries(questoes.slice(1).map(questao => [questao.id, 0]))
  assert.equal(situacao({ respostas: antiga, observacao: '' }), 'Em andamento')
  assert.equal(situacao({ respostas: { ...antiga, nome: 0 }, observacao: '' }), 'Concluída')
})

test('filtros incluem somente turmas que o usuário pode consultar', () => {
  const { turmasConsultaveis } = modulo.exports
  const turmas = [{ id: '1', podeAbrir: true }, { id: '2', podeAbrir: false }]
  assert.equal(JSON.stringify(turmasConsultaveis(turmas)), JSON.stringify([turmas[0]]))
})

test('resume alunos concluídos, em andamento e não iniciados por vínculo', () => {
  const completa = Object.fromEntries(questoes.map(questao => [questao.id, 0]))
  const alunos = [
    { respostas: completa, observacao: '' },
    { respostas: { nome: 0 }, observacao: '' },
    { respostas: {}, observacao: '' }
  ]
  assert.equal(JSON.stringify(modulo.exports.resumirAlunos(alunos)), JSON.stringify({ total: 3, concluidas: 1, andamento: 1, naoIniciadas: 1 }))
  assert.equal(JSON.stringify(modulo.exports.resumirAlunos([])), JSON.stringify({ total: 0, concluidas: 0, andamento: 0, naoIniciadas: 0 }))
})
