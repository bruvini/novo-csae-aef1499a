import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Checkbox} from '@/components/ui/checkbox';
import {Badge} from '@/components/ui/badge';
import {listarInstrumentosClinicos,migrarModeloEmRascunho} from '@/services/bancodados/instrumentosClinicosDB';
import {planejarMigracaoModelos,coberturaModelosComplementares,type CoberturaModelo,type ItemMigracao} from '@/domain/instrumentosClinicos/migracaoModelos';
type Resultado={id:string;titulo:string;ok:boolean;mensagem:string};
export default function MigracaoModelosModal({open,onOpenChange,uid,nome,onConcluir}:{open:boolean;onOpenChange:(v:boolean)=>void;uid:string;nome:string;onConcluir:()=>Promise<void>}){
 const [itens,setItens]=useState<ItemMigracao[]|null>(null),[selecionados,setSelecionados]=useState<string[]>([]),[ocupado,setOcupado]=useState(false),[erro,setErro]=useState(''),[resultados,setResultados]=useState<Resultado[]>([]),[total,setTotal]=useState(0);
 const [cobertura,setCobertura]=useState<CoberturaModelo[]>([]);
 const elegiveis=(itens??[]).filter(i=>i.acao!=='manual');
 async function consultar(){
  setOcupado(true);setErro('');setItens(null);setResultados([]);setTotal(0);
  try{const registros=await listarInstrumentosClinicos();const lista=planejarMigracaoModelos(registros);setCobertura(coberturaModelosComplementares(registros,lista));setItens(lista);setSelecionados(lista.filter(i=>i.acao!=='manual').map(i=>i.serieId));}
  catch(e){setErro(e instanceof Error?e.message:'Falha ao consultar catálogo.');}
  finally{setOcupado(false);}
 }
 async function executar(){
  if(ocupado)return;
  const fila=elegiveis.filter(i=>selecionados.includes(i.serieId));if(!fila.length)return;
  setOcupado(true);setErro('');setTotal(fila.length);setResultados([]);
  const feitos:Resultado[]=[];
  try{
   for(const item of fila){
    try{await migrarModeloEmRascunho(item,uid,nome);feitos.push({id:item.serieId,titulo:item.titulo,ok:true,mensagem:'Rascunho v'+item.versaoDestino+' preparado.'});}
    catch(e){feitos.push({id:item.serieId,titulo:item.titulo,ok:false,mensagem:e instanceof Error?e.message:'Falha na transação.'});}
    setResultados([...feitos]);
   }
   setSelecionados([]);await onConcluir();
  }catch(e){setErro('A atualização da tabela falhou. Os resultados das transações acima continuam válidos; consulte novamente antes de tentar.');}
  finally{setOcupado(false);}
 }
 function fechar(v:boolean){if(!v&&!ocupado){setItens(null);setResultados([]);setTotal(0);setErro('');setSelecionados([]);onOpenChange(false);}}
 return <Dialog open={open} onOpenChange={fechar}><DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
 <DialogHeader><DialogTitle>Atualizar modelos disponíveis</DialogTitle><DialogDescription>Preparar novas versões em lote, sem publicar ou alterar as versões publicadas.</DialogDescription></DialogHeader>
 <p className="text-sm">A consulta considera todo o catálogo, independentemente dos filtros da tabela. Somente conversões já implementadas são propostas. Rascunhos alterados e métodos com personalizações incompatíveis ficam protegidos.</p>
 {erro&&<p role="alert" className="text-sm text-red-700">{erro}</p>}
 {itens===null&&!total&&<Button disabled={ocupado} onClick={()=>void consultar()}>{ocupado?'Consultando…':'Consultar atualizações'}</Button>}
 {itens!==null&&total===0&&<>
 <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium">{elegiveis.length} atualização(ões) automática(s) · {itens.length-elegiveis.length} para revisão manual</p>{elegiveis.length>0&&<Button size="sm" variant="ghost" onClick={()=>setSelecionados(selecionados.length===elegiveis.length?[]:elegiveis.map(i=>i.serieId))}>{selecionados.length===elegiveis.length?'Desmarcar todas':'Selecionar todas'}</Button>}</div>
 {!itens.length&&<p className="text-sm text-muted-foreground">Nenhuma migração disponível nesta versão do sistema. Os outros instrumentos permanecem como estão.</p>}
 {itens.map(i=><div className="rounded border p-3 flex gap-3 items-start" key={i.serieId}>
 {i.acao!=='manual'&&<Checkbox checked={selecionados.includes(i.serieId)} onCheckedChange={v=>setSelecionados(s=>v?[...new Set([...s,i.serieId])]:s.filter(x=>x!==i.serieId))}/>}
 <div className="flex-1 space-y-1"><p className="font-medium text-sm">{i.titulo}</p><p className="text-xs text-muted-foreground">{i.tipo==='nativo'?'Editor nativo parametrizável':'Atualização cardiovascular v2'} · v{i.origem.versao} → v{i.versaoDestino}</p><p className="text-xs">{i.motivo}</p>{i.definicao&&<p className="text-xs text-muted-foreground">Protocolos, NHBs e histórico preservados; revisão científica a confirmar.</p>}</div><Badge variant="secondary">{i.acao==='criar'?'Nova versão':i.acao==='reaproveitar'?'Reaproveitar':'Manual'}</Badge></div>)}
 <details className="rounded border p-3" open><summary className="font-semibold cursor-pointer text-sm">Acompanhamento dos {cobertura.length} modelos complementares · {cobertura.filter(c=>c.situacao==='parametrizavel').length} já convertidos</summary>
 <p className="text-xs text-muted-foreground mt-2">Conversão técnica não equivale a homologação clínica. Uma atualização cardiovascular v2 não conta como conversão integral.</p>
 <div className="divide-y mt-2">{cobertura.map(c=><div key={c.id} className="py-2 flex gap-2 items-start"><div className="flex-1"><p className="text-sm font-medium">{c.titulo}</p><p className="text-xs text-muted-foreground">{c.detalhe}</p></div><Badge variant="secondary">{{parametrizavel:'Convertido',disponivel:'Disponível',manual:'Revisão manual',pendente:'Pendente',nao_cadastrado:'Não cadastrado',arquivado:'Arquivado'}[c.situacao]}</Badge></div>)}</div></details>
 </>}
 {total>0&&<div className="space-y-2" role="status"><p className="font-medium text-sm">{resultados.length}/{total} processado(s) · {resultados.filter(r=>r.ok).length} preparado(s)</p><progress className="w-full" value={resultados.length} max={total}/>{resultados.map(r=><div key={r.id} className="border rounded p-2 text-sm"><p className="font-medium">{r.titulo}</p><p className={r.ok?'text-green-700 text-xs':'text-amber-800 text-xs'}>{r.mensagem}</p></div>)}{!ocupado&&<p className="text-xs">Nenhuma versão foi publicada. Revise os rascunhos na tabela. Para retomar falhas ou conferir pendências, consulte novamente.</p>}</div>}
 <div className="flex justify-end flex-wrap gap-2"><Button variant="outline" disabled={ocupado} onClick={()=>fechar(false)}>Fechar</Button>{itens!==null&&total===0&&<Button variant="outline" disabled={ocupado} onClick={()=>void consultar()}>Atualizar prévia</Button>}{total===0&&itens!==null&&<Button disabled={ocupado||!selecionados.length} onClick={()=>void executar()}>Preparar {selecionados.length} rascunho(s)</Button>}{total>0&&!ocupado&&<Button onClick={()=>void consultar()}>Consultar novamente</Button>}</div>
 </DialogContent></Dialog>;
}
