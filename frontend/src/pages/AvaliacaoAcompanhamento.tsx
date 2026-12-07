import { useEffect, useState } from 'react'
import api from '../api/client'
import { questoes } from './AvaliacaoFormulario'
import './AvaliacaoAcompanhamento.css'

type Turma = { id: string; escolaId: string; escola: string; turma: string; etapa: string; turno: string; professores: string[]; podeAbrir: boolean }
type Aluno = { id: string; nome: string; respostas: Record<string, number>; observacao: string }
type Situacao = 'Concluída' | 'Em andamento' | 'Não iniciada'

export function situacao(aluno: Aluno): Situacao {
  if (questoes.every(questao => Object.prototype.hasOwnProperty.call(aluno.respostas, questao.id))) return 'Concluída'
  if (Object.keys(aluno.respostas).length || aluno.observacao) return 'Em andamento'
  return 'Não iniciada'
}

export function turmasConsultaveis(turmas: Turma[]): Turma[] {
  return turmas.filter(turma => turma.podeAbrir)
}

export default function AvaliacaoAcompanhamento({ onVoltar }: { onVoltar: () => void }) {
  const [ano, setAno] = useState(String(new Date().getFullYear()))
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [escola, setEscola] = useState('')
  const [turma, setTurma] = useState('')
  const [aluno, setAluno] = useState('')
  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [carregandoTurmas, setCarregandoTurmas] = useState(false)
  const [carregandoAlunos, setCarregandoAlunos] = useState(false)
  const [erro, setErro] = useState('')
  const anoValido = /^\d{4}$/.test(ano) && Number(ano) >= 2000 && Number(ano) <= 2100

  useEffect(() => {
    let ativo = true
    setTurmas([]); setAlunos([]); setEscola(''); setTurma(''); setAluno(''); setErro('')
    if (!anoValido) { setCarregandoTurmas(false); return }
    setCarregandoTurmas(true)
    api.get('/avaliacao-final/formulario/turmas', { params: { ano } })
      .then(resultado => { if (ativo) setTurmas(turmasConsultaveis(resultado.data)) })
      .catch((falha: any) => { if (ativo) setErro(falha.response?.data?.error || 'Não foi possível carregar as turmas.') })
      .finally(() => { if (ativo) setCarregandoTurmas(false) })
    return () => { ativo = false }
  }, [ano, anoValido])

  useEffect(() => {
    let ativo = true
    setAlunos([]); setAluno(''); setErro('')
    if (!turma || !anoValido) { setCarregandoAlunos(false); return }
    setCarregandoAlunos(true)
    api.get(`/avaliacao-final/formulario/turmas/${encodeURIComponent(turma)}/alunos`, { params: { ano } })
      .then(resultado => { if (ativo) setAlunos(resultado.data) })
      .catch((falha: any) => { if (ativo) setErro(falha.response?.data?.error || 'Não foi possível carregar os alunos.') })
      .finally(() => { if (ativo) setCarregandoAlunos(false) })
    return () => { ativo = false }
  }, [ano, anoValido, turma])

  const escolas = [...new Map(turmas.map(item => [item.escolaId, item.escola])).entries()].sort((primeira, segunda) => primeira[1].localeCompare(segunda[1], 'pt-BR'))
  const turmasDaEscola = turmas.filter(item => item.escolaId === escola)
  const selecionada = turmasDaEscola.find(item => item.id === turma)
  const alunosExibidos = aluno ? alunos.filter(item => item.id === aluno) : alunos
  const concluidas = alunos.filter(item => situacao(item) === 'Concluída').length
  const andamento = alunos.filter(item => situacao(item) === 'Em andamento').length
  const naoIniciadas = alunos.length - concluidas - andamento

  return <section className="acompanhamento-avaliacao">
    <button type="button" onClick={onVoltar}>Voltar</button>
    <h1>Acompanhamento das avaliações</h1>
    <p>Consulte o andamento das avaliações do 5º agrupamento.</p>
    <div className="acompanhamento-filtros">
      <label>Ano letivo<input type="number" min="2000" max="2100" value={ano} onChange={evento => setAno(evento.target.value)} /></label>
      <label>Escola<select value={escola} disabled={!anoValido || carregandoTurmas} onChange={evento => { setEscola(evento.target.value); setTurma(''); setAluno(''); setAlunos([]) }}>
        <option value="">Selecione uma escola</option>{escolas.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>
      <label>Turma<select value={turma} disabled={!escola || carregandoTurmas} onChange={evento => { setTurma(evento.target.value); setAluno(''); setAlunos([]) }}>
        <option value="">Selecione uma turma</option>{turmasDaEscola.map(item => <option key={item.id} value={item.id}>{item.turma || 'Turma'} · {item.etapa} · {item.turno || 'Turno não informado'}</option>)}
      </select></label>
      <label>Aluno<select value={aluno} disabled={!turma || carregandoAlunos} onChange={evento => setAluno(evento.target.value)}>
        <option value="">Todos os alunos da turma</option>{alunos.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
      </select></label>
    </div>
    {!anoValido && <p role="alert">Informe um ano entre 2000 e 2100.</p>}
    {erro && <p role="alert">{erro}</p>}
    {carregandoTurmas && <p role="status">Carregando escolas e turmas...</p>}
    {carregandoAlunos && <p role="status">Carregando alunos...</p>}
    {anoValido && !carregandoTurmas && !erro && !turmas.length && <p>Nenhuma turma disponível para consulta.</p>}
    {selecionada && !carregandoAlunos && !erro && <div className="acompanhamento-resultados">
      <h2>{selecionada.escola} · {selecionada.turma || 'Turma'}</h2>
      <p>{selecionada.etapa} · {selecionada.turno || 'Turno não informado'} · Professor(a): {selecionada.professores.length ? selecionada.professores.join(', ') : 'Não informado'}</p>
      <div className="acompanhamento-resumo" aria-label="Resumo da turma">
        <div><strong>{alunos.length}</strong><span>Alunos</span></div>
        <div><strong>{concluidas}</strong><span>Concluídas</span></div>
        <div><strong>{andamento}</strong><span>Em andamento</span></div>
        <div><strong>{naoIniciadas}</strong><span>Não iniciadas</span></div>
      </div>
      {aluno && <p>Resumo referente a toda a turma; a lista está filtrada pelo aluno selecionado.</p>}
      {alunosExibidos.length ? <div className="acompanhamento-tabela"><table>
        <thead><tr><th scope="col">Aluno</th><th scope="col">Situação</th><th scope="col">Questões respondidas</th></tr></thead>
        <tbody>{alunosExibidos.map(item => <tr key={item.id}><td>{item.nome}</td><td>{situacao(item)}</td><td>{questoes.filter(questao => Object.prototype.hasOwnProperty.call(item.respostas, questao.id)).length} de {questoes.length}</td></tr>)}</tbody>
      </table></div> : <p>Nenhum aluno vinculado a esta turma.</p>}
    </div>}
  </section>
}
