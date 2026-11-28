import {z} from 'zod';
import {idadeNaAvaliacao} from './idadeClinica';
import type {ResultadoCriterio} from './classificador';
export type DimensaoTabela={chave:string;titulo:string;opcoes:{valor:string;titulo:string}[]};
export type FaixaTabela={id:string;minimo:number|null;maximo:number|null;incluiMinimo:boolean;incluiMaximo:boolean;resultado:ResultadoCriterio};
export type LinhaTabela={id:string;chaves:Record<string,string>;referencia:string;media:number|null;faixas:FaixaTabela[]};
export type VinculoIdade={dimensao:string;faixas:{opcao:string;minimoMeses:number;maximoMesesExclusivo:number}[]};
export type ConfiguracaoTabela={versaoEsquema:1;idadeAutomatica?:VinculoIdade;dimensoes:DimensaoTabela[];medida:{titulo:string;unidade:string;casasDecimais:number;minimo:number;maximo:number};linhas:LinhaTabela[];semCorrespondencia:string};
const chave=z.string().regex(/^[a-z][a-z0-9_]{0,49}$/);
const texto=z.string().trim().min(1).max(1500);
const numero=z.number().finite();
const resultado=z.object({titulo:texto,interpretacao:texto,sinalizacao:z.enum(['normal','alterado','atencao']),nhbIds:z.array(z.string().min(1).max(128)).max(30)}).strict();
const faixa=z.object({id:chave,minimo:numero.nullable(),maximo:numero.nullable(),incluiMinimo:z.boolean(),incluiMaximo:z.boolean(),resultado}).strict();
const esquema=z.object({versaoEsquema:z.literal(1),idadeAutomatica:z.object({dimensao:chave,faixas:z.array(z.object({opcao:chave,minimoMeses:z.number().int().min(0).max(1800),maximoMesesExclusivo:z.number().int().min(1).max(1801)}).strict()).min(1).max(30)}).strict().optional(),dimensoes:z.array(z.object({chave,titulo:texto,opcoes:z.array(z.object({valor:chave,titulo:texto}).strict()).min(2).max(30)}).strict()).min(1).max(5),medida:z.object({titulo:texto,unidade:z.string().trim().min(1).max(40),casasDecimais:z.number().int().min(0).max(3),minimo:numero,maximo:numero}).strict(),linhas:z.array(z.object({id:chave,chaves:z.record(chave,chave),referencia:texto,media:numero.nullable(),faixas:z.array(faixa).min(1).max(12)}).strict()).min(1).max(40),semCorrespondencia:texto}).strict();
const unicos=(a:unknown[])=>new Set(a).size===a.length;
const precisao=(v:number,d:number)=>Number.isFinite(v)&&Math.abs(v*10**d-Math.round(v*10**d))<1e-7;
export const tabelaVazia=():ConfiguracaoTabela=>({versaoEsquema:1,dimensoes:[],medida:{titulo:'',unidade:'',casasDecimais:0,minimo:0,maximo:300},linhas:[],semCorrespondencia:'Não há referência aplicável à combinação ou ao valor informado. Não presumir normalidade.'});
export function faixaTabelaTexto(f:FaixaTabela,unidade=''):string{
 const n=(x:number)=>x.toLocaleString('pt-BR',{maximumFractionDigits:3});
 return [f.minimo===null?'':(f.incluiMinimo?'≥ ':'> ')+n(f.minimo),f.maximo===null?'':(f.incluiMaximo?'≤ ':'< ')+n(f.maximo)].filter(Boolean).join(' e ')+(unidade?' '+unidade:'');
}
export function validarTabela(c:unknown):string[]{
 const p=esquema.safeParse(c);if(!p.success)return p.error.issues.map(i=>'Revise '+i.path.join('.')+': '+i.message);
 const d=p.data as ConfiguracaoTabela,erros:string[]=[];
 const m=d.medida;
 if(m.minimo>=m.maximo||!precisao(m.minimo,m.casasDecimais)||!precisao(m.maximo,m.casasDecimais))erros.push('Domínio ou precisão da medida inválidos.');
 if(!unicos(d.dimensoes.map(x=>x.chave)))erros.push('Contextos duplicados.');
 for(const x of d.dimensoes)if(!unicos(x.opcoes.map(o=>o.valor))||!unicos(x.opcoes.map(o=>o.titulo.trim().toLowerCase())))erros.push('Opções duplicadas: '+x.titulo);
 if(d.idadeAutomatica){const v=d.idadeAutomatica,dim=d.dimensoes.find(x=>x.chave===v.dimensao);if(!dim||!unicos(v.faixas.map(x=>x.opcao)))erros.push('Vínculo de idade inválido.');for(const [i,x] of v.faixas.entries()){if(!dim?.opcoes.some(o=>o.valor===x.opcao)||x.minimoMeses>=x.maximoMesesExclusivo)erros.push('Faixa etária inválida.');if(v.faixas.slice(i+1).some(y=>x.minimoMeses<y.maximoMesesExclusivo&&y.minimoMeses<x.maximoMesesExclusivo))erros.push('Faixas etárias sobrepostas.');}}
 if(!unicos(d.linhas.map(x=>x.id)))erros.push('Identificadores de linha duplicados.');
 const combinacoes=new Set<string>();
 for(const [i,l] of d.linhas.entries()){
  const nome='Linha '+(i+1);
  if(Object.keys(l.chaves).length!==d.dimensoes.length||d.dimensoes.some(x=>!Object.prototype.hasOwnProperty.call(l.chaves,x.chave)||!x.opcoes.some(o=>o.valor===l.chaves[x.chave])))erros.push(nome+': selecione uma opção válida para cada contexto.');
  const k=JSON.stringify(d.dimensoes.map(x=>l.chaves[x.chave]));if(combinacoes.has(k))erros.push(nome+': combinação de contextos duplicada.');combinacoes.add(k);
  if(l.media!==null&&(l.media<m.minimo||l.media>m.maximo||!precisao(l.media,m.casasDecimais)))erros.push(nome+': média de referência inválida.');
  if(!unicos(l.faixas.map(f=>f.id)))erros.push(nome+': faixas duplicadas.');
  for(const f of l.faixas){
   if(f.minimo===null&&f.maximo===null)erros.push(nome+': informe pelo menos um limite.');
   for(const v of [f.minimo,f.maximo])if(v!==null&&(v<m.minimo||v>m.maximo||!precisao(v,m.casasDecimais)))erros.push(nome+': limite fora do domínio ou da precisão.');
   if(f.minimo!==null&&f.maximo!==null&&(f.minimo>f.maximo||(f.minimo===f.maximo&&!(f.incluiMinimo&&f.incluiMaximo))))erros.push(nome+': faixa vazia ou invertida.');
   if(!unicos(f.resultado.nhbIds))erros.push(nome+': NHBs duplicadas.');
  }
  for(let a=0;a<l.faixas.length;a++)for(let b=a+1;b<l.faixas.length;b++){
   const x=l.faixas[a],y=l.faixas[b];
   const antes=(u:FaixaTabela,v:FaixaTabela)=>u.maximo!==null&&v.minimo!==null&&(u.maximo<v.minimo||(u.maximo===v.minimo&&!(u.incluiMaximo&&v.incluiMinimo)));
   if(!antes(x,y)&&!antes(y,x))erros.push(nome+': faixas sobrepostas.');
  }
 }
 return [...new Set(erros)];
}
export type RetornoTabela={estado:'classificado';linha:LinhaTabela;faixa:FaixaTabela;valor:number}|{estado:'entrada_invalida'|'configuracao_invalida'|'sem_classificacao';motivo:string;linha?:LinhaTabela};
export function consultarTabela(config:unknown,contexto:Record<string,unknown>,valor:unknown):RetornoTabela{
 if(validarTabela(config).length)return {estado:'configuracao_invalida',motivo:'Revise a definição da tabela.'};
 const c=config as ConfiguracaoTabela,m=c.medida;
 if(typeof valor!=='number'||!precisao(valor,m.casasDecimais)||valor<m.minimo||valor>m.maximo)return {estado:'entrada_invalida',motivo:'Informe medida válida em '+m.unidade+' com até '+m.casasDecimais+' casa(s) decimal(is), sem arredondar.'};
 for(const d of c.dimensoes)if(!Object.prototype.hasOwnProperty.call(contexto,d.chave)||!d.opcoes.some(o=>o.valor===contexto[d.chave]))return {estado:'entrada_invalida',motivo:'Selecione '+d.titulo+'.'};
 const ls=c.linhas.filter(l=>c.dimensoes.every(d=>l.chaves[d.chave]===contexto[d.chave]));
 if(ls.length!==1)return {estado:'sem_classificacao',motivo:c.semCorrespondencia};
 const l=ls[0],fs=l.faixas.filter(f=>(f.minimo===null||(f.incluiMinimo?valor>=f.minimo:valor>f.minimo))&&(f.maximo===null||(f.incluiMaximo?valor<=f.maximo:valor<f.maximo)));
 if(fs.length!==1)return {estado:'sem_classificacao',motivo:c.semCorrespondencia,linha:l};
 return {estado:'classificado',linha:l,faixa:fs[0],valor};
}
export function nhbsTabela(c:ConfiguracaoTabela|undefined):string[]{return c&&Array.isArray(c.linhas)?[...new Set(c.linhas.flatMap(l=>(l.faixas??[]).flatMap(f=>f.resultado?.nhbIds??[])))]:[];}

/** Recebe DN e data do atendimento já autorizadas pelo futuro PE; nunca busca paciente. */
export function contextoPorNascimento(c:ConfiguracaoTabela,nascimento:string,avaliacao:string):{idade:ReturnType<typeof idadeNaAvaliacao>;opcao:string|null}{
 const idade=idadeNaAvaliacao(nascimento,avaliacao);if(!idade||!c.idadeAutomatica||validarTabela(c).length)return {idade,opcao:null};
 const fs=c.idadeAutomatica.faixas.filter(f=>idade.mesesCompletos>=f.minimoMeses&&idade.mesesCompletos<f.maximoMesesExclusivo);
 return {idade,opcao:fs.length===1?fs[0].opcao:null};
}
