import { FormEvent, useEffect, useState } from 'react'
import api from '../api/client'

type Turma = { id: string; escola: string; etapa: string; turma: string; turno: string }
type Professor = { cpf: string; nome: string; nomeSocial: string | null; email: string | null; corporativoEmail: string | null; senhaConfigurada: boolean }
type Escola = { id: string; nome: string }
type Acesso = { id: string; cpf: string; perfil: string; escolaNome: string | null; ativo: boolean }
type AlunoBusca = { id: string; nome: string; cpf: string | null; inep: string | null }
type Vinculo = { id: string; escola: string; turma: string; turno: string }
const professorInicial = { cpf: '', nome: '', nomeSocial: '', email: '', corporativoEmail: '' }
const alunoInicial = { nome: '', cpf: '', inep: '', turmaId: '' }

export default function AvaliacaoCadastros() {
  const [professor, setProfessor] = useState(professorInicial)
  const [aluno, setAluno] = useState(alunoInicial)
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [cpfAplicador, setCpfAplicador] = useState('')
  const [busca, setBusca] = useState('')
  const [professores, setProfessores] = useState<Professor[]>([])
  const [escolas, setEscolas] = useState<Escola[]>([])
  const [acessos, setAcessos] = useState<Acesso[]>([])
  const [acesso, setAcesso] = useState({ cpf: '', perfil: 'APLICADOR', escolaId: '' })
  const [mostrarAcessos, setMostrarAcessos] = useState(false)
  const [buscaAluno, setBuscaAluno] = useState('')
  const [alunos, setAlunos] = useState<AlunoBusca[]>([])
  const [alunoId, setAlunoId] = useState('')
  const [turmaAluno, setTurmaAluno] = useState('')
  const [vinculosAluno, setVinculosAluno] = useState<Vinculo[]>([])
  const [professorCpf, setProfessorCpf] = useState('')
  const [turmaProfessor, setTurmaProfessor] = useState('')
  const [vinculosProfessor, setVinculosProfessor] = useState<Vinculo[]>([])

  useEffect(() => {
    api.get('/avaliacao-final/cadastros/turmas').then(res => setTurmas(res.data))
      .catch(err => setErro(err.response?.data?.error || 'Não foi possível carregar as turmas.'))
    api.get('/avaliacao-final/cadastros/escolas').then(res => setEscolas(res.data))
      .catch(err => setErro(err.response?.data?.error || 'Não foi possível carregar as escolas.'))
  }, [])

  async function carregarAcessos() {
    try { setAcessos((await api.get('/avaliacao-final/cadastros/acessos')).data) }
    catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível consultar acessos.') }
  }

  async function salvarAcesso(event: FormEvent) {
    event.preventDefault(); setErro(''); setMensagem(''); setSalvando(true)
    try {
      await api.post('/avaliacao-final/cadastros/acessos', acesso)
      setMensagem('Perfil de acesso atualizado.'); if (mostrarAcessos) await carregarAcessos()
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível atualizar o acesso.') }
    finally { setSalvando(false) }
  }

  async function alterarAcesso(item: Acesso) {
    if (!window.confirm(`${item.ativo ? 'Desativar' : 'Ativar'} este acesso à Avaliação?`)) return
    try { await api.patch('/avaliacao-final/cadastros/acessos/' + item.id, { ativo: !item.ativo }); await carregarAcessos() }
    catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível atualizar o acesso.') }
  }

  useEffect(() => {
    if (busca.trim().length < 2) { setProfessores([]); return }
    let ativo = true
    const timer = window.setTimeout(() => {
      api.get('/avaliacao-final/cadastros/professores', { params: { q: busca.trim() } })
        .then(res => { if (ativo) setProfessores(res.data) })
        .catch(err => { if (ativo) setErro(err.response?.data?.error || 'Não foi possível buscar professores.') })
    }, 300)
    return () => { ativo = false; window.clearTimeout(timer) }
  }, [busca])

  useEffect(() => {
    if (buscaAluno.trim().length < 2) { setAlunos([]); return }
    let ativo = true
    const timer = window.setTimeout(() => {
      api.get('/avaliacao-final/cadastros/alunos', { params: { q: buscaAluno.trim() } })
        .then(res => { if (ativo) setAlunos(res.data) })
        .catch(err => { if (ativo) setErro(err.response?.data?.error || 'Não foi possível buscar alunos.') })
    }, 300)
    return () => { ativo = false; window.clearTimeout(timer) }
  }, [buscaAluno])

  async function carregarVinculos(tipo: 'alunos' | 'professores', pessoa: string) {
    if (!pessoa) return
    try {
      const resultado = await api.get(`/avaliacao-final/cadastros/${tipo}/${encodeURIComponent(pessoa)}/turmas`)
      if (tipo === 'alunos') setVinculosAluno(resultado.data); else setVinculosProfessor(resultado.data)
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível consultar os vínculos.') }
  }

  async function alterarVinculo(tipo: 'alunos' | 'professores', pessoa: string, turmaId: string, remover: boolean) {
    if (!pessoa || !turmaId) { setErro('Selecione a pessoa e a turma.'); return }
    if (remover && !window.confirm('Desatribuir esta turma? O vínculo é compartilhado entre projetos.')) return
    try {
      const rota = `/avaliacao-final/cadastros/${tipo}/${encodeURIComponent(pessoa)}/turmas`
      if (remover) await api.delete(`${rota}/${encodeURIComponent(turmaId)}`); else await api.post(rota, { turmaId })
      setErro(''); setMensagem(remover ? 'Turma desatribuída.' : 'Turma atribuída.'); await carregarVinculos(tipo, pessoa)
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível alterar o vínculo.') }
  }

  async function alterarProfessor(item: Professor, acao: 'senha' | 'resetar' | 'email') {
    let dados: Record<string, string> = { cpf: item.cpf }
    if (acao === 'resetar') {
      if (!window.confirm('Redefinir a senha deste usuário para os projetos que compartilham este cadastro?')) return
    } else if (acao === 'senha') {
      const senha = window.prompt('Nova senha (mínimo de 6 caracteres):')
      if (!senha) return
      dados = { ...dados, senha }
    } else {
      const conta = window.prompt('Conta corporativa sem o domínio:', (item.corporativoEmail || '').replace(/@edu\.rondonopolis\.mt\.gov\.br$/i, ''))
      if (!conta) return
      dados = { ...dados, conta }
    }
    try {
      const rota = acao === 'senha' ? 'alterar-senha' : acao === 'resetar' ? 'resetar-senha' : 'email-corporativo'
      const resultado = await api.post('/avaliacao-final/cadastros/professores/' + rota, dados)
      setProfessores(lista => lista.map(prof => prof.cpf !== item.cpf ? prof : { ...prof, senhaConfigurada: acao === 'senha' ? true : acao === 'resetar' ? false : prof.senhaConfigurada, corporativoEmail: acao === 'email' ? resultado.data.email : prof.corporativoEmail }))
      setErro(''); setMensagem('Cadastro atualizado.')
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível atualizar o cadastro.') }
  }

  async function salvar(event: FormEvent, tipo: 'professores' | 'alunos') {
    event.preventDefault()
    setErro(''); setMensagem(''); setSalvando(true)
    try {
      await api.post('/avaliacao-final/cadastros/' + tipo, tipo === 'professores' ? professor : aluno)
      if (tipo === 'professores') setProfessor(professorInicial)
      else setAluno(alunoInicial)
      setMensagem(tipo === 'professores' ? 'Professor cadastrado.' : 'Aluno cadastrado.')
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível salvar o cadastro.') }
    finally { setSalvando(false) }
  }

  async function autorizarAplicador(event: FormEvent) {
    event.preventDefault(); setErro(''); setMensagem(''); setSalvando(true)
    try {
      await api.post('/avaliacao-final/cadastros/aplicadores', { cpf: cpfAplicador })
      setCpfAplicador(''); setMensagem('Aplicador autorizado para a Avaliação.')
    } catch (err: any) { setErro(err.response?.data?.error || 'Não foi possível autorizar o aplicador.') }
    finally { setSalvando(false) }
  }

  return <section style={{ maxWidth: 900, margin: '0 auto', padding: 24 }}>
    <h2>Cadastros</h2>
    <p>Os cadastros são compartilhados com os demais projetos.</p>
    {erro && <p role="alert">{erro}</p>}{mensagem && <p role="status">{mensagem}</p>}
    <form className="auth-card" style={{ marginBottom: 20 }} onSubmit={autorizarAplicador}>
      <h3>Autorizar aplicador</h3><p>O aplicador seleciona e assume a turma ao acessar a Avaliação.</p>
      <div className="field"><label>CPF<input required inputMode="numeric" value={cpfAplicador} onChange={event => setCpfAplicador(event.target.value.replace(/\D/g, ''))} /></label></div>
      <button className="primary-btn" disabled={salvando}>Autorizar aplicador</button>
    </form>
    <form className="auth-card" onSubmit={event => salvar(event, 'professores')}>
      <h3>Cadastrar professor</h3>
      <div className="field"><label>CPF<input required inputMode="numeric" value={professor.cpf} onChange={event => setProfessor({ ...professor, cpf: event.target.value.replace(/\D/g, '') })} /></label></div>
      <div className="field"><label>Nome<input required value={professor.nome} onChange={event => setProfessor({ ...professor, nome: event.target.value })} /></label></div>
      <div className="field"><label>Nome social<input value={professor.nomeSocial} onChange={event => setProfessor({ ...professor, nomeSocial: event.target.value })} /></label></div>
      <div className="field"><label>E-mail<input type="email" value={professor.email} onChange={event => setProfessor({ ...professor, email: event.target.value })} /></label></div>
      <div className="field"><label>E-mail corporativo<input type="email" value={professor.corporativoEmail} onChange={event => setProfessor({ ...professor, corporativoEmail: event.target.value })} /></label></div>
      <button className="primary-btn" disabled={salvando}>Cadastrar professor</button>
    </form>
    <form className="auth-card" style={{ marginTop: 20 }} onSubmit={event => salvar(event, 'alunos')}>
      <h3>Cadastrar aluno</h3>
      <div className="field"><label>Nome<input required value={aluno.nome} onChange={event => setAluno({ ...aluno, nome: event.target.value })} /></label></div>
      <div className="field"><label>CPF (opcional)<input inputMode="numeric" value={aluno.cpf} onChange={event => setAluno({ ...aluno, cpf: event.target.value.replace(/\D/g, '') })} /></label></div>
      <div className="field"><label>INEP (opcional)<input value={aluno.inep} onChange={event => setAluno({ ...aluno, inep: event.target.value })} /></label></div>
      <div className="field"><label>Turma do 5º Agrupamento<select required value={aluno.turmaId} onChange={event => setAluno({ ...aluno, turmaId: event.target.value })}>
        <option value="">Selecione a turma</option>{turmas.map(turma => <option key={turma.id} value={turma.id}>{turma.escola} · {turma.etapa} {turma.turma} · {turma.turno}</option>)}
      </select></label></div>
      <button className="primary-btn" disabled={salvando}>Cadastrar aluno</button>
    </form>
    <section className="auth-card" style={{ marginTop: 20 }}>
      <h3>Atribuir e desatribuir turmas do aluno</h3>
      <label>Buscar aluno<input value={buscaAluno} onChange={event => setBuscaAluno(event.target.value)} placeholder="Nome, CPF ou INEP" /></label>
      {alunos.map(item => <p key={item.id}>{item.nome} · {item.cpf || item.inep || item.id}{' '}<button type="button" onClick={() => { setAlunoId(item.id); void carregarVinculos('alunos', item.id) }}>Selecionar</button></p>)}
      <p>Aluno selecionado: {alunos.find(item => item.id === alunoId)?.nome || alunoId || 'Nenhum'}</p>
      <select value={turmaAluno} onChange={event => setTurmaAluno(event.target.value)}><option value="">Selecione a turma</option>{turmas.map(item => <option key={item.id} value={item.id}>{item.escola} · {item.turma} · {item.turno}</option>)}</select>{' '}
      <button type="button" onClick={() => alterarVinculo('alunos', alunoId, turmaAluno, false)}>Atribuir turma</button>
      {vinculosAluno.map(item => <p key={item.id}>{item.escola} · {item.turma} · {item.turno}{' '}<button type="button" onClick={() => alterarVinculo('alunos', alunoId, item.id, true)}>Desatribuir</button></p>)}
    </section>
    <section className="auth-card" style={{ marginTop: 20 }}>
      <h3>Buscar professores</h3>
      <label>Nome, CPF ou e-mail<input value={busca} onChange={event => setBusca(event.target.value)} /></label>
      {professores.map(item => <div key={item.cpf} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 14, marginTop: 12 }}>
        <p><strong>Nome:</strong> {item.nomeSocial || item.nome}</p><p><strong>CPF:</strong> {item.cpf}</p>
        <p><strong>Senha:</strong> {item.senhaConfigurada ? 'Cadastrada' : 'Não cadastrada'}{' '}
          <button type="button" onClick={() => alterarProfessor(item, item.senhaConfigurada ? 'resetar' : 'senha')}>{item.senhaConfigurada ? 'Redefinir' : 'Alterar'}</button></p>
        <p><strong>E-mail:</strong> {item.corporativoEmail || item.email || 'Não informado'}{' '}
          <button type="button" onClick={() => alterarProfessor(item, 'email')}>{item.corporativoEmail ? 'Alterar' : 'Inserir'}</button>{' '}
          <button type="button" onClick={() => { setAcesso({ ...acesso, cpf: item.cpf }); document.getElementById('perfis-avaliacao')?.scrollIntoView({ behavior: 'smooth' }) }}>Usar em acessos</button>{' '}
          <button type="button" onClick={() => { setProfessorCpf(item.cpf); void carregarVinculos('professores', item.cpf); document.getElementById('atribuicoes-professor')?.scrollIntoView({ behavior: 'smooth' }) }}>Atribuir turmas</button></p>
      </div>)}
    </section>
    <section id="atribuicoes-professor" className="auth-card" style={{ marginTop: 20 }}>
      <h3>Atribuir e desatribuir turmas do professor</h3>
      <label>CPF do professor<input inputMode="numeric" value={professorCpf} onChange={event => setProfessorCpf(event.target.value.replace(/\D/g, ''))} onBlur={() => { if (professorCpf.length === 11) void carregarVinculos('professores', professorCpf) }} /></label>
      <select value={turmaProfessor} onChange={event => setTurmaProfessor(event.target.value)}><option value="">Selecione a turma</option>{turmas.map(item => <option key={item.id} value={item.id}>{item.escola} · {item.turma} · {item.turno}</option>)}</select>{' '}
      <button type="button" onClick={() => alterarVinculo('professores', professorCpf, turmaProfessor, false)}>Atribuir turma</button>
      {vinculosProfessor.map(item => <p key={item.id}>{item.escola} · {item.turma} · {item.turno}{' '}<button type="button" onClick={() => alterarVinculo('professores', professorCpf, item.id, true)}>Desatribuir</button></p>)}
    </section>
    <form id="perfis-avaliacao" className="auth-card" style={{ marginTop: 20 }} onSubmit={salvarAcesso}>
      <h3>Perfis de acesso</h3>
      <div className="field"><label>CPF<input required inputMode="numeric" value={acesso.cpf} onChange={event => setAcesso({ ...acesso, cpf: event.target.value.replace(/\D/g, '') })} /></label></div>
      <div className="field"><label>Perfil<select value={acesso.perfil} onChange={event => setAcesso({ ...acesso, perfil: event.target.value, escolaId: '' })}>
        <option value="SUPERADMIN">Superadministrador</option><option value="ADMINISTRADOR">Administrador</option><option value="COORDENADOR">Coordenador</option><option value="DIRETOR">Diretor</option><option value="APLICADOR">Aplicador</option>
      </select></label></div>
      {['COORDENADOR', 'DIRETOR'].includes(acesso.perfil) && <div className="field"><label>Escola<select required value={acesso.escolaId} onChange={event => setAcesso({ ...acesso, escolaId: event.target.value })}><option value="">Selecione a escola</option>{escolas.map(escola => <option key={escola.id} value={escola.id}>{escola.nome}</option>)}</select></label></div>}
      <button className="primary-btn" disabled={salvando}>Cadastrar acesso</button>{' '}
      <button type="button" onClick={() => { if (!mostrarAcessos) void carregarAcessos(); setMostrarAcessos(!mostrarAcessos) }}>{mostrarAcessos ? 'Ocultar acessos' : 'Mostrar acessos'}</button>
      {mostrarAcessos && acessos.map(item => <p key={item.id}>{item.cpf} · {item.perfil} · {item.escolaNome || 'Todas as escolas'} · {item.ativo ? 'Ativo' : 'Inativo'}{' '}<button type="button" onClick={() => alterarAcesso(item)}>{item.ativo ? 'Desativar' : 'Ativar'}</button></p>)}
    </form>
  </section>
}
