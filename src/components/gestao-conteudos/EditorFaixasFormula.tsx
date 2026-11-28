import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ConfiguracaoFormulaClinica, FaixaReferenciaFormula } from '@/domain/instrumentosClinicos/motores';
import type { ReferenciaClinica } from '@/types/instrumentosClinicos';

type Props = {config: ConfiguracaoFormulaClinica; onChange:(v:ConfiguracaoFormulaClinica)=>void; nhbs:ReferenciaClinica[]};

const normalizar=(texto:string)=>texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const numeroTexto=(v:number|undefined)=>v===undefined?'':String(v);
function CampoLimite({valor,onCommit,descricao}:{valor:number|undefined;onCommit:(n:number|undefined)=>void;descricao:string}){
  const [texto,setTexto]=useState(numeroTexto(valor));
  const [invalido,setInvalido]=useState(false);
  useEffect(()=>{if(valor===undefined||Number.isFinite(valor)){setTexto(numeroTexto(valor));setInvalido(false);}},[valor]);
  const confirmar=()=>{
    const valorDigitado=texto.trim().replace(',','.');
    if(!valorDigitado){onCommit(undefined);setInvalido(false);return;}
    if(!/^-?\d+(?:\.\d+)?$/.test(valorDigitado)){
      setInvalido(true);onCommit(Number.NaN);return;
    }
    onCommit(Number(valorDigitado));
    setInvalido(false);
  };
  return <>
    <Input inputMode="decimal" type="text" aria-label={descricao} placeholder="Sem limite"
      value={texto} onChange={event=>{setTexto(event.target.value);setInvalido(false);}}
      onBlur={confirmar}/>
    {invalido&&<p role="alert" className="text-xs text-red-700">Digite um número válido (ex.: 18,5).</p>}
  </>;
}
const rotuloSinalizacao:Record<FaixaReferenciaFormula['sinalizacao'],string>={
  normal:'Normal / sem alteração por este critério',
  alterado:'Alteração / resultado fora da referência',
  atencao:'Requer atenção / revisão clínica',
};

