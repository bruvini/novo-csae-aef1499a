import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, FlaskConical, BookOpen, Save, Send } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { criarInstrumentoVazio, criarPergunta, criarAlternativa, criarFonte, criarFaixa, dominioPontuacao, normalizar, pontuarInstrumento, validarInstrumento } from '@/utils/instrumentosClinicos';
import { definicaoFormulaEmBranco } from '@/domain/instrumentosClinicos/modeloIdadeGestacional';
import { catalogoModelosDisponiveis } from '@/domain/instrumentosClinicos/catalogoModelos';
import EditorFormulaNumerica from './EditorFormulaNumerica';
import EditorClassificador from './EditorClassificador';
import EditorTabelaReferencia from './EditorTabelaReferencia';
import EditorCurvaOMS from './EditorCurvaOMS';
import EditorModeloGuiado from './EditorModeloGuiado';
import ImagemApoioInstrumento from './ImagemApoioInstrumento';
import {converterComplementarNativo,podeConverterComplementar,motorComplementarNativo} from '@/domain/instrumentosClinicos/modelosComplementaresNativos';
import {imagemApoio} from '@/utils/imagemInstrumento';
import {nhbsGuiado,podeAtualizarGuiado,atualizarModeloGuiado} from '@/domain/instrumentosClinicos/modelosGuiados';
import {nhbsCurva} from '@/domain/instrumentosClinicos/curvasOMS';
import {definicaoTabelaVazia, atualizarModeloTabela} from '@/domain/instrumentosClinicos/modelosTabelaReferencia';
import {nhbsTabela} from '@/domain/instrumentosClinicos/tabelaReferencia';
import { definicaoClassificadorVazio } from '@/domain/instrumentosClinicos/modelosClassificador';
import { nhbsClassificador } from '@/domain/instrumentosClinicos/classificador';
import { CATALOGO_MOTORES, informacoesMotor } from '@/domain/instrumentosClinicos/motores';
import { atualizarRascunho, criarRascunho, salvarEPublicarInstrumento } from '@/services/bancodados/instrumentosClinicosDB';
import type { FaixaInterpretacao, FonteCientifica, InstrumentoDefinicao, InstrumentoRegistro, PerguntaInstrumento, ReferenciaClinica, TipoFonte } from '@/types/instrumentosClinicos';

