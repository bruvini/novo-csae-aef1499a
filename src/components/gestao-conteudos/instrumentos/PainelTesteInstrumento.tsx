import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import type { InstrumentoClinicoDados } from '@/types/instrumentoClinico';
import { avaliarInstrumentoPontuado } from '@/utils/instrumentosClinicos';

interface PainelTesteInstrumentoProps {
  instrumento: InstrumentoClinicoDados;
  mapaNhbs: Record<string, string>;
}

export default function PainelTesteInstrumento({
  instrumento,
  mapaNhbs,
}: PainelTesteInstrumentoProps) {
  const [respostas, setRespostas] = useState<Record<string, string>>({});

  const resultado = useMemo(
    () => avaliarInstrumentoPontuado(instrumento, respostas),
    [instrumento, respostas]
  );

  const selecionar = (perguntaId: string, alternativaId: string) => {
    setRespostas((prev) => ({ ...prev, [perguntaId]: alternativaId }));
  };

  const limpar = () => setRespostas({});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-sm">
        <span className="text-muted-foreground">
          Simulação administrativa — as respostas abaixo não são gravadas no banco de dados.
        </span>
        <Button type="button" variant="outline" size="sm" onClick={limpar}>
          <RotateCcw className="mr-2 h-3.5 w-3.5" />
          Limpar simulação
        </Button>
      </div>

      {instrumento.instrucoes && (
        <p className="text-sm text-muted-foreground">{instrumento.instrucoes}</p>
      )}

      {instrumento.perguntas.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma pergunta cadastrada ainda para testar.
        </p>
      ) : (
        <div className="space-y-3">
          {instrumento.perguntas.map((pergunta, idx) => (
            <Card key={pergunta.id}>
              <CardContent className="pt-4 space-y-2.5">
                <div className="font-medium text-sm">
                  {pergunta.codigo ? `${pergunta.codigo} — ` : `${idx + 1}. `}
                  {pergunta.texto || 'Pergunta sem enunciado'}
                  {pergunta.obrigatoria && <span className="text-destructive ml-1">*</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {pergunta.alternativas.map((alt) => {
                    const selecionada = respostas[pergunta.id] === alt.id;
                    return (
                      <Button
                        key={alt.id}
                        type="button"
                        size="sm"
                        variant={selecionada ? 'default' : 'outline'}
                        onClick={() => selecionar(pergunta.id, alt.id)}
                      >
                        {alt.texto || 'Alternativa'} ({alt.pontos} pt{alt.pontos === 1 ? '' : 's'})
                      </Button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="border-csae-green-200 bg-csae-green-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between gap-2">
            <span>Resultado da simulação</span>
            <Badge variant="secondary">Pontuação: {resultado.pontuacaoTotal}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {!resultado.completo ? (
            <p className="text-muted-foreground">
              Responda todas as perguntas obrigatórias ({resultado.perguntasNaoRespondidas.length}{' '}
              restante{resultado.perguntasNaoRespondidas.length === 1 ? '' : 's'}) para ver a
              classificação final.
            </p>
          ) : resultado.faixa ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {resultado.faixa.sinalizacao === 'atencao' ? (
                  <Badge variant="destructive" className="gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Atenção
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1 border-csae-green-600 text-csae-green-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Sem alerta
                  </Badge>
                )}
                <span className="font-semibold">{resultado.faixa.titulo}</span>
                <span className="text-xs text-muted-foreground">
                  ({resultado.faixa.pontuacaoMinima} a {resultado.faixa.pontuacaoMaxima} pts)
                </span>
              </div>
              <p className="text-foreground">{resultado.faixa.significadoClinico}</p>
              {resultado.faixa.nhbIds.length > 0 && (
                <div className="pt-1">
                  <span className="text-xs font-medium text-muted-foreground block mb-1">
                    NHBs sugeridas para avaliação clínica (não aplicadas automaticamente):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {resultado.faixa.nhbIds.map((id) => (
                      <Badge key={id} variant="secondary">
                        {mapaNhbs[id] || id}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-destructive">
              Nenhuma faixa de interpretação cobre a pontuação {resultado.pontuacaoTotal}.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}