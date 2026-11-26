import api from './client'

function destino(caminho: string) {
  if (!caminho.startsWith('/superadmin/') || caminho.includes('/avaliacao-fases')) throw new Error('Operação indisponível na Avaliação.')
  return caminho.replace('/superadmin/', '/avaliacao-final/cadastros/')
    .replace('/alterar-email-corporativo', '/email-corporativo')
    .replace('/atribuicoes', '/turmas')
}

function adaptar(caminho: string, dados: any) {
  if (caminho === '/superadmin/turmas') return dados.map((turma: any) => ({
    id: turma.id, nome: `${turma.etapa || '5º Agrupamento'} ${turma.turma || ''}`.trim(),
    escolaId: turma.escolaId, escolaNome: turma.escola, etapaDescricao: turma.etapa, turno: turma.turno
  }))
  const professor = caminho.match(/^\/superadmin\/professores\/([^/]+)\/atribuicoes$/)
  if (professor) return dados.map((turma: any) => ({
    cpf: professor[1], turmaId: turma.id, turmaNome: turma.turma || 'Turma', escolaNome: turma.escola, turno: turma.turno
  }))
  const aluno = caminho.match(/^\/superadmin\/alunos\/([^/]+)\/turmas$/)
  if (aluno) return dados.map((turma: any) => ({
    alunoId: aluno[1], turmaId: turma.id, turmaNome: turma.turma || 'Turma', escolaNome: turma.escola, turno: turma.turno
  }))
  return dados
}

export const avaliacaoCadastrosApi = {
  async get(caminho: string, config?: any) {
    const resposta = await api.get(destino(caminho), config)
    return { ...resposta, data: adaptar(caminho, resposta.data) }
  },
  post(caminho: string, dados?: any) { return api.post(destino(caminho), dados) },
  patch(caminho: string, dados?: any) { return api.patch(destino(caminho), dados) },
  delete(caminho: string) { return api.delete(destino(caminho)) }
}
