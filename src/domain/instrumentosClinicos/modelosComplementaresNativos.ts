import type {InstrumentoDefinicao,TipoInstrumentoClinico,FaixaInterpretacao} from '@/types/instrumentosClinicos';
import type {ConfiguracaoClassificador,CampoCriterio,CondicaoCriterio,RegraCriterio} from './classificador';
import type {ConfiguracaoFormulaClinica,TermoFormula} from './motores';
import {imagemApoio} from '@/utils/imagemInstrumento';
import {METAS_LDL_PADRAO} from './modelosGuiados';
const motores:Record<string,TipoInstrumentoClinico>={guiado_evn_dor:'questionario_pontuado',guiado_faces_dor:'questionario_pontuado',guiado_mowlem:'classificador_criterios',guiado_scq:'formula_numerica',guiado_cockcroft_gault:'formula_numerica',guiado_ckd_epi_2021:'formula_numerica',guiado_itb:'formula_numerica',guiado_kramer:'classificador_criterios',guiado_ldl_friedewald:'formula_numerica'};
export function motorComplementarNativo(id?:string){return id?motores[id]:undefined;}
export function podeConverterComplementar(d:InstrumentoDefinicao){return !!d.configuracaoGuiada&&motorComplementarNativo(d.modeloOrigemId)===d.tipoMotor;}
const op=(campo:string,valor:string):CondicaoCriterio=>({campo,operador:'igual',valor});
const tri=(chave:string,titulo:string):CampoCriterio=>({chave,titulo,tipo:'opcao',opcoes:[{valor:'sim',titulo:'Sim'},{valor:'nao',titulo:'Não'},{valor:'incerto',titulo:'Não avaliado / incerto'}]});
const regra=(id:string,prioridade:number,condicoes:CondicaoCriterio[],titulo:string,interpretacao:string,nhbIds:string[]):RegraCriterio=>({id,prioridade,modo:'todos',condicoes,resultado:{titulo,interpretacao,sinalizacao:'atencao',nhbIds:[...nhbIds]}});
function mowlem(nhb:string[]):ConfiguracaoClassificador{
 return {versaoEsquema:1,entradas:[tri('reversivel','Reverte após elevação/repouso por 24–48 h?'),tri('depressivel','Edema depressível à pressão?'),{chave:'fibrose',titulo:'Fibrose',tipo:'opcao',opcoes:[{valor:'ausente',titulo:'Ausente/leve'},{valor:'moderada',titulo:'Moderada a grave'},{valor:'acentuada',titulo:'Acentuada no subcutâneo'},{valor:'incerto',titulo:'Incerta'}]},tri('elefantiase','Aspecto elefantiásico?')],regras:[
 regra('grau_iii',1,[op('reversivel','nao'),op('fibrose','acentuada'),op('elefantiase','sim')],'Mowlem grau III','Irreversível, fibrose acentuada e aspecto elefantiásico. Avaliar etiologia, integridade cutânea e necessidade de acompanhamento especializado.',nhb),
 regra('grau_ii_m',2,[op('reversivel','nao'),op('depressivel','nao'),op('fibrose','moderada'),op('elefantiase','nao')],'Mowlem grau II','Irreversível, não depressível, fibrose moderada a grave. Avaliar repercussões e plano de cuidado.',nhb),
 regra('grau_ii_a',3,[op('reversivel','nao'),op('depressivel','nao'),op('fibrose','acentuada'),op('elefantiase','nao')],'Mowlem grau II','Irreversível, não depressível e fibrose importante sem aspecto elefantiásico informado. Conferir quadro municipal.',nhb),
 regra('grau_i',4,[op('reversivel','sim'),op('depressivel','sim'),op('fibrose','ausente'),op('elefantiase','nao')],'Mowlem grau I','Reversível após elevação/repouso e depressível; avaliar medidas de cuidado conforme etiologia.',nhb)
 ],semCorrespondencia:'Perfil discordante ou incompleto: reavaliar achados e etiologia. Não presumir ausência de linfedema.'};
}
function scq(nhb:string[]):ConfiguracaoFormulaClinica{
 const regioes=[['cabeca','Cabeça e pescoço',9],['braco_d','Braço direito',9],['braco_e','Braço esquerdo',9],['tronco_ant','Tronco anterior',18],['tronco_post','Tronco posterior',18],['perna_d','Perna direita',18],['perna_e','Perna esquerda',18],['perineo','Períneo',1]] as const;
 const termo=(chave:string):TermoFormula=>({tipo:'operacao',operador:'multiplicar',termos:[{tipo:'entrada_numerica',chave},{tipo:'parametro_numerico',chave:'peso_'+chave}]});
 const grupos=[regioes.slice(0,4),regioes.slice(4)];
 const expressao:TermoFormula={tipo:'operacao',operador:'somar',termos:grupos.map(g=>({tipo:'operacao',operador:'somar',termos:g.map(([k])=>termo(k))}))};
 return {versaoEsquema:1,entradas:[{chave:'idade',titulo:'Idade completa',tipo:'inteiro',obrigatorio:true,unidade:'anos',minimo:11,maximo:120},...regioes.map(([chave,titulo])=>({chave,titulo:titulo+' — percentual da região afetado',tipo:'numero' as const,obrigatorio:true,unidade:'%',minimo:0,maximo:100}))],parametros:regioes.map(([k,t,p])=>({chave:'peso_'+k,titulo:'Fração corporal — '+t,valor:p/100,unidade:'fração'})),saidas:[{chave:'scq_total',titulo:'Superfície corporal queimada estimada',formato:'numero',unidade:'%',expressao,minimo:0,maximo:100}],interpretacoes:[{id:'scq_positiva',chaveSaida:'scq_total',minimo:0,maximo:100.000001,titulo:'Área estimada — interpretar com profundidade e localização',interpretacao:'A SCQ não determina isoladamente gravidade, reposição volêmica ou destino. Considerar idade, profundidade, locais especiais e lesão inalatória; avaliar medidas conforme protocolo. Zero não exclui lesões superficiais.',sinalizacao:'atencao',nhbIds:[...nhb]}]};
}

