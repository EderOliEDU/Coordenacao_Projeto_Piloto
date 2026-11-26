# Q7 — Escreve / Não escreve

Mudança solicitada em 25/11/2026, preparada no DEV.
Opções ativas: SEM_APOIO com descrição Escreve e NAO_ESCREVE com descrição Não escreve. COM_APOIO é desativada, sem apagar seu identificador histórico. O código SEM_APOIO é mantido apenas por compatibilidade técnica.
Migração em docs/migracoes-prod/2026-11-25-q7-escreve-nao-escreve.sql: todas as respostas COM_APOIO da questão ESCRITA_NOME, em qualquer fase, passam para NAO_ESCREVE e nome_escrito=NULL. As respostas SEM_APOIO e seus detalhes ficam intactos. Não infere detalhes históricos ausentes. Migração transacional e idempotente; backup completo obrigatório antes. Confere quantidade total de respostas, integridade de Escreve e das demais questões. Produção depende de publicação posterior autorizada e migração própria, nunca cópia do banco DEV.
Formulário oferece apenas Escreve/Não escreve. Escreve exige Só o nome/Nome composto/Nome completo para novos registros; Não escreve salva sem detalhe. API rejeita antiga opção e detalhe indevido em Não escreve. Histórico sem detalhe segue a regra de exige_detalhe_nome já existente.
Relatórios e pizza usam Escreve por tipo, Não escreve e Escreve com tipo não informado. Coluna Nome completo e Q7 do índice mantêm o critério de nome completo, com os pesos atuais; somente a regra de apoio foi alterada. Não há bônus por detalhe.
