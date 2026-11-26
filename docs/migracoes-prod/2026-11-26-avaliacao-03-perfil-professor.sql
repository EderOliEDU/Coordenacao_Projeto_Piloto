BEGIN;
ALTER TABLE public.usuarios_acessos DROP CONSTRAINT usuarios_acessos_perfil_check;
ALTER TABLE public.usuarios_acessos ADD CONSTRAINT usuarios_acessos_perfil_check
  CHECK (perfil IN ('SUPERADMIN', 'ADMINISTRADOR', 'COORDENADOR', 'DIRETOR', 'APLICADOR', 'PROFESSOR'));
ALTER TABLE public.usuarios_acessos DROP CONSTRAINT usuarios_acessos_escopo_check;
ALTER TABLE public.usuarios_acessos ADD CONSTRAINT usuarios_acessos_escopo_check CHECK (
  (perfil IN ('SUPERADMIN', 'ADMINISTRADOR', 'APLICADOR') AND id_escola IS NULL)
  OR (perfil IN ('COORDENADOR', 'DIRETOR') AND id_escola IS NOT NULL)
  OR (perfil = 'PROFESSOR' AND projeto = 'PJAVAFINAL' AND id_escola IS NULL)
);
COMMIT;
