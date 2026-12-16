import { AlunoNaoEncontrado, transferirAluno } from '../services/transferenciaAluno'
import { Router, Response, NextFunction } from 'express'
import { authAvaliacao, AuthRequest, getAuthenticatedCpf } from '../middleware/auth'
import { getPgPool } from '../services/pgPool'
import bcrypt from 'bcryptjs'
import { alunoDoQuinto, turmaIncluiQuinto } from '../services/avaliacaoTurmas'

const router = Router()
const rotaAsync = (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: AuthRequest, res: Response, next: NextFunction) => { Promise.resolve(fn(req, res)).catch(next) }

router.use(authAvaliacao)

async function somenteSuperadmin(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const acesso = await getPgPool().query("SELECT 1 FROM public.usuarios_acessos WHERE cpf_usuario=$1 AND projeto='PJAVAFINAL' AND perfil='SUPERADMIN' AND ativo=true LIMIT 1", [getAuthenticatedCpf(req)])
    if (!acesso.rowCount) return res.status(403).json({ error: 'Acesso restrito ao superadministrador da Avaliação.' })
    next()
  } catch {
    return res.status(503).json({ error: 'Não foi possível verificar o acesso.' })
  }
}

router.get('/me', async (req: AuthRequest, res: Response) => {
  try {
    const acessos = await getPgPool().query(
      `SELECT perfil, id_escola FROM public.usuarios_acessos
       WHERE cpf_usuario = $1 AND projeto = 'PJAVAFINAL' AND ativo = true
       ORDER BY perfil, id_escola`, [getAuthenticatedCpf(req)]
    )
    const cpf = getAuthenticatedCpf(req)
    const professor = await getPgPool().query(`SELECT 1 FROM public.atribuicao_professor ap
      JOIN public.turmas t ON t.id_turma=ap.id_turma
      WHERE regexp_replace(ap.cpf_professor::text,'[^0-9]','','g')=$1 AND ${turmaIncluiQuinto} LIMIT 1`, [cpf])
    const perfis = [...acessos.rows]
    if (professor.rowCount && !perfis.some(acesso => acesso.perfil === 'PROFESSOR')) perfis.push({ perfil: 'PROFESSOR', id_escola: null })
    const coordenacoes = await getPgPool().query("SELECT id_escola FROM public.usuarios_acessos WHERE cpf_usuario=$1 AND projeto='PJINSTFONI' AND perfil='COORDENADOR' AND ativo=true AND id_escola IS NOT NULL", [cpf])
    for (const coordenacao of coordenacoes.rows) {
      if (!perfis.some(acesso => acesso.perfil === 'COORDENADOR' && acesso.id_escola === coordenacao.id_escola)) perfis.push({ perfil: 'COORDENADOR', id_escola: coordenacao.id_escola })
    }
    if (!perfis.length) return res.status(403).json({ error: 'Usuário sem acesso a este projeto.' })
    return res.json({ nome: req.professor?.nome, perfis })
  } catch {
    return res.status(503).json({ error: 'Não foi possível verificar o acesso.' })
  }
})

const limitesRespostas: Record<string, number> = { nome: 3, desenho: 3, rima: 3, frase: 3, letras_numeros: 3, escrita: 4, quantidade: 3, sequencia: 2 }

async function perfisFormulario(cpf: string) {
  const resultado = await getPgPool().query("SELECT perfil FROM public.usuarios_acessos WHERE cpf_usuario=$1 AND ativo=true AND ((projeto='PJAVAFINAL' AND perfil IN ('SUPERADMIN','APLICADOR','COORDENADOR','PROFESSOR')) OR (projeto='PJINSTFONI' AND perfil='COORDENADOR' AND id_escola IS NOT NULL))", [cpf])
  const perfis = new Set(resultado.rows.map(linha => linha.perfil))
  const professor = await getPgPool().query(`SELECT 1 FROM public.atribuicao_professor ap JOIN public.turmas t ON t.id_turma=ap.id_turma
    WHERE regexp_replace(ap.cpf_professor::text,'[^0-9]','','g')=$1
    AND ${turmaIncluiQuinto} LIMIT 1`, [cpf])
  return { superadmin: perfis.has('SUPERADMIN'), aplicador: perfis.has('APLICADOR'), coordenador: perfis.has('COORDENADOR'), professor: Boolean(professor.rowCount) }
}

function anoFormulario(valor: unknown) {
  const ano = Number(valor)
  return Number.isInteger(ano) && ano >= 2000 && ano <= 2100 ? ano : null
}

