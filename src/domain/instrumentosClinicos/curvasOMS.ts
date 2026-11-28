import {z} from 'zod';
import {idadeNaAvaliacao} from './idadeClinica';
import peso from './who/peso_idade.json';
import altura from './who/estatura_idade.json';
import imc from './who/imc_idade.json';
import pc from './who/pc_idade.json';
import wfl from './who/peso_comprimento.json';
import wfh from './who/peso_altura.json';
export const REFERENCIA_OMS='oms2006_anthro_b776d8a';
export const INDICADORES_OMS=[
 {id:'peso_idade',titulo:'Peso para idade',unidade:'kg'},
 {id:'estatura_idade',titulo:'Comprimento / estatura para idade',unidade:'cm'},
 {id:'imc_idade',titulo:'IMC para idade',unidade:'kg/m²'},
 {id:'pc_idade',titulo:'Perímetro cefálico para idade',unidade:'cm'},
 {id:'peso_comprimento_altura',titulo:'Peso para comprimento / estatura',unidade:'kg'}
] as const;
export type IndicadorOMS=typeof INDICADORES_OMS[number]['id'];
export type ConfiguracaoCurva={versaoEsquema:1;referencia:typeof REFERENCIA_OMS;indicador:IndicadorOMS;nhbIds:string[]};
export type EntradaCurva={nascimento:string;avaliacao:string;sexo:'masculino'|'feminino';nascidoTermo:boolean;edema?:boolean;peso?:number;estatura?:number;postura?:'deitado'|'em_pe';perimetro?:number};
type Dataset={min:number;max:number;mul:number;sexos:number[][][]};
type LMS=[number,number,number];
const datasets:Record<string,Dataset>={peso_idade:peso,estatura_idade:altura,imc_idade:imc,pc_idade:pc,peso_comprimento:wfl,peso_altura:wfh};
const schema=z.object({versaoEsquema:z.literal(1),referencia:z.literal(REFERENCIA_OMS),indicador:z.enum(['peso_idade','estatura_idade','imc_idade','pc_idade','peso_comprimento_altura']),nhbIds:z.array(z.string().min(1).max(128)).max(30)}).strict();
export function validarCurva(c:unknown):string[]{const p=schema.safeParse(c);if(!p.success)return ['Selecione uma referência OMS oficial e um indicador válido.'];return new Set(p.data.nhbIds).size===p.data.nhbIds.length?[]:['NHBs duplicadas.'];}
export function nhbsCurva(c:ConfiguracaoCurva|undefined){return Array.isArray(c?.nhbIds)?c.nhbIds:[];}
const finitePos=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>0;
function parametro(id:string,sexo:EntradaCurva['sexo'],key:number):LMS|null{
 const d=datasets[id];if(!d)return null;const k=Math.round(key*d.mul);
 if(k<d.min||k>d.max||Math.abs(key*d.mul-k)>1e-6)return null;
 const lms=d.sexos[sexo==='masculino'?0:1][k-d.min];return lms?.length===3?lms as LMS:null;
}
export function valorEmZ([l,m,s]:LMS,z:number):number{
 if(l===0)return m*Math.exp(s*z);const b=1+l*s*z;return b>0?m*b**(1/l):NaN;
}
export function escoreLMS(y:number,lms:LMS,ajustar:boolean):number{
 const [l,m,s]=lms;if(!finitePos(y)||!finitePos(m)||!finitePos(s)||!Number.isFinite(l))return NaN;
 let z=l===0?Math.log(y/m)/s:Math.expm1(l*Math.log(y/m))/(l*s);
 if(ajustar&&z>3){const v3=valorEmZ(lms,3),v2=valorEmZ(lms,2);z=3+(y-v3)/(v3-v2);}
 if(ajustar&&z< -3){const v3=valorEmZ(lms,-3),v2=valorEmZ(lms,-2);z=-3+(y-v3)/(v2-v3);}
 return z;
}
function percentil(z:number):number{
 const x=Math.abs(z),t=1/(1+0.2316419*x),p=1-Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return 100*(z>=0?p:1-p);
}
function interpretar(i:IndicadorOMS,z:number):{titulo:string;alterado:boolean}{
 if(i==='pc_idade')return z< -2?{titulo:'PC abaixo de −2 z',alterado:true}:z>2?{titulo:'PC acima de +2 z',alterado:true}:{titulo:'PC na faixa −2 a +2 z',alterado:false};
 if(i==='estatura_idade')return z< -3?{titulo:'Muito baixa estatura para idade',alterado:true}:z< -2?{titulo:'Baixa estatura para idade',alterado:true}:{titulo:'Estatura adequada para idade (SISVAN)',alterado:false};
 if(i==='peso_idade')return z< -3?{titulo:'Muito baixo peso para idade',alterado:true}:z< -2?{titulo:'Baixo peso para idade',alterado:true}:z>2?{titulo:'Peso elevado para idade',alterado:true}:{titulo:'Peso adequado para idade',alterado:false};
 return z< -3?{titulo:'Magreza acentuada',alterado:true}:z< -2?{titulo:'Magreza',alterado:true}:z<=1?{titulo:'Eutrofia',alterado:false}:z<=2?{titulo:'Risco de sobrepeso',alterado:true}:z<=3?{titulo:'Sobrepeso',alterado:true}:{titulo:'Obesidade',alterado:true};
}
export type ResultadoCurva={estado:'calculado';idadeDias:number;idadeMeses:number;z:number;percentil:number;valor:number;unidade:string;chave:number;dataset:string;ajusteCm:number;titulo:string;alterado:boolean;nhbIds:string[];aviso:string}|{estado:'invalido'|'sem_referencia'|'revisar_medida';motivo:string;z?:number};
export function calcularCurva(c:unknown,e:EntradaCurva):ResultadoCurva{
 if(validarCurva(c).length)return {estado:'invalido',motivo:'Configuração inválida.'};
 const cfg=c as ConfiguracaoCurva,i=cfg.indicador,idade=idadeNaAvaliacao(e.nascimento,e.avaliacao);
 if(!idade||!['masculino','feminino'].includes(e.sexo)||e.nascidoTermo!==true)return {estado:'invalido',motivo:'Informe datas, sexo de referência e nascimento a termo. Prematuros/idade corrigida requerem outro protocolo.'};
 if(idade.dias>1826||idade.mesesCompletos>=60||i==='pc_idade'&&idade.mesesCompletos>=24)return {estado:'sem_referencia',motivo:'Idade fora da população desta referência (PC: menores de 2 anos; demais: menores de 5 anos).'};
 const usaPeso=['peso_idade','imc_idade','peso_comprimento_altura'].includes(i),usaEstatura=['estatura_idade','imc_idade','peso_comprimento_altura'].includes(i);
 if(usaPeso&&(!finitePos(e.peso)||e.edema!==false))return {estado:'invalido',motivo:'Informe peso válido e confirme ausência de edema bilateral; peso/IMC com edema não é interpretável por esta referência.'};
 if(usaEstatura&&(!finitePos(e.estatura)||!['deitado','em_pe'].includes(e.postura)))return {estado:'invalido',motivo:'Informe comprimento/estatura em cm e posição de aferição.'};
 if(i==='pc_idade'&&!finitePos(e.perimetro))return {estado:'invalido',motivo:'Informe perímetro cefálico em cm.'};
 const ajusteCm=usaEstatura?(idade.dias<731&&e.postura==='em_pe'?0.7:idade.dias>=731&&e.postura==='deitado'?-0.7:0):0;
 const estatura=usaEstatura?e.estatura!+ajusteCm:0;
 let dataset:string=i,key=idade.dias,valor=i==='peso_idade'?e.peso!:i==='estatura_idade'?estatura:i==='pc_idade'?e.perimetro!:i==='imc_idade'?e.peso!/(estatura/100)**2:e.peso!;
 if(i==='peso_comprimento_altura'){dataset=idade.dias<731?'peso_comprimento':'peso_altura';if(Math.abs(estatura*10-Math.round(estatura*10))>1e-6)return {estado:'invalido',motivo:'Informe comprimento/estatura com precisão de 0,1 cm.'};key=Math.round(estatura*10)/10;}
 const lms=parametro(dataset,e.sexo,key);if(!lms)return {estado:'sem_referencia',motivo:'Não existe linha normativa exata; não extrapolar.'};
 const z=escoreLMS(valor,lms,usaPeso);if(!Number.isFinite(z))return {estado:'revisar_medida',motivo:'Medida incompatível com cálculo.'};
 const min=i==='peso_idade'||i==='estatura_idade'?-6:-5,max=i==='estatura_idade'?6:5;
 if(z<min||z>max)return {estado:'revisar_medida',motivo:'Escore fora dos limites de plausibilidade do WHO Anthro. Conferir medida, datas e contexto antes de interpretar.',z};
 const classe=interpretar(i,z),meta=INDICADORES_OMS.find(x=>x.id===i)!;
 return {estado:'calculado',idadeDias:idade.dias,idadeMeses:idade.mesesCompletos,z,percentil:percentil(z),valor,unidade:meta.unidade,chave:key,dataset,ajusteCm,titulo:classe.titulo,alterado:classe.alterado,nhbIds:classe.alterado?cfg.nhbIds:[],aviso:'Classificação pontual; trajetória de crescimento e avaliação clínica permanecem necessárias. Percentil aproximado; classificação pelo z não arredondado.'};
}
export function serieCurva(dataset:string,sexo:EntradaCurva['sexo'],atePc=false){
 const d=datasets[dataset];if(!d)return [];
 const max=atePc?Math.min(d.max,730):d.max,passo=Math.max(1,Math.floor((max-d.min)/120));
 const keys=Array.from({length:Math.floor((max-d.min)/passo)+1},(_,i)=>d.min+i*passo);if(keys[keys.length-1]!==max)keys.push(max);
 return keys.map(k=>{const x=k/d.mul,lms=parametro(dataset,sexo,x)!;return {x,valores:[-3,-2,-1,0,1,2,3].map(z=>valorEmZ(lms,z))};});
}
