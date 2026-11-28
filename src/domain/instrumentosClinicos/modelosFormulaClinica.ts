import type { ConfiguracaoFormulaClinica, TermoFormula } from './motores';
import type { FonteCientifica, InstrumentoDefinicao, InstrumentoRegistro, ReferenciaClinica } from '@/types/instrumentosClinicos';
import { definicaoIdadeGestacional, MODELO_IG_DUM } from './modeloIdadeGestacional';

type ModeloFormulaId = 'ig_usg' | 'ig_comparar' | 'imc_adulto' | 'rce_adulto' | 'pam_estimada' | 'intervalo_dias';
export type IdModeloFormula = typeof MODELO_IG_DUM | ModeloFormulaId;

export const MODELOS_FORMULA = [
  { id: MODELO_IG_DUM, titulo:'Idade gestacional e DPP — DUM', sigla:'IG-DUM', volume:3 },
  { id: 'ig_usg', titulo:'Idade gestacional e DPP — ultrassonografia', sigla:'IG-USG', volume:3 },
  { id: 'ig_comparar', titulo:'Comparar datação gestacional — DUM × USG', sigla:'IG-COMP', volume:3 },
  { id: 'imc_adulto', titulo:'Índice de massa corporal — adultos', sigla:'IMC-AD', volume:1 },
  { id: 'rce_adulto', titulo:'Relação cintura-estatura — adultos', sigla:'RCEST', volume:1 },
  { id: 'pam_estimada', titulo:'Pressão arterial média e pressão de pulso', sigla:'PAM', volume:1 },
  { id: 'intervalo_dias', titulo:'Intervalo entre dois eventos em dias', sigla:'INT-DIAS', volume:0 },
] as const;

