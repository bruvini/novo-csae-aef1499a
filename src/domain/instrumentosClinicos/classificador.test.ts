import assert from 'node:assert/strict';
import {test} from 'node:test';
import {executarClassificador,validarClassificador} from './classificador';
import {MODELOS_CLASSIFICADOR,montarModeloClassificador,modelosClassificadorDisponiveis} from './modelosClassificador';
import {validarInstrumento} from '@/utils/instrumentosClinicos';
const modelo=(id:typeof MODELOS_CLASSIFICADOR[number]['id'])=>montarModeloClassificador(id,[2,4,5,6].map(volume=>({id:'v'+volume,tituloSubconjunto:'Protocolo '+volume,tipoSubconjunto:'Protocolo',volumeProtocolo:volume})));
function regra(id:typeof MODELOS_CLASSIFICADOR[number]['id'],v:Record<string,unknown>){const r=executarClassificador(modelo(id).configuracaoClassificador,v);return r.estado==='classificado'?r.regraId:r.estado;}
test('quatro modelos válidos e pré-cadastro não duplicado',()=>{
 for(const m of MODELOS_CLASSIFICADOR){const d=modelo(m.id);assert.deepEqual(validarInstrumento(d,true),[]);assert.deepEqual(d.protocoloIds,['v'+m.volume]);assert.ok(!modelosClassificadorDisponiveis([d]).some(x=>x.id===m.id));}
});
test('diarreia: 13/14 dias e validação de inteiro',()=>{assert.equal(regra('criterios_diarreia_duracao',{dias:13}),'aguda');assert.equal(regra('criterios_diarreia_duracao',{dias:14}),'persistente');for(const dias of [-1,13.5,'14',NaN])assert.equal(regra('criterios_diarreia_duracao',{dias}),'entrada_invalida');});
test('pé diabético: oito combinações e precedência',()=>{
 for(const historico of [false,true])for(const dap of [false,true])for(const psp of [false,true])assert.equal(regra('criterios_pe_diabetico',{historico,dap,psp}),historico?'categoria3':dap?'categoria2':psp?'categoria1':'categoria0');
 assert.equal(regra('criterios_pe_diabetico',{historico:false,dap:false}),'entrada_invalida');
});
test('dengue: alarme, gravidade e ausência sem normalidade automática',()=>{
 const c=modelo('criterios_dengue_alertas').configuracaoClassificador!;const v=Object.fromEntries(c.entradas.map(e=>[e.chave,false]));
 assert.equal(regra('criterios_dengue_alertas',v),'sem_sinais');
 assert.equal(regra('criterios_dengue_alertas',{...v,dor:true}),'alarme');
 const r=executarClassificador(c,{...v,dor:true,choque:true});assert.equal(r.estado,'classificado');if(r.estado==='classificado'){assert.equal(r.regraId,'gravidade');assert.deepEqual(r.regrasCorrespondentes,['gravidade','alarme']);}
});
test('desidratação: correspondência integral; perfis mistos ou fontanela não aplicável ficam sem classe',()=>{
 const c=modelo('criterios_desidratacao_infantil').configuracaoClassificador!;for(const r of c.regras){const v=Object.fromEntries(r.condicoes.map(k=>[k.campo,k.valor]));assert.equal(regra('criterios_desidratacao_infantil',v),r.id);assert.equal(regra('criterios_desidratacao_infantil',{...v,fontanela:'v3'}),'sem_classificacao');}
 const a=Object.fromEntries(c.regras[2].condicoes.map(k=>[k.campo,k.valor]));assert.equal(regra('criterios_desidratacao_infantil',{...a,geral:'v2'}),'sem_classificacao');
});
test('configuração inválida: prioridade repetida, tipos incompatíveis e campos arbitrários',()=>{
 const c=modelo('criterios_pe_diabetico').configuracaoClassificador!;c.regras[1].prioridade=c.regras[0].prioridade;assert.ok(validarClassificador(c).length);assert.equal(executarClassificador(c,{}).estado,'configuracao_invalida');
 const d=modelo('criterios_pe_diabetico').configuracaoClassificador!;d.regras[0].condicoes[0].operador='maior';assert.ok(validarClassificador(d).length);assert.ok(validarClassificador({...d,script:'x'}).length);
});
