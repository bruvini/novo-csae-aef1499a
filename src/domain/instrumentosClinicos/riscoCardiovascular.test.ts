import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calcularHearts,calcularPrevent,verificarMatrizesHearts,type EntradaHearts} from './riscoCardiovascular';
test('WHO Tropical Latin America: matrizes completas e extremos de células',()=>{
 assert.ok(verificarMatrizesHearts());
 const e:EntradaHearts={idade:70,sexo:'m',pas:180,tabagismo:false,diabetes:false,metodo:'laboratorial',ct:120};
 assert.equal(calcularHearts(e)?.risco,18);assert.equal(calcularHearts({...e,diabetes:true,sexo:'f',tabagismo:true,ct:280})?.risco,29);
 assert.equal(calcularHearts({...e,idade:40,pas:110,sexo:'f',metodo:'nao_laboratorial',imc:22})?.risco,1);
 assert.equal(calcularHearts({...e,idade:75}),null);assert.equal(calcularHearts({...e,metodo:'nao_laboratorial',diabetes:true,imc:25}),null);
});
test('PREVENT base 10 anos: perfil de referência, elegibilidade e monotonicidade de tabagismo',()=>{
 const e={idade:55,sexo:'f' as const,ct:4.8/.02586,hdl:1.3/.02586,pas:130,tfge:90,diabetes:false,tabagismo:false,antihtn:false,statin:false};
 assert.ok(Math.abs(calcularPrevent(e)!.cvd-100/(1+Math.exp(3.307728)))<1e-10);
 assert.ok(Math.abs(calcularPrevent(e)!.ascvd-100/(1+Math.exp(3.819975)))<1e-10);
 assert.ok(calcularPrevent({...e,tabagismo:true})!.ascvd>calcularPrevent(e)!.ascvd);assert.equal(calcularPrevent({...e,idade:80}),null);
});

test('PREVENT: casos externos da suíte preventr (base, 10 anos, perfil de referência)',()=>{
 const e={idade:50,sexo:'f' as const,ct:200,hdl:45,pas:160,tfge:90,diabetes:true,tabagismo:false,antihtn:true,statin:false};
 const f=calcularPrevent(e)!,m=calcularPrevent({...e,sexo:'m'})!;
 assert.equal(f.cvd.toFixed(1),'14.7');assert.equal(f.ascvd.toFixed(1),'9.2');
 assert.equal(m.cvd.toFixed(1),'16.3');assert.equal(m.ascvd.toFixed(1),'10.2');
});
