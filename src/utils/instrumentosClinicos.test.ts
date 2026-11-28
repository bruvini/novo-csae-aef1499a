import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avaliarInstrumentoPontuado,
  calcularSituacaoRevisao,
  criarModeloCAGE,
  normalizarTextoBusca,
  validarInstrumentoClinico,
  validarUrlHttps,
} from './instrumentosClinicos';

test('modelo CAGE pontua corretamente de 0 a 4 e classifica faixas sem alerta / atenção', () => {
  const cage = criarModeloCAGE('cage-1');
  const perguntas = cage.perguntas;
  assert.equal(perguntas.length, 4);

  for (let positivos = 0; positivos <= 4; positivos++) {
    const respostas: Record<string, string> = {};
    perguntas.forEach((p, idx) => {
      const alt = p.alternativas.find((a) => a.pontos === (idx < positivos ? 1 : 0));
      assert.ok(alt);
      respostas[p.id] = alt.id;
    });

    const resultado = avaliarInstrumentoPontuado(cage, respostas);
    assert.equal(resultado.completo, true);
    assert.equal(resultado.pontuacaoTotal, positivos);
    assert.ok(resultado.faixa);
    if (positivos <= 1) {
      assert.equal(resultado.faixa.sinalizacao, 'sem_alerta');
    } else {
      assert.equal(resultado.faixa.sinalizacao, 'atencao');
    }
  }
});

test('avaliação com respostas incompletas sinaliza perguntas não respondidas', () => {
  const cage = criarModeloCAGE('cage-1');
  const resultado = avaliarInstrumentoPontuado(cage, {
    'cage-c': 'cage-c-sim',
  });
  assert.equal(resultado.completo, false);
  assert.deepEqual(resultado.perguntasNaoRespondidas, ['cage-a', 'cage-g', 'cage-e']);
});

test('validação rejeita lacuna e sobreposição nas faixas de interpretação', () => {
  const comLacuna = criarModeloCAGE('cage-gap');
  comLacuna.protocoloIds = ['prot-1'];
  comLacuna.faixasInterpretacao = [
    { ...comLacuna.faixasInterpretacao[0], pontuacaoMinima: 0, pontuacaoMaxima: 1 },
    { ...comLacuna.faixasInterpretacao[1], pontuacaoMinima: 3, pontuacaoMaxima: 4 },
  ];
  const resLacuna = validarInstrumentoClinico(comLacuna, 'publicacao');
  assert.equal(resLacuna.valido, false);
  assert.ok(resLacuna.erros.some((e) => e.includes('Lacuna')));

  const comSobreposicao = criarModeloCAGE('cage-overlap');
  comSobreposicao.protocoloIds = ['prot-1'];
  comSobreposicao.faixasInterpretacao = [
    { ...comSobreposicao.faixasInterpretacao[0], pontuacaoMinima: 0, pontuacaoMaxima: 2 },
    { ...comSobreposicao.faixasInterpretacao[1], pontuacaoMinima: 2, pontuacaoMaxima: 4 },
  ];
  const resOverlap = validarInstrumentoClinico(comSobreposicao, 'publicacao');
  assert.equal(resOverlap.valido, false);
  assert.ok(resOverlap.erros.some((e) => e.includes('Sobreposição')));
});

test('validação rejeita URL não HTTPS ou malformada e aceita múltiplos protocolos', () => {
  assert.equal(validarUrlHttps('https://saude.pmf.sc.gov.br/protocolos'), true);
  assert.equal(validarUrlHttps('http://exemplo.com/doc'), false);
  assert.equal(validarUrlHttps('javascript:alert(1)'), false);
  assert.equal(validarUrlHttps(''), true);

  const cage = criarModeloCAGE('cage-multi');
  cage.protocoloIds = ['prot-1', 'prot-2'];
  const valido = validarInstrumentoClinico(cage, 'publicacao');
  assert.equal(valido.valido, true);

  cage.fontes[0].url = 'http://inseguro.org';
  const invalido = validarInstrumentoClinico(cage, 'publicacao');
  assert.equal(invalido.valido, false);
  assert.ok(invalido.erros.some((e) => e.includes('HTTPS')));
});

test('normalização acento-insensível e situação de revisão científica', () => {
  assert.equal(normalizarTextoBusca('Avaliação Álcool — CAGE'), 'avaliacao alcool — cage');
  const ref = new Date('2026-11-28T12:00:00Z');
  assert.equal(calcularSituacaoRevisao(undefined, ref), 'sem_prazo');
  assert.equal(calcularSituacaoRevisao('2026-12-01', ref), 'em_dia');
  assert.equal(calcularSituacaoRevisao('2026-11-01', ref), 'vencida');
});