const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
function carregar(file){
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText
 const m={exports:{}}
 const importar=name=>{if(!name.startsWith('.'))return require(name);const base=path.resolve(path.dirname(file),name);return carregar(fs.existsSync(base+'.tsx')?base+'.tsx':base+'.ts')}
 new Function('require','exports','module',code)(importar,m.exports,m);return m.exports
}
const src=path.join(__dirname,'../src')
const Pizza=carregar(path.join(src,'components/DashboardPizza.tsx')).default
const dados=()=>({linhas:[],pontuacaoTurmasProjeto:[{turmaId:1,escolaId:10,base:3}],
 distribuicoesTurmasProjeto:[{turmaId:1,item:'NIVEL_ESCRITA',categoria:'ALFABETICA_COMPLETA',n:3}],
 leituraCriancasTurmas:[{turmaId:1,nota:67,perfil:'DECODIFICA',n:2},{turmaId:1,nota:100,perfil:'LE_AUTONOMIA',n:1}]})
test('escrita e leitura exibem consolidada zerada na legenda e na ampliação sem mudar as contagens',()=>{
 for(const item of ['NIVEL_ESCRITA','LEITURA_CRIANCAS']){
  const html=renderToStaticMarkup(React.createElement(Pizza,{d:dados(),item,titulo:'Fases',scope:{escola:10,turma:1}}))
  assert.match(html,/<li>.*?Alfabética consolidada: 0(?: crianças)? \(0%\)/)
  assert.equal((html.match(/<span>Alfabética consolidada: 0/g)||[]).length,2)
  assert.match(html,/Alfabética completa: 3(?: crianças)? \(100%\)/)
 }
})