const num=(chave:string,titulo:string,minimo:number,maximo:number,unidade:string,inteiro=false):ConfiguracaoFormulaClinica['entradas'][number]=>({chave,titulo,tipo:inteiro?'inteiro':'numero',obrigatorio:true,minimo,maximo,unidade});
const escolha=(chave:string,titulo:string,opcoes:[string,string][]):ConfiguracaoFormulaClinica['entradas'][number]=>({chave,titulo,tipo:'opcao',obrigatorio:true,opcoes:opcoes.map(([valor,titulo])=>({valor,titulo}))});
const inp=(chave:string):TermoFormula=>({tipo:'entrada_numerica',chave});
const par=(chave:string):TermoFormula=>({tipo:'parametro_numerico',chave});
const con=(valor:number):TermoFormula=>({tipo:'constante',valor});
const calc=(operador:Extract<TermoFormula,{tipo:'operacao'}>['operador'],...termos:TermoFormula[]):TermoFormula=>({tipo:'operacao',operador,termos});
const mapa=(chave:string,valores:Record<string,number>):TermoFormula=>({tipo:'valor_opcao',chave,valores:Object.entries(valores).map(([opcao,valor])=>({opcao,valor}))});
const sexo=()=>escolha('sexo','Sexo de referência da equação',[['m','Masculino'],['f','Feminino']]);
const elegivel=(titulo:string)=>escolha('elegivel',titulo,[['sim','Sim'],['nao','Não'],['incerto','Não avaliado']]);
const restricao:NonNullable<ConfiguracaoFormulaClinica['restricoes']>[number]={tipo:'opcao_igual',campo:'elegivel',valor:'sim',mensagem:'Equação não aplicável sem confirmar elegibilidade e estabilidade da creatinina.'};
function renal(ckd:boolean,nhb:string[]):ConfiguracaoFormulaClinica{
 const comum=[num('idade','Idade completa',18,120,'anos',true),sexo(),num('creatinina','Creatinina sérica',.1,30,'mg/dL')];
 if(!ckd)return {versaoEsquema:1,entradas:[...comum,num('peso','Peso escolhido para a equação',10,350,'kg'),escolha('tipo_peso','Tipo de peso',[['real','Real'],['ideal','Ideal'],['ajustado','Ajustado']]),elegivel('Adulto não gestante, creatinina estável e peso adequado ao contexto?')],restricoes:[restricao],parametros:[{chave:'const_idade',titulo:'Constante de idade',valor:140,unidade:''},{chave:'divisor',titulo:'Divisor',valor:72,unidade:''}],saidas:[{chave:'clcr',titulo:'Depuração estimada de creatinina',formato:'numero',unidade:'mL/min',minimo:0,expressao:calc('dividir',calc('multiplicar',calc('subtrair',par('const_idade'),inp('idade')),inp('peso'),mapa('sexo',{m:1,f:.85})),calc('multiplicar',par('divisor'),inp('creatinina')))}],interpretacoes:[{id:'clcr_contexto',chaveSaida:'clcr',minimo:0,titulo:'Depuração estimada — avaliar contexto',interpretacao:'Resultado não indexado à superfície corporal. Interpretar conforme indicação, peso escolhido e referência específica do medicamento quando aplicável; não diagnostica DRC nem prescreve ajuste de dose.',sinalizacao:'atencao',nhbIds:nhb}]};
 const razao=()=>calc('dividir',inp('creatinina'),mapa('sexo',{m:.9,f:.7}));
 const expr=calc('multiplicar',par('constante'),calc('potencia',calc('minimo',razao(),con(1)),mapa('sexo',{m:-.302,f:-.241})),calc('potencia',calc('maximo',razao(),con(1)),par('expoente')),calc('multiplicar',calc('potencia',par('fator_idade'),inp('idade')),mapa('sexo',{m:1,f:1.012})));
 const classes=[['g5',0,15,'G5'],['g4',15,30,'G4'],['g3b',30,45,'G3b'],['g3a',45,60,'G3a'],['g2',60,90,'G2'],['g1',90,undefined,'G1']] as const;
 return {versaoEsquema:1,entradas:[...comum,elegivel('Adulto não gestante, creatinina estável e padronizada?')],restricoes:[restricao],parametros:[{chave:'constante',titulo:'Constante CKD-EPI 2021',valor:142,unidade:''},{chave:'expoente',titulo:'Expoente máximo',valor:-1.2,unidade:''},{chave:'fator_idade',titulo:'Fator de idade',valor:.9938,unidade:''}],saidas:[{chave:'tfge',titulo:'Taxa de filtração glomerular estimada',formato:'numero',unidade:'mL/min/1,73 m²',minimo:0,expressao:expr}],interpretacoes:classes.map(([id,minimo,maximo,titulo])=>({id,chaveSaida:'tfge',minimo,maximo,titulo:'Categoria de filtração '+titulo,interpretacao:'Categoria de filtração, não diagnóstico isolado de DRC. Avaliar persistência, albuminúria, contexto e necessidade de avaliação complementar.',sinalizacao:minimo<60?'atencao':'normal',nhbIds:minimo<60?nhb:[]}))};
}
function itb(nhb:string[]):ConfiguracaoFormulaClinica{
 const braco=()=>calc('maximo',inp('braco_d'),inp('braco_e'));
 const lados=[['d','Direito'],['e','Esquerdo']] as const;
 return {versaoEsquema:1,entradas:[num('braco_d','PAS braquial direita',30,300,'mmHg'),num('braco_e','PAS braquial esquerda',30,300,'mmHg'),...lados.flatMap(([l,t])=>[num('pediosa_'+l,'PAS pediosa '+t,20,350,'mmHg'),num('tibial_'+l,'PAS tibial posterior '+t,20,350,'mmHg')])],parametros:[],saidas:lados.map(([l,t])=>({chave:'itb_'+l,titulo:'ITB '+t,formato:'numero',expressao:calc('dividir',calc('maximo',inp('pediosa_'+l),inp('tibial_'+l)),braco()),minimo:0})),interpretacoes:lados.flatMap(([l])=>[
 {id:'itb_'+l+'_anormal',chaveSaida:'itb_'+l,minimo:0,maximo:.9,incluiMaximo:true,titulo:'Anormal (≤0,90)',interpretacao:'Achado compatível com alteração arterial; avaliar em conjunto com sinais, sintomas e protocolo. Não define compressão automaticamente.',sinalizacao:'alterado' as const,nhbIds:nhb},
 {id:'itb_'+l+'_limite',chaveSaida:'itb_'+l,minimo:.9,maximo:1,incluiMinimo:false,titulo:'Limítrofe (>0,90 e <1,00)',interpretacao:'Correlacionar com avaliação vascular e considerar investigação complementar.',sinalizacao:'atencao' as const,nhbIds:nhb},
 {id:'itb_'+l+'_normal',chaveSaida:'itb_'+l,minimo:1,maximo:1.4,incluiMaximo:true,titulo:'Normal (1,00–1,40)',interpretacao:'Intervalo de referência do ITB; não exclui doença arterial em todas as situações nem autoriza compressão isoladamente.',sinalizacao:'normal' as const,nhbIds:[]},
 {id:'itb_'+l+'_naocomp',chaveSaida:'itb_'+l,minimo:1.4,incluiMinimo:false,titulo:'Não compressível (>1,40)',interpretacao:'Avaliação complementar da perfusão arterial pode ser necessária; não interpretar como perfusão normal.',sinalizacao:'atencao' as const,nhbIds:nhb}
 ])};
}
function kramer(nhb:string[]):ConfiguracaoClassificador{
 const zonas=[['zero','Sem icterícia visível'],['um','Cabeça e pescoço'],['dois','Tronco até umbigo'],['tres','Hipogástrio até coxas'],['quatro','Braços, antebraços e pernas'],['cinco','Mãos e pés'],['incerto','Não avaliável']] as const;
 const descricao='A inspeção visual não estima bilirrubina nem define fototerapia. Avaliar idade pós-natal em horas, fatores de risco e necessidade de medida objetiva.';
 const regras:RegraCriterio[]=[regra('alarme',1,[op('alarme','sim')],'Avaliação imediata','Sinal de alarme identificado. Priorizar avaliação clínica e medida objetiva conforme protocolo.',nhb)];
 zonas.slice(1,6).forEach(([z],i)=>regras.push(regra('precoce_'+z,2+i,[op('zona',z),{campo:'idade_h',operador:'menor',valor:24}],'Icterícia antes de 24 horas — avaliação imediata',descricao,nhb)));
 regras.push(regra('incerto',7,[op('zona','incerto')],'Extensão não avaliável',descricao,nhb),regra('alarme_incerto',8,[op('alarme','incerto')],'Sinais de alarme não avaliados',descricao,nhb));
 zonas.slice(1,6).forEach(([z,t],i)=>regras.push(regra('zona_'+z,9+i,[op('zona',z),op('alarme','nao')],'Zona '+(i+1)+' — '+t,descricao,nhb)));
 regras.push({id:'sem_ictericia',prioridade:14,modo:'todos',condicoes:[op('zona','zero'),op('alarme','nao')],resultado:{titulo:'Sem icterícia visível',interpretacao:'A ausência de icterícia à inspeção não exclui hiperbilirrubinemia; considerar avaliação objetiva conforme indicação.',sinalizacao:'normal',nhbIds:[]}});
 return {versaoEsquema:1,entradas:[{chave:'idade_h',titulo:'Idade pós-natal',tipo:'numero',minimo:0,maximo:672,inteiro:true,unidade:'horas'},{chave:'zona',titulo:'Extensão mais distal observada',tipo:'opcao',opcoes:zonas.map(([valor,titulo])=>({valor,titulo}))},tri('alarme','Sinais de doença, progressão rápida ou outro sinal de alarme?')],regras,semCorrespondencia:'Avaliação incompleta; não presumir ausência de icterícia.'};
}