router.get('/formulario/turmas', rotaAsync(async (req: AuthRequest, res: Response) => {
  const ano = anoFormulario(req.query.ano), cpf = getAuthenticatedCpf(req), perfis = await perfisFormulario(cpf)
  const escola = typeof req.query.escola === 'string' ? req.query.escola.trim() : ''
  const buscaTurma = typeof req.query.turma === 'string' ? req.query.turma.trim() : ''
  const escolaId = req.query.escolaId === undefined ? null : Number(req.query.escolaId)
  const turmaId = req.query.turmaId === undefined ? null : Number(req.query.turmaId)
  if (!ano) return res.status(400).json({ error: 'Informe um ano letivo válido.' })
  if (escola.length > 200 || buscaTurma.length > 100) return res.status(400).json({ error: 'Filtro de busca muito longo.' })
  if ([escolaId, turmaId].some(id => id !== null && (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647))) return res.status(400).json({ error: 'Filtro de escola ou turma inválido.' })
  if (!perfis.superadmin && !perfis.aplicador && !perfis.coordenador && !perfis.professor) return res.status(403).json({ error: 'Usuário sem acesso aos formulários.' })
  const resultado = await getPgPool().query(`SELECT t.id_turma::text AS id,e.id_escola::text AS escola_id,e.nome_escola AS escola,
    COALESCE((SELECT string_agg(trim(etapa_multi.descricao), ' e ' ORDER BY etapa_multi.id_etapa)
      FROM public.etapas etapa_multi WHERE etapa_multi.id_etapa IN (multi.id_etapa_1,multi.id_etapa_2,multi.id_etapa_3,multi.id_etapa_4,multi.id_etapa_5)),trim(et.descricao)) AS etapa,
    COALESCE(NULLIF(trim(t.letra_turma::text),''),CASE WHEN t.id_multi_etapa IS NOT NULL THEN 'Multietapa' END) AS turma,t.turno,r.cpf_aplicador, COALESCE(docentes.nomes,ARRAY[]::text[]) AS professores,
    EXISTS (SELECT 1 FROM public.usuarios_acessos u
      WHERE u.cpf_usuario=$2 AND u.projeto IN ('PJAVAFINAL','PJINSTFONI') AND u.perfil='COORDENADOR' AND u.ativo=true AND u.id_escola=t.id_escola) AS coordenador_escola,
    ($4::boolean AND EXISTS (SELECT 1 FROM public.atribuicao_professor ap WHERE ap.id_turma=t.id_turma AND regexp_replace(ap.cpf_professor::text,'[^0-9]','','g')=$2)) AS professor_turma FROM public.turmas t
    JOIN public.escolas e ON e.id_escola=t.id_escola LEFT JOIN public.etapas et ON et.id_etapa=t.id_etapa
    LEFT JOIN public.multietapas multi ON multi.id_multi_etapa=t.id_multi_etapa
    LEFT JOIN LATERAL (SELECT array_agg(DISTINCT COALESCE(NULLIF(trim(p.profissional_nome_social::text),''),NULLIF(trim(p.profissional_nome::text),'')) ORDER BY COALESCE(NULLIF(trim(p.profissional_nome_social::text),''),NULLIF(trim(p.profissional_nome::text),'')))
      FILTER (WHERE COALESCE(NULLIF(trim(p.profissional_nome_social::text),''),NULLIF(trim(p.profissional_nome::text),'')) IS NOT NULL) AS nomes
      FROM public.atribuicao_professor ap JOIN public.professores p ON regexp_replace(p.profissional_cpf::text,'[^0-9]','','g')=regexp_replace(ap.cpf_professor::text,'[^0-9]','','g')
      WHERE ap.id_turma=t.id_turma) docentes ON true
    LEFT JOIN public.avaliacao_final_responsaveis r ON r.id_turma=t.id_turma AND r.ano=$1
    WHERE ${turmaIncluiQuinto}
    AND ($5='' OR strpos(lower(COALESCE(e.nome_escola::text,'')),lower($5)) > 0)
    AND ($6='' OR strpos(lower(COALESCE(t.letra_turma::text,'')),lower($6)) > 0)
    AND ($7::integer IS NULL OR t.id_escola=$7)
    AND ($8::integer IS NULL OR t.id_turma=$8)
    AND ($3::boolean OR EXISTS (
      SELECT 1 FROM public.usuarios_acessos u WHERE u.cpf_usuario=$2 AND u.projeto IN ('PJAVAFINAL','PJINSTFONI')
      AND u.perfil='COORDENADOR' AND u.ativo=true AND u.id_escola=t.id_escola) OR
      ($4::boolean AND EXISTS (SELECT 1 FROM public.atribuicao_professor ap WHERE ap.id_turma=t.id_turma AND regexp_replace(ap.cpf_professor::text,'[^0-9]','','g')=$2)))
    ORDER BY e.nome_escola,t.letra_turma,t.turno`, [ano,cpf,perfis.superadmin || perfis.aplicador,perfis.professor,escola,buscaTurma,escolaId,turmaId])
  return res.json(resultado.rows.map(turma => ({ id: turma.id, escolaId: turma.escola_id, escola: turma.escola, etapa: turma.etapa, turma: turma.turma, turno: turma.turno, professores: turma.professores,
    situacao: !turma.cpf_aplicador ? 'disponivel' : turma.cpf_aplicador === cpf ? 'minha' : 'ocupada',
    podeAbrir: perfis.superadmin || turma.cpf_aplicador === cpf || turma.coordenador_escola || turma.professor_turma,
    podeEditar: perfis.superadmin || (perfis.aplicador && turma.cpf_aplicador === cpf) })))
}))

