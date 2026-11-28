# Expansão dos três motores — base técnica e homologação (28/11/2026)

Esta entrega introduz interpretadores isolados e contratos estritos, sem alterar o cadastro ativo, permissões, Firestore, Hosting, prontuários ou versões já publicadas. O registro de motores continua em preparação até editor, simulador, persistência e homologação clínica. Os dados dos testes são sintéticos e não são modelos clínicos publicáveis.

## Classificação por critérios clínicos
- Protocolo de Enfermagem de Florianópolis, Volume 5, v1.1 (jan/2020), quadro 5.1, p. impressa 16 (PDF 17): perfis A/B/C da criança com diarreia; quadro 5.2 p. 17 (PDF 18): condutas.
- Volume 4, v1.4 (dez/2020), quadro 6.3, p. impressa 25: sinais de hidratação no adulto. Volume 7, v2.0 (set/2024), quadros 9.1–9.2: diferenciação adulto/pediátrica no contexto UPA. Não misturar classificação APS e prioridade UPA.
- Os quadros listam perfis, mas não especificam uma regra universal de contagem de sinais ou de desempate para perfis mistos. Não inventar limiar de dois sinais nem declarar normalidade com observações faltantes. Revisão da CSAE deverá definir critérios e precedência.
- O interpretador suporta campos categóricos, numéricos e booleanos, grupos AND/OR e prioridade explícita única. Sem correspondência: sem classificação. Dados ausentes/inválidos: não calcular.

## Tabela de referência clínica
- Volume 5, quadro 2.2, p. impressa 10 (PDF 11): FR por idade: menor que 2 meses até 60; 2–11 meses até 50; 12 meses a 5 anos até 40; 6–8 anos até 30; acima de 8 anos até 20 movimentos/min. Homologar interpretação exata das fronteiras em idade civil e o contexto antes de disponibilizar.
- Quadro 2.3 da mesma página: FC em idades discretas (recém-nascido, 11 meses, 2, 4, 6, 8 e 10 anos). Não inferir intervalos ou interpolar entre idades.
- O motor consulta combinação de critérios tipados com limites inclusivos ou exclusivos declarados. Zero ou múltiplas linhas correspondentes não gera classificação. Não presume que todos os valores abaixo de um teto são clinicamente normais.
- Antes da ativação: testar cobertura, exclusividade e aplicabilidade dos limites por população, condições de medida e unidade; verificar coexistência com o motor de parâmetros clínicos existente no PE, sem duplicar fonte de verdade.

## Curvas, percentis e escores-z
- Volume 5, seção 9.1, p. impressa 33–34 (PDF 34–35), quadro 9.3: referência às curvas OMS e interpretação de posição e trajetória. O quadro não fornece o conjunto numérico LMS necessário para calcular percentis.
- Fonte complementar oficial: https://www.who.int/tools/child-growth-standards/standards e tabelas de peso/idade, comprimento/altura/idade e IMC/idade; para 5–19 anos, referência WHO 2007 distinta.
- Implementado apenas o cálculo LMS central matemático com L=0 tratado separadamente, seleção exata por sexo/idade em dias e CDF normal aproximada; sem classificação clínica automática, interpolação, extrapolação, estimativa de idade ou correção de prematuridade. Valores além de ±3 retornam sem classificação até homologar método específico de caudas para cada indicador e população. Não reutilizar automaticamente o método de 5–19 anos para 0–5.
- Importação futura: obter tabelas oficiais em formato numérico, guardar versão, indicador, população, unidade, arquivo e hash, comparar contra casos conhecidos de WHO Anthro/AnthroPlus. Dados de referência completos não devem ser introduzidos como exemplos fictícios ou embutidos em documentos de paciente. Definir armazenamento versionado compatível com limites Firestore antes de liberar editor e publicação.

## Próximas etapas obrigatórias
1. Editor estruturado por motor e simulador administrativo; seleção de modelos dinâmica; NHBs por resultado, referências e histórico.
2. Persistência tipada com validação em regras e testes Firebase Emulator. Para curvas, resolver armazenamento dos conjuntos normativos grandes sem documento único arbitrário.
3. Testes de limites clínicos com fontes oficiais, dados reais de referência, revisão da CSAE e verificação de segurança. Ativar cada motor somente após todos os critérios do contrato original.
4. Nenhuma integração ao Processo de Enfermagem nesta etapa. Nenhum registro ou instrumento publicado automaticamente.