function ldl(d:InstrumentoDefinicao,nhb:string[]):ConfiguracaoFormulaClinica{
 const metas=d.configuracaoGuiada?.metasLDL??METAS_LDL_PADRAO;
 const categorias=[['baixo','Baixo'],['intermediario','Intermediário'],['alto','Alto'],['muito_alto','Muito alto'],['extremo','Extremo'],['incerto','Ainda não estratificado']] as [string,string][];
 const quando={campo:'risco_cv',valores:categorias.filter(([k])=>k!=='incerto').map(([k])=>k)};
 return {versaoEsquema:1,entradas:[num('ct','Colesterol total',1,1000,'mg/dL'),num('hdl','HDL',1,300,'mg/dL'),{...num('tg','Triglicerídeos',0,400,'mg/dL'),incluiMaximo:false},escolha('risco_cv','Risco cardiovascular previamente estratificado',categorias)],restricoes:[{tipo:'numero_maior_igual',maior:'ct',menor:'hdl',mensagem:'O HDL não pode exceder o colesterol total.'}],parametros:[{chave:'divisor_tg',titulo:'Divisor de triglicerídeos (Friedewald)',valor:5,unidade:''}],saidas:[
 {chave:'ldl',titulo:'LDL-C estimado',formato:'numero',unidade:'mg/dL',minimo:0,expressao:calc('subtrair',inp('ct'),inp('hdl'),calc('dividir',inp('tg'),par('divisor_tg')))},
 {chave:'meta_ldl',titulo:'Limite exclusivo da meta individual',formato:'numero',unidade:'mg/dL',minimo:1,quando,expressao:mapa('risco_cv',{...metas,incerto:0})},
 {chave:'delta_ldl',titulo:'LDL menos limite da meta',formato:'numero',unidade:'mg/dL',quando,expressao:calc('subtrair',{tipo:'valor_saida',chave:'ldl'},{tipo:'valor_saida',chave:'meta_ldl'})}
 ],interpretacoes:[
 {id:'abaixo_meta',chaveSaida:'delta_ldl',maximo:0,titulo:'LDL-C abaixo da meta absoluta',interpretacao:'Meta absoluta atingida para a categoria de risco informada. Avaliar também redução percentual a partir do LDL basal e contexto clínico. Friedewald tem limitações em LDL muito baixo e TG elevados.',sinalizacao:'normal',nhbIds:[]},
 {id:'meta_nao_atingida',chaveSaida:'delta_ldl',minimo:0,titulo:'Meta absoluta não atingida',interpretacao:'LDL na meta-limite ou acima dela. Revisar estratificação, contexto e plano de cuidado; não prescrever automaticamente.',sinalizacao:'alterado',nhbIds:nhb}
 ]};
}

