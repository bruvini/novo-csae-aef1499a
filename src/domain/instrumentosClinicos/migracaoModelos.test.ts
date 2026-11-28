import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {InstrumentoRegistro} from '@/types/instrumentosClinicos';
import {montarModeloGuiado} from './modelosGuiados';
import {converterComplementarNativo} from './modelosComplementaresNativos';
import {planejarMigracaoModelos,confirmarMigracao,definicaoDaVersao} from './migracaoModelos';
const registro=(id:string,metodo:string):InstrumentoRegistro=>({...montarModeloGuiado(metodo),id,serieId:id,versao:1,origemVersaoId:'',estado:'publicado',protocoloIds:['p'],criadoPorUid:'u',criadoPorNome:'Gestor',atualizadoPorUid:'u',atualizadoPorNome:'Gestor'} as InstrumentoRegistro);
const draft=(p:InstrumentoRegistro):InstrumentoRegistro=>({...p,id:p.serieId+'_v'+(p.versao+1),versao:p.versao+1,origemVersaoId:p.id,estado:'rascunho'});
test('prévia: quatro conversões nativas, sem duplicar série e sem alterar publicação',()=>{
 const a=['evn_dor','faces_dor','mowlem','scq'].map(x=>registro(x,'guiado_'+x));const lista=planejarMigracaoModelos(a);
 assert.equal(lista.length,4);assert.ok(lista.every(x=>x.acao==='criar'&&!x.definicao?.configuracaoGuiada));assert.ok(a.every(x=>x.configuracaoGuiada));
 for(const i of lista){const nova=confirmarMigracao(i,i.origem,null);assert.deepEqual(nova.protocoloIds,['p']);assert.equal(nova.modeloOrigemId,i.origem.modeloOrigemId);}
});
test('rascunho intacto pode ser reaproveitado; alterado, histórico, arquivado e já migrado ficam intactos',()=>{
 const p=registro('fps','guiado_faces_dor'),d=draft(p);
 const [i]=planejarMigracaoModelos([p,d]);assert.equal(i.acao,'reaproveitar');assert.equal(confirmarMigracao(i,p,d).configuracaoGuiada,undefined);
 const alterado={...d,titulo:'Minha edição'};assert.equal(planejarMigracaoModelos([p,alterado])[0].acao,'manual');assert.throws(()=>confirmarMigracao(i,p,alterado));
 assert.equal(planejarMigracaoModelos([p,{...d,...converterComplementarNativo(definicaoDaVersao(p)),configuracaoGuiada:undefined}]).length,0);
 assert.equal(planejarMigracaoModelos([p,{...d,estado:'arquivado'}]).length,0);
 assert.equal(planejarMigracaoModelos([{...p,estado:'rascunho'}])[0].acao,'manual');
});
test('conflito após prévia impede gravação; parâmetros personalizados não são descartados',()=>{
 const p=registro('evn','guiado_evn_dor'),[i]=planejarMigracaoModelos([p]);assert.throws(()=>confirmarMigracao(i,p,draft(p)));assert.throws(()=>confirmarMigracao(i,{...p,titulo:'Alterado'},null));assert.throws(()=>confirmarMigracao(i,{...p,estado:'arquivado'},null));
 const c={...p,configuracaoGuiada:{...p.configuracaoGuiada!,rotulosEntradas:[{id:'dor',titulo:'Meu texto'}]}};assert.equal(planejarMigracaoModelos([c])[0].acao,'manual');
});
test('HEARTS v1 e v2 são convertidos diretamente; NHBs e protocolos permanecem',()=>{
 const p=registro('hearts','guiado_hearts_externo');assert.equal(planejarMigracaoModelos([p])[0].tipo,'nativo');
 const v1={...p,configuracaoGuiada:{versaoEsquema:1 as const,metodo:'guiado_hearts_externo',nhbIds:['n']}};
 const [i]=planejarMigracaoModelos([v1]);assert.equal(i.tipo,'nativo');assert.ok(i.definicao?.configuracaoFormula);assert.equal(i.definicao?.configuracaoGuiada,undefined);assert.ok(i.definicao?.configuracaoFormula?.interpretacoes?.some(f=>f.nhbIds.includes('n')));
});

