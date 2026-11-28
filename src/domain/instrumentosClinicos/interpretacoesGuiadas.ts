import {z} from 'zod';
export type FaixaResultadoGuiado={id:string;saida:string;minimo?:number;maximo?:number;incluiMinimo:boolean;incluiMaximo:boolean;titulo:string;interpretacao:string;sinalizacao:'normal'|'atencao'|'alterado';nhbIds:string[]};
export type RotuloEntradaGuiada={id:string;titulo:string;ajuda?:string};
export type SaidaNumericaGuiada={rotulo:string;valor:string;numerico?:number};
const saidas:Record<string,string[]>={
 guiado_framingham_atpiii:['Pontos'],guiado_hearts_externo:['Risco em 10 anos'],guiado_prevent_externo:['DCV total em 10 anos','ASCVD em 10 anos'],guiado_ldl_friedewald:['LDL-C','Diferença LDL − limite'],guiado_cockcroft_gault:['ClCr'],guiado_ckd_epi_2021:['TFGe'],guiado_evn_dor:['Nota'],guiado_faces_dor:['Nota'],guiado_glasgow_adulto:['GCS','GCS-P'],guiado_glasgow_pediatrico:['GCS','GCS-P'],guiado_push:['Área bruta','Total'],guiado_itb:['Direito','Esquerdo'],guiado_scq:['Total']
};
export function saidasGuiadas(metodo:string,versao:number){return (['guiado_hearts_externo','guiado_prevent_externo'].includes(metodo)&&versao===1)?[]:saidas[metodo]??[];}
export const esquemaFaixaGuiada=z.object({id:z.string().min(1).max(100),saida:z.string().min(1).max(100),minimo:z.number().finite().optional(),maximo:z.number().finite().optional(),incluiMinimo:z.boolean(),incluiMaximo:z.boolean(),titulo:z.string().trim().min(1).max(180),interpretacao:z.string().trim().min(1).max(1500),sinalizacao:z.enum(['normal','atencao','alterado']),nhbIds:z.array(z.string().min(1).max(128)).max(20)}).strict();
export const esquemaRotuloGuiado=z.object({id:z.string().min(1).max(50),titulo:z.string().trim().min(1).max(180),ajuda:z.string().max(2500).optional()}).strict();
export function validarFaixasGuiadas(faixas:FaixaResultadoGuiado[],saidas:string[]):string[]{
 const erros:string[]=[];const ids=new Set<string>();
 for(const f of faixas){
  if(!saidas.includes(f.saida)||ids.has(f.id))erros.push('Saída desconhecida ou identificador de faixa duplicado.');ids.add(f.id);
  if(f.minimo!==undefined&&f.maximo!==undefined&&(f.minimo>f.maximo||f.minimo===f.maximo&&!(f.incluiMinimo&&f.incluiMaximo)))erros.push('Faixa com limites invertidos ou vazia.');
  if(f.nhbIds.length!==new Set(f.nhbIds).size||f.sinalizacao==='normal'&&f.nhbIds.length)erros.push('Revise NHBs da faixa de interpretação.');
 }
 for(let i=0;i<faixas.length;i++)for(let j=i+1;j<faixas.length;j++){
  const a=faixas[i],b=faixas[j];if(a.saida!==b.saida)continue;
  const antes=(x:FaixaResultadoGuiado,y:FaixaResultadoGuiado)=>x.maximo!==undefined&&y.minimo!==undefined&&(x.maximo<y.minimo||x.maximo===y.minimo&&!(x.incluiMaximo&&y.incluiMinimo));
  if(!antes(a,b)&&!antes(b,a))erros.push('Faixas sobrepostas para '+a.saida+'.');
 }
 return [...new Set(erros)];
}
export function encontrarInterpretacoesGuiadas(valores:SaidaNumericaGuiada[],faixas:FaixaResultadoGuiado[]):{saida:string;valor:number;faixa:FaixaResultadoGuiado}[]{
 return valores.flatMap(v=>{
  if(typeof v.numerico!=='number'||!Number.isFinite(v.numerico))return [];
  const n=v.numerico;
  const f=faixas.find(f=>f.saida===v.rotulo&&(f.minimo===undefined||n>f.minimo||n===f.minimo&&f.incluiMinimo)&&(f.maximo===undefined||n<f.maximo||n===f.maximo&&f.incluiMaximo));
  return f?[{saida:v.rotulo,valor:n,faixa:f}]:[];
 });
}
