const {test}=require('node:test')
const assert=require('node:assert/strict')
const service=require('../dist/services/aplicadorGraficos')
const report=require('../dist/services/relatorioTerceiraAvaliacao')
const {calcularIndiceAlfabetico}=require('../dist/services/indiceAlfabetico')
test('relatórios geral e PAEE impõem grupos distintos no servidor com a mesma seleção de avaliações',async()=>{
 const saved=service.carregarGraficosAplicador,config=process.env.TERCEIRA_AVALIACAO_FASE_ID,seen=[]
 const sentinel=new Error('consulta interceptada')
 try{
  process.env.TERCEIRA_AVALIACAO_FASE_ID='3'
  service.carregarGraficosAplicador=async f=>{seen.push(f);throw sentinel}
  await assert.rejects(report.carregarRelatorioTerceiraAvaliacao(),e=>e===sentinel)
  await assert.rejects(report.carregarRelatorioPaee(),e=>e===sentinel)
  assert.equal(seen[0].publicoPaee,'excluir');assert.equal(seen[1].publicoPaee,'somente')
  for(const f of seen){assert.equal(f.faseId,3);assert.equal(f.unicaConcluidaPorAluno,true)}
 }finally{service.carregarGraficosAplicador=saved;if(config===undefined)delete process.env.TERCEIRA_AVALIACAO_FASE_ID;else process.env.TERCEIRA_AVALIACAO_FASE_ID=config}
})
test('índice individual usa exatamente os pesos da turma e não classifica respostas incompletas',()=>{
 const notas=[100,50,0,100,0,100,100,67,80]
 const individual=calcularIndiceAlfabetico([{notas}]);const turma=calcularIndiceAlfabetico([{notas},{notas}])
 assert.equal(individual.mediaExata,turma.mediaExata)
 assert.equal(individual.mediaExata,67.91)
 const incompleta=calcularIndiceAlfabetico([{notas:[...notas.slice(0,8),null]}])
 assert.equal(incompleta.mediaExata,null);assert.equal(incompleta.completas,0);assert.equal(incompleta.incompletas,1)
})

test('PAEE integra a turma a partir de 40 pontos completos, sem arredondar',()=>{
 const {integraTurmaPaee}=require('../dist/services/indiceAlfabetico')
 assert.equal(integraTurmaPaee(Array(9).fill(40)),true)
 assert.equal(integraTurmaPaee(Array(9).fill(39.99)),false)
 assert.equal(integraTurmaPaee(Array(9).fill(40).map((n,i)=>i===8?null:n)),false)
})
