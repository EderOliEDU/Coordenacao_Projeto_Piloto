import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/client'
import { clearSession } from '../session'
import '../components/AppLayout.css'
import SuperadminPage from './SuperadminPage'
import AvaliacaoFormulario from './AvaliacaoFormulario'
import AvaliacaoAcompanhamento from './AvaliacaoAcompanhamento'
import AvaliacaoRelatorio from './AvaliacaoRelatorio'

type Acesso = { perfil: string; id_escola: number | null }
type Pagina = 'inicio' | 'formulario' | 'cadastros' | 'acompanhamento' | 'resultados'
const icones: Record<string, string> = {
  inicio: 'M3 10 12 3l9 7v10H3V10 M9 20v-7h6v7',
  formulario: 'M8 4H5v17h14V4h-3 M9 3h6v4H9V3 M8 12h8 M8 16h5',
  acompanhamento: 'M3 17l5-6 5 3 8-10 M3 4v17h18',
  resultados: 'M4 20V10h4v10 M10 20V4h4v16 M16 20v-7h4v7 M2 20h20',
  cadastros: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-3a8 8 0 0 1 16 0v3',
  sair: 'M10 4H4v16h6 M14 8l5 4-5 4 M8 12h11',
  menu: 'M4 6h16 M4 12h16 M4 18h16', recolher: 'M15 5l-7 7 7 7', expandir: 'M9 5l7 7-7 7'
}
function Icone({ nome }: { nome: string }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icones[nome]} /></svg>
}

