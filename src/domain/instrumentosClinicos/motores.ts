/**
 * Registro técnico de motores de instrumentos clínicos.
 *
 * Questionários pontuados e fórmulas numéricas/temporais são motores disponíveis.
 * Demais contratos permanecem planejados, sem execução clínica.
 * NÃO avaliar expressões arbitrárias, scripts, JSONLogic ou código fornecido pelo cadastro.
 */
export const CATALOGO_MOTORES = [
  {
    id: 'questionario_pontuado',
    titulo: 'Questionário ou escala pontuada',
    descricao: 'Perguntas com alternativas e pontos somados, interpretados por faixas.',
    exemplos: ['CAGE', 'AUDIT', 'Braden', 'FLACC'],
    estado: 'disponivel',
  },
  {
    id: 'formula_numerica',
    titulo: 'Cálculo numérico e temporal',
    descricao: 'Entradas numéricas ou datas, operadores permitidos e resultado com unidade.',
    exemplos: ['Idade gestacional pela DUM', 'Cálculos numéricos parametrizados'],
    estado: 'disponivel',
  },
  {
    id: 'classificador_criterios',
    titulo: 'Classificação por critérios clínicos',
    descricao: 'Combina sinais e achados com regras explícitas para classificar um cenário sem somar pontos.',
    exemplos: ['Perfis de desidratação infantil', 'Risco do pé diabético', 'Sinais de alarme da dengue'],
    estado: 'disponivel',
  },
  {
    id: 'tabela_referencia',
    titulo: 'Tabela de referência clínica',
    descricao: 'Consulta parâmetros por variáveis e intervalos, com procedência e versão da tabela.',
    exemplos: ['Frequências respiratória e cardíaca pediátricas', 'Hemoglobina por idade', 'Glicemia capilar por contexto'],
    estado: 'disponivel',
  },
  {
    id: 'curva_percentil',
    titulo: 'Curvas, percentis e escores-z',
    descricao: 'Aplicação de parâmetros antropométricos e séries normativas versionadas.',
    exemplos: ['WHO 2006 — peso, estatura, IMC, perímetro cefálico e peso/comprimento'],
    estado: 'disponivel',
  },
] as const;

export type MotorInstrumentoId = typeof CATALOGO_MOTORES[number]['id'];
export type MotorDisponivelId = Extract<typeof CATALOGO_MOTORES[number], {estado:'disponivel'}>['id'];

export function informacoesMotor(id: string) {
  return CATALOGO_MOTORES.find(m => m.id === id);
}

/** Contrato de fórmula segura, versionada e inspecionável, sem código executável. */
export type ConfiguracaoFormulaClinica = {
  versaoEsquema: 1;
  entradas: CampoDeEntradaClinica[];
  /** Regras declarativas de consistência entre campos, sem decisões clínicas automáticas. */
  /** Faixas opcionais de interpretação para saídas numéricas; intervalos [mínimo, máximo). */
  interpretacoes?: FaixaReferenciaFormula[];
  restricoes?: Array<
    | {tipo: 'data_ordenada'; inicio: string; fim: string; mensagem: string}
    | {tipo: 'numero_maior_igual'; maior: string; menor: string; mensagem: string}
    | {tipo: 'opcao_igual'; campo: string; valor: string; mensagem: string}
    | {tipo: 'implica'; se: ComparacaoFormula; exigir: ComparacaoFormula; mensagem: string}
  >;
  avisosCondicionais?: {quando:CondicaoOpcoesFormula;mensagem:string}[];
  parametros: { chave: string; titulo: string; valor: number; unidade: string }[];
  saidas: {
    chave: string;
    titulo: string;
    formato: 'numero' | 'semanas_dias' | 'data';
    expressao: TermoFormula;
    minimo?: number;
    maximo?: number;
    alertaAcima?: number;
    /** Saída aplicável somente a alternativas selecionadas. */
    quando?: {campo:string;valores:string[];tambem?:{campo:string;valores:string[]}[]};
    quandoMinimo?: {chave:string;valor:number};
    mensagemNaoAplicavel?: string;
    unidade?: string;
  }[];
};

