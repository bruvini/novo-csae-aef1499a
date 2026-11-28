import type {InstrumentoDefinicao,InstrumentoRegistro,ReferenciaClinica} from '@/types/instrumentosClinicos';
import {tabelaVazia,type ConfiguracaoTabela,type FaixaTabela,type LinhaTabela} from './tabelaReferencia';
export const MODELOS_TABELA=[
 {id:'tabela_fr_pediatrica',titulo:'Frequência respiratória pediátrica — referência por idade (APS)',sigla:'FR-APS',volume:5},
 {id:'tabela_fc_pediatrica',titulo:'Frequência cardíaca pediátrica — idades de referência (APS)',sigla:'FC-APS',volume:5},
 {id:'tabela_anemia_infantil',titulo:'Hemoglobina — classificação de anemia em crianças e adolescentes',sigla:'HB-PED',volume:5},
 {id:'tabela_glicemia_capilar',titulo:'Glicemia capilar — monitoramento de adultos com diabetes',sigla:'GC-DM',volume:1},
] as const;
export type IdModeloTabela=typeof MODELOS_TABELA[number]['id'];
const dimensao=(chave:string,titulo:string,rotulos:string[])=>({chave,titulo,opcoes:rotulos.map((titulo,i)=>({valor:'v'+i,titulo}))});
function faixa(id:string,minimo:number|null,maximo:number|null,titulo:string,interpretacao:string,sinalizacao:FaixaTabela['resultado']['sinalizacao']='atencao',incluiMinimo=true,incluiMaximo=true):FaixaTabela{return {id,minimo,maximo,incluiMinimo,incluiMaximo,resultado:{titulo,interpretacao,sinalizacao,nhbIds:[]}};}
const linha=(i:number,chaves:Record<string,string>,referencia:string,faixas:FaixaTabela[],media:number|null=null):LinhaTabela=>({id:'linha'+i,chaves,referencia,faixas,media});
export function definicaoTabelaVazia():InstrumentoDefinicao{return {titulo:'',sigla:'',descricao:'',instrucoes:'',tipoMotor:'tabela_referencia',configuracaoTabela:tabelaVazia(),protocoloIds:[],fontes:[],perguntas:[],faixas:[],ultimaRevisaoCientifica:'',proximaRevisaoCientifica:''};}
function modelo(id:IdModeloTabela):{descricao:string;instrucoes:string;quadro:string;config:ConfiguracaoTabela}{
 const base=tabelaVazia();
 if(id==='tabela_fr_pediatrica'){
 const dados=[[0,3,25,34,57,66],[3,6,24,33,55,64],[6,9,23,31,52,61],[9,12,22,30,50,58],[12,18,21,28,46,53],[18,24,19,25,40,46],[24,36,18,22,34,38],[36,48,17,21,29,33],[48,72,17,20,27,29],[72,96,16,18,24,27],[96,144,14,16,22,25],[144,180,12,15,21,23],[180,216,11,13,19,22]];
 const labels=['0 a <3 meses','3 a <6 meses','6 a <9 meses','9 a <12 meses','12 a <18 meses','18 a <24 meses','2 a <3 anos','3 a <4 anos','4 a <6 anos','6 a <8 anos','8 a <12 anos','12 a <15 anos','15 a <18 anos','Outra idade / incerta'];
 return {descricao:'FR pediátrica em repouso: comparação com percentis 1, 10, 90 e 99 de crianças saudáveis, sem confundir referência populacional com triagem de gravidade.',
 instrucoes:'Aferir por um minuto em criança calma, acordada e em repouso. Não aplicar à transição neonatal imediata, prematuridade ou ventilação assistida. Febre, dor, choro e esforço alteram FR. Apneia, cianose, alteração de consciência, esforço respiratório intenso ou irregularidade exigem avaliação imediata independentemente do número. P10–P90 é faixa central, não diagnóstico de normalidade; P1/P99 são extremos de referência. O protocolo municipal tem limites superiores de outra finalidade e não foi combinado matematicamente com os percentis.',
 quadro:'Quadro 2.2, p. 10 (referência municipal contextual; limites bilaterais conforme Fleming et al.)',
 config:{...base,idadeAutomatica:{dimensao:'idade',faixas:dados.map(([minimoMeses,maximoMesesExclusivo],i)=>({opcao:'v'+i,minimoMeses,maximoMesesExclusivo}))},dimensoes:[dimensao('idade','Faixa etária',labels)],medida:{titulo:'Frequência respiratória',unidade:'mpm',casasDecimais:0,minimo:0,maximo:300},linhas:dados.map(([, ,p1,p10,p90,p99],i)=>linha(i,{idade:'v'+i},'P1 '+p1+' · P10 '+p10+' · P90 '+p90+' · P99 '+p99+' mpm',[
 faixa('zero',0,0,'Ausência de incursões registrada','Se confirmada ausência de respiração, avaliar imediatamente e acionar o fluxo de emergência.','alterado'),
 faixa('muito_baixa',0,p1,'FR muito baixa — abaixo de P1','Inferior ao percentil 1; avaliar imediatamente sinais de insuficiência respiratória.','alterado',false,false),
 faixa('baixa',p1,p10,'FR baixa — P1 a abaixo de P10','Faixa inferior da distribuição. Avaliar padrão, esforço e contexto; possível bradipneia.','atencao',true,false),
 faixa('central',p10,p90,'FR na faixa central P10–P90','Dentro da faixa central de crianças saudáveis em repouso. Não exclui doença ou deterioração.','normal'),
 faixa('alta',p90,p99,'FR elevada — acima de P90 até P99','Faixa superior da distribuição. Avaliar esforço e possível taquipneia.','atencao',false,true),
 faixa('muito_alta',p99,null,'FR muito elevada — acima de P99','Superior ao percentil 99. Avaliar sinais respiratórios e necessidade de atendimento imediato.','alterado',false)
 ]))}};
 }
 if(id==='tabela_fc_pediatrica')return {
  descricao:'Consulta à variação e média de frequência cardíaca nas idades pontuais do quadro de APS.',
  instrucoes:'Selecione somente a idade de referência indicada no quadro, quando aplicável. Para idades não contempladas, escolha Outra idade; não interpolar nem extrapolar. Não usar como tabela de triagem UPA.',
  quadro:'Quadro 2.3, página impressa 10',
  config:{...base,dimensoes:[dimensao('idade','Idade de referência',['Recém-nato','11 meses','2 anos','4 anos','6 anos','8 anos','10 anos','Outra idade / incerta'])],medida:{titulo:'Frequência cardíaca',unidade:'bpm',casasDecimais:0,minimo:0,maximo:400},linhas:[[70,170,120],[80,160,120],[80,130,110],[80,120,100],[75,115,100],[70,110,90],[70,110,90]].map(([min,max,media],i)=>linha(i,{idade:'v'+i},min+' a '+max+' bpm; média '+media,[
   faixa('abaixo',null,min,'Abaixo da variação','Abaixo da faixa de referência para a idade indicada.','alterado',true,false),
   faixa('dentro',min,max,'Dentro da variação','Dentro da variação indicada no quadro; interpretar com avaliação clínica.','normal'),
   faixa('acima',max,null,'Acima da variação','Acima da faixa de referência para a idade indicada.','alterado',false)
  ],media))}
 };
 if(id==='tabela_anemia_infantil')return {
  descricao:'Classificação por hemoglobina nos grupos etários do Quadro 10.2. Não determina etiologia da anemia.',
  instrucoes:'Use a idade completa e a hemoglobina em g/dL conforme resultado laboratorial com uma casa decimal. Não arredondar valores com maior precisão; o quadro utiliza décimos. Não extrapolar para outras idades, gestação ou outros contextos. Revisar atualização da referência antes da publicação.',
  quadro:'Quadro 10.2, página impressa 41',
  config:{...base,idadeAutomatica:{dimensao:'idade',faixas:[{opcao:'v0',minimoMeses:6,maximoMesesExclusivo:60},{opcao:'v1',minimoMeses:60,maximoMesesExclusivo:144},{opcao:'v2',minimoMeses:144,maximoMesesExclusivo:180}]},dimensoes:[dimensao('idade','Faixa etária',['6 meses a 4 anos completos','5 a 11 anos completos','12 a 14 anos completos','Fora das faixas / incerta'])],medida:{titulo:'Hemoglobina',unidade:'g/dL',casasDecimais:1,minimo:0,maximo:35},linhas:[[7,10,11],[8,11,11.5],[8,11,12]].map(([grave,leve,normal],i)=>linha(i,{idade:'v'+i},'Não anêmica ≥ '+normal.toLocaleString('pt-BR')+' g/dL',[
   faixa('grave',null,grave,'Anemia grave','Hemoglobina na faixa grave do quadro. Avaliação clínica e interconsulta conforme protocolo.','alterado',true,false),
   faixa('moderada',grave,(Math.round(leve*10)-1)/10,'Anemia moderada','Hemoglobina na faixa moderada do quadro; não define etiologia.','alterado'),
   faixa('leve',leve,(Math.round(normal*10)-1)/10,'Anemia leve','Hemoglobina na faixa leve do quadro; não define etiologia.','alterado'),
   faixa('nao_anemica',normal,null,'Não anêmica pelo ponto de corte','Hemoglobina não inferior ao ponto de corte da faixa etária; não exclui outras alterações.','normal')
  ]))}
 };
 return {
  descricao:'Consulta a metas de monitoramento de glicemia capilar do protocolo de diabetes em adultos não gestantes, incluindo limiar de hipoglicemia descrito na seção 2.4.1.',
  instrucoes:'Somente monitoramento de adultos com diabetes não gestantes, não rastreamento ou diagnóstico. Confirme momento de aferição; metas devem ser individualizadas. O limite pós-prandial é superior, não define faixa normal completa. Não usar para decidir medicação automaticamente.',
  quadro:'Quadro 2.1 e seção 2.4.1, página impressa 26',
  config:{...base,dimensoes:[dimensao('populacao','População',['Adulto com diabetes, não gestante','Outra população / incerta']),dimensao('momento','Momento da aferição',['Jejum','Pós-prandial','Outro / desconhecido'])],medida:{titulo:'Glicemia capilar',unidade:'mg/dL',casasDecimais:0,minimo:0,maximo:1500},linhas:[
   linha(0,{populacao:'v0',momento:'v0'},'80–130 mg/dL; hipoglicemia ≤ 70 mg/dL',[
    faixa('hipo',null,70,'Limiar de hipoglicemia','Valor ≤ 70 mg/dL conforme seção 2.4.1. Avaliar e seguir protocolo.','alterado'),
    faixa('abaixo',70,80,'Abaixo da meta de jejum','Acima do limiar de hipoglicemia e abaixo da meta de jejum.','atencao',false,false),
    faixa('meta',80,130,'Dentro da meta de jejum','Dentro da meta de monitoramento do quadro; individualizar.','normal'),
    faixa('acima',130,null,'Acima da meta de jejum','Acima da meta de monitoramento do quadro.','alterado',false)
   ]),
   linha(1,{populacao:'v0',momento:'v1'},'< 180 mg/dL; hipoglicemia ≤ 70 mg/dL',[
    faixa('hipo',null,70,'Limiar de hipoglicemia','Valor ≤ 70 mg/dL conforme seção 2.4.1. Avaliar e seguir protocolo.','alterado'),
    faixa('abaixo_teto',70,180,'Abaixo do limite superior pós-prandial','Não excede o limite superior do quadro; não implica normalidade clínica.','atencao',false,false),
    faixa('acima',180,null,'No limite ou acima da meta pós-prandial','A meta é estritamente menor que 180 mg/dL.','alterado')
   ])
  ]}
 };
}
export function montarModeloTabela(id:IdModeloTabela,protocolos:ReferenciaClinica[]=[]):InstrumentoDefinicao{
 const meta=MODELOS_TABELA.find(m=>m.id===id);if(!meta)throw Error('Modelo desconhecido.');
 const x=modelo(id);
 return {...definicaoTabelaVazia(),modeloOrigemId:id,titulo:meta.titulo,sigla:meta.sigla,descricao:x.descricao,instrucoes:x.instrucoes,configuracaoTabela:x.config,protocoloIds:protocolos.filter(p=>Number(p.volumeProtocolo)===meta.volume).map(p=>p.id),
 fontes:[{id:'fonte_protocolo',tipo:'protocolo',titulo:'Protocolo de Enfermagem de Florianópolis — Volume '+meta.volume+', '+x.quadro,url:'',anoOuVersao:meta.volume===5?'v1.1 — janeiro de 2020':'v1.7 — dezembro de 2020',observacoes:'Pré-cadastro baseado na versão fornecida, não homologação clínica atual. Conferir limites e população antes de publicar.'},...(id==='tabela_fr_pediatrica'?FONTES_FR:[])]};
}
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function modelosTabelaDisponiveis(registros:Pick<InstrumentoRegistro,'modeloOrigemId'|'titulo'|'sigla'>[]){
 return MODELOS_TABELA.filter(m=>!registros.some(r=>r.modeloOrigemId===m.id||norm(r.titulo)===norm(m.titulo)||norm(r.sigla)===norm(m.sigla)));
}