router.post('/formulario/turmas/:id/assumir', rotaAsync(async (req: AuthRequest, res: Response) => {
  const ano = anoFormulario(req.body?.ano), turma = Number(req.params.id), cpf = getAuthenticatedCpf(req), perfis = await perfisFormulario(cpf)
  if (!ano || !Number.isSafeInteger(turma) || turma <= 0) return res.status(400).json({ error: 'Ano ou turma inválidos.' })
  if (!perfis.aplicador) return res.status(403).json({ error: 'Apenas aplicadores podem assumir turmas.' })
  const resultado = await getPgPool().query(`INSERT INTO public.avaliacao_final_responsaveis(ano,id_turma,cpf_aplicador)
    SELECT $1,t.id_turma,$3 FROM public.turmas t
    WHERE t.id_turma=$2 AND ${turmaIncluiQuinto}
    ON CONFLICT (ano,id_turma) DO NOTHING RETURNING id_turma`, [ano,turma,cpf])
  if (!resultado.rowCount) return res.status(409).json({ error: 'Turma indisponível ou já atribuída.' })
  return res.json({ ok: true })
}))

async function podeUsarTurma(cpf: string, ano: number, turma: number) {
  const perfis = await perfisFormulario(cpf)
  if (perfis.superadmin) return true
  if (!perfis.aplicador) return false
  return Boolean((await getPgPool().query('SELECT 1 FROM public.avaliacao_final_responsaveis WHERE ano=$1 AND id_turma=$2 AND cpf_aplicador=$3', [ano,turma,cpf])).rowCount)
}

async function podeConsultarTurma(cpf: string, ano: number, turma: number) {
  if (await podeUsarTurma(cpf, ano, turma)) return true
  return Boolean((await getPgPool().query(`SELECT 1 FROM public.turmas t WHERE t.id_turma=$1 AND (
    EXISTS (SELECT 1 FROM public.usuarios_acessos u WHERE u.cpf_usuario=$2 AND u.projeto IN ('PJAVAFINAL','PJINSTFONI') AND u.ativo=true AND u.perfil='COORDENADOR' AND u.id_escola=t.id_escola)
    OR EXISTS (SELECT 1 FROM public.atribuicao_professor ap WHERE ap.id_turma=t.id_turma AND regexp_replace(ap.cpf_professor::text,'[^0-9]','','g')=$2))`, [turma,cpf])).rowCount)
}

router.get('/relatorio/resultados', rotaAsync(async (req: AuthRequest, res: Response) => {
  const ano = anoFormulario(req.query.ano), cpf = getAuthenticatedCpf(req)
  if (!ano) return res.status(400).json({ error: 'Informe um ano letivo válido.' })
  const perfis = await perfisFormulario(cpf)
  if (!perfis.superadmin && !perfis.aplicador && !perfis.coordenador && !perfis.professor) return res.status(403).json({ error: 'Usuário sem acesso aos formulários.' })
  const resultado = await getPgPool().query(`SELECT t.id_turma::text AS id, e.id_escola::text AS "escolaId", e.nome_escola AS escola,
    COALESCE((SELECT string_agg(trim(etapa_multi.descricao), ' e ' ORDER BY etapa_multi.id_etapa)
      FROM public.etapas etapa_multi WHERE etapa_multi.id_etapa IN (multi.id_etapa_1,multi.id_etapa_2,multi.id_etapa_3,multi.id_etapa_4,multi.id_etapa_5)),trim(et.descricao)) AS etapa,
    COALESCE(NULLIF(trim(t.letra_turma::text),''),CASE WHEN t.id_multi_etapa IS NOT NULL THEN 'Multietapa' END) AS turma, t.turno,
    COALESCE(docentes.nomes,ARRAY[]::text[]) AS professores, COALESCE(estudantes.alunos,'[]'::json) AS alunos
    FROM public.turmas t JOIN public.escolas e ON e.id_escola=t.id_escola
    LEFT JOIN public.etapas et ON et.id_etapa=t.id_etapa LEFT JOIN public.multietapas multi ON multi.id_multi_etapa=t.id_multi_etapa
    LEFT JOIN public.avaliacao_final_responsaveis responsavel ON responsavel.id_turma=t.id_turma AND responsavel.ano=$1
    LEFT JOIN LATERAL (SELECT array_agg(DISTINCT COALESCE(NULLIF(trim(p.profissional_nome_social::text),''),NULLIF(trim(p.profissional_nome::text),'')) ORDER BY COALESCE(NULLIF(trim(p.profissional_nome_social::text),''),NULLIF(trim(p.profissional_nome::text),'')))
      FILTER (WHERE COALESCE(NULLIF(trim(p.profissional_nome_social::text),''),NULLIF(trim(p.profissional_nome::text),'')) IS NOT NULL) AS nomes
      FROM public.atribuicao_professor ap JOIN public.professores p ON regexp_replace(p.profissional_cpf::text,'[^0-9]','','g')=regexp_replace(ap.cpf_professor::text,'[^0-9]','','g') WHERE ap.id_turma=t.id_turma) docentes ON true
    LEFT JOIN LATERAL (SELECT json_agg(json_build_object('id',a.id_aluno::text,'nome',a.nome,
      'respostas',COALESCE(r.respostas,'{}'::jsonb) - 'observacao','observacao',COALESCE(r.respostas->>'observacao','')) ORDER BY a.nome,a.id_aluno) AS alunos
      FROM public.enturmacao_aluno ea JOIN public.alunos a ON a.id_aluno=ea.id_aluno
      LEFT JOIN public.avaliacao_final_respostas r ON r.ano=$1 AND r.id_turma=ea.id_turma AND r.id_aluno=ea.id_aluno
      WHERE ea.id_turma=t.id_turma AND ${alunoDoQuinto}) estudantes ON true
    WHERE ${turmaIncluiQuinto} AND ($3::boolean OR ($4::boolean AND responsavel.cpf_aplicador=$2)
      OR EXISTS (SELECT 1 FROM public.usuarios_acessos u WHERE u.cpf_usuario=$2 AND u.projeto IN ('PJAVAFINAL','PJINSTFONI') AND u.ativo=true AND u.perfil='COORDENADOR' AND u.id_escola=t.id_escola)
      OR EXISTS (SELECT 1 FROM public.atribuicao_professor ap WHERE ap.id_turma=t.id_turma AND regexp_replace(ap.cpf_professor::text,'[^0-9]','','g')=$2))
    ORDER BY e.nome_escola,t.letra_turma,t.turno,t.id_turma`, [ano,cpf,perfis.superadmin,perfis.aplicador])
  return res.json(resultado.rows)
}))

