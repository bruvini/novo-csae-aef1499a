import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FileText, Loader2, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type {
  FonteCientifica,
  InstrumentoClinico,
  InstrumentoClinicoDados,
  TipoFonteCientifica,
} from '@/types/instrumentoClinico';
import { ROTULOS_TIPO_FONTE } from '@/types/instrumentoClinico';
import {
  atualizarInstrumentoRascunho,
  criarInstrumentoRascunho,
  publicarInstrumentoClinico,
  type AtorInstrumento,
  type SubconjuntoReferencia,
} from '@/services/bancodados/instrumentosClinicosDB';
import {
  criarModeloCAGE,
  validarInstrumentoClinico,
} from '@/utils/instrumentosClinicos';
import EditorPerguntasFaixas from './EditorPerguntasFaixas';
import PainelTesteInstrumento from './PainelTesteInstrumento';

interface ModalFormularioInstrumentoProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  instrumentoEditando: InstrumentoClinico | null;
  protocolos: SubconjuntoReferencia[];
  nhbs: SubconjuntoReferencia[];
  ator: AtorInstrumento;
  onSalvo: () => void;
}

function criarFormularioVazio(): InstrumentoClinicoDados {
  return {
    instrumentoId: '',
    versao: 1,
    status: 'rascunho',
    tipo: 'questionario_pontuado',
    nome: '',
    sigla: '',
    finalidade: '',
    instrucoes: '',
    protocoloIds: [],
    fontes: [],
    perguntas: [],
    faixasInterpretacao: [],
  };
}

