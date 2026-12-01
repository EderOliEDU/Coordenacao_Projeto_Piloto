import {useRef,useState} from 'react'
import ResultadoPizza from './ResultadoPizza'
import {pizzaDashboard,criancasVogaisDashboard,type DashboardData} from '../terceiraDashboard'
const QUESTOES=[['RIMAS','Q1 · Rimas'],['ALITERACAO','Q2 · Vogais'],['CONSCIENCIA_PALAVRAS','Q3 · Palavras'],['CONSCIENCIA_SILABICA','Q4 · Sílabas'],['RELACAO_LETRA_SOM','Q5 · Letra–som']]
export default function DashboardPizza({d,item,titulo,scope}:{d:DashboardData;item:string;titulo:string;scope:{escola:number|null;turma:number|null}}) {
  const [questao,setQuestao]=useState('RIMAS'),dialogo=useRef<HTMLDialogElement>(null)
  const codigo=item==='Q1Q5'?questao:item
  const r=pizzaDashboard(d,codigo,scope)
  const legenda=item==='Q1Q5'?QUESTOES.find(q=>q[0]===questao)![1]:item==='NOME_DETALHADO'?'Todas as respostas de escrita do nome':item==='NOME_COMPLETO_SEM_APOIO'?'Nome completo × outros resultados':'Todas as categorias'
  const unidade=['LEITURA_CRIANCAS','NOME_DETALHADO'].includes(codigo)?'crianças avaliadas':codigo==='LEITURA'?'leituras por palavra':codigo==='ALITERACAO'?'respostas por vogal':'respostas válidas'
  const vogais=criancasVogaisDashboard(d,scope)
  const graficoVogais=<div aria-label="Crianças por vogal acertada">{vogais ? <>
    <table style={{width:'100%',textAlign:'left',borderSpacing:'0 10px'}}><thead><tr><th scope="col">Resultado</th><th scope="col">Crianças</th></tr></thead><tbody>
      {(['A','E','I','O','U'] as const).map(v=><tr key={v}><th scope="row">Acertaram {v}</th><td>{vogais[v].toLocaleString('pt-BR')}</td></tr>)}
      <tr><th scope="row">Nenhum acerto registrado</th><td>{vogais.semAcertos.toLocaleString('pt-BR')}</td></tr>
    </tbody></table>
    <p className="td-method">Base: {vogais.total} crianças com avaliação concluída. Uma criança pode acertar mais de uma vogal; as contagens não devem ser somadas.</p>
    <p className="td-method">Das crianças sem acertos, {vogais.semAcertosIncompletas} têm respostas ausentes. Sem resposta em todas as vogais: {vogais.semRespostas}, apresentadas separadamente. Ausência não é erro.</p>
  </> : <p>Atualize o relatório para carregar a contagem por criança.</p>}</div>
  const grafico=codigo==='ALITERACAO'?graficoVogais:<ResultadoPizza item={titulo+' · '+legenda} avaliadas={r.avaliadas} resultados={r.resultados} unidade={unidade} mostrarZerados={['NOME_DETALHADO','NIVEL_ESCRITA','LEITURA_CRIANCAS'].includes(codigo)} usarDescricao={['LEITURA','LEITURA_CRIANCAS','NOME_DETALHADO'].includes(codigo)} unidadeQuantidade={['LEITURA_CRIANCAS','NOME_DETALHADO'].includes(codigo)?'crianças':codigo==='LEITURA'?'leituras':undefined}/>
  return <aside className="td-panel-pie" aria-label={`${codigo==='ALITERACAO'?'Contagem de crianças':'Pizza'}: ${titulo}`}>
    <span className="td-pie-heading">{codigo==='LEITURA_CRIANCAS'?'Classificação por criança':codigo==='LEITURA'?'Leituras por palavra':codigo==='ALITERACAO'?'Crianças por vogal':'Distribuição do recorte'}</span>
    {item==='Q1Q5'&&<select className="td-pie-question" aria-label="Questão da pizza de Consciência Fonológica" value={questao} onChange={e=>setQuestao(e.target.value)}>{QUESTOES.map(([c,n])=><option key={c} value={c}>{n}</option>)}</select>}
    <div className="td-pie-clickable" role="button" tabIndex={0} aria-label={`Ampliar resultados: ${titulo}`} title="Clique para ampliar e ver a legenda completa" onClick={()=>dialogo.current?.showModal()} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();dialogo.current?.showModal()}}}>{grafico}</div>
    <dialog ref={dialogo} className="td-modal td-pie-modal" aria-label={`Distribuição: ${titulo}`}>
      <header className="td-modal-header"><div><h3>{titulo}</h3><p>{legenda}</p></div><button onClick={()=>dialogo.current?.close()}>Fechar</button></header>
      {grafico}
      {codigo!=='ALITERACAO'&&<><p className="td-method">Base do recorte: {r.base} {codigo==='LEITURA'?'oportunidades por palavra':codigo==='ALITERACAO'?'oportunidades por vogal':'crianças'}. Registros válidos: {r.avaliadas}. Sem registro válido: {r.ausentes}.</p>
      <p className="td-method">{codigo==='LEITURA_CRIANCAS'?'Cada criança aparece uma única vez, pela classificação mais frequente nas palavras válidas. Não utiliza sons → pré-alfabética; utiliza alguns sons → parcial; decodifica e lê com autonomia → alfabética completa; não respondeu → não leu. Empate: categoria menos avançada, com não leu antes de pré-alfabética. Os rótulos não confirmam por si só uma fase de Ehri. Sem registros válidos: sem dados, fora da pizza.':codigo==='LEITURA'?'Cada criança pode contribuir com várias palavras. Não respondeu é uma categoria válida, diferente de registro ausente.':codigo==='ALITERACAO'?'A pizza reúne as respostas válidas das cinco vogais. A resposta genérica histórica não é usada.':codigo==='NOME_DETALHADO'?'Cada criança aparece uma vez, conforme a resposta Escreve e o tipo de nome registrado. Não escreve é uma categoria própria, sem detalhe do nome. Tipo de nome ausente é mostrado como não informado, sem presumir qual foi escrito. Ausência de resposta fica separada. A coluna continua usando apenas o critério nome completo.':codigo==='NOME_COMPLETO_SEM_APOIO'?'Conta como critério atingido apenas nome completo. Registros de quem escreveu com tipo de nome não informado não entram no denominador; outros resultados avaliáveis entram como comparação.':item==='Q1Q5'?'A pizza mostra as respostas da questão escolhida; não representa a pontuação média Q1–Q5.':'Distribuição das categorias registradas, sem transformar ausência em erro.'} A pizza considera todo o recorte selecionado, independentemente da página de colunas.</p></>}
    </dialog>
  </aside>
}
