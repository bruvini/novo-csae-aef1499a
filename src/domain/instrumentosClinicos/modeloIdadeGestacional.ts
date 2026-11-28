import type { InstrumentoDefinicao, InstrumentoRegistro, ReferenciaClinica } from '@/types/instrumentosClinicos';
import type { ConfiguracaoFormulaClinica } from './motores';

export const MODELO_IG_DUM = 'ig_dum' as const;

export function configuracaoIdadeGestacional(): ConfiguracaoFormulaClinica {
  return {
    versaoEsquema:1,
    entradas:[
      {chave:'dum',titulo:'Primeiro dia da última menstruação (DUM)',tipo:'data',obrigatorio:true},
      {chave:'data_referencia',titulo:'Data da avaliação',tipo:'data',obrigatorio:true},
    ],
    parametros:[
      {chave:'duracao_gestacao_dias',titulo:'Duração de referência para a DPP',valor:280,unidade:'dias'},
    ],
    saidas:[
      {chave:'ig',titulo:'Idade gestacional cronológica',formato:'semanas_dias',
        expressao:{tipo:'diferenca_dias',inicio:'dum',fim:'data_referencia'},minimo:0,maximo:315,alertaAcima:294},
      {chave:'dpp',titulo:'Data provável do parto (estimativa pela DUM)',formato:'data',
        expressao:{tipo:'adicionar_dias',data:'dum',dias:{tipo:'parametro_numerico',chave:'duracao_gestacao_dias'}}},
    ],
  };
}
export function definicaoIdadeGestacional(protocolos:ReferenciaClinica[]=[]):InstrumentoDefinicao {
  const ids=protocolos.filter(p=>Number(p.volumeProtocolo)===3 && p.tipoSubconjunto.toLocaleLowerCase('pt-BR').includes('protocolo')).map(p=>p.id);
  return {
    modeloOrigemId:MODELO_IG_DUM,
    titulo:'Idade gestacional e data provável do parto pela DUM',
    sigla:'IG-DUM',
    tipoMotor:'formula_numerica',
    descricao:'Estimativa cronológica de idade gestacional e data provável de parto a partir do primeiro dia da última menstruação.',
    instrucoes:'Usar DUM conhecida e confiável. A idade gestacional corresponde aos dias completos entre DUM e a data de referência, em semanas e dias. DPP = DUM + 280 dias. Gestação datada por USG ou DUM incerta exige avaliação individual; o cálculo não redefine automaticamente a datação obstétrica.',
    protocoloIds:ids,
    fontes:[
      {id:'ig_dum_protocolo3',tipo:'protocolo',
        titulo:'Protocolos de Enfermagem de Florianópolis — Volume 3, Saúde da Mulher, seção de pré-natal e datação gestacional (quadro de ultrassonografia)',
        url:'',anoOuVersao:'Revisar edição vigente',observacoes:'O volume orienta avaliação da confiabilidade da DUM e da datação por ultrassonografia. O cálculo por dias decorre da referência do Ministério da Saúde.'},
      {id:'ig_dum_ms',tipo:'diretriz',
        titulo:'Ministério da Saúde — Atenção ao Pré-Natal de Baixo Risco (CAB 32), cálculo da IG e DPP',
        url:'https://bvsms.saude.gov.br/bvs/publicacoes/cadernos_atencao_basica_32_prenatal.pdf',anoOuVersao:'2012',
        observacoes:'Contagem de dias completos desde a DUM e DPP em 280 dias (40 semanas).'},
      {id:'ig_dum_cofen',tipo:'diretriz',
        titulo:'Biblioteca Cofen — Protocolo de Enfermagem para Pré-Natal de Risco Habitual, seção 4.6',
        url:'https://biblioteca.cofen.gov.br/wp-content/uploads/2024/11/Protocolo-Enfermagem-PreNatal-Risco-Habitual.pdf',anoOuVersao:'2024',
        observacoes:'Conferência e atualização da idade gestacional e data provável do parto a cada consulta.'},
    ],
    perguntas:[],faixas:[],configuracaoFormula:configuracaoIdadeGestacional(),
    ultimaRevisaoCientifica:'',proximaRevisaoCientifica:'',
  };
}
export function modeloIdadeGestacionalJaExiste(registros:Pick<InstrumentoRegistro,'modeloOrigemId'|'sigla'|'titulo'>[]):boolean {
  return registros.some(r=>r.modeloOrigemId===MODELO_IG_DUM || r.sigla?.trim().toLocaleLowerCase('pt-BR')==='ig-dum');
}
export function definicaoFormulaEmBranco():InstrumentoDefinicao {
  return {
    titulo:'',sigla:'',descricao:'',instrucoes:'',tipoMotor:'formula_numerica',
    protocoloIds:[],fontes:[],perguntas:[],faixas:[],
    ultimaRevisaoCientifica:'',proximaRevisaoCientifica:'',
    configuracaoFormula:{
      versaoEsquema:1,
      entradas:[
        {chave:'data_inicio',titulo:'Data inicial',tipo:'data',obrigatorio:true},
        {chave:'data_final',titulo:'Data final',tipo:'data',obrigatorio:true},
      ],
      parametros:[],
      saidas:[{
        chave:'diferenca_dias',titulo:'Diferença entre as datas',formato:'numero',
        expressao:{tipo:'diferenca_dias',inicio:'data_inicio',fim:'data_final'},
        unidade:'dias',
      }],
    },
  };
}
