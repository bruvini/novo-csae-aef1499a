import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataUTC, executarFormula, validarConfiguracaoFormula } from './formulaNumericaTemporal';
import { configuracaoIdadeGestacional, definicaoFormulaEmBranco, definicaoIdadeGestacional, modeloIdadeGestacionalJaExiste } from './modeloIdadeGestacional';
import { validarInstrumento, pontuarInstrumento } from '@/utils/instrumentosClinicos';

function executar(dum:string,ref:string){
 return executarFormula(configuracaoIdadeGestacional(),{dum,data_referencia:ref},'ig_dum');
}
test('DUM: 100 dias = 14 semanas e 2 dias; DPP = DUM + 280 dias',()=>{
 const r=executar('2026-01-01','2026-04-11');
 assert.equal(r.ok,true);
 if(!r.ok)return;
 assert.equal(r.resultados[0].valor,100);
 assert.equal(r.resultados[0].texto,'14 semana(s) e 2 dia(s)');
 assert.equal(r.resultados[1].valor,'2026-10-08');
});
test('DUM: ano bissexto e virada de ano não dependem do fuso local',()=>{
 const r=executar('2024-02-29','2024-03-07');
 assert.equal(r.ok,true);
 if(!r.ok)return;
 assert.equal(r.resultados[0].texto,'1 semana(s) e 0 dia(s)');
 assert.equal(r.resultados[1].valor,'2024-12-05');
 const virada=executar('2025-12-31','2026-01-01');
 assert.equal(virada.ok,true);
 if(virada.ok)assert.equal(virada.resultados[0].valor,1);
});
test('DUM: 0 dias permitido; 42 semanas completas sem alerta, >42 exige avaliação',()=>{
 const zero=executar('2026-01-01','2026-01-01');
 assert.equal(zero.ok,true);
 if(zero.ok)assert.equal(zero.resultados[0].texto,'0 semana(s) e 0 dia(s)');
 const dias294=new Date(Date.UTC(2026,0,1)+294*86400000).toISOString().slice(0,10);
 const ig42=executar('2026-01-01',dias294);
 assert.equal(ig42.ok,true);
 if(ig42.ok)assert.equal(ig42.resultados[0].alerta,undefined);
 const dias295=new Date(Date.UTC(2026,0,1)+295*86400000).toISOString().slice(0,10);
 const alerta=executar('2026-01-01',dias295);
 assert.equal(alerta.ok,true);
 if(alerta.ok)assert.ok(alerta.resultados[0].alerta);
});
test('DUM: datas impossíveis, posterior à avaliação e acima de 45 semanas são recusadas',()=>{
 for(const [dum,ref] of [
 ['2026-02-30','2026-03-01'],['2025-02-29','2025-03-05'],['2026-13-01','2026-02-01'],
 ['2026-11-28','2026-11-27'],['2026-01-01','2027-01-01'],
 ]) {
   const r=executar(dum,ref);
   assert.equal(r.ok,false,`Deveria rejeitar ${dum} → ${ref}`);
 }
 assert.equal(dataUTC('2024-02-29')!==null,true);
 assert.equal(dataUTC('2026-02-29'),null);
});
test('modelo DUM exige DPP de 280 dias e mesma fórmula mesmo após edição maliciosa',()=>{
 const padrao=configuracaoIdadeGestacional();
 assert.deepEqual(validarConfiguracaoFormula(padrao,'ig_dum'),[]);
 padrao.parametros[0].valor=282;
 assert.ok(validarConfiguracaoFormula(padrao,'ig_dum').some(e=>e.includes('280')));
 assert.equal(executarFormula(padrao,{dum:'2026-01-01',data_referencia:'2026-04-01'},'ig_dum').ok,false);
});
test('cadastro DUM é reconhecido por marcador estável ou sigla e não altera legado',()=>{
 const d=definicaoIdadeGestacional([{id:'p3',tituloSubconjunto:'Protocolo 3',tipoSubconjunto:'Protocolo',volumeProtocolo:3}]);
 assert.equal(d.tipoMotor,'formula_numerica');
 assert.deepEqual(d.protocoloIds,['p3']);
 assert.deepEqual(validarInstrumento(d,true),[]);
 assert.equal(pontuarInstrumento(d,{}),null);
 assert.equal(modeloIdadeGestacionalJaExiste([{modeloOrigemId:'ig_dum',sigla:'X',titulo:'renomeado'}]),true);
 assert.equal(modeloIdadeGestacionalJaExiste([{sigla:'IG-DUM',titulo:'antigo'}]),true);
 assert.equal(modeloIdadeGestacionalJaExiste([]),false);
});
test('motor numérico também calcula operações aritméticas sem código executável',()=>{
 const d=definicaoFormulaEmBranco();
 d.configuracaoFormula!.entradas=[
   {chave:'a',titulo:'A',tipo:'numero',obrigatorio:true},
   {chave:'b',titulo:'B',tipo:'inteiro',obrigatorio:true},
 ];
 d.configuracaoFormula!.saidas=[{
  chave:'resultado',titulo:'Quociente',formato:'numero',unidade:'unidade',
  expressao:{tipo:'operacao',operador:'dividir',termos:[
   {tipo:'entrada_numerica',chave:'a'},{tipo:'entrada_numerica',chave:'b'},
  ]},
 }];
 assert.deepEqual(validarConfiguracaoFormula(d.configuracaoFormula),[]);
 const ok=executarFormula(d.configuracaoFormula,{a:'12',b:'3'});
 assert.equal(ok.ok,true);
 if(ok.ok)assert.equal(ok.resultados[0].valor,4);
 assert.equal(executarFormula(d.configuracaoFormula,{a:'12',b:'0'}).ok,false);
 assert.equal(executarFormula(d.configuracaoFormula,{a:'12',b:'3.2'}).ok,false);
});
test('fórmula não aceita referências inexistentes, saída incompatível ou operações arbitrárias',()=>{
 const base=definicaoFormulaEmBranco().configuracaoFormula!;
 assert.deepEqual(validarConfiguracaoFormula(base),[]);
 base.saidas[0].expressao={tipo:'diferenca_dias',inicio:'inexistente',fim:'data_final'};
 assert.ok(validarConfiguracaoFormula(base).length>0);
 base.saidas[0].expressao={tipo:'adicionar_dias',data:'data_inicio',dias:{tipo:'constante',valor:10}};
 assert.ok(validarConfiguracaoFormula(base).some(e=>e.includes('formato')));
});
