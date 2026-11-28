import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MODELOS_GUIADOS,montarModeloGuiado,modelosGuiadosDisponiveis,executarGuiado,calcularFraminghamATPIII} from './modelosGuiados';
import {validarInstrumento} from '@/utils/instrumentosClinicos';
const c=(id:string)=>montarModeloGuiado('guiado_'+id,[1,2,3,4,5,6,7,8].map(volumeProtocolo=>({id:'p'+volumeProtocolo,tituloSubconjunto:'Protocolo '+volumeProtocolo,tipoSubconjunto:'Protocolo',volumeProtocolo})));
const run=(id:string,e:Record<string,unknown>)=>{const d=c(id);return executarGuiado({versaoEsquema:1,metodo:d.configuracaoGuiada!.metodo,nhbIds:[]},d.tipoMotor,e);};
test('17 modelos guiados, identificadores únicos, validação, vínculo e deduplicação',()=>{assert.equal(MODELOS_GUIADOS.length,17);assert.equal(new Set(MODELOS_GUIADOS.map(m=>m.id)).size,17);for(const m of MODELOS_GUIADOS){const d=c(m.id.slice(7));assert.deepEqual(validarInstrumento(d,true),[]);assert.equal(d.protocoloIds.length,m.volumes.length);assert.ok(!modelosGuiadosDisponiveis([d]).some(x=>x.id===m.id));}});
test('Framingham ATP III pontos por idade, sexo e tratamento; alto risco sem laboratório',()=>{const r=calcularFraminghamATPIII({idade:55,sexo:'m',ct:220,hdl:45,pas:145,tabagismo:true,tratada:true});assert.equal(r?.pontos,17);assert.equal(r?.risco,'≥30%');const f=calcularFraminghamATPIII({idade:45,sexo:'f',ct:180,hdl:60,pas:110,tabagismo:false,tratada:false});assert.equal(f?.pontos,5);assert.equal(f?.risco,'<1%');assert.equal(run('framingham_atpiii',{alto:'sim'}).estado,'revisar');});
test('LDL, Cockcroft-Gault e CKD-EPI',()=>{assert.equal(run('ldl_friedewald',{ct:200,hdl:50,tg:150}).valores?.[0].valor,'120 mg/dL');assert.equal(run('ldl_friedewald',{ct:200,hdl:50,tg:400}).estado,'revisar');assert.equal(run('cockcroft_gault',{idade:60,sexo:'m',peso:72,tipo_peso:'real',creatinina:1,elegivel:'sim'}).valores?.[0].valor,'80 mL/min');const x=run('ckd_epi_2021',{idade:50,sexo:'m',creatinina:.9,elegivel:'sim'});assert.equal(x.estado,'calculado');assert.equal(x.valores?.[0].valor,(142*.9938**50).toLocaleString('pt-BR',{maximumFractionDigits:2})+' mL/min/1,73 m²');});
test('Glasgow não inventa NT nem subtrai pupilas duas vezes',()=>{const g=run('glasgow_adulto',{ocular:'4',verbal:'5',motora:'6',pupilas:'2'});assert.equal(g.valores?.slice(-1)[0]?.valor,'13 / 15');assert.equal(run('glasgow_pediatrico',{ocular:'nt',verbal:'5',motora:'6',pupilas:'0'}).estado,'revisar');assert.equal(run('glasgow_adulto',{ocular:'4',verbal:'5',motora:'6',pupilas:'nt'}).valores?.slice(-1)[0]?.valor,'15 / 15');});
test('PUSH 0 e 17, fechamento incompatível; SCQ soma 100; ITB bilateral',()=>{assert.equal(run('push',{comprimento:0,largura:0,exsudato:'0',tecido:'0'}).valores?.slice(-1)[0]?.valor,'0 / 17');assert.equal(run('push',{comprimento:5,largura:5,exsudato:'3',tecido:'4'}).valores?.slice(-1)[0]?.valor,'17 / 17');assert.equal(run('push',{comprimento:1,largura:0,exsudato:'0',tecido:'0'}).estado,'invalido');const scq=run('scq',{idade:20,cabeca:100,braco_d:100,braco_e:100,tronco_ant:100,tronco_post:100,perna_d:100,perna_e:100,perineo:100});assert.equal(scq.valores?.[0].valor,'100 %');const itb=run('itb',{braco_d:120,braco_e:130,pediosa_d:100,tibial_d:110,pediosa_e:130,tibial_e:120});assert.ok(itb.valores?.[0].valor.includes('Anormal'));assert.ok(itb.valores?.[1].valor.includes('Normal'));});
test('sinal positivo urgente não espera dados restantes; não prediz suicídio',()=>{assert.equal(run('risco_gestacional',{urgencia:'sim'}).estado,'revisar');assert.equal(run('avaliacao_intencionalidade',{intencao:'sim'}).estado,'revisar');assert.equal(run('kramer',{idade_h:12,zona:'1',alarme:'nao'}).estado,'revisar');assert.equal(run('mowlem',{reversivel:'nao',depressivel:'nao',fibrose:'acentuada',elefantiase:'sim'}).titulo,'Mowlem grau III');});
test('HEARTS/PREVENT não fingem calcular localmente',()=>{assert.equal(run('hearts_externo',{confirmado:'sim',risco:12,metodo:'laboratorial'}).titulo,'Resultado externo informado — não calculado pelo Portal');assert.equal(run('prevent_externo',{confirmado:'incerto',risco:12,desfecho:'ascvd'}).estado,'revisar');});

