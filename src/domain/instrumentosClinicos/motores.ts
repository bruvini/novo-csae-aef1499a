/**
 * Registro técnico de motores de instrumentos clínicos.
 *
 * A execução e a publicação continuam restritas ao questionario_pontuado.
 * Os demais contratos são candidatos de evolução, não um avaliador clínico pronto.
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
    exemplos: ['Idade gestacional pela DUM', 'PUSH — área e componentes'],
    estado: 'planejado',
  },
  {
    id: 'classificador_criterios',
    titulo: 'Classificação por critérios clínicos',
    descricao: 'Combina sinais e achados com regras explícitas para classificar um cenário sem somar pontos.',
    exemplos: ['Classificação clínica da desidratação'],
    estado: 'planejado',
  },
  {
    id: 'tabela_referencia',
    titulo: 'Tabela de referência clínica',
    descricao: 'Consulta parâmetros por variáveis e intervalos, com procedência e versão da tabela.',
    exemplos: ['Valores clínicos por idade e sexo', 'Risco cardiovascular quando aplicável'],
    estado: 'planejado',
  },
  {
    id: 'curva_percentil',
    titulo: 'Curvas, percentis e escores-z',
    descricao: 'Aplicação de parâmetros antropométricos e séries normativas versionadas.',
    exemplos: ['Curvas de crescimento infantil'],
    estado: 'planejado',
  },
] as const;

export type MotorInstrumentoId = typeof CATALOGO_MOTORES[number]['id'];
export type MotorDisponivelId = Extract<typeof CATALOGO_MOTORES[number], {estado:'disponivel'}>['id'];

export function informacoesMotor(id: string) {
  return CATALOGO_MOTORES.find(m => m.id === id);
}

/** Contratos internos para expansão futura; nenhum deles permite execução nesta entrega. */
export type CampoDeEntradaClinica = {
  chave: string;
  titulo: string;
  tipo: 'numero' | 'inteiro' | 'data' | 'booleano' | 'opcao';
  obrigatorio: boolean;
  unidade?: string;
  minimo?: number;
  maximo?: number;
  opcoes?: {valor: string; titulo: string}[];
};

/** AST de operações declarativas autorizadas; não são expressões JavaScript. */
export type TermoFormula =
  | {tipo: 'constante'; valor: number}
  | {tipo: 'entrada_numerica'; chave: string}
  | {tipo: 'operacao'; operador: 'somar' | 'subtrair' | 'multiplicar' | 'dividir' | 'minimo' | 'maximo'; termos: TermoFormula[]}
  | {tipo: 'diferenca_dias'; inicio: string; fim: string};

export type CondicaoClinica =
  | {tipo: 'comparacao'; campo: string; operador: 'igual' | 'diferente' | 'maior' | 'maior_ou_igual' | 'menor' | 'menor_ou_igual'; valor: string | number | boolean}
  | {tipo: 'todos' | 'algum'; condicoes: CondicaoClinica[]};

export type ConfiguracaoMotorPlanejado =
  | {tipoMotor: 'formula_numerica'; entradas: CampoDeEntradaClinica[]; formula: TermoFormula; unidadeResultado: string}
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
