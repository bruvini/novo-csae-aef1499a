import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dominioPontuacao, pontuarInstrumento, validarInstrumento } from './instrumentosClinicos';
import { MODELOS_INSTRUMENTOS, identificarModeloCadastrado, modelosDisponiveis, montarModeloInstrumento } from './modelosInstrumentosClinicos';
import type { InstrumentoRegistro, ReferenciaClinica } from '@/types/instrumentosClinicos';

const protocolos: ReferenciaClinica[] = Array.from({length:8},(_,i)=>({
  id:`protocolo${i+1}`,tituloSubconjunto:`Protocolo de Enfermagem Volume ${i+1}`,
  tipoSubconjunto:'protocolo',volumeProtocolo:i+1,
}));
function montar(id: Parameters<typeof montarModeloInstrumento>[0]) {
  return montarModeloInstrumento(id,protocolos);
}
function registrado(id: Parameters<typeof montarModeloInstrumento>[0], extras: Partial<InstrumentoRegistro> = {}) {
  return {...montar(id),id:`registro-${id}`,serieId:`registro-${id}`,
    versao:1,estado:'rascunho' as const,origemVersaoId:'',...extras} as InstrumentoRegistro;
}
test('catálogo contém oito modelos completos e não preenche o banco automaticamente', () => {
  assert.equal(MODELOS_INSTRUMENTOS.length,8);
  assert.deepEqual(MODELOS_INSTRUMENTOS.map(m=>m.id),[
    'cage','fagerstrom','audit','braden','flacc','vcss','dermatite_incontinencia','ciwa_ar',
  ]);
  for(const modelo of MODELOS_INSTRUMENTOS) {
    const d=montar(modelo.id);
    assert.equal(d.modeloOrigemId,modelo.id);
    assert.ok(d.protocoloIds.length>0,`Falta vínculo para ${modelo.nome}`);
    assert.ok(d.fontes.length>0);
    assert.ok(d.perguntas.every(p=>p.alternativas.every(a=>Number.isInteger(a.pontos))));
    assert.deepEqual(validarInstrumento(d,true),[],`Definição inválida para ${modelo.nome}`);
    const dominio=dominioPontuacao(d.perguntas);
    assert.ok(dominio);
    const faixas=[...d.faixas].sort((a,b)=>a.minimo-b.minimo);
    assert.equal(faixas[0].minimo,dominio!.minimo);
    assert.equal(faixas[faixas.length-1].maximo,dominio!.maximo);
    const semResposta=pontuarInstrumento(d,{});
    assert.equal(semResposta,null);
    const respostasMaximas=Object.fromEntries(d.perguntas.map(p=>[
      p.id,[...p.alternativas].sort((a,b)=>b.pontos-a.pontos)[0].id,
    ]));
    assert.equal(pontuarInstrumento(d,respostasMaximas)?.pontos,dominio!.maximo);
  }
});
test('faixas e exceções de pontuação refletem os protocolos', () => {
  const f=montar('fagerstrom');
  assert.equal(f.perguntas.length,6);
  assert.deepEqual([dominioPontuacao(f.perguntas)?.minimo,dominioPontuacao(f.perguntas)?.maximo],[0,10]);
  assert.deepEqual(f.faixas.map(x=>[x.minimo,x.maximo]),[[0,2],[3,4],[5,5],[6,7],[8,10]]);
  const audit=montar('audit');
  assert.equal(audit.perguntas.length,10);
  assert.deepEqual(audit.perguntas.slice(8).map(p=>p.alternativas.map(a=>a.pontos)),[[0,2,4],[0,2,4]]);
  assert.deepEqual(audit.protocoloIds,['protocolo1','protocolo8']);
  const braden=montar('braden');
  assert.deepEqual([dominioPontuacao(braden.perguntas)?.minimo,dominioPontuacao(braden.perguntas)?.maximo],[6,23]);
  assert.deepEqual(braden.perguntas.at(-1)?.alternativas.map(x=>x.pontos),[1,2,3]);
  const flacc=montar('flacc');
  assert.equal(flacc.perguntas.length,5);
  assert.equal(dominioPontuacao(flacc.perguntas)?.maximo,10);
  const ciwa=montar('ciwa_ar');
  assert.equal(ciwa.perguntas.length,10);
  assert.equal(dominioPontuacao(ciwa.perguntas)?.maximo,67);
  assert.deepEqual(ciwa.faixas.map(f=>[f.minimo,f.maximo]),[[0,9],[10,18],[19,67]]);
});
test('template não aparece novamente após ser salvo como rascunho ou publicado', () => {
  const inicial=modelosDisponiveis([]);
  assert.equal(inicial.length,8);
  const cage=registrado('cage');
  const audit=registrado('audit',{estado:'publicado'});
  const disponiveis=modelosDisponiveis([cage,audit]);
  assert.equal(disponiveis.length,6);
  assert.ok(!disponiveis.some(x=>x.id==='cage'||x.id==='audit'));
  assert.equal(modelosDisponiveis(MODELOS_INSTRUMENTOS.map(m=>registrado(m.id))).length,0);
});
test('reconhece cadastro legado por sigla ou título, e marcador novo resiste a renomear', () => {
  const legado=registrado('fagerstrom',{modeloOrigemId:undefined,sigla:'',titulo:'Teste de Fagerström'});
  assert.equal(identificarModeloCadastrado(legado),'fagerstrom');
  const renomeado=registrado('flacc',{sigla:'Personalizado',titulo:'Acompanhamento de dor'});
  assert.equal(identificarModeloCadastrado(renomeado),'flacc');
  assert.ok(!modelosDisponiveis([legado,renomeado]).some(m=>m.id==='flacc'||m.id==='fagerstrom'));
});
test('dois usos do mesmo modelo geram IDs distintos e não alteram os já criados', () => {
  const um=montar('audit'), dois=montar('audit');
  assert.notEqual(um.perguntas[0].id,dois.perguntas[0].id);
  assert.notEqual(um.fontes[0].id,dois.fontes[0].id);
  const original=um.perguntas[0].texto;
  dois.perguntas[0].texto='Outro enunciado';
  assert.equal(um.perguntas[0].texto,original);
});
test('modelos com questões documentais problemáticas exigem conferência clínica explícita', () => {
  const dai=MODELOS_INSTRUMENTOS.find(m=>m.id==='dermatite_incontinencia');
  const ciwa=MODELOS_INSTRUMENTOS.find(m=>m.id==='ciwa_ar');
  assert.match(dai?.aviso??'',/sobreposição/i);
  assert.match(ciwa?.aviso??'',/conferir/i);
});