router.get('/formulario/turmas/:id/alunos', rotaAsync(async (req: AuthRequest, res: Response) => {
  const ano = anoFormulario(req.query.ano), turma = Number(req.params.id)
  if (!ano || !Number.isSafeInteger(turma) || turma <= 0) return res.status(400).json({ error: 'Ano ou turma inválidos.' })
  if (!await podeConsultarTurma(getAuthenticatedCpf(req), ano, turma)) return res.status(403).json({ error: 'Turma não atribuída a você.' })
  const resultado = await getPgPool().query(`SELECT a.id_aluno::text AS id,a.nome,COALESCE(r.respostas,'{}'::jsonb) - 'observacao' AS respostas,
    COALESCE(r.respostas->>'observacao','') AS observacao
    FROM public.enturmacao_aluno ea JOIN public.alunos a ON a.id_aluno=ea.id_aluno
    JOIN public.turmas t ON t.id_turma=ea.id_turma
    LEFT JOIN public.avaliacao_final_respostas r ON r.ano=$1 AND r.id_turma=ea.id_turma AND r.id_aluno=ea.id_aluno
    WHERE ea.id_turma=$2 AND ${turmaIncluiQuinto} AND ${alunoDoQuinto} ORDER BY a.nome,a.id_aluno`, [ano,turma])
  return res.json(resultado.rows)
}))

router.put('/formulario/turmas/:id/alunos/:aluno', rotaAsync(async (req: AuthRequest, res: Response) => {
  const ano = anoFormulario(req.body?.ano), turma = Number(req.params.id), aluno = Number(req.params.aluno), respostas = req.body?.respostas
  if (!ano || !Number.isSafeInteger(turma) || turma <= 0 || !Number.isSafeInteger(aluno) || aluno <= 0 || !respostas || typeof respostas !== 'object' || Array.isArray(respostas)) return res.status(400).json({ error: 'Dados inválidos.' })
  const observacao = req.body?.observacao
  if (observacao !== undefined && (typeof observacao !== 'string' || observacao.length > 4000)) return res.status(400).json({ error: 'A observação deve ter no máximo 4000 caracteres.' })
  if (Object.entries(respostas).some(([chave, valor]) => !Object.prototype.hasOwnProperty.call(limitesRespostas, chave) || !Number.isInteger(valor) || Number(valor) < 0 || Number(valor) >= limitesRespostas[chave])) return res.status(400).json({ error: 'Resposta inválida.' })
  const cpf = getAuthenticatedCpf(req)
  if (!await podeUsarTurma(cpf, ano, turma)) return res.status(403).json({ error: 'Turma não atribuída a você.' })
  const resultado = await getPgPool().query(`INSERT INTO public.avaliacao_final_respostas(ano,id_turma,id_aluno,respostas,atualizado_por)
    SELECT $1,ea.id_turma,ea.id_aluno,$4::jsonb || CASE WHEN $6::text IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('observacao',$6::text) END,$5 FROM public.enturmacao_aluno ea
    JOIN public.turmas t ON t.id_turma=ea.id_turma JOIN public.alunos a ON a.id_aluno=ea.id_aluno
    WHERE ea.id_turma=$2 AND ea.id_aluno=$3 AND ${turmaIncluiQuinto} AND ${alunoDoQuinto}
    ON CONFLICT (ano,id_turma,id_aluno) DO UPDATE SET respostas=EXCLUDED.respostas
      || CASE WHEN $6::text IS NULL AND avaliacao_final_respostas.respostas ? 'observacao' THEN jsonb_build_object('observacao',avaliacao_final_respostas.respostas->'observacao') ELSE '{}'::jsonb END
      || CASE WHEN NOT ($4::jsonb ? 'nome') AND avaliacao_final_respostas.respostas ? 'nome' THEN jsonb_build_object('nome',avaliacao_final_respostas.respostas->'nome') ELSE '{}'::jsonb END,
      atualizado_por=EXCLUDED.atualizado_por,atualizado_em=now()
    RETURNING id_aluno,respostas`, [ano,turma,aluno,JSON.stringify(respostas),cpf,observacao ?? null])
  if (!resultado.rowCount) return res.status(404).json({ error: 'Aluno não encontrado nesta turma.' })
  return res.json({ ok: true, completo: Object.keys(limitesRespostas).every(chave => Object.prototype.hasOwnProperty.call(resultado.rows[0].respostas, chave)) })
}))

