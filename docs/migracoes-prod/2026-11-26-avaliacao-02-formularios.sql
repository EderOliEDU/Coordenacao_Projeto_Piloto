BEGIN;
CREATE TABLE IF NOT EXISTS public.avaliacao_final_responsaveis (
  ano integer NOT NULL CHECK (ano BETWEEN 2000 AND 2100),
  id_turma integer NOT NULL REFERENCES public.turmas(id_turma),
  cpf_aplicador text NOT NULL CHECK (cpf_aplicador ~ '^[0-9]{11}$'),
  PRIMARY KEY (ano, id_turma)
);
CREATE TABLE IF NOT EXISTS public.avaliacao_final_respostas (
  ano integer NOT NULL CHECK (ano BETWEEN 2000 AND 2100),
  id_turma integer NOT NULL REFERENCES public.turmas(id_turma),
  id_aluno integer NOT NULL REFERENCES public.alunos(id_aluno),
  respostas jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(respostas) = 'object'),
  atualizado_por text NOT NULL CHECK (atualizado_por ~ '^[0-9]{11}$'),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ano, id_turma, id_aluno)
);
COMMIT;
