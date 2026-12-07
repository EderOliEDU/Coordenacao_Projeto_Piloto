import { useEffect, useRef, useState } from 'react'
import api from '../api/client'
import './AvaliacaoFormulario.css'

type Turma = { id: string; escolaId: string; escola: string; etapa: string; turma: string; turno: string; professores: string[]; situacao: string; podeAbrir: boolean; podeEditar: boolean }
type Aluno = { id: string; nome: string; respostas: Record<string, number>; observacao: string }
export const questoes = [
  { id: 'nome', titulo: 'Nome', opcoes: ['Escreve o 1º nome', 'Escreve o nome completo', 'Não escreve o nome'] },
  { id: 'desenho', titulo: 'Desenho', opcoes: ['Representou formas gráficas', 'Representou formas gráficas parcialmente', 'Não representou nem uma forma'] },
  { id: 'rima', titulo: 'Rima', opcoes: ['Identifica as rimas', 'Identifica as rimas parcialmente', 'Não identifica'] },
  { id: 'frase', titulo: 'Consciência de frase', opcoes: ['Identifica', 'Identifica parcialmente', 'Não identifica'] },
  { id: 'letras_numeros', titulo: 'Letras e números', opcoes: ['Diferencia letras e números', 'Diferencia parcialmente letras e números', 'Não identifica'] },
  { id: 'escrita', titulo: 'Escrita espontânea', instrucao: 'Conceito do processo de escrita da criança', opcoes: ['Utiliza letras', 'Escreve convencionalmente', 'Escreve Parcialmente', 'Não utiliza letras'] },
  { id: 'quantidade', titulo: 'Quantidade (Representação)', opcoes: ['Faz correspondência quantidade e número', 'Faz correspondência quantidade e número parcialmente', 'Não faz correspondência'] },
  { id: 'sequencia', titulo: 'Sequência numérica', opcoes: ['Sim', 'Não'] }
]

