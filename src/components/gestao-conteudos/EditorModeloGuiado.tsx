import {useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Checkbox} from '@/components/ui/checkbox';
import {executarGuiado,modeloGuiado,idadeGuiada,type ConfiguracaoGuiada,type RetornoGuiado} from '@/domain/instrumentosClinicos/modelosGuiados';
import type {ReferenciaClinica,TipoInstrumentoClinico} from '@/types/instrumentosClinicos';
const estilo='h-10 w-full rounded-md border bg-background px-3 text-sm';
export default function EditorModeloGuiado({config,motor,onChange,nhbs}:{config:ConfiguracaoGuiada;motor:TipoInstrumentoClinico;onChange:(v:ConfiguracaoGuiada)=>void;nhbs:ReferenciaClinica[]}){
 const m=modeloGuiado(config.metodo);
 const [dados,setDados]=useState<Record<string,string>>({}),[busca,setBusca]=useState(''),[r,setR]=useState<RetornoGuiado|null>(null),[dn,setDn]=useState(''),[dia,setDia]=useState(''),[porData,setPorData]=useState(false);
 useEffect(()=>{setDados({});setR(null);setDn('');setDia('');setPorData(false);},[config.metodo]);
 useEffect(()=>{setR(null);},[dados,config,porData,dn,dia]);
 if(!m)return <p className="text-red-600 text-sm">Método clínico não reconhecido.</p>;
 const temIdade=m.entradas.some(c=>c.id==='idade'),idade=porData?idadeGuiada(dn,dia):null;
 const simular=()=>{
  const entradas:Record<string,unknown>={};
  for(const c of m.entradas){const s=(dados[c.id]??'').trim();entradas[c.id]=c.id==='idade'&&porData?idade:c.tipo==='numero'?/^-?\d+(?:[.,]\d+)?$/.test(s)?Number(s.replace(',','.')):NaN:s;}
  setR(executarGuiado(config,motor,entradas));
 };
 return <div className="space-y-4">
 <section className="rounded border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
  <h3 className="font-semibold">4. Método clínico guiado</h3><p className="font-medium text-sm">{m.titulo}</p><p className="text-xs">{m.descricao}</p>
  <p className="text-xs text-muted-foreground">Versão 1 · parâmetros e operações fixos, auditáveis no repositório. A revisão de metadados, fontes e NHBs é livre; mudanças de algoritmo exigem versão técnica validada.</p>
  {m.alertaRevisao&&<div className="rounded border border-amber-300 bg-amber-50 p-3 text-xs"><p className="font-semibold">Ponto de revisão científica</p><p>{m.alertaRevisao}</p></div>}
  {m.externo&&<a className="text-sm text-blue-700 underline" href={m.externo} target="_blank" rel="noopener noreferrer">Abrir fonte / ferramenta oficial (nova aba)</a>}
  <details><summary className="cursor-pointer text-sm font-medium">Ver entradas e critérios do método</summary><div className="pt-2 space-y-2">{m.entradas.map(c=><div key={c.id} className="border-b pb-2 text-xs"><p className="font-semibold">{c.titulo}</p>{c.tipo==='numero'&&<p>Limites de entrada: {c.min} a {c.max} {c.unidade}{c.inteiro?' · inteiro':''} (validação de entrada, não intervalo de normalidade).</p>}{c.opcoes&&<p>{c.opcoes.map(o=>o.titulo).join(' · ')}</p>}{c.ajuda&&<p>{c.ajuda}</p>}</div>)}</div></details>
  <Label>NHBs sugeridas nos resultados de atenção</Label><Input value={busca} placeholder="Filtrar NHBs" onChange={e=>setBusca(e.target.value)}/>
  <div className="max-h-32 overflow-y-auto bg-white border rounded p-2 space-y-1">{nhbs.filter(n=>n.tituloSubconjunto.toLowerCase().includes(busca.toLowerCase())).map(n=><label key={n.id} className="flex gap-2 text-xs"><Checkbox checked={config.nhbIds.includes(n.id)} onCheckedChange={v=>onChange({...config,nhbIds:v?[...config.nhbIds,n.id]:config.nhbIds.filter(id=>id!==n.id)})}/>{n.tituloSubconjunto}</label>)}</div>
 </section>
 <section className="rounded border p-4 space-y-3"><h3 className="font-semibold">5. Simular instrumento (sem registrar dados clínicos)</h3><p className="text-xs">{m.instrucoes}</p>
 {temIdade&&<div className="rounded border p-3 space-y-2"><label className="flex gap-2 text-sm"><Checkbox checked={porData} onCheckedChange={v=>setPorData(!!v)}/> Calcular idade pela DN</label>{porData&&<><div className="grid grid-cols-2 gap-2"><div><Label>Nascimento</Label><Input type="date" value={dn} onChange={e=>setDn(e.target.value)}/></div><div><Label>Data da avaliação</Label><Input type="date" value={dia} onChange={e=>setDia(e.target.value)}/></div></div><p className="text-xs">{idade===null?'Informe datas civis válidas.':idade+' anos completos'}</p></>}</div>}
 <div className="grid sm:grid-cols-2 gap-3">{m.entradas.filter(c=>!(porData&&c.id==='idade')).map(c=><div key={c.id} className={c.ajuda&&c.ajuda.length>250?'sm:col-span-2':''}><Label>{c.titulo}{c.unidade?' ('+c.unidade+')':''}</Label>{c.ajuda&&<details className="text-xs text-muted-foreground mb-1"><summary className="cursor-pointer">Consultar critérios</summary><p className="mt-1">{c.ajuda}</p></details>}{c.tipo==='numero'?<Input inputMode="decimal" value={dados[c.id]??''} onChange={e=>setDados(d=>({...d,[c.id]:e.target.value}))}/>:<select className={estilo} aria-label={c.titulo} value={dados[c.id]??''} onChange={e=>setDados(d=>({...d,[c.id]:e.target.value}))}><option value="">Selecione</option>{c.opcoes?.map(o=><option key={o.valor} value={o.valor}>{o.titulo}</option>)}</select>}</div>)}</div>
 <Button type="button" onClick={simular}>{m.id.endsWith('_externo')?'Conferir resultado informado':'Executar simulação'}</Button>
 {r&&<div role="status" className={'rounded border p-3 space-y-2 '+(r.estado!=='calculado'||r.atencao?'border-amber-300 bg-amber-50':'bg-slate-50')}><p className="font-semibold">{r.titulo}</p>{r.valores&&<div className="grid sm:grid-cols-2 gap-2">{r.valores.map((x,i)=><div key={i} className="bg-white border rounded p-2"><p className="text-xs text-muted-foreground">{x.rotulo}</p><p className="font-semibold">{x.valor}</p></div>)}</div>}{r.detalhes.map((d,i)=><p key={i} className="text-sm">{d}</p>)}{r.nhbIds.length>0&&<p className="text-xs">NHBs sugeridas: {r.nhbIds.map(id=>nhbs.find(n=>n.id===id)?.tituloSubconjunto??'Não localizada').join(', ')}</p>}</div>}
 </section></div>;
}