test('v2 LDL: metas editáveis, comparação estrita e ausência de risco',()=>{
 const d=c('ldl_friedewald'),cfg=d.configuracaoGuiada!,e={ct:200,hdl:50,tg:150,risco_cv:'alto'};
 assert.equal(executarGuiado(cfg,d.tipoMotor,e).atencao,true);
 assert.equal(executarGuiado({...cfg,metasLDL:{baixo:150,intermediario:140,alto:130,muito_alto:50,extremo:40}},d.tipoMotor,e).atencao,false);
 assert.equal(executarGuiado(cfg,d.tipoMotor,{...e,risco_cv:'incerto'}).valores?.length,6);
 assert.equal(executarGuiado(cfg,d.tipoMotor,{ct:150,hdl:50,tg:150,risco_cv:'alto'}).atencao,true);
});
test('v2 HEARTS calcula sem resultado externo',()=>{const d=c('hearts_externo');const r=executarGuiado(d.configuracaoGuiada,d.tipoMotor,{idade:70,sexo:'m',pas:180,tabaco:'nao',diabetes:'nao',elegivel:'sim',metodo:'laboratorial',ct:120});assert.equal(r.valores?.[0].valor,'18 %');});
test('v2 PREVENT calcula os dois desfechos',()=>{const d=c('prevent_externo');const r=executarGuiado(d.configuracaoGuiada,d.tipoMotor,{idade:55,sexo:'m',ct:185,hdl:50,pas:130,tfge:90,diabetes:'nao',tabaco:'nao',antihtn:'nao',statin:'nao',elegivel:'sim'});assert.equal(r.estado,'calculado');assert.equal(r.valores?.length,3);});

test('faixas guiadas configuráveis usam valor bruto, respeitam fronteiras e NHBs sem reduzir alertas normativos',()=>{
 const d=c('cockcroft_gault'),cfg=d.configuracaoGuiada!,entrada={idade:60,sexo:'m',peso:72,tipo_peso:'real',creatinina:1,elegivel:'sim'};
 const faixa={id:'a',saida:'ClCr',minimo:0,maximo:80,incluiMinimo:true,incluiMaximo:true,titulo:'Revisão institucional',interpretacao:'Avaliar contexto e tratamento',sinalizacao:'atencao' as const,nhbIds:['nhb1']};
 const res=executarGuiado({...cfg,faixasResultado:[faixa]},d.tipoMotor,entrada);
 assert.equal(res.interpretacoes?.[0].valor,80);assert.deepEqual(res.nhbIds,['nhb1']);
 assert.equal(executarGuiado({...cfg,faixasResultado:[{...faixa,incluiMaximo:false}]},d.tipoMotor,entrada).interpretacoes?.length,0);
 assert.equal(executarGuiado({...cfg,faixasResultado:[faixa,{...faixa,id:'b',minimo:80,maximo:100}]},d.tipoMotor,entrada).estado,'invalido');
 assert.equal(executarGuiado({...cfg,faixasResultado:[faixa]},d.tipoMotor,{...entrada,elegivel:'nao'}).estado,'revisar');
});
test('ITB: interpretação por membro sem comparar texto arredondado',()=>{
 const d=c('itb'),cfg=d.configuracaoGuiada!;
 const faixa={id:'itb_d',saida:'Direito',minimo:0,maximo:.9,incluiMinimo:true,incluiMaximo:true,titulo:'ITB reduzido',interpretacao:'Avaliar membro direito',sinalizacao:'atencao' as const,nhbIds:['n']};
 const res=executarGuiado({...cfg,faixasResultado:[faixa]},d.tipoMotor,{braco_d:100,braco_e:100,pediosa_d:85,tibial_d:90,pediosa_e:100,tibial_e:100});
 assert.equal(res.interpretacoes?.[0].valor,.9);assert.ok(res.nhbIds.includes('n'));
});
