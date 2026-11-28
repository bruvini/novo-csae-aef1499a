import {z} from 'zod';
export type ValorCriterio = boolean | string | number;
export type CampoCriterio = {grupo?:string} & (
 | {chave:string;titulo:string;tipo:'booleano'}
 | {chave:string;titulo:string;tipo:'numero';unidade:string;minimo:number;maximo:number;inteiro:boolean}
 | {chave:string;titulo:string;tipo:'opcao';opcoes:{valor:string;titulo:string}[]});
export type OperadorCriterio='igual'|'diferente'|'maior'|'maior_ou_igual'|'menor'|'menor_ou_igual';
export type CondicaoCriterio={campo:string;operador:OperadorCriterio;valor:ValorCriterio};
export type ResultadoCriterio={titulo:string;interpretacao:string;sinalizacao:'normal'|'alterado'|'atencao';nhbIds:string[]};
export type RegraCriterio={id:string;modo:'todos'|'algum';prioridade:number;condicoes:CondicaoCriterio[];resultado:ResultadoCriterio};
export type ConfiguracaoClassificador={versaoEsquema:1;entradas:CampoCriterio[];regras:RegraCriterio[];semCorrespondencia:string;politicaResultados?:'prioridade'|'todos';permitirParcial?:boolean};
const chave=z.string().regex(/^[a-z][a-z0-9_]{0,49}$/);
const texto=z.string().trim().min(1).max(1500);
const num=z.number().finite();
const campo=z.discriminatedUnion('tipo',[
 z.object({chave,titulo:texto,grupo:z.string().trim().min(1).max(150).optional(),tipo:z.literal('booleano')}).strict(),
 z.object({chave,titulo:texto,grupo:z.string().trim().min(1).max(150).optional(),tipo:z.literal('numero'),unidade:z.string().max(40),minimo:num,maximo:num,inteiro:z.boolean()}).strict(),
 z.object({chave,titulo:texto,grupo:z.string().trim().min(1).max(150).optional(),tipo:z.literal('opcao'),opcoes:z.array(z.object({valor:chave,titulo:texto}).strict()).min(2).max(20)}).strict()
]);
const condicao=z.object({campo:chave,operador:z.enum(['igual','diferente','maior','maior_ou_igual','menor','menor_ou_igual']),valor:z.union([num,z.boolean(),chave])}).strict();
const resultado=z.object({titulo:texto,interpretacao:texto,sinalizacao:z.enum(['normal','alterado','atencao']),nhbIds:z.array(z.string().min(1).max(128)).max(30)}).strict();
const esquema=z.object({versaoEsquema:z.literal(1),entradas:z.array(campo).min(1).max(120),regras:z.array(z.object({id:chave,modo:z.enum(['todos','algum']),prioridade:z.number().int().min(1).max(1000),condicoes:z.array(condicao).min(1).max(20),resultado}).strict()).min(1).max(120),semCorrespondencia:texto,politicaResultados:z.enum(['prioridade','todos']).optional(),permitirParcial:z.boolean().optional()}).strict();
const unicos=(a:unknown[])=>new Set(a).size===a.length;
export const configClassificadorVazia=():ConfiguracaoClassificador=>({versaoEsquema:1,entradas:[],regras:[],semCorrespondencia:'Nenhuma regra corresponde. Reavalie os achados; não presumir normalidade.'});
function valorValido(c:CampoCriterio,v:unknown):v is ValorCriterio {
 if(c.tipo==='booleano')return typeof v==='boolean';
 if(c.tipo==='opcao')return typeof v==='string'&&c.opcoes.some(o=>o.valor===v);
 return typeof v==='number'&&Number.isFinite(v)&&v>=c.minimo&&v<=c.maximo&&(!c.inteiro||Number.isInteger(v));
}
export function validarClassificador(c:unknown):string[]{
 const p=esquema.safeParse(c);if(!p.success)return p.error.issues.map(i=>'Revise '+i.path.join('.')+': '+i.message);
 const d=p.data as ConfiguracaoClassificador;const erros:string[]=[];
 if(d.permitirParcial&&d.politicaResultados!=='todos')erros.push('Avaliação parcial exige exibição de todos os resultados.');
 if(d.politicaResultados!=='todos'&&(d.entradas.length>20||d.regras.length>30))erros.push('Modo de classificação por prioridade aceita até 20 campos e 30 regras.');
 if(!unicos(d.entradas.map(e=>e.chave)))erros.push('Campos com identificadores duplicados.');
 if(!unicos(d.regras.map(r=>r.id))||!unicos(d.regras.map(r=>r.prioridade)))erros.push('Identificadores ou prioridades duplicados.');
 for(const e of d.entradas){
  if(e.tipo==='numero'&&(e.minimo>e.maximo||(e.inteiro&&(!Number.isInteger(e.minimo)||!Number.isInteger(e.maximo)))))erros.push('Limites inválidos: '+e.titulo);
  if(e.tipo==='opcao'&&(!unicos(e.opcoes.map(o=>o.valor))||!unicos(e.opcoes.map(o=>o.titulo.trim().toLocaleLowerCase('pt-BR')))))erros.push('Opções duplicadas: '+e.titulo);
 }
 for(const r of d.regras){
  if(!unicos(r.resultado.nhbIds))erros.push('NHBs duplicadas: '+r.resultado.titulo);
  for(const k of r.condicoes){const e=d.entradas.find(e=>e.chave===k.campo);
   if(!e||!valorValido(e,k.valor)||(e.tipo!=='numero'&&!['igual','diferente'].includes(k.operador)))erros.push('Condição incompatível: '+r.resultado.titulo+'/'+k.campo);
  }
  if(!unicos(r.condicoes.map(k=>JSON.stringify(k))))erros.push('Condições repetidas: '+r.resultado.titulo);
 }
 return [...new Set(erros)];
}
function corresponde(c:CondicaoCriterio,v:ValorCriterio):boolean{
 if(c.operador==='igual')return v===c.valor;
 if(c.operador==='diferente')return v!==c.valor;
 if(typeof v!=='number'||typeof c.valor!=='number')return false;
 switch(c.operador){case 'maior':return v>c.valor;case 'maior_ou_igual':return v>=c.valor;case 'menor':return v<c.valor;case 'menor_ou_igual':return v<=c.valor;default:return false;}
}
export type RetornoClassificador={estado:'classificado';resultado:ResultadoCriterio;regraId:string;regrasCorrespondentes:string[];resultadosCorrespondentes?:{regraId:string;resultado:ResultadoCriterio}[];pendencias?:string[]}|{estado:'sem_classificacao'|'entrada_invalida'|'configuracao_invalida';motivo:string};
export function executarClassificador(config:unknown,respostas:Record<string,unknown>):RetornoClassificador{
 if(validarClassificador(config).length)return {estado:'configuracao_invalida',motivo:'Revise a configuração do instrumento.'};
 const c=config as ConfiguracaoClassificador;
 // Sem coerção de tipos e sem inferir ausência de sinal a partir de campo em branco.
 const valores:Record<string,ValorCriterio>=Object.create(null),pendencias:string[]=[];
 for(const e of c.entradas){const v=respostas[e.chave];
  if(!Object.prototype.hasOwnProperty.call(respostas,e.chave)||!valorValido(e,v)){
   if(!c.permitirParcial)return {estado:'entrada_invalida',motivo:'Informe um valor válido para '+e.titulo+'.'};
   pendencias.push(e.titulo);continue;
  }
  if(c.permitirParcial&&v==='incerto')pendencias.push(e.titulo);
  valores[e.chave]=v;
 }
 const casa=(k:CondicaoCriterio)=>Object.prototype.hasOwnProperty.call(valores,k.campo)&&corresponde(k,valores[k.campo]);
 const encontrados=c.regras.filter(r=>(!pendencias.length||r.resultado.sinalizacao!=='normal')&&(r.modo==='todos'?r.condicoes.every(casa):r.condicoes.some(casa))).sort((a,b)=>a.prioridade-b.prioridade);
 if(!encontrados.length)return {estado:'sem_classificacao',motivo:(pendencias.length?'Avaliação incompleta ('+pendencias.length+' campo(s) pendente(s)); não conclua normalidade. ':'')+c.semCorrespondencia};
 return {estado:'classificado',resultado:encontrados[0].resultado,regraId:encontrados[0].id,regrasCorrespondentes:encontrados.map(r=>r.id),...(c.politicaResultados==='todos'?{resultadosCorrespondentes:encontrados.map(r=>({regraId:r.id,resultado:r.resultado})),pendencias}: {})};
}
export function nhbsClassificador(config:ConfiguracaoClassificador|undefined):string[]{
 return config&&Array.isArray(config.regras)?[...new Set(config.regras.flatMap(r=>r.resultado?.nhbIds??[]))]:[];
}
