import type {
  FaixaInterpretacao,
  InstrumentoClinicoDados,
  PerguntaInstrumento,
  ResultadoAvaliacaoInstrumento,
  ResultadoValidacaoInstrumento,
  SituacaoRevisaoCientifica,
} from '@/types/instrumentoClinico';

export function normalizarTextoBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function validarUrlHttps(url: string): boolean {
  const limpa = url.trim();
  if (!limpa) return true;
  try {
    const parsed = new URL(limpa);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function calcularDominioPontuacao(perguntas: PerguntaInstrumento[]): {
  minimo: number;
  maximo: number;
} | null {
  if (!perguntas.length) return null;
  let minimo = 0;
  let maximo = 0;
  for (const pergunta of perguntas) {
    if (!pergunta.alternativas.length) return null;
    const pontos = pergunta.alternativas.map((a) => a.pontos);
    minimo += Math.min(...pontos);
    maximo += Math.max(...pontos);
  }
  return { minimo, maximo };
}

export function calcularSituacaoRevisao(
  dataProximaRevisao?: string,
  referencia: Date = new Date()
): SituacaoRevisaoCientifica {
  if (!dataProximaRevisao || !/^\d{4}-\d{2}-\d{2}$/.test(dataProximaRevisao)) {
    return 'sem_prazo';
  }
  const hojeIso = referencia.toISOString().slice(0, 10);
  return dataProximaRevisao < hojeIso ? 'vencida' : 'em_dia';
}

export function validarFaixasInterpretacao(
  faixas: FaixaInterpretacao[],
  perguntas: PerguntaInstrumento[]
): string[] {
  const erros: string[] = [];
  const dominio = calcularDominioPontuacao(perguntas);
  if (!dominio) {
    erros.push('Cadastre ao menos uma pergunta com alternativas válidas antes de definir faixas.');
    return erros;
  }
  if (!faixas.length) {
    erros.push('Informe ao menos uma faixa de interpretação.');
    return erros;
  }

  for (let i = 0; i < faixas.length; i++) {
    const faixa = faixas[i];
    const rotulo = `Faixa ${i + 1}`;
    if (!faixa.titulo.trim()) {
      erros.push(`${rotulo}: informe o título da faixa.`);
    }
    if (!faixa.significadoClinico.trim()) {
      erros.push(`${rotulo}: informe o significado clínico.`);
    }
    if (!Number.isInteger(faixa.pontuacaoMinima) || !Number.isInteger(faixa.pontuacaoMaxima)) {
      erros.push(`${rotulo}: os limites de pontuação devem ser números inteiros.`);
    } else if (faixa.pontuacaoMinima > faixa.pontuacaoMaxima) {
      erros.push(`${rotulo}: pontuação mínima não pode ser maior que a máxima.`);
    }
  }

  const ordenadas = [...faixas].sort((a, b) => a.pontuacaoMinima - b.pontuacaoMinima);
  if (ordenadas[0].pontuacaoMinima > dominio.minimo) {
    erros.push(
      `Lacuna nas faixas: a pontuação mínima possível (${dominio.minimo}) não está coberta.`
    );
  }
  if (ordenadas[0].pontuacaoMinima < dominio.minimo) {
    erros.push(
      `A faixa inicial (${ordenadas[0].pontuacaoMinima}) inicia abaixo da pontuação mínima possível (${dominio.minimo}).`
    );
  }

  for (let i = 0; i < ordenadas.length - 1; i++) {
    const atual = ordenadas[i];
    const proxima = ordenadas[i + 1];
    if (proxima.pontuacaoMinima <= atual.pontuacaoMaxima) {
      erros.push(
        `Sobreposição entre as faixas "${atual.titulo || i + 1}" (${atual.pontuacaoMinima}–${atual.pontuacaoMaxima}) e "${proxima.titulo || i + 2}" (${proxima.pontuacaoMinima}–${proxima.pontuacaoMaxima}).`
      );
    } else if (proxima.pontuacaoMinima > atual.pontuacaoMaxima + 1) {
      erros.push(
        `Lacuna entre as pontuações ${atual.pontuacaoMaxima} e ${proxima.pontuacaoMinima}.`
      );
    }
  }

  const ultima = ordenadas[ordenadas.length - 1];
  if (ultima.pontuacaoMaxima < dominio.maximo) {
    erros.push(
      `Lacuna nas faixas: a pontuação máxima possível (${dominio.maximo}) não está coberta.`
    );
  }
  if (ultima.pontuacaoMaxima > dominio.maximo) {
    erros.push(
      `A faixa final (${ultima.pontuacaoMaxima}) ultrapassa a pontuação máxima possível (${dominio.maximo}).`
    );
  }

  return erros;
}

export function validarInstrumentoClinico(
  dados: InstrumentoClinicoDados,
  modo: 'rascunho' | 'publicacao'
): ResultadoValidacaoInstrumento {
  const erros: string[] = [];

  if (!dados.nome.trim()) erros.push('Informe o nome do instrumento.');
  if (!dados.sigla.trim()) erros.push('Informe a sigla do instrumento.');

  for (let i = 0; i < dados.fontes.length; i++) {
    const fonte = dados.fontes[i];
    if (!fonte.titulo.trim()) {
      erros.push(`Fonte ${i + 1}: informe o título da referência.`);
    }
    if (fonte.url && !validarUrlHttps(fonte.url)) {
      erros.push(`Fonte ${i + 1}: o endereço deve ser uma URL HTTPS válida.`);
    }
  }

  if (modo === 'rascunho') {
    return { valido: erros.length === 0, erros };
  }

  // Validações completas para publicação
  if (!dados.finalidade.trim()) erros.push('Informe a finalidade do instrumento.');
  if (!dados.instrucoes.trim()) erros.push('Informe as instruções de aplicação.');
  if (!dados.protocoloIds.length) {
    erros.push('Selecione ao menos um protocolo existente.');
  }
  if (!dados.fontes.length && !dados.protocoloIds.length) {
    erros.push('Informe ao menos uma fonte científica ou vincule um protocolo de referência.');
  }

  if (!dados.perguntas.length) {
    erros.push('Adicione ao menos uma pergunta ao instrumento.');
  }

  for (let i = 0; i < dados.perguntas.length; i++) {
    const p = dados.perguntas[i];
    const rotulo = `Pergunta ${i + 1}`;
    if (!p.texto.trim()) {
      erros.push(`${rotulo}: informe o enunciado.`);
    }
    if (!p.obrigatoria) {
      erros.push(`${rotulo}: nesta versão todas as perguntas devem ser obrigatórias para publicar.`);
    }
    if (p.alternativas.length < 2) {
      erros.push(`${rotulo}: informe ao menos 2 alternativas.`);
    }
    const textosVistos = new Set<string>();
    for (let j = 0; j < p.alternativas.length; j++) {
      const alt = p.alternativas[j];
      if (!alt.texto.trim()) {
        erros.push(`${rotulo}, alternativa ${j + 1}: informe o texto.`);
      } else {
        const chave = normalizarTextoBusca(alt.texto);
        if (textosVistos.has(chave)) {
          erros.push(`${rotulo}: alternativa duplicada ("${alt.texto.trim()}").`);
        }
        textosVistos.add(chave);
      }
      if (!Number.isInteger(alt.pontos) || alt.pontos < 0) {
        erros.push(`${rotulo}, alternativa ${j + 1}: os pontos devem ser um número inteiro maior ou igual a 0.`);
      }
    }
  }

  erros.push(...validarFaixasInterpretacao(dados.faixasInterpretacao, dados.perguntas));

  return { valido: erros.length === 0, erros };
}

export function avaliarInstrumentoPontuado(
  dados: Pick<InstrumentoClinicoDados, 'perguntas' | 'faixasInterpretacao'>,
  respostasPorPerguntaId: Record<string, string>
): ResultadoAvaliacaoInstrumento {
  const perguntasNaoRespondidas: string[] = [];
  let pontuacaoTotal = 0;

  for (const pergunta of dados.perguntas) {
    const altId = respostasPorPerguntaId[pergunta.id];
    const alternativa = pergunta.alternativas.find((a) => a.id === altId);
    if (!alternativa) {
      if (pergunta.obrigatoria) {
        perguntasNaoRespondidas.push(pergunta.id);
      }
    } else {
      pontuacaoTotal += alternativa.pontos;
    }
  }

  if (perguntasNaoRespondidas.length > 0) {
    return {
      completo: false,
      pontuacaoTotal,
      perguntasNaoRespondidas,
    };
  }

  const faixa = dados.faixasInterpretacao.find(
    (f) => pontuacaoTotal >= f.pontuacaoMinima && pontuacaoTotal <= f.pontuacaoMaxima
  );

  return {
    completo: true,
    pontuacaoTotal,
    faixa,
    perguntasNaoRespondidas: [],
  };
}

export function criarModeloCAGE(instrumentoId = ''): InstrumentoClinicoDados {
  return {
    instrumentoId,
    versao: 1,
    status: 'rascunho',
    tipo: 'questionario_pontuado',
    nome: 'Questionário CAGE',
    sigla: 'CAGE',
    finalidade:
      'Rastreamento breve de problemas relacionados ao consumo de álcool; sensibilidade limitada para problemas iniciais relacionados ao álcool.',
    instrucoes:
      'Aplicar as 4 perguntas de resposta única (Não = 0 ponto; Sim = 1 ponto) e somar a pontuação total (0 a 4 pontos).',
    protocoloIds: [],
    fontes: [
      {
        id: 'fonte-cage-pef-vol1',
        tipo: 'protocolo',
        titulo: 'Protocolo de Enfermagem de Florianópolis — Volume 1',
        identificacao: 'Seção 4.1.2, página 37 do PDF, versão 1.7 (dez/2020)',
        observacao: 'Referência clínica para rastreamento breve do consumo de álcool (CAGE).',
      },
    ],
    perguntas: [
      {
        id: 'cage-c',
        codigo: 'C',
        texto:
          'Alguma vez o(a) sr.(a) sentiu que deveria diminuir a quantidade de bebida ou parar de beber?',
        obrigatoria: true,
        alternativas: [
          { id: 'cage-c-nao', texto: 'Não', pontos: 0 },
          { id: 'cage-c-sim', texto: 'Sim', pontos: 1 },
        ],
      },
      {
        id: 'cage-a',
        codigo: 'A',
        texto: 'As pessoas o(a) aborrecem porque criticam o seu modo de beber?',
        obrigatoria: true,
        alternativas: [
          { id: 'cage-a-nao', texto: 'Não', pontos: 0 },
          { id: 'cage-a-sim', texto: 'Sim', pontos: 1 },
        ],
      },
      {
        id: 'cage-g',
        codigo: 'G',
        texto: 'O(a) sr.(a) se sente culpado(a) pela maneira com que costuma beber?',
        obrigatoria: true,
        alternativas: [
          { id: 'cage-g-nao', texto: 'Não', pontos: 0 },
          { id: 'cage-g-sim', texto: 'Sim', pontos: 1 },
        ],
      },
      {
        id: 'cage-e',
        codigo: 'E',
        texto:
          'O(a) sr.(a) costuma beber pela manhã (ao acordar) para diminuir o nervosismo ou ressaca?',
        obrigatoria: true,
        alternativas: [
          { id: 'cage-e-nao', texto: 'Não', pontos: 0 },
          { id: 'cage-e-sim', texto: 'Sim', pontos: 1 },
        ],
      },
    ],
    faixasInterpretacao: [
      {
        id: 'cage-faixa-0-1',
        pontuacaoMinima: 0,
        pontuacaoMaxima: 1,
        titulo: 'Abaixo do ponto de corte',
        significadoClinico:
          'Abaixo do ponto de corte; não exclui problemas relacionados ao consumo de álcool.',
        sinalizacao: 'sem_alerta',
        nhbIds: [],
      },
      {
        id: 'cage-faixa-2-4',
        pontuacaoMinima: 2,
        pontuacaoMaxima: 4,
        titulo: 'Rastreamento positivo',
        significadoClinico:
          'Rastreamento positivo: duas ou mais respostas afirmativas indicam grande possibilidade de dependência de álcool conforme protocolo; requer avaliação clínica, NÃO é diagnóstico.',
        sinalizacao: 'atencao',
        nhbIds: [],
      },
    ],
  };
}