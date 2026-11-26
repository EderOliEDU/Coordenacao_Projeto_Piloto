const {test}=require('node:test'),assert=require('node:assert/strict')
const {detalheNomeValido:f}=require('../dist/services/escritaNome')
test('Escreve exige detalhe válido; Não escreve exige NULL; Com apoio é rejeitado',()=>{
 for(const tipo of ['NOME','NOME_COMPOSTO','NOME_COMPLETO'])assert.equal(f('SEM_APOIO',tipo),true)
 for(const tipo of [null,undefined,'',[],{},'INVALIDO'])assert.equal(f('SEM_APOIO',tipo),false)
 assert.equal(f('NAO_ESCREVE',null),true)
 for(const tipo of ['NOME','NOME_COMPOSTO','NOME_COMPLETO'])assert.equal(f('NAO_ESCREVE',tipo),false)
 for(const tipo of [null,'NOME','NOME_COMPLETO'])assert.equal(f('COM_APOIO',tipo),false)
})
