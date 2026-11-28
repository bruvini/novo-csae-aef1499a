import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Checkbox} from '@/components/ui/checkbox';
import {Textarea} from '@/components/ui/textarea';
import {saidasGuiadas,type FaixaResultadoGuiado} from '@/domain/instrumentosClinicos/interpretacoesGuiadas';
import type {ConfiguracaoGuiada} from '@/domain/instrumentosClinicos/modelosGuiados';
import type {ReferenciaClinica} from '@/types/instrumentosClinicos';
export default function EditorInterpretacoesGuiadas({config,onChange,nhbs}:{config:ConfiguracaoGuiada;onChange:(v:ConfiguracaoGuiada)=>void;nhbs:ReferenciaClinica[]}){
 const [busca,setBusca]=useState('');
 const saidas=saidasGuiadas(config.metodo,config.versaoEsquema),faixas=config.faixasResultado??[];
 if(!saidas.length)return null;
 const update=(i:number,patch:Partial<FaixaResultadoGuiado>)=>onChange({...config,faixasResultado:faixas.map((f,j)=>i===j?{...f,...patch}:f)});
 return <section className="rounded-lg border bg-white p-3 space-y-3">
 <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold text-sm">Faixas de interpretação configuráveis</h4><Button type="button" size="sm" variant="outline" disabled={faixas.length>=30} onClick={()=>onChange({...config,faixasResultado:[...faixas,{id:crypto.randomUUID(),saida:saidas[0],incluiMinimo:true,incluiMaximo:false,titulo:'',interpretacao:'',sinalizacao:'atencao',nhbIds:[]}]})}>Adicionar faixa</Button></div>
 <p className="text-xs text-muted-foreground">Interpretação adicional por resultado calculado, com limites inclusivos/exclusivos explícitos e NHBs próprias. Não altera equações, elegibilidade ou alertas normativos. Use somente faixas justificadas nas fontes científicas.</p>
 {!faixas.length&&<p className="text-xs">Nenhuma faixa institucional cadastrada. O resultado de referência permanece disponível.</p>}
 {faixas.map((f,i)=><div className="rounded border p-3 space-y-2" key={f.id}>
 <div className="flex justify-between items-center"><p className="text-xs font-medium">Faixa {i+1}</p><Button type="button" size="sm" variant="ghost" onClick={()=>onChange({...config,faixasResultado:faixas.filter((_,j)=>i!==j)})}>Remover</Button></div>
 <div><Label>Resultado calculado</Label><select aria-label="Resultado calculado" className="w-full rounded border bg-background h-9 px-2 text-sm" value={f.saida} onChange={e=>update(i,{saida:e.target.value})}>{saidas.map(s=><option key={s}>{s}</option>)}</select></div>
 <div className="grid grid-cols-2 gap-2">{(['minimo','maximo'] as const).map(k=><div key={k}><Label>{k==='minimo'?'Mínimo':'Máximo'} (opcional)</Label><Input type="number" step="any" value={f[k]??''} onChange={e=>update(i,{[k]:e.target.value===''?undefined:Number(e.target.value)})}/><label className="flex gap-2 items-center text-xs mt-1"><Checkbox checked={k==='minimo'?f.incluiMinimo:f.incluiMaximo} onCheckedChange={v=>update(i,k==='minimo'?{incluiMinimo:!!v}:{incluiMaximo:!!v})}/> Incluir limite</label></div>)}</div>
 <div><Label>Título</Label><Input value={f.titulo} maxLength={180} onChange={e=>update(i,{titulo:e.target.value})}/></div>
 <div><Label>Significado e orientação</Label><Textarea value={f.interpretacao} maxLength={1500} rows={2} onChange={e=>update(i,{interpretacao:e.target.value})}/></div>
 <div><Label>Sinalização</Label><select className="w-full rounded border bg-background h-9 px-2 text-sm" value={f.sinalizacao} onChange={e=>update(i,{sinalizacao:e.target.value as FaixaResultadoGuiado['sinalizacao'],...(e.target.value==='normal'?{nhbIds:[]}: {})})}><option value="normal">Referência / sem alerta adicional</option><option value="atencao">Atenção</option><option value="alterado">Alterado</option></select></div>
 {f.sinalizacao!=='normal'&&<div><Label>NHBs desta faixa</Label><Input placeholder="Filtrar NHBs" value={busca} onChange={e=>setBusca(e.target.value)}/><div className="max-h-28 overflow-y-auto border rounded p-2">{nhbs.filter(n=>n.tituloSubconjunto.toLowerCase().includes(busca.toLowerCase())).map(n=><label className="flex gap-2 text-xs mb-1" key={n.id}><Checkbox checked={f.nhbIds.includes(n.id)} onCheckedChange={v=>update(i,{nhbIds:v?[...f.nhbIds,n.id]:f.nhbIds.filter(id=>id!==n.id)})}/>{n.tituloSubconjunto}</label>)}</div></div>}
 </div>)}
 </section>;
}
