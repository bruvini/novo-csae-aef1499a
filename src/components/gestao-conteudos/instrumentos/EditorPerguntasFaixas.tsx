import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type {
  FaixaInterpretacao,
  PerguntaInstrumento,
  SinalizacaoFaixa,
} from '@/types/instrumentoClinico';
import type { SubconjuntoReferencia } from '@/services/bancodados/instrumentosClinicosDB';
import { calcularDominioPontuacao } from '@/utils/instrumentosClinicos';

interface EditorPerguntasFaixasProps {
  perguntas: PerguntaInstrumento[];
  faixas: FaixaInterpretacao[];
  nhbs: SubconjuntoReferencia[];
  onChangePerguntas: (perguntas: PerguntaInstrumento[]) => void;
  onChangeFaixas: (faixas: FaixaInterpretacao[]) => void;
}

function gerarId(prefixo: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefixo}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefixo}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function moverItem<T>(lista: T[], indice: number, direcao: -1 | 1): T[] {
  const destino = indice + direcao;
  if (destino < 0 || destino >= lista.length) return lista;
  const copia = [...lista];
  const [item] = copia.splice(indice, 1);
  copia.splice(destino, 0, item);
  return copia;
}

export default function EditorPerguntasFaixas({
  perguntas,
  faixas,
  nhbs,
  onChangePerguntas,
  onChangeFaixas,
}: EditorPerguntasFaixasProps) {
  const dominio = calcularDominioPontuacao(perguntas);

  const adicionarPergunta = () => {
    onChangePerguntas([
      ...perguntas,
      {
        id: gerarId('perg'),
        codigo: '',
        texto: '',
        obrigatoria: true,
        alternativas: [
          { id: gerarId('alt'), texto: 'Não', pontos: 0 },
          { id: gerarId('alt'), texto: 'Sim', pontos: 1 },
        ],
      },
    ]);
  };

  const atualizarPergunta = (idx: number, patch: Partial<PerguntaInstrumento>) => {
    onChangePerguntas(perguntas.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const removerPergunta = (idx: number) => {
    onChangePerguntas(perguntas.filter((_, i) => i !== idx));
  };

  const adicionarAlternativa = (pIdx: number) => {
    const pergunta = perguntas[pIdx];
    if (!pergunta) return;
    atualizarPergunta(pIdx, {
      alternativas: [...pergunta.alternativas, { id: gerarId('alt'), texto: '', pontos: 0 }],
    });
  };

  const atualizarAlternativa = (
    pIdx: number,
    aIdx: number,
    patch: { texto?: string; pontos?: number }
  ) => {
    const pergunta = perguntas[pIdx];
    if (!pergunta) return;
    atualizarPergunta(pIdx, {
      alternativas: pergunta.alternativas.map((a, i) => (i === aIdx ? { ...a, ...patch } : a)),
    });
  };

  const removerAlternativa = (pIdx: number, aIdx: number) => {
    const pergunta = perguntas[pIdx];
    if (!pergunta) return;
    atualizarPergunta(pIdx, {
      alternativas: pergunta.alternativas.filter((_, i) => i !== aIdx),
    });
  };

  const moverAlternativa = (pIdx: number, aIdx: number, dir: -1 | 1) => {
    const pergunta = perguntas[pIdx];
    if (!pergunta) return;
    atualizarPergunta(pIdx, {
      alternativas: moverItem(pergunta.alternativas, aIdx, dir),
    });
  };

  const adicionarFaixa = () => {
    const ultima = faixas[faixas.length - 1];
    const inicio = ultima ? ultima.pontuacaoMaxima + 1 : dominio ? dominio.minimo : 0;
    const fim = dominio ? Math.max(inicio, dominio.maximo) : inicio;
    onChangeFaixas([
      ...faixas,
      {
        id: gerarId('faixa'),
        pontuacaoMinima: inicio,
        pontuacaoMaxima: fim,
        titulo: '',
        significadoClinico: '',
        sinalizacao: 'sem_alerta',
        nhbIds: [],
      },
    ]);
  };

  const atualizarFaixa = (idx: number, patch: Partial<FaixaInterpretacao>) => {
    onChangeFaixas(faixas.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const alternarNhbFaixa = (idx: number, nhbId: string, marcado: boolean) => {
    const faixa = faixas[idx];
    if (!faixa) return;
    const proximo = marcado
      ? Array.from(new Set([...faixa.nhbIds, nhbId]))
      : faixa.nhbIds.filter((id) => id !== nhbId);
    atualizarFaixa(idx, { nhbIds: proximo });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Perguntas e alternativas</h3>
            <p className="text-xs text-muted-foreground">
              Resposta única por pergunta, mínimo 2 alternativas com pontos inteiros ≥ 0.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={adicionarPergunta}>
            <Plus className="mr-1.5 h-4 w-4" /> Adicionar pergunta
          </Button>
        </div>

        {perguntas.map((pergunta, pIdx) => (
          <Card key={pergunta.id}>
            <CardHeader className="py-3 px-4 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm">Pergunta {pIdx + 1}</CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={pIdx === 0}
                  onClick={() => onChangePerguntas(moverItem(perguntas, pIdx, -1))}
                  aria-label="Mover pergunta para cima"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={pIdx === perguntas.length - 1}
                  onClick={() => onChangePerguntas(moverItem(perguntas, pIdx, 1))}
                  aria-label="Mover pergunta para baixo"
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removerPergunta(pIdx)}
                  aria-label="Remover pergunta"
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs">Código (opcional)</Label>
                  <Input
                    value={pergunta.codigo ?? ''}
                    onChange={(e) => atualizarPergunta(pIdx, { codigo: e.target.value })}
                    placeholder="Ex.: C"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Label className="text-xs">Enunciado *</Label>
                  <Input
                    value={pergunta.texto}
                    onChange={(e) => atualizarPergunta(pIdx, { texto: e.target.value })}
                    placeholder="Texto da pergunta"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id={`obrig-${pergunta.id}`}
                  checked={pergunta.obrigatoria}
                  onCheckedChange={(checked) =>
                    atualizarPergunta(pIdx, { obrigatoria: Boolean(checked) })
                  }
                />
                <Label htmlFor={`obrig-${pergunta.id}`} className="text-xs font-normal">
                  Obrigatória (todas devem estar marcadas para publicar)
                </Label>
              </div>

              <div className="space-y-2 border-t pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Alternativas</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => adicionarAlternativa(pIdx)}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Alternativa
                  </Button>
                </div>
                {pergunta.alternativas.map((alt, aIdx) => (
                  <div key={alt.id} className="flex flex-wrap items-center gap-2">
                    <Input
                      className="flex-1 min-w-[160px]"
                      value={alt.texto}
                      onChange={(e) =>
                        atualizarAlternativa(pIdx, aIdx, { texto: e.target.value })
                      }
                      placeholder="Texto da alternativa"
                    />
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      className="w-24"
                      value={alt.pontos}
                      onChange={(e) =>
                        atualizarAlternativa(pIdx, aIdx, {
                          pontos: Number.parseInt(e.target.value || '0', 10),
                        })
                      }
                      aria-label="Pontos da alternativa"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={aIdx === 0}
                      onClick={() => moverAlternativa(pIdx, aIdx, -1)}
                      aria-label="Mover alternativa para cima"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={aIdx === pergunta.alternativas.length - 1}
                      onClick={() => moverAlternativa(pIdx, aIdx, 1)}
                      aria-label="Mover alternativa para baixo"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={pergunta.alternativas.length <= 2}
                      onClick={() => removerAlternativa(pIdx, aIdx)}
                      aria-label="Remover alternativa"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-3 border-t pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Faixas de interpretação</h3>
            <p className="text-xs text-muted-foreground">
              {dominio
                ? `Domínio de pontuação possível: ${dominio.minimo} a ${dominio.maximo} pontos (cubra todo o intervalo sem lacunas ou sobreposições).`
                : 'Adicione perguntas com alternativas para calcular o domínio de pontuação.'}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={adicionarFaixa}>
            <Plus className="mr-1.5 h-4 w-4" /> Adicionar faixa
          </Button>
        </div>

        {faixas.map((faixa, fIdx) => (
          <Card key={faixa.id}>
            <CardHeader className="py-3 px-4 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm">Faixa {fIdx + 1}</CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onChangeFaixas(faixas.filter((_, i) => i !== fIdx))}
                aria-label="Remover faixa"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs">Mínimo *</Label>
                  <Input
                    type="number"
                    step={1}
                    value={faixa.pontuacaoMinima}
                    onChange={(e) =>
                      atualizarFaixa(fIdx, {
                        pontuacaoMinima: Number.parseInt(e.target.value || '0', 10),
                      })
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Máximo *</Label>
                  <Input
                    type="number"
                    step={1}
                    value={faixa.pontuacaoMaxima}
                    onChange={(e) =>
                      atualizarFaixa(fIdx, {
                        pontuacaoMaxima: Number.parseInt(e.target.value || '0', 10),
                      })
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs">Sinalização *</Label>
                  <Select
                    value={faixa.sinalizacao}
                    onValueChange={(val) =>
                      atualizarFaixa(fIdx, { sinalizacao: val as SinalizacaoFaixa })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sem_alerta">Sem alerta</SelectItem>
                      <SelectItem value="atencao">Atenção</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs">Título *</Label>
                <Input
                  value={faixa.titulo}
                  onChange={(e) => atualizarFaixa(fIdx, { titulo: e.target.value })}
                  placeholder="Ex.: Rastreamento positivo"
                />
              </div>

              <div>
                <Label className="text-xs">Significado clínico *</Label>
                <Textarea
                  rows={2}
                  value={faixa.significadoClinico}
                  onChange={(e) => atualizarFaixa(fIdx, { significadoClinico: e.target.value })}
                  placeholder="Explique o significado clínico e a conduta de avaliação"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">
                  NHBs sugeridas para esta faixa (opcional, 0 ou mais)
                </Label>
                {nhbs.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma NHB cadastrada em Subconjuntos.
                  </p>
                ) : (
                  <div className="max-h-32 overflow-y-auto rounded-md border p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {nhbs.map((nhb) => {
                      const marcado = faixa.nhbIds.includes(nhb.id);
                      return (
                        <label
                          key={nhb.id}
                          className="flex items-center gap-2 text-xs cursor-pointer"
                        >
                          <Checkbox
                            checked={marcado}
                            onCheckedChange={(checked) =>
                              alternarNhbFaixa(fIdx, nhb.id, Boolean(checked))
                            }
                          />
                          <span>{nhb.tituloSubconjunto}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}