router.get('/cadastros/turmas', somenteSuperadmin, rotaAsync(async (_req: AuthRequest, res: Response) => {
  const resultado = await getPgPool().query(`SELECT t.id_turma::text AS id, e.id_escola::text AS "escolaId", e.nome_escola AS escola,
    et.descricao AS etapa, t.letra_turma AS turma, t.turno FROM public.turmas t
    JOIN public.escolas e ON e.id_escola=t.id_escola JOIN public.etapas et ON et.id_etapa=t.id_etapa
    WHERE trim(et.descricao)='5º Agrupamento' ORDER BY e.nome_escola,t.letra_turma,t.turno`)
  res.json(resultado.rows)
}))

router.get('/cadastros/escolas', somenteSuperadmin, rotaAsync(async (_req: AuthRequest, res: Response) => {
  const resultado = await getPgPool().query('SELECT id_escola::text AS id,nome_escola AS nome FROM public.escolas ORDER BY nome_escola')
  return res.json(resultado.rows)
}))

router.get('/cadastros/acessos', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const termo = String(req.query.q || '').trim()
  const perfil = String(req.query.perfil || '').trim().toUpperCase()
  const status = String(req.query.status || '').trim().toUpperCase()
  if (perfil && !['SUPERADMIN','ADMINISTRADOR','COORDENADOR','DIRETOR','APLICADOR'].includes(perfil)) return res.status(400).json({ error: 'Perfil inválido.' })
  if (status && !['ATIVO','INATIVO'].includes(status)) return res.status(400).json({ error: 'Status inválido.' })
  const resultado = await getPgPool().query(`SELECT u.id_usuario_acesso::text AS id,u.cpf_usuario AS cpf,u.perfil,u.id_escola::text AS "escolaId",
    e.nome_escola AS "escolaNome",u.ativo,COALESCE(NULLIF(trim(p.profissional_nome_social),''),p.profissional_nome) AS nome
    FROM public.usuarios_acessos u LEFT JOIN public.escolas e ON e.id_escola=u.id_escola
    LEFT JOIN public.professores p ON regexp_replace(p.profissional_cpf::text,'[^0-9]','','g')=u.cpf_usuario
    WHERE u.projeto='PJAVAFINAL' AND ($1='' OR u.cpf_usuario LIKE $2 OR lower(COALESCE(p.profissional_nome,'')) LIKE lower($2)
      OR lower(COALESCE(p.profissional_nome_social,'')) LIKE lower($2) OR lower(COALESCE(p.profissional_e_mail,'')) LIKE lower($2))
      AND ($3='' OR u.perfil=$3) AND ($4='' OR u.ativo=($4='ATIVO'))
    ORDER BY u.ativo DESC,u.perfil,u.cpf_usuario LIMIT 200`, [termo,`%${termo}%`,perfil,status])
  return res.json(resultado.rows)
}))

router.post('/cadastros/acessos', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const cpf = String(req.body?.cpf || '').replace(/\D/g, '')
  const perfil = String(req.body?.perfil || '')
  const escola = req.body?.escolaId ? Number(req.body.escolaId) : null
  if (cpf.length !== 11 || !['SUPERADMIN','ADMINISTRADOR','COORDENADOR','DIRETOR','APLICADOR'].includes(perfil)) return res.status(400).json({ error: 'Informe CPF e perfil válidos.' })
  if (['COORDENADOR','DIRETOR'].includes(perfil) ? !Number.isSafeInteger(escola) || Number(escola) <= 0 : escola !== null) return res.status(400).json({ error: 'Informe uma escola válida para o perfil.' })
  const pessoa = await getPgPool().query("SELECT 1 FROM public.professores WHERE regexp_replace(profissional_cpf::text,'[^0-9]','','g')=$1 LIMIT 1", [cpf])
  if (!pessoa.rowCount) return res.status(404).json({ error: 'Usuário não encontrado no cadastro.' })
  const resultado = await getPgPool().query(`INSERT INTO public.usuarios_acessos(cpf_usuario,perfil,projeto,id_escola,ativo)
    SELECT $1,$2,'PJAVAFINAL',$3,true WHERE $3::integer IS NULL OR EXISTS (SELECT 1 FROM public.escolas WHERE id_escola=$3)
    ON CONFLICT (projeto,cpf_usuario,perfil,(COALESCE(id_escola,-1))) DO UPDATE SET ativo=true,atualizado_em=now()
    RETURNING id_usuario_acesso`, [cpf,perfil,escola])
  if (!resultado.rowCount) return res.status(404).json({ error: 'Escola não encontrada.' })
  return res.json({ ok: true })
}))

router.patch('/cadastros/acessos/:id', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id <= 0 || typeof req.body?.ativo !== 'boolean') return res.status(400).json({ error: 'Acesso inválido.' })
  const resultado = await getPgPool().query("UPDATE public.usuarios_acessos SET ativo=$2,atualizado_em=now() WHERE id_usuario_acesso=$1 AND projeto='PJAVAFINAL' RETURNING 1", [id,req.body.ativo])
  if (!resultado.rowCount) return res.status(404).json({ error: 'Acesso não encontrado.' })
  return res.json({ ok: true })
}))