import {executarFormula} from './formulaNumericaTemporal';
import {executarClassificador} from './classificador';
test('novos modelos renais e ITB usam fórmulas nativas e limites exatos; Kramer classifica achados',()=>{
 const lista=['cockcroft_gault','ckd_epi_2021','itb','kramer'].map(x=>registro(x,'guiado_'+x));
 const itens=planejarMigracaoModelos(lista);
 assert.equal(itens.length,4);assert.ok(itens.every(i=>i.acao==='criar'),JSON.stringify(itens.map(i=>i.motivo)));
 const obter=(id:string)=>itens.find(i=>i.serieId===id)!.definicao!;
 const cg=obter('cockcroft_gault').configuracaoFormula!,e={idade:'60',sexo:'m',peso:'72',tipo_peso:'real',creatinina:'1',elegivel:'sim'};
 const res=executarFormula(cg,e);assert.ok(res.ok);if(res.ok)assert.equal(res.resultados[0].valor,80);
 const f=executarFormula(cg,{...e,sexo:'f'});assert.ok(f.ok);if(f.ok)assert.equal(f.resultados[0].valor,68);
 assert.equal(executarFormula(cg,{...e,elegivel:'nao'}).ok,false);
 const ckd=obter('ckd_epi_2021').configuracaoFormula!;
 const t=executarFormula(ckd,{idade:'50',sexo:'m',creatinina:'0.9',elegivel:'sim'});assert.ok(t.ok);if(t.ok)assert.ok(Math.abs(Number(t.resultados[0].valor)-142*.9938**50)<1e-9);
 const itb=obter('itb').configuracaoFormula!,v={braco_d:'100',braco_e:'100',pediosa_d:'90',tibial_d:'90',pediosa_e:'140',tibial_e:'140'};
 const i=executarFormula(itb,v);assert.ok(i.ok);if(i.ok){assert.equal(i.resultados[0].interpretacao?.titulo,'Anormal (≤0,90)');assert.equal(i.resultados[1].interpretacao?.titulo,'Normal (1,00–1,40)');}
 const k=obter('kramer').configuracaoClassificador!;
 const precoce=executarClassificador(k,{idade_h:23,zona:'um',alarme:'nao'});assert.equal(precoce.estado,'classificado');if(precoce.estado==='classificado')assert.match(precoce.resultado.titulo,/antes de 24/);
 const tardio=executarClassificador(k,{idade_h:24,zona:'dois',alarme:'nao'});assert.equal(tardio.estado,'classificado');if(tardio.estado==='classificado')assert.match(tardio.resultado.titulo,/Zona 2/);
});

import {coberturaModelosComplementares} from './migracaoModelos';
test('inventário dos 17 modelos não confunde atualização cardiovascular com conversão',()=>{const evn=registro('evn','guiado_evn_dor'),ldl=registro('ldl','guiado_ldl_friedewald'),gcs=registro('gcs','guiado_glasgow_adulto');const nova={...draft(evn),...converterComplementarNativo(definicaoDaVersao(evn)),configuracaoGuiada:undefined};const lista=coberturaModelosComplementares([evn,nova,ldl,gcs]);assert.equal(lista.length,17);assert.equal(lista.find(c=>c.id==='guiado_evn_dor')?.situacao,'parametrizavel');assert.equal(lista.find(c=>c.id==='guiado_ldl_friedewald')?.situacao,'disponivel');assert.equal(lista.find(c=>c.id==='guiado_glasgow_adulto')?.situacao,'disponivel');assert.equal(lista.find(c=>c.id==='guiado_kramer')?.situacao,'nao_cadastrado');});

test('LDL nativo mantém metas personalizadas, não inventa risco e bloqueia TG 400',()=>{
 const p=registro('ldl','guiado_ldl_friedewald');p.configuracaoGuiada!.metasLDL={baixo:115,intermediario:100,alto:75,muito_alto:50,extremo:40};
 p.configuracaoGuiada!.nhbIds=['n'];
 const [item]=planejarMigracaoModelos([p]);assert.equal(item.acao,'criar',item.motivo);const c=item.definicao!.configuracaoFormula!;
 const e={ct:'150',hdl:'50',tg:'125',risco_cv:'alto'};
 const r=executarFormula(c,e);assert.ok(r.ok);if(r.ok){assert.equal(r.resultados[0].valor,75);assert.equal(r.resultados[1].valor,75);assert.equal(r.resultados[2].interpretacao?.titulo,'Meta absoluta não atingida');}
 const incerto=executarFormula(c,{...e,risco_cv:'incerto'});assert.ok(incerto.ok);if(incerto.ok)assert.equal(incerto.resultados.length,1);
 assert.equal(executarFormula(c,{...e,tg:'400'}).ok,false);
});