export default function AvaliacaoFormulario({ aplicador, onVoltar }: { aplicador: boolean; onVoltar: () => void }) {
  const [ano, setAno] = useState(new Date().getFullYear())
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [opcoes, setOpcoes] = useState<Turma[]>([])
  const [escola, setEscola] = useState('')
  const [buscaTurma, setBuscaTurma] = useState('')
  const [pesquisou, setPesquisou] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const buscaAtual = useRef(0)
  const [turma, setTurma] = useState<Turma | null>(null)
  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [aluno, setAluno] = useState<Aluno | null>(null)
  const [respostas, setRespostas] = useState<Record<string, number>>({})
  const [observacao, setObservacao] = useState('')
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    let ativo = true
    setOpcoes([])
    api.get('/avaliacao-final/formulario/turmas', { params: { ano } })
      .then(resultado => { if (ativo) setOpcoes(resultado.data) })
      .catch((err: any) => { if (ativo) setErro(err.response?.data?.error || 'Não foi possível carregar as opções de busca.') })
    return () => { ativo = false }
  }, [ano])

  const escolas = Array.from(new Map(opcoes.map(item => [item.escolaId, item.escola])).entries())
  const turmasDisponiveis = escola ? opcoes.filter(item => item.escolaId === escola) : opcoes

  async function carregarTurmas() {
    setErro(''); setTurma(null); setAluno(null); setMensagem('')
    if (!escola.trim() && !buscaTurma.trim()) { setTurmas([]); setPesquisou(false); setErro('Informe a escola ou a turma para pesquisar.'); return }
    const busca = ++buscaAtual.current
    setBuscando(true); setTurmas([]); setPesquisou(false)
    try {
      const resultado = await api.get('/avaliacao-final/formulario/turmas', { params: { ano, escolaId: escola || undefined, turmaId: buscaTurma || undefined } })
      if (busca === buscaAtual.current) { setTurmas(resultado.data); setPesquisou(true) }
    } catch (err: any) { if (busca === buscaAtual.current) setErro(err.response?.data?.error || 'Não foi possível carregar turmas.') }
    finally { if (busca === buscaAtual.current) setBuscando(false) }
  }
  function limparPesquisa() { buscaAtual.current++; setTurmas([]); setPesquisou(false); setBuscando(false) }
  async function abrirTurma(selecionada: Turma) {
    setErro(''); setMensagem(''); setOcupado(true)
    try {
      if (!selecionada.podeAbrir) {
        if (!window.confirm(`Assumir ${selecionada.escola} · ${selecionada.turma} para ${ano}?`)) return
        await api.post(`/avaliacao-final/formulario/turmas/${selecionada.id}/assumir`, { ano })
      }
      const resultado = await api.get(`/avaliacao-final/formulario/turmas/${selecionada.id}/alunos`, { params: { ano } })
      setTurma({ ...selecionada, podeEditar: selecionada.podeEditar || !selecionada.podeAbrir }); setAlunos(resultado.data); setAluno(null)
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível abrir a turma.') }
    finally { setOcupado(false) }
  }
  async function salvar() {
    if (!turma || !aluno) return
    setErro(''); setOcupado(true)
    try {
      const resultado = await api.put(`/avaliacao-final/formulario/turmas/${turma.id}/alunos/${aluno.id}`, { ano, respostas, observacao })
      setAlunos(lista => lista.map(item => item.id === aluno.id ? { ...item, respostas, observacao } : item))
      setAluno(null); setMensagem(resultado.data.completo ? 'Avaliação concluída.' : 'Rascunho salvo.')
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível salvar.') }
    finally { setOcupado(false) }
  }
  return <section style={{ maxWidth: 1000, margin: '0 auto', padding: 24 }}>
    <h1>Avaliação final do 5º Agrupamento</h1>
    {erro && <p role="alert">{erro}</p>}{mensagem && <p role="status">{mensagem}</p>}
    {!turma && <><button type="button" onClick={onVoltar}>Voltar</button><form onSubmit={event => { event.preventDefault(); void carregarTurmas() }}>
      <label>Ano letivo <input type="number" min="2000" max="2100" value={ano} onChange={event => { setAno(Number(event.target.value)); setEscola(''); setBuscaTurma(''); limparPesquisa() }} style={{ width: 120 }} /></label>
      <div className="field"><label>Escola<select value={escola} onChange={event => { setEscola(event.target.value); setBuscaTurma(''); limparPesquisa() }}><option value="">Selecione uma escola</option>{escolas.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label></div>
      <div className="field"><label>Turma<select value={buscaTurma} onChange={event => { setBuscaTurma(event.target.value); limparPesquisa() }}><option value="">Selecione uma turma</option>{turmasDisponiveis.map(item => <option key={item.id} value={item.id}>{!escola ? item.escola + ' · ' : ''}{item.turma || 'Turma'} · {item.etapa} · {item.turno || 'Turno não informado'}</option>)}</select></label></div>
      <button type="submit" className="primary-btn" disabled={buscando}>{buscando ? 'Pesquisando...' : 'Pesquisar'}</button>
      </form>
      <p>Informe a escola, a turma ou ambos para buscar turmas do 5º Agrupamento.</p>
      {pesquisou && !turmas.length && <p role="status">Nenhuma turma encontrada para os filtros informados.</p>}
      {turmas.map(item => <div className="auth-card" style={{ marginBottom: 12 }} key={item.id}>
        <strong>{item.escola}</strong><p>{item.turma || 'Turma'} · {item.turno || 'Turno não informado'} · {item.situacao === 'ocupada' ? 'Atribuída' : item.situacao === 'minha' ? 'Sua turma' : 'Disponível'}</p>
        <p>Etapas: {item.etapa || 'Não informadas'}</p><p>Professor(a): {item.professores.length ? item.professores.join(', ') : 'Não informado'}</p>
        {(item.podeAbrir || (aplicador && item.situacao === 'disponivel')) && <button className="primary-btn" disabled={ocupado} onClick={() => abrirTurma(item)}>{item.podeAbrir ? 'Abrir turma' : 'Assumir turma'}</button>}
      </div>)}
    </>}
    {turma && !aluno && <><button onClick={carregarTurmas}>Voltar às turmas</button><h2>{turma.escola} · {turma.turma}</h2>
      <p>Etapas: {turma.etapa || 'Não informadas'}. Confira a relação de alunos do 5º agrupamento antes de registrar respostas.</p>
      {alunos.map(item => <div className="auth-card" style={{ marginBottom: 12 }} key={item.id}>
        <strong>{item.nome}</strong><p>{questoes.every(questao => Object.prototype.hasOwnProperty.call(item.respostas, questao.id)) ? 'Concluído' : Object.keys(item.respostas).length || item.observacao ? 'Rascunho' : 'Não iniciado'}</p>
        <button className="primary-btn" onClick={() => { setAluno(item); setRespostas({ ...item.respostas }); setObservacao(item.observacao || ''); setMensagem('') }}>Abrir formulário</button>
      </div>)}{!alunos.length && <p>Nenhum aluno vinculado a esta turma.</p>}</>}
    {aluno && <><button onClick={() => setAluno(null)}>Voltar aos alunos</button><h2>{aluno.nome}</h2><p>{turma?.podeEditar ? 'Responda todas as questões ou salve um rascunho.' : 'Consulta das respostas.'}</p>
      {questoes.map((questao, numero) => <fieldset className="avaliacao-questao" key={questao.id}>
        <legend><span className="avaliacao-questao-numero">{numero + 1}</span> {questao.titulo}</legend>
        {'instrucao' in questao && <p className="avaliacao-questao-instrucao">{questao.instrucao}</p>}
        <div className="avaliacao-opcoes">{questao.opcoes.map((opcao, indice) => <label key={opcao} className={`avaliacao-opcao${respostas[questao.id] === indice ? ' avaliacao-opcao-selecionada' : ''}`}>
          <input type="radio" name={questao.id} checked={respostas[questao.id] === indice} disabled={!turma?.podeEditar} onChange={() => setRespostas({ ...respostas, [questao.id]: indice })} />{opcao}</label>)}</div>
      </fieldset>)}
      <div className="auth-card" style={{ marginBottom: 14 }}>
        <label htmlFor="observacao-avaliacao">Observação sobre a avaliação (opcional)</label>
        <textarea id="observacao-avaliacao" value={observacao} onChange={event => setObservacao(event.target.value)} readOnly={!turma?.podeEditar} maxLength={4000} rows={4} style={{ display: 'block', width: '100%' }} />
      </div>
      {turma?.podeEditar && <button className="primary-btn" disabled={ocupado} onClick={salvar}>Salvar</button>}</>}
  </section>
}