/** Conversão explícita no rascunho: conserva identidade, fontes, vínculos e metadados.
 * Não altera registros publicados nem muda o motor nominal. */
export function converterComplementarNativo(d:InstrumentoDefinicao):InstrumentoDefinicao{
 if(!podeConverterComplementar(d))return d;
 const nhb=d.configuracaoGuiada!.nhbIds;
 const {configuracaoGuiada,...base}=d;
 const comum={...base,imagemApoioUrl:imagemApoio(d),ultimaRevisaoCientifica:'',proximaRevisaoCientifica:''};
 switch(d.modeloOrigemId){
 case 'guiado_evn_dor':case 'guiado_faces_dor':{
 const faces=d.modeloOrigemId==='guiado_faces_dor',notas=faces?[0,2,4,6,8,10]:Array.from({length:11},(_,i)=>i);
 const faixas:FaixaInterpretacao[]=[{id:'sem_dor',minimo:0,maximo:0,titulo:'Sem dor referida',significado:'Não houve relato de dor neste momento. Considerar capacidade de comunicação e contexto; reavaliar quando indicado.',sinalizacao:'sem_alerta',nhbIds:[]},{id:'dor_presente',minimo:1,maximo:10,titulo:'Dor referida — avaliar e reavaliar',significado:'Investigar localização, duração, características e repercussão funcional. Planejar cuidado e reavaliar a intensidade após a intervenção. A nota isolada não define classificação de risco.',sinalizacao:'atencao',nhbIds:[...nhb]}];
 return {...comum,perguntas:[{id:'intensidade_dor',codigo:'DOR',texto:faces?'Selecione a nota da face indicada pela pessoa.':'Qual a intensidade da sua dor, de 0 a 10?',obrigatoria:true,alternativas:notas.map(v=>({id:'dor_'+v,texto:v===0?'0 — sem dor':v===10?'10 — dor máxima':String(v),pontos:v}))}],faixas};
 }
 case 'guiado_mowlem':return {...comum,configuracaoClassificador:mowlem(nhb)};
 case 'guiado_scq':return {...comum,configuracaoFormula:scq(nhb)};
 case 'guiado_cockcroft_gault':return {...comum,configuracaoFormula:renal(false,nhb)};
 case 'guiado_ckd_epi_2021':return {...comum,configuracaoFormula:renal(true,nhb)};
 case 'guiado_itb':return {...comum,configuracaoFormula:itb(nhb)};
 case 'guiado_kramer':return {...comum,configuracaoClassificador:kramer(nhb)};
 case 'guiado_ldl_friedewald':return {...comum,instrucoes:'CT, HDL e TG em mg/dL. Friedewald não aplicável com TG ≥400 mg/dL. Informe o risco cardiovascular previamente estratificado; se desconhecido, apenas LDL será calculado, sem atribuir meta. Revise metas por risco conforme SBC 2025; a redução percentual do LDL basal e o contexto são avaliados separadamente. A diretriz prefere Martin/Hopkins.',configuracaoFormula:ldl(d,nhb)};
 default:return d;
 }
}
