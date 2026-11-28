# Etapa 2 — Tabela de referência clínica
Cadastro administrativo, separado dos parâmetros clínicos existentes no Processo de Enfermagem. Não altera prontuários, referências clínicas existentes, classificadores, fórmulas, documentos publicados ou dados do Firestore. Curvas continuam em preparação.

Cada tabela tem dimensões categóricas explícitas (sexo, faixa etária, contexto etc.), medida numérica com unidade e precisão, linhas por combinação exata e faixas de resultado com limites inclusivos/exclusivos. Média de referência opcional, sem interpolação. Lacunas retornam sem classificação; duplicidades e sobreposições impedem salvar. Dados ausentes não são presumidos. O simulador não registra respostas. Fontes, protocolos, NHBs, versões e histórico seguem o catálogo.

Modelos iniciais (pré-cadastro, sem publicação automática):
- Volume 5 v1.1 janeiro/2020, quadro 2.2 p. 10: FR, limites superiores de 60/50/40/30/20 mpm. Interpretação operacional de idade civil completa explicitada; não implica normalidade quando abaixo do teto. Não confundir com parâmetros de triagem UPA.
- Volume 5 quadro 2.3 p. 10: FC, sete idades pontuais, variação e média. Outra idade sem classificação; não inferir intervalos.
- Volume 5 quadro 10.2 p. 41: Hb 6 meses–4 anos, 5–11, 12–14 anos, com limites em décimos. Exigir precisão de uma casa decimal; não arredondar maior precisão. Não definir etiologia. Conferir atualidade da referência, especialmente antes de homologar.
- Volume 1 v1.7 dezembro/2020, quadro 2.1 e seção 2.4.1 p. 26: metas de glicemia capilar em adultos com diabetes não gestantes e limiar de hipoglicemia ≤70. Jejum 80–130, pós-prandial <180. Não confundir com rastreamento/diagnóstico ou metas gestacionais; não afirmar normalidade completa para limite unilateral.

Validação detalhada na aplicação (Zod e limites); regras Firebase validam contrato externo, autorização e versionamento, sem verificar recursivamente todas as listas. Antes de integração ao PE, homologar clínica e tecnicamente, resolver fonte de verdade com parâmetros existentes e reforçar validação em ambiente confiável. Nenhuma alteração de produção automática.
