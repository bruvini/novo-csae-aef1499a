# Escalas e Calculadoras — contrato de evolução dos motores

## Estado atual
O Portal CSAE Floripa 2.0 persiste instrumentos na coleção `instrumentosClinicos` e atualmente implementa os motores `questionario_pontuado` e `formula_numerica`: questionários com alternativas pontuadas e fórmulas seguras com entradas numéricas e datas, cada qual com estrutura própria. Os oito modelos e registros já cadastrados permanecem no mesmo formato; não há migração retroativa.

A lista tipada de motores e os contratos futuros estão em `src/domain/instrumentosClinicos/motores.ts`. Os demais tipos futuros não estão liberados para cadastro ou publicação enquanto não existirem editor, interpretador, simulador, testes, validação clínica e regras Firestore compatíveis.

## Motores previstos

| Motor | Entrada | Cálculo / lógica | Candidatos |
|---|---|---|---|
| Questionário pontuado (pronto) | Resposta única por item | Soma de pontos + faixas | CAGE, AUDIT, Braden, FLACC, CIWA-Ar |
| Fórmula numérica / temporal (**pronto para cadastro administrativo**) | Números, datas, unidades | Operações permitidas em AST; nunca `eval` | IG/DPP por DUM e por USG, comparação DUM × USG, IMC adulto, RCEst, PAM e intervalos temporais |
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

## Motor numérico/temporal no cadastro administrativo
**Motor numérico/temporal implementado:** editor de entradas tipadas (data, número, inteiro), parâmetros e saídas, com expressões pré-definidas e simulador sem dados de pacientes. Modelo inicial: IG e DPP pela DUM.
- IG = diferença entre data de avaliação e primeiro dia da DUM em dias completos, apresentada em semanas inteiras e dias restantes.
- DPP = DUM + 280 dias corridos, com parâmetro congelado nesse modelo.
- Datas inválidas, DUM posterior à avaliação e IG fora da janela administrativa 0–315 dias são recusadas; acima de 42 semanas é emitido alerta.
- Fórmulas não aceitam código arbitrário. São permitidas diferenças entre datas, soma de dias a uma data e operações aritméticas limitadas entre fontes e parâmetros.
- A DUM conhecida e confiável é requisito clínico. A estimativa não substitui avaliação obstétrica/ecográfica quando indicada.
- Metadados, versões, fontes e protocolos seguem as mesmas regras do catálogo. O modelo só é gravado quando o gestor salvar e só é publicado ao confirmar a publicação.
- Referências: Protocolos de Enfermagem de Florianópolis, Vol. 3, seção sobre datação gestacional e ultrassonografia; Ministério da Saúde, Atenção ao Pré-Natal de Baixo Risco (CAB 32); Protocolo de Enfermagem para Pré-Natal de Risco Habitual (Biblioteca Cofen, 2024).

**Próximo passo:** validar a aplicação do instrumento no fluxo de Avaliação de Enfermagem, com permissões, referência à versão publicada e registro de resultados apenas quando o profissional decidir incorporá-los ao atendimento.

## Biblioteca complementar de modelos (novembro/2026)

Os modelos adicionais ficam disponíveis como **pré-cadastro** na Gestão de Conteúdos. Nenhum documento do Firestore é criado só porque o modelo foi oferecido, e a opção desaparece da lista quando já existe cadastro da mesma identidade (inclusive em rascunho).

| Modelo | Entradas | Resultados |
|---|---|---|
| IG/DPP pela ultrassonografia (USG) | Data do exame, idade gestacional do laudo em semanas e dias, data de referência | IG projetada e DPP pela USG |
| Comparar DUM e USG | DUM, data e IG do exame, data de referência | Ambas as IGs, ambas as DPPs e divergência em dias. **Não escolhe o método clínico automaticamente** |
| IMC adulto | Peso (kg), altura (m) | kg/m², sem interpretação automática para crianças, gestantes ou idosos |
| Relação cintura-estatura | Cintura e estatura na mesma unidade (cm) | Razão numérica, sem classificação diagnóstica |
| PAM estimada / pressão de pulso | PAS e PAD (mmHg) | PAM aproximada e PAS−PAD; não é uma medida invasiva da PAM |
| Intervalo em dias | Duas datas | Diferença em dias corridos (modelo genérico, exige vinculação a protocolo e fonte antes de publicar) |

