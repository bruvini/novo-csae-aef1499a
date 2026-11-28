import type {InstrumentoDefinicao,InstrumentoRegistro,ReferenciaClinica} from '@/types/instrumentosClinicos';
import {configClassificadorVazia,type CampoCriterio,type CondicaoCriterio,type ConfiguracaoClassificador,type RegraCriterio,type ResultadoCriterio} from './classificador';
export const MODELOS_CLASSIFICADOR=[
 {id:'criterios_desidratacao_infantil',titulo:'Desidratação infantil — perfis clínicos',sigla:'DESID-INF',volume:5},
 {id:'criterios_pe_diabetico',titulo:'Categorização de risco para o pé diabético',sigla:'RISCO-PD',volume:6},
 {id:'criterios_diarreia_duracao',titulo:'Diarreia no adulto — duração dos sintomas',sigla:'DIAR-DUR',volume:4},
 {id:'criterios_dengue_alertas',titulo:'Dengue — sinais de alarme e gravidade',sigla:'DENGUE-AL',volume:2},
] as const;
export type IdModeloClassificador=typeof MODELOS_CLASSIFICADOR[number]['id'];
const bool=(chave:string,titulo:string):CampoCriterio=>({chave,titulo,tipo:'booleano'});
const opcao=(chave:string,titulo:string,rotulos:string[]):CampoCriterio=>({chave,titulo,tipo:'opcao',opcoes:rotulos.map((titulo,i)=>({valor:'v'+i,titulo}))});
const eq=(campo:string,valor:CondicaoCriterio['valor']):CondicaoCriterio=>({campo,operador:'igual',valor});
const res=(titulo:string,interpretacao:string,sinalizacao:ResultadoCriterio['sinalizacao']='atencao'):ResultadoCriterio=>({titulo,interpretacao,sinalizacao,nhbIds:[]});
const regra=(id:string,prioridade:number,condicoes:CondicaoCriterio[],resultado:ResultadoCriterio,modo:RegraCriterio['modo']='todos'):RegraCriterio=>({id,prioridade,condicoes,resultado,modo});
export function definicaoClassificadorVazio():InstrumentoDefinicao{return {titulo:'',sigla:'',descricao:'',instrucoes:'',tipoMotor:'classificador_criterios',configuracaoClassificador:configClassificadorVazia(),perguntas:[],faixas:[],protocoloIds:[],fontes:[],ultimaRevisaoCientifica:'',proximaRevisaoCientifica:''};}
function configuracao(id:IdModeloClassificador):{descricao:string;instrucoes:string;quadro:string;versao:string;config:ConfiguracaoClassificador}{
 const base=configClassificadorVazia();
 if(id==='criterios_diarreia_duracao')return {
  descricao:'Classificar a diarreia em adultos segundo a duração dos sintomas, sem determinar etiologia ou gravidade.',
  instrucoes:'Aplicar somente em adultos com diarreia identificada; informar dias completos desde o início. Avaliar separadamente sinais de gravidade e desidratação.',
  quadro:'Quadro 6.1, página impressa 24',versao:'v1.4 — dezembro de 2020',
  config:{...base,entradas:[{chave:'dias',titulo:'Duração dos sintomas',tipo:'numero',unidade:'dias completos',minimo:0,maximo:36500,inteiro:true}],regras:[
   regra('aguda',1,[{campo:'dias',operador:'menor',valor:14}],res('Diarreia aguda','Duração inferior a 14 dias. A duração não exclui gravidade.','atencao')),
   regra('persistente',2,[{campo:'dias',operador:'maior_ou_igual',valor:14}],res('Diarreia persistente','Duração de 14 dias ou mais; avaliar o contexto e investigar conforme o protocolo.','atencao'))]}
 };
 if(id==='criterios_pe_diabetico')return{
  descricao:'Categorização de risco para os pés de pessoas com diabetes conforme o Quadro 5.2 do Volume 6.',
  instrucoes:'Aplicar após avaliação clínica de perda de sensibilidade protetora (PSP), doença arterial periférica (DAP) e histórico de úlcera/amputação. Não utilizar como classificação de úlcera ativa. A categoria de maior risco tem precedência; a periodicidade é individualizada.',
  quadro:'Quadro 5.2, página impressa 51',versao:'v1.1 — dezembro de 2020',
  config:{...base,entradas:[bool('historico','História de úlcera ou amputação'),bool('dap','Doença arterial periférica (DAP)'),bool('psp','Perda de sensibilidade protetora (PSP)')],regras:[
   regra('categoria3',1,[eq('historico',true)],res('Categoria de risco 3','História de úlcera ou amputação. O protocolo sugere acompanhamento a cada 1 a 2 meses.')),
   regra('categoria2',2,[eq('historico',false),eq('dap',true)],res('Categoria de risco 2','DAP com ou sem PSP. Acompanhamento sugerido a cada 2 a 3 meses.')),
   regra('categoria1',3,[eq('historico',false),eq('dap',false),eq('psp',true)],res('Categoria de risco 1','PSP com ou sem deformidade. Acompanhamento sugerido a cada 3 a 6 meses.')),
   regra('categoria0',4,[eq('historico',false),eq('dap',false),eq('psp',false)],res('Categoria de risco 0','Sem PSP, DAP ou histórico informado. Acompanhamento anual sugerido; não exclui outros problemas.','normal'))]}
 };
 if(id==='criterios_dengue_alertas'){
  const alarmes=[['dor','Dor abdominal intensa e contínua ou à palpação'],['vomitos','Vômitos persistentes'],['liquido','Acúmulo de líquidos'],['sangramento','Sangramento de mucosa'],['consciencia','Sonolência, confusão ou agitação/irritabilidade'],['hipotensao','Hipotensão, hipotensão postural ou lipotimia'],['figado','Hepatomegalia maior que 2 cm'],['hematocrito','Aumento progressivo do hematócrito']];
  const graves=[['choque','Choque por extravasamento grave de plasma ou acúmulo de líquidos com insuficiência respiratória'],['hemorragia','Sangramento grave conforme avaliação médica'],['orgaos','Comprometimento grave de órgãos']];
  return {descricao:'Identificar presença de sinais de alarme e gravidade em pessoa com suspeita de dengue. Não equivale à estratificação completa A/B/C/D.',instrucoes:'Avaliar cada sinal conforme critérios clínicos dos quadros, sem usar o instrumento para confirmar dengue, substituir avaliação imediata ou atrasar atendimento. Ausência de sinais não define grupo A.',
   quadro:'Quadros 9.1 e 9.2, seção 9',versao:'v1.8 — agosto de 2024',
   config:{...base,entradas:[...graves,...alarmes].map(([k,t])=>bool(k,t)),regras:[
    regra('gravidade',1,graves.map(([k])=>eq(k,true)),res('Sinal de gravidade presente','Há sinal de gravidade informado. Requer avaliação médica imediata conforme o protocolo.'),'algum'),
    regra('alarme',2,alarmes.map(([k])=>eq(k,true)),res('Sinal de alarme presente','Há sinal de alarme informado. Requer avaliação conforme o fluxo do protocolo.'),'algum'),
    regra('sem_sinais',3,[...graves,...alarmes].map(([k])=>eq(k,false)),res('Nenhum dos sinais listados informado','Não exclui dengue, gravidade futura ou outros critérios de risco. Não classifica grupo A.','atencao'))]}
  };
 }
 const campos=[
  opcao('geral','Estado geral',['Alerta','Irritada, com sede','Deprimida ou comatosa']),
  opcao('olhos','Olhos',['Brilhantes, com lágrima','Encovados','Muito encovados, sem lágrimas']),
  opcao('mucosas','Mucosas',['Úmidas','Secas','Muito secas']),
  opcao('fontanela','Fontanela',['Normotensa','Deprimida','Muito deprimida','Não aplicável / não avaliável']),
  opcao('turgor','Turgor cutâneo',['Normal','Pouco diminuído','Muito diminuído']),
  opcao('pulso','Pulso',['Cheio','Palpável diminuído','Rápido, ausente ou débil']),
  opcao('perfusao','Perfusão',['Normal (menor que 2 segundos)','Alterada (maior que 2 segundos)','Outro / incerto']),
  opcao('circulacao','Circulação / pressão arterial',['Normal','Alterada']),
  opcao('diurese','Diurese',['Normal','Pouco diminuída','Oligúria ou anúria'])
 ];
 const perfil=(n:number)=>campos.map(c=>eq(c.chave,'v'+(c.chave==='perfusao'||c.chave==='circulacao'?(n===2?1:0):n)));
 return {descricao:'Conferir correspondência integral aos perfis A, B e C do quadro de desidratação na criança com diarreia. Não é uma regra de contagem de sinais nem uma triagem automática.',
  instrucoes:'O quadro não define contagem mínima nem desempate de sinais mistos. Este modelo só reconhece perfis integralmente correspondentes; quando fontanela não for aplicável, a perfusão for incerta ou os achados forem mistos, a classificação fica indeterminada. Sinais de gravidade devem ser avaliados imediatamente independentemente do resultado.',
  quadro:'Quadros 5.1 e 5.2, páginas impressas 16–17',versao:'v1.1 — janeiro de 2020',
  config:{...base,entradas:campos,semCorrespondencia:'Perfil misto ou não avaliável: não é possível classificar por correspondência integral. Avaliar clinicamente, sem presumir hidratação; sinais de gravidade exigem avaliação imediata.',regras:[
   regra('perfil_c',1,perfil(2),res('Perfil C — muito desidratada','Achados correspondem integralmente ao Grupo C. O protocolo prevê avaliação médica imediata.')),
   regra('perfil_b',2,perfil(1),res('Perfil B — desidratada','Achados correspondem integralmente ao Grupo B. Conferir conduta do protocolo.')),
   regra('perfil_a',3,perfil(0),res('Perfil A — hidratada','Achados correspondem integralmente ao Grupo A; não exclui outros sinais de gravidade.','normal'))]}
 };
}
export function montarModeloClassificador(id:IdModeloClassificador,protocolos:ReferenciaClinica[]=[]):InstrumentoDefinicao{
 const meta=MODELOS_CLASSIFICADOR.find(m=>m.id===id);if(!meta)throw Error('Modelo desconhecido.');
 const x=configuracao(id);
 return {...definicaoClassificadorVazio(),modeloOrigemId:id,titulo:meta.titulo,sigla:meta.sigla,descricao:x.descricao,instrucoes:x.instrucoes,configuracaoClassificador:x.config,
  protocoloIds:protocolos.filter(p=>Number(p.volumeProtocolo)===meta.volume).map(p=>p.id),
  fontes:[{id:'fonte_protocolo',tipo:'protocolo',titulo:'Protocolo de Enfermagem de Florianópolis — Volume '+meta.volume+', '+x.quadro,url:'',anoOuVersao:x.versao,observacoes:'Modelo para revisão administrativa. A versão do protocolo e a aplicabilidade devem ser conferidas antes de publicar.'}]};
}
const normalizar=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function modelosClassificadorDisponiveis(registros:Pick<InstrumentoRegistro,'modeloOrigemId'|'titulo'|'sigla'>[]){
 return MODELOS_CLASSIFICADOR.filter(m=>!registros.some(r=>r.modeloOrigemId===m.id||normalizar(r.titulo)===normalizar(m.titulo)||normalizar(r.sigla)===normalizar(m.sigla)));
}
