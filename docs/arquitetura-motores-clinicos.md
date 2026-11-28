# Escalas e Calculadoras — contrato de evolução dos motores

## Estado atual
O Portal CSAE Floripa 2.0 persiste instrumentos na coleção `instrumentosClinicos` e atualmente implementa os motores `questionario_pontuado` e `formula_numerica`: perguntas com alternativas de pontuação fixa, somatório e faixas de interpretação. Os oito modelos e registros já cadastrados permanecem no mesmo formato; não há migração retroativa.

A lista tipada de motores e os contratos futuros estão em `src/domain/instrumentosClinicos/motores.ts`. Os demais tipos futuros não estão liberados para cadastro ou publicação enquanto não existirem editor, interpretador, simulador, testes, validação clínica e regras Firestore compatíveis.

## Motores previstos

| Motor | Entrada | Cálculo / lógica | Candidatos |
|---|---|---|---|
| Questionário pontuado (pronto) | Resposta única por item | Soma de pontos + faixas | CAGE, AUDIT, Braden, FLACC, CIWA-Ar |
| Fórmula numérica / temporal (**pronto para cadastro administrativo**) | Números, datas, unidades | Operações permitidas em AST; nunca `eval` | Idade gestacional pela DUM; outros cálculos numéricos parametrizados |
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

O uso de `tipoMotor` permite `questionario_pontuado` ou `formula_numerica` no cadastro administrativo. Os demais motores seguem planejados. Nenhum instrumento é aplicado em prontuário nesta etapa.

## Próxima etapa recomendada
**Motor numérico/temporal implementado:** editor de entradas tipadas (data, número, inteiro), parâmetros e saídas, com expressões pré-definidas e simulador sem dados de pacientes. Modelo inicial: IG e DPP pela DUM.
- IG = diferença entre data de avaliação e primeiro dia da DUM em dias completos, apresentada em semanas inteiras e dias restantes.
- DPP = DUM + 280 dias corridos, com parâmetro congelado nesse modelo.
- Datas inválidas, DUM posterior à avaliação e IG fora da janela administrativa 0–315 dias são recusadas; acima de 42 semanas é emitido alerta.
- Fórmulas não aceitam código arbitrário. São permitidas diferenças entre datas, soma de dias a uma data e operações aritméticas limitadas entre fontes e parâmetros.
- A DUM conhecida e confiável é requisito clínico. A estimativa não substitui avaliação obstétrica/ecográfica quando indicada.
- Metadados, versões, fontes e protocolos seguem as mesmas regras do catálogo. O modelo só é gravado quando o gestor salvar e só é publicado ao confirmar a publicação.
- Referências: Protocolos de Enfermagem de Florianópolis, Vol. 3, seção sobre datação gestacional e ultrassonografia; Ministério da Saúde, Atenção ao Pré-Natal de Baixo Risco (CAB 32); Protocolo de Enfermagem para Pré-Natal de Risco Habitual (Biblioteca Cofen, 2024).

**Próximo passo:** validar a aplicação do instrumento no fluxo de Avaliação de Enfermagem, com permissões, referência à versão publicada e registro de resultados apenas quando o profissional decidir incorporá-los ao atendimento.