Datação obstétrica:
- IG atual por USG = (IG em semanas do laudo × 7) + dias do laudo + dias entre exame e avaliação.
- DPP estimada por USG = data do exame + [280 − (IG do laudo em dias)] dias.
- DUM conhecida e confiável pode produzir estimativa divergente da USG; o módulo **não aplica automaticamente limiares para redatar a gestação**. A decisão e a documentação clínica dependem da avaliação profissional e das diretrizes.
- O registro das fontes inclui o Protocolo de Enfermagem de Florianópolis Volume 3, orientações do e-SUS APS e referências obstétricas da ACOG.
- Os intervalos de entrada, a ordem das datas e limites de resultado são validados por motor declarativo. Modelos técnicos são protegidos contra edição acidental de fórmulas; novas fórmulas podem ser elaboradas em branco, com revisão de fontes.

Referências complementares: Ministério da Saúde — Linha de Cuidado da Obesidade no Adulto e PCDT de Sobrepeso e Obesidade (2024); artigo sobre obesidade central em Florianópolis publicado na Revista Brasileira de Epidemiologia; NCBI Bookshelf — Physiology, Mean Arterial Pressure.

O simulador administrativo não persiste respostas e não acessa dados de pacientes. A integração dos instrumentos ao Processo de Enfermagem requer etapa própria, com vínculo da versão aplicada ao registro clínico.

## Faixas de interpretação dos resultados (novembro/2026)

O motor numérico aceita o campo **`configuracaoFormula.interpretacoes`** opcional, preservando integralmente os instrumentos já publicados sem esse campo. Cada faixa:
- aponta para uma **saída numérica** (`chaveSaida`), define mínimo inclusivo e máximo exclusivo, nome, significado e sinalização `normal`, `alterado` ou `atencao`;
- pode sugerir NHBs para avaliação, sem marcá-las automaticamente;
- deve ser baseada em referência científica indicada nas fontes do instrumento;
- é comparada ao **valor exato antes do arredondamento de exibição**; lacunas são exibidas como ausência de interpretação, nunca como normalidade automática;
- é validada contra limites invertidos, faixas sobrepostas, saídas inexistentes e campos inválidos.

**Exemplos pré-configurados no cadastro administrativo:**
- **IMC de adultos não gestantes:** baixo peso <18,5; eutrofia [18,5,25); sobrepeso [25,30); obesidade I [30,35); obesidade II [35,40); obesidade III ≥40 kg/m². Fonte: Ministério da Saúde, Linha de Cuidado da Obesidade no Adulto. Esses limites **não são usados para gestantes, crianças, adolescentes ou idosos**.
- **Relação cintura-estatura:** abaixo de 0,4 exige interpretação contextual; [0,4,0,5) sem risco aumentado indicado por esta relação; [0,5,0,6) adiposidade central aumentada; ≥0,6 elevada, de acordo com NICE NG246. Aplicar com cautela e considerando diferenças individuais.
- **PAM estimada, pressão de pulso, IG/DPP e intervalo de dias:** exibem valores, sem sinalizar normalidade por critérios universais inexistentes ou dependentes do contexto. Faixas específicas só podem ser cadastradas mediante revisão e fonte aplicável.

**Padronização de unidades:** tanto IMC quanto relação cintura-estatura pedem **estatura em centímetros**. A fórmula interna do IMC converte a medida por `peso_kg*10000/(estatura_cm*estatura_cm)`. O sistema aceita `.` e `,` como separador decimal, sem separador de milhares, quando pertinente. Saídas numéricas aparecem em pt-BR com duas casas; a classificação usa valor não arredondado.

**Usabilidade:** o modal administrativo usa área de conteúdo rolável própria com ações em rodapé fora do fluxo de rolagem; após simular, o resultado é trazido para a área visível. As referências são cadastradas separadamente das constantes da fórmula. A visualização do instrumento inclui as faixas definidas e as fontes.