router.get('/cadastros/professores', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const termo = String(req.query.q || '').trim()
  if (termo.length < 2) return res.json([])
  const cpf = termo.replace(/\D/g, '')
  const resultado = await getPgPool().query(`SELECT regexp_replace(profissional_cpf::text,'[^0-9]','','g') AS cpf,
    profissional_nome AS nome, profissional_nome_social AS "nomeSocial", profissional_e_mail AS email,
    corporativo_e_mail AS "corporativoEmail", (senha IS NOT NULL AND trim(senha::text) <> '') AS "senhaConfigurada"
    FROM public.professores WHERE lower(COALESCE(profissional_nome::text,'')) LIKE lower($1)
      OR lower(COALESCE(profissional_nome_social::text,'')) LIKE lower($1)
      OR lower(COALESCE(profissional_e_mail::text,'')) LIKE lower($1)
      OR lower(COALESCE(corporativo_e_mail::text,'')) LIKE lower($1)
      OR ($2 <> '' AND regexp_replace(profissional_cpf::text,'[^0-9]','','g') LIKE $3)
    ORDER BY profissional_nome LIMIT 50`, [`%${termo}%`,cpf,`%${cpf}%`])
  return res.json(resultado.rows)
}))

router.get('/cadastros/alunos', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const termo = String(req.query.q || '').trim()
  if (termo.length < 2) return res.json([])
  const cpf = termo.replace(/\D/g, '')
  const resultado = await getPgPool().query(`SELECT a.id_aluno::text AS id,a.nome,a.cpf,a.inep,a.situacao FROM public.alunos a
    WHERE (lower(COALESCE(a.nome::text,'')) LIKE lower($1) OR COALESCE(a.inep::text,'') LIKE $1
      OR ($2 <> '' AND regexp_replace(COALESCE(a.cpf::text,''),'[^0-9]','','g') LIKE $3))
      AND (NOT EXISTS (SELECT 1 FROM public.enturmacao_aluno ea WHERE ea.id_aluno=a.id_aluno)
        OR EXISTS (SELECT 1 FROM public.enturmacao_aluno ea JOIN public.turmas t ON t.id_turma=ea.id_turma
          JOIN public.etapas et ON et.id_etapa=t.id_etapa WHERE ea.id_aluno=a.id_aluno AND trim(et.descricao)='5º Agrupamento'))
    ORDER BY a.nome LIMIT 50`, [`%${termo}%`,cpf,`%${cpf}%`])
  return res.json(resultado.rows)
}))

router.post('/cadastros/alunos/:alunoId/transferencia', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const alunoId = Number(req.params.alunoId)
  if (!Number.isSafeInteger(alunoId) || alunoId <= 0) return res.status(400).json({ error: 'Aluno inválido.' })
  if (req.body?.confirmar !== true) return res.status(400).json({ error: 'Confirme que o aluno foi transferido para fora da rede.' })
  try {
    const aluno = await transferirAluno(getPgPool(), alunoId, true)
    return res.json({ ok: true, aluno })
  } catch (error) {
    if (error instanceof AlunoNaoEncontrado) return res.status(404).json({ error: 'Aluno não encontrado nos cadastros do Percurso de transição.' })
    throw error
  }
}))

router.get('/cadastros/:tipo/:pessoa/turmas', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const tipo = req.params.tipo
  const pessoa = tipo === 'professores' ? req.params.pessoa.replace(/\D/g, '') : Number(req.params.pessoa)
  if ((tipo === 'professores' && String(pessoa).length !== 11) || (tipo === 'alunos' && (!Number.isSafeInteger(pessoa) || Number(pessoa) <= 0)) || !['alunos','professores'].includes(tipo)) return res.status(400).json({ error: 'Pessoa inválida.' })
  const vinculo = tipo === 'professores' ? "JOIN public.atribuicao_professor v ON v.id_turma=t.id_turma AND regexp_replace(v.cpf_professor::text,'[^0-9]','','g')=$1" : 'JOIN public.enturmacao_aluno v ON v.id_turma=t.id_turma AND v.id_aluno=$1'
  const resultado = await getPgPool().query(`SELECT DISTINCT t.id_turma::text AS id,e.nome_escola AS escola,t.letra_turma AS turma,t.turno
    FROM public.turmas t ${vinculo} JOIN public.escolas e ON e.id_escola=t.id_escola
    JOIN public.etapas et ON et.id_etapa=t.id_etapa WHERE trim(et.descricao)='5º Agrupamento'
    ORDER BY e.nome_escola,t.letra_turma,t.turno`, [pessoa])
  return res.json(resultado.rows)
}))

