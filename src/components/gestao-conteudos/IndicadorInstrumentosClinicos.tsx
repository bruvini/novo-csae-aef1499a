import {useEffect,useMemo,useState} from 'react';
import {Calculator,ArrowRight} from 'lucide-react';
import {collection,onSnapshot} from 'firebase/firestore';
import {db} from '@/services/firebase';
import {useAuth} from '@/contexts/AuthContext';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
import {Skeleton} from '@/components/ui/skeleton';
import {Button} from '@/components/ui/button';
import type {InstrumentoRegistro} from '@/types/instrumentosClinicos';
import {resumirIndicadoresInstrumentos} from '@/utils/indicadoresInstrumentosClinicos';
import {CATALOGO_MOTORES} from '@/domain/instrumentosClinicos/motores';

export default function IndicadorInstrumentosClinicos({onAbrir}:{onAbrir?:()=>void}){
 const {sessionData}=useAuth();
 const permitido=Boolean(sessionData?.ehAdmin||(sessionData?.gestorConteudos&&sessionData.paginasPermitidas?.includes('GestaoConteudos')));
 const [registros,setRegistros]=useState<InstrumentoRegistro[]|null>(null);
 const [erro,setErro]=useState(false);
 const [tentativa,setTentativa]=useState(0);
 useEffect(()=>{
  setRegistros(null);setErro(false);
  if(!permitido||!sessionData?.uid)return;
  return onSnapshot(collection(db,'instrumentosClinicos'),snap=>{
   setRegistros(snap.docs.map(d=>({...d.data(),id:d.id}) as InstrumentoRegistro));setErro(false);
  },()=>{setRegistros(null);setErro(true);});
 },[permitido,sessionData?.uid,tentativa]);
 // Data civil de Brasília/Florianópolis, independente do fuso do navegador.
 const hoje=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const resumo=useMemo(()=>registros===null?null:resumirIndicadoresInstrumentos(registros,hoje),[registros,hoje]);
 if(!permitido)return null;
 return <Card className="min-w-0 h-full">
  <CardHeader className="grid grid-cols-[1fr_auto] items-start gap-2 pb-2">
   <CardTitle className="text-sm font-medium leading-snug">Escalas e Calculadoras</CardTitle><Calculator className="h-4 w-4 shrink-0 text-indigo-600"/>
  </CardHeader>
  <CardContent className="space-y-2">
   {erro?<><p className="text-xs text-muted-foreground">Não foi possível consultar o catálogo.</p><Button type="button" variant="outline" size="sm" onClick={()=>setTentativa(n=>n+1)}>Tentar novamente</Button></>:!resumo?<><Skeleton className="h-8 w-16"/><Skeleton className="h-3 w-full"/></>:<>
    <div className="text-2xl font-bold tabular-nums">{resumo.publicados}</div>
    <p className="text-xs text-muted-foreground">Instrumentos publicados · {resumo.motoresUsados}/{resumo.totalMotores} motores</p>
    <p className="text-xs text-muted-foreground">{resumo.comRascunho} com rascunho · {resumo.apenasArquivados} somente arquivado(s)</p>
    <p className="text-xs text-muted-foreground">{resumo.semPrazo} sem prazo de revisão · {resumo.vencidas} vencida(s)</p>
    <details className="text-xs"><summary className="cursor-pointer text-muted-foreground">Por motor</summary><div className="pt-2 space-y-1">{CATALOGO_MOTORES.map(m=><div key={m.id} className="flex justify-between gap-2"><span>{m.titulo}</span><strong>{resumo.porMotor[m.id]}</strong></div>)}</div></details>
   </>}
   {onAbrir&&<Button type="button" variant="link" size="sm" className="px-0 h-auto text-xs" onClick={onAbrir}>Ver catálogo <ArrowRight className="ml-1 h-3 w-3"/></Button>}
  </CardContent>
 </Card>;
}
