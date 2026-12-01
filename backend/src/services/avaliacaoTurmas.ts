export const turmaIncluiQuinto = `EXISTS (
  SELECT 1 FROM public.etapas etapa_quinto
  WHERE trim(etapa_quinto.descricao) = '5º Agrupamento'
    AND (etapa_quinto.id_etapa = t.id_etapa OR EXISTS (
      SELECT 1 FROM public.multietapas multi_quinto
      WHERE multi_quinto.id_multi_etapa = t.id_multi_etapa
        AND etapa_quinto.id_etapa IN (multi_quinto.id_etapa_1, multi_quinto.id_etapa_2, multi_quinto.id_etapa_3, multi_quinto.id_etapa_4, multi_quinto.id_etapa_5)
    ))
)`

export const alunoDoQuinto = `(t.id_multi_etapa IS NULL OR regexp_replace(lower(COALESCE(a.serie, '')), '[^a-z0-9]', '', 'g') = '5agrupamento')`
