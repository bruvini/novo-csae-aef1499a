import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, Eye, Pencil, Plus, RotateCcw, Search, Layers, FilterX, BookOpen, CalendarClock, Trash2, Archive, ArchiveRestore } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ehNHB, ehProtocolo, criarNovaVersao, obterInstrumento, listarInstrumentosClinicos, listarReferenciasClinicas, excluirRascunhoInstrumento, arquivarInstrumentoPublicado, restaurarInstrumentoArquivado } from '@/services/bancodados/instrumentosClinicosDB';
import { filtrarInstrumentos, obterNomes, revisarSituacao, selecionarVersoesVisiveis } from '@/utils/instrumentosClinicos';
import type { InstrumentoRegistro, ReferenciaClinica } from '@/types/instrumentosClinicos';
import FormularioInstrumento from './FormularioInstrumento';
import MigracaoModelosModal from './MigracaoModelosModal';
import ImagemApoioInstrumento from './ImagemApoioInstrumento';
import {imagemApoio} from '@/utils/imagemInstrumento';
import { nhbsGuiado, modeloGuiado, modeloGuiadoConfigurado } from '@/domain/instrumentosClinicos/modelosGuiados';
import { nhbsCurva, INDICADORES_OMS } from '@/domain/instrumentosClinicos/curvasOMS';
import { nhbsTabela, faixaTabelaTexto } from '@/domain/instrumentosClinicos/tabelaReferencia';
import { nhbsClassificador } from '@/domain/instrumentosClinicos/classificador';
import { CATALOGO_MOTORES, informacoesMotor } from '@/domain/instrumentosClinicos/motores';

