import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, FlaskConical, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ConfiguracaoFormulaClinica, TermoFormula } from '@/domain/instrumentosClinicos/motores';
import type { ReferenciaClinica } from '@/types/instrumentosClinicos';
import EditorFaixasFormula from './EditorFaixasFormula';
import { executarFormula, validarConfiguracaoFormula, condicaoOpcoesAtendida } from '@/domain/instrumentosClinicos/formulaNumericaTemporal';

type E=ConfiguracaoFormulaClinica['entradas'][number];
type P=ConfiguracaoFormulaClinica['parametros'][number];
type S=ConfiguracaoFormulaClinica['saidas'][number];
type Props={config:ConfiguracaoFormulaClinica;onChange:(c:ConfiguracaoFormulaClinica)=>void;modelo?:string;nhbs:ReferenciaClinica[]};
const FORMULAS_PADRAO:Record<string,Record<string,string>>={
  ig_dum: {ig:'Dias corridos entre a DUM e a data de referência, exibidos em semanas e dias.',dpp:'Primeiro dia da DUM + 280 dias.'},
  ig_usg: {ig:'(Semanas do laudo × 7) + dias do laudo + dias transcorridos desde a USG.',dpp:'Data da USG + [280 − (semanas do laudo × 7 + dias do laudo)] dias.'},
  ig_comparar: {ig_dum:'Dias corridos entre a DUM e a consulta.',ig_usg:'IG do laudo + dias decorridos desde a USG.',diferenca:'IG-USG menos IG-DUM, em dias. Não implica recomendação automática de redatar.',dpp_dum:'DUM + 280 dias.',dpp_usg:'Data USG + [280 − IG do laudo em dias].'},
  imc_adulto: {imc:'Peso (kg) ÷ [estatura (m) × estatura (m)].'},
  rce_adulto: {rce:'Circunferência da cintura (cm) ÷ estatura (cm).'},
  pam_estimada: {pam:'PAD + (PAS − PAD) ÷ 3.',pressao_pulso:'PAS − PAD.'},
  intervalo_dias: {intervalo:'Dias corridos entre a data inicial e a data de referência.'},
};
function hojeLocal():string {
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function chaveNova(prefixo:string,items:{chave:string}[]):string {
  let n=1;
  while(items.some(x=>x.chave===`${prefixo}_${n}`))n+=1;
  return `${prefixo}_${n}`;
}
function primeiro(c:ConfiguracaoFormulaClinica,tipo:'data'|'numero'):string {
  return c.entradas.find(e=>e.tipo===tipo || tipo==='numero'&&e.tipo==='inteiro')?.chave??'';
}
function fonteNumericaPadrao(c:ConfiguracaoFormulaClinica):TermoFormula {
  return c.parametros[0] ? {tipo:'parametro_numerico',chave:c.parametros[0].chave}
    : primeiro(c,'numero') ? {tipo:'entrada_numerica',chave:primeiro(c,'numero')}
    : {tipo:'constante',valor:0};
}
function novaExpressao(tipo:TermoFormula['tipo'],c:ConfiguracaoFormulaClinica):TermoFormula {
  if(tipo==='diferenca_dias') {
    const datas=c.entradas.filter(e=>e.tipo==='data').map(e=>e.chave);
    return {tipo:'diferenca_dias',inicio:datas[0]??'',fim:datas[1]??datas[0]??''};
  }
  if(tipo==='adicionar_dias')return {tipo:'adicionar_dias',data:primeiro(c,'data'),dias:fonteNumericaPadrao(c)};
  if(tipo==='entrada_numerica')return {tipo:'entrada_numerica',chave:primeiro(c,'numero')};
  if(tipo==='parametro_numerico')return {tipo:'parametro_numerico',chave:c.parametros[0]?.chave??''};
  if(tipo==='tabela_multidimensional')return {tipo:'tabela_multidimensional',eixos:[{tipo:'numero',entrada:fonteNumericaPadrao(c),limites:[]}],valores:[0]};
  if(tipo==='regressao_logistica')return {tipo:'regressao_logistica',termos:[{titulo:'Intercepto',valor:{tipo:'constante',valor:1},coeficiente:{tipo:'constante',valor:0}}]};
  if(tipo==='tabela_numerica')return {tipo:'tabela_numerica',entrada:fonteNumericaPadrao(c),faixas:[{valor:0}]};
  if(tipo==='valor_saida')return {tipo:'valor_saida',chave:c.saidas.find(s=>s.formato==='numero')?.chave??''};
  if(tipo==='valor_opcao'){const campo=c.entradas.find(e=>e.tipo==='opcao');return {tipo:'valor_opcao',chave:campo?.chave??'',valores:(campo?.opcoes??[]).map(o=>({opcao:o.valor,valor:0}))};}
  if(tipo==='operacao')return {tipo:'operacao',operador:'somar',termos:[fonteNumericaPadrao(c),{tipo:'constante',valor:0}]};
  return {tipo:'constante',valor:0};
}
type Matriz=Extract<TermoFormula,{tipo:'tabela_multidimensional'}>;
function EditorMatriz({valor,onChange,config,profundidade}:{valor:Matriz;onChange:(v:TermoFormula)=>void;config:ConfiguracaoFormulaClinica;profundidade:number}){
 const [indices,setIndices]=useState<Record<number,number>>({});
 const [erro,setErro]=useState('');
 const tamanhos=valor.eixos.map(e=>e.tipo==='opcao'?e.opcoes.length:e.limites.length+1);
 const ultimo=tamanhos.length-1;
 const pos=valor.eixos.slice(0,-1).reduce((acc,e,i)=>acc*tamanhos[i]+Math.min(indices[i]??0,tamanhos[i]-1),0);
 const inicio=pos*(tamanhos[ultimo]??1);
 const nomes=(e:Matriz['eixos'][number])=>e.tipo==='opcao'?e.opcoes.map(k=>config.entradas.find(x=>x.chave===e.campo)?.opcoes?.find(o=>o.valor===k)?.titulo??k):Array.from({length:e.limites.length+1},(_,i)=>{const j=e.decrescente?e.limites.length-i:i;return (j===0?'sem mínimo':'≥ '+e.limites[j-1])+' / '+(j===e.limites.length?'sem máximo':'< '+e.limites[j]);});
 const nome=(e:Matriz['eixos'][number],i:number)=>e.tipo==='opcao'?config.entradas.find(x=>x.chave===e.campo)?.titulo??e.campo:'Eixo numérico '+(i+1);
 return <div className="rounded border bg-slate-50 p-3 space-y-3">
 <p className="text-xs">Matriz declarativa · {valor.valores.length} células. Limites e valores são editáveis; a ordem dos eixos define a posição das células. Qualquer alteração exige conferência científica.</p>
 {valor.eixos.map((e,i)=><details key={i} className="rounded border bg-white p-2"><summary className="cursor-pointer text-sm font-medium">{nome(e,i)} · {tamanhos[i]} categorias</summary>
 {e.tipo==='numero'?<div className="space-y-2 pt-2"><FonteNumerica valor={e.entrada} config={config} profundidade={profundidade+1} onChange={entrada=>onChange({...valor,eixos:valor.eixos.map((x,j)=>i===j?{...e,entrada}:x)})}/>{e.limites.map((l,k)=><div key={k}><Label>Limite crescente {k+1}</Label><Input type="number" step="any" value={l} onChange={ev=>onChange({...valor,eixos:valor.eixos.map((x,j)=>i===j?{...e,limites:e.limites.map((y,h)=>h===k?Number(ev.target.value):y)}:x)})}/></div>)}<p className="text-xs">Armazenamento em ordem {e.decrescente?'decrescente':'crescente'}; mínimo inclusivo, máximo exclusivo.</p></div>:<div className="pt-2"><p className="text-xs">Ordem das categorias da referência:</p>{nomes(e).map((t,j)=><p key={j} className="text-xs">{j+1}. {t}</p>)}</div>}
 </details>)}
 <p className="text-sm font-medium">Editar células por recorte</p>
 {valor.eixos.slice(0,-1).map((e,i)=><div key={i}><Label>{nome(e,i)}</Label><Select value={String(Math.min(indices[i]??0,tamanhos[i]-1))} onValueChange={v=>setIndices(x=>({...x,[i]:Number(v)}))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{nomes(e).map((t,j)=><SelectItem key={j} value={String(j)}>{t}</SelectItem>)}</SelectContent></Select></div>)}
 {ultimo>=0&&<div className="grid sm:grid-cols-2 gap-2">{nomes(valor.eixos[ultimo]).map((t,j)=><div key={j}><Label>{t}</Label><Input type="number" step="any" value={valor.valores[inicio+j]??''} onChange={ev=>onChange({...valor,valores:valor.valores.map((x,k)=>k===inicio+j?Number(ev.target.value):x)})}/></div>)}</div>}
 <details className="rounded border bg-white p-2"><summary className="text-xs cursor-pointer">Editar matriz completa (texto numérico)</summary><p className="text-xs mt-2">Cole valores separados por espaço ou ponto e vírgula, em ordem dos eixos. Use ponto decimal. A quantidade deve permanecer igual.</p><textarea key={valor.valores.join(',')} className="w-full border rounded p-2 text-xs font-mono mt-2" rows={8} defaultValue={Array.from({length:Math.ceil(valor.valores.length/(tamanhos[ultimo]||1))},(_,i)=>valor.valores.slice(i*(tamanhos[ultimo]||1),(i+1)*(tamanhos[ultimo]||1)).join(' ')).join('\n')} onBlur={ev=>{const txt=ev.target.value.trim();const tokens=txt.split(/[\s;]+/);const a=tokens.map(Number);if(!txt||a.length!==valor.valores.length||tokens.some(t=>!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(t))||a.some(v=>!Number.isFinite(v))){setErro('Quantidade ou valores inválidos; nenhuma célula foi alterada.');return;}setErro('');onChange({...valor,valores:a});}}/>{erro&&<p className="text-xs text-red-700">{erro}</p>}</details>
 </div>;
}
function FonteNumerica({valor,config,onChange,profundidade=0}:{valor:TermoFormula;config:ConfiguracaoFormulaClinica;onChange:(v:TermoFormula)=>void;profundidade?:number}) {
 const nums=config.entradas.filter(e=>e.tipo==='numero'||e.tipo==='inteiro'),ops=config.entradas.filter(e=>e.tipo==='opcao');
 return <div className="rounded border bg-white p-2 space-y-2">
 <Select value={valor.tipo} onValueChange={v=>onChange(novaExpressao(v as TermoFormula['tipo'],config))}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>
 <SelectItem value="constante">Número fixo</SelectItem><SelectItem value="entrada_numerica" disabled={!nums.length}>Campo numérico</SelectItem><SelectItem value="parametro_numerico" disabled={!config.parametros.length}>Parâmetro</SelectItem><SelectItem value="valor_opcao" disabled={!ops.length}>Valor por alternativa</SelectItem><SelectItem value="valor_saida" disabled={!config.saidas.some(s=>s.formato==='numero')}>Resultado anterior</SelectItem><SelectItem value="tabela_numerica" disabled={profundidade>=7}>Tabela numérica de pontos</SelectItem><SelectItem value="tabela_multidimensional">Matriz de referência</SelectItem><SelectItem value="regressao_logistica">Regressão logística (%)</SelectItem><SelectItem value="operacao" disabled={profundidade>=7}>Operação aninhada</SelectItem><SelectItem value="diferenca_dias" disabled={config.entradas.filter(e=>e.tipo==='data').length<2}>Diferença de datas</SelectItem></SelectContent></Select>
 {valor.tipo==='constante'&&<Input type="number" step="any" value={valor.valor} onChange={e=>onChange({...valor,valor:Number(e.target.value)})}/>}
 {valor.tipo==='entrada_numerica'&&<Select value={valor.chave} onValueChange={chave=>onChange({...valor,chave})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{nums.map(e=><SelectItem key={e.chave} value={e.chave}>{e.titulo}</SelectItem>)}</SelectContent></Select>}
 {valor.tipo==='parametro_numerico'&&<Select value={valor.chave} onValueChange={chave=>onChange({...valor,chave})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{config.parametros.map(p=><SelectItem key={p.chave} value={p.chave}>{p.titulo}</SelectItem>)}</SelectContent></Select>}
 {valor.tipo==='valor_saida'&&<Select value={valor.chave} onValueChange={chave=>onChange({...valor,chave})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{config.saidas.filter(s=>s.formato==='numero').map(s=><SelectItem key={s.chave} value={s.chave}>{s.titulo}</SelectItem>)}</SelectContent></Select>}
 {valor.tipo==='valor_opcao'&&<><Select value={valor.chave} onValueChange={chave=>onChange({tipo:'valor_opcao',chave,valores:(ops.find(e=>e.chave===chave)?.opcoes??[]).map(o=>({opcao:o.valor,valor:0}))})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{ops.map(e=><SelectItem key={e.chave} value={e.chave}>{e.titulo}</SelectItem>)}</SelectContent></Select>{valor.valores.map((v,i)=><div className="grid grid-cols-2 gap-2" key={v.opcao}><Label>{ops.find(e=>e.chave===valor.chave)?.opcoes?.find(o=>o.valor===v.opcao)?.titulo??v.opcao}</Label><Input type="number" step="any" value={v.valor??''} placeholder="NT — sem valor" onChange={e=>onChange({...valor,valores:valor.valores.map((x,j)=>i===j?{...x,valor:e.target.value===''?null:Number(e.target.value)}:x)})}/></div>)}</>}
 {valor.tipo==='tabela_numerica'&&profundidade<7&&<><Label>Valor a consultar</Label><FonteNumerica valor={valor.entrada} config={config} profundidade={profundidade+1} onChange={entrada=>onChange({...valor,entrada})}/><p className="text-xs">Tabela de valores de saída por intervalo (mínimo/máximo sem preencher = ilimitado).</p>{valor.faixas.map((f,i)=><div key={i} className="border rounded p-2 grid grid-cols-3 gap-2">{(['minimo','maximo','valor'] as const).map(k=><div key={k}><Label>{k}</Label><Input type="number" step="any" value={f[k]??''} onChange={e=>onChange({...valor,faixas:valor.faixas.map((x,j)=>i===j?{...x,[k]:e.target.value===''&&k!=='valor'?undefined:Number(e.target.value)}:x)})}/>{k!=='valor'&&<label className="text-xs flex gap-1"><input type="checkbox" checked={k==='minimo'?f.incluiMinimo!==false:f.incluiMaximo===true} onChange={e=>onChange({...valor,faixas:valor.faixas.map((x,j)=>i===j?{...x,[k==='minimo'?'incluiMinimo':'incluiMaximo']:e.target.checked}:x)})}/> Incluir</label>}</div>)}<Button size="sm" variant="outline" type="button" disabled={valor.faixas.length<=1} onClick={()=>onChange({...valor,faixas:valor.faixas.filter((_,j)=>i!==j)})}>Remover</Button></div>)}<Button type="button" size="sm" variant="outline" disabled={valor.faixas.length>=40} onClick={()=>onChange({...valor,faixas:[...valor.faixas,{valor:0}]})}>Adicionar intervalo</Button></>}
 {valor.tipo==='tabela_multidimensional'&&<EditorMatriz valor={valor} onChange={onChange} config={config} profundidade={profundidade}/>}
 {valor.tipo==='regressao_logistica'&&<div className="space-y-2"><p className="text-xs">Probabilidade = 100 / (1 + exp(−Σ termo × coeficiente)).</p>{valor.termos.map((t,i)=><details key={i} className="rounded border p-2"><summary className="cursor-pointer text-sm font-medium">{t.titulo}</summary><div className="space-y-2 mt-2"><Label>Identificação do termo</Label><Input value={t.titulo} onChange={e=>onChange({...valor,termos:valor.termos.map((x,j)=>i===j?{...x,titulo:e.target.value}:x)})}/><Label>Coeficiente</Label><FonteNumerica valor={t.coeficiente} config={config} profundidade={profundidade+1} onChange={coeficiente=>onChange({...valor,termos:valor.termos.map((x,j)=>i===j?{...x,coeficiente}:x)})}/><Label>Transformação da variável</Label><FonteNumerica valor={t.valor} config={config} profundidade={profundidade+1} onChange={v=>onChange({...valor,termos:valor.termos.map((x,j)=>i===j?{...x,valor:v}:x)})}/><Button variant="outline" size="sm" type="button" disabled={valor.termos.length<=1} onClick={()=>onChange({...valor,termos:valor.termos.filter((_,j)=>j!==i)})}>Remover termo</Button></div></details>)}<Button variant="outline" size="sm" type="button" disabled={valor.termos.length>=30} onClick={()=>onChange({...valor,termos:[...valor.termos,{titulo:'Novo termo',valor:fonteNumericaPadrao(config),coeficiente:{tipo:'constante',valor:0}}]})}>Adicionar termo</Button></div>}
 {valor.tipo==='operacao'&&profundidade<8&&<><Select value={valor.operador} onValueChange={v=>onChange({...valor,operador:v as typeof valor.operador,termos:v==='potencia'?valor.termos.slice(0,2):valor.termos})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{[['somar','Somar'],['subtrair','Subtrair'],['multiplicar','Multiplicar'],['dividir','Dividir'],['minimo','Menor valor'],['maximo','Maior valor'],['potencia','Potência']].map(([k,t])=><SelectItem key={k} value={k}>{t}</SelectItem>)}</SelectContent></Select>{valor.termos.map((t,i)=><div key={i} className="space-y-1"><div className="flex justify-between"><Label>Termo {i+1}</Label>{valor.termos.length>2&&<Button type="button" variant="ghost" size="sm" onClick={()=>onChange({...valor,termos:valor.termos.filter((_,j)=>j!==i)})}>Remover</Button>}</div><FonteNumerica valor={t} config={config} profundidade={profundidade+1} onChange={novo=>onChange({...valor,termos:valor.termos.map((x,j)=>i===j?novo:x)})}/></div>)}{valor.termos.length<4&&valor.operador!=='potencia'&&<Button type="button" size="sm" variant="outline" onClick={()=>onChange({...valor,termos:[...valor.termos,fonteNumericaPadrao(config)]})}>Adicionar termo</Button>}</>}
 {valor.tipo==='diferenca_dias'&&(['inicio','fim'] as const).map(k=><Select key={k} value={valor[k]} onValueChange={v=>onChange({...valor,[k]:v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{config.entradas.filter(e=>e.tipo==='data').map(e=><SelectItem key={e.chave} value={e.chave}>{e.titulo}</SelectItem>)}</SelectContent></Select>)}
 </div>;
}
function ExpressaoEditor({saida,config,onChange}:{saida:S;config:ConfiguracaoFormulaClinica;onChange:(s:S)=>void}){
  const e=saida.expressao;
  const datas=config.entradas.filter(f=>f.tipo==='data');
  const numeros=config.entradas.filter(f=>f.tipo==='numero'||f.tipo==='inteiro');
  const editarExpressao=(expr:TermoFormula)=>onChange({...saida,expressao:expr});
  const listaDatas=(valor:string,selecionar:(v:string)=>void)=>(
    <Select value={valor} onValueChange={selecionar}>
      <SelectTrigger className="w-full"><SelectValue placeholder="Selecionar data"/></SelectTrigger>
      <SelectContent>{datas.map(d=><SelectItem key={d.chave} value={d.chave}>{d.titulo}</SelectItem>)}</SelectContent>
    </Select>);
  return <div className="space-y-2 rounded-md bg-slate-50 p-3">
    <Label>Operação da fórmula</Label>
    <Select value={e.tipo} onValueChange={v=>editarExpressao(novaExpressao(v as TermoFormula['tipo'],config))}>
      <SelectTrigger><SelectValue/></SelectTrigger>
      <SelectContent>
        {saida.formato==='data'?<SelectItem value="adicionar_dias">Somar dias a uma data</SelectItem>:
          <>
            <SelectItem value="diferenca_dias" disabled={datas.length<2}>Dias entre duas datas</SelectItem>
            <SelectItem value="entrada_numerica" disabled={!numeros.length}>Valor de um campo numérico</SelectItem>
            <SelectItem value="parametro_numerico" disabled={!config.parametros.length}>Valor de um parâmetro</SelectItem>
            <SelectItem value="constante">Valor fixo</SelectItem>
            <SelectItem value="operacao">Operação aritmética</SelectItem><SelectItem value="valor_opcao" disabled={!config.entradas.some(e=>e.tipo==='opcao')}>Valor por alternativa</SelectItem><SelectItem value="valor_saida" disabled={!config.saidas.length}>Resultado anterior</SelectItem><SelectItem value="tabela_numerica">Tabela numérica de pontos</SelectItem><SelectItem value="tabela_multidimensional">Matriz de referência</SelectItem><SelectItem value="regressao_logistica">Regressão logística (%)</SelectItem>
          </>}
      </SelectContent>
    </Select>
    {e.tipo==='diferenca_dias'&&<div className="grid sm:grid-cols-2 gap-2">
      <div><Label>Data inicial</Label>{listaDatas(e.inicio,v=>editarExpressao({...e,inicio:v}))}</div>
      <div><Label>Data final</Label>{listaDatas(e.fim,v=>editarExpressao({...e,fim:v}))}</div>
    </div>}
    {e.tipo==='adicionar_dias'&&<div className="grid sm:grid-cols-2 gap-2">
      <div><Label>Data de origem</Label>{listaDatas(e.data,v=>editarExpressao({...e,data:v}))}</div>
      <div><Label>Quantidade de dias</Label><FonteNumerica valor={e.dias} config={config} onChange={dias=>editarExpressao({...e,dias})}/></div>
    </div>}
    {(e.tipo==='constante'||e.tipo==='entrada_numerica'||e.tipo==='parametro_numerico'||e.tipo==='valor_opcao'||e.tipo==='valor_saida'||e.tipo==='tabela_numerica'||e.tipo==='tabela_multidimensional'||e.tipo==='regressao_logistica'||e.tipo==='operacao')&&<FonteNumerica valor={e} config={config} onChange={editarExpressao}/>}
  </div>;
}
export default function EditorFormulaNumerica({config,onChange,modelo,nhbs}:Props){
  const [respostas,setRespostas]=useState<Record<string,string>>({});
  const [simulado,setSimulado]=useState(false);
  const resultadoRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{setRespostas({});setSimulado(false);},[modelo]);
  const valido=useMemo(()=>validarConfiguracaoFormula(config,modelo),[config,modelo]);
  const resultado=useMemo(()=>simulado?executarFormula(config,respostas,modelo):null,[simulado,config,respostas,modelo]);
  useEffect(()=>{
    if(!resultado)return;
    const frame=requestAnimationFrame(()=>resultadoRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
    return ()=>cancelAnimationFrame(frame);
  },[resultado]);
  const atual=(patch:Partial<ConfiguracaoFormulaClinica>)=>{setSimulado(false);onChange({...config,...patch});};
  const entradas=(fn:(it:E,i:number)=>E)=>atual({entradas:config.entradas.map(fn)});
  const params=(fn:(it:P,i:number)=>P)=>atual({parametros:config.parametros.map(fn)});
  const saidas=(fn:(it:S,i:number)=>S)=>atual({saidas:config.saidas.map(fn)});
  return <div className="space-y-5">
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <h3 className="font-semibold">4. Campos de entrada</h3>
        <div className="flex gap-1">
          <Button type="button" variant="outline" size="sm" disabled={config.entradas.length>=12||!!modelo} onClick={()=>atual({entradas:[...config.entradas,
            {chave:chaveNova('data',config.entradas),titulo:'Nova data',tipo:'data',obrigatorio:true}]})}><Plus className="h-4 w-4 mr-1"/> Data</Button>
          <Button type="button" variant="outline" size="sm" disabled={config.entradas.length>=12||!!modelo} onClick={()=>atual({entradas:[...config.entradas,
            {chave:chaveNova('numero',config.entradas),titulo:'Novo número',tipo:'numero',obrigatorio:true}]})}><Plus className="h-4 w-4 mr-1"/> Número</Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">As chaves técnicas são estáveis para preservar as fórmulas. O título pode ser ajustado.</p>
      {config.entradas.map((it,i)=><div key={it.chave} className="rounded-lg border p-3 space-y-2">
        <div className="flex justify-between items-center"><span className="text-xs font-medium">Campo {i+1} · {it.chave}</span>
          <Button type="button" size="icon" variant="ghost" disabled={config.entradas.length<=1||!!modelo} aria-label="Remover campo" onClick={()=>atual({entradas:config.entradas.filter((_,j)=>j!==i)})}><Trash2 className="h-4 w-4"/></Button>
        </div>
        <div className="grid sm:grid-cols-[1fr_160px] gap-2">
          <div><Label>Rótulo apresentado *</Label><Input value={it.titulo} onChange={e=>entradas((x,j)=>j===i?{...x,titulo:e.target.value}:x)}/></div>
          <div><Label>Formato</Label><Select value={it.tipo} disabled={!!modelo} onValueChange={v=>entradas((x,j)=>j===i?{...x,tipo:v as E['tipo'],...(v==='opcao'?{opcoes:[{valor:'sim',titulo:'Sim'},{valor:'nao',titulo:'Não'}]}:{opcoes:undefined})}:x)}>
            <SelectTrigger><SelectValue/></SelectTrigger><SelectContent>
              <SelectItem value="data">Data</SelectItem><SelectItem value="numero">Número decimal</SelectItem><SelectItem value="inteiro">Número inteiro</SelectItem><SelectItem value="opcao">Alternativas</SelectItem>
            </SelectContent></Select></div>
        </div>
        {!modelo&&<div className="border rounded p-2 space-y-2"><Label>Exibir campo quando (opcional)</Label><Select value={it.quando?.campo??'sempre'} onValueChange={v=>entradas((x,j)=>j===i?{...x,quando:v==='sempre'?undefined:{campo:v,valores:config.entradas.find(e=>e.chave===v)?.opcoes?.map(o=>o.valor)??[]}}:x)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="sempre">Sempre</SelectItem>{config.entradas.slice(0,i).filter(e=>e.tipo==='opcao').map(e=><SelectItem key={e.chave} value={e.chave}>{e.titulo}</SelectItem>)}</SelectContent></Select>{it.quando&&config.entradas.find(e=>e.chave===it.quando?.campo)?.opcoes?.map(o=><label key={o.valor} className="flex gap-2 text-xs"><input type="checkbox" checked={it.quando?.valores.includes(o.valor)} onChange={e=>entradas((x,j)=>i===j&&x.quando?{...x,quando:{...x.quando,valores:e.target.checked?[...x.quando.valores,o.valor]:x.quando.valores.filter(v=>v!==o.valor)}}:x)}/>{o.titulo}</label>)}</div>}
        {it.tipo==='opcao'?<div className="space-y-1">{it.opcoes?.map((o,k)=><div key={o.valor} className="grid grid-cols-2 gap-2"><Label>{o.valor}</Label><Input value={o.titulo} onChange={e=>entradas((x,j)=>j===i?{...x,opcoes:x.opcoes?.map((p,l)=>l===k?{...p,titulo:e.target.value}:p)}:x)}/></div>)}</div>:it.tipo!=='data'&&<div className="grid grid-cols-3 gap-2"><div><Label>Mínimo</Label><Input type="number" step="any" disabled={!!modelo} value={it.minimo??''} onChange={e=>entradas((x,j)=>j===i?{...x,minimo:e.target.value===''?undefined:Number(e.target.value)}:x)}/></div><div><Label>Máximo</Label><Input type="number" step="any" disabled={!!modelo} value={it.maximo??''} onChange={e=>entradas((x,j)=>j===i?{...x,maximo:e.target.value===''?undefined:Number(e.target.value)}:x)}/><label className="flex gap-1 text-xs"><input type="checkbox" disabled={!!modelo} checked={it.incluiMaximo!==false} onChange={e=>entradas((x,j)=>j===i?{...x,incluiMaximo:e.target.checked}:x)}/> Incluir máximo</label></div><div><Label>Unidade</Label><Input value={it.unidade??''} onChange={e=>entradas((x,j)=>j===i?{...x,unidade:e.target.value}:x)}/></div></div>}
      </div>)}
    </section>
    <section className="space-y-2">
      <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2">
        <h3 className="font-semibold">5. Parâmetros do cálculo</h3>
        <Button size="sm" type="button" variant="outline" disabled={config.parametros.length>=12||!!modelo}
          onClick={()=>atual({parametros:[...config.parametros,{chave:chaveNova('parametro',config.parametros),titulo:'Parâmetro numérico',valor:0,unidade:''}]})}><Plus className="h-4 w-4 mr-1"/> Parâmetro</Button>
      </div>
      {!config.parametros.length&&<p className="text-xs text-muted-foreground">Nenhum parâmetro constante. Opcional para cálculos com apenas entradas.</p>}
      {config.parametros.map((p,i)=><div key={p.chave} className="grid sm:grid-cols-[1fr_135px_100px_36px] gap-2 items-end rounded-md border p-3">
        <div><Label>Título · {p.chave}</Label><Input value={p.titulo} onChange={e=>params((x,j)=>i===j?{...x,titulo:e.target.value}:x)}/></div>
        <div><Label>Valor</Label><Input type="number" step="any" disabled={!!modelo} value={p.valor} onChange={e=>params((x,j)=>i===j?{...x,valor:Number(e.target.value)}:x)}/></div>
        <div><Label>Unidade</Label><Input value={p.unidade} onChange={e=>params((x,j)=>i===j?{...x,unidade:e.target.value}:x)}/></div>
        <Button type="button" size="icon" variant="ghost" disabled={!!modelo} aria-label="Remover parâmetro" onClick={()=>atual({parametros:config.parametros.filter((_,j)=>i!==j)})}><Trash2 className="w-4 h-4"/></Button>
      </div>)}
      {modelo&&<p className="text-xs text-muted-foreground">Os parâmetros e fórmulas deste modelo validado são protegidos contra alterações silenciosas. Para usar outro método, crie um instrumento em branco e documente as referências.</p>}
    </section>
    <section className="space-y-3">
      <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2">
        <h3 className="font-semibold">6. Resultados e operações</h3>
        <Button size="sm" variant="outline" type="button" disabled={config.saidas.length>=8||!!modelo}
          onClick={()=>atual({saidas:[...config.saidas,{chave:chaveNova('resultado',config.saidas),titulo:'Novo resultado',formato:'numero',expressao:{tipo:'constante',valor:0}}]})}><Plus className="h-4 w-4 mr-1"/> Resultado</Button>
      </div>
      <p className="text-xs text-muted-foreground">Os cálculos usam apenas operações predefinidas; o sistema não executa scripts, fórmulas livres ou código JavaScript.</p>
      {config.saidas.map((s,i)=><div key={s.chave} className="space-y-3 rounded-lg border p-3">
        <div className="flex items-center justify-between"><p className="font-medium text-sm">Saída {i+1} · {s.chave}</p>
          <Button type="button" variant="ghost" size="icon" disabled={config.saidas.length<=1||!!modelo} aria-label="Remover saída" onClick={()=>atual({saidas:config.saidas.filter((_,j)=>i!==j)})}><Trash2 className="w-4 h-4"/></Button>
        </div>
        <div className="grid sm:grid-cols-[1fr_170px] gap-2">
          <div><Label>Rótulo</Label><Input value={s.titulo} onChange={e=>saidas((x,j)=>i===j?{...x,titulo:e.target.value}:x)}/></div>
          <div><Label>Apresentação</Label><Select disabled={!!modelo} value={s.formato}
            onValueChange={v=>saidas((x,j)=>i===j?{...x,formato:v as S['formato'],expressao:novaExpressao(v==='data'?'adicionar_dias':'diferenca_dias',config),minimo:undefined,maximo:undefined,alertaAcima:undefined}:x)}>
            <SelectTrigger><SelectValue/></SelectTrigger><SelectContent>
              <SelectItem value="numero">Número</SelectItem><SelectItem value="semanas_dias">Semanas e dias</SelectItem><SelectItem value="data">Data</SelectItem>
            </SelectContent></Select></div>
        </div>
        {modelo ?
          <div className="rounded-md bg-emerald-50 p-3 text-sm">{FORMULAS_PADRAO[modelo]?.[s.chave]??'Cálculo definido pelo modelo. Utilize o simulador para conferir.'}</div>:
          <ExpressaoEditor saida={s} config={{...config,saidas:config.saidas.slice(0,i)}} onChange={x=>saidas((ant,j)=>i===j?x:ant)}/>}
        {!modelo&&<div className="rounded border p-2 space-y-2"><Label>Aplicabilidade do resultado (opcional)</Label><Select value={s.quando?.campo??'sempre'} onValueChange={v=>saidas((x,j)=>i===j?{...x,quando:v==='sempre'?undefined:{campo:v,valores:config.entradas.find(e=>e.chave===v)?.opcoes?.map(o=>o.valor)??[],tambem:x.quando?.tambem?.filter(k=>k.campo!==v)}}:x)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="sempre">Sempre calcular</SelectItem>{config.entradas.filter(e=>e.tipo==='opcao').map(e=><SelectItem key={e.chave} value={e.chave}>{e.titulo}</SelectItem>)}</SelectContent></Select>{s.quando&&config.entradas.find(e=>e.chave===s.quando?.campo)?.opcoes?.map(o=><label key={o.valor} className="flex gap-2 text-xs"><input type="checkbox" checked={s.quando?.valores.includes(o.valor)} onChange={e=>saidas((x,j)=>i===j&&x.quando?{...x,quando:{...x.quando,valores:e.target.checked?[...x.quando.valores,o.valor]:x.quando.valores.filter(v=>v!==o.valor)}}:x)}/>{o.titulo}</label>)}{s.quando?.tambem?.map((k,ki)=><div className="border rounded p-2" key={k.campo}><p className="text-xs font-medium">E também: {config.entradas.find(e=>e.chave===k.campo)?.titulo}</p>{config.entradas.find(e=>e.chave===k.campo)?.opcoes?.map(o=><label key={o.valor} className="flex gap-2 text-xs"><input type="checkbox" checked={k.valores.includes(o.valor)} onChange={e=>saidas((x,j)=>i===j&&x.quando?{...x,quando:{...x.quando,tambem:x.quando.tambem?.map((y,l)=>l===ki?{...y,valores:e.target.checked?[...y.valores,o.valor]:y.valores.filter(v=>v!==o.valor)}:y)}}:x)}/>{o.titulo}</label>)}<Button size="sm" type="button" variant="ghost" onClick={()=>saidas((x,j)=>i===j&&x.quando?{...x,quando:{...x.quando,tambem:x.quando.tambem?.filter((_,l)=>l!==ki)}}:x)}>Remover condição</Button></div>)}{s.quando&&<Button type="button" size="sm" variant="outline" disabled={!config.entradas.some(e=>e.tipo==='opcao'&&e.chave!==s.quando?.campo&&!s.quando?.tambem?.some(k=>k.campo===e.chave))} onClick={()=>{const e=config.entradas.find(e=>e.tipo==='opcao'&&e.chave!==s.quando?.campo&&!s.quando?.tambem?.some(k=>k.campo===e.chave));if(e)saidas((x,j)=>i===j&&x.quando?{...x,quando:{...x.quando,tambem:[...(x.quando.tambem??[]),{campo:e.chave,valores:e.opcoes?.map(o=>o.valor)??[]}]}}:x);}}>Adicionar condição</Button>}{s.quando&&<div><Label>Mensagem quando não aplicável</Label><Input value={s.mensagemNaoAplicavel??''} onChange={e=>saidas((x,j)=>i===j?{...x,mensagemNaoAplicavel:e.target.value||undefined}:x)}/></div>}</div>}
        {!modelo&&i>0&&<div className="rounded border p-2 space-y-2"><Label>Calcular somente se resultado anterior atingir um mínimo (opcional)</Label><Select value={s.quandoMinimo?.chave??'sempre'} onValueChange={v=>saidas((x,j)=>i===j?{...x,quandoMinimo:v==='sempre'?undefined:{chave:v,valor:0}}:x)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="sempre">Sem condição numérica</SelectItem>{config.saidas.slice(0,i).filter(x=>x.formato==='numero').map(x=><SelectItem key={x.chave} value={x.chave}>{x.titulo}</SelectItem>)}</SelectContent></Select>{s.quandoMinimo&&<Input type="number" step="any" value={s.quandoMinimo.valor} onChange={e=>saidas((x,j)=>i===j&&x.quandoMinimo?{...x,quandoMinimo:{...x.quandoMinimo,valor:Number(e.target.value)}}:x)}/>}</div>}
        {s.formato!=='data'&&<div className="grid sm:grid-cols-3 gap-2">
          <div><Label>Mínimo permitido (opcional)</Label><Input type="number" step="any" disabled={!!modelo} value={s.minimo??''} onChange={e=>saidas((x,j)=>i===j?{...x,minimo:e.target.value===''?undefined:Number(e.target.value)}:x)}/></div>
          <div><Label>Máximo permitido (opcional)</Label><Input type="number" step="any" disabled={!!modelo} value={s.maximo??''} onChange={e=>saidas((x,j)=>i===j?{...x,maximo:e.target.value===''?undefined:Number(e.target.value)}:x)}/></div>
          <div><Label>Alerta acima de (opcional)</Label><Input type="number" step="any" disabled={!!modelo} value={s.alertaAcima??''} onChange={e=>saidas((x,j)=>i===j?{...x,alertaAcima:e.target.value===''?undefined:Number(e.target.value)}:x)}/></div>
        </div>}
      </div>)}
    </section>
    {!!config.avisosCondicionais?.length&&<section className="rounded border p-3 space-y-2"><Label>Avisos condicionais</Label>{config.avisosCondicionais.map((a,i)=><div key={i} className="border rounded p-2 space-y-2"><p className="text-xs">{a.quando.campo} · {a.quando.valores.join(', ')}</p><Input value={a.mensagem} onChange={e=>atual({avisosCondicionais:config.avisosCondicionais?.map((x,j)=>i===j?{...x,mensagem:e.target.value}:x)})}/></div>)}</section>}
    <EditorFaixasFormula config={config} onChange={onChange} nhbs={nhbs}/>
    {config.restricoes?.length ? <div className="rounded-lg border border-amber-100 bg-amber-50/30 px-3 py-2 space-y-1"><p className="font-medium text-xs">Validações das entradas</p>{config.restricoes.map((r,i)=><p className="text-xs text-muted-foreground" key={i}>{r.mensagem}</p>)}</div> : null}
    <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
      <h3 className="flex gap-2 items-center font-semibold"><FlaskConical className="w-4 h-4"/> Simulador administrativo — sem dados de pacientes</h3>
      <p className="text-xs text-muted-foreground">Insira dados fictícios para conferir os resultados. Os valores não são salvos, nem enviados ao Firestore.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {config.entradas.filter(entrada=>condicaoOpcoesAtendida(entrada.quando,respostas)).map(entrada=><div key={entrada.chave}>
          <Label>{entrada.titulo}{entrada.unidade?` (${entrada.unidade})`:''}</Label>
          {entrada.tipo==='opcao'?<Select value={respostas[entrada.chave]??''} onValueChange={v=>{setSimulado(false);setRespostas(r=>({...r,[entrada.chave]:v}))}}><SelectTrigger><SelectValue placeholder="Selecione"/></SelectTrigger><SelectContent>{entrada.opcoes?.map(o=><SelectItem key={o.valor} value={o.valor}>{o.titulo}</SelectItem>)}</SelectContent></Select>:<Input aria-label={entrada.titulo} type={entrada.tipo==='data'?'date':'text'} inputMode={entrada.tipo==='data'?undefined:entrada.tipo==='inteiro'?'numeric':'decimal'}
            value={respostas[entrada.chave]??(entrada.chave==='data_referencia'?hojeLocal():'')}
            step={entrada.tipo==='inteiro'?'1':'any'}
            onChange={e=>{setSimulado(false);setRespostas(r=>({...r,[entrada.chave]:e.target.value}))}}/>}
        </div>)}
      </div>
      <Button type="button" disabled={valido.length>0} onClick={()=>{setRespostas(r=>({...r,...(!r.data_referencia&&config.entradas.some(e=>e.chave==='data_referencia')?{data_referencia:hojeLocal()}:{})}));setSimulado(true);}}>
        <CalendarDays className="h-4 w-4 mr-2"/> Calcular exemplo
      </Button>
      {valido.length>0&&<p className="text-sm text-amber-800">Revise a configuração: {valido[0]}</p>}
      <div ref={resultadoRef}>
      {resultado?.ok===false&&<p role="alert" className="rounded-md border border-red-200 p-3 text-sm text-red-700">{resultado.erros.join(' ')}</p>}
      {resultado?.ok&&<div className="space-y-2">{resultado.avisos?.map((av,i)=><p key={i} className="rounded border border-amber-200 bg-amber-50 p-2 text-sm text-amber-900">{av}</p>)}
        {resultado.resultados.map(r=><div key={r.chave} className="rounded-lg bg-white border p-3">
          <p className="text-xs text-muted-foreground">{r.titulo}</p>
          <p className="text-lg font-semibold">{r.texto}{r.unidade?' '+r.unidade:''}</p>
          {r.interpretacao&&<div className={`mt-2 rounded-md border px-3 py-2 ${r.interpretacao.sinalizacao==='normal'?'border-green-200 bg-green-50 text-green-900':r.interpretacao.sinalizacao==='alterado'?'border-red-200 bg-red-50 text-red-900':'border-amber-200 bg-amber-50 text-amber-900'}`}>
            <p className="text-sm font-semibold">{r.interpretacao.titulo} · {r.interpretacao.sinalizacao==='normal'?'Sem alerta por este critério':r.interpretacao.sinalizacao==='alterado'?'Alterado':'Atenção'}</p>
            <p className="text-xs">{r.interpretacao.interpretacao}</p>
            {!!r.interpretacao.nhbIds.length&&<p className="text-xs mt-1">NHBs sugeridas: {r.interpretacao.nhbIds.map(id=>nhbs.find(n=>n.id===id)?.tituloSubconjunto??'Não localizada').join(', ')}</p>}
          </div>}
          {!r.interpretacao&&r.formato==='numero'&&<p className="mt-1 text-xs text-muted-foreground">Nenhuma faixa de referência correspondente. Interpretar conforme contexto clínico.</p>}
          {r.alerta&&<p className="text-xs text-amber-700">{r.alerta}</p>}
        </div>)}
        <p className="text-xs text-muted-foreground">{modelo==='ig_comparar'?'As estimativas são comparadas sem escolher automaticamente o método válido. Avaliar qualidade e data da USG, confiabilidade da DUM e protocolo.':modelo==='ig_usg'?'A projeção da ultrassonografia não define automaticamente a melhor datação obstétrica.':modelo==='ig_dum'?'A datação pela DUM exige avaliação de sua confiabilidade e eventual confronto com exames.':'Resultado matemático simulado: interpretar conforme o protocolo e a avaliação clínica, sem atribuição automática de diagnósticos.'}</p>
      </div>}
      </div>
    </section>
  </div>;
}