export default function AvaliacaoInicioPage() {
  const [dados, setDados] = useState<{ nome: string; perfis: Acesso[] } | null>(null)
  const [erro, setErro] = useState('')
  const [pagina, setPagina] = useState<Pagina>('inicio')
  const historico = useRef<Pagina[]>([])
  const visitadas = useRef<Set<Pagina>>(new Set(['inicio']))
  const [recolhido, setRecolhido] = useState(() => localStorage.getItem('menuAvaliacaoRecolhido') === 'true')
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches)
  const [aberto, setAberto] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const tituloAnterior = document.title
    document.title = 'Percurso de transição'
    return () => { document.title = tituloAnterior }
  }, [])

  function abrirPagina(proxima: Pagina) {
    if (proxima !== pagina) {
      historico.current.push(pagina)
      visitadas.current.add(proxima)
      setPagina(proxima)
    }
    setAberto(false)
  }

  function voltarPagina() {
    const anterior = historico.current.pop()
    if (anterior) setPagina(anterior)
    else if (pagina !== 'inicio') setPagina('inicio')
    else navigate('/login?projeto=avaliacao')
  }

  useEffect(() => {
    api.get('/avaliacao-final/me').then(res => setDados(res.data))
      .catch(err => setErro(err.response?.data?.error || 'Não foi possível verificar o acesso.'))
  }, [])
  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)')
    const mudar = () => { setMobile(media.matches); setAberto(false) }
    media.addEventListener('change', mudar)
    return () => media.removeEventListener('change', mudar)
  }, [])
  useEffect(() => { localStorage.setItem('menuAvaliacaoRecolhido', String(recolhido)) }, [recolhido])
  const superadmin = !!dados?.perfis.some(acesso => acesso.perfil === 'SUPERADMIN')
  const aplicador = !!dados?.perfis.some(acesso => acesso.perfil === 'APLICADOR')
  const coordenador = !!dados?.perfis.some(acesso => acesso.perfil === 'COORDENADOR')
  const professor = !!dados?.perfis.some(acesso => acesso.perfil === 'PROFESSOR')
  const compacto = recolhido && !mobile
  const perfil = superadmin ? 'Superadministrador' : aplicador ? 'Aplicador' : dados?.perfis[0]?.perfil || ''
  const botoes: { id: Pagina; nome: string }[] = [{ id: 'inicio', nome: 'Início' }]
  if (superadmin || aplicador || coordenador || professor) botoes.push({ id: 'formulario', nome: 'Avaliação' })
  if (superadmin || aplicador || coordenador || professor) botoes.push({ id: 'acompanhamento', nome: 'Acompanhamento' })
  if (superadmin || aplicador || coordenador || professor) botoes.push({ id: 'resultados', nome: 'Resultados' })
  if (superadmin) botoes.push({ id: 'cadastros', nome: 'Cadastros' })

  return <div className={`pif-layout${compacto ? ' pif-compacto' : ''}`}>
    <a className="pif-skip" href="#conteudo-avaliacao">Ir para o conteúdo</a>
    {mobile && aberto && <button type="button" className="pif-overlay" aria-label="Fechar menu" onClick={() => setAberto(false)} />}
    <aside className="pif-sidebar" id="menu-avaliacao" hidden={mobile && !aberto}>
      <div className="pif-brand"><span className="pif-label">Percurso de transição<small>SEMECEL • Rondonópolis</small></span>
        {mobile && <button type="button" onClick={() => setAberto(false)} aria-label="Fechar menu">×</button>}</div>
      {!mobile && <button type="button" className="pif-toggle" onClick={() => setRecolhido(!recolhido)} aria-label={compacto ? 'Expandir menu' : 'Recolher menu'}><Icone nome={compacto ? 'expandir' : 'recolher'} /><span className="pif-label">Recolher menu</span></button>}
      <nav className="pif-nav" aria-label="Páginas da Avaliação">{botoes.map(item => <button key={item.id} type="button" className={`pif-menu-link${pagina === item.id ? ' pif-ativo' : ''}`} style={{ width: '100%', border: 0, backgroundColor: pagina === item.id ? undefined : 'transparent', textAlign: 'left' }} aria-current={pagina === item.id ? 'page' : undefined} title={item.nome} onClick={() => abrirPagina(item.id)}><Icone nome={item.id} /><span className="pif-label">{item.nome}</span></button>)}</nav>
      <div className="pif-menu-footer"><div className="pif-label pif-usuario"><strong>{dados?.nome}</strong><small>{perfil}</small></div>
        <button type="button" className="pif-menu-link" style={{ width: '100%', border: 0, background: 'transparent' }} title="Sair" onClick={() => { clearSession(); navigate('/login') }}><Icone nome="sair" /><span className="pif-label">Sair</span></button></div>
    </aside>
    <div className="pif-corpo"><header className="pif-header">{mobile && <button type="button" aria-label="Abrir menu" aria-controls="menu-avaliacao" aria-expanded={aberto} onClick={() => setAberto(true)}><Icone nome="menu" /></button>}<span>{botoes.find(item => item.id === pagina)?.nome || 'Percurso de transição'}</span><small>{perfil}</small></header>
      <main id="conteudo-avaliacao" tabIndex={-1}>
        {erro && <p role="alert" style={{ padding: 24 }}>{erro}</p>}
        {!erro && !dados && <p style={{ padding: 24 }}>Verificando acesso...</p>}
        {dados && pagina === 'inicio' && <section style={{ padding: 30 }}><button type="button" onClick={voltarPagina}>Voltar</button><h1>Percurso de transição</h1><h2>Bem-vindo, {dados.nome}</h2><p>Avaliação final do 5º Agrupamento.</p></section>}
        {dados && visitadas.current.has('cadastros') && superadmin && <div hidden={pagina !== 'cadastros'}><SuperadminPage avaliacao onVoltar={voltarPagina} /></div>}
        {dados && visitadas.current.has('formulario') && (superadmin || aplicador || coordenador || professor) && <div hidden={pagina !== 'formulario'}><AvaliacaoFormulario aplicador={aplicador} onVoltar={voltarPagina} /></div>}
        {dados && visitadas.current.has('acompanhamento') && (superadmin || aplicador || coordenador || professor) && <div hidden={pagina !== 'acompanhamento'}><AvaliacaoAcompanhamento onVoltar={voltarPagina} /></div>}
        {dados && pagina === 'resultados' && (superadmin || aplicador || coordenador || professor) && <AvaliacaoRelatorio onVoltar={voltarPagina} />}
      </main>
    </div>
  </div>
}