const entrada=(chave:string,titulo:string,tipo:'data'|'inteiro'|'numero'='numero',minimo?:number,maximo?:number,unidade?:string) => ({
  chave,titulo,tipo,obrigatorio:true,
  ...(minimo===undefined?{}:{minimo}),...(maximo===undefined?{}:{maximo}),...(unidade?{unidade}:{}),
});
const e=(chave:string):TermoFormula=>({tipo:'entrada_numerica',chave});
const k=(valor:number):TermoFormula=>({tipo:'constante',valor});
const op=(operador:'somar'|'subtrair'|'multiplicar'|'dividir',...termos:TermoFormula[]):TermoFormula=>({tipo:'operacao',operador,termos});
const dias=(inicio:string,fim:string):TermoFormula=>({tipo:'diferenca_dias',inicio,fim});
const fonte=(id:string,titulo:string,url:string,tipo:FonteCientifica['tipo'],anoOuVersao:string,observacoes=''):FonteCientifica=>({
  id,titulo,url,tipo,anoOuVersao,observacoes,
});
function vincularVolume(protocolos:ReferenciaClinica[],volume:number):string[] {
  if(!volume)return [];
  return protocolos.filter(p=>Number(p.volumeProtocolo)===volume && p.tipoSubconjunto.toLocaleLowerCase('pt-BR').includes('protocolo')).map(p=>p.id);
}
function base(
  id:ModeloFormulaId, protocolos:ReferenciaClinica[],titulo:string,sigla:string,descricao:string,instrucoes:string,
  fontes:FonteCientifica[],configuracaoFormula:ConfiguracaoFormulaClinica,
):InstrumentoDefinicao {
  const volume=MODELOS_FORMULA.find(m=>m.id===id)?.volume??0;
  return {modeloOrigemId:id,titulo,sigla,descricao,instrucoes,tipoMotor:'formula_numerica',
    protocoloIds:vincularVolume(protocolos,volume),fontes,perguntas:[],faixas:[],
    configuracaoFormula,ultimaRevisaoCientifica:'',proximaRevisaoCientifica:''};
}
function configUSG():ConfiguracaoFormulaClinica {
  const igLaudo=op('somar',op('multiplicar',e('ig_usg_semanas'),k(7)),e('ig_usg_dias'));
  return {
    versaoEsquema:1,
    entradas:[
      entrada('data_usg','Data de realização da ultrassonografia','data'),
      entrada('ig_usg_semanas','Idade gestacional no laudo — semanas','inteiro',0,45),
      entrada('ig_usg_dias','Idade gestacional no laudo — dias','inteiro',0,6),
      entrada('data_referencia','Data da avaliação','data'),
    ],
    restricoes:[{tipo:'data_ordenada',inicio:'data_usg',fim:'data_referencia',mensagem:'A data da ultrassonografia não pode ser posterior à data da avaliação.'}],
    parametros:[{chave:'duracao_gestacao_dias',titulo:'Duração de referência',valor:280,unidade:'dias'}],
    saidas:[
      {chave:'ig',titulo:'Idade gestacional projetada pela ultrassonografia',formato:'semanas_dias',
        expressao:op('somar',op('multiplicar',e('ig_usg_semanas'),k(7)),e('ig_usg_dias'),dias('data_usg','data_referencia')),
        minimo:0,maximo:315,alertaAcima:294},
      {chave:'dpp',titulo:'DPP estimada pela ultrassonografia',formato:'data',
        expressao:{tipo:'adicionar_dias',data:'data_usg',dias:op('subtrair',{tipo:'parametro_numerico',chave:'duracao_gestacao_dias'},igLaudo)}},
    ],
  };
}
function igUSG(protocolos:ReferenciaClinica[]):InstrumentoDefinicao {
  return base('ig_usg',protocolos,
    'Idade gestacional e data provável do parto pela ultrassonografia','IG-USG',
    'Projeção cronológica a partir da IG expressa em semanas e dias no laudo e da data da ultrassonografia.',
    'Informe a data real do exame e a IG descrita no laudo em semanas (inteiras) e dias (0 a 6), além da data de referência. O cálculo projeta essa estimativa para a consulta e estima DPP. Não estabelece automaticamente o melhor método de datação; a escolha clínica depende da DUM, qualidade e época do USG, além dos protocolos aplicáveis.',
    [
      fonte('ig_usg_floripa','Protocolos de Enfermagem de Florianópolis — Volume 3, seção de datação obstétrica','', 'protocolo','Conferir edição atual','O protocolo discute datação pela primeira ultrassonografia e divergências em relação à DUM.'),
      fonte('ig_usg_esus','e-SUS APS PEC — registro de IG por ecografia e escolha do método de datação',
        'https://sisaps.saude.gov.br/sistemas/esusaps/docs/manual/PEC/PEC_06_atendimentos/','site_institucional','Manual PEC, consulta 2026'),
      fonte('ig_usg_unicamp','Unicamp, Dr. Pixel — Calculadora de datação da gestação',
        'https://drpixel.fcm.unicamp.br/apps/datacao-gestacao','site_institucional','Consulta 2026'),
    ],configUSG());
}
function compararDumUSG(protocolos:ReferenciaClinica[]):InstrumentoDefinicao {
  const usg=configUSG();
  const igUSG=usg.saidas.find(s=>s.chave==='ig')!;
  const dppUSG=usg.saidas.find(s=>s.chave==='dpp')!;
  const igDUM=dias('dum','data_referencia');
  const comp:ConfiguracaoFormulaClinica={
    ...usg,
    entradas:[entrada('dum','Primeiro dia da última menstruação (DUM)','data'),...usg.entradas],
    restricoes:[
      ...usg.restricoes!,
      {tipo:'data_ordenada',inicio:'dum',fim:'data_referencia',mensagem:'A DUM não pode ser posterior à data da avaliação.'},
    ],
    saidas:[
      {chave:'ig_dum',titulo:'Idade gestacional pela DUM',formato:'semanas_dias',expressao:igDUM,minimo:0,maximo:315,alertaAcima:294},
      {...igUSG,chave:'ig_usg',titulo:'Idade gestacional projetada pela USG'},
      {chave:'diferenca',titulo:'Diferença de datação (USG − DUM)',formato:'numero',expressao:op('subtrair',igUSG.expressao,igDUM),
        minimo:-315,maximo:315,unidade:'dias'},
      {chave:'dpp_dum',titulo:'DPP pela DUM',formato:'data',
        expressao:{tipo:'adicionar_dias',data:'dum',dias:{tipo:'parametro_numerico',chave:'duracao_gestacao_dias'}}},
      {...dppUSG,chave:'dpp_usg',titulo:'DPP pela USG'},
    ],
  };
  return base('ig_comparar',protocolos,
    'Comparação de datação gestacional — DUM e ultrassonografia','IG-COMP',
    'Simulação lado a lado das idades gestacionais e DPP estimadas por DUM e USG, com diferença cronológica em dias.',
    'Informe DUM, data do USG, IG do laudo em semanas e dias e data de referência. O sistema calcula as duas projeções independentemente, apresenta a diferença de IG (USG menos DUM) e NÃO decide qual estimativa deve prevalecer. A decisão obstétrica deve considerar o primeiro exame adequado, sua época, a confiabilidade da DUM e o protocolo vigente.',
    [
      fonte('ig_comp_floripa','Protocolos de Enfermagem de Florianópolis — Volume 3, datação gestacional e ultrassonografia','',
        'protocolo','Conferir edição atual'),
      fonte('ig_comp_esus','e-SUS APS PEC — método de datação da gestação e ultrassonografia',
        'https://sisaps.saude.gov.br/sistemas/esusaps/docs/manual/PEC/PEC_06_atendimentos/','site_institucional','2026'),
      fonte('ig_comp_acog','ACOG, AIUM, SMFM — Methods for Estimating the Due Date (Committee Opinion 700)',
        'https://pubmed.ncbi.nlm.nih.gov/28426621/','artigo','2017'),
    ],comp);
}
function imcAdulto(protocolos:ReferenciaClinica[]):InstrumentoDefinicao {
  return base('imc_adulto',protocolos,
    'Índice de massa corporal — adulto','IMC-AD',
    'Cálculo matemático do índice peso/altura² para avaliação antropométrica de adultos; não classifica crianças, adolescentes, gestantes ou idosos por pontos de corte do adulto.',
    'Informe peso em quilogramas e estatura em metros. IMC = kg / m². A interpretação clínica varia conforme faixa etária, gestação e condições especiais. Este motor retorna o número, sem atribuir diagnóstico ou NHB automaticamente.',
    [
      fonte('imc_ms','Ministério da Saúde — Linha de Cuidado: Obesidade no Adulto, Índice de Massa Corporal',
        'https://linhasdecuidado.saude.gov.br/portal/obesidade-no-adulto/unidade-de-atencao-primaria/definicao-obesidade-no-adulto/indice-massa-corporal/','site_institucional','Acesso 2026'),
      fonte('imc_pcdt','Ministério da Saúde — PCDT de Sobrepeso e Obesidade em Adultos',
        'https://www.gov.br/saude/pt-br/assuntos/pcdt/s/sobrepeso-e-obesidade-em-adultos/view','diretriz','Atualização 2024'),
    ],{
      versaoEsquema:1,
      entradas:[entrada('peso_kg','Peso','numero',20,500,'kg'),entrada('altura_m','Estatura','numero',0.8,2.5,'m')],
      parametros:[],
      saidas:[{chave:'imc',titulo:'Índice de massa corporal',formato:'numero',
        expressao:op('dividir',e('peso_kg'),op('multiplicar',e('altura_m'),e('altura_m'))),minimo:5,maximo:150,unidade:'kg/m²'}],
    });
}
function rceAdulto(protocolos:ReferenciaClinica[]):InstrumentoDefinicao {
  return base('rce_adulto',protocolos,
    'Relação cintura-estatura — adulto','RCEST',
    'Razão entre a circunferência abdominal e a estatura em centímetros, para contextualizar avaliação da adiposidade central em adultos.',
    'Informe cintura e altura na mesma unidade (centímetros). O motor fornece apenas a razão numérica, sem estabelecer diagnóstico ou classificação automática. Os pontos de corte dependem das diretrizes e do contexto clínico.',
    [
      fonte('rce_pesquisa','Fatores associados à obesidade central em adultos de Florianópolis — Revista Brasileira de Epidemiologia',
        'https://www.scielo.br/j/rbepid/a/sg6dLQ4gfGYjv6Qvd9ypVrp/?lang=pt','artigo','2011'),
      fonte('rce_ms','Ministério da Saúde — Linha de cuidado da obesidade no adulto',
        'https://linhasdecuidado.saude.gov.br/portal/obesidade-no-adulto/unidade-hospitalar-especializada/planejamento-terapeutico/','diretriz','Acesso 2026'),
    ],{
      versaoEsquema:1,
      entradas:[entrada('cintura_cm','Circunferência da cintura','numero',30,250,'cm'),entrada('estatura_cm','Estatura','numero',100,250,'cm')],
      parametros:[],
      saidas:[{chave:'rce',titulo:'Relação cintura-estatura',formato:'numero',
        expressao:op('dividir',e('cintura_cm'),e('estatura_cm')),minimo:0,maximo:3}],
    });
}
function pamEstimada(protocolos:ReferenciaClinica[]):InstrumentoDefinicao {
  return base('pam_estimada',protocolos,
    'Pressão arterial média estimada e pressão de pulso','PAM',
    'Estimativa hemodinâmica da pressão arterial média em repouso e diferença entre pressão sistólica e diastólica. Não substitui aferição direta ou avaliação clínica.',
    'Informe PAS e PAD de uma aferição válida, em mmHg. PAM estimada = PAD + (PAS − PAD)/3. Pressão de pulso = PAS − PAD. A fórmula é aproximação fisiológica, especialmente limitada quando a frequência cardíaca ou as condições hemodinâmicas fogem do habitual.',
    [fonte('pam_nlm','NCBI Bookshelf — Physiology, Mean Arterial Pressure',
      'https://www.ncbi.nlm.nih.gov/books/NBK538226/','artigo','Atualização disponível no NCBI, consulta 2026')],
    {
      versaoEsquema:1,
      entradas:[entrada('pas','Pressão arterial sistólica (PAS)','numero',50,300,'mmHg'),entrada('pad','Pressão arterial diastólica (PAD)','numero',20,200,'mmHg')],
      restricoes:[{tipo:'numero_maior_igual',maior:'pas',menor:'pad',mensagem:'A PAS deve ser maior ou igual à PAD. Confira a aferição.'}],
      parametros:[],
      saidas:[
        {chave:'pam',titulo:'Pressão arterial média estimada',formato:'numero',
          expressao:op('somar',e('pad'),op('dividir',op('subtrair',e('pas'),e('pad')),k(3))),minimo:20,maximo:300,unidade:'mmHg'},
        {chave:'pressao_pulso',titulo:'Pressão de pulso',formato:'numero',
          expressao:op('subtrair',e('pas'),e('pad')),minimo:0,maximo:280,unidade:'mmHg'},
      ],
    });
}
function intervaloDias(protocolos:ReferenciaClinica[]):InstrumentoDefinicao {
  return base('intervalo_dias',protocolos,
    'Intervalo entre dois eventos — dias corridos','INT-DIAS',
    'Contagem de dias civis transcorridos entre duas datas. Utilidade administrativa e de acompanhamento entre consultas, sem interpretação clínica implícita.',
    'Informe a data inicial e a data de referência. O resultado corresponde à diferença de datas em dias corridos, contando zero quando coincidem. Para publicar, vincule um protocolo pertinente e documente a origem da indicação de uso.',
    [],{
      versaoEsquema:1,
      entradas:[entrada('data_inicio','Data do evento inicial','data'),entrada('data_referencia','Data do evento de referência','data')],
      restricoes:[{tipo:'data_ordenada',inicio:'data_inicio',fim:'data_referencia',mensagem:'A data do evento inicial não pode ser posterior à data de referência.'}],
      parametros:[],
      saidas:[{chave:'intervalo',titulo:'Intervalo transcorrido',formato:'numero',expressao:dias('data_inicio','data_referencia'),minimo:0,unidade:'dias'}],
    });
}
export function montarModeloFormulaClinica(id:IdModeloFormula,protocolos:ReferenciaClinica[]=[]):InstrumentoDefinicao {
  if(id===MODELO_IG_DUM)return definicaoIdadeGestacional(protocolos);
  if(id==='ig_usg')return igUSG(protocolos);
  if(id==='ig_comparar')return compararDumUSG(protocolos);
  if(id==='imc_adulto')return imcAdulto(protocolos);
  if(id==='rce_adulto')return rceAdulto(protocolos);
  if(id==='pam_estimada')return pamEstimada(protocolos);
  if(id==='intervalo_dias')return intervaloDias(protocolos);
  throw new Error('Modelo numérico não reconhecido.');
}
export function modelosFormulaDisponiveis(registros:Pick<InstrumentoRegistro,'modeloOrigemId'|'titulo'|'sigla'>[]) {
  return MODELOS_FORMULA.filter(m=>!registros.some(r=>
    r.modeloOrigemId===m.id ||
    r.sigla?.trim().toLocaleLowerCase('pt-BR')===m.sigla.toLocaleLowerCase('pt-BR')
  ));
}
