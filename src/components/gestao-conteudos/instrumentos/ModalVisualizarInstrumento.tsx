import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ExternalLink } from 'lucide-react';
import type { InstrumentoClinico } from '@/types/instrumentoClinico';
import { ROTULOS_TIPO_FONTE, ROTULOS_TIPO_INSTRUMENTO } from '@/types/instrumentoClinico';
import { calcularSituacaoRevisao } from '@/utils/instrumentosClinicos';
import PainelTesteInstrumento from './PainelTesteInstrumento';

interface ModalVisualizarInstrumentoProps {
  instrumento: InstrumentoClinico | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mapaProtocolos: Record<string, string>;
  mapaNhbs: Record<string, string>;
}

function formatarDataHora(valor: InstrumentoClinico['atualizadoEm']): string {
  if (!valor) return '—';
  const data = typeof (valor as { toDate?: () => Date }).toDate === 'function'
    ? (valor as { toDate: () => Date }).toDate()
    : valor instanceof Date
      ? valor
      : null;
  return data ? data.toLocaleString('pt-BR') : '—';
}

function formatarDataIso(valor?: string): string {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return '—';
  const [ano, mes, dia] = valor.split('-');
  return `${dia}/${mes}/${ano}`;
}

export default function ModalVisualizarInstrumento({
  instrumento,
  open,
  onOpenChange,
  mapaProtocolos,
  mapaNhbs,
}: ModalVisualizarInstrumentoProps) {
  if (!instrumento) return null;

  const situacao = calcularSituacaoRevisao(instrumento.dataProximaRevisao);
  const rotuloSituacao =
    situacao === 'em_dia'
      ? 'Revisão em dia'
      : situacao === 'vencida'
        ? 'Revisão vencida'
        : 'Sem prazo configurado';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span>{instrumento.nome}</span>
            <Badge variant="outline">{instrumento.sigla}</Badge>
            <Badge variant={instrumento.status === 'publicado' ? 'default' : 'secondary'}>
              {instrumento.status === 'publicado' ? 'Publicado' : 'Rascunho'} • v{instrumento.versao}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-md border p-3 text-xs bg-muted/30">
          <div>
            <span className="text-muted-foreground block">Última atualização</span>
            <span className="font-medium">{formatarDataHora(instrumento.atualizadoEm)}</span>
          </div>
          <div>
            <span className="text-muted-foreground block">Situação da revisão</span>
            <Badge
              variant={situacao === 'vencida' ? 'destructive' : 'outline'}
              className="mt-0.5"
            >
              {rotuloSituacao}
            </Badge>
          </div>
          <div>
            <span className="text-muted-foreground block">Próxima revisão</span>
            <span className="font-medium">{formatarDataIso(instrumento.dataProximaRevisao)}</span>
          </div>
        </div>

        <Tabs defaultValue="testar" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="testar">Testar instrumento</TabsTrigger>
            <TabsTrigger value="detalhes">Detalhes e fontes</TabsTrigger>
          </TabsList>

          <TabsContent value="testar" className="pt-3">
            <PainelTesteInstrumento instrumento={instrumento} mapaNhbs={mapaNhbs} />
          </TabsContent>

          <TabsContent value="detalhes" className="pt-3 space-y-4 text-sm">
            <div>
              <h4 className="font-semibold mb-1">Tipo e finalidade</h4>
              <p className="text-xs text-muted-foreground mb-1">
                {ROTULOS_TIPO_INSTRUMENTO[instrumento.tipo]}
              </p>
              <p>{instrumento.finalidade || '—'}</p>
            </div>

            <div>
              <h4 className="font-semibold mb-1">Protocolos vinculados</h4>
              <div className="flex flex-wrap gap-1.5">
                {instrumento.protocoloIds.length > 0 ? (
                  instrumento.protocoloIds.map((id) => (
                    <Badge key={id} variant="secondary">
                      {mapaProtocolos[id] || id}
                    </Badge>
                  ))
                ) : (
                  <span className="text-muted-foreground">Nenhum protocolo vinculado.</span>
                )}
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-1">Fontes científicas</h4>
              {instrumento.fontes.length > 0 ? (
                <ul className="space-y-2">
                  {instrumento.fontes.map((fonte) => (
                    <li key={fonte.id} className="rounded-md border p-2.5 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{ROTULOS_TIPO_FONTE[fonte.tipo]}</Badge>
                        <span className="font-medium">{fonte.titulo}</span>
                      </div>
                      {fonte.identificacao && (
                        <p className="text-xs text-muted-foreground">{fonte.identificacao}</p>
                      )}
                      {fonte.observacao && (
                        <p className="text-xs text-muted-foreground">{fonte.observacao}</p>
                      )}
                      {fonte.url && (
                        <a
                          href={fonte.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-csae-green-700 hover:underline"
                        >
                          {fonte.url}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Nenhuma fonte adicional cadastrada.</p>
              )}
            </div>

            <div className="text-xs text-muted-foreground border-t pt-3 space-y-1">
              <p>Revisão científica: {formatarDataIso(instrumento.dataRevisaoCientifica)}</p>
              <p>Criado por: {instrumento.criadoPorNome || '—'}</p>
              <p>Atualizado por: {instrumento.atualizadoPorNome || '—'}</p>
              {instrumento.publicadoPorNome && (
                <p>
                  Publicado por: {instrumento.publicadoPorNome} em{' '}
                  {formatarDataHora(instrumento.publicadoEm)}
                </p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}