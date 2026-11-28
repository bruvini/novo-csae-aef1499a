import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calcularCurva,escoreLMS,valorEmZ,REFERENCIA_OMS,serieCurva,type ConfiguracaoCurva,type EntradaCurva} from './curvasOMS';
import {MODELOS_CURVA,montarModeloCurva,modelosCurvaDisponiveis} from './modelosCurvaOMS';
import {validarInstrumento} from '@/utils/instrumentosClinicos';
const cfg=(indicador:ConfiguracaoCurva['indicador']):ConfiguracaoCurva=>({versaoEsquema:1,referencia:REFERENCIA_OMS,indicador,nhbIds:[]});
const entrada:EntradaCurva={nascimento:'2026-01-01',avaliacao:'2026-01-01',sexo:'masculino',nascidoTermo:true,edema:false,peso:3.3464,estatura:49.8842,postura:'deitado',perimetro:34.4618};
test('dados oficiais OMS: medianas masculinas dia zero e sexo diferente',()=>{for(const id of ['peso_idade','estatura_idade','pc_idade'] as const){const r=calcularCurva(cfg(id),entrada);assert.equal(r.estado,'calculado');if(r.estado==='calculado'){assert.ok(Math.abs(r.z)<1e-8);assert.ok(Math.abs(r.percentil-50)<1e-4);}}const f=calcularCurva(cfg('peso_idade'),{...entrada,sexo:'feminino'});assert.equal(f.estado,'calculado');if(f.estado==='calculado')assert.ok(f.z>0);});
test('LMS inversão e caudas restritas; L zero',()=>{const lms:[number,number,number]=[-0.3053,13.4069,0.0956];for(const z of [-3,-2,0,2,3])assert.ok(Math.abs(escoreLMS(valorEmZ(lms,z),lms,true)-z)<1e-8);const v3=valorEmZ(lms,3),v2=valorEmZ(lms,2);assert.ok(Math.abs(escoreLMS(v3+(v3-v2),lms,true)-4)<1e-8);assert.ok(Math.abs(escoreLMS(Math.exp(.2)*10,[0,10,.1],true)-2)<1e-8);});
test('posição, idade, edema e prematuridade',()=>{const r=calcularCurva(cfg('estatura_idade'),{...entrada,estatura:49.1842,postura:'em_pe'});assert.equal(r.estado,'calculado');if(r.estado==='calculado'){assert.equal(r.ajusteCm,.7);assert.ok(Math.abs(r.z)<1e-8);}assert.equal(calcularCurva(cfg('peso_idade'),{...entrada,edema:true}).estado,'invalido');assert.equal(calcularCurva(cfg('peso_idade'),{...entrada,nascidoTermo:false}).estado,'invalido');assert.equal(calcularCurva(cfg('peso_idade'),{...entrada,avaliacao:'2031-01-01'}).estado,'sem_referencia');assert.equal(calcularCurva(cfg('pc_idade'),{...entrada,avaliacao:'2028-01-01'}).estado,'sem_referencia');});
test('peso comprimento e IMC exigem medidas e consulta oficial; sem extrapolar',()=>{assert.equal(calcularCurva(cfg('peso_comprimento_altura'),{...entrada,estatura:45,peso:2.441}).estado,'calculado');assert.equal(calcularCurva(cfg('peso_comprimento_altura'),{...entrada,estatura:44,peso:2.441}).estado,'sem_referencia');assert.equal(calcularCurva(cfg('imc_idade'),{...entrada,estatura:50,peso:3.35}).estado,'calculado');assert.equal(calcularCurva(cfg('peso_idade'),{...entrada,peso:100}).estado,'revisar_medida');});
test('cinco modelos válidos, base fixa e sem duplicidade',()=>{for(const m of MODELOS_CURVA){const d=montarModeloCurva(m.id,[{id:'p5',tituloSubconjunto:'Volume 5',tipoSubconjunto:'Protocolo',volumeProtocolo:5}]);assert.deepEqual(validarInstrumento(d,true),[]);assert.ok(!modelosCurvaDisponiveis([d]).some(x=>x.id===m.id));}assert.ok(serieCurva('peso_idade','masculino').length>100);assert.ok(serieCurva('peso_idade','masculino').every(x=>x.valores.every(Number.isFinite)));});

test('comparação com casos publicados na suíte WHO Anthro',()=>{
 const avaliacao=(dias:number)=>new Date(Date.UTC(2020,0,1)+dias*86400000).toISOString().slice(0,10);
 const peso=calcularCurva(cfg('peso_idade'),{...entrada,nascimento:'2020-01-01',avaliacao:avaliacao(1522),sexo:'feminino',peso:17});
 assert.equal(peso.estado,'calculado');if(peso.estado==='calculado')assert.equal(peso.z.toFixed(2),'0.24');
 const comprimento=calcularCurva(cfg('estatura_idade'),{...entrada,nascimento:'2020-01-01',avaliacao:avaliacao(44),estatura:50});
 assert.equal(comprimento.estado,'calculado');if(comprimento.estado==='calculado')assert.equal(comprimento.z.toFixed(2),'-3.29');
});