router.post('/cadastros/:tipo/:pessoa/turmas', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const tipo = req.params.tipo, turma = Number(req.body?.turmaId)
  const pessoa = tipo === 'professores' ? req.params.pessoa.replace(/\D/g, '') : Number(req.params.pessoa)
  if (!Number.isSafeInteger(turma) || turma <= 0 || (tipo === 'professores' && String(pessoa).length !== 11) || (tipo === 'alunos' && (!Number.isSafeInteger(pessoa) || Number(pessoa) <= 0)) || !['alunos','professores'].includes(tipo)) return res.status(400).json({ error: 'Pessoa ou turma inválida.' })
  const turmaValida = await getPgPool().query(`SELECT e.nome_escola AS escola, et.descricao AS serie,
    COALESCE(NULLIF(t.letra_turma::text,''),t.id_turma::text) AS turma, t.turno
    FROM public.turmas t JOIN public.etapas et ON et.id_etapa=t.id_etapa
    JOIN public.escolas e ON e.id_escola=t.id_escola
    WHERE t.id_turma=$1 AND trim(et.descricao)='5º Agrupamento'`, [turma])
  if (!turmaValida.rowCount) return res.status(404).json({ error: 'Turma do 5º Agrupamento não encontrada.' })
  const existe = await getPgPool().query(tipo === 'professores' ? "SELECT 1 FROM public.professores WHERE regexp_replace(profissional_cpf::text,'[^0-9]','','g')=$1" : 'SELECT 1 FROM public.alunos WHERE id_aluno=$1', [pessoa])
  if (!existe.rowCount) return res.status(404).json({ error: 'Pessoa não encontrada.' })
  if (tipo === 'professores') await getPgPool().query("INSERT INTO public.atribuicao_professor(cpf_professor,id_turma) SELECT $1,$2 WHERE NOT EXISTS (SELECT 1 FROM public.atribuicao_professor WHERE regexp_replace(cpf_professor::text,'[^0-9]','','g')=$1 AND id_turma=$2)", [pessoa,turma])
  else {
    const client = await getPgPool().connect()
    try {
      await client.query('BEGIN')
      const aluno = await client.query('SELECT id_aluno FROM public.alunos WHERE id_aluno=$1 FOR UPDATE', [pessoa])
      if (!aluno.rowCount) {
        await client.query('ROLLBACK')
        return res.status(404).json({ error: 'Aluno não encontrado.' })
      }
      await client.query(`INSERT INTO public.enturmacao_aluno(id_turma,id_aluno)
        SELECT $1,$2 WHERE NOT EXISTS (SELECT 1 FROM public.enturmacao_aluno WHERE id_turma=$1 AND id_aluno=$2)`, [turma,pessoa])
      const dados = turmaValida.rows[0]
      await client.query(`UPDATE public.alunos SET escola=$2,serie=$3,turma=$4,turno=$5,
        situacao=CASE WHEN situacao='TRANSFERIDO' THEN 'ATIVO' ELSE situacao END WHERE id_aluno=$1`,
        [pessoa,dados.escola,dados.serie,dados.turma,dados.turno])
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
  return res.json({ ok: true })
}))

router.delete('/cadastros/:tipo/:pessoa/turmas/:turma', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const tipo = req.params.tipo, turma = Number(req.params.turma)
  const pessoa = tipo === 'professores' ? req.params.pessoa.replace(/\D/g, '') : Number(req.params.pessoa)
  if (!Number.isSafeInteger(turma) || turma <= 0 || (tipo === 'professores' && String(pessoa).length !== 11) || (tipo === 'alunos' && (!Number.isSafeInteger(pessoa) || Number(pessoa) <= 0)) || !['alunos','professores'].includes(tipo)) return res.status(400).json({ error: 'Pessoa ou turma inválida.' })
  const condicao = "EXISTS (SELECT 1 FROM public.turmas t JOIN public.etapas et ON et.id_etapa=t.id_etapa WHERE t.id_turma=$2 AND trim(et.descricao)='5º Agrupamento')"
  const sql = tipo === 'professores' ? `DELETE FROM public.atribuicao_professor WHERE regexp_replace(cpf_professor::text,'[^0-9]','','g')=$1 AND id_turma=$2 AND ${condicao}` : `DELETE FROM public.enturmacao_aluno WHERE id_aluno=$1 AND id_turma=$2 AND ${condicao}`
  const resultado = await getPgPool().query(sql, [pessoa,turma])
  if (!resultado.rowCount) return res.status(404).json({ error: 'Vínculo não encontrado.' })
  return res.json({ ok: true })
}))

router.post('/cadastros/professores/alterar-senha', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const cpf = String(req.body?.cpf || '').replace(/\D/g, '')
  const senha = String(req.body?.senha || '')
  if (cpf.length !== 11 || senha.length < 6) return res.status(400).json({ error: 'Informe CPF válido e senha com pelo menos 6 caracteres.' })
  const resultado = await getPgPool().query("UPDATE public.professores SET senha=$2 WHERE regexp_replace(profissional_cpf::text,'[^0-9]','','g')=$1 RETURNING 1", [cpf,await bcrypt.hash(senha,10)])
  if (!resultado.rowCount) return res.status(404).json({ error: 'Professor não encontrado.' })
  return res.json({ ok: true })
}))

router.post('/cadastros/professores/resetar-senha', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const cpf = String(req.body?.cpf || '').replace(/\D/g, '')
  if (cpf.length !== 11) return res.status(400).json({ error: 'Informe um CPF válido.' })
  const resultado = await getPgPool().query("UPDATE public.professores SET senha=NULL WHERE regexp_replace(profissional_cpf::text,'[^0-9]','','g')=$1 RETURNING 1", [cpf])
  if (!resultado.rowCount) return res.status(404).json({ error: 'Professor não encontrado.' })
  return res.json({ ok: true })
}))