export default function ModalFormularioInstrumento({
  open,
  onOpenChange,
  instrumentoEditando,
  protocolos,
  nhbs,
  ator,
  onSalvo,
}: ModalFormularioInstrumentoProps) {
  const { toast } = useToast();
  const [dados, setDados] = useState<InstrumentoClinicoDados>(criarFormularioVazio);
  const [erros, setErros] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErros([]);
    if (instrumentoEditando) {
      setDados({
        instrumentoId: instrumentoEditando.instrumentoId,
        versao: instrumentoEditando.versao,
        versaoAnteriorId: instrumentoEditando.versaoAnteriorId,
        status: 'rascunho',
        tipo: instrumentoEditando.tipo,
        nome: instrumentoEditando.nome,
        sigla: instrumentoEditando.sigla,
        finalidade: instrumentoEditando.finalidade,
        instrucoes: instrumentoEditando.instrucoes,
        protocoloIds: [...instrumentoEditando.protocoloIds],
        fontes: instrumentoEditando.fontes.map((f) => ({ ...f })),
        dataRevisaoCientifica: instrumentoEditando.dataRevisaoCientifica,
        dataProximaRevisao: instrumentoEditando.dataProximaRevisao,
        perguntas: instrumentoEditando.perguntas.map((p) => ({
          ...p,
          alternativas: p.alternativas.map((a) => ({ ...a })),
        })),
        faixasInterpretacao: instrumentoEditando.faixasInterpretacao.map((f) => ({
          ...f,
          nhbIds: [...f.nhbIds],
        })),
      });
    } else {
      setDados(criarFormularioVazio());
    }
  }, [open, instrumentoEditando]);

  const mapaNhbs = useMemo(
    () => Object.fromEntries(nhbs.map((n) => [n.id, n.tituloSubconjunto])),
    [nhbs]
  );

  const aplicarModeloCAGE = () => {
    const modelo = criarModeloCAGE(dados.instrumentoId);
    setDados((prev) => ({
      ...modelo,
      versao: prev.versao,
      versaoAnteriorId: prev.versaoAnteriorId,
      protocoloIds: prev.protocoloIds,
    }));
    setErros([]);
    toast({
      title: 'Modelo CAGE carregado em memória',
      description: 'Revise os protocolos vinculados, as NHBs opcionais e salve quando estiver pronto.',
    });
  };

  const alternarProtocolo = (id: string, marcado: boolean) => {
    setDados((prev) => ({
      ...prev,
      protocoloIds: marcado
        ? Array.from(new Set([...prev.protocoloIds, id]))
        : prev.protocoloIds.filter((item) => item !== id),
    }));
  };

  const adicionarFonte = () => {
    const nova: FonteCientifica = {
      id: `fonte-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tipo: 'protocolo',
      titulo: '',
      url: '',
      identificacao: '',
      observacao: '',
    };
    setDados((prev) => ({ ...prev, fontes: [...prev.fontes, nova] }));
  };

  const atualizarFonte = (idx: number, patch: Partial<FonteCientifica>) => {
    setDados((prev) => ({
      ...prev,
      fontes: prev.fontes.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    }));
  };

  const removerFonte = (idx: number) => {
    setDados((prev) => ({
      ...prev,
      fontes: prev.fontes.filter((_, i) => i !== idx),
    }));
  };

  const salvar = async (modo: 'rascunho' | 'publicacao') => {
    const resultado = validarInstrumentoClinico(dados, modo);
    if (!resultado.valido) {
      setErros(resultado.erros);
      return;
    }
    setErros([]);
    setSalvando(true);
    try {
      if (modo === 'rascunho') {
        if (instrumentoEditando) {
          await atualizarInstrumentoRascunho(instrumentoEditando.id, dados, ator);
        } else {
          await criarInstrumentoRascunho(dados, ator);
        }
        toast({ title: 'Rascunho salvo com sucesso.' });
      } else {
        await publicarInstrumentoClinico(instrumentoEditando?.id ?? null, dados, ator);
        toast({
          title: 'Instrumento publicado',
          description: 'Esta versão publicada é imutável e está disponível para pré-visualização.',
        });
      }
      onSalvo();
      onOpenChange(false);
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : 'Erro ao salvar instrumento.';
      setErros([mensagem]);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle>
              {instrumentoEditando
                ? `Editar rascunho — ${instrumentoEditando.sigla} (v${instrumentoEditando.versao})`
                : 'Cadastrar instrumento clínico'}
            </DialogTitle>
            <Button type="button" variant="outline" size="sm" onClick={aplicarModeloCAGE}>
              <FileText className="mr-1.5 h-4 w-4" /> Usar modelo CAGE
            </Button>
          </div>
        </DialogHeader>

        {erros.length > 0 && (
          <Alert variant="destructive">
            <AlertDescription>
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {erros.map((erro, idx) => (
                  <li key={idx}>{erro}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="geral" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="geral">Dados gerais</TabsTrigger>
            <TabsTrigger value="fontes">Fontes e revisão</TabsTrigger>
            <TabsTrigger value="editor">Perguntas e faixas</TabsTrigger>
            <TabsTrigger value="testar">Testar</TabsTrigger>
          </TabsList>

          <TabsContent value="geral" className="space-y-4 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label>Nome do instrumento *</Label>
                <Input
                  value={dados.nome}
                  onChange={(e) => setDados((p) => ({ ...p, nome: e.target.value }))}
                  placeholder="Ex.: Questionário CAGE"
                />
              </div>
              <div>
                <Label>Sigla *</Label>
                <Input
                  value={dados.sigla}
                  onChange={(e) => setDados((p) => ({ ...p, sigla: e.target.value }))}
                  placeholder="Ex.: CAGE"
                />
              </div>
            </div>

            <div>
              <Label>Finalidade / Descrição *</Label>
              <Textarea
                rows={2}
                value={dados.finalidade}
                onChange={(e) => setDados((p) => ({ ...p, finalidade: e.target.value }))}
                placeholder="Descreva a finalidade clínica e limitações do instrumento"
              />
            </div>

            <div>
              <Label>Instruções de aplicação *</Label>
              <Textarea
                rows={2}
                value={dados.instrucoes}
                onChange={(e) => setDados((p) => ({ ...p, instrucoes: e.target.value }))}
                placeholder="Orientações para aplicação e soma dos pontos"
              />
            </div>

            <div className="space-y-2">
              <Label>Protocolos vinculados (selecione um ou mais) *</Label>
              {protocolos.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nenhum protocolo encontrado em Subconjuntos.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-md border p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {protocolos.map((prot) => (
                    <label key={prot.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={dados.protocoloIds.includes(prot.id)}
                        onCheckedChange={(checked) => alternarProtocolo(prot.id, Boolean(checked))}
                      />
                      <span>{prot.tituloSubconjunto}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="fontes" className="space-y-4 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Data da revisão científica (opcional)</Label>
                <Input
                  type="date"
                  value={dados.dataRevisaoCientifica ?? ''}
                  onChange={(e) =>
                    setDados((p) => ({ ...p, dataRevisaoCientifica: e.target.value || undefined }))
                  }
                />
              </div>
              <div>
                <Label>Data da próxima revisão (opcional)</Label>
                <Input
                  type="date"
                  value={dados.dataProximaRevisao ?? ''}
                  onChange={(e) =>
                    setDados((p) => ({ ...p, dataProximaRevisao: e.target.value || undefined }))
                  }
                />
              </div>
            </div>

            <div className="space-y-3 border-t pt-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold">Fontes e validade científica</h4>
                  <p className="text-xs text-muted-foreground">
                    Endereços externos devem usar HTTPS válido. Não informe URLs fictícias.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={adicionarFonte}>
                  <Plus className="mr-1.5 h-4 w-4" /> Adicionar fonte
                </Button>
              </div>

              {dados.fontes.map((fonte, idx) => (
                <div key={fonte.id} className="rounded-md border p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Fonte {idx + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removerFonte(idx)}
                      aria-label="Remover fonte"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <Label className="text-xs">Tipo</Label>
                      <Select
                        value={fonte.tipo}
                        onValueChange={(val) =>
                          atualizarFonte(idx, { tipo: val as TipoFonteCientifica })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(ROTULOS_TIPO_FONTE) as TipoFonteCientifica[]).map((t) => (
                            <SelectItem key={t} value={t}>
                              {ROTULOS_TIPO_FONTE[t]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-xs">Título *</Label>
                      <Input
                        value={fonte.titulo}
                        onChange={(e) => atualizarFonte(idx, { titulo: e.target.value })}
                        placeholder="Título da referência"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">URL HTTPS (opcional)</Label>
                      <Input
                        value={fonte.url ?? ''}
                        onChange={(e) => atualizarFonte(idx, { url: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Identificação / Ano / Versão (opcional)</Label>
                      <Input
                        value={fonte.identificacao ?? ''}
                        onChange={(e) => atualizarFonte(idx, { identificacao: e.target.value })}
                        placeholder="Ex.: Seção 4.1.2, p. 37, v1.7 (dez/2020)"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Observação (opcional)</Label>
                    <Input
                      value={fonte.observacao ?? ''}
                      onChange={(e) => atualizarFonte(idx, { observacao: e.target.value })}
                    />
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="editor" className="pt-3">
            <EditorPerguntasFaixas
              perguntas={dados.perguntas}
              faixas={dados.faixasInterpretacao}
              nhbs={nhbs}
              onChangePerguntas={(perguntas) => setDados((p) => ({ ...p, perguntas }))}
              onChangeFaixas={(faixasInterpretacao) =>
                setDados((p) => ({ ...p, faixasInterpretacao }))
              }
            />
          </TabsContent>

          <TabsContent value="testar" className="pt-3">
            <PainelTesteInstrumento instrumento={dados} mapaNhbs={mapaNhbs} />
          </TabsContent>
        </Tabs>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={salvando}
            onClick={() => salvar('rascunho')}
          >
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar rascunho
          </Button>
          <Button type="button" disabled={salvando} onClick={() => salvar('publicacao')}>
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Publicar versão
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}