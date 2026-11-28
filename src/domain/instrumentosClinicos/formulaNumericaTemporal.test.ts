import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataUTC, executarFormula, validarConfiguracaoFormula, validarFaixasReferencia, encontrarFaixaReferencia, formatarNumeroClinico } from './formulaNumericaTemporal';
import { configuracaoIdadeGestacional, definicaoFormulaEmBranco, definicaoIdadeGestacional, modeloIdadeGestacionalJaExiste } from './modeloIdadeGestacional';
import { validarInstrumento, pontuarInstrumento } from '@/utils/instrumentosClinicos';
import { MODELOS_FORMULA, modelosFormulaDisponiveis, montarModeloFormulaClinica } from './modelosFormulaClinica';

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

const refs=[
  {id:'p1',tituloSubconjunto:'Protocolo 1',tipoSubconjunto:'Protocolo',volumeProtocolo:1},
  {id:'p3',tituloSubconjunto:'Protocolo 3',tipoSubconjunto:'Protocolo',volumeProtocolo:3},
];
test('lista dinâmica: sete modelos numéricos e temporais com fontes e motor válido',()=>{
 assert.deepEqual(MODELOS_FORMULA.map(m=>m.id),[
   'ig_dum','ig_usg','ig_comparar','imc_adulto','rce_adulto','pam_estimada','intervalo_dias',
 ]);
 for(const mod of MODELOS_FORMULA) {
   const d=montarModeloFormulaClinica(mod.id,refs);
   assert.ok(d.configuracaoFormula,d.sigla);
   assert.deepEqual(validarConfiguracaoFormula(d.configuracaoFormula!,d.modeloOrigemId),[],d.sigla);
   assert.deepEqual(validarInstrumento(d,false),[],d.sigla);
   if(mod.id!=='intervalo_dias')assert.deepEqual(validarInstrumento(d,true),[],d.sigla);
 }
 assert.ok(validarInstrumento(montarModeloFormulaClinica('intervalo_dias'),true).length>0);
 assert.equal(modelosFormulaDisponiveis([]).length,7);
 assert.equal(modelosFormulaDisponiveis([{modeloOrigemId:'ig_usg',sigla:'',titulo:'Outro'}]).length,6);
 assert.equal(modelosFormulaDisponiveis([{sigla:'IMC-AD',titulo:'IMC antigo'}]).length,6);
});
test('USG: IG do laudo, semanas passadas e DPP calculadas corretamente',()=>{
 const c=montarModeloFormulaClinica('ig_usg').configuracaoFormula!;
 const r=executarFormula(c,{data_usg:'2026-03-01',ig_usg_semanas:'10',ig_usg_dias:'3',data_referencia:'2026-03-15'},'ig_usg');
 assert.equal(r.ok,true);
 if(r.ok){
   assert.equal(r.resultados[0].texto,'12 semana(s) e 3 dia(s)');
   assert.equal(r.resultados[1].valor,'2026-09-24');
 }
});
test('USG: valida dias 0–6, semanas inteiras, cronologia e data impossível',()=>{
 const c=montarModeloFormulaClinica('ig_usg').configuracaoFormula!;
 const base={data_usg:'2026-03-01',ig_usg_semanas:'10',ig_usg_dias:'3',data_referencia:'2026-03-15'};
 const falhas=[
   {data_usg:'2026-03-20'},{ig_usg_dias:'7'},{ig_usg_semanas:'10.5'},
   {ig_usg_semanas:'46'},{data_usg:'2026-02-30'},
   {ig_usg_semanas:'45',ig_usg_dias:'6',data_referencia:'2026-04-10'},
 ];
 for(const delta of falhas)assert.equal(executarFormula(c,{...base,...delta},'ig_usg').ok,false,JSON.stringify(delta));
});
test('USG: rejeita parâmetro de DPP ou fórmula alterados',()=>{
 const c=montarModeloFormulaClinica('ig_usg').configuracaoFormula!;
 c.parametros[0].valor=282;
 assert.ok(validarConfiguracaoFormula(c,'ig_usg').length>0);
 c.parametros[0].valor=280;
 if(c.saidas[0].expressao.tipo!=='operacao')throw Error('Expressão inesperada');
 c.saidas[0].expressao.termos[0]={tipo:'constante',valor:1000};
 assert.ok(validarConfiguracaoFormula(c,'ig_usg').some(v=>v.includes('modelo USG')));
});
test('Comparação DUM x USG: duas IG, duas DPP e diferença não decisória',()=>{
 const c=montarModeloFormulaClinica('ig_comparar').configuracaoFormula!;
 const r=executarFormula(c,{
  dum:'2026-01-01',data_usg:'2026-03-01',ig_usg_semanas:'10',ig_usg_dias:'3',data_referencia:'2026-03-15',
 },'ig_comparar');
 assert.equal(r.ok,true);
 if(!r.ok)return;
 const v=Object.fromEntries(r.resultados.map(x=>[x.chave,x]));
 assert.equal(v.ig_dum.texto,'10 semana(s) e 3 dia(s)');
 assert.equal(v.ig_usg.texto,'12 semana(s) e 3 dia(s)');
 assert.equal(v.diferenca.valor,14);
 assert.equal(v.dpp_dum.valor,'2026-10-08');
 assert.equal(v.dpp_usg.valor,'2026-09-24');
});
test('IMC, relação cintura-estatura, PAM e pressão de pulso: somente resultado numérico',()=>{
 const cases=[
  ['imc_adulto',{peso_kg:'81',altura_cm:'180'},{imc:25}],
  ['rce_adulto',{cintura_cm:'84',estatura_cm:'168'},{rce:0.5}],
  ['pam_estimada',{pas:'120',pad:'80'},{pam:280/3,pressao_pulso:40}],
 ] as const;
 for(const [id,inputs,expected] of cases){
   const config=montarModeloFormulaClinica(id).configuracaoFormula!;
   const result=executarFormula(config,inputs,id);
   assert.equal(result.ok,true,id);
   if(!result.ok)continue;
   for(const [key,expectedValue] of Object.entries(expected)){
     const value=result.resultados.find(r=>r.chave===key)?.valor;
     assert.ok(Math.abs(Number(value)-expectedValue)<0.00001,id+' '+key);
   }
 }
 const pam=montarModeloFormulaClinica('pam_estimada').configuracaoFormula!;
 assert.equal(executarFormula(pam,{pas:'80',pad:'120'},'pam_estimada').ok,false);
 const imc=montarModeloFormulaClinica('imc_adulto').configuracaoFormula!;
 assert.equal(executarFormula(imc,{peso_kg:'75',altura_cm:'0'},'imc_adulto').ok,false);
});
test('intervalo de datas corridas conta corretamente e impede ordem inválida',()=>{
 const c=montarModeloFormulaClinica('intervalo_dias').configuracaoFormula!;
 const ok=executarFormula(c,{data_inicio:'2026-01-01',data_referencia:'2026-01-11'},'intervalo_dias');
 assert.equal(ok.ok,true);
 if(ok.ok)assert.equal(ok.resultados[0].valor,10);
 assert.equal(executarFormula(c,{data_inicio:'2026-02-01',data_referencia:'2026-01-11'},'intervalo_dias').ok,false);
});

