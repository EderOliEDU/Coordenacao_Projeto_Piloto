import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiFonica from '../api/client'
import { avaliacaoCadastrosApi } from '../api/avaliacaoCadastros'

interface ProfessorAdmin {
  cpf: string
  nome: string
  nomeSocial: string | null
  email: string | null
  corporativoEmail: string | null
  senhaConfigurada: boolean
}

interface EscolaAdmin {
  id: string
  nome: string
}

interface TurmaAdmin {
  id: string
  nome: string
  escolaId: string
  escolaNome: string
  etapaDescricao: string | null
  turno: string | null
}

interface AtribuicaoProfessor {
  cpf: string
  nome: string | null
  turmaId: string
  turmaNome: string
  escolaId: string
  escolaNome: string
  etapaDescricao: string | null
  turno: string | null
}

interface AlunoAdmin {
  id: string
  nome: string
  cpf: string | null
  inep: string | null
  situacao: string | null
}

interface EnturmacaoAluno {
  alunoId: string
  alunoNome: string | null
  turmaId: string
  turmaNome: string
  escolaId: string
  escolaNome: string
  etapaDescricao: string | null
  turno: string | null
}

interface AvaliacaoFase {
  id: string
  nome: string
  dataInicio: string
  dataFim: string
  ativa: boolean
  ordem: number
  descricao: string | null
}

type PerfilAcesso = 'SUPERADMIN' | 'ADMINISTRADOR' | 'COORDENADOR' | 'DIRETOR'  | 'APLICADOR'

interface UsuarioAcesso {
  id: string
  cpf: string
  nome: string | null
  perfil: PerfilAcesso
  escolaId: string | null
  escolaNome: string | null
  ativo: boolean
}

