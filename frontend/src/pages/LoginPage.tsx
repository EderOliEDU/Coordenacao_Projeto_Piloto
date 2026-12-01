import { useEffect, useRef, useState, FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../api/client'
import { startSession } from '../session'

export default function LoginPage() {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const projeto = searchParams.get('projeto')
  const avaliacao = projeto === 'avaliacao'
  const fonica = projeto === 'fonica'
  const projetoAtual = useRef(projeto)
  projetoAtual.current = projeto

  useEffect(() => {
    document.title = avaliacao ? 'Percurso de transição' : 'Projeto - Instrução Fônica'
  }, [avaliacao])

  useEffect(() => {
    setLogin('')
    setPassword('')
    setError('')
    setMessage('')
  }, [projeto])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if ((!fonica && !avaliacao) || loading) return
    const projetoSelecionado = projeto
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const { data } = await api.post('/auth/login', { login, password, projeto: avaliacao ? 'PJAVAFINAL' : 'PJINSTFONI' })
      if (projetoAtual.current !== projetoSelecionado) return
      if (data.ok && data.message && !data.token) {
        setMessage(data.message)
        return
      }

      startSession(data)
      navigate(avaliacao ? '/avaliacao/inicio' : '/inicio')
    } catch (err: any) {
      if (projetoAtual.current === projetoSelecionado) setError(err.response?.data?.error || 'Erro ao autenticar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-brand">
        <img className="brand-mark" src="/semecel_logo_horizontal_fundo_branco.png" alt="Prefeitura de Rondonópolis e SEMECEL" />
        <p>Ambiente de acompanhamento pedagógico da Educação Infantil na rede municipal de Rondonópolis.</p>
        <nav aria-label="Projetos" style={{ display: 'grid', gap: 12, marginTop: 26 }}>
          <Link to="/login?projeto=fonica" aria-label="Projeto Instrução Fônica" aria-current={fonica ? 'page' : undefined} style={{ display: 'block', width: 'min(100%, 180px)' }}><img src="/icone_instrucao_fonica.svg" alt="" style={{ display: 'block', width: '100%', height: 'auto' }} /></Link>
          <Link to="/login?projeto=avaliacao" aria-current={avaliacao ? 'page' : undefined} style={{ display: 'block', width: 'min(100%, 340px)' }}><img src="/logo_percurso_transicao.png" alt="Percurso de transição" style={{ display: 'block', width: '100%', height: 'auto' }} /></Link>
        </nav>
        {!fonica && !avaliacao && <p>Selecione o projeto para acessar o sistema.</p>}
      </section>

      {(fonica || avaliacao) && <section className="auth-panel">
        <div className="auth-panel-inner">
          <img className="login-project-logo" src={avaliacao ? '/logo_percurso_transicao.png' : '/logo_instrucao_fonica.svg'} alt={avaliacao ? 'Percurso de transição' : 'Projeto Instrução Fônica'} />
          <div className="auth-card">
          <Link to="/login">← Voltar à escolha do projeto</Link>
          <p className="eyebrow">Prefeitura Municipal de Rondonópolis</p>
          <h2>Acesso ao sistema</h2>
          <p>{avaliacao ? 'Percurso de transição' : 'Projeto Instrução Fônica'}</p>
          <p className="hint">Informe o CPF somente com números. No primeiro acesso, deixe a senha em branco para receber o link de cadastro no e-mail corporativo.</p>

          <form onSubmit={handleSubmit}>
            {new URLSearchParams(window.location.search).get('motivo') === 'sessao-encerrada' && (
              <p role="status">Sua sessão foi encerrada. Entre novamente para continuar.</p>
            )}
            <div className="field">
              <label>CPF somente números</label>
              <input value={login} onChange={e => setLogin(e.target.value)} placeholder="Somente números" autoComplete="username" required />
            </div>

            <div className="field">
              <label>Senha</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Deixe em branco no primeiro acesso" autoComplete="current-password" />
            </div>

            {message && (
              <div className="auth-alert auth-alert-success" role="status" aria-live="polite">
                {message}
              </div>
            )}
            {error && (
              <div className="auth-alert auth-alert-error" role="alert" aria-live="assertive">
                <strong>Não foi possível entrar.</strong>
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="primary-btn" style={{ width: '100%', marginTop: 8 }}>
              {loading ? 'Processando...' : 'Entrar ou enviar link'}
            </button>
          </form>
          </div>
        </div>
      </section>}
      <img className="dev-signature" src="/semecel_ti_tecnologia_ajustada_editavel.svg" alt="Desenvolvimento SEMECEL TI" />
    </main>
  )
}