function formatarData(value: InstrumentoRegistro['atualizadoEm'] | undefined): string {
  try {
    return value?.toDate().toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) ?? '—';
  } catch { return '—'; }
}
function situacaoRevisao(data: string) {
  const estado=revisarSituacao(data);
  return estado==='pendente'?'Revisão prevista vencida':estado==='em_dia'?'Revisão prevista em dia':'Sem prazo de revisão';
}
export default function InstrumentosClinicos() {
  const { sessionData } = useAuth();
  const { toast } = useToast();
  const [registros,setRegistros]=useState<InstrumentoRegistro[]>([]);
  const [referencias,setReferencias]=useState<ReferenciaClinica[]>([]);
  const [loading,setLoading]=useState(true);
  const [erro,setErro]=useState('');
  const [busca,setBusca]=useState('');
  const [protocoloId,setProtocoloId]=useState('todos');
  const [nhbId,setNhbId]=useState('todos');
  const [estado,setEstado]=useState('todos');
  const [revisao,setRevisao]=useState('todos');
  const [motor,setMotor]=useState('todos');
  const [mostrarHistorico,setMostrarHistorico]=useState(false);
  const [formOpen,setFormOpen]=useState(false);
  const [migracaoOpen,setMigracaoOpen]=useState(false);
  const [edicao,setEdicao]=useState<InstrumentoRegistro | null>(null);
  const [visualizacao,setVisualizacao]=useState<InstrumentoRegistro | null>(null);
  const [busy,setBusy]=useState(false);
  const [abrindoNovo,setAbrindoNovo]=useState(false);
  const [acaoPendente,setAcaoPendente]=useState<{registro:InstrumentoRegistro;tipo:'excluir'|'arquivar'|'restaurar'} | null>(null);
  const podeGerenciar=Boolean(sessionData?.ehAdmin || (sessionData?.gestorConteudos && sessionData.paginasPermitidas?.includes('GestaoConteudos')));

  const carregar=useCallback(async():Promise<boolean>=>{
    setLoading(true);setErro('');
    try {
      const [instrumentos,refs]=await Promise.all([listarInstrumentosClinicos(),listarReferenciasClinicas()]);
      setRegistros(instrumentos);setReferencias(refs);
      return true;
    } catch(e) {
      setErro(e instanceof Error?e.message:'Erro ao carregar o catálogo.');
      return false;
    } finally { setLoading(false); }
  },[]);
  useEffect(()=>{ if(podeGerenciar) void carregar();else setLoading(false);},[carregar,podeGerenciar]);
  const protocolos=useMemo(()=>referencias.filter(ehProtocolo).sort((a,b)=>(a.volumeProtocolo??999)-(b.volumeProtocolo??999)||a.tituloSubconjunto.localeCompare(b.tituloSubconjunto)),[referencias]);
  const nhbs=useMemo(()=>referencias.filter(ehNHB).sort((a,b)=>a.tituloSubconjunto.localeCompare(b.tituloSubconjunto)),[referencias]);
  const maisRecentes=useMemo(()=>selecionarVersoesVisiveis(registros,estado,mostrarHistorico),[registros,estado,mostrarHistorico]);
  const filtrados=useMemo(()=>filtrarInstrumentos(maisRecentes,{
    busca, protocoloId:protocoloId==='todos'?'':protocoloId, nhbId:nhbId==='todos'?'':nhbId,
    estado:estado==='todos'?'':estado, revisao:revisao==='todos'?'':revisao, motor:motor==='todos'?'':motor,
  }).sort((a,b)=>(b.atualizadoEm?.toMillis?.()??0)-(a.atualizadoEm?.toMillis?.()??0)),[maisRecentes,busca,protocoloId,nhbId,estado,revisao,motor]);
  async function abrirNovo(){
    if(abrindoNovo)return;
    setAbrindoNovo(true);
    try {
      // Nova consulta ao Firestore a cada abertura, sem confiar em lista de modelos obsoleta.
      if(await carregar()) {setEdicao(null);setFormOpen(true);}
    } finally {setAbrindoNovo(false);}
  }
  function abrirEdicao(reg:InstrumentoRegistro){setEdicao(reg);setFormOpen(true);}
  async function gerarVersao(reg:InstrumentoRegistro){
    setBusy(true);
    try {
      const existente=registros.find(r=>r.serieId===reg.serieId && r.versao===reg.versao+1);
      if(existente?.estado==='rascunho'){setEstado('todos');abrirEdicao(existente);return;}
      const id=await criarNovaVersao(reg,sessionData?.uid ?? '',sessionData?.nomeCompleto ?? '');
      const novo=await obterInstrumento(id);
      if(!novo||novo.estado!=='rascunho')throw Error('A versão foi solicitada, mas não foi possível confirmar o rascunho. Atualize o catálogo.');
      setRegistros(anteriores=>[...anteriores.filter(r=>r.id!==novo.id),novo]);
      setEstado('todos');
      abrirEdicao(novo);
      toast({title:'Nova versão criada',description:'Rascunho aberto para revisão; a publicação anterior permanece preservada.'});
    } catch(e) {
      toast({title:'Falha ao criar versão',description:e instanceof Error?e.message:'Erro inesperado.',variant:'destructive'});
    } finally {setBusy(false);}
  }
  async function confirmarAcao() {
    if (!acaoPendente || busy) return;
    const {registro,tipo}=acaoPendente;
    setBusy(true);
    try {
      if(tipo==='excluir') await excluirRascunhoInstrumento(registro.id);
      else if(tipo==='arquivar') await arquivarInstrumentoPublicado(registro.id,sessionData?.uid??'',sessionData?.nomeCompleto??'');
      else await restaurarInstrumentoArquivado(registro.id,sessionData?.uid??'',sessionData?.nomeCompleto??'');
      const atualizou=await carregar();
      if(atualizou) {
        setAcaoPendente(null);
        toast({title:tipo==='excluir'?'Rascunho excluído':tipo==='arquivar'?'Versão arquivada':'Versão restaurada',
          description:tipo==='excluir'?'O cadastro em rascunho foi excluído.':tipo==='arquivar'?'A versão saiu do catálogo ativo, mas os dados foram preservados.':'A versão voltou ao catálogo publicado.'});
      }
    } catch(e) {
      toast({title:'Operação não realizada',description:e instanceof Error?e.message:'Não foi possível modificar o instrumento.',variant:'destructive'});
    } finally { setBusy(false); }
  }
  if(!podeGerenciar) return <div className="p-4 text-sm text-red-700">Acesso restrito à Gestão de Conteúdos.</div>;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-xl font-semibold text-csae-green-800 flex items-center gap-2"><Calculator className="w-5 h-5"/> Escalas e Calculadoras</h3>
        <p className="text-sm text-muted-foreground">Cadastro administrativo de questionários pontuados e cálculos numéricos e temporais. A aplicação nas consultas será uma entrega posterior.</p>
      </div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={loading||busy||abrindoNovo||formOpen} onClick={()=>setMigracaoOpen(true)}><RotateCcw className="mr-2 w-4 h-4"/> Atualizar modelos disponíveis</Button><Button disabled={abrindoNovo||migracaoOpen} onClick={()=>void abrirNovo()}><Plus className="mr-2 w-4 h-4"/> Cadastrar instrumento</Button></div>
    </div>
    <div className="rounded-xl border bg-slate-50/50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-[2_1_195px] min-w-[175px]">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-3"/>
          <Input className="pl-9 w-full" aria-label="Pesquisar instrumentos" placeholder="Buscar nome ou sigla" value={busca} onChange={e=>setBusca(e.target.value)}/>
        </div>
        <div className="flex-[1_1_190px] min-w-[175px]"><Select value={motor} onValueChange={setMotor}><SelectTrigger aria-label="Filtrar por motor de cálculo"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="todos">Todos os motores</SelectItem>{CATALOGO_MOTORES.filter(m=>m.estado==='disponivel').map(m=><SelectItem key={m.id} value={m.id}>{m.titulo}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex-[1_1_125px] min-w-[122px]">
          <Select value={protocoloId} onValueChange={setProtocoloId}>
            <SelectTrigger className="w-full" aria-label="Filtrar por protocolo"><SelectValue placeholder="Protocolo"/></SelectTrigger>
            <SelectContent><SelectItem value="todos">Todos os protocolos</SelectItem>{protocolos.map(p=><SelectItem key={p.id} value={p.id}>{p.tituloSubconjunto}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex-[1_1_125px] min-w-[122px]">
          <Select value={nhbId} onValueChange={setNhbId}>
            <SelectTrigger className="w-full" aria-label="Filtrar por NHB"><SelectValue placeholder="NHB"/></SelectTrigger>
            <SelectContent><SelectItem value="todos">Todas as NHBs</SelectItem>{nhbs.map(n=><SelectItem key={n.id} value={n.id}>{n.tituloSubconjunto}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex-[1_1_125px] min-w-[122px]">
          <Select value={estado} onValueChange={setEstado}>
            <SelectTrigger className="w-full" aria-label="Filtrar por situação"><SelectValue placeholder="Situação"/></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas as situações ativas</SelectItem>
              <SelectItem value="rascunho">Rascunhos</SelectItem>
              <SelectItem value="publicado">Publicados</SelectItem>
              <SelectItem value="arquivado">Arquivados</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex-[1_1_155px] min-w-[150px]">
          <Select value={revisao} onValueChange={setRevisao}>
            <SelectTrigger className="w-full" aria-label="Filtrar revisão científica"><SelectValue/></SelectTrigger>
            <SelectContent><SelectItem value="todos">Todas as revisões</SelectItem><SelectItem value="em_dia">Revisão em dia</SelectItem><SelectItem value="pendente">Revisão prevista vencida</SelectItem><SelectItem value="sem_prazo">Sem prazo de revisão</SelectItem></SelectContent>
          </Select>
        </div>
        <label className="flex h-10 items-center gap-2 px-1 text-sm whitespace-nowrap cursor-pointer shrink-0">
          <Checkbox checked={mostrarHistorico} onCheckedChange={v=>setMostrarHistorico(!!v)}/> Versões anteriores
        </label>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={()=>{setBusca('');setProtocoloId('todos');setNhbId('todos');setEstado('todos');setRevisao('todos');setMotor('todos');setMostrarHistorico(false);}}>
          <FilterX className="w-4 h-4 mr-1"/> Limpar filtros
        </Button>
      </div>
    </div>
    {loading ? <div className="space-y-3 animate-pulse">{[1,2,3].map(n=><div key={n} className="h-14 bg-slate-100 rounded-lg"/>)}</div> :
    erro ? <div className="rounded-lg border border-red-200 p-4 text-red-700 space-y-2"><p>Não foi possível carregar o catálogo: {erro}</p><Button variant="outline" size="sm" onClick={()=>void carregar()}>Tentar novamente</Button></div> :
    <>
      <p className="text-xs text-muted-foreground">{filtrados.length} instrumento(s) nesta visualização · {registros.length} versão(ões) cadastrada(s)</p>
      {!filtrados.length ? <div className="rounded-xl border p-9 text-center space-y-3">
        <Layers className="w-8 h-8 mx-auto text-muted-foreground"/>
        <p className="font-medium">{registros.length?'Nenhum instrumento corresponde aos filtros.':'Nenhum instrumento cadastrado.'}</p>
        <p className="text-sm text-muted-foreground">Selecione um modelo disponível no botão Cadastrar instrumento ou inicie um cadastro em branco.</p>
      </div>:
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Instrumento</TableHead><TableHead>Protocolos</TableHead><TableHead>NHBs sugeridas</TableHead>
            <TableHead>Situação</TableHead><TableHead>Versão / atualização</TableHead><TableHead>Revisão</TableHead><TableHead className="text-right">Ações</TableHead>
          </TableRow></TableHeader>
          <TableBody>{filtrados.map(r=><TableRow key={r.id}>
            <TableCell className="min-w-[190px]">
              <div className="font-medium">{r.titulo}</div>
              <div className="text-xs text-muted-foreground">{r.sigla || 'Sem sigla'} · {informacoesMotor(r.tipoMotor)?.titulo??r.tipoMotor}</div>
            </TableCell>
            <TableCell className="max-w-[210px]"><p className="text-xs line-clamp-3">{obterNomes(r.protocoloIds,protocolos).join(' · ')||'Nenhum'}</p></TableCell>
            <TableCell className="max-w-[190px]"><p className="text-xs line-clamp-3">{obterNomes([...new Set([...r.faixas.flatMap(f=>f.nhbIds),...(r.configuracaoFormula?.interpretacoes??[]).flatMap(f=>f.nhbIds),...nhbsClassificador(r.configuracaoClassificador),...nhbsTabela(r.configuracaoTabela),...nhbsCurva(r.configuracaoCurva),...nhbsGuiado(r.configuracaoGuiada)])],nhbs).join(' · ')||'Nenhuma'}</p></TableCell>
            <TableCell><Badge variant={r.estado==='publicado'?'default':'secondary'}>{r.estado==='publicado'?'Publicado':r.estado==='arquivado'?'Arquivado':'Rascunho'}</Badge></TableCell>
            <TableCell><div className="text-sm">v{r.versao}</div><div className="text-xs text-muted-foreground whitespace-nowrap">{formatarData(r.atualizadoEm)}</div></TableCell>
            <TableCell className="min-w-[142px]"><span className={revisarSituacao(r.proximaRevisaoCientifica)==='pendente'?'text-amber-700 text-xs':'text-xs text-muted-foreground'}>{situacaoRevisao(r.proximaRevisaoCientifica)}</span></TableCell>
            <TableCell><div className="flex justify-end gap-1">
              <Button size="sm" variant="outline" onClick={()=>setVisualizacao(r)} title="Visualizar"><Eye className="w-4 h-4"/></Button>
              {r.estado==='rascunho' ? <Button size="sm" variant="outline" onClick={()=>abrirEdicao(r)} title="Editar rascunho"><Pencil className="w-4 h-4"/></Button>
              : r.estado==='publicado' ? <Button size="sm" variant="outline" disabled={busy || registros.some(other=>other.serieId===r.serieId && other.versao>r.versao)} onClick={()=>void gerarVersao(r)} title="Criar nova versão"><RotateCcw className="w-4 h-4"/></Button> : null}
              {r.estado==='arquivado' ?
                <Button size="sm" variant="outline" disabled={busy} onClick={()=>setAcaoPendente({registro:r,tipo:'restaurar'})} title="Restaurar versão arquivada"><ArchiveRestore className="w-4 h-4"/></Button> :
                <Button size="sm" variant="outline" disabled={busy} className="text-red-700 hover:text-red-800" onClick={()=>setAcaoPendente({registro:r,tipo:r.estado==='rascunho'?'excluir':'arquivar'})} title={r.estado==='rascunho'?'Excluir rascunho':'Retirar versão publicada do catálogo (arquivar)'}>
                  {r.estado==='rascunho'?<Trash2 className="w-4 h-4"/>:<Archive className="w-4 h-4"/>}
                </Button>}
            </div></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </div>}
    </>}
    <div className="rounded-lg border bg-white px-4 py-3">
      <h4 className="text-sm font-semibold mb-1">Motores de cálculo disponíveis</h4>
      <p className="text-xs text-muted-foreground mb-2">Os cinco motores estão disponíveis no cadastro administrativo. As curvas iniciais utilizam os padrões OMS 2006; a integração assistencial permanece futura.</p>
      <div className="flex flex-wrap gap-2">
        {CATALOGO_MOTORES.map(m=>(
          <span key={m.id} className="inline-flex items-center rounded-full border bg-slate-50 px-3 py-1 text-xs text-muted-foreground" title={m.descricao}>{m.titulo}</span>
        ))}
      </div>
    </div>
    <MigracaoModelosModal open={migracaoOpen} onOpenChange={setMigracaoOpen} uid={sessionData?.uid??''} nome={sessionData?.nomeCompleto??''} onConcluir={async()=>{setEstado('rascunho');setBusca('');setProtocoloId('todos');setNhbId('todos');setRevisao('todos');setMotor('todos');setMostrarHistorico(false);if(!await carregar())throw Error('Falha na atualização do catálogo.');}}/>
    <FormularioInstrumento open={formOpen} onOpenChange={setFormOpen} edicao={edicao} registros={registros}
      protocolos={protocolos} nhbs={nhbs} uid={sessionData?.uid??''} nome={sessionData?.nomeCompleto??''} onSaved={()=>void carregar()}/>
    <Dialog open={!!acaoPendente} onOpenChange={v=>{if(!v&&!busy)setAcaoPendente(null);}}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{acaoPendente?.tipo==='excluir'?'Excluir rascunho':acaoPendente?.tipo==='arquivar'?'Arquivar versão publicada':'Restaurar versão arquivada'}</DialogTitle>
          <DialogDescription>
            {acaoPendente?.tipo==='excluir'
              ? 'A exclusão do rascunho é definitiva. A ação não altera outros instrumentos.'
              : acaoPendente?.tipo==='arquivar'
                ? 'A versão deixará de aparecer no catálogo ativo. Sua definição, histórico e vínculos serão preservados e ela poderá ser restaurada.'
                : 'A versão voltará ao catálogo de instrumentos publicados sem alterar suas perguntas, pontos ou referências.'}
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-md border bg-slate-50 p-3 text-sm">
          <p className="font-semibold">{acaoPendente?.registro.titulo}</p>
          <p className="text-muted-foreground">Versão {acaoPendente?.registro.versao}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={()=>setAcaoPendente(null)}>Cancelar</Button>
          <Button variant={acaoPendente?.tipo==='restaurar'?'default':'destructive'} disabled={busy} onClick={()=>void confirmarAcao()}>
            {busy?'Processando...':acaoPendente?.tipo==='excluir'?'Excluir rascunho':acaoPendente?.tipo==='arquivar'?'Arquivar':'Restaurar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    <Dialog open={!!visualizacao} onOpenChange={v=>!v&&setVisualizacao(null)}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{visualizacao?.titulo}</DialogTitle><DialogDescription>Consulta administrativa da definição e versão do instrumento.</DialogDescription></DialogHeader>
        {visualizacao && <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2"><Badge>{visualizacao.estado}</Badge><Badge variant="outline">Versão {visualizacao.versao}</Badge><Badge variant="outline">{informacoesMotor(visualizacao.tipoMotor)?.titulo??visualizacao.tipoMotor}</Badge></div>
          <p>{visualizacao.descricao}</p>
          {visualizacao.instrucoes && <p className="rounded-lg bg-slate-50 p-3">{visualizacao.instrucoes}</p>}
          <ImagemApoioInstrumento url={imagemApoio(visualizacao)}/>
          <p><strong>Protocolos:</strong> {obterNomes(visualizacao.protocoloIds,protocolos).join(' · ')||'Nenhum'}</p>
          {visualizacao.configuracaoGuiada?<div className="rounded border p-3 space-y-2"><p><strong>Método guiado:</strong> {modeloGuiado(visualizacao.configuracaoGuiada.metodo,visualizacao.configuracaoGuiada.versaoEsquema)?.titulo??'Método indisponível'}</p><p>Versão do esquema: {visualizacao.configuracaoGuiada.versaoEsquema}. Lógica versionada; fontes, metadados e NHBs revisáveis.</p>{visualizacao.configuracaoGuiada.metasLDL&&<p className="text-xs">Metas LDL (mg/dL, limite exclusivo): {Object.entries(visualizacao.configuracaoGuiada.metasLDL).map(([k,v])=>k+' &lt; '+v).join(' · ')}</p>}{modeloGuiado(visualizacao.configuracaoGuiada.metodo,visualizacao.configuracaoGuiada.versaoEsquema)?.alertaRevisao&&<p className="text-xs text-amber-800">{modeloGuiado(visualizacao.configuracaoGuiada.metodo,visualizacao.configuracaoGuiada.versaoEsquema)?.alertaRevisao}</p>}<div className="space-y-2">{modeloGuiadoConfigurado(visualizacao.configuracaoGuiada)?.entradas.map(c=><div key={c.id} className="border-b pb-1"><p className="font-medium">{c.titulo}{c.unidade?' ('+c.unidade+')':''}</p>{c.ajuda&&<p className="text-xs">{c.ajuda}</p>}{c.opcoes&&<p className="text-xs">{c.opcoes.map(o=>o.titulo).join(' · ')}</p>}</div>)}</div>{visualizacao.configuracaoGuiada.faixasResultado?.map(f=><div key={f.id} className="rounded border p-2"><p className="font-medium">{f.saida} · {f.minimo===undefined?'Sem mínimo':(f.incluiMinimo?'≥ ':'> ')+f.minimo} · {f.maximo===undefined?'Sem máximo':(f.incluiMaximo?'≤ ':'< ')+f.maximo}</p><p>{f.titulo} — {f.interpretacao}</p><p className="text-xs">NHBs: {obterNomes(f.nhbIds,nhbs).join(', ')||'Nenhuma'}</p></div>)}<p>NHBs sugeridas: {obterNomes(nhbsGuiado(visualizacao.configuracaoGuiada),nhbs).join(', ')||'Nenhuma'}</p></div>:visualizacao.configuracaoCurva?<div className="rounded border p-3 space-y-2"><p><strong>Indicador:</strong> {INDICADORES_OMS.find(i=>i.id===visualizacao.configuracaoCurva?.indicador)?.titulo}</p><p>Referência: {visualizacao.configuracaoCurva.referencia}</p><p>Dados LMS oficiais congelados; idade por DN e data da avaliação.</p><p>NHBs sugeridas para resultados alterados: {obterNomes(visualizacao.configuracaoCurva.nhbIds,nhbs).join(', ')||'Nenhuma'}</p></div>:visualizacao.configuracaoTabela?<div className="space-y-3">
            <p><strong>Medida:</strong> {visualizacao.configuracaoTabela.medida.titulo} ({visualizacao.configuracaoTabela.medida.unidade})</p>
            <div className="overflow-x-auto border rounded"><table className="w-full text-xs"><thead><tr className="bg-slate-50">{visualizacao.configuracaoTabela.dimensoes.map(d=><th className="p-2 text-left" key={d.chave}>{d.titulo}</th>)}<th className="p-2 text-left">Referência</th><th className="p-2 text-left">Faixas e interpretação</th></tr></thead><tbody>{visualizacao.configuracaoTabela.linhas.map(l=><tr key={l.id} className="border-t align-top">{visualizacao.configuracaoTabela?.dimensoes.map(d=><td className="p-2" key={d.chave}>{d.opcoes.find(o=>o.valor===l.chaves[d.chave])?.titulo??'Não localizada'}</td>)}<td className="p-2">{l.referencia}{l.media!==null&&<p>Média: {l.media}</p>}</td><td className="p-2 space-y-2">{l.faixas.map(f=><div key={f.id}><p className="font-semibold">{faixaTabelaTexto(f,visualizacao.configuracaoTabela?.medida.unidade)} · {f.resultado.titulo}</p><p>{f.resultado.interpretacao}</p>{f.resultado.nhbIds.length>0&&<p>NHBs: {obterNomes(f.resultado.nhbIds,nhbs).join(', ')}</p>}</div>)}</td></tr>)}</tbody></table></div>
            <p className="text-xs text-muted-foreground">{visualizacao.configuracaoTabela.semCorrespondencia}</p>
          </div>:visualizacao.configuracaoClassificador?<div className="space-y-3">
            <div className="rounded-md border p-3"><strong>Entradas clínicas</strong>{visualizacao.configuracaoClassificador.entradas.map(e=><p key={e.chave}>{e.titulo} · {e.tipo}{e.tipo==='numero'?' ('+e.unidade+')':''}</p>)}</div>
            <div className="rounded-md border p-3 space-y-2"><strong>Regras e prioridades</strong>{[...visualizacao.configuracaoClassificador.regras].sort((a,b)=>a.prioridade-b.prioridade).map(r=><div key={r.id} className="rounded bg-slate-50 p-2"><p className="font-semibold">{r.prioridade}. {r.resultado.titulo} · {r.modo==='todos'?'E':'OU'}</p>{r.condicoes.map((c,i)=>{const campo=visualizacao.configuracaoClassificador?.entradas.find(e=>e.chave===c.campo);return <p key={i} className="text-xs">{campo?.titulo??c.campo} · {c.operador.replace(/_/g,' ')} · {campo?.tipo==='opcao'?campo.opcoes.find(o=>o.valor===c.valor)?.titulo??String(c.valor):typeof c.valor==='boolean'?(c.valor?'Sim':'Não'):String(c.valor)}</p>})}<p>{r.resultado.interpretacao}</p><p className="text-xs">Sinalização: {r.resultado.sinalizacao} · NHBs: {obterNomes(r.resultado.nhbIds,nhbs).join(', ')||'Nenhuma'}</p></div>)}</div>
            <p className="text-xs text-muted-foreground">Sem correspondência: {visualizacao.configuracaoClassificador.semCorrespondencia}</p>
          </div>:visualizacao.tipoMotor==='formula_numerica' && visualizacao.configuracaoFormula ?
            <div className="space-y-3">
              <div className="rounded-md border p-3 space-y-2">
                <strong>Entradas</strong>
                {visualizacao.configuracaoFormula.entradas.map(e=><p key={e.chave} className="text-sm">{e.titulo} · {e.tipo}</p>)}
              </div>
              <div className="rounded-md border p-3 space-y-2">
                <strong>Parâmetros</strong>
                {visualizacao.configuracaoFormula.parametros.length===0?<p className="text-muted-foreground">Nenhum</p>:
                  visualizacao.configuracaoFormula.parametros.map(p=><p key={p.chave}>{p.titulo}: {p.valor} {p.unidade}</p>)}
              </div>
              <div className="rounded-md border p-3 space-y-2">
                <strong>Saídas previstas</strong>
                {visualizacao.configuracaoFormula.saidas.map(s=><p key={s.chave}>{s.titulo} · {s.formato.replace('_',' ')}</p>)}
              </div>
              <div className="rounded-md border p-3 space-y-2">
                <strong>Faixas de interpretação e valores de referência</strong>
                {!visualizacao.configuracaoFormula.interpretacoes?.length ? <p className="text-xs text-muted-foreground">Não há faixas automáticas. O resultado requer avaliação clínica contextualizada.</p> :
                visualizacao.configuracaoFormula.interpretacoes.map(f=><div key={f.id} className="rounded-md bg-slate-50 px-3 py-2 text-sm">
                  <p className="font-medium">{visualizacao.configuracaoFormula?.saidas.find(s=>s.chave===f.chaveSaida)?.titulo ?? f.chaveSaida}: {f.titulo}</p>
                  <p className="text-xs text-muted-foreground">Intervalo: {f.minimo!==undefined?(f.incluiMinimo===false?'> ':'≥ ')+f.minimo:'sem limite inferior'} e {f.maximo!==undefined?(f.incluiMaximo===true?'≤ ':'< ')+f.maximo:'sem limite superior'} · Sinalização: {f.sinalizacao}</p>
                  <p className="text-xs mt-1">{f.interpretacao}</p>
                  {!!f.nhbIds.length&&<p className="text-xs text-amber-700">NHBs sugeridas: {obterNomes(f.nhbIds,nhbs).join(', ')}</p>}
                </div>)}
              </div>
              <p className="text-xs text-muted-foreground">O simulador de fórmulas está disponível antes da publicação, no editor do instrumento em rascunho.</p>
            </div>:
            <>
              <div><strong>Perguntas:</strong><div className="space-y-2 mt-2">
                {visualizacao.perguntas.map((p,i)=><div key={p.id} className="rounded-lg border p-3"><p className="font-medium">{i+1}. {p.texto}</p><p className="text-xs text-muted-foreground mt-1">{p.alternativas.map(a=>`${a.texto}: ${a.pontos} ponto(s)`).join(' · ')}</p></div>)}
              </div></div>
              <div><strong>Interpretações:</strong><div className="space-y-2 mt-2">
                {visualizacao.faixas.map(f=><div key={f.id} className="rounded-lg bg-slate-50 p-3"><p className="font-medium">{f.minimo}–{f.maximo}: {f.titulo}</p><p>{f.significado}</p>{f.nhbIds.length>0&&<p className="text-xs text-amber-700 mt-1">NHBs sugeridas: {obterNomes(f.nhbIds,nhbs).join(', ')}</p>}</div>)}
              </div></div>
            </>}
          <div className="space-y-1"><strong>Fontes e referências:</strong>
            {visualizacao.fontes.map(f=><div key={f.id} className="border-b pb-2"><p>{f.titulo} {f.anoOuVersao&&<span className="text-muted-foreground">· {f.anoOuVersao}</span>}</p>
              {f.url.startsWith('https://')&&<a className="text-csae-green-700 underline break-all" href={f.url} target="_blank" rel="noopener noreferrer">{f.url}</a>}
              {f.observacoes&&<p className="text-xs text-muted-foreground">{f.observacoes}</p>}
            </div>)}
          </div>
          <div className="rounded-lg border p-3 text-xs space-y-1">
            <div className="flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4"/> Histórico e revisão</div>
            <p>Criado: {formatarData(visualizacao.criadoEm)} · por {visualizacao.criadoPorNome || visualizacao.criadoPorUid}</p>
            <p>Atualizado: {formatarData(visualizacao.atualizadoEm)} · por {visualizacao.atualizadoPorNome || visualizacao.atualizadoPorUid}</p>
            {visualizacao.publicadoEm&&<p>Publicado em: {formatarData(visualizacao.publicadoEm)}</p>}
            <p>Revisão científica: {visualizacao.ultimaRevisaoCientifica || 'Não informada'} · {situacaoRevisao(visualizacao.proximaRevisaoCientifica)}</p>
            <p className="text-muted-foreground">A última edição não determina, isoladamente, a validade científica do instrumento.</p>
          </div>
          <Button variant="outline" className="w-full" onClick={()=>setVisualizacao(null)}><BookOpen className="w-4 h-4 mr-2"/> Fechar detalhes</Button>
        </div>}
      </DialogContent>
    </Dialog>
  </div>;
}
