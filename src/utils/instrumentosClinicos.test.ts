import assert from 'node:assert/strict';
import { test } from 'node:test';
import { criarInstrumentoVazio, filtrarInstrumentos, modeloCAGE, pontuarInstrumento, validarInstrumento, selecionarVersoesVisiveis } from './instrumentosClinicos';

test('modelo CAGE tem quatro perguntas completas, 0 a 4 pontos e interpretação por faixa', () => {
  const cage = modeloCAGE(); cage.protocoloIds = ['protocolo-1'];
  assert.equal(cage.perguntas.length, 4);
  assert.deepEqual(cage.perguntas.map(p => p.codigo), ['C','A','G','E']);
  assert.deepEqual(validarInstrumento(cage, true), []);
  for (let quantidade = 0; quantidade <= 4; quantidade++) {
    const respostas = Object.fromEntries(cage.perguntas.map((p, i) => [p.id, p.alternativas[i < quantidade ? 1 : 0].id]));
    const calculado = pontuarInstrumento(cage, respostas);
    assert.equal(calculado?.pontos, quantidade);
    assert.equal(calculado?.faixa?.sinalizacao, quantidade >= 2 ? 'atencao' : 'sem_alerta');
  }
  assert.equal(pontuarInstrumento(cage, {}), null);
});
test('validação bloqueia lacuna, sobreposição, URL insegura, ausência de protocolo e opção duplicada', () => {
  const cage = modeloCAGE();
  assert.ok(validarInstrumento(cage, true).some(x => x.includes('protocolo')));
  cage.protocoloIds = ['protocolo-1', 'protocolo-2'];
  assert.deepEqual(validarInstrumento(cage, true), []);
  cage.faixas[1].minimo = 3;
  assert.ok(validarInstrumento(cage, true).some(x => x.includes('faixas')));
  cage.faixas[1].minimo = 1;
  assert.ok(validarInstrumento(cage, true).some(x => x.includes('faixas')));
  cage.faixas[1].minimo = 2;
  cage.fontes[0].url = 'javascript:alert(1)';
  assert.ok(validarInstrumento(cage, true).some(x => x.includes('HTTPS')));
  cage.fontes[0].url = '';
  cage.perguntas[0].alternativas[1].texto = ' NÃO ';
  assert.ok(validarInstrumento(cage, true).some(x => x.includes('duplicadas')));
});
test('rascunho pode ser incompleto, mas não cria escore vazio', () => {
  const d = criarInstrumentoVazio();
  assert.ok(validarInstrumento(d, true).length);
  assert.equal(pontuarInstrumento(d, {}), null);
});
test('busca textual ignora acentos e filtros combinam protocolo, NHB e situação', () => {
  const d = modeloCAGE();
  const mock = { ...d, id:'i1', serieId:'i1', versao:1, origemVersaoId:'', estado:'rascunho' as const,
    protocoloIds:['volume1'], faixas:d.faixas.map((f,i) => i===1?{...f,nhbIds:['nhb1']}:f),
  } as Parameters<typeof filtrarInstrumentos>[0][number];
  assert.equal(filtrarInstrumentos([mock], {busca:'questionario',protocoloId:'volume1',nhbId:'nhb1',estado:'rascunho',revisao:''}).length,1);
  assert.equal(filtrarInstrumentos([mock], {busca:'inexistente',protocoloId:'',nhbId:'',estado:'',revisao:''}).length,0);
});

test('versões arquivadas ficam fora da lista ativa, mas podem ser localizadas e restauradas', () => {
  const base = modeloCAGE();
  const dados = [
    { ...base, id:'a1', serieId:'a', versao:1, estado:'publicado' as const },
    { ...base, id:'a2', serieId:'a', versao:2, estado:'arquivado' as const },
    { ...base, id:'b1', serieId:'b', versao:1, estado:'rascunho' as const },
    { ...base, id:'c1', serieId:'c', versao:1, estado:'arquivado' as const },
  ] as Parameters<typeof selecionarVersoesVisiveis>[0];
  assert.deepEqual(selecionarVersoesVisiveis(dados,'todos',false).map(x=>x.id).sort(),['a1','b1']);
  assert.deepEqual(selecionarVersoesVisiveis(dados,'arquivado',false).map(x=>x.id).sort(),['a2','c1']);
  assert.deepEqual(selecionarVersoesVisiveis(dados,'publicado',false).map(x=>x.id),['a1']);
  assert.deepEqual(selecionarVersoesVisiveis(dados,'todos',true).map(x=>x.id),['a1','b1']);
});

test('filtro por motor combina com filtros existentes',()=>{const d=modeloCAGE();const x={...d,id:'a',estado:'rascunho'} as Parameters<typeof filtrarInstrumentos>[0][number];const filtros={busca:'',protocoloId:'',nhbId:'',estado:'',revisao:''};assert.equal(filtrarInstrumentos([x],{...filtros,motor:'questionario_pontuado'}).length,1);assert.equal(filtrarInstrumentos([x],{...filtros,motor:'tabela_referencia'}).length,0);});

import {imagemApoio,urlImagemApoioValida,IMAGEM_FPS_R} from './imagemInstrumento';
test('imagem de apoio opcional, HTTPS, compatibilidade FPS-R e remoção explícita',()=>{
 assert.equal(imagemApoio({modeloOrigemId:'guiado_faces_dor'}),IMAGEM_FPS_R);assert.equal(imagemApoio({modeloOrigemId:'guiado_faces_dor',imagemApoioUrl:''}),'');assert.equal(imagemApoio({modeloOrigemId:'cage'}),'');
 assert.ok(urlImagemApoioValida('https://example.org/figura.png'));assert.ok(!urlImagemApoioValida('javascript:alert(1)'));assert.ok(!urlImagemApoioValida('http://example.org/figura.png'));assert.ok(!urlImagemApoioValida('https://user:pass@example.org/figura.png'));assert.ok(validarInstrumento({...modeloCAGE(),imagemApoioUrl:'http://example.org'},false).length);
});