import {catalogoModelosDisponiveis} from '@/domain/instrumentosClinicos/catalogoModelos';
test('catálogo unificado: todos os motores, sem duplicidade, vazio quando todos já cadastrados',()=>{
 const todos=catalogoModelosDisponiveis([]);
 assert.equal(todos.length,45);assert.equal(new Set(todos.map(m=>m.id)).size,todos.length);assert.equal(new Set(todos.map(m=>m.motor)).size,5);
 const regs=todos.map((m,i)=>({...m.montar(protocolos),id:m.id,serieId:m.id,versao:1,origemVersaoId:'',estado:['rascunho','publicado','arquivado'][i%3]} as InstrumentoRegistro));
 for(const [i,m] of todos.entries()){assert.equal(regs[i].modeloOrigemId,m.id);assert.equal(regs[i].tipoMotor,m.motor);assert.equal(regs[i].configuracaoGuiada,undefined);}
 assert.deepEqual(catalogoModelosDisponiveis(regs),[]);
 const ids=['cage','imc_adulto','criterios_pe_diabetico','tabela_fr_pediatrica','curva_oms_peso_idade','guiado_ldl_friedewald'];
 const restantes=catalogoModelosDisponiveis(regs.filter(r=>!ids.includes(r.modeloOrigemId??'')));
 assert.deepEqual(restantes.map(m=>m.id).sort(),ids.sort());
});