type Props = {
  open: boolean; onOpenChange: (v: boolean) => void;
  edicao: InstrumentoRegistro | null; registros: InstrumentoRegistro[]; protocolos: ReferenciaClinica[]; nhbs: ReferenciaClinica[];
  uid: string; nome: string; onSaved: () => void;
};
const fonteTipos: Record<TipoFonte, string> = {
  protocolo: 'Protocolo', diretriz: 'Diretriz', associacao: 'Associação / sociedade científica',
  artigo: 'Artigo científico', site_institucional: 'Site institucional', outro: 'Outro',
};
function copiarDefinicao(reg: InstrumentoRegistro): InstrumentoDefinicao {
  return {
    ...(reg.modeloOrigemId ? {modeloOrigemId:reg.modeloOrigemId} : {}),
    titulo: reg.titulo, sigla: reg.sigla, descricao: reg.descricao, instrucoes: reg.instrucoes,
    imagemApoioUrl:imagemApoio(reg),
    tipoMotor: reg.tipoMotor,
    ...(reg.configuracaoFormula ? {configuracaoFormula:structuredClone(reg.configuracaoFormula)} : {}),
    ...(reg.configuracaoClassificador ? {configuracaoClassificador:structuredClone(reg.configuracaoClassificador)} : {}),
    ...(reg.configuracaoTabela ? {configuracaoTabela:structuredClone(reg.configuracaoTabela)} : {}),
    ...(reg.configuracaoCurva ? {configuracaoCurva:structuredClone(reg.configuracaoCurva)} : {}),
    ...(reg.configuracaoGuiada ? {configuracaoGuiada:structuredClone(reg.configuracaoGuiada)} : {}),
    protocoloIds: [...reg.protocoloIds], fontes: reg.fontes.map(f => ({ ...f })),
    perguntas: reg.perguntas.map(p => ({ ...p, alternativas: p.alternativas.map(a => ({ ...a })) })),
    faixas: reg.faixas.map(f => ({ ...f, nhbIds: [...f.nhbIds] })),
    ultimaRevisaoCientifica: reg.ultimaRevisaoCientifica,
    proximaRevisaoCientifica: reg.proximaRevisaoCientifica,
  };
}
function mover<T>(items: T[], i: number, delta: number): T[] {
  const k = i+delta;
  if (k < 0 || k >= items.length) return items;
  const next=[...items]; const [item]=next.splice(i,1); next.splice(k,0,item); return next;
}
function PainelTeste({ instrumento, nhbs }: { instrumento: InstrumentoDefinicao; nhbs: ReferenciaClinica[] }) {
  const [respostas, setRespostas] = useState<Record<string,string>>({});
  const teste = useMemo(() => pontuarInstrumento(instrumento,respostas), [instrumento,respostas]);
  const dominio=dominioPontuacao(instrumento.perguntas);
  return (
    <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
      <div className="flex items-center gap-2 font-semibold text-emerald-900"><FlaskConical className="h-4 w-4"/> Simular aplicação (sem salvar dados)</div>
      <p className="text-xs text-muted-foreground">Teste o cálculo antes de publicar. As respostas não são registradas e não representam avaliação de um paciente.</p>
      {instrumento.perguntas.map((pergunta,i) => (
        <div key={pergunta.id} className="space-y-1 rounded-md bg-white p-3 border">
          <Label className="block text-sm font-medium">{i+1}. {pergunta.texto || 'Pergunta sem enunciado'}</Label>
          <div className="flex flex-wrap gap-2">
            {pergunta.alternativas.map(a => (
              <Button key={a.id} type="button" size="sm" variant={respostas[pergunta.id]===a.id ? 'default':'outline'}
                onClick={() => setRespostas(r => ({...r,[pergunta.id]:a.id}))}>
                {a.texto || 'Sem texto'} <span className="ml-1 opacity-60">({a.pontos})</span>
              </Button>
            ))}
          </div>
        </div>
      ))}
      <div className="rounded-md bg-white border p-3 flex flex-wrap justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">Pontuação simulada</p>
          <p className="font-bold text-xl">{teste ? `${teste.pontos} pontos` : 'Responda todas as perguntas'}</p>
          <p className="text-xs text-muted-foreground">Possível: {dominio ? `${dominio.minimo}–${dominio.maximo}` : 'indefinido'}</p>
        </div>
        <div className="text-sm flex-1 min-w-[210px]">
          {teste?.faixa ? <>
            <p className="font-semibold">{teste.faixa.titulo}</p>
            <p>{teste.faixa.significado}</p>
            {!!teste.faixa.nhbIds.length && <p className="mt-1 text-xs text-amber-700">NHBs sugeridas: {teste.faixa.nhbIds.map(id=>nhbs.find(n=>n.id===id)?.tituloSubconjunto ?? 'Não localizada').join(', ')}</p>}
          </> : <p className="text-muted-foreground">{teste ? 'Sem faixa correspondente. Revise as interpretações.' : 'Aguarde o preenchimento.'}</p>}
        </div>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={()=>setRespostas({})}>Limpar simulação</Button>
    </section>
  );
}
export default function FormularioInstrumento({ open, onOpenChange, edicao, registros, protocolos, nhbs, uid, nome, onSaved }: Props) {
  const [dados,setDados]=useState<InstrumentoDefinicao>(()=>edicao?copiarDefinicao(edicao):criarInstrumentoVazio());
  const [ocupado,setOcupado]=useState(false);
  const [buscaNHB,setBuscaNHB]=useState('');
  const { toast }=useToast();
  const modelos=useMemo(()=>catalogoModelosDisponiveis(registros),[registros]);
  const modeloSelecionado=modelos.find(m=>m.id===dados.modeloOrigemId);
  useEffect(() => {
    if (open) { setDados(edicao?copiarDefinicao(edicao):criarInstrumentoVazio());setBuscaNHB(''); }
  },[open,edicao]);
  const atualizar = <K extends keyof InstrumentoDefinicao>(chave: K, valor: InstrumentoDefinicao[K]) =>
    setDados(d=>({...d,[chave]:valor}));
  const atualizarPergunta=(i:number,patch:Partial<PerguntaInstrumento>)=> atualizar('perguntas',dados.perguntas.map((p,j)=>i===j?{...p,...patch}:p));
  const atualizarFonte=(i:number,patch:Partial<FonteCientifica>)=>atualizar('fontes',dados.fontes.map((f,j)=>i===j?{...f,...patch}:f));
  const atualizarFaixa=(i:number,patch:Partial<FaixaInterpretacao>)=>atualizar('faixas',dados.faixas.map((f,j)=>i===j?{...f,...patch}:f));
  const nhbsFiltradas=useMemo(()=>nhbs.filter(n=>normalizar(n.tituloSubconjunto).includes(normalizar(buscaNHB))),[nhbs,buscaNHB]);
  async function salvar(publicar=false) {
    if (!edicao && dados.modeloOrigemId && !modeloSelecionado) {
      toast({title:'Instrumento já cadastrado',description:'Reabra o cadastro existente para revisá-lo.',variant:'destructive'});return;
    }
    const erros=validarInstrumento(dados,publicar);
    if (erros.length) {
      toast({title:'Revise o cadastro',description:erros[0],variant:'destructive'});return;
    }
    // Somente protocolos e NHBs já cadastrados no Portal são aceitos.
    if (dados.protocoloIds.some(id=>!protocolos.some(p=>p.id===id)) ||
        dados.faixas.some(f=>f.nhbIds.some(id=>!nhbs.some(n=>n.id===id))) ||
        (dados.configuracaoFormula?.interpretacoes??[]).some(f=>f.nhbIds.some(id=>!nhbs.some(n=>n.id===id))) || nhbsClassificador(dados.configuracaoClassificador).some(id=>!nhbs.some(n=>n.id===id)) || nhbsTabela(dados.configuracaoTabela).some(id=>!nhbs.some(n=>n.id===id)) || nhbsCurva(dados.configuracaoCurva).some(id=>!nhbs.some(n=>n.id===id)) || nhbsGuiado(dados.configuracaoGuiada).some(id=>!nhbs.some(n=>n.id===id))) {
      toast({title:'Vínculo não localizado',description:'Recarregue os protocolos e NHBs antes de salvar.',variant:'destructive'});return;
    }
    setOcupado(true);
    try {
      if(publicar) await salvarEPublicarInstrumento(edicao,dados,uid,nome);
      else if(edicao) await atualizarRascunho(edicao,dados,uid,nome);
      else await criarRascunho(dados,uid,nome);
      toast({title:publicar?'Instrumento publicado':'Rascunho salvo', description:publicar?'A versão publicada fica bloqueada para edição.':'O cadastro permanece editável até a publicação.'});
      onOpenChange(false); onSaved();
    } catch(e) {
      toast({title:publicar?'Não foi possível publicar':'Não foi possível salvar',description:e instanceof Error ? (e.message.includes('Missing or insufficient permissions')?'O servidor recusou a operação. Confira se as regras foram publicadas e seu acesso de gestor; nenhuma gravação parcial foi feita nesta tentativa.':e.message):'Falha inesperada.',variant:'destructive'});
      onSaved(); // Atualiza também caso o rascunho tenha sido salvo antes de uma falha na publicação.
    } finally {setOcupado(false);}
  }
  const dominio=dominioPontuacao(dados.perguntas);
  return (
    <Dialog open={open} onOpenChange={v=>!ocupado&&onOpenChange(v)}>
      <DialogContent className="flex max-w-5xl max-h-[92vh] flex-col overflow-hidden p-0 gap-0">
        <DialogHeader className="shrink-0 px-6 pt-6 pb-3">
          <DialogTitle>{edicao?'Editar instrumento (rascunho)':'Cadastrar instrumento clínico'}</DialogTitle>
          <DialogDescription>
            Gestão de Conteúdos · Questionários, fórmulas, classificadores e tabelas de referência. A aplicação durante consultas será integrada em etapa posterior.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6" data-instrumento-scroll>
          <div className="space-y-6 py-2">
          {!edicao && modelos.length>0 && <section className="space-y-3 rounded-lg bg-emerald-50 border border-emerald-100 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-sm text-emerald-900"><BookOpen className="h-4 w-4 inline mr-2"/> Modelos de instrumentos disponíveis</p>
                <p className="text-xs text-muted-foreground">Selecione um modelo para revisar. São exibidos apenas instrumentos ainda não cadastrados; nada é gravado até salvar.</p>
              </div>
              <Badge variant="secondary">{modelos.length} por cadastrar</Badge>
            </div>
            <Select value={modeloSelecionado?.id??''} onValueChange={id=>{const modelo=modelos.find(m=>m.id===id);if(modelo)setDados(modelo.montar(protocolos));}}>
              <SelectTrigger aria-label="Escolher modelo de instrumento"><SelectValue placeholder="Selecionar um modelo para revisar"/></SelectTrigger>
              <SelectContent>
                {CATALOGO_MOTORES.filter(m=>modelos.some(x=>x.motor===m.id)).map(motor=><SelectGroup key={motor.id}>
                  <SelectLabel>{motor.titulo}</SelectLabel>
                  {modelos.filter(m=>m.motor===motor.id).map(m=><SelectItem key={m.id} value={m.id}>{m.titulo}{m.volumes?.length?' · Vol. '+m.volumes.join(', '):''}{m.aviso?' · Revisão necessária':''}</SelectItem>)}
                </SelectGroup>)}
              </SelectContent>
            </Select>
            {modeloSelecionado&&<div className="space-y-2 rounded-md border bg-white p-3 text-xs">
              <p className="font-semibold">Modelo carregado: {dados.titulo}</p>
              <p>Confira os parâmetros, critérios, protocolos e fontes antes de publicar. O modelo não substitui a revisão clínica.</p>
              {modeloSelecionado.aviso&&<p className="text-amber-800">{modeloSelecionado.aviso}</p>}
              <Button type="button" size="sm" variant="outline" onClick={()=>setDados(criarInstrumentoVazio())}>Voltar ao cadastro em branco</Button>
            </div>}
          </section>}
          <section className="space-y-3">
            <h3 className="font-semibold border-b pb-2">1. Identificação</h3>
            {!edicao&&!dados.modeloOrigemId&&<div><Label>Motor de cálculo</Label><Select value={dados.tipoMotor} onValueChange={v=>{
              if(v===dados.tipoMotor)return;
              const base=v==='formula_numerica'?definicaoFormulaEmBranco():v==='classificador_criterios'?definicaoClassificadorVazio():v==='tabela_referencia'?definicaoTabelaVazia():criarInstrumentoVazio();
              setDados(d=>({...base,titulo:d.titulo,sigla:d.sigla,descricao:d.descricao,instrucoes:d.instrucoes,imagemApoioUrl:d.imagemApoioUrl,protocoloIds:d.protocoloIds,fontes:d.fontes,ultimaRevisaoCientifica:d.ultimaRevisaoCientifica,proximaRevisaoCientifica:d.proximaRevisaoCientifica}));
            }}><SelectTrigger aria-label="Motor para cadastro em branco"><SelectValue/></SelectTrigger><SelectContent>{CATALOGO_MOTORES.filter(m=>m.id!=='curva_percentil'&&m.estado==='disponivel').map(m=><SelectItem key={m.id} value={m.id}>{m.titulo}</SelectItem>)}</SelectContent></Select>
            <p className="text-xs text-muted-foreground mt-1">Alterar o motor reinicia os campos de cálculo. A identificação, os protocolos e as fontes são mantidos. Curvas normativas são disponibilizadas por modelo.</p></div>}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
              <div><Label>Nome *</Label><Input value={dados.titulo} maxLength={180} onChange={e=>atualizar('titulo',e.target.value)} placeholder="Ex.: Questionário CAGE"/></div>
              <div><Label>Sigla</Label><Input value={dados.sigla} maxLength={35} onChange={e=>atualizar('sigla',e.target.value)} placeholder="CAGE"/></div>
            </div>
            <div><Label>Finalidade / descrição *</Label><Textarea rows={2} value={dados.descricao} maxLength={1500} onChange={e=>atualizar('descricao',e.target.value)}/></div>
            <div><Label>Orientações para aplicação</Label><Textarea rows={2} value={dados.instrucoes} maxLength={2500} onChange={e=>atualizar('instrucoes',e.target.value)}/></div>
            <div className="space-y-2"><Label>Imagem de apoio (opcional)</Label><Input type="url" maxLength={2048} placeholder="https://.../imagem.png" value={dados.imagemApoioUrl??imagemApoio(dados)} onChange={e=>atualizar('imagemApoioUrl',e.target.value)}/><p className="text-xs text-muted-foreground">Use uma imagem científica autorizada em HTTPS, sem identificadores de pacientes. O link é registrado na versão; a disponibilidade e o conteúdo do endereço externo podem mudar.</p></div>
            {(edicao||dados.modeloOrigemId)&&<Badge variant="secondary">Motor: {informacoesMotor(dados.tipoMotor)?.titulo??dados.tipoMotor}</Badge>}
          </section>

          <section className="space-y-3">
            <h3 className="font-semibold border-b pb-2">2. Protocolos vinculados</h3>
            <p className="text-xs text-muted-foreground">Marque um ou mais protocolos já cadastrados. É possível vincular o mesmo instrumento a vários volumes.</p>
            <div className="grid sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto border rounded-lg p-3">
              {protocolos.map(protocolo=><label key={protocolo.id} className="flex gap-2 items-start text-sm cursor-pointer">
                <Checkbox checked={dados.protocoloIds.includes(protocolo.id)} onCheckedChange={v=>atualizar('protocoloIds',v?[...dados.protocoloIds,protocolo.id]:dados.protocoloIds.filter(id=>id!==protocolo.id))}/>
                <span>{protocolo.tituloSubconjunto}</span>
              </label>)}
              {!protocolos.length && <p className="text-xs text-muted-foreground">Nenhum protocolo cadastrado foi localizado.</p>}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between border-b pb-2 gap-2">
              <h3 className="font-semibold">3. Fontes e validade científica</h3>
              <Button variant="outline" size="sm" type="button" onClick={()=>atualizar('fontes',[...dados.fontes,criarFonte()])}><Plus className="h-4 w-4 mr-1"/> Adicionar fonte</Button>
            </div>
            <p className="text-xs text-muted-foreground">Cite os protocolos, diretrizes, associações e artigos que fundamentam as perguntas, fórmulas e critérios. Links externos devem ser HTTPS; referências de protocolo impresso podem ficar sem link.</p>
            {dados.fontes.map((f,i)=><div key={f.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2"><p className="font-medium text-sm">Fonte {i+1}</p><Button variant="ghost" size="icon" type="button" aria-label="Remover fonte" onClick={()=>atualizar('fontes',dados.fontes.filter((_,j)=>j!==i))}><Trash2 className="w-4 h-4 text-red-600"/></Button></div>
              <div className="grid sm:grid-cols-2 gap-2">
                <div><Label>Tipo</Label><Select value={f.tipo} onValueChange={v=>atualizarFonte(i,{tipo:v as TipoFonte})}>
                  <SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{Object.entries(fonteTipos).map(([v,t])=><SelectItem key={v} value={v}>{t}</SelectItem>)}</SelectContent>
                </Select></div>
                <div><Label>Ano / versão (opcional)</Label><Input value={f.anoOuVersao} maxLength={180} onChange={e=>atualizarFonte(i,{anoOuVersao:e.target.value})}/></div>
              </div>
              <div><Label>Título completo *</Label><Input value={f.titulo} maxLength={250} onChange={e=>atualizarFonte(i,{titulo:e.target.value})}/></div>
              <div><Label>Link da fonte {f.tipo==='protocolo'?'(quando disponível)':'*'}</Label><Input type="url" placeholder="https://..." value={f.url} onChange={e=>atualizarFonte(i,{url:e.target.value})}/></div>
              <div><Label>Observações (opcional)</Label><Textarea rows={2} value={f.observacoes} onChange={e=>atualizarFonte(i,{observacoes:e.target.value})}/></div>
            </div>)}
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Última revisão científica (opcional)</Label><Input type="date" value={dados.ultimaRevisaoCientifica} onChange={e=>atualizar('ultimaRevisaoCientifica',e.target.value)}/></div>
              <div><Label>Próxima revisão prevista (opcional)</Label><Input type="date" value={dados.proximaRevisaoCientifica} onChange={e=>atualizar('proximaRevisaoCientifica',e.target.value)}/></div>
            </div>
            <p className="text-xs text-muted-foreground">Uma data de atualização antiga não implica instrumento desatualizado; somente prazos de revisão configurados recebem lembrete.</p>
          </section>

          {edicao&&dados.tipoMotor==='tabela_referencia'&&['tabela_fr_pediatrica','tabela_anemia_infantil'].includes(dados.modeloOrigemId??'')&&!dados.configuracaoTabela?.idadeAutomatica&&<div className="rounded border border-teal-200 bg-teal-50 p-3 space-y-2"><p className="font-semibold text-sm">Modelo científico atualizado disponível</p><p className="text-xs">Carregar a atualização neste rascunho substitui as faixas, a interpretação e os vínculos NHB do modelo. Revise as sugestões, fontes e datas antes de publicar. A versão anterior permanece preservada.</p><Button type="button" variant="outline" onClick={()=>{if(window.confirm('Substituir a configuração e revisar novamente as NHBs neste rascunho?'))setDados(atualizarModeloTabela(dados));}}>Carregar atualização do modelo</Button></div>}
          {podeAtualizarGuiado(dados.configuracaoGuiada)&&<div className="rounded border border-indigo-200 bg-indigo-50 p-3 space-y-2"><p className="font-semibold text-sm">Atualização do método clínico disponível</p><p className="text-xs">Carregar a versão 2 preserva NHBs e protocolos; atualiza título, fontes, parâmetros e simulador. Revise antes de publicar.</p><Button type="button" variant="outline" onClick={()=>setDados(atualizarModeloGuiado(dados))}>Carregar atualização do modelo</Button></div>}
          {podeConverterComplementar(dados)&&<div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 space-y-2"><p className="font-semibold text-sm">Editor parametrizável disponível</p><p className="text-xs">Converter este rascunho para o motor original. Preserva título, fontes, protocolos, imagem e NHBs; confira as novas perguntas, regras e faixas antes de publicar.</p><Button type="button" variant="outline" onClick={()=>setDados(converterComplementarNativo(dados))}>Carregar modelo parametrizável</Button></div>}
          <ImagemApoioInstrumento url={imagemApoio(dados)}/>
          {dados.configuracaoGuiada?<EditorModeloGuiado config={dados.configuracaoGuiada} motor={dados.tipoMotor} onChange={v=>atualizar('configuracaoGuiada',v)} nhbs={nhbs}/>:dados.tipoMotor==='questionario_pontuado'&&!dados.configuracaoFormula?<>
          <section className="space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2">
              <h3 className="font-semibold">4. Perguntas e alternativas</h3>
              <Button variant="outline" size="sm" type="button" onClick={()=>atualizar('perguntas',[...dados.perguntas,criarPergunta()])}><Plus className="w-4 h-4 mr-1"/> Pergunta</Button>
            </div>
            {dados.perguntas.map((p,i)=><div key={p.id} className="border rounded-lg p-3 space-y-3">
              <div className="flex justify-between items-center gap-2">
                <p className="font-medium text-sm">Pergunta {i+1} {p.codigo ? `· ${p.codigo}`:''}</p>
                <div className="flex items-center gap-1">
                  <Button type="button" size="icon" variant="ghost" aria-label="Subir pergunta" disabled={i===0} onClick={()=>atualizar('perguntas',mover(dados.perguntas,i,-1))}><ArrowUp className="h-4 w-4"/></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Descer pergunta" disabled={i===dados.perguntas.length-1} onClick={()=>atualizar('perguntas',mover(dados.perguntas,i,1))}><ArrowDown className="h-4 w-4"/></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Remover pergunta" onClick={()=>atualizar('perguntas',dados.perguntas.filter((_,j)=>i!==j))}><Trash2 className="h-4 w-4 text-red-600"/></Button>
                </div>
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <div><Label>Código</Label><Input maxLength={20} value={p.codigo} onChange={e=>atualizarPergunta(i,{codigo:e.target.value})}/></div>
                <div><Label>Enunciado *</Label><Textarea rows={2} maxLength={850} value={p.texto} onChange={e=>atualizarPergunta(i,{texto:e.target.value})}/></div>
              </div>
              <label className="flex gap-2 text-sm items-center"><Checkbox checked={p.obrigatoria} onCheckedChange={v=>atualizarPergunta(i,{obrigatoria:!!v})}/> Pergunta obrigatória (exigida na publicação)</label>
              <div className="space-y-2">
                {p.alternativas.map((a,j)=><div key={a.id} className="flex flex-wrap gap-2 items-center">
                  <Input className="flex-1 min-w-[140px]" aria-label={`Alternativa ${j+1}`} value={a.texto} maxLength={300} onChange={e=>atualizarPergunta(i,{alternativas:p.alternativas.map((alt,k)=>k===j?{...alt,texto:e.target.value}:alt)})}/>
                  <div className="flex items-center gap-1"><Label className="text-xs">Pontos</Label><Input type="number" min={0} max={100} step={1} className="w-20" value={a.pontos} onChange={e=>atualizarPergunta(i,{alternativas:p.alternativas.map((alt,k)=>k===j?{...alt,pontos:Number(e.target.value)}:alt)})}/></div>
                  <Button type="button" variant="ghost" size="icon" disabled={j===0} aria-label="Subir alternativa" onClick={()=>atualizarPergunta(i,{alternativas:mover(p.alternativas,j,-1)})}><ArrowUp className="h-4 w-4"/></Button>
                  <Button type="button" variant="ghost" size="icon" disabled={j===p.alternativas.length-1} aria-label="Descer alternativa" onClick={()=>atualizarPergunta(i,{alternativas:mover(p.alternativas,j,1)})}><ArrowDown className="h-4 w-4"/></Button>
                  <Button type="button" variant="ghost" size="icon" disabled={p.alternativas.length<=2} aria-label="Remover alternativa" onClick={()=>atualizarPergunta(i,{alternativas:p.alternativas.filter((_,k)=>k!==j)})}><Trash2 className="h-4 w-4 text-red-600"/></Button>
                </div>)}
                <Button type="button" size="sm" variant="outline" onClick={()=>atualizarPergunta(i,{alternativas:[...p.alternativas,criarAlternativa()]})}><Plus className="w-4 h-4 mr-1"/> Alternativa</Button>
              </div>
            </div>)}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b pb-2">
              <h3 className="font-semibold">5. Interpretação dos escores</h3>
              <Button type="button" size="sm" variant="outline" onClick={()=>atualizar('faixas',[...dados.faixas,{...criarFaixa(), minimo: dados.faixas.length?dados.faixas[dados.faixas.length-1].maximo+1:(dominio?.minimo??0), maximo:dominio?.maximo??0}])}><Plus className="w-4 h-4 mr-1"/> Faixa</Button>
            </div>
            <p className="text-xs text-muted-foreground">Pontuação teórica: <strong>{dominio ? `${dominio.minimo} a ${dominio.maximo}`:'indefinida'}</strong>. Ao publicar, as faixas devem cobrir todo o intervalo, sem lacunas ou sobreposição.</p>
            {dados.faixas.map((f,i)=><div key={f.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex justify-between gap-2"><p className="font-medium text-sm">Faixa {i+1}</p><Button size="icon" type="button" variant="ghost" aria-label="Remover faixa" onClick={()=>atualizar('faixas',dados.faixas.filter((_,j)=>j!==i))}><Trash2 className="w-4 h-4 text-red-600"/></Button></div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div><Label>Mínimo</Label><Input type="number" step={1} value={f.minimo} onChange={e=>atualizarFaixa(i,{minimo:Number(e.target.value)})}/></div>
                <div><Label>Máximo</Label><Input type="number" step={1} value={f.maximo} onChange={e=>atualizarFaixa(i,{maximo:Number(e.target.value)})}/></div>
                <div className="col-span-2"><Label>Sinalização</Label><Select value={f.sinalizacao} onValueChange={v=>atualizarFaixa(i,{sinalizacao:v as FaixaInterpretacao['sinalizacao'],nhbIds:v==='atencao'?f.nhbIds:[]})}>
                  <SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="sem_alerta">Sem alerta</SelectItem><SelectItem value="atencao">Atenção — avaliar clinicamente</SelectItem></SelectContent>
                </Select></div>
              </div>
              <div><Label>Nome do resultado *</Label><Input maxLength={180} value={f.titulo} onChange={e=>atualizarFaixa(i,{titulo:e.target.value})}/></div>
              <div><Label>Significado e orientação interpretativa *</Label><Textarea rows={2} maxLength={1500} value={f.significado} onChange={e=>atualizarFaixa(i,{significado:e.target.value})}/></div>
              {f.sinalizacao==='atencao' && <div className="space-y-2 rounded-lg border bg-amber-50/30 p-3">
                <Label>NHBs que podem ser sugeridas</Label>
                <Input placeholder="Filtrar NHBs" value={buscaNHB} onChange={e=>setBuscaNHB(e.target.value)}/>
                <div className="grid sm:grid-cols-2 gap-1 max-h-32 overflow-y-auto">
                  {nhbsFiltradas.map(n=><label key={n.id} className="text-xs flex items-start gap-2 cursor-pointer">
                    <Checkbox checked={f.nhbIds.includes(n.id)} onCheckedChange={v=>atualizarFaixa(i,{nhbIds:v?[...f.nhbIds,n.id]:f.nhbIds.filter(id=>id!==n.id)})}/>
                    {n.tituloSubconjunto}
                  </label>)}
                </div>
                <p className="text-xs text-muted-foreground">Selecionadas: {f.nhbIds.map(id=>nhbs.find(n=>n.id===id)?.tituloSubconjunto??'Não localizada').join(', ') || 'Nenhuma'}</p>
              </div>}
            </div>)}
          </section>
          <PainelTeste instrumento={dados} nhbs={nhbs}/>
          </>:dados.configuracaoFormula?
            <EditorFormulaNumerica config={dados.configuracaoFormula}
              modelo={motorComplementarNativo(dados.modeloOrigemId)?undefined:dados.modeloOrigemId}
              nhbs={nhbs}
              onChange={configuracaoFormula=>atualizar('configuracaoFormula',configuracaoFormula)}/>
            :dados.configuracaoClassificador?<EditorClassificador config={dados.configuracaoClassificador} onChange={v=>atualizar('configuracaoClassificador',v)} nhbs={nhbs}/>:dados.configuracaoTabela?<EditorTabelaReferencia config={dados.configuracaoTabela} onChange={v=>atualizar('configuracaoTabela',v)} nhbs={nhbs}/>:dados.configuracaoCurva?<EditorCurvaOMS config={dados.configuracaoCurva} onChange={v=>atualizar('configuracaoCurva',v)} nhbs={nhbs}/>:<p className="text-sm text-red-600">Configuração do motor ausente.</p>}

          </div>
        </div>
        <div className="shrink-0 border-t bg-white px-6 py-3 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={ocupado} onClick={()=>onOpenChange(false)}>Cancelar</Button>
          <Button type="button" variant="secondary" disabled={ocupado} onClick={()=>void salvar(false)}><Save className="h-4 w-4 mr-2"/> Salvar rascunho</Button>
          <Button type="button" disabled={ocupado} onClick={()=>void salvar(true)}><Send className="h-4 w-4 mr-2"/> Publicar versão</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