export default function EditorFaixasFormula({config,onChange,nhbs}:Props) {
  const [buscas,setBuscas]=useState<Record<string,string>>({});
  const saidasNumericas=useMemo(()=>config.saidas.filter(s=>s.formato==='numero'),[config.saidas]);
  const faixas=config.interpretacoes??[];
  const atualizar=(novo:FaixaReferenciaFormula[])=>onChange({...config,interpretacoes:novo});
  const editar=(id:string,patch:Partial<FaixaReferenciaFormula>)=>atualizar(faixas.map(f=>f.id===id?{...f,...patch}:f));
  const adicionar=(chaveSaida:string)=>atualizar([...faixas,{
    id:'faixa_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8),
    chaveSaida,titulo:'',interpretacao:'',sinalizacao:'atencao',nhbIds:[],
  }]);
  if(!saidasNumericas.length)return <section className="space-y-2 border-t pt-3">
    <h3 className="font-semibold">7. Interpretação e valores de referência</h3>
    <p className="text-sm text-muted-foreground">Este modelo apresenta datas ou semanas/dias. A normalidade gestacional não é determinada por um limite numérico isolado. As referências e a decisão clínica permanecem nas orientações e fontes do instrumento.</p>
  </section>;
  return <section className="space-y-4 border-t pt-3">
    <div className="space-y-1">
      <h3 className="font-semibold">7. Interpretação e valores de referência</h3>
      <p className="text-xs text-muted-foreground">Cadastre faixas apenas quando houver critério científico aplicável. Os limites podem ser inclusivos ou exclusivos. Por padrão, mínimo inclusivo e máximo exclusivo. O resultado é classificado antes do arredondamento. Nenhuma NHB ou diagnóstico será selecionado automaticamente.</p>
    </div>
    {saidasNumericas.map(saida=>{
      const itens=faixas.filter(f=>f.chaveSaida===saida.chave);
      return <div key={saida.chave} className="space-y-3 rounded-lg border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">{saida.titulo}</p>
            <p className="text-xs text-muted-foreground">Unidade: {saida.unidade||'adimensional'} · {itens.length} faixa(s)</p>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={faixas.length>=40} onClick={()=>adicionar(saida.chave)}>
            <Plus className="mr-1 h-4 w-4"/> Adicionar faixa
          </Button>
        </div>
        {itens.length===0&&<div className="rounded-md bg-slate-50 p-3 text-xs text-muted-foreground">
          Sem faixa cadastrada: este resultado será exibido numericamente, sem concluir que está normal ou alterado. Útil para cálculos como pressão arterial média estimada ou diferença entre datas, que não têm corte universal aplicável.
        </div>}
        {itens.map((f,i)=><div key={f.id} className="space-y-3 rounded-lg border bg-slate-50/40 p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium">Faixa {i+1}</p>
            <Button type="button" size="icon" variant="ghost" aria-label="Remover faixa" onClick={()=>atualizar(faixas.filter(x=>x.id!==f.id))}>
              <Trash2 className="h-4 w-4 text-red-600"/>
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div><Label>Mínimo</Label><CampoLimite descricao="Limite mínimo" valor={f.minimo} onCommit={minimo=>editar(f.id,{minimo})}/><label className="flex gap-1 items-center text-xs"><Checkbox checked={f.incluiMinimo!==false} onCheckedChange={v=>editar(f.id,{incluiMinimo:!!v})}/> Incluir mínimo</label></div>
            <div><Label>Máximo</Label><CampoLimite descricao="Limite máximo" valor={f.maximo} onCommit={maximo=>editar(f.id,{maximo})}/><label className="flex gap-1 items-center text-xs"><Checkbox checked={f.incluiMaximo===true} onCheckedChange={v=>editar(f.id,{incluiMaximo:!!v})}/> Incluir máximo</label></div>
            <div><Label>Sinalização</Label>
              <Select value={f.sinalizacao} onValueChange={v=>editar(f.id,{sinalizacao:v as FaixaReferenciaFormula['sinalizacao'],nhbIds:v==='normal'?[]:f.nhbIds})}>
                <SelectTrigger><SelectValue/></SelectTrigger>
                <SelectContent>
                  {Object.entries(rotuloSinalizacao).map(([v,t])=><SelectItem key={v} value={v}>{t}</SelectItem>)}
                </SelectContent>
              </Select></div>
          </div>
          <div><Label>Nome da classificação *</Label><Input maxLength={180} value={f.titulo} placeholder="Ex.: Sobrepeso"
            onChange={ev=>editar(f.id,{titulo:ev.target.value})}/></div>
          <div><Label>Interpretação e orientação clínica *</Label>
            <Textarea rows={2} maxLength={1500} value={f.interpretacao}
              onChange={ev=>editar(f.id,{interpretacao:ev.target.value})}/></div>
          {f.sinalizacao!=='normal'&&nhbs.length>0&&<details className="rounded-md border bg-white p-2">
            <summary className="cursor-pointer text-xs font-medium">NHBs sugeridas (opcional) · {f.nhbIds.length} selecionada(s)</summary>
            <Input className="mt-2" value={buscas[f.id]??''} placeholder="Pesquisar NHB"
              onChange={ev=>setBuscas(prev=>({...prev,[f.id]:ev.target.value}))}/>
            <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
              {nhbs.filter(n=>normalizar(n.tituloSubconjunto).includes(normalizar(buscas[f.id]??''))).map(n=><label key={n.id} className="flex cursor-pointer items-start gap-2 text-xs">
                <Checkbox checked={f.nhbIds.includes(n.id)} onCheckedChange={checked=>editar(f.id,{nhbIds:checked?[...f.nhbIds,n.id]:f.nhbIds.filter(id=>id!==n.id)})}/>
                {n.tituloSubconjunto}
              </label>)}
            </div>
          </details>}
        </div>)}
      </div>;
    })}
  </section>;
}