import type {FonteCientifica} from '@/types/instrumentosClinicos';
export const FONTES_FR:FonteCientifica[]=[
{id:'fr_fleming2011',tipo:'artigo',titulo:'Fleming S et al. Normal ranges of heart rate and respiratory rate in children from birth to 18 years of age. Lancet 377:1011–1018.',url:'https://pubmed.ncbi.nlm.nih.gov/21411136/',anoOuVersao:'2011 · DOI 10.1016/S0140-6736(10)62226-X',observacoes:'Percentis quantitativos; população saudável.'},
{id:'fr_upenn',tipo:'site_institucional',titulo:'University of Pennsylvania — Normal Vital Signs by Age',url:'https://mss.apps.dental.upenn.edu/pediatric-patients/normal-vital-signs/',anoOuVersao:'Consulta 28/11/2026',observacoes:'Tabela etária P1, P10, P90, P99 de Fleming.'},
{id:'fr_ms2024',tipo:'diretriz',titulo:'Ministério da Saúde. Guia de Vigilância Integrada da Covid-19, Influenza e Outros Vírus Respiratórios. Anexo C, Quadro 2, p. 144.',url:'https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/guias-e-manuais/2024/guia-vigilancia-integrada-da-covid-19-influenza-e-outros-virus-respiratorios-de-importancia-em-saude-publica',anoOuVersao:'2024',observacoes:'Referência brasileira complementar; faixas com finalidade distinta.'},
{id:'fr_erc2025',tipo:'diretriz',titulo:'Djakow J et al. European Resuscitation Council Guidelines 2025 Paediatric Life Support.',url:'https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/paediatric-basic-life-support-guidelines',anoOuVersao:'2025 · tabelas 1 e 2',observacoes:'Reconhecimento de insuficiência respiratória; não usar como fonte dos percentis.'}
];
export function atualizarModeloTabela(d:InstrumentoDefinicao):InstrumentoDefinicao{
 if(d.tipoMotor!=='tabela_referencia'||!['tabela_fr_pediatrica','tabela_anemia_infantil'].includes(d.modeloOrigemId??''))return d;
 const novo=montarModeloTabela(d.modeloOrigemId as IdModeloTabela);
 return {...d,descricao:novo.descricao,instrucoes:novo.instrucoes,configuracaoTabela:novo.configuracaoTabela,fontes:[...d.fontes.filter(f=>!novo.fontes.some(n=>n.id===f.id)),...novo.fontes],ultimaRevisaoCientifica:'',proximaRevisaoCientifica:''};
}
