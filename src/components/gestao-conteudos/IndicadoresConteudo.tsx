
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Activity, FileText, Target, Zap, Heart, TestTube, ClipboardCheck, BadgeCheck } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { Diagnostico } from '@/services/bancodados/rolEnfermagemDB';
import { getSinaisVitaisCount } from '@/services/bancodados/sinaisVitaisDB';
import { getExamesCount } from '@/services/bancodados/examesDB';
import { listarSugestoes } from '@/services/bancodados/intervencoesAutoraisDB';
import { resumoAprovacaoOriginais } from '@/utils/sugestoesIntervencoes';
import IndicadorInstrumentosClinicos from './IndicadorInstrumentosClinicos';

interface IndicadoresData {
  totalDiagnosticos: number;
  totalSubconjuntos: number;
  totalResultados: number;
  totalIntervencoes: number;
  totalSinaisVitais: number;
  totalExames: number;
  totalSistemas: number;
  totalExamesFisicos: number;
  totalSugestoes: number;
  sugestoesAprovadas: number;
  sugestoesParciais: number;
}

const IndicadoresConteudo = ({onAbrirInstrumentos}:{onAbrirInstrumentos?:()=>void}) => {
  const [indicadores, setIndicadores] = useState<IndicadoresData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const carregarIndicadores = async () => {
      try {
        setLoading(true);

        // Buscar total de diagnósticos
        const diagnosticosSnapshot = await getDocs(collection(db, 'rolEnfermagem'));
        const totalDiagnosticos = diagnosticosSnapshot.size;

        // Buscar total de subconjuntos
        const subconjuntosSnapshot = await getDocs(collection(db, 'subconjuntosEnfermagem'));
        const totalSubconjuntos = subconjuntosSnapshot.size;

        // Buscar total de sinais vitais
        const totalSinaisVitais = await getSinaisVitaisCount();

        // Buscar total de exames
        const totalExames = await getExamesCount();
        const aprovacao = resumoAprovacaoOriginais(await listarSugestoes());

        // Sistemas e exames físicos estruturados para revisão por sistema
        const sistemasSnapshot = await getDocs(collection(db, 'RevisaoSistemas'));
        const totalSistemas = sistemasSnapshot.size;
        const totalExamesFisicos = sistemasSnapshot.docs.reduce((quantidade, sistema) => {
          const exames = sistema.data().exames;
          return quantidade + (Array.isArray(exames) ? exames.length : 0);
        }, 0);

        // Calcular total de resultados esperados e intervenções
        let totalResultados = 0;
        let totalIntervencoes = 0;

        diagnosticosSnapshot.docs.forEach(doc => {
          const diagnostico = doc.data() as Diagnostico;
          if (diagnostico.resultadosEsperados) {
            totalResultados += diagnostico.resultadosEsperados.length;
            
            diagnostico.resultadosEsperados.forEach(resultado => {
              if (resultado.intervencoes) {
                totalIntervencoes += resultado.intervencoes.length;
              }
            });
          }
        });

        setIndicadores({
          totalDiagnosticos,
          totalSubconjuntos,
          totalResultados,
          totalIntervencoes,
          totalSinaisVitais,
          totalExames,
          totalSistemas,
          totalExamesFisicos,
          totalSugestoes: aprovacao.total,
          sugestoesAprovadas: aprovacao.integrais,
          sugestoesParciais: aprovacao.parciais,
        });
      } catch (error) {
        console.error('Erro ao carregar indicadores:', error);
      } finally {
        setLoading(false);
      }
    };

    void carregarIndicadores();
    window.addEventListener('csae-sugestao-decidida', carregarIndicadores);
    return () => window.removeEventListener('csae-sugestao-decidida', carregarIndicadores);
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4 mb-6">
        {[...Array(8)].map((_, i) => (
          <Card key={i} className="min-w-0">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-4" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16 mb-1" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
        <IndicadorInstrumentosClinicos onAbrir={onAbrirInstrumentos}/>
      </div>
    );
  }

  if (!indicadores) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4 mb-6">
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-muted-foreground">
              Erro ao carregar indicadores
            </p>
          </CardContent>
        </Card>
        <IndicadorInstrumentosClinicos onAbrir={onAbrirInstrumentos}/>
      </div>
    );
  }

  const cards = [
    {
      title: "Total de Diagnósticos",
      value: indicadores.totalDiagnosticos,
      description: "Diagnósticos cadastrados",
      icon: FileText,
      color: "text-blue-600"
    },
    {
      title: "Total de Subconjuntos",
      value: indicadores.totalSubconjuntos,
      description: "Subconjuntos disponíveis",
      icon: Activity,
      color: "text-green-600"
    },
    {
      title: "Resultados Esperados",
      value: indicadores.totalResultados,
      description: "Resultados definidos",
      icon: Target,
      color: "text-orange-600"
    },
    {
      title: "Total de Intervenções",
      value: indicadores.totalIntervencoes,
      description: "Intervenções cadastradas",
      icon: Zap,
      color: "text-purple-600"
    },
    {
      title: "Total de Sinais Vitais",
      value: indicadores.totalSinaisVitais,
      description: "Sinais vitais cadastrados",
      icon: Heart,
      color: "text-red-600"
    },
    {
      title: "Total de Exames",
      value: indicadores.totalExames,
      description: "Exames cadastrados",
      icon: TestTube,
      color: "text-cyan-600"
    },
    {
      title: "Revisão de Sistemas",
      value: indicadores.totalSistemas,
      description: `${indicadores.totalExamesFisicos} exames físicos estruturados`,
      icon: ClipboardCheck,
      color: "text-teal-600"
    },
    {
      title: 'Aprovação de Sugestões',
      value: indicadores.totalSugestoes === 0 ? 'Sem dados' : `${((indicadores.sugestoesAprovadas / indicadores.totalSugestoes) * 100).toFixed(1)}%`,
      description: `${indicadores.sugestoesAprovadas} de ${indicadores.totalSugestoes} submissões originais integralmente aprovadas · ${indicadores.sugestoesParciais} parciais`,
      icon: BadgeCheck,
      color: 'text-emerald-600',
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4 mb-6">
      {cards.map((card, index) => {
        const IconComponent = card.icon;
        return (
          <Card key={index} className="min-w-0 h-full grid grid-rows-[minmax(3.5rem,auto)_1fr]" title={index === 7 ? 'Denominador: submissões originais enviadas pelos enfermeiros. Derivadas não ampliam o total; aprovação parcial é exibida separadamente.' : undefined}>
            <CardHeader className="grid grid-cols-[1fr_auto] items-start gap-2 pb-2">
              <CardTitle className="text-sm font-medium leading-snug">{card.title}</CardTitle>
              <IconComponent className={`h-4 w-4 shrink-0 ${card.color}`} />
            </CardHeader>
            <CardContent className="flex flex-col justify-end">
              <div className="text-2xl font-bold">{card.value}</div>
              <p className="text-xs text-muted-foreground">{card.description}</p>
            </CardContent>
          </Card>
        );
      })}
      <IndicadorInstrumentosClinicos onAbrir={onAbrirInstrumentos}/>
    </div>
  );
};

export default IndicadoresConteudo;
