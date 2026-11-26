const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const m={exports:{}}
new Function('exports','module',ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/coresDashboard.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m.exports,m)
const {classificacaoMedia:f,CORES_MEDIA:c}=m.exports
test('faixa azul inclui exatamente média menos um e mais um; extremos verde e laranja',()=>{
 for(const valor of [69,70,71])assert.equal(f(valor,70).cor,c.media)
 assert.equal(f(71.0001,70).cor,c.acima);assert.equal(f(68.9999,70).cor,c.abaixo)
 assert.equal(f(0,0).cor,c.media);assert.equal(f(100,100).cor,c.media)
})
test('usa valor exato e não inventa classificação quando falta média',()=>{
 assert.equal(f(71.04,70).cor,c.acima)
 for(const [valor,media] of [[null,70],[70,null],[70,undefined],[NaN,70],[70,Infinity]])assert.equal(f(valor,media).cor,c.semDados)
 assert.equal(f(0,70).rotulo,'Abaixo da média')
})