function formatarCpf(cpf: string) {
  const digitos = (cpf || '').replace(/\D/g, '').padStart(11, '0')
  return digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

function onlyDigits(value: string) {
  return value.replace(/\D/g, '')
}

export default function SuperadminPage({ avaliacao = false, onVoltar }: { avaliacao?: boolean; onVoltar?: () => void }) {
  const api = avaliacao ? avaliacaoCadastrosApi : apiFonica
  const navigate = useNavigate()
  const professor = JSON.parse(sessionStorage.getItem('professor') || '{}')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [professores, setProfessores] = useState<ProfessorAdmin[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [escolas, setEscolas] = useState<EscolaAdmin[]>([])
  const [turmas, setTurmas] = useState<TurmaAdmin[]>([])
  const [acessos, setAcessos] = useState<UsuarioAcesso[]>([])
  const [acessosLoading, setAcessosLoading] = useState(false)
  const [acessosVisiveis, setAcessosVisiveis] = useState(false)
  const [acessosQuery, setAcessosQuery] = useState('')
  const [acessosPerfil, setAcessosPerfil] = useState('')
  const [acessosStatus, setAcessosStatus] = useState('')
  const acessosRequest = useRef(0)
  const [acessosRevisao, setAcessosRevisao] = useState(0)
  const [acessoCpf, setAcessoCpf] = useState('')
  const [acessoNome, setAcessoNome] = useState('')
  const [acessoPerfil, setAcessoPerfil] = useState<PerfilAcesso>('COORDENADOR')
  const [acessoEscolaId, setAcessoEscolaId] = useState('')
  const [novoProfessor, setNovoProfessor] = useState({
    cpf: '',
    nome: '',
    nomeSocial: '',
    email: '',
    corporativoEmail: '',
  })
  const [novoAluno, setNovoAluno] = useState({
    nome: '',
    cpf: '',
    inep: '',
    situacao: 'ATIVO',
    turmaId: '',
  })
  const [atribuicaoCpf, setAtribuicaoCpf] = useState('')
  const [atribuicaoNome, setAtribuicaoNome] = useState('')
  const [atribuicaoTurmaId, setAtribuicaoTurmaId] = useState('')
  const [atribuicoes, setAtribuicoes] = useState<AtribuicaoProfessor[]>([])
  const [atribuicoesLoading, setAtribuicoesLoading] = useState(false)
  const [alunoQuery, setAlunoQuery] = useState('')
  const [alunos, setAlunos] = useState<AlunoAdmin[]>([])
  const [alunosLoading, setAlunosLoading] = useState(false)
  const [transferindoAluno, setTransferindoAluno] = useState(false)
  const [alunoSelecionado, setAlunoSelecionado] = useState<AlunoAdmin | null>(null)
  const [enturmacaoAlunoId, setEnturmacaoAlunoId] = useState('')
  const [enturmacaoAlunoNome, setEnturmacaoAlunoNome] = useState('')
  const [enturmacaoTurmaId, setEnturmacaoTurmaId] = useState('')
  const [enturmacoes, setEnturmacoes] = useState<EnturmacaoAluno[]>([])
  const enturmacoesRequest = useRef(0)
  const [enturmacoesLoading, setEnturmacoesLoading] = useState(false)
  const [fases, setFases] = useState<AvaliacaoFase[]>([])
  const [novaFase, setNovaFase] = useState({
    nome: '',
    dataInicio: '',
    dataFim: '',
    ordem: '1',
    descricao: '',
  })
  const [faseEmEdicaoId, setFaseEmEdicaoId] = useState('')

  function carregarFases() {
    api.get('/superadmin/avaliacao-fases')
      .then((res) => setFases(res.data || []))
      .catch((err) => setError(err.response?.data?.error || 'Nao foi possivel carregar fases'))
  }

  function carregarAcessos() {
    if (!acessosVisiveis) return
    const request = ++acessosRequest.current
    setAcessosLoading(true)
    api.get('/superadmin/acessos', { params: {
      q: acessosQuery.trim() || undefined,
      perfil: acessosPerfil || undefined,
      status: acessosStatus || undefined
    } })
      .then((res) => { if (request === acessosRequest.current) setAcessos(res.data || []) })
      .catch((err) => { if (request === acessosRequest.current) {
        setAcessos([])
        setError(err.response?.data?.error || 'Não foi possível carregar acessos')
      } })
      .finally(() => { if (request === acessosRequest.current) setAcessosLoading(false) })
  }

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setProfessores([])
      return
    }

    const timer = window.setTimeout(() => {
      setLoading(true)
      setError('')
      api.get('/superadmin/professores', { params: { q: trimmed } })
        .then((res) => setProfessores(res.data || []))
        .catch((err) => setError(err.response?.data?.error || 'Nao foi possivel buscar professores'))
        .finally(() => setLoading(false))
    }, 300)

    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    api.get('/superadmin/escolas')
      .then((res) => setEscolas(res.data || []))
      .catch(() => setEscolas([]))
    api.get('/superadmin/turmas')
      .then((res) => setTurmas(res.data || []))
      .catch(() => setTurmas([]))
    if (!avaliacao) carregarFases()
  }, [])

  useEffect(() => {
    ++acessosRequest.current
    if (!acessosVisiveis) {
      setAcessosLoading(false)
      return
    }
    setAcessosLoading(true)
    const timer = window.setTimeout(() => carregarAcessos(), 300)
    return () => { window.clearTimeout(timer); ++acessosRequest.current }
  }, [acessosVisiveis, acessosQuery, acessosPerfil, acessosStatus, acessosRevisao])

  useEffect(() => {
    const trimmed = alunoQuery.trim()
    if (trimmed.length < 2) {
      setAlunos([])
      return
    }

    const timer = window.setTimeout(() => {
      setAlunosLoading(true)
      setError('')
      api.get('/superadmin/alunos', { params: { q: trimmed } })
        .then((res) => setAlunos(res.data || []))
        .catch((err) => setError(err.response?.data?.error || 'Nao foi possivel buscar alunos'))
        .finally(() => setAlunosLoading(false))
    }, 300)

    return () => window.clearTimeout(timer)
  }, [alunoQuery])

  async function resetarSenha(targetCpf: string) {
    const cpfLimpo = onlyDigits(targetCpf)
    if (!window.confirm(`Resetar a senha do CPF ${formatarCpf(cpfLimpo)} para NULL?`)) return

    setMessage('')
    setError('')
    try {
      await api.post('/superadmin/professores/resetar-senha', { cpf: cpfLimpo })
      setMessage(`Senha resetada para NULL: ${formatarCpf(cpfLimpo)}`)
      setProfessores((items) => items.map((item) => item.cpf === cpfLimpo ? { ...item, senhaConfigurada: false } : item))
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel resetar a senha')
    }
  }

  async function alterarSenha(targetCpf: string) {
    const cpfLimpo = onlyDigits(targetCpf)
    const novaSenha = window.prompt(`Nova senha para ${formatarCpf(cpfLimpo)}:`)
    if (!novaSenha) return

    setMessage('')
    setError('')
    try {
      await api.post('/superadmin/professores/alterar-senha', { cpf: cpfLimpo, senha: novaSenha })
      setMessage(`Senha alterada: ${formatarCpf(cpfLimpo)}`)
      setProfessores((items) => items.map((item) => item.cpf === cpfLimpo ? { ...item, senhaConfigurada: true } : item))
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel alterar a senha')
    }
  }

  async function alterarEmailCorporativo(item: ProfessorAdmin) {
    const cpfLimpo = onlyDigits(item.cpf)
    const emailAtual = item.corporativoEmail || ''
    const contaAtual = emailAtual.replace(/@edu\.rondonopolis\.mt\.gov\.br$/i, '')
    const conta = window.prompt('Conta corporativa sem dominio:', contaAtual)
    if (!conta) return

    setMessage('')
    setError('')
    try {
      const res = await api.post('/superadmin/professores/alterar-email-corporativo', { cpf: cpfLimpo, conta })
      const corporativoEmail = res.data?.corporativoEmail || `${conta}@edu.rondonopolis.mt.gov.br`
      setMessage(`E-mail corporativo atualizado: ${corporativoEmail}`)
      setProfessores((items) => items.map((professorItem) => (
        professorItem.cpf === cpfLimpo ? { ...professorItem, corporativoEmail } : professorItem
      )))
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel alterar o e-mail corporativo')
    }
  }

  function selecionarParaAcesso(item: ProfessorAdmin) {
    setAcessoCpf(onlyDigits(item.cpf))
    setAcessoNome(item.nomeSocial || item.nome || '')
  }

  function selecionarParaAtribuicao(item: ProfessorAdmin) {
    const cpfLimpo = onlyDigits(item.cpf)
    setAtribuicaoCpf(cpfLimpo)
    setAtribuicaoNome(item.nomeSocial || item.nome || '')
    carregarAtribuicoes(cpfLimpo)
  }

  function selecionarAlunoParaEnturmacao(item: AlunoAdmin) {
    if (transferindoAluno) return
    setAlunoSelecionado(item)
    setEnturmacaoAlunoId(item.id)
    setEnturmacaoAlunoNome(item.nome || '')
    carregarEnturmacoes(item.id)
  }

  function carregarAtribuicoes(cpf = atribuicaoCpf) {
    const cpfLimpo = onlyDigits(cpf)
    if (cpfLimpo.length !== 11) {
      setAtribuicoes([])
      return
    }

    setAtribuicoesLoading(true)
    api.get(`/superadmin/professores/${cpfLimpo}/atribuicoes`)
      .then((res) => setAtribuicoes(res.data || []))
      .catch((err) => setError(err.response?.data?.error || 'Nao foi possivel carregar atribuicoes'))
      .finally(() => setAtribuicoesLoading(false))
  }

  function carregarEnturmacoes(alunoId = enturmacaoAlunoId) {
    const request = ++enturmacoesRequest.current
    if (!alunoId) {
      setEnturmacoes([])
      return
    }

    setEnturmacoesLoading(true)
    api.get(`/superadmin/alunos/${alunoId}/turmas`)
      .then((res) => { if (request === enturmacoesRequest.current) setEnturmacoes(res.data || []) })
      .catch((err) => { if (request === enturmacoesRequest.current) setError(err.response?.data?.error || 'Nao foi possivel carregar turmas do aluno') })
      .finally(() => { if (request === enturmacoesRequest.current) setEnturmacoesLoading(false) })
  }

  async function salvarAcesso() {
    const cpfLimpo = onlyDigits(acessoCpf)
    const precisaEscola = acessoPerfil === 'COORDENADOR' || acessoPerfil === 'DIRETOR'

    setMessage('')
    setError('')
    try {
      await api.post('/superadmin/acessos', {
        cpf: cpfLimpo,
        perfil: acessoPerfil,
        escolaId: precisaEscola ? acessoEscolaId : null,
      })
      setMessage(`Acesso cadastrado para ${formatarCpf(cpfLimpo)}`)
      setAcessoCpf('')
      setAcessoNome('')
      setAcessoEscolaId('')
      setAcessosRevisao(revisao => revisao + 1)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel cadastrar o acesso')
    }
  }

  async function alterarStatusAcesso(item: UsuarioAcesso) {
    setMessage('')
    setError('')
    try {
      await api.patch(`/superadmin/acessos/${item.id}`, { ativo: !item.ativo })
      setMessage(`${item.ativo ? 'Acesso desativado' : 'Acesso ativado'}: ${item.perfil}`)
      setAcessosRevisao(revisao => revisao + 1)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel alterar o acesso')
    }
  }

  async function cadastrarProfessor() {
    setMessage('')
    setError('')
    try {
      await api.post('/superadmin/professores', {
        ...novoProfessor,
        cpf: onlyDigits(novoProfessor.cpf),
      })
      setMessage(`Professor cadastrado: ${formatarCpf(novoProfessor.cpf)}`)
      setNovoProfessor({ cpf: '', nome: '', nomeSocial: '', email: '', corporativoEmail: '' })
      setQuery(novoProfessor.nome || novoProfessor.cpf)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel cadastrar o professor')
    }
  }

  async function cadastrarAluno() {
    setMessage('')
    setError('')
    try {
      const res = await api.post('/superadmin/alunos', {
        ...novoAluno,
        cpf: onlyDigits(novoAluno.cpf),
      })
      setMessage(`Aluno cadastrado e enturmado. ID: ${res.data?.alunoId || ''}`)
      setNovoAluno({ nome: '', cpf: '', inep: '', situacao: 'ATIVO', turmaId: '' })
      setAlunoQuery(novoAluno.nome || novoAluno.cpf || novoAluno.inep)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel cadastrar o aluno')
    }
  }

  async function cadastrarFase() {
    setMessage('')
    setError('')
    try {
      const payload = {
        ...novaFase,
        ordem: Number(novaFase.ordem) || 1,
      }

      if (faseEmEdicaoId) {
        await api.patch(`/superadmin/avaliacao-fases/${faseEmEdicaoId}`, payload)
        setMessage('Fase atualizada')
      } else {
        await api.post('/superadmin/avaliacao-fases', payload)
        setMessage('Fase cadastrada')
      }

      setNovaFase({ nome: '', dataInicio: '', dataFim: '', ordem: '1', descricao: '' })
      setFaseEmEdicaoId('')
      carregarFases()
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel salvar a fase')
    }
  }

  function editarFase(item: AvaliacaoFase) {
    setMessage('')
    setError('')
    setFaseEmEdicaoId(item.id)
    setNovaFase({
      nome: item.nome || '',
      dataInicio: item.dataInicio || '',
      dataFim: item.dataFim || '',
      ordem: String(item.ordem || 1),
      descricao: item.descricao || '',
    })
  }

  function cancelarEdicaoFase() {
    setFaseEmEdicaoId('')
    setNovaFase({ nome: '', dataInicio: '', dataFim: '', ordem: '1', descricao: '' })
  }

  async function alterarStatusFase(item: AvaliacaoFase) {
    setMessage('')
    setError('')
    try {
      await api.patch(`/superadmin/avaliacao-fases/${item.id}`, { ativa: !item.ativa })
      setMessage(item.ativa ? 'Fase desativada' : 'Fase ativada')
      carregarFases()
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel alterar a fase')
    }
  }

  async function excluirFase(item: AvaliacaoFase) {
    if (!window.confirm(`Excluir a fase "${item.nome}"? Esta acao so sera permitida se nao houver registros vinculados.`)) return

    setMessage('')
    setError('')
    try {
      await api.delete(`/superadmin/avaliacao-fases/${item.id}`)
      setMessage('Fase excluida')
      if (faseEmEdicaoId === item.id) cancelarEdicaoFase()
      carregarFases()
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel excluir a fase')
    }
  }

  async function adicionarAtribuicao() {
    const cpfLimpo = onlyDigits(atribuicaoCpf)
    setMessage('')
    setError('')
    try {
      await api.post(`/superadmin/professores/${cpfLimpo}/atribuicoes`, { turmaId: atribuicaoTurmaId })
      setMessage('Turma atribuida ao professor')
      setAtribuicaoTurmaId('')
      carregarAtribuicoes(cpfLimpo)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel atribuir a turma')
    }
  }

  async function removerAtribuicao(item: AtribuicaoProfessor) {
    if (!window.confirm(`Remover ${item.turmaNome} de ${formatarCpf(item.cpf)}?`)) return

    setMessage('')
    setError('')
    try {
      await api.delete(`/superadmin/professores/${item.cpf}/atribuicoes/${item.turmaId}`)
      setMessage('Atribuicao removida')
      setAtribuicoes((items) => items.filter((atribuicao) => atribuicao.turmaId !== item.turmaId))
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel remover a atribuicao')
    }
  }

  async function transferirAlunoSelecionado() {
    if (!alunoSelecionado || alunoSelecionado.id !== enturmacaoAlunoId || transferindoAluno) return
    const aluno = alunoSelecionado
    if (!window.confirm(`Confirmar transferência para fora da rede de ${aluno.nome} (ID ${aluno.id}${aluno.inep ? `, INEP ${aluno.inep}` : ''})? Todos os vínculos com turmas e a escola atual serão removidos nos projetos que compartilham o cadastro. As avaliações e respostas serão preservadas.`)) return
    ++enturmacoesRequest.current
    setEnturmacoesLoading(false)
    setTransferindoAluno(true)
    setMessage('')
    setError('')
    try {
      await api.post(`/superadmin/alunos/${aluno.id}/transferencia`, { confirmar: true })
      setEnturmacoes([])
      setEnturmacaoTurmaId('')
      setAlunoSelecionado({ ...aluno, situacao: 'TRANSFERIDO' })
      setAlunos(items => items.map(item => item.id === aluno.id ? { ...item, situacao: 'TRANSFERIDO' } : item))
      setMessage(`Transferência de ${aluno.nome} registrada. Situação: TRANSFERIDO. Nenhuma turma vinculada.`)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Não foi possível registrar a transferência')
    } finally {
      setTransferindoAluno(false)
    }
  }

  async function adicionarEnturmacao() {
    setMessage('')
    setError('')
    try {
      await api.post(`/superadmin/alunos/${enturmacaoAlunoId}/turmas`, { turmaId: enturmacaoTurmaId })
      setMessage('Turma atribuida ao aluno')
      setAlunoSelecionado(item => item && item.id === enturmacaoAlunoId && item.situacao === 'TRANSFERIDO' ? { ...item, situacao: 'ATIVO' } : item)
      setAlunos(items => items.map(item => item.id === enturmacaoAlunoId && item.situacao === 'TRANSFERIDO' ? { ...item, situacao: 'ATIVO' } : item))
      setEnturmacaoTurmaId('')
      carregarEnturmacoes(enturmacaoAlunoId)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel atribuir a turma ao aluno')
    }
  }

  async function removerEnturmacao(item: EnturmacaoAluno) {
    if (!window.confirm(`Desatribuir ${item.turmaNome} do aluno ${item.alunoNome || enturmacaoAlunoNome}?`)) return

    setMessage('')
    setError('')
    try {
      await api.delete(`/superadmin/alunos/${item.alunoId}/turmas/${item.turmaId}`)
      setMessage('Turma desatribuida do aluno')
      setEnturmacoes((items) => items.filter((enturmacao) => enturmacao.turmaId !== item.turmaId))
    } catch (err: any) {
      setError(err.response?.data?.error || 'Nao foi possivel desatribuir a turma do aluno')
    }
  }

  const perfilPrecisaEscola = acessoPerfil === 'COORDENADOR' || acessoPerfil === 'DIRETOR'

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto', padding: '32px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, color: '#0984e3', fontSize: 24 }}>Parametrização e cadastros do projeto</h1>
          <p style={{ margin: '4px 0 0', color: '#636e72', fontSize: 14 }}>Ola, {professor.nome || 'superadministrador'}</p>
        </div>
        <button onClick={() => avaliacao && onVoltar ? onVoltar() : navigate('/turmas')} style={{ background: '#dfe6e9', color: '#2d3436' }}>Voltar</button>
      </div>

      <p>{avaliacao ? 'Administre os cadastros e os perfis de acesso da Avaliação final do 5º Agrupamento.' : 'Administre os cadastros, os perfis de acesso e os ciclos de coleta utilizados no registro pelo professor e na verificação posterior por aplicadores.'}</p>

      {(message || error) && (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 14px',
            borderRadius: 8,
            background: error ? '#fff5f5' : '#f0fff8',
            border: `1px solid ${error ? '#fab1a0' : '#55efc4'}`,
            color: error ? '#c0392b' : '#006b54',
            fontWeight: 600,
          }}
        >
          {error || message}
        </div>
      )}

      {!avaliacao && <section style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.05)', marginBottom: 16 }}>
        <h2 id="fases" style={{ margin: '0 0 12px', fontSize: 18 }}>Fases e períodos de coleta</h2>
        <p>As duas etapas do processo identificam quem coleta os dados. As fases abaixo definem os ciclos e os períodos de coleta do projeto.</p>
        {faseEmEdicaoId && (
          <div style={{ marginBottom: 12, padding: '10px 12px', borderRadius: 8, background: '#fff8e1', border: '1px solid #ffe3a3', color: '#6d4c00', fontWeight: 700 }}>
            Editando fase. Salve ou cancele para cadastrar uma nova.
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Nome
            <input value={novaFase.nome} onChange={(event) => setNovaFase((item) => ({ ...item, nome: event.target.value }))} placeholder="Ex.: 2ª Fase" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Inicio
            <input type="date" value={novaFase.dataInicio} onChange={(event) => setNovaFase((item) => ({ ...item, dataInicio: event.target.value }))} />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Fim
            <input type="date" value={novaFase.dataFim} onChange={(event) => setNovaFase((item) => ({ ...item, dataFim: event.target.value }))} />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Ordem
            <input value={novaFase.ordem} onChange={(event) => setNovaFase((item) => ({ ...item, ordem: onlyDigits(event.target.value) || '1' }))} />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Descricao
            <input value={novaFase.descricao} onChange={(event) => setNovaFase((item) => ({ ...item, descricao: event.target.value }))} placeholder="Opcional" />
          </label>
          <button type="button" onClick={cadastrarFase} style={{ background: '#0984e3', color: '#fff' }}>
            {faseEmEdicaoId ? 'Salvar fase' : 'Cadastrar fase'}
          </button>
          {faseEmEdicaoId && (
            <button type="button" onClick={cancelarEdicaoFase} style={{ background: '#dfe6e9', color: '#2d3436' }}>
              Cancelar
            </button>
          )}
        </div>

        <div style={{ marginTop: 14, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ color: '#636e72', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px' }}>Fase</th>
                <th style={{ padding: '8px 6px' }}>Periodo</th>
                <th style={{ padding: '8px 6px' }}>Status</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Acao</th>
              </tr>
            </thead>
            <tbody>
              {fases.map((item) => (
                <tr key={item.id} style={{ borderTop: '1px solid #edf2f7' }}>
                  <td style={{ padding: '10px 6px', fontWeight: 800 }}>{item.nome}</td>
                  <td style={{ padding: '10px 6px' }}>{item.dataInicio} a {item.dataFim}</td>
                  <td style={{ padding: '10px 6px', color: item.ativa ? '#00b894' : '#636e72', fontWeight: 700 }}>{item.ativa ? 'Ativa' : 'Inativa'}</td>
                  <td style={{ padding: '10px 6px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => editarFase(item)} style={{ background: '#74b9ff', color: '#fff' }}>
                        Editar
                      </button>
                      <button type="button" onClick={() => alterarStatusFase(item)} style={{ background: item.ativa ? '#ff7675' : '#00b894', color: '#fff' }}>
                        {item.ativa ? 'Desativar' : 'Ativar'}
                      </button>
                      <button type="button" onClick={() => excluirFase(item)} style={{ background: '#d63031', color: '#fff' }}>
                        Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {fases.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: '12px 6px', color: '#636e72' }}>Nenhuma fase cadastrada.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>}

      <section style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.05)', marginBottom: 16 }}>
        <h2 id="professores" style={{ margin: '0 0 12px', fontSize: 18 }}>Cadastrar professor</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            CPF
            <input value={novoProfessor.cpf} onChange={(event) => setNovoProfessor((item) => ({ ...item, cpf: onlyDigits(event.target.value) }))} placeholder="CPF" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Nome
            <input value={novoProfessor.nome} onChange={(event) => setNovoProfessor((item) => ({ ...item, nome: event.target.value }))} placeholder="Nome completo" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Nome social
            <input value={novoProfessor.nomeSocial} onChange={(event) => setNovoProfessor((item) => ({ ...item, nomeSocial: event.target.value }))} placeholder="Opcional" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            E-mail
            <input value={novoProfessor.email} onChange={(event) => setNovoProfessor((item) => ({ ...item, email: event.target.value }))} placeholder="E-mail pessoal" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            E-mail corporativo
            <input value={novoProfessor.corporativoEmail} onChange={(event) => setNovoProfessor((item) => ({ ...item, corporativoEmail: event.target.value }))} placeholder="usuario@edu.rondonopolis.mt.gov.br" />
          </label>
          <button type="button" onClick={cadastrarProfessor} style={{ background: '#0984e3', color: '#fff' }}>
            Cadastrar professor
          </button>
        </div>
      </section>

      <section style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.05)', marginBottom: 16 }}>
        <h2 id="alunos" style={{ margin: '0 0 12px', fontSize: 18 }}>Cadastrar aluno</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Nome
            <input value={novoAluno.nome} onChange={(event) => setNovoAluno((item) => ({ ...item, nome: event.target.value }))} placeholder="Nome do aluno" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            CPF
            <input value={novoAluno.cpf} onChange={(event) => setNovoAluno((item) => ({ ...item, cpf: onlyDigits(event.target.value) }))} placeholder="Opcional" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            INEP
            <input value={novoAluno.inep} onChange={(event) => setNovoAluno((item) => ({ ...item, inep: event.target.value }))} placeholder="Opcional" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Situacao
            <input value={novoAluno.situacao} onChange={(event) => setNovoAluno((item) => ({ ...item, situacao: event.target.value }))} placeholder="ATIVO" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Turma
            <select value={novoAluno.turmaId} onChange={(event) => setNovoAluno((item) => ({ ...item, turmaId: event.target.value }))}>
              <option value="">Selecione a turma</option>
              {turmas.map((turma) => (
                <option key={turma.id} value={turma.id}>{turma.escolaNome} - {turma.nome}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={cadastrarAluno} style={{ background: '#00b894', color: '#fff' }}>
            Cadastrar aluno
          </button>
        </div>
      </section>

      <section style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.05)', marginBottom: 16 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Atribuir e desatribuir turmas do aluno</h2>

        <input
          value={alunoQuery}
          onChange={(event) => setAlunoQuery(event.target.value)}
          placeholder="Buscar aluno por nome, CPF ou INEP"
        />

        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {alunosLoading && <p style={{ margin: 0, color: '#636e72' }}>Buscando alunos...</p>}
          {!alunosLoading && alunoQuery.trim().length >= 2 && alunos.length === 0 && (
            <p style={{ margin: 0, color: '#636e72' }}>Nenhum aluno encontrado.</p>
          )}
          {alunos.map((item) => (
            <div key={item.id} style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 800 }}>{item.nome || 'Nome nao informado'}</div>
                <div style={{ color: '#636e72', fontSize: 13 }}>
                  ID {item.id}
                  {item.cpf && <> · CPF {formatarCpf(item.cpf)}</>}
                  {item.inep && <> · INEP {item.inep}</>}
                  {item.situacao && <> · {item.situacao}</>}
                </div>
              </div>
              <button type="button" disabled={transferindoAluno} onClick={() => selecionarAlunoParaEnturmacao(item)} style={{ background: '#00b894', color: '#fff' }}>
                Gerenciar turmas
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'end', marginTop: 16 }}>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Aluno
            <input value={enturmacaoAlunoNome} onChange={(event) => setEnturmacaoAlunoNome(event.target.value)} placeholder="Selecionado na busca" disabled />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            ID do aluno
            <input
              value={enturmacaoAlunoId}
              disabled={transferindoAluno}
              onChange={(event) => { setEnturmacaoAlunoId(onlyDigits(event.target.value)); setEnturmacaoAlunoNome(''); setAlunoSelecionado(null); setEnturmacoes([]) }}
              onBlur={() => carregarEnturmacoes()}
              placeholder="ID"
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Turma
            <select value={enturmacaoTurmaId} onChange={(event) => setEnturmacaoTurmaId(event.target.value)}>
              <option value="">Selecione a turma</option>
              {turmas.map((turma) => (
                <option key={turma.id} value={turma.id}>{turma.escolaNome} - {turma.nome}</option>
              ))}
            </select>
          </label>
          <button type="button" disabled={transferindoAluno} onClick={adicionarEnturmacao} style={{ background: '#0984e3', color: '#fff' }}>
            Atribuir turma ao aluno
          </button>
        </div>

        <div style={{ marginTop: 16, padding: 12, border: '1px solid #f0d5d5', borderRadius: 8 }}>
          <strong>Transferência para fora da rede</strong>
          <p>Retira o aluno de todas as turmas e da escola atual e registra a situação TRANSFERIDO. O cadastro é compartilhado entre os projetos. As avaliações e respostas permanecem preservadas.</p>
          {alunoSelecionado && <p>Aluno: {alunoSelecionado.nome} · Situação: {alunoSelecionado.situacao || 'Não informada'}</p>}
          <button type="button" disabled={transferindoAluno || !alunoSelecionado || alunoSelecionado.id !== enturmacaoAlunoId}
            onClick={transferirAlunoSelecionado} style={{ background: '#b33939', color: '#fff' }}>
            {transferindoAluno ? 'Registrando transferência...' : 'Registrar transferência para fora da rede'}
          </button>
          {!alunoSelecionado && <p>Busque o aluno acima e clique em “Gerenciar turmas” para registrar a transferência.</p>}
        </div>

        <div style={{ marginTop: 14, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ color: '#636e72', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px' }}>Escola</th>
                <th style={{ padding: '8px 6px' }}>Turma</th>
                <th style={{ padding: '8px 6px' }}>Turno</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Acao</th>
              </tr>
            </thead>
            <tbody>
              {enturmacoesLoading && (
                <tr>
                  <td colSpan={4} style={{ padding: '12px 6px', color: '#636e72' }}>Carregando turmas do aluno...</td>
                </tr>
              )}
              {!enturmacoesLoading && enturmacaoAlunoId && enturmacoes.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: '12px 6px', color: '#636e72' }}>Nenhuma turma atribuida a este aluno.</td>
                </tr>
              )}
              {!enturmacoesLoading && enturmacoes.map((item) => (
                <tr key={item.turmaId} style={{ borderTop: '1px solid #edf2f7' }}>
                  <td style={{ padding: '10px 6px', fontWeight: 700 }}>{item.escolaNome}</td>
                  <td style={{ padding: '10px 6px' }}>{item.turmaNome}</td>
                  <td style={{ padding: '10px 6px' }}>{item.turno || '-'}</td>
                  <td style={{ padding: '10px 6px', textAlign: 'right' }}>
                    <button type="button" disabled={transferindoAluno} onClick={() => removerEnturmacao(item)} style={{ background: '#ff7675', color: '#fff' }}>
                      Desatribuir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Buscar professores</h2>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nome, CPF ou e-mail corporativo"
          autoFocus
        />

        <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
          {loading && <p style={{ margin: 0, color: '#636e72' }}>Buscando...</p>}
          {!loading && query.trim().length >= 2 && professores.length === 0 && (
            <p style={{ margin: 0, color: '#636e72' }}>Nenhum professor encontrado.</p>
          )}

          {professores.map((item) => (
            <div
              key={item.cpf}
              style={{
                border: '1px solid #f0f0f0',
                borderRadius: 8,
                padding: 14,
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '120px minmax(0, 1fr)', gap: 8, alignItems: 'center' }}>
                <div style={{ fontWeight: 700 }}>Nome:</div>
                <div>{item.nomeSocial || item.nome || 'Nome nao informado'}</div>

                <div style={{ fontWeight: 700 }}>CPF:</div>
                <div>{formatarCpf(item.cpf)}</div>

                <div style={{ fontWeight: 700 }}>Senha:</div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ color: item.senhaConfigurada ? '#00b894' : '#d63031', fontWeight: 700 }}>
                    {item.senhaConfigurada ? 'OK' : 'NULL'}
                  </span>
                  {item.senhaConfigurada ? (
                    <button onClick={() => resetarSenha(item.cpf)} style={{ background: '#ff7675', color: '#fff' }}>Resetar</button>
                  ) : (
                    <button onClick={() => alterarSenha(item.cpf)} style={{ background: '#0984e3', color: '#fff' }}>Alterar</button>
                  )}
                </div>

                <div style={{ fontWeight: 700 }}>E-mail:</div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span>{item.corporativoEmail || item.email || 'e-mail nao informado'}</span>
                  <button onClick={() => alterarEmailCorporativo(item)} style={{ background: '#74b9ff', color: '#fff' }}>
                    {item.corporativoEmail ? 'Alterar' : 'Inserir'}
                  </button>
                  <button onClick={() => selecionarParaAcesso(item)} style={{ background: '#6c5ce7', color: '#fff' }}>
                    Usar em acessos
                  </button>
                  <button onClick={() => selecionarParaAtribuicao(item)} style={{ background: '#00b894', color: '#fff' }}>
                    Atribuir turmas
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.05)', marginTop: 16 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Atribuir e desatribuir turmas do professor</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            CPF do professor
            <input
              value={atribuicaoCpf}
              onChange={(event) => setAtribuicaoCpf(onlyDigits(event.target.value))}
              onBlur={() => carregarAtribuicoes()}
              placeholder="CPF"
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Nome
            <input value={atribuicaoNome} onChange={(event) => setAtribuicaoNome(event.target.value)} placeholder="Selecionado na busca" disabled />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Turma
            <select value={atribuicaoTurmaId} onChange={(event) => setAtribuicaoTurmaId(event.target.value)}>
              <option value="">Selecione a turma</option>
              {turmas.map((turma) => (
                <option key={turma.id} value={turma.id}>{turma.escolaNome} - {turma.nome}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={adicionarAtribuicao} style={{ background: '#0984e3', color: '#fff' }}>
            Atribuir turma
          </button>
        </div>

        <div style={{ marginTop: 14, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ color: '#636e72', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px' }}>Escola</th>
                <th style={{ padding: '8px 6px' }}>Turma</th>
                <th style={{ padding: '8px 6px' }}>Turno</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Acao</th>
              </tr>
            </thead>
            <tbody>
              {atribuicoesLoading && (
                <tr>
                  <td colSpan={4} style={{ padding: '12px 6px', color: '#636e72' }}>Carregando atribuicoes...</td>
                </tr>
              )}
              {!atribuicoesLoading && atribuicaoCpf.length === 11 && atribuicoes.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: '12px 6px', color: '#636e72' }}>Nenhuma turma atribuida a este professor.</td>
                </tr>
              )}
              {!atribuicoesLoading && atribuicoes.map((item) => (
                <tr key={item.turmaId} style={{ borderTop: '1px solid #edf2f7' }}>
                  <td style={{ padding: '10px 6px', fontWeight: 700 }}>{item.escolaNome}</td>
                  <td style={{ padding: '10px 6px' }}>{item.turmaNome}</td>
                  <td style={{ padding: '10px 6px' }}>{item.turno || '-'}</td>
                  <td style={{ padding: '10px 6px', textAlign: 'right' }}>
                    <button type="button" onClick={() => removerAtribuicao(item)} style={{ background: '#ff7675', color: '#fff' }}>
                      Desatribuir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.05)', marginTop: 16 }}>
        <h2 id="permissoes" style={{ margin: '0 0 12px', fontSize: 18 }}>Perfis de acesso</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            CPF
            <input value={acessoCpf} onChange={(event) => setAcessoCpf(onlyDigits(event.target.value))} placeholder="CPF do usuario" />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Nome
            <input value={acessoNome} onChange={(event) => setAcessoNome(event.target.value)} placeholder="Selecionado na busca" disabled />
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Perfil
            <select value={acessoPerfil} onChange={(event) => {
              const perfil = event.target.value as PerfilAcesso
              setAcessoPerfil(perfil)
              if (perfil === 'SUPERADMIN' || perfil === 'ADMINISTRADOR' || perfil === 'APLICADOR') setAcessoEscolaId('')
            }}>
              <option value="SUPERADMIN">Superadministrador</option>
              <option value="ADMINISTRADOR">Administrador</option>
              <option value="COORDENADOR">Coordenador</option>
              <option value="DIRETOR">Diretor</option>
              <option value="APLICADOR">Aplicador</option>
            </select>
          </label>
          <label style={{ display: 'grid', gap: 6, fontWeight: 700, color: '#475867', fontSize: 13 }}>
            Escola
            <select value={acessoEscolaId} onChange={(event) => setAcessoEscolaId(event.target.value)} disabled={!perfilPrecisaEscola}>
              <option value="">{perfilPrecisaEscola ? 'Selecione a escola' : 'Nao se aplica'}</option>
              {escolas.map((escola) => <option key={escola.id} value={escola.id}>{escola.nome}</option>)}
            </select>
          </label>
          <button type="button" onClick={salvarAcesso} style={{ background: '#0984e3', color: '#fff' }}>
            Cadastrar acesso
          </button>
        </div>

        <button type="button" style={{ marginTop: 18 }} aria-expanded={acessosVisiveis}
          aria-controls="lista-perfis-acesso" onClick={() => setAcessosVisiveis(visivel => !visivel)}>
          {acessosVisiveis ? 'Ocultar usuários e perfis' : 'Mostrar usuários e perfis'}
        </button>

        {acessosVisiveis && <div id="lista-perfis-acesso">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginTop: 18 }}>
            <label style={{ display: 'grid', gap: 6 }}>Nome, CPF ou e-mail
              <input value={acessosQuery} onChange={event => setAcessosQuery(event.target.value)} placeholder="Buscar usuário" />
            </label>
            <label style={{ display: 'grid', gap: 6 }}>Perfil de acesso
              <select value={acessosPerfil} onChange={event => setAcessosPerfil(event.target.value)}>
                <option value="">Todos os perfis</option>
                <option value="SUPERADMIN">Superadministrador</option>
                <option value="ADMINISTRADOR">Administrador</option>
                <option value="COORDENADOR">Coordenador</option>
                <option value="DIRETOR">Diretor</option>
                <option value="APLICADOR">Aplicador</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: 6 }}>Status
              <select value={acessosStatus} onChange={event => setAcessosStatus(event.target.value)}>
                <option value="">Todos os status</option>
                <option value="ATIVO">Ativos</option>
                <option value="INATIVO">Inativos</option>
              </select>
            </label>
            <button type="button" style={{ alignSelf: 'end' }} onClick={() => {
              setAcessosQuery(''); setAcessosPerfil(''); setAcessosStatus('')
            }}>Limpar filtros</button>
          </div>
          <p aria-live="polite" style={{ fontSize: 13, color: '#636e72' }}>
            {acessosLoading ? 'Buscando usuários…' : `${acessos.length} acesso(s) exibido(s).`}
            {!acessosLoading && acessos.length === 100 && ' Exibindo até 100 acessos. Refine os filtros para localizar outros usuários.'}
          </p>

        <div style={{ marginTop: 14, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ color: '#636e72', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px' }}>Usuario</th>
                <th style={{ padding: '8px 6px' }}>Perfil</th>
                <th style={{ padding: '8px 6px' }}>Escola</th>
                <th style={{ padding: '8px 6px' }}>Status</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Acao</th>
              </tr>
            </thead>
            <tbody>
              {acessosLoading && (
                <tr>
                  <td colSpan={5} style={{ padding: '12px 6px', color: '#636e72' }}>Carregando acessos...</td>
                </tr>
              )}
              {!acessosLoading && acessos.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: '12px 6px', color: '#636e72' }}>Nenhum acesso encontrado para os filtros selecionados.</td>
                </tr>
              )}
              {!acessosLoading && acessos.map((item) => (
                <tr key={item.id} style={{ borderTop: '1px solid #edf2f7' }}>
                  <td style={{ padding: '10px 6px' }}>
                    <strong>{item.nome || 'Nome nao encontrado'}</strong>
                    <div style={{ color: '#636e72', fontSize: 12 }}>{formatarCpf(item.cpf)}</div>
                  </td>
                  <td style={{ padding: '10px 6px', fontWeight: 700 }}>{item.perfil}</td>
                  <td style={{ padding: '10px 6px' }}>{item.escolaNome || '-'}</td>
                  <td style={{ padding: '10px 6px', color: item.ativo ? '#00b894' : '#d63031', fontWeight: 700 }}>
                    {item.ativo ? 'Ativo' : 'Inativo'}
                  </td>
                  <td style={{ padding: '10px 6px', textAlign: 'right' }}>
                    <button
                      type="button"
                      onClick={() => alterarStatusAcesso(item)}
                      style={{ background: item.ativo ? '#ff7675' : '#00b894', color: '#fff' }}
                    >
                      {item.ativo ? 'Desativar' : 'Ativar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>}
      </section>

    </div>
  )
}
