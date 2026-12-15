const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const modulo={exports:{}}
const fonte=fs.readFileSync(path.join(__dirname,'../src/classificacaoRelatorio.ts'),'utf8')
new Function('exports','module',ts.transpileModule(fonte,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(modulo.exports,modulo)
const {classificarTurmas,classificarEscolas}=modulo.exports
const dados=[{turmaId:1,escolaId:1,escola:'A',valor:30},{turmaId:2,escolaId:2,escola:'B',valor:80},{turmaId:3,escolaId:1,escola:'A',valor:90},{turmaId:4,escolaId:3,escola:'C',valor:null},{turmaId:5,escolaId:2,escola:'B',valor:0}]
test('classifica turmas por valor exato e mantém turmas sem dados ao final',()=>assert.deepEqual(classificarTurmas(dados).map(t=>t.turmaId),[3,2,1,5,4]))
test('classifica escolas pela média simples das turmas válidas, preservando zero',()=>{const r=classificarEscolas(dados);assert.deepEqual(r.map(e=>[e.nome,e.media]),[['A',60],['B',40],['C',null]]);assert.deepEqual(r[0].turmas.map(t=>t.turmaId),[3,1])})