test('IMC do adulto: mesma estatura em centímetros usada pela RCE e classificação nos limites exatos',()=>{
 const imc=montarModeloFormulaClinica('imc_adulto').configuracaoFormula!;
 assert.ok(imc.entradas.some(e=>e.chave==='altura_cm'&&e.unidade==='cm'));
 const rce=montarModeloFormulaClinica('rce_adulto').configuracaoFormula!;
 assert.ok(rce.entradas.some(e=>e.chave==='estatura_cm'&&e.unidade==='cm'));
 const casos=[
  [17.5,'Baixo peso','alterado'],
  [18.5,'Eutrofia','normal'],
  [24.999,'Eutrofia','normal'],
  [25,'Sobrepeso','alterado'],
  [29.999,'Sobrepeso','alterado'],
  [30,'Obesidade grau I','alterado'],
  [35,'Obesidade grau II','alterado'],
  [40,'Obesidade grau III','alterado'],
 ] as const;
 for(const [valor,classe,sinal] of casos) {
   const faixa=encontrarFaixaReferencia(valor,'imc',imc.interpretacoes);
   assert.equal(faixa?.titulo,classe);
   assert.equal(faixa?.sinalizacao,sinal);
 }
 const r=executarFormula(imc,{peso_kg:'84',altura_cm:'175'},'imc_adulto');
 assert.equal(r.ok,true);
 if(!r.ok)return;
 assert.equal(r.resultados[0].valor,84*10000/(175*175));
 assert.equal(r.resultados[0].texto,'27,43');
 assert.equal(r.resultados[0].interpretacao?.titulo,'Sobrepeso');
});
test('RCEst: classifica 0,4 / 0,5 / 0,6 conforme NICE, sem arredondar para decidir',()=>{
 const c=montarModeloFormulaClinica('rce_adulto').configuracaoFormula!;
 assert.equal(encontrarFaixaReferencia(0.399999,'rce',c.interpretacoes)?.sinalizacao,'atencao');
 assert.equal(encontrarFaixaReferencia(0.4,'rce',c.interpretacoes)?.sinalizacao,'normal');
 assert.equal(encontrarFaixaReferencia(0.499999,'rce',c.interpretacoes)?.sinalizacao,'normal');
 assert.equal(encontrarFaixaReferencia(0.5,'rce',c.interpretacoes)?.sinalizacao,'alterado');
 assert.equal(encontrarFaixaReferencia(0.6,'rce',c.interpretacoes)?.titulo,'Adiposidade central elevada');
 const r=executarFormula(c,{cintura_cm:'83,99',estatura_cm:'168'},'rce_adulto');
 assert.equal(r.ok,true);
 if(r.ok) {
   assert.equal(r.resultados[0].texto,'0,50');
   assert.equal(r.resultados[0].interpretacao?.sinalizacao,'normal','0,49994 não é 0,5 embora a exibição seja arredondada');
 }
});
test('PAM e cálculos gestacionais permanecem sem normalidade automática quando não há limiar apropriado',()=>{
 const c=montarModeloFormulaClinica('pam_estimada').configuracaoFormula!;
 const r=executarFormula(c,{pas:'120',pad:'80'},'pam_estimada');
 assert.equal(r.ok,true);
 if(r.ok)assert.ok(r.resultados.every(x=>x.interpretacao===undefined));
 const dum=montarModeloFormulaClinica('ig_dum').configuracaoFormula!;
 assert.equal(dum.interpretacoes,undefined);
 assert.equal(formatarNumeroClinico(93.3333),'93,33');
});
test('faixas numéricas: detectar interseção, título inválido, saída inexistente e intervalo invertido',()=>{
 const c=montarModeloFormulaClinica('imc_adulto').configuracaoFormula!;
 assert.deepEqual(validarFaixasReferencia(c),[]);
 c.interpretacoes![1].minimo=18.4;
 assert.ok(validarFaixasReferencia(c).some(e=>e.includes('sobrepostas')));
 c.interpretacoes![1].minimo=18.5;
 c.interpretacoes![1].maximo=18.5;
 assert.ok(validarFaixasReferencia(c).some(e=>e.includes('limites')));
 c.interpretacoes![1].maximo=25;
 c.interpretacoes![1].chaveSaida='dpp';
 assert.ok(validarFaixasReferencia(c).some(e=>e.includes('numérica')));
});
test('faixas são opcionais para novos modelos e instrumentos gestacionais legados',()=>{
 const legado=montarModeloFormulaClinica('ig_dum').configuracaoFormula!;
 assert.deepEqual(validarConfiguracaoFormula(legado,'ig_dum'),[]);
 const c=montarModeloFormulaClinica('pam_estimada').configuracaoFormula!;
 c.interpretacoes=[{id:'pam_teste',chaveSaida:'pam',minimo:60,maximo:100,
   titulo:'Faixa meramente ilustrativa',interpretacao:'Simulação de parâmetro; revisar referência clínica.',sinalizacao:'atencao',nhbIds:[]}];
 assert.deepEqual(validarFaixasReferencia(c),[]);
 const result=executarFormula(c,{pas:'120',pad:'80'},'pam_estimada');
 assert.equal(result.ok,true);
 if(result.ok)assert.equal(result.resultados[0].interpretacao?.titulo,'Faixa meramente ilustrativa');
});
