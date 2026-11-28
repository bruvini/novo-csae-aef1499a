import { z } from 'zod';

const chave = z.string().regex(/^[a-z][a-z0-9_]{0,49}$/);
const texto = z.string().trim().min(1).max(1500);
const numero = z.number().finite();
const valor = z.union([numero,z.string().min(1).max(120),z.boolean()]);
const campo = z.discriminatedUnion('tipo',[
  z.object({chave,titulo:texto,tipo:z.literal('numero'),unidade:z.string().max(40),minimo:numero,maximo:numero}).strict(),
  z.object({chave,titulo:texto,tipo:z.literal('opcao'),opcoes:z.array(z.object({valor:chave,titulo:texto}).strict()).min(2).max(30)}).strict(),
  z.object({chave,titulo:texto,tipo:z.literal('booleano')}).strict()
]);
const condicao = z.object({campo:chave,operador:z.enum(['igual','diferente','maior','maior_ou_igual','menor','menor_ou_igual']),valor}).strict();
const resultado = z.object({titulo:texto,interpretacao:texto,sinalizacao:z.enum(['normal','alterado','atencao']),nhbIds:z.array(z.string().min(1).max(128)).max(30)}).strict();
const regra = z.object({id:chave,modo:z.enum(['todos','algum']),condicoes:z.array(condicao).min(1).max(20),prioridade:z.number().int().min(1).max(1000),resultado}).strict();
const linha = z.object({id:chave,condicoes:z.array(condicao).min(1).max(20),resultado}).strict();
const lms = z.object({sexo:z.enum(['feminino','masculino']),idadeDias:z.number().int().min(0).max(7305),l:numero,m:numero.positive(),s:numero.positive()}).strict();
const fonte = z.object({titulo:texto,versao:texto,url:z.string().url().refine(u=>u.startsWith('https://'))}).strict();
export const esquemaMotorAvancado = z.discriminatedUnion('tipoMotor',[
  z.object({versaoEsquema:z.literal(1),tipoMotor:z.literal('classificador_criterios'),entradas:z.array(campo).min(1).max(20),regras:z.array(regra).min(1).max(40)}).strict(),
  z.object({versaoEsquema:z.literal(1),tipoMotor:z.literal('tabela_referencia'),entradas:z.array(campo).min(1).max(20),linhas:z.array(linha).min(1).max(100)}).strict(),
  z.object({versaoEsquema:z.literal(1),tipoMotor:z.literal('curva_percentil'),indicador:z.enum(['peso_idade','estatura_idade','imc_idade']),unidade:z.enum(['kg','cm','kg/m²']),referencia:fonte,metodo:z.literal('lms_central_sem_extrapolacao'),linhas:z.array(lms).min(1).max(20000)}).strict()
]);
export type MotorAvancado = z.infer<typeof esquemaMotorAvancado>;
type Campo = z.infer<typeof campo>;
type Condicao = z.infer<typeof condicao>;
type Resultado = z.infer<typeof resultado>;
type Resposta = z.infer<typeof valor>;
export type RetornoMotorAvancado =
  | {estado:'classificado';resultado:Resultado;regraId:string}
  | {estado:'calculado';escoreZ:number;percentil:number;referencia:{titulo:string;versao:string;url:string}}
  | {estado:'sem_classificacao'|'entrada_invalida'|'configuracao_invalida';motivo:string};

