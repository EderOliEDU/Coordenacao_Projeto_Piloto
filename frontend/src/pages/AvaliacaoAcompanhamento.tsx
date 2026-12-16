import { useEffect, useState } from 'react'
import api from '../api/client'
import { questoes } from './AvaliacaoFormulario'
import './AvaliacaoAcompanhamento.css'

type Aluno = { id: string; nome: string; respostas: Record<string, number>; observacao: string }
type Turma = { id: string; escolaId: string; escola: string; turma: string; etapa: string; turno: string; professores: string[]; alunos: Aluno[] }
type Situacao = 'Concluída' | 'Em andamento' | 'Não iniciada'

export function situacao(aluno: Aluno): Situacao {
  if (questoes.every(questao => Object.prototype.hasOwnProperty.call(aluno.respostas, questao.id))) return 'Concluída'
  if (Object.keys(aluno.respostas).length || aluno.observacao) return 'Em andamento'
  return 'Não iniciada'
}

export function turmasConsultaveis<T extends { podeAbrir: boolean }>(turmas: T[]): T[] {
  return turmas.filter(turma => turma.podeAbrir)
}

export function resumirAlunos(alunos: Aluno[]) {
  const concluidas = alunos.filter(aluno => situacao(aluno) === 'Concluída').length
  const andamento = alunos.filter(aluno => situacao(aluno) === 'Em andamento').length
  return { total: alunos.length, concluidas, andamento, naoIniciadas: alunos.length - concluidas - andamento }
}

export default function AvaliacaoAcompanhamento({ onVoltar }: { onVoltar: () => void }) {
  const [ano, setAno] = useState(String(new Date().getFullYear()))
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [escola, setEscola] = useState('')
  const [turma, setTurma] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [revisao, setRevisao] = useState(0)
  const anoValido = /^\d{4}$/.test(ano) && Number(ano) >= 2000 && Number(ano) <= 2100

  useEffect(() => {
    const controller = new AbortController()
    setTurmas([]); setEscola(''); setTurma(''); setErro('')
    if (!anoValido) { setCarregando(false); return () => controller.abort() }
    setCarregando(true)
    api.get<Turma[]>('/avaliacao-final/relatorio/resultados', { params: { ano }, signal: controller.signal })
      .then(resultado => { if (!controller.signal.aborted) setTurmas(resultado.data) })
      .catch((falha: any) => { if (!controller.signal.aborted) setErro(falha.response?.data?.error || 'Não foi possível carregar o acompanhamento.') })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false) })
    return () => controller.abort()
  }, [ano, anoValido, revisao])

  const escolas = [...new Map(turmas.map(item => [item.escolaId, item.escola])).entries()].sort((primeira, segunda) => primeira[1].localeCompare(segunda[1], 'pt-BR'))
  const turmasDaEscola = turmas.filter(item => item.escolaId === escola && item.alunos.length > 0)
  const selecionada = turmasDaEscola.find(item => item.id === turma)

  return <section className="acompanhamento-avaliacao">
    <button type="button" onClick={onVoltar}>Voltar</button>
    <h1>Acompanhamento das avaliações</h1>
    <p>Consulte o andamento das avaliações do 5º agrupamento.</p>
    <div className="acompanhamento-filtros">
      <label>Ano letivo<input type="number" min="2000" max="2100" value={ano} onChange={evento => setAno(evento.target.value)} /></label>
      <label>Escola<select value={escola} disabled={!anoValido || carregando || !!erro} onChange={evento => { setEscola(evento.target.value); setTurma('') }}>
        <option value="">Todas as escolas acessíveis</option>{escolas.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>
      <label>Turma<select value={turma} disabled={!escola || carregando || !!erro} onChange={evento => setTurma(evento.target.value)}>
        <option value="">Todas as turmas com alunos</option>{turmasDaEscola.map(item => <option key={item.id} value={item.id}>{item.turma || 'Turma'} · {item.etapa || 'Etapa não informada'} · {item.turno || 'Turno não informado'}</option>)}
      </select></label>
    </div>
    {!anoValido && <p role="alert">Informe um ano entre 2000 e 2100.</p>}
    {erro && <p role="alert">{erro} <button type="button" onClick={() => setRevisao(valor => valor + 1)}>Tentar novamente</button></p>}
    {carregando && <p role="status">Carregando o acompanhamento...</p>}
    {anoValido && !carregando && !erro && <>
      <p className="acompanhamento-nota">São exibidas somente escolas e turmas acessíveis ao usuário. Os totais contam vínculos aluno–turma atuais; um aluno em mais de uma turma é contado em cada vínculo. O ano selecionado identifica as respostas, não o histórico de matrículas.</p>
      {!escolas.length && <p>Nenhuma escola disponível para consulta.</p>}
      {!escola && escolas.map(([id, nome]) => {
        const resumo = resumirAlunos(turmas.filter(item => item.escolaId === id).flatMap(item => item.alunos))
        return <div className="acompanhamento-resultados acompanhamento-cartao" key={id}>
          <h2>{nome}</h2><Resumo {...resumo} />
          <button type="button" className="primary-btn" onClick={() => { setEscola(id); setTurma('') }}>Ver turmas</button>
        </div>
      })}
      {escola && !selecionada && <>
        <h2>{escolas.find(([id]) => id === escola)?.[1]}</h2>
        {!turmasDaEscola.length && <p>Nenhuma turma com alunos registrados nesta escola.</p>}
        {turmasDaEscola.map(item => <div className="acompanhamento-resultados acompanhamento-cartao" key={item.id}>
          <h3>{item.turma || 'Turma'} · {item.turno || 'Turno não informado'}</h3>
          <p>{item.etapa || 'Etapa não informada'} · Professor(a): {item.professores.length ? item.professores.join(', ') : 'Não informado'}</p>
          <Resumo {...resumirAlunos(item.alunos)} />
          <button type="button" className="primary-btn" onClick={() => setTurma(item.id)}>Ver alunos</button>
        </div>)}
      </>}
      {selecionada && <div className="acompanhamento-resultados">
        <h2>{selecionada.escola} · {selecionada.turma || 'Turma'}</h2>
        <p>{selecionada.etapa || 'Etapa não informada'} · {selecionada.turno || 'Turno não informado'} · Professor(a): {selecionada.professores.length ? selecionada.professores.join(', ') : 'Não informado'}</p>
        <Resumo {...resumirAlunos(selecionada.alunos)} />
        <div className="acompanhamento-tabela"><table><thead><tr><th scope="col">Aluno</th><th scope="col">Situação</th><th scope="col">Questões respondidas</th></tr></thead><tbody>{selecionada.alunos.map(item => <tr key={item.id}><td>{item.nome}</td><td>{situacao(item)}</td><td>{questoes.filter(questao => Object.prototype.hasOwnProperty.call(item.respostas, questao.id)).length} de {questoes.length}</td></tr>)}</tbody></table></div>
      </div>}
    </>}
  </section>
}

function Resumo({ total, concluidas, andamento, naoIniciadas }: ReturnType<typeof resumirAlunos>) {
  return <div className="acompanhamento-resumo" aria-label="Resumo das avaliações">
    <div><strong>{total}</strong><span>Alunos</span></div><div><strong>{concluidas}</strong><span>Concluídas</span></div><div><strong>{andamento}</strong><span>Em andamento</span></div><div><strong>{naoIniciadas}</strong><span>Não iniciadas</span></div>
  </div>
}
