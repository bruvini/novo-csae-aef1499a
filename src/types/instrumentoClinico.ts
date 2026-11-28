import type { Timestamp } from 'firebase/firestore';

export type TipoInstrumentoClinico = 'questionario_pontuado';

export type StatusInstrumentoClinico = 'rascunho' | 'publicado';

export type SinalizacaoFaixa = 'sem_alerta' | 'atencao';

export type TipoFonteCientifica =
  | 'protocolo'
  | 'diretriz'
  | 'associacao_sociedade'
  | 'artigo_cientifico'
  | 'site_institucional'
  | 'outro';

export type SituacaoRevisaoCientifica = 'em_dia' | 'vencida' | 'sem_prazo';

export interface FonteCientifica {
  id: string;
  tipo: TipoFonteCientifica;
  titulo: string;
  url?: string;
  identificacao?: string;
  observacao?: string;
}

export interface AlternativaInstrumento {
  id: string;
  texto: string;
  pontos: number;
}

export interface PerguntaInstrumento {
  id: string;
  codigo?: string;
  texto: string;
  obrigatoria: boolean;
  alternativas: AlternativaInstrumento[];
}

export interface FaixaInterpretacao {
  id: string;
  pontuacaoMinima: number;
  pontuacaoMaxima: number;
  titulo: string;
  significadoClinico: string;
  sinalizacao: SinalizacaoFaixa;
  nhbIds: string[];
}

export interface InstrumentoClinicoDados {
  instrumentoId: string;
  versao: number;
  versaoAnteriorId?: string;
  status: StatusInstrumentoClinico;
  tipo: TipoInstrumentoClinico;
  nome: string;
  sigla: string;
  finalidade: string;
  instrucoes: string;
  protocoloIds: string[];
  fontes: FonteCientifica[];
  dataRevisaoCientifica?: string; // YYYY-MM-DD
  dataProximaRevisao?: string; // YYYY-MM-DD
  perguntas: PerguntaInstrumento[];
  faixasInterpretacao: FaixaInterpretacao[];
}

export interface InstrumentoClinico extends InstrumentoClinicoDados {
  id: string;
  criadoEm?: Timestamp | Date | null;
  atualizadoEm?: Timestamp | Date | null;
  publicadoEm?: Timestamp | Date | null;
  criadoPorUid: string;
  criadoPorNome: string;
  atualizadoPorUid: string;
  atualizadoPorNome: string;
  publicadoPorUid?: string;
  publicadoPorNome?: string;
}

export interface ResultadoValidacaoInstrumento {
  valido: boolean;
  erros: string[];
}

export interface ResultadoAvaliacaoInstrumento {
  completo: boolean;
  pontuacaoTotal: number;
  faixa?: FaixaInterpretacao;
  perguntasNaoRespondidas: string[];
}

export const ROTULOS_TIPO_INSTRUMENTO: Record<TipoInstrumentoClinico, string> = {
  questionario_pontuado: 'Questionário pontuado',
};

export const ROTULOS_TIPO_FONTE: Record<TipoFonteCientifica, string> = {
  protocolo: 'Protocolo',
  diretriz: 'Diretriz',
  associacao_sociedade: 'Associação / Sociedade',
  artigo_cientifico: 'Artigo científico',
  site_institucional: 'Site institucional',
  outro: 'Outro',
};