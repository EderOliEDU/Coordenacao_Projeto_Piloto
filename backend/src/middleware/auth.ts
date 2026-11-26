import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { sessionIsActive } from '../services/sessions';
import { canViewResultados, getUserPermissions, isAdministrador, normalizarCpf } from '../services/permissions';

export interface AuthRequest extends Request {
  sessionId?: string;
  professor?: { id: string; login: string; nome: string; cpf?: string; permissoes?: { administrador?: boolean; resultados: boolean; superadmin?: boolean; coordenador?: boolean; aplicador?: boolean; diretor?: boolean } };
}

export function getAuthenticatedCpf(req: AuthRequest) {
  return normalizarCpf(req.professor?.cpf || req.professor?.login || '')
}

export function getViewAsCpf(req: AuthRequest) {
  const authenticatedCpf = getAuthenticatedCpf(req)
  const viewAsCpf = normalizarCpf(String(req.headers['x-view-as-cpf'] || ''))
  if (!viewAsCpf || viewAsCpf.length !== 11) return ''
  if (!req.professor?.permissoes?.administrador && !isAdministrador(authenticatedCpf)) return ''
  if (viewAsCpf === authenticatedCpf) return ''
  return viewAsCpf
}

export function getEffectiveProfessorCpf(req: AuthRequest) {
  return getViewAsCpf(req) || getAuthenticatedCpf(req)
}

export function isViewOnlyMode(req: AuthRequest) {
  return Boolean(getViewAsCpf(req))
}

export function blockViewOnlyWrites(req: AuthRequest, res: Response, next: NextFunction) {
  if (isViewOnlyMode(req)) {
    return res.status(403).json({ error: 'Modo conferência é somente leitura. Saia da visualização para alterar dados.' })
  }
  next()
}

async function autenticarProjeto(req: AuthRequest, res: Response, next: NextFunction, projetos: string[]) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Não autenticado' });

  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Não autenticado' });

  let payload: any;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET!);
  } catch {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
  if (!projetos.includes(payload.projeto)) {
    return res.status(401).json({ error: 'Sessão inválida para este projeto. Entre novamente.' });
  }
  try {
    const cpf = normalizarCpf(payload.cpf || payload.login || '');
    if (!await sessionIsActive(payload.sid, cpf)) {
      return res.status(401).json({ error: 'Sessão encerrada. Entre novamente.' });
    }
    req.sessionId = payload.sid;
    req.professor = {
      // tenta pegar o login, se não pega o cpf
      login: payload.login || payload.cpf,
      nome:  payload.nome,
      cpf:   payload.cpf,
      permissoes: payload.permissoes || getUserPermissions(payload.cpf || payload.login || ''),
      // inclua outros campos se necessário
    } as any;
    next();
  } catch (error) {
    console.error('Falha ao validar sessão:', error);
    res.status(503).json({ error: 'Não foi possível validar a sessão. Tente novamente.' });
  }
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  return autenticarProjeto(req, res, next, ['PJINSTFONI']);
}

export function authAvaliacao(req: AuthRequest, res: Response, next: NextFunction) {
  return autenticarProjeto(req, res, next, ['PJAVAFINAL']);
}

export function authSessao(req: AuthRequest, res: Response, next: NextFunction) {
  return autenticarProjeto(req, res, next, ['PJINSTFONI', 'PJAVAFINAL']);
}

export function resultadosAccessMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const cpf = getAuthenticatedCpf(req)
  if (!req.professor?.permissoes?.resultados && !canViewResultados(cpf)) {
    return res.status(403).json({ error: 'Acesso negado aos resultados' })
  }
  next()
}
