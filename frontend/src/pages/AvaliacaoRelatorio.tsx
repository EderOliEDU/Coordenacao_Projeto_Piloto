import { useEffect, useMemo, useRef, useState } from 'react'
import api from '../api/client'
import { questoes } from './AvaliacaoFormulario'
import { situacao } from './AvaliacaoAcompanhamento'
import './AvaliacaoRelatorio.css'

type Turma = { id: string; escolaId: string; escola: string; turma: string; etapa: string; turno: string; professores: string[] }
type Aluno = { id: string; nome: string; respostas: Record<string, number>; observacao: string }
type Registro = { turma: Turma; aluno: Aluno }
type TurmaRelatorio = Turma & { alunos: Aluno[] }

export function resumirQuestao(registros: Registro[], questao: typeof questoes[number]) {
  const quantidades = questao.opcoes.map((_, indice) => registros.filter(({ aluno }) => aluno.respostas[questao.id] === indice).length)
  const respondidas = quantidades.reduce((total, quantidade) => total + quantidade, 0)
  return { quantidades, respondidas, pendentes: registros.length - respondidas }
}

export default function AvaliacaoRelatorio({ onVoltar }: { onVoltar: () => void }) {
  const visaoGeral = useRef<HTMLDialogElement>(null)
  const [ano, setAno] = useState(String(new Date().getFullYear()))
  const [escola, setEscola] = useState('')
  const [turma, setTurma] = useState('')
  const [aluno, setAluno] = useState('')
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [registros, setRegistros] = useState<Registro[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [revisao, setRevisao] = useState(0)
  const anoValido = /^\d{4}$/.test(ano) && Number(ano) >= 2000 && Number(ano) <= 2100

  useEffect(() => {
    const controller = new AbortController()
    setTurmas([]); setRegistros([]); setEscola(''); setTurma(''); setAluno(''); setErro('')
    if (!anoValido) { setCarregando(false); return () => controller.abort() }
    setCarregando(true)
    async function carregar() {
      try {
        const resposta = await api.get<TurmaRelatorio[]>('/avaliacao-final/relatorio/resultados', { params: { ano }, signal: controller.signal })
        if (!controller.signal.aborted) {
          setTurmas(resposta.data)
          setRegistros(resposta.data.flatMap(item => item.alunos.map(alunoItem => ({ turma: item, aluno: alunoItem }))))
        }
      } catch (falha: any) {
        if (!controller.signal.aborted) { controller.abort(); setErro(falha.response?.data?.error || 'Não foi possível carregar todos os resultados. Tente novamente.'); setCarregando(false) }
      } finally { if (!controller.signal.aborted) setCarregando(false) }
    }
    void carregar()
    return () => controller.abort()
  }, [ano, anoValido, revisao])

  const escolas = useMemo(() => [...new Map(turmas.map(item => [item.escolaId, item.escola])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')), [turmas])
  const turmasFiltradas = turmas.filter(item => !escola || item.escolaId === escola)
  const alunosDaTurma = registros.filter(item => item.turma.id === turma)
  const recorte = registros.filter(item => (!escola || item.turma.escolaId === escola) && (!turma || item.turma.id === turma) && (!aluno || item.aluno.id === aluno))
  const turmaSelecionada = turmas.find(item => item.id === turma)
  const selecionado = recorte.find(item => item.aluno.id === aluno)
  const nomeEscola = escolas.find(item => item[0] === escola)?.[1]
  const titulo = selecionado ? selecionado.aluno.nome : turmaSelecionada ? `${turmaSelecionada.turma || 'Turma'} · ${turmaSelecionada.turno || 'Turno não informado'}` : nomeEscola || 'Todas as turmas acessíveis'
  const concluidas = recorte.filter(item => situacao(item.aluno) === 'Concluída').length
  const andamento = recorte.filter(item => situacao(item.aluno) === 'Em andamento').length
  const dados = questoes.map(questao => ({ questao, ...resumirQuestao(recorte, questao) }))

  return <div className="relatorio-percurso">
    <header className="rp-heading"><div><span className="rp-eyebrow">PERCURSO DE TRANSIÇÃO · SEMECEL</span><h1>Resultados das avaliações<span>.</span></h1><p>Um olhar sobre as aprendizagens do 5º agrupamento.</p></div><div className="rp-actions"><button type="button" onClick={onVoltar}>Voltar</button><button type="button" onClick={() => setRevisao(valor => valor + 1)} disabled={carregando}>Atualizar</button><button type="button" onClick={() => window.print()} disabled={carregando || !!erro || !anoValido}>Imprimir</button></div></header>
    <div className="rp-filtros">
      <label>Ano letivo<input type="number" min="2000" max="2100" value={ano} onChange={evento => setAno(evento.target.value)} /></label>
      <label>Escola<select value={escola} disabled={carregando || !!erro} onChange={evento => { setEscola(evento.target.value); setTurma(''); setAluno('') }}><option value="">Todas as escolas acessíveis</option>{escolas.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
      <label>Turma<select value={turma} disabled={!escola || carregando || !!erro} onChange={evento => { setTurma(evento.target.value); setAluno('') }}><option value="">Todas as turmas</option>{turmasFiltradas.map(item => <option key={item.id} value={item.id}>{item.turma || 'Turma'} · {item.etapa || 'Etapa não informada'} · {item.turno || 'Turno não informado'}</option>)}</select></label>
      <label>Aluno<select value={aluno} disabled={!turma || carregando || !!erro} onChange={evento => setAluno(evento.target.value)}><option value="">Todos os alunos</option>{alunosDaTurma.map(item => <option key={item.aluno.id} value={item.aluno.id}>{item.aluno.nome}</option>)}</select></label>
    </div>
    {!anoValido && <p role="alert">Informe um ano entre 2000 e 2100.</p>}
    {carregando && <p role="status">Carregando as avaliações das turmas acessíveis...</p>}
    {erro && <p role="alert">{erro} <button onClick={() => setRevisao(valor => valor + 1)}>Tentar novamente</button></p>}
    {anoValido && !carregando && !erro && <>
      <div className="rp-contexto"><strong>{titulo}</strong>{nomeEscola && <span>{nomeEscola}</span>}<span>Ano letivo: {ano}</span></div>
      <p className="rp-nota">São exibidas somente as turmas que você pode consultar. Os totais representam vínculos aluno–turma atuais; um aluno vinculado a mais de uma turma é contado em cada vínculo.</p>
      <section className="rp-kpis" aria-label="Resumo das avaliações">
        <article><span>Alunos · vínculos</span><strong>{recorte.length}</strong></article><article><span>Concluídas</span><strong>{concluidas}</strong></article><article><span>Em andamento</span><strong>{andamento}</strong></article><article><span>Não iniciadas</span><strong>{recorte.length - concluidas - andamento}</strong></article>
      </section>
      {selecionado ? <section className="rp-panel"><h2>Ficha individual</h2><p>Escola: {selecionado.turma.escola} · Turma: {selecionado.turma.turma || 'Turma'} · {selecionado.turma.turno || 'Turno não informado'}</p><p>Professor(a): {selecionado.turma.professores.join(', ') || 'Não informado'}</p><div className="rp-table"><table><thead><tr><th>Questão</th><th>Resposta</th></tr></thead><tbody>{questoes.map((questao, indice) => <tr key={questao.id}><th scope="row">{indice + 1}. {questao.titulo}</th><td>{questao.opcoes[selecionado.aluno.respostas[questao.id]] ?? 'Não respondida'}</td></tr>)}</tbody></table></div><h3>Observação do aplicador</h3><p className="rp-observacao">{selecionado.aluno.observacao || 'Nenhuma observação registrada.'}</p></section> : <>
        <button type="button" className="rp-visao-link" onClick={() => visaoGeral.current?.showModal()}>Abrir visão geral de todas as respostas</button>
        <dialog ref={visaoGeral} className="rp-dialog" aria-labelledby="rp-visao-titulo"><header className="rp-dialog-header"><div><span className="rp-eyebrow">VISÃO GERAL · {ano}</span><h2 id="rp-visao-titulo">Todas as respostas</h2><p>{titulo}{nomeEscola && turmaSelecionada ? ` · ${nomeEscola}` : ''}</p></div><div className="rp-dialog-actions"><button type="button" onClick={() => window.print()}>Imprimir</button><button type="button" onClick={() => visaoGeral.current?.close()}>Fechar</button></div></header><p>Percentuais calculados sobre respostas válidas de cada questão; registros sem resposta não entram no denominador.</p><div className="rp-table"><table><thead><tr><th>Questão</th><th>Alternativa</th><th>Respostas</th><th>Percentual</th></tr></thead><tbody>{dados.flatMap(({ questao, quantidades, respondidas }, indice) => questao.opcoes.map((opcao, opcaoIndice) => <tr key={`${questao.id}-${opcaoIndice}`}><th scope="row">{indice + 1}. {questao.titulo}</th><td>{opcao}</td><td>{quantidades[opcaoIndice]}</td><td>{respondidas ? (quantidades[opcaoIndice] * 100 / respondidas).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—'}</td></tr>))}</tbody></table></div></dialog>
        <div className="rp-paineis">{dados.map(({ questao, quantidades, respondidas, pendentes }, indice) => <section className="rp-panel" key={questao.id}><span className="rp-eyebrow">QUESTÃO {indice + 1} · RESPOSTAS VÁLIDAS</span><h2>{questao.titulo}</h2><p>{respondidas} respondida(s) · {pendentes} sem resposta válida</p><ul className="rp-barras">{questao.opcoes.map((opcao, opcaoIndice) => { const percentual = respondidas ? quantidades[opcaoIndice] * 100 / respondidas : 0; return <li key={opcao}><div><span>{opcao}</span><strong>{quantidades[opcaoIndice]} · {respondidas ? percentual.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—'}</strong></div><div className="rp-trilho"><div style={{ width: `${percentual}%` }} /></div></li> })}</ul></section>)}</div>
        {turmaSelecionada && <section className="rp-panel"><h2>Alunos da turma</h2><div className="rp-table"><table><thead><tr><th>Aluno</th><th>Situação</th></tr></thead><tbody>{recorte.map(item => <tr key={item.aluno.id}><th scope="row">{item.aluno.nome}</th><td>{situacao(item.aluno)}</td></tr>)}</tbody></table></div></section>}
      </>}
      <footer>SEMECEL · Percurso de transição · Resultados do recorte selecionado</footer>
    </>}
  </div>
}
