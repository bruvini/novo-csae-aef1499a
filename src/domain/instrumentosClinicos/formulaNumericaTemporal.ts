import type { ConfiguracaoFormulaClinica, TermoFormula, FaixaReferenciaFormula, CondicaoOpcoesFormula } from './motores';

type Saida = ConfiguracaoFormulaClinica['saidas'][number];
type TipoValor = 'numero' | 'data';
type Valor = { tipo: 'numero'; valor: number } | { tipo: 'data'; valor: number };
type Resposta = { chave: string; titulo: string; formato: Saida['formato']; texto: string; valor: number | string; unidade?: string; alerta?: string; interpretacao?: FaixaReferenciaFormula };
export type ResultadoFormula = { ok: true; resultados: Resposta[]; avisos?:string[] } | { ok: false; erros: string[] };

const MS_DIA = 24 * 60 * 60 * 1000;
const CHAVE = /^[a-z][a-z0-9_]{0,39}$/;

export function dataUTC(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [ano, mes, dia] = iso.split('-').map(Number);
  if (ano < 1900 || ano > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const instante = Date.UTC(ano, mes - 1, dia);
  const date = new Date(instante);
  return date.getUTCFullYear()===ano && date.getUTCMonth()+1===mes && date.getUTCDate()===dia
    ? instante : null;
}
export function isoUTC(instante: number): string {
  return new Date(instante).toISOString().slice(0,10);
}
export function formatarDataBR(iso:string):string {
  const t = dataUTC(iso);
  if(t===null) return 'Data inválida';
  const [a,m,d] = iso.split('-');
  return `${d}/${m}/${a}`;
}
export function diasParaSemanasDias(dias: number): string {
  if (!Number.isInteger(dias) || dias < 0) throw new Error('Intervalo de dias inválido.');
  return `${Math.floor(dias/7)} semana(s) e ${dias%7} dia(s)`;
}
function referenciaValida(chave: string, config: ConfiguracaoFormulaClinica, tipo: 'data'|'numero'|'parametro'): boolean {
  return tipo==='parametro' ? config.parametros.some(p=>p.chave===chave)
    : config.entradas.some(e=>e.chave===chave && (e.tipo===tipo || (tipo==='numero' && e.tipo==='inteiro')));
}
/** Verificação estrita de AST antes de salvar ou publicar; limites contra recursão e estruturas não autorizadas. */
function validarExpressao(expr: TermoFormula, config: ConfiguracaoFormulaClinica, profundidade=0): {tipo:TipoValor;erros:string[]} {
  if(!expr || typeof expr!=='object' || profundidade>7) return {tipo:'numero',erros:['Expressão excede a complexidade permitida.']};
  const erros:string[]=[];
  if(expr.tipo==='constante') {
    if(!Number.isFinite(expr.valor) || Math.abs(expr.valor)>1_000_000) erros.push('Constante numérica inválida.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='entrada_numerica') {
    if(!referenciaValida(expr.chave,config,'numero')) erros.push('Entrada numérica não localizada.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='parametro_numerico') {
    if(!referenciaValida(expr.chave,config,'parametro')) erros.push('Parâmetro numérico não localizado.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='tabela_numerica'){
    const entrada=validarExpressao(expr.entrada,config,profundidade+1);erros.push(...entrada.erros);
    if(entrada.tipo!=='numero'||!Array.isArray(expr.faixas)||!expr.faixas.length||expr.faixas.length>40)return {tipo:'numero',erros:[...erros,'Tabela numérica inválida.']};
    const antes=(a:typeof expr.faixas[number],b:typeof expr.faixas[number])=>a.maximo!==undefined&&b.minimo!==undefined&&(a.maximo<b.minimo||a.maximo===b.minimo&&!(a.incluiMaximo===true&&b.incluiMinimo!==false));
    for(const f of expr.faixas){if(!Number.isFinite(f.valor)||Math.abs(f.valor)>1e6||f.minimo!==undefined&&!Number.isFinite(f.minimo)||f.maximo!==undefined&&!Number.isFinite(f.maximo)||f.minimo!==undefined&&f.maximo!==undefined&&(f.minimo>f.maximo||f.minimo===f.maximo&&!(f.incluiMinimo!==false&&f.incluiMaximo===true)))erros.push('Faixa da tabela numérica inválida.');}
    for(let i=0;i<expr.faixas.length;i++)for(let j=i+1;j<expr.faixas.length;j++)if(!antes(expr.faixas[i],expr.faixas[j])&&!antes(expr.faixas[j],expr.faixas[i]))erros.push('Faixas da tabela numérica sobrepostas.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='tabela_multidimensional'){
    if(!Array.isArray(expr.eixos)||expr.eixos.length<1||expr.eixos.length>8||!Array.isArray(expr.valores))return {tipo:'numero',erros:['Matriz de referência inválida.']};
    let tamanho=1;
    for(const eixo of expr.eixos){
      if(eixo.tipo==='opcao'){
        const campo=config.entradas.find(e=>e.chave===eixo.campo&&e.tipo==='opcao');
        if(!campo||!Array.isArray(eixo.opcoes)||!eixo.opcoes.length||new Set(eixo.opcoes).size!==eixo.opcoes.length||eixo.opcoes.some(o=>!campo.opcoes?.some(c=>c.valor===o)))return {tipo:'numero',erros:['Eixo categórico inválido.']};
        tamanho*=eixo.opcoes.length;
      }else if(eixo.tipo==='numero'){
        if(!Array.isArray(eixo.limites)||eixo.limites.length>40||eixo.limites.some((v,i)=>!Number.isFinite(v)||i>0&&v<=eixo.limites[i-1])||eixo.decrescente!==undefined&&typeof eixo.decrescente!=='boolean')return {tipo:'numero',erros:['Limites da matriz devem ser crescentes.']};
        const v=validarExpressao(eixo.entrada,config,profundidade+1);erros.push(...v.erros);if(v.tipo!=='numero')erros.push('Eixo exige número.');
        tamanho*=eixo.limites.length+1;
      }else return {tipo:'numero',erros:['Tipo de eixo inválido.']};
    }
    if(tamanho>10000||expr.valores.length!==tamanho||expr.valores.some(v=>!Number.isFinite(v)||Math.abs(v)>1e6))erros.push('Número de células ou valores da matriz inválidos.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='regressao_logistica'){
    if(!Array.isArray(expr.termos)||!expr.termos.length||expr.termos.length>30)return {tipo:'numero',erros:['Regressão exige 1 a 30 termos.']};
    for(const t of expr.termos){if(!t.titulo?.trim()||t.titulo.length>180)erros.push('Identifique o termo da regressão.');for(const x of [t.valor,t.coeficiente]){const v=validarExpressao(x,config,profundidade+1);erros.push(...v.erros);if(v.tipo!=='numero')erros.push('Regressão exige números.');}}
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='valor_saida') {
    if(!config.saidas.some(s=>s.chave===expr.chave&&s.formato==='numero'))erros.push('Referencie apenas uma saída numérica anterior.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='valor_opcao') {
    const campo=config.entradas.find(e=>e.chave===expr.chave&&e.tipo==='opcao');
    if(!campo||!Array.isArray(expr.valores)||expr.valores.length!==campo.opcoes?.length||new Set(expr.valores.map(v=>v.opcao)).size!==expr.valores.length||expr.valores.some(v=>!campo.opcoes?.some(o=>o.valor===v.opcao)||v.valor!==null&&(!Number.isFinite(v.valor)||Math.abs(v.valor)>1_000_000)))erros.push('Mapeamento numérico de alternativas inválido.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='diferenca_dias') {
    if(!referenciaValida(expr.inicio,config,'data') || !referenciaValida(expr.fim,config,'data')) erros.push('Datas da diferença não localizadas.');
    return {tipo:'numero',erros};
  }
  if(expr.tipo==='adicionar_dias') {
    if(!referenciaValida(expr.data,config,'data')) erros.push('Data inicial não localizada.');
    const dias=validarExpressao(expr.dias,config,profundidade+1);
    if(dias.tipo!=='numero') erros.push('A soma de dias exige número.');
    return {tipo:'data',erros:[...erros,...dias.erros]};
  }
  if(expr.tipo==='operacao') {
    if(!['somar','subtrair','multiplicar','dividir','minimo','maximo','potencia'].includes(expr.operador)) erros.push('Operação não permitida.');
    if(!Array.isArray(expr.termos) || expr.termos.length<2 || expr.termos.length>4) erros.push('Operação requer 2 a 4 termos.');
    else if(expr.operador==='potencia'&&expr.termos.length!==2)erros.push('Potência exige exatamente dois termos.');
    else for(const termo of expr.termos) {
      const v=validarExpressao(termo,config,profundidade+1);
      erros.push(...v.erros);
      if(v.tipo!=='numero') erros.push('Operações aritméticas exigem entradas numéricas.');
    }
    return {tipo:'numero',erros};
  }
  return {tipo:'numero',erros:['Tipo de expressão não permitido.']};
}
/** Limites das faixas: mínimo incluso e máximo exclusivo, comparados ao resultado NÃO arredondado. */
export function encontrarFaixaReferencia(valor:number,chaveSaida:string,faixas:FaixaReferenciaFormula[]=[]):FaixaReferenciaFormula|undefined {
  return faixas.find(f=>f.chaveSaida===chaveSaida
    && (f.minimo===undefined || valor>f.minimo || valor===f.minimo&&f.incluiMinimo!==false)
    && (f.maximo===undefined || valor<f.maximo || valor===f.maximo&&f.incluiMaximo===true));
}
export function validarFaixasReferencia(config:ConfiguracaoFormulaClinica):string[] {
  const faixas=config.interpretacoes??[];
  if(!Array.isArray(faixas)) return ['As faixas de interpretação devem formar uma lista.'];
  if(faixas.length>40)return ['No máximo 40 faixas de interpretação por instrumento.'];
  const erros:string[]=[];
  const ids=new Set<string>();
  for(const f of faixas) {
    if(!f || !CHAVE.test(f.id) || ids.has(f.id)) erros.push('Identificador das faixas inválido ou duplicado.');
    ids.add(f.id);
    if(!config.saidas.some(s=>s.chave===f.chaveSaida && s.formato==='numero'))
      erros.push('Faixa vinculada a uma saída que não é numérica.');
    if(!f.titulo?.trim() || f.titulo.length>180 || !f.interpretacao?.trim() || f.interpretacao.length>1500)
      erros.push('Informe título (até 180 caracteres) e interpretação clínica (até 1.500 caracteres).');
    if(!['normal','alterado','atencao'].includes(f.sinalizacao)) erros.push('Sinalização da faixa inválida.');
    if(!Array.isArray(f.nhbIds) || f.nhbIds.length>20 || new Set(f.nhbIds).size!==f.nhbIds.length
      || f.nhbIds.some(id=>typeof id!=='string' || id.length>120))
      erros.push('Revise as NHBs associadas à faixa.');
    if((f.incluiMinimo!==undefined&&typeof f.incluiMinimo!=='boolean')||(f.incluiMaximo!==undefined&&typeof f.incluiMaximo!=='boolean'))erros.push('Inclusão de limite inválida.');
    if((f.minimo!==undefined && (!Number.isFinite(f.minimo)||Math.abs(f.minimo)>1_000_000)) ||
       (f.maximo!==undefined && (!Number.isFinite(f.maximo)||Math.abs(f.maximo)>1_000_000)) ||
       (f.minimo!==undefined && f.maximo!==undefined && (f.minimo>f.maximo||f.minimo===f.maximo&&!(f.incluiMinimo!==false&&f.incluiMaximo===true))))
      erros.push('Os limites numéricos da faixa são inválidos (mínimo inclusivo, máximo exclusivo).');
  }
  const porSaida=new Map<string,FaixaReferenciaFormula[]>();
  for(const f of faixas)porSaida.set(f.chaveSaida,[...(porSaida.get(f.chaveSaida)??[]),f]);
  for(const [chave,lista] of porSaida) {
    const antes=(a:FaixaReferenciaFormula,b:FaixaReferenciaFormula)=>a.maximo!==undefined&&b.minimo!==undefined&&(a.maximo<b.minimo||a.maximo===b.minimo&&!(a.incluiMaximo===true&&b.incluiMinimo!==false));
    for(let i=0;i<lista.length;i++)for(let j=i+1;j<lista.length;j++)if(!antes(lista[i],lista[j])&&!antes(lista[j],lista[i]))erros.push('Há faixas de referência sobrepostas para '+chave+'.');
  }
  return [...new Set(erros)];
}
export function formatarNumeroClinico(valor:number,casas=2):string {
  return new Intl.NumberFormat('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas}).format(valor);
}

export function condicaoOpcoesAtendida(c:CondicaoOpcoesFormula|undefined,opcoes:Record<string,string>):boolean{
 return !c||[c,...(c.tambem??[])].every(k=>k.valores.includes(opcoes[k.campo]));
}
function validarCondicaoOpcoes(c:CondicaoOpcoesFormula,entradas:ConfiguracaoFormulaClinica['entradas']):boolean{
 if(!c||c.tambem!==undefined&&(!Array.isArray(c.tambem)||c.tambem.length>11))return false;
 const ks=[c,...(c.tambem??[])];
 return new Set(ks.map(k=>k.campo)).size===ks.length&&ks.every(k=>{const e=entradas.find(e=>e.chave===k.campo&&e.tipo==='opcao');return !!e&&Array.isArray(k.valores)&&k.valores.length>0&&new Set(k.valores).size===k.valores.length&&k.valores.every(v=>e.opcoes?.some(o=>o.valor===v));});
}
export function validarConfiguracaoFormula(c: ConfiguracaoFormulaClinica | undefined, modelo=''): string[] {
  if(!c || c.versaoEsquema!==1) return ['Informe uma configuração de fórmula na versão 1.'];
  const erros:string[]=[];
  if(!Array.isArray(c.entradas) || c.entradas.length<1 || c.entradas.length>12) return ['Informe de 1 a 12 entradas.'];
  if(!Array.isArray(c.parametros) || c.parametros.length>12) return ['Máximo de 12 parâmetros.'];
  if(!Array.isArray(c.saidas) || c.saidas.length<1 || c.saidas.length>8) return ['Informe de 1 a 8 resultados.'];
  if(c.restricoes!==undefined) {
    if(!Array.isArray(c.restricoes) || c.restricoes.length>8) erros.push('No máximo oito restrições são permitidas.');
    else for(const restricao of c.restricoes) {
      if(restricao.mensagem?.length>200 || !restricao.mensagem?.trim()) erros.push('Informe uma mensagem curta para cada restrição.');
      if(restricao.tipo==='data_ordenada') {
        if(!c.entradas.some(x=>x.chave===restricao.inicio && x.tipo==='data') ||
           !c.entradas.some(x=>x.chave===restricao.fim && x.tipo==='data')) erros.push('A restrição de datas referencia campos inexistentes.');
      } else if(restricao.tipo==='numero_maior_igual') {
        if(!referenciaValida(restricao.maior,c,'numero') || !referenciaValida(restricao.menor,c,'numero'))
          erros.push('A restrição de números referencia campos inexistentes.');
      } else if(restricao.tipo==='opcao_igual') {
        if(!c.entradas.some(e=>e.chave===restricao.campo&&e.tipo==='opcao'&&e.opcoes?.some(o=>o.valor===restricao.valor)))erros.push('Restrição de alternativa inválida.');
      } else if(restricao.tipo==='implica'){
        for(const k of [restricao.se,restricao.exigir]){
          const e=c.entradas.find(e=>e.chave===k?.campo);
          if(!e||!['igual','diferente','maior'].includes(k.operador)||!(e.tipo==='opcao'?typeof k.valor==='string'&&k.operador!=='maior'&&e.opcoes?.some(o=>o.valor===k.valor):['numero','inteiro'].includes(e.tipo)&&typeof k.valor==='number'&&Number.isFinite(k.valor)))erros.push('Condição de consistência inválida.');
        }
      } else erros.push('Tipo de restrição não reconhecido.');
    }
  }
  const chaves=new Set<string>();
  for(const campo of [...c.entradas,...c.parametros,...c.saidas]) {
    if(!CHAVE.test(campo.chave) || chaves.has(campo.chave)) erros.push('Chaves inválidas ou repetidas em entradas, parâmetros ou saídas.');
    chaves.add(campo.chave);
    if(!campo.titulo?.trim() || campo.titulo.length>180) erros.push('Informe um título de até 180 caracteres em cada entrada, parâmetro e saída.');
  }
  if(c.avisosCondicionais!==undefined&&(!Array.isArray(c.avisosCondicionais)||c.avisosCondicionais.length>12||c.avisosCondicionais.some(a=>!a.mensagem?.trim()||a.mensagem.length>500||!validarCondicaoOpcoes(a.quando,c.entradas))))erros.push('Avisos condicionais inválidos.');
  for(const [i,entrada] of c.entradas.entries()) {
    if(entrada.quando!==undefined&&!validarCondicaoOpcoes(entrada.quando,c.entradas.slice(0,i)))erros.push('Condição de entrada deve usar alternativas anteriores.');
    if(!['data','numero','inteiro','opcao'].includes(entrada.tipo)) erros.push('Formato de entrada não permitido.');
    if(entrada.tipo==='opcao'&&(!Array.isArray(entrada.opcoes)||entrada.opcoes.length<2||entrada.opcoes.length>20||new Set(entrada.opcoes.map(o=>o.valor)).size!==entrada.opcoes.length||entrada.opcoes.some(o=>!CHAVE.test(o.valor)||!o.titulo?.trim())))erros.push('Alternativas inválidas ou duplicadas.');
    if(!entrada.obrigatorio) erros.push('As entradas de fórmula precisam ser obrigatórias nesta versão.');
    if(entrada.minimo!==undefined && (!Number.isFinite(entrada.minimo) || Math.abs(entrada.minimo)>1_000_000)) erros.push('Limite mínimo inválido.');
    if(entrada.incluiMaximo!==undefined&&typeof entrada.incluiMaximo!=='boolean')erros.push('Inclusão do limite de entrada inválida.');
    if(entrada.maximo!==undefined && (!Number.isFinite(entrada.maximo) || Math.abs(entrada.maximo)>1_000_000)) erros.push('Limite máximo inválido.');
    if(entrada.minimo!==undefined && entrada.maximo!==undefined && entrada.minimo>entrada.maximo) erros.push('Limites de entrada invertidos.');
  }
  for(const parametro of c.parametros) {
    if(!Number.isFinite(parametro.valor) || Math.abs(parametro.valor)>1_000_000 || parametro.unidade.length>50)
      erros.push('Parâmetro numérico ou unidade inválidos.');
  }
  for(const [indice,saida] of c.saidas.entries()) {
    if(saida.quando!==undefined){
      if(saida.quando.tambem!==undefined&&(!Array.isArray(saida.quando.tambem)||saida.quando.tambem.length>11))erros.push('Condições de saída inválidas.');
      else {const condicoes=[saida.quando,...(saida.quando.tambem??[])];if(new Set(condicoes.map(k=>k.campo)).size!==condicoes.length)erros.push('Condição de saída duplicada.');for(const k of condicoes){const campo=c.entradas.find(e=>e.chave===k.campo&&e.tipo==='opcao');if(!campo||!Array.isArray(k.valores)||!k.valores.length||new Set(k.valores).size!==k.valores.length||k.valores.some(v=>!campo.opcoes?.some(o=>o.valor===v)))erros.push('Condição de saída inválida.');}}
    }
    if(saida.quandoMinimo!==undefined&&(!Number.isFinite(saida.quandoMinimo.valor)||!c.saidas.slice(0,indice).some(s=>s.chave===saida.quandoMinimo?.chave&&s.formato==='numero')))erros.push('Condição numérica deve referenciar resultado anterior.');
    if(saida.mensagemNaoAplicavel!==undefined&&(!saida.mensagemNaoAplicavel.trim()||saida.mensagemNaoAplicavel.length>500))erros.push('Mensagem de saída não aplicável inválida.');
    if(!['numero','semanas_dias','data'].includes(saida.formato)) erros.push('Formato de saída não reconhecido.');
    const aval=validarExpressao(saida.expressao,{...c,saidas:c.saidas.slice(0,indice).filter(s=>!s.quando||JSON.stringify(s.quando)===JSON.stringify(saida.quando))});
    erros.push(...aval.erros);
    if((saida.formato==='data' && aval.tipo!=='data') || (saida.formato!=='data' && aval.tipo!=='numero'))
      erros.push('O formato da saída não é compatível com o cálculo.');
    if(saida.minimo!==undefined && (!Number.isFinite(saida.minimo) || saida.formato==='data')) erros.push('Limite mínimo incompatível.');
    if(saida.maximo!==undefined && (!Number.isFinite(saida.maximo) || saida.formato==='data')) erros.push('Limite máximo incompatível.');
    if(saida.minimo!==undefined && saida.maximo!==undefined && saida.minimo>saida.maximo)
      erros.push('Limites da saída estão invertidos.');
  }
  erros.push(...validarFaixasReferencia(c));
  if(modelo==='ig_usg') {
    const entradas=[
      ['data_usg','data'],['ig_usg_semanas','inteiro'],['ig_usg_dias','inteiro'],['data_referencia','data'],
    ];
    const fontesOk=entradas.every(([chave,tipo])=>c.entradas.some(v=>v.chave===chave && v.tipo===tipo));
    const parametro=c.parametros.find(p=>p.chave==='duracao_gestacao_dias');
    const ig=c.saidas.find(s=>s.chave==='ig'), dpp=c.saidas.find(s=>s.chave==='dpp');
    const dataOrdenada=c.restricoes?.some(r=>r.tipo==='data_ordenada' && r.inicio==='data_usg' && r.fim==='data_referencia');
    const igExpr={tipo:'operacao',operador:'somar',termos:[
      {tipo:'operacao',operador:'multiplicar',termos:[{tipo:'entrada_numerica',chave:'ig_usg_semanas'},{tipo:'constante',valor:7}]},
      {tipo:'entrada_numerica',chave:'ig_usg_dias'},
      {tipo:'diferenca_dias',inicio:'data_usg',fim:'data_referencia'},
    ]};
    const dppExpr={tipo:'adicionar_dias',data:'data_usg',dias:{
      tipo:'operacao',operador:'subtrair',termos:[
        {tipo:'parametro_numerico',chave:'duracao_gestacao_dias'},
        {tipo:'operacao',operador:'somar',termos:[
          {tipo:'operacao',operador:'multiplicar',termos:[{tipo:'entrada_numerica',chave:'ig_usg_semanas'},{tipo:'constante',valor:7}]},
          {tipo:'entrada_numerica',chave:'ig_usg_dias'},
        ]},
      ],
    }};
    const stable=(value:unknown):string=>{
      if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
      if(value&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>JSON.stringify(key)+':'+stable(v)).join(',')+'}';
      return JSON.stringify(value) ?? 'undefined';
    };
    if(!fontesOk || c.entradas.length!==4 || c.parametros.length!==1 || parametro?.valor!==280 ||
       !dataOrdenada || c.saidas.length!==2 || !ig || ig.formato!=='semanas_dias' || ig.minimo!==0 || ig.maximo!==315 ||
       stable(ig.expressao)!==stable(igExpr) || !dpp || dpp.formato!=='data' || stable(dpp.expressao)!==stable(dppExpr) ||
       c.entradas.find(x=>x.chave==='ig_usg_dias')?.minimo!==0 || c.entradas.find(x=>x.chave==='ig_usg_dias')?.maximo!==6 ||
       c.entradas.find(x=>x.chave==='ig_usg_semanas')?.minimo!==0 || c.entradas.find(x=>x.chave==='ig_usg_semanas')?.maximo!==45
    ) erros.push('Preserve as regras de datação do modelo USG: semanas, dias (0–6), data do exame e 280 dias.');
  }
  if(modelo==='ig_dum') {
    const dum=c.entradas.find(e=>e.chave==='dum'&&e.tipo==='data');
    const ref=c.entradas.find(e=>e.chave==='data_referencia'&&e.tipo==='data');
    const g=c.parametros.find(p=>p.chave==='duracao_gestacao_dias');
    if(!dum || !ref || g?.valor!==280 || c.saidas.length!==2 ||
      !c.saidas.some(s=>s.chave==='ig' && s.formato==='semanas_dias' && s.expressao.tipo==='diferenca_dias' && s.expressao.inicio==='dum' && s.expressao.fim==='data_referencia' && s.minimo===0 && s.maximo===315) ||
      !c.saidas.some(s=>s.chave==='dpp' && s.formato==='data' && s.expressao.tipo==='adicionar_dias' && s.expressao.data==='dum' && s.expressao.dias.tipo==='parametro_numerico' && s.expressao.dias.chave==='duracao_gestacao_dias')) {
      erros.push('O modelo IG pela DUM exige regra de 280 dias e datação cronológica. Para outro método, cadastre novo instrumento.');
    }
  }
  return [...new Set(erros)];
}
function calcularExpressao(expr:TermoFormula,inputs:Record<string,Valor>,params:Map<string,number>,opcoes:Record<string,string>,profundidade=0):Valor {
  if(profundidade>7) throw new Error('Fórmula excedeu o limite de operações.');
  if(expr.tipo==='constante') return {tipo:'numero',valor:expr.valor};
  if(expr.tipo==='entrada_numerica'||expr.tipo==='valor_saida') {const v=inputs[expr.chave];if(!v)throw Error('Valor de entrada ou saída indisponível.');return v;}
  if(expr.tipo==='parametro_numerico') return {tipo:'numero',valor:params.get(expr.chave)!};
  if(expr.tipo==='valor_opcao') {const v=expr.valores.find(v=>v.opcao===opcoes[expr.chave]);if(!v||v.valor===null)throw Error('Alternativa não testável: resultado numérico indisponível.');return {tipo:'numero',valor:v.valor};}
  if(expr.tipo==='tabela_numerica'){const v=calcularExpressao(expr.entrada,inputs,params,opcoes,profundidade+1).valor;const f=expr.faixas.find(f=>(f.minimo===undefined||v>f.minimo||v===f.minimo&&f.incluiMinimo!==false)&&(f.maximo===undefined||v<f.maximo||v===f.maximo&&f.incluiMaximo===true));if(!f)throw Error('Sem correspondência na tabela numérica.');return {tipo:'numero',valor:f.valor};}
  if(expr.tipo==='tabela_multidimensional'){
    let i=0;
    for(const e of expr.eixos){
      if(e.tipo==='opcao'){const k=e.opcoes.indexOf(opcoes[e.campo]);if(k<0)throw Error('Alternativa sem célula de referência.');i=i*e.opcoes.length+k;}
      else{const v=calcularExpressao(e.entrada,inputs,params,opcoes,profundidade+1).valor;const k=e.limites.filter(l=>v>=l).length;i=i*(e.limites.length+1)+(e.decrescente?e.limites.length-k:k);}
    }
    return {tipo:'numero',valor:expr.valores[i]};
  }
  if(expr.tipo==='regressao_logistica'){
    const z=expr.termos.reduce((s,t)=>s+calcularExpressao(t.valor,inputs,params,opcoes,profundidade+1).valor*calcularExpressao(t.coeficiente,inputs,params,opcoes,profundidade+1).valor,0);
    if(!Number.isFinite(z))throw Error('Regressão fora dos limites numéricos.');
    return {tipo:'numero',valor:100/(1+Math.exp(-z))};
  }
  if(expr.tipo==='diferenca_dias') return {tipo:'numero',valor:(inputs[expr.fim].valor-inputs[expr.inicio].valor)/MS_DIA};
  if(expr.tipo==='adicionar_dias') {
    const dias=calcularExpressao(expr.dias,inputs,params,opcoes,profundidade+1);
    if(!Number.isInteger(dias.valor)) throw new Error('Somente dias inteiros podem ser adicionados a uma data.');
    return {tipo:'data',valor:inputs[expr.data].valor+dias.valor*MS_DIA};
  }
  const valores=expr.termos.map(e=>calcularExpressao(e,inputs,params,opcoes,profundidade+1).valor);
  const [primeiro,...outros]=valores;
  let valor=primeiro;
  if(expr.operador==='somar') valor=valores.reduce((a,b)=>a+b,0);
  else if(expr.operador==='subtrair') valor=outros.reduce((a,b)=>a-b,primeiro);
  else if(expr.operador==='multiplicar') valor=valores.reduce((a,b)=>a*b,1);
  else if(expr.operador==='dividir') valor=outros.reduce((a,b)=>{if(b===0)throw new Error('Divisão por zero.');return a/b;},primeiro);
  else if(expr.operador==='minimo') valor=Math.min(...valores);
  else if(expr.operador==='maximo') valor=Math.max(...valores);
  else if(expr.operador==='potencia') valor=primeiro**outros[0];
  if(!Number.isFinite(valor)) throw new Error('Resultado numérico fora dos limites.');
  return {tipo:'numero',valor};
}

/** Simulação administrativa. Não lê, grava ou altera dados clínicos de pacientes. */
export function executarFormula(c:ConfiguracaoFormulaClinica, respostas:Record<string,string>,modelo=''):ResultadoFormula {
  const erros=validarConfiguracaoFormula(c,modelo);
  if(erros.length) return {ok:false,erros};
  const entradas:Record<string,Valor>=Object.create(null);
  const opcoes:Record<string,string>=Object.create(null);
  for(const campo of c.entradas) {
    if(!condicaoOpcoesAtendida(campo.quando,opcoes))continue;
    const texto=respostas[campo.chave]?.trim()??'';
    if(!texto)return {ok:false,erros:[`Preencha ${campo.titulo}.`]};
    if(campo.tipo==='opcao') {
      if(!campo.opcoes?.some(o=>o.valor===texto))return {ok:false,erros:[`Selecione uma alternativa válida: ${campo.titulo}.`]};
      opcoes[campo.chave]=texto;
    } else if(campo.tipo==='data') {
      const valor=dataUTC(texto);
      if(valor===null) return {ok:false,erros:[`Data inválida: ${campo.titulo}.`]};
      entradas[campo.chave]={tipo:'data',valor};
    } else {
      const numerico=texto.replace(',', '.');
      if(!/^-?\d+(?:\.\d+)?$/.test(numerico))return {ok:false,erros:[`Número inválido: ${campo.titulo}.`]};
      const valor=Number(numerico);
      if(!Number.isFinite(valor) || (campo.tipo==='inteiro'&&!Number.isInteger(valor)) ||
        (campo.minimo!==undefined && valor<campo.minimo) || (campo.maximo!==undefined && (valor>campo.maximo||valor===campo.maximo&&campo.incluiMaximo===false)))
        return {ok:false,erros:[`Valor fora dos limites: ${campo.titulo}.`]};
      entradas[campo.chave]={tipo:'numero',valor};
    }
  }
  const comparar=(k:import('./motores').ComparacaoFormula)=>{const v=typeof k.valor==='number'?entradas[k.campo]?.valor:opcoes[k.campo];return k.operador==='igual'?v===k.valor:k.operador==='diferente'?v!==k.valor:typeof v==='number'&&typeof k.valor==='number'&&v>k.valor;};
  for(const restricao of c.restricoes??[]) {
    if(restricao.tipo==='implica'&&comparar(restricao.se)&&!comparar(restricao.exigir))return {ok:false,erros:[restricao.mensagem]};
    if(restricao.tipo==='opcao_igual'&&opcoes[restricao.campo]!==restricao.valor)return {ok:false,erros:[restricao.mensagem]};
    if(restricao.tipo==='data_ordenada' && entradas[restricao.inicio].valor>entradas[restricao.fim].valor) return {ok:false,erros:[restricao.mensagem]};
    if(restricao.tipo==='numero_maior_igual' && entradas[restricao.maior]&&entradas[restricao.menor]&&entradas[restricao.maior].valor<entradas[restricao.menor].valor) return {ok:false,erros:[restricao.mensagem]};
  }
  const parametros=new Map(c.parametros.map(p=>[p.chave,p.valor]));
  try {
    const aplicavel=(s:Saida)=>condicaoOpcoesAtendida(s.quando,opcoes)&&(!s.quandoMinimo||(entradas[s.quandoMinimo.chave]?.valor??-Infinity)>=s.quandoMinimo.valor);
    const avisos=(c.avisosCondicionais??[]).filter(a=>condicaoOpcoesAtendida(a.quando,opcoes)).map(a=>a.mensagem);
    const resultados:Resposta[]=c.saidas.flatMap(s=>{
      if(!aplicavel(s)){if(s.mensagemNaoAplicavel)avisos.push(s.mensagemNaoAplicavel);return [];}
      const v=calcularExpressao(s.expressao,entradas,parametros,opcoes);
      if(s.formato==='numero')entradas[s.chave]=v;
      if(s.formato==='semanas_dias' && (!Number.isInteger(v.valor) || v.valor<0)) throw new Error('A idade gestacional não pode ser negativa.');
      if(s.minimo!==undefined && v.valor<s.minimo || s.maximo!==undefined && v.valor>s.maximo)
        throw new Error(`${s.titulo}: valor fora do intervalo válido. Revise os dados e o método de cálculo.`);
      if(s.formato==='data') {
        const iso=isoUTC(v.valor);
        if(dataUTC(iso)===null)throw new Error('A data calculada está fora dos limites permitidos.');
        return {chave:s.chave,titulo:s.titulo,formato:s.formato,texto:formatarDataBR(iso),valor:iso};
      }
      return {chave:s.chave,titulo:s.titulo,formato:s.formato,
        texto:s.formato==='semanas_dias'?diasParaSemanasDias(v.valor):formatarNumeroClinico(v.valor),
        valor:v.valor,unidade:s.unidade,
        ...(s.formato==='numero' && encontrarFaixaReferencia(v.valor,s.chave,c.interpretacoes)
          ? {interpretacao:encontrarFaixaReferencia(v.valor,s.chave,c.interpretacoes)} : {}),
        ...(s.alertaAcima!==undefined && v.valor>s.alertaAcima ? {alerta:'Resultado exige revisão clínica: acima do limite de atenção configurado.'}:{})};
    });
    return {ok:true,resultados,...(avisos.length?{avisos}: {})};
  } catch(e) {
    return {ok:false,erros:[e instanceof Error?e.message:'Não foi possível calcular.']};
  }
}