router.post('/cadastros/professores/email-corporativo', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const cpf = String(req.body?.cpf || '').replace(/\D/g, '')
  const conta = String(req.body?.conta || '').trim().toLowerCase()
  if (cpf.length !== 11 || !/^[a-z0-9._-]+$/.test(conta)) return res.status(400).json({ error: 'Informe CPF e conta corporativa válidos.' })
  const email = `${conta}@edu.rondonopolis.mt.gov.br`
  const resultado = await getPgPool().query("UPDATE public.professores SET corporativo_e_mail=$2 WHERE regexp_replace(profissional_cpf::text,'[^0-9]','','g')=$1 RETURNING 1", [cpf,email])
  if (!resultado.rowCount) return res.status(404).json({ error: 'Professor não encontrado.' })
  return res.json({ ok: true, email })
}))

router.post('/cadastros/aplicadores', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const cpf = String(req.body?.cpf || '').replace(/\D/g, '')
  if (cpf.length !== 11) return res.status(400).json({ error: 'Informe um CPF válido.' })
  const professor = await getPgPool().query("SELECT 1 FROM public.professores WHERE regexp_replace(profissional_cpf::text,'[^0-9]','','g')=$1 LIMIT 1", [cpf])
  if (!professor.rowCount) return res.status(404).json({ error: 'Usuário não encontrado no cadastro.' })
  await getPgPool().query(`INSERT INTO public.usuarios_acessos (cpf_usuario,perfil,projeto,id_escola,ativo)
    VALUES ($1,'APLICADOR','PJAVAFINAL',NULL,true)
    ON CONFLICT (projeto,cpf_usuario,perfil,(COALESCE(id_escola,-1))) DO UPDATE SET ativo=true,atualizado_em=now()`, [cpf])
  return res.json({ ok: true })
}))

router.post('/cadastros/professores', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const cpf = String(req.body?.cpf || '').replace(/\D/g, '')
  const nome = String(req.body?.nome || '').trim()
  const nomeSocial = String(req.body?.nomeSocial || '').trim() || null
  const email = String(req.body?.email || '').trim() || null
  const corporativo = String(req.body?.corporativoEmail || '').trim() || null
  if (cpf.length !== 11 || !nome || nome.length > 200) return res.status(400).json({ error: 'Informe CPF e nome válidos.' })
  const resultado = await getPgPool().query(`INSERT INTO public.professores
    (profissional_cpf,profissional_nome,profissional_nome_social,profissional_e_mail,corporativo_e_mail)
    VALUES ($1,$2,$3,$4,$5) ON CONFLICT (profissional_cpf) DO NOTHING RETURNING profissional_cpf`,
    [cpf,nome,nomeSocial,email,corporativo])
  if (!resultado.rowCount) return res.status(409).json({ error: 'Professor já cadastrado.' })
  res.status(201).json({ ok: true })
}))

router.post('/cadastros/alunos', somenteSuperadmin, rotaAsync(async (req: AuthRequest, res: Response) => {
  const nome = String(req.body?.nome || '').trim()
  const cpf = String(req.body?.cpf || '').replace(/\D/g, '') || null
  const inep = String(req.body?.inep || '').trim() || null
  const situacao = String(req.body?.situacao || '').trim() || 'ATIVO'
  const turmaId = Number(req.body?.turmaId)
  if (!nome || nome.length > 200 || (cpf && cpf.length !== 11) || !Number.isSafeInteger(turmaId) || turmaId <= 0) return res.status(400).json({ error: 'Informe nome, CPF e turma válidos.' })
  const client = await getPgPool().connect()
  try {
    await client.query('BEGIN')
    const turma = await client.query(`SELECT e.nome_escola AS escola,et.descricao AS serie,
      COALESCE(NULLIF(t.letra_turma::text,''),t.id_turma::text) AS turma,t.turno
      FROM public.turmas t JOIN public.escolas e ON e.id_escola=t.id_escola
      JOIN public.etapas et ON et.id_etapa=t.id_etapa
      WHERE t.id_turma=$1 AND trim(et.descricao)='5º Agrupamento'`, [turmaId])
    if (!turma.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Selecione uma turma do 5º Agrupamento.' }) }
    if (cpf && (await client.query("SELECT 1 FROM public.alunos WHERE regexp_replace(COALESCE(cpf::text,''),'[^0-9]','','g')=$1 LIMIT 1", [cpf])).rowCount) {
      await client.query('ROLLBACK'); return res.status(409).json({ error: 'Já existe aluno com este CPF.' })
    }
    const dados = turma.rows[0]
    const aluno = await client.query(`INSERT INTO public.alunos (escola,serie,turma,turno,inep,nome,cpf,situacao)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id_aluno`, [dados.escola,dados.serie,dados.turma,dados.turno,inep,nome,cpf,situacao])
    await client.query('INSERT INTO public.enturmacao_aluno (id_turma,id_aluno) VALUES ($1,$2)', [turmaId,aluno.rows[0].id_aluno])
    await client.query('COMMIT')
    return res.status(201).json({ ok: true, alunoId: String(aluno.rows[0].id_aluno) })
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally { client.release() }
}))

router.use((error: Error, _req: AuthRequest, res: Response, _next: NextFunction) => {
  console.error('Falha nos cadastros da Avaliação:', error.message)
  res.status(500).json({ error: 'Não foi possível concluir a operação.' })
})

export default router
