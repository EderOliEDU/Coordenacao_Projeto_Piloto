import {useEffect, useRef, useState} from 'react'
import {jsPDF} from 'jspdf'
import autoTable from 'jspdf-autotable'
import {classificacaoMedia} from '../coresDashboard'
import {classificarEscolas, classificarTurmas} from '../classificacaoRelatorio'
import {desempenhoAlfabetico, PESOS_ALFABETICOS, type DashboardData} from '../terceiraDashboard'
import './RelatorioTurmasImpressao.css'

type Scope={escola:number|null;turma:number|null}
const numero=(n:number|null)=>n===null?'—':n.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})
export default function RelatorioTurmasImpressao({d,scope,agrupamento}:{d:DashboardData;scope:Scope;agrupamento:number|null}) {
 const dialogo=useRef<HTMLDialogElement>(null)
 const [escola,setEscola]=useState(scope.escola??0),[turma,setTurma]=useState(scope.turma??0),[professor,setProfessor]=useState('')
 useEffect(()=>{setEscola(scope.escola??0);setTurma(scope.turma??0);setProfessor('')},[scope.escola,scope.turma,agrupamento])
 const linhas=desempenhoAlfabetico(d)
 const escolas=[...new Map(linhas.map(t=>[t.escolaId,t.escola])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'))
 const turmas=linhas.filter(t=>!escola||t.escolaId===escola)
 const professores=[...new Set(turmas.flatMap(t=>t.professoras??[]))].sort((a,b)=>a.localeCompare(b,'pt-BR'))
 const selecionadas=turmas.filter(t=>(!turma||t.turmaId===turma)&&(!professor||t.professoras?.includes(professor)))
 const grupos=classificarEscolas(selecionadas)
 const turmasClassificadas=classificarTurmas(selecionadas)
 const media=(valores:(number|null)[])=>{const validos=valores.filter((v):v is number=>v!==null&&Number.isFinite(v));return validos.length?validos.reduce((a,b)=>a+b,0)/validos.length:null}
 const classificadas=linhas.filter(t=>t.valor!==null)
 const referencias=[media(classificadas.map(t=>t.valor)),...PESOS_ALFABETICOS.map((_,i)=>media(classificadas.map(t=>t.componentes[i].nota)))]
 const baixar=()=>{
  const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'})
  pdf.setProperties({title:'Terceira avaliação — resultados por escola e turma'})
  const cabecalhos=['Classificação / nome','Índice',...PESOS_ALFABETICOS.map(p=>`${p.titulo}\n${p.peso*100}%`)]
  const subtitulo=`${agrupamento?`${agrupamento}º agrupamento`:'Todos os agrupamentos'} · ${escola?escolas.find(e=>e[0]===escola)?.[1]:'Todas as escolas'} · ${professor||'Todos os professores'}`
  const titulo=(texto:string)=>{pdf.setFontSize(15);pdf.setTextColor(20,45,55);pdf.text(texto,14,15);pdf.setFontSize(9);pdf.text(pdf.splitTextToSize(subtitulo,265),14,22)}
  const rodape=()=>{const altura=pdf.internal.pageSize.getHeight();pdf.setFontSize(7);pdf.setTextColor(60);pdf.text('Cores: comparação com a média de cada coluna no agrupamento selecionado. Verde: acima; azul: até 1 ponto; laranja: abaixo; cinza: sem dados.',10,altura-15,{maxWidth:277});pdf.text('Média escolar simples das turmas selecionadas com índice. Q1–Q9 válidos; base: aplicações concluídas. Inclui PAEE com índice completo de 40 pontos ou mais.',10,altura-10,{maxWidth:277});pdf.text(`Dados gerados em ${new Date(d.geradoEm).toLocaleString('pt-BR',{timeZone:'America/Cuiaba'})} · Página ${pdf.getNumberOfPages()}`,10,altura-5)}
  const comuns={startY:30,margin:{left:10,right:10,bottom:24},styles:{fontSize:7,cellPadding:2,overflow:'linebreak' as const,valign:'middle' as const},headStyles:{fillColor:[26,65,75] as [number,number,number],fontSize:6},columnStyles:{0:{cellWidth:70}},didDrawPage:rodape}
  const cores=(valor:number|null,col:number)=>classificacaoMedia(valor,referencias[col]).cor
  titulo('Classificação das escolas')
  const valoresEscolas=grupos.map(g=>[g.media,...PESOS_ALFABETICOS.map((_,i)=>media(g.turmas.filter(t=>t.valor!==null).map(t=>t.componentes[i].nota)))])
  autoTable(pdf,{...comuns,head:[cabecalhos],body:grupos.map((g,i)=>[`${g.media===null?'Sem classificação':`${grupos.findIndex(x=>x.media===g.media)+1}º`} · ${g.nome}\n${g.turmas.filter(t=>t.valor!==null).length}/${g.turmas.length} turmas com índice`,...valoresEscolas[i].map(numero)]),didParseCell:data=>{if(data.section==='body'&&data.column.index>0){const col=data.column.index-1;data.cell.styles.fillColor=cores(valoresEscolas[data.row.index][col],col);data.cell.styles.textColor=[255,255,255];data.cell.styles.halign='center'}}})
  pdf.addPage()
  titulo('Classificação das turmas')
  autoTable(pdf,{...comuns,head:[cabecalhos],body:turmasClassificadas.map(t=>[`${t.valor===null?'Sem classificação':`${turmasClassificadas.findIndex(x=>x.valor===t.valor)+1}º`} · ${t.turma} · ${t.escola}\n${t.professoras?.join(' · ')||'Professora ou professor não informado'}\n${t.completasIndice}/${t.baseIndice} avaliações concluídas com Q1–Q9 válidos`,numero(t.valor),...t.componentes.map(c=>numero(c.nota))]),didParseCell:data=>{if(data.section==='body'&&data.column.index>0){const t=turmasClassificadas[data.row.index],col=data.column.index-1,valor=col===0?t.valor:t.componentes[col-1].nota;data.cell.styles.fillColor=cores(valor,col);data.cell.styles.textColor=[255,255,255];data.cell.styles.halign='center'}}})
  pdf.save('terceira-avaliacao-escolas-turmas.pdf')
  dialogo.current?.close()
 }
 return <>
  <button type="button" onClick={()=>dialogo.current?.showModal()}>Gerar PDF por escola, turma e professor</button>
  <dialog ref={dialogo} className="td-modal td-pdf-dialog" aria-labelledby="td-pdf-title"><header className="td-modal-header"><h2 id="td-pdf-title">Gerar relatório em PDF</h2><button type="button" onClick={()=>dialogo.current?.close()}>Fechar</button></header>
   <p>Escolha os filtros para baixar o relatório em PDF.</p>
   <p>O agrupamento é definido no painel: <strong>{agrupamento?`${agrupamento}º agrupamento`:'todos os agrupamentos'}</strong>.</p>
   <div className="td-pdf-filtros"><label>Escola<select value={escola} onChange={e=>{setEscola(Number(e.target.value));setTurma(0);setProfessor('')}}><option value={0}>Todas as escolas</option>{escolas.map(([id,nome])=><option value={id} key={id}>{nome}</option>)}</select></label>
    <label>Turma<select value={turma} onChange={e=>setTurma(Number(e.target.value))}><option value={0}>Todas as turmas</option>{turmas.map(t=><option key={t.turmaId} value={t.turmaId}>{t.escola} · {t.turma}</option>)}</select></label>
    <label>Professora ou professor<select value={professor} onChange={e=>setProfessor(e.target.value)}><option value="">Todos</option>{professores.map(p=><option key={p} value={p}>{p}</option>)}</select></label></div>
   <p>{selecionadas.length} turma(s) no relatório. Duas listas: escolas pela média das turmas selecionadas e turmas pelo índice. Os filtros de turma e professor são combinados.</p><button type="button" disabled={!selecionadas.length} onClick={baixar}>Baixar PDF</button>
  </dialog>
 </>
}
