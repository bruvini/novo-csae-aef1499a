# Escalas e Calculadoras — contrato de evolução dos motores

## Estado atual
O Portal CSAE Floripa 2.0 persiste instrumentos na coleção `instrumentosClinicos` e atualmente implementa apenas o motor `questionario_pontuado`: perguntas com alternativas de pontuação fixa, somatório e faixas de interpretação. Os oito modelos e registros já cadastrados permanecem no mesmo formato; não há migração retroativa.

A lista tipada de motores e os contratos futuros estão em `src/domain/instrumentosClinicos/motores.ts`. Os tipos futuros não estão liberados para cadastro ou publicação enquanto não existirem editor, interpretador, simulador, testes, validação clínica e regras Firestore compatíveis.

## Motores previstos

| Motor | Entrada | Cálculo / lógica | Candidatos |
|---|---|---|---|
| Questionário pontuado (pronto) | Resposta única por item | Soma de pontos + faixas | CAGE, AUDIT, Braden, FLACC, CIWA-Ar |
| Fórmula numérica / temporal | Números, datas, unidades | Operações permitidas em AST; nunca `eval` | Idade gestacional pela DUM; componentes quantitativos de PUSH |
| Classificador de critérios | Achados e respostas clínicas | Comparações combinadas com AND/OR e precedência | Sinais clínicos de desidratação |
| Tabela de referência | Idade, sexo e variáveis contextualizadas | Consulta a tabela versionada, limites e inclusividade | Valores laboratoriais, categorias de risco |
| Curvas de referência | Medidas antropométricas e datas | Referência científica versionada, interpolação validada | Percentis e escores-z infantis |

## Contrato mínimo exigido antes de habilitar um novo motor

1. Definição tipada de entradas, regras/fórmulas, saídas, unidades, faixas, vínculos a NHBs e protocolos.
2. Proveniência rastreável de cada regra, versão da fonte e data de revisão clínica; nenhum parâmetro derivado apenas de texto de interface.
3. Validador estrito: tipos, precisão, unidades, limites numéricos, datas, dependências circulares, divisão por zero, lacunas e critérios mutuamente contraditórios.
4. Editor e simulador que permitam revisar os parâmetros antes de publicar, com casos de fronteira e teste de cálculo conhecido.
5. Registro imutável de versão publicada. Respostas de pacientes, quando a integração clínica existir, devem apontar para a versão aplicada e preservar o resultado calculado à época.
6. Firestore rules específicas por contrato de motor e testes com Firebase Emulator. **Não** alterar as regras existentes para aceitar qualquer objeto arbitrário.
7. Política de falha: entrada incompleta ou incompatível produz estado sem classificação, nunca escore aparentemente normal.
8. Avaliação da LGPD, permissões e compatibilidade com fluxo real de consulta antes da integração assistencial.

## Política de exclusão no catálogo

- **Rascunho:** pode ser excluído definitivamente por gestor autorizado, mediante confirmação.
- **Publicado:** a ação administrativa retira a versão da lista ativa por `estado: arquivado`, preservando perguntas, pontuações, fontes, autoria e publicação original. Permite restauração explícita.
- **Arquivado:** permanece acessível no filtro específico. Não pode ser fisicamente excluído nem ter os critérios clínicos modificados.

O uso de `tipoMotor` permanece restrito a `questionario_pontuado` em produção enquanto os demais motores forem apenas contratos planejados.

## Próxima etapa recomendada
Escolher **um instrumento** de motor diferente e validá-lo de ponta a ponta, começando por uma fórmula numérica/temporal simples com parâmetros verificáveis (por exemplo, idade gestacional baseada na DUM e data de referência, com regras sobre DUM desconhecida e fontes do Protocolo de Florianópolis). Só depois generalizar o editor para outras fórmulas ou tabelas.