const falha = (estado:'sem_classificacao'|'entrada_invalida'|'configuracao_invalida',motivo:string):RetornoMotorAvancado=>({estado,motivo});
const unicos = (itens:string[]) => new Set(itens).size === itens.length;
function valorCampo(c:Campo,v:unknown):v is Resposta {
  if(c.tipo==='numero') return typeof v==='number' && Number.isFinite(v) && v>=c.minimo && v<=c.maximo;
  if(c.tipo==='booleano') return typeof v==='boolean';
  return typeof v==='string' && c.opcoes.some(o=>o.valor===v);
}
export function validarMotorAvancado(config:unknown):string[] {
  const p=esquemaMotorAvancado.safeParse(config);
  if(!p.success) return p.error.issues.map(i=>i.path.join('.')+': '+i.message);
  const c=p.data;
  const erros:string[]=[];
  if(c.tipoMotor==='curva_percentil'){
    if(!unicos(c.linhas.map(x=>x.sexo+':'+x.idadeDias))) erros.push('Referência contém sexo/idade duplicados.');
    const unidade = {peso_idade:'kg',estatura_idade:'cm',imc_idade:'kg/m²'}[c.indicador];
    if(c.unidade!==unidade) erros.push('Unidade incompatível com o indicador.');
    return erros;
  }
  if(!unicos(c.entradas.map(x=>x.chave))) erros.push('Campos duplicados.');
  for(const e of c.entradas){
    if(e.tipo==='numero' && e.minimo>e.maximo) erros.push('Limites invertidos: '+e.chave);
    if(e.tipo==='opcao' && !unicos(e.opcoes.map(o=>o.valor))) erros.push('Opções duplicadas: '+e.chave);
  }
  const itens=c.tipoMotor==='classificador_criterios'?c.regras:c.linhas;
  if(!unicos(itens.map(x=>x.id))) erros.push('Identificadores de regra/linha duplicados.');
  if(c.tipoMotor==='classificador_criterios' && !unicos(c.regras.map(x=>String(x.prioridade)))) erros.push('Prioridades duplicadas.');
  for(const item of itens){
    if(!unicos(item.resultado.nhbIds)) erros.push('NHBs duplicadas: '+item.id);
    for(const cond of item.condicoes){
      const e=c.entradas.find(x=>x.chave===cond.campo);
      if(!e || !valorCampo(e,cond.valor)) {erros.push('Condição incompatível: '+item.id+'/'+cond.campo);continue;}
      if(e.tipo!=='numero' && !['igual','diferente'].includes(cond.operador)) erros.push('Operador incompatível: '+item.id+'/'+cond.campo);
    }
  }
  return [...new Set(erros)];
}
function corresponde(c:Condicao,v:Resposta):boolean {
  if(c.operador==='igual') return v===c.valor;
  if(c.operador==='diferente') return v!==c.valor;
  if(typeof v!=='number'||typeof c.valor!=='number') return false;
  switch(c.operador){
    case 'maior':return v>c.valor;
    case 'maior_ou_igual':return v>=c.valor;
    case 'menor':return v<c.valor;
    case 'menor_ou_igual':return v<=c.valor;
    default:return false;
  }
}
// Aproximação da CDF normal (erro absoluto inferior a 1e-7 no domínio central).
function percentilNormal(z:number):number {
  const x=Math.abs(z);
  const t=1/(1+0.2316419*x);
  const cauda=Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
  return z===0?50:(z>0?1-cauda:cauda)*100;
}
/** LMS central apenas; não extrapola nem interpola parâmetros normativos. */
export function calcularLmsCentral(medida:number,l:number,m:number,s:number):number|null {
  if(![medida,l,m,s].every(Number.isFinite)||medida<=0||m<=0||s<=0)return null;
  const logRazao=Math.log(medida/m);
  const escore=l===0?logRazao/s:Math.expm1(l*logRazao)/(l*s);
  return Number.isFinite(escore)&&Math.abs(escore)<=3?escore:null;
}
export function executarMotorAvancado(config:unknown,respostas:Record<string,unknown>):RetornoMotorAvancado {
  if(validarMotorAvancado(config).length) return falha('configuracao_invalida','Revise a definição do instrumento.');
  const c=esquemaMotorAvancado.parse(config);
  if(c.tipoMotor==='curva_percentil'){
    const {sexo,idadeDias,medida}=respostas;
    if((sexo!=='feminino'&&sexo!=='masculino')||typeof idadeDias!=='number'||!Number.isInteger(idadeDias)||idadeDias<0||typeof medida!=='number'||!Number.isFinite(medida)||medida<=0) return falha('entrada_invalida','Informe sexo da referência, idade em dias completos e medida positiva.');
    const linha=c.linhas.find(x=>x.sexo===sexo&&x.idadeDias===idadeDias);
    if(!linha)return falha('sem_classificacao','Não existe linha exata para a idade e o sexo; não interpolar.');
    const escoreZ=calcularLmsCentral(medida,linha.l,linha.m,linha.s);
    if(escoreZ===null)return falha('sem_classificacao','Resultado fora do domínio LMS central validado (−3 a +3); requer método específico e avaliação clínica.');
    return {estado:'calculado',escoreZ,percentil:percentilNormal(escoreZ),referencia:{titulo:c.referencia.titulo,versao:c.referencia.versao,url:c.referencia.url}};
  }
  const valores:Record<string,Resposta>=Object.create(null);
  for(const e of c.entradas){
    const v=respostas[e.chave];
    if(!Object.prototype.hasOwnProperty.call(respostas,e.chave)||!valorCampo(e,v)) return falha('entrada_invalida','Campo ausente ou inválido: '+e.titulo);
    valores[e.chave]=v;
  }
  if(c.tipoMotor==='classificador_criterios'){
    const encontrados=c.regras.filter(r=>r.modo==='todos'?r.condicoes.every(k=>corresponde(k,valores[k.campo])):r.condicoes.some(k=>corresponde(k,valores[k.campo])));
    if(!encontrados.length)return falha('sem_classificacao','Nenhuma regra corresponde; não presumir normalidade.');
    const r=encontrados.sort((a,b)=>a.prioridade-b.prioridade)[0];
    return {estado:'classificado',resultado:r.resultado,regraId:r.id};
  }
  const encontrados=c.linhas.filter(r=>r.condicoes.every(k=>corresponde(k,valores[k.campo])));
  if(encontrados.length!==1)return falha('sem_classificacao',encontrados.length?'Mais de uma linha corresponde; revise a sobreposição.':'Nenhuma linha corresponde à combinação informada.');
  return {estado:'classificado',resultado:encontrados[0].resultado,regraId:encontrados[0].id};
}