test('escores compostos nativos: Glasgow NT independente e PUSH automático',()=>{
 for(const id of ['glasgow_adulto','glasgow_pediatrico']){
 const [i]=planejarMigracaoModelos([registro(id,'guiado_'+id)]);assert.equal(i.acao,'criar',i.motivo);const c=i.definicao!.configuracaoFormula!;
 const e={ocular:'p4',verbal:'p5',motora:'p6',pupilas:'p2'};
 const r=executarFormula(c,e);assert.ok(r.ok);if(r.ok){assert.equal(r.resultados.find(s=>s.chave==='gcs')?.valor,15);assert.equal(r.resultados.find(s=>s.chave==='gcsp')?.valor,13);}
 const nt=executarFormula(c,{...e,pupilas:'nt'});assert.ok(nt.ok);if(nt.ok){assert.equal(nt.resultados.find(s=>s.chave==='gcs')?.valor,15);assert.equal(nt.resultados.find(s=>s.chave==='gcsp'),undefined);assert.ok(nt.avisos?.length);}
 const nt2=executarFormula(c,{...e,ocular:'nt'});assert.ok(nt2.ok);if(nt2.ok)assert.equal(nt2.resultados.find(s=>s.chave==='gcs'),undefined);
 }
 const [i]=planejarMigracaoModelos([registro('push','guiado_push')]);assert.equal(i.acao,'criar',i.motivo);const c=i.definicao!.configuracaoFormula!;
 const r=executarFormula(c,{comprimento:'5',largura:'5',exsudato:'p3',tecido:'p4'});assert.ok(r.ok);if(r.ok)assert.equal(r.resultados.find(s=>s.chave==='push_total')?.valor,17);
 const zero=executarFormula(c,{comprimento:'0',largura:'0',exsudato:'p0',tecido:'p0'});assert.ok(zero.ok);if(zero.ok)assert.equal(zero.resultados.find(s=>s.chave==='push_total')?.valor,0);
 assert.equal(executarFormula(c,{comprimento:'0',largura:'1',exsudato:'p0',tecido:'p0'}).ok,false);
});

test('PNAR e saúde mental individualizados: múltiplas ações, parcial sem normalidade',()=>{
 const [p]=planejarMigracaoModelos([registro('pnar','guiado_risco_gestacional')]);assert.equal(p.acao,'criar',p.motivo);const c=p.definicao!.configuracaoClassificador!;
 assert.ok(c.entradas.length>70);assert.equal(c.politicaResultados,'todos');
 const urg=c.entradas.find(e=>e.titulo.startsWith('Crise hipertensiva'))!,dm=c.entradas.find(e=>e.titulo==='Diabetes mellitus tipo 1 ou 2')!;
 const res=executarClassificador(c,{[urg.chave]:'sim',[dm.chave]:'sim'});assert.equal(res.estado,'classificado');if(res.estado==='classificado'){assert.equal(res.resultadosCorrespondentes?.length,2);assert.match(res.resultado.titulo,/Urgência/);assert.ok(res.pendencias?.length);}
 assert.equal(executarClassificador(c,{}).estado,'sem_classificacao');
 const [s]=planejarMigracaoModelos([registro('seg','guiado_avaliacao_intencionalidade')]);assert.equal(s.acao,'criar',s.motivo);const sc=s.definicao!.configuracaoClassificador!;
 const r=executarClassificador(sc,{intencao:'sim',rede:'nao',profissional:'nao'});assert.equal(r.estado,'classificado');if(r.estado==='classificado'){assert.match(r.resultado.titulo,/segurança e avaliação imediata/);assert.ok((r.resultadosCorrespondentes?.length??0)>=3);}
 assert.equal(executarClassificador(sc,{}).estado,'sem_classificacao');
});

