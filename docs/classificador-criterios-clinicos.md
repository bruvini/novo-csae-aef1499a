# Etapa 1 — Classificador de critérios clínicos (28/11/2026)

Somente catálogo administrativo. Não há aplicação no Processo de Enfermagem, leitura de paciente, gravação de respostas, publicação automática ou alteração de dados existentes. Os motores tabela e curva permanecem em preparação.

## Modelos para revisão pelo gestor
- Volume 4, v1.4 (dez/2020), quadro 6.1 p. 24: duração da diarreia no adulto, 14 dias como fronteira.
- Volume 6, v1.1 (dez/2020), quadro 5.2 p. 51: risco do pé diabético 0–3; precedência explícita de histórico, DAP e PSP; periodicidade individualizada, não classificação de úlcera ativa.
- Volume 2, v1.8 (ago/2024), quadros 9.1 e 9.2: presença de sinais de alarme ou gravidade em suspeita de dengue; não calcula grupo A/B/C/D, nem exclui risco.
- Volume 5, v1.1 (jan/2020), quadros 5.1 e 5.2 p. 16–17: correspondência integral dos perfis A/B/C. Não inventa contagem mínima ou desempate; perfil misto, fontanela não aplicável e perfusão incerta ficam sem classificação. Não substitui avaliação imediata de sinais de gravidade.

Os modelos são baseados nos arquivos fornecidos, não representam homologação pela CSAE nem atualização automática das diretrizes. Revisar fonte, população, regras, limites e casos de teste antes de publicar. A interface exige todos os campos; não presumir sinal ausente. Prioridade menor vence, e o simulador informa correspondências múltiplas. Não executar expressões ou scripts. NHBs são sugestões.

Persistência aditiva em configuracaoClassificador, validação Zod e semântica no aplicativo; regras Firestore limitam o contrato externo, tipos, acesso e transições, mas não validam recursivamente todas as condições de listas. Antes de integrar à assistência, reforçar validação de publicação em ambiente confiável e homologar cada instrumento.