/** Uma faixa interpreta o valor numérico original (sem arredondar) de uma saída do motor. */
export type FaixaReferenciaFormula = {
  id: string;
  chaveSaida: string;
  minimo?: number; // inclusivo; ausente = sem limite inferior
  maximo?: number; // exclusivo por padrão
  incluiMinimo?: boolean;
  incluiMaximo?: boolean;
  titulo: string;
  interpretacao: string;
  sinalizacao: 'normal' | 'alterado' | 'atencao';
  nhbIds: string[];
};

/** Contratos de expansão futura, além da fórmula já disponível. */
export type CampoDeEntradaClinica = {
  chave: string;
  titulo: string;
  tipo: 'numero' | 'inteiro' | 'data' | 'booleano' | 'opcao';
  obrigatorio: boolean;
  quando?: CondicaoOpcoesFormula;
  unidade?: string;
  minimo?: number;
  maximo?: number;
  incluiMaximo?: boolean;
  opcoes?: {valor: string; titulo: string}[];
};

/** AST de operações declarativas autorizadas; não são expressões JavaScript. */
export type CondicaoOpcoesFormula={campo:string;valores:string[];tambem?:{campo:string;valores:string[]}[]};
export type EixoTabelaFormula={tipo:'opcao';campo:string;opcoes:string[]}|{tipo:'numero';entrada:TermoFormula;limites:number[];decrescente?:boolean};
export type ComparacaoFormula={campo:string;operador:'igual'|'diferente'|'maior';valor:string|number};
export type TermoFormula =
  | {tipo: 'constante'; valor: number}
  | {tipo: 'entrada_numerica'; chave: string}
  | {tipo: 'parametro_numerico'; chave: string}
  | {tipo: 'valor_opcao'; chave: string; valores: {opcao:string; valor:number|null}[]}
  | {tipo: 'valor_saida'; chave: string}
  | {tipo:'tabela_numerica'; entrada:TermoFormula; faixas:{minimo?:number;maximo?:number;incluiMinimo?:boolean;incluiMaximo?:boolean;valor:number}[]}
  | {tipo:'tabela_multidimensional';eixos:EixoTabelaFormula[];valores:number[]}
  | {tipo:'regressao_logistica';termos:{titulo:string;valor:TermoFormula;coeficiente:TermoFormula}[]}
  | {tipo: 'operacao'; operador: 'somar' | 'subtrair' | 'multiplicar' | 'dividir' | 'minimo' | 'maximo' | 'potencia'; termos: TermoFormula[]}
  | {tipo: 'diferenca_dias'; inicio: string; fim: string}
  | {tipo: 'adicionar_dias'; data: string; dias: TermoFormula};

export type CondicaoClinica =
  | {tipo: 'comparacao'; campo: string; operador: 'igual' | 'diferente' | 'maior' | 'maior_ou_igual' | 'menor' | 'menor_ou_igual'; valor: string | number | boolean}
  | {tipo: 'todos' | 'algum'; condicoes: CondicaoClinica[]};

export type ConfiguracaoMotorPlanejado =
  | {tipoMotor: 'formula_numerica'; configuracao: ConfiguracaoFormulaClinica}
  | {tipoMotor: 'classificador_criterios'; entradas: CampoDeEntradaClinica[]; regras: {id: string; condicao: CondicaoClinica; classificacao: string; prioridade: number}[]; comportamentoSemCorrespondencia: 'sem_classificacao'}
  | {tipoMotor: 'tabela_referencia'; entradas: CampoDeEntradaClinica[]; tabela: {id: string; chaves: Record<string,string>; minimo?: number; maximo?: number; descricao: string}[]}
  | {tipoMotor: 'curva_percentil'; entradas: CampoDeEntradaClinica[]; referencia: {nome: string; versao: string; fonte: string; unidade: string}; metodo: 'pendente_de_homologacao'};

/**
 * A introdução de um novo tipo depende de:
 * 1. Validador estrito + testes com casos de fronteira.
 * 2. Formulário/editor e simulador específicos do tipo.
 * 3. Leitura/escrita segura e versionada no Firestore.
 * 4. Verificação com as fontes oficiais; só então tornar 'disponivel'.
 */
