BEGIN;

ALTER TABLE public.usuarios_acessos
  ADD COLUMN IF NOT EXISTS projeto text NOT NULL DEFAULT 'PJINSTFONI';

ALTER TABLE public.usuarios_acessos
  ADD CONSTRAINT usuarios_acessos_projeto_check
  CHECK (projeto IN ('PJINSTFONI', 'PJAVAFINAL'));

DROP INDEX IF EXISTS public.idx_usuarios_acessos_unico;
CREATE UNIQUE INDEX idx_usuarios_acessos_unico
  ON public.usuarios_acessos (projeto, cpf_usuario, perfil, COALESCE(id_escola, -1));

CREATE INDEX idx_usuarios_acessos_projeto_cpf_ativo
  ON public.usuarios_acessos (projeto, cpf_usuario, ativo);

COMMIT;
