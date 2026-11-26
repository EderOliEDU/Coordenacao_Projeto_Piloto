-- Somente no banco do ambiente escolhido pelo operador.
-- Gerar backup completo antes da execução. Migração transacional e idempotente.
-- SEM_APOIO permanece como código interno; descrição pública: Escreve.
BEGIN;
SET LOCAL lock_timeout='10s';
SELECT pg_advisory_xact_lock(hashtext('fonica-q7-escreve-nao-escreve-20261125'));
LOCK TABLE public.avaliacao_aplicador_respostas IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.avaliacao_aplicador_opcoes IN SHARE ROW EXCLUSIVE MODE;
DO $$
DECLARE
 q7 bigint; antiga bigint; nao bigint; escreve bigint;
 total_antes bigint; converter bigint; escritos_antes bigint;
 detalhes_antes text; outras_antes text;
BEGIN
 SELECT id_pergunta INTO STRICT q7 FROM public.avaliacao_aplicador_perguntas WHERE codigo='ESCRITA_NOME';
 SELECT id_opcao INTO STRICT antiga FROM public.avaliacao_aplicador_opcoes WHERE id_pergunta=q7 AND codigo='COM_APOIO';
 SELECT id_opcao INTO STRICT nao FROM public.avaliacao_aplicador_opcoes WHERE id_pergunta=q7 AND codigo='NAO_ESCREVE';
 SELECT id_opcao INTO STRICT escreve FROM public.avaliacao_aplicador_opcoes WHERE id_pergunta=q7 AND codigo='SEM_APOIO';
 SELECT count(*) INTO total_antes FROM public.avaliacao_aplicador_respostas;
 SELECT count(*) INTO converter FROM public.avaliacao_aplicador_respostas WHERE id_pergunta=q7 AND id_opcao=antiga;
 SELECT count(*),md5(coalesce(string_agg(row_to_json(r)::text,'' ORDER BY id_resposta),'')) INTO escritos_antes,detalhes_antes
   FROM public.avaliacao_aplicador_respostas r WHERE id_pergunta=q7 AND id_opcao=escreve;
 SELECT md5(coalesce(string_agg(row_to_json(r)::text,'' ORDER BY id_resposta),'')) INTO outras_antes
   FROM public.avaliacao_aplicador_respostas r WHERE id_pergunta<>q7;
 UPDATE public.avaliacao_aplicador_respostas SET id_opcao=nao,nome_escrito=NULL,atualizado_em=CURRENT_TIMESTAMP
   WHERE id_pergunta=q7 AND id_opcao=antiga;
 UPDATE public.avaliacao_aplicador_opcoes SET descricao='Escreve',detalhamento=NULL,ativo=true,ordem=1 WHERE id_opcao=escreve;
 UPDATE public.avaliacao_aplicador_opcoes SET descricao='Não escreve',detalhamento=NULL,ativo=true,ordem=2 WHERE id_opcao=nao;
 UPDATE public.avaliacao_aplicador_opcoes SET ativo=false WHERE id_pergunta=q7 AND id_opcao NOT IN (escreve,nao);
 IF (SELECT count(*) FROM public.avaliacao_aplicador_respostas)<>total_antes THEN RAISE EXCEPTION 'Quantidade total de respostas alterada'; END IF;
 IF EXISTS(SELECT 1 FROM public.avaliacao_aplicador_respostas WHERE id_pergunta=q7 AND id_opcao=antiga) THEN RAISE EXCEPTION 'Restaram respostas Com apoio'; END IF;
 IF (SELECT count(*) FROM public.avaliacao_aplicador_respostas WHERE id_pergunta=q7 AND id_opcao=escreve)<>escritos_antes
    OR (SELECT md5(coalesce(string_agg(row_to_json(r)::text,'' ORDER BY id_resposta),'')) FROM public.avaliacao_aplicador_respostas r WHERE id_pergunta=q7 AND id_opcao=escreve)<>detalhes_antes THEN RAISE EXCEPTION 'Respostas Escreve não foram preservadas'; END IF;
 IF (SELECT md5(coalesce(string_agg(row_to_json(r)::text,'' ORDER BY id_resposta),'')) FROM public.avaliacao_aplicador_respostas r WHERE id_pergunta<>q7)<>outras_antes THEN RAISE EXCEPTION 'Outras questões foram alteradas'; END IF;
 RAISE NOTICE 'Q7: % respostas Com apoio convertidas para Não escreve; % respostas Escreve preservadas',converter,escritos_antes;
END $$;
COMMIT;
