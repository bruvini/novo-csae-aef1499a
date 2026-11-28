import type {InstrumentoDefinicao,TipoInstrumentoClinico,FaixaInterpretacao} from '@/types/instrumentosClinicos';
import type {ConfiguracaoClassificador,CampoCriterio,CondicaoCriterio,RegraCriterio} from './classificador';
import type {ConfiguracaoFormulaClinica,TermoFormula} from './motores';
import {imagemApoio} from '@/utils/imagemInstrumento';
const motores:Record<string,TipoInstrumentoClinico>={guiado_evn_dor:'questionario_pontuado',guiado_faces_dor:'questionario_pontuado',guiado_mowlem:'classificador_criterios',guiado_scq:'formula_numerica'};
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
 default:return d;
 }
}
