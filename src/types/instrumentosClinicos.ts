import type { Timestamp } from 'firebase/firestore';
import type { ConfiguracaoFormulaClinica } from '@/domain/instrumentosClinicos/motores';

import type { ConfiguracaoClassificador } from '@/domain/instrumentosClinicos/classificador';
import type { ConfiguracaoTabela } from '@/domain/instrumentosClinicos/tabelaReferencia';
import type { ConfiguracaoGuiada } from '@/domain/instrumentosClinicos/modelosGuiados';
import type { ConfiguracaoCurva } from '@/domain/instrumentosClinicos/curvasOMS';
export type TipoInstrumentoClinico = 'questionario_pontuado' | 'formula_numerica' | 'classificador_criterios' | 'tabela_referencia' | 'curva_percentil';
export type StatusInstrumento = 'rascunho' | 'publicado' | 'arquivado';
export type TipoFonte = 'protocolo' | 'diretriz' | 'associacao' | 'artigo' | 'site_institucional' | 'outro';
export type SinalizacaoFaixa = 'sem_alerta' | 'atencao';

export interface AlternativaInstrumento { id: string; texto: string; pontos: number }
export interface PerguntaInstrumento {
  id: string;
  codigo: string;
  texto: string;
  obrigatoria: boolean;
  alternativas: AlternativaInstrumento[];
}
export interface FaixaInterpretacao {
  id: string;
  minimo: number;
  maximo: number;
  titulo: string;
  significado: string;
  sinalizacao: SinalizacaoFaixa;
  nhbIds: string[];
}
export interface FonteCientifica {
  id: string;
  tipo: TipoFonte;
  titulo: string;
  url: string;
  anoOuVersao: string;
  observacoes: string;
}
/** Definição editável, independente de paciente ou evolução clínica. */
export interface InstrumentoDefinicao {
  /** Identidade estável do modelo de pré-preenchimento, quando utilizado. */
  modeloOrigemId?: string;
  titulo: string;
  sigla: string;
  descricao: string;
  instrucoes: string;
  /** Imagem de apoio opcional, HTTPS. String vazia desativa a imagem. */
  imagemApoioUrl?: string;
  tipoMotor: TipoInstrumentoClinico;
  /** Fórmula numérica ou escore composto parametrizável dentro do motor de questionários. */
  configuracaoFormula?: ConfiguracaoFormulaClinica;
  configuracaoClassificador?: ConfiguracaoClassificador;
  configuracaoTabela?: ConfiguracaoTabela;
  configuracaoCurva?: ConfiguracaoCurva;
  configuracaoGuiada?: ConfiguracaoGuiada;
  protocoloIds: string[];
  fontes: FonteCientifica[];
  perguntas: PerguntaInstrumento[];
  faixas: FaixaInterpretacao[];
  ultimaRevisaoCientifica: string; // YYYY-MM-DD ou string vazia
  proximaRevisaoCientifica: string; // YYYY-MM-DD ou string vazia
}
export interface InstrumentoRegistro extends InstrumentoDefinicao {
  id: string;
  serieId: string;
  versao: number;
  origemVersaoId: string;
  estado: StatusInstrumento;
  criadoEm: Timestamp;
  atualizadoEm: Timestamp;
  publicadoEm?: Timestamp;
  /** Retirada reversível de uma versão publicada, sem apagar seu conteúdo científico. */
  arquivadoEm?: Timestamp;
  arquivadoPorUid?: string;
  arquivadoPorNome?: string;
  restauradoEm?: Timestamp;
  restauradoPorUid?: string;
  restauradoPorNome?: string;
  criadoPorUid: string;
  criadoPorNome: string;
  atualizadoPorUid: string;
  atualizadoPorNome: string;
}
export type ReferenciaClinica = { id: string; tituloSubconjunto: string; tipoSubconjunto: string; volumeProtocolo?: number; urlProtocolo?: string };
