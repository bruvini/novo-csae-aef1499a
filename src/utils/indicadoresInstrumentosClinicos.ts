import type {InstrumentoRegistro,TipoInstrumentoClinico} from '@/types/instrumentosClinicos';
import {CATALOGO_MOTORES} from '@/domain/instrumentosClinicos/motores';

type RegistroResumo=Pick<InstrumentoRegistro,'id'|'serieId'|'versao'|'estado'|'tipoMotor'|'proximaRevisaoCientifica'>;
/** Contagem por série. Última versão publicada não arquivada; rascunhos
 * de novas versões não ocultam publicações vigentes. Histórico não infla totais. */
export function resumirIndicadoresInstrumentos(registros:RegistroResumo[],hoje:string){
 const publicados=new Map<string,RegistroResumo>(),rascunhos=new Set<string>(),ativos=new Set<string>(),arquivados=new Set<string>();
 for(const r of registros){
  const serie=r.serieId||r.id;
  if(r.estado==='publicado'){
   ativos.add(serie);
   const anterior=publicados.get(serie);if(!anterior||r.versao>anterior.versao)publicados.set(serie,r);
  }else if(r.estado==='rascunho'){ativos.add(serie);rascunhos.add(serie);}
  else if(r.estado==='arquivado')arquivados.add(serie);
 }
 const porMotor=Object.fromEntries(CATALOGO_MOTORES.map(m=>[m.id,0])) as Record<TipoInstrumentoClinico,number>;
 let semPrazo=0,vencidas=0;
 for(const r of publicados.values()){
  if(Object.prototype.hasOwnProperty.call(porMotor,r.tipoMotor))porMotor[r.tipoMotor]++;
  const data=r.proximaRevisaoCientifica;
  if(!data)semPrazo++;else if(data<hoje)vencidas++;
 }
 return {totalAtivos:ativos.size,publicados:publicados.size,comRascunho:rascunhos.size,apenasArquivados:[...arquivados].filter(s=>!ativos.has(s)).length,motoresUsados:Object.values(porMotor).filter(n=>n>0).length,totalMotores:CATALOGO_MOTORES.length,porMotor,semPrazo,vencidas};
}