import {MODELOS_GUIADOS,calcularFraminghamATPIII} from './modelosGuiados';
import {calcularHearts,calcularPrevent} from './riscoCardiovascular';
test('todos os 17 modelos têm conversão nativa válida',()=>{const itens=planejarMigracaoModelos(MODELOS_GUIADOS.map(m=>registro(m.id,m.id)));assert.equal(itens.length,17);for(const i of itens){assert.equal(i.acao,'criar',i.titulo+': '+i.motivo);assert.equal(i.definicao?.configuracaoGuiada,undefined);}});
test('Framingham: triagem, pontos e faixas reproduzem implementação anterior',()=>{const c=planejarMigracaoModelos([registro('fr','guiado_framingham_atpiii')])[0].definicao!.configuracaoFormula!;const alto=executarFormula(c,{alto:'sim'});assert.ok(alto.ok);if(alto.ok){assert.equal(alto.resultados.length,0);assert.ok(alto.avisos?.some(a=>a.includes('Alto risco')));}
 for(const sexo of ['m','f'])for(const idade of [20,34,35,40,49,50,59,60,65,66,70,79]){const e={alto:'nao',sexo,idade:String(idade),ct:'220',hdl:'45',pas:'145',tabaco:'sim',has:'sim',obesidade:'nao',sedentarismo:'nao',familia:'nao',tratada:'sim'};const ant=calcularFraminghamATPIII({sexo,idade,ct:220,hdl:45,pas:145,tabagismo:true,tratada:true})!;const res=executarFormula(c,e);assert.ok(res.ok);if(res.ok){const p=res.resultados.find(s=>s.chave==='pontos_'+sexo)!;assert.equal(p.valor,ant.pontos);assert.ok(p.interpretacao?.titulo.includes(ant.risco));}}
 const e={alto:'nao',sexo:'f',idade:'40',ct:'200',hdl:'50',pas:'120',tabaco:'nao',has:'sim',obesidade:'nao',sedentarismo:'nao',familia:'nao',tratada:'nao'};const res=executarFormula(c,e);assert.ok(res.ok);if(res.ok){assert.equal(res.resultados.length,1);assert.equal(res.resultados[0].valor,1);}
});
test('HEARTS: confronto com tabela existente para todas as 2100 células',()=>{const c=planejarMigracaoModelos([registro('h','guiado_hearts_externo')])[0].definicao!.configuracaoFormula!;for(const metodo of ['laboratorial','nao_laboratorial'] as const)for(const diabetes of metodo==='laboratorial'?[false,true]:[false])for(const idade of [40,45,50,55,60,65,70])for(const pas of [110,120,140,160,180])for(const sexo of ['m','f'] as const)for(const tabagismo of [false,true])for(const x of metodo==='laboratorial'?[120,170,210,250,300]:[19,22,27,32,37]){const e={metodo,diabetes,idade,pas,sexo,tabagismo,...(metodo==='laboratorial'?{ct:x}:{imc:x})};const ant=calcularHearts(e)!;const res=executarFormula(c,{elegivel:'sim',metodo,idade:String(idade),pas:String(pas),sexo,tabaco:tabagismo?'sim':'nao',diabetes:diabetes?'sim':'nao',...(metodo==='laboratorial'?{ct:String(x)}:{imc:String(x)})});assert.ok(res.ok);if(res.ok)assert.equal(res.resultados[0].valor,ant.risco);}});
test('PREVENT: regressão declarativa equivalente aos coeficientes de referência existentes',()=>{const c=planejarMigracaoModelos([registro('p','guiado_prevent_externo')])[0].definicao!.configuracaoFormula!;for(const sexo of ['m','f'] as const)for(const idade of [30,50,79])for(const diabetes of [false,true]){const e={sexo,idade,ct:200,hdl:45,pas:160,tfge:90,diabetes,tabagismo:false,antihtn:true,statin:false};const ant=calcularPrevent(e)!;const res=executarFormula(c,{elegivel:'sim',sexo,idade:String(idade),ct:'200',hdl:'45',pas:'160',tfge:'90',diabetes:diabetes?'sim':'nao',tabaco:'nao',antihtn:'sim',statin:'nao'});assert.ok(res.ok);if(res.ok){assert.ok(Math.abs(Number(res.resultados[0].valor)-ant.cvd)<1e-10);assert.ok(Math.abs(Number(res.resultados[1].valor)-ant.ascvd)<1e-10);}}});
