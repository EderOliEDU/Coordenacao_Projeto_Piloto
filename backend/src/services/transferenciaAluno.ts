import type { Pool } from 'pg'

export class AlunoNaoEncontrado extends Error {}

// A exclusão dos vínculos e a situação precisam confirmar ou reverter juntas.
export async function transferirAluno(pool: Pool, alunoId: number, somenteQuinto = false) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const aluno = await client.query(
      `SELECT a.id_aluno, a.nome, a.inep FROM public.alunos a WHERE a.id_aluno = $1
      ${somenteQuinto ? `AND (
        NOT EXISTS (SELECT 1 FROM public.enturmacao_aluno ea WHERE ea.id_aluno = a.id_aluno)
        OR EXISTS (SELECT 1 FROM public.enturmacao_aluno ea
          JOIN public.turmas t ON t.id_turma = ea.id_turma
          JOIN public.etapas et ON et.id_etapa = t.id_etapa
          WHERE ea.id_aluno = a.id_aluno AND trim(et.descricao) = '5º Agrupamento')
      )` : ''} FOR UPDATE OF a`, [alunoId]
    )
    if (!aluno.rowCount) throw new AlunoNaoEncontrado('Aluno não encontrado')
    const vinculos = await client.query('DELETE FROM public.enturmacao_aluno WHERE id_aluno = $1', [alunoId])
    await client.query(`UPDATE public.alunos
      SET situacao = 'TRANSFERIDO', escola = NULL, serie = NULL, turma = NULL, turno = NULL
      WHERE id_aluno = $1`, [alunoId])
    await client.query('COMMIT')
    return { ...aluno.rows[0], situacao: 'TRANSFERIDO', vinculosRemovidos: vinculos.rowCount }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
