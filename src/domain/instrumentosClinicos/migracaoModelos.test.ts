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
test('apenas v1 cardiovascular é elegível; NHBs e protocolos permanecem',()=>{
 const p=registro('ldl','guiado_ldl_friedewald');assert.equal(planejarMigracaoModelos([p]).length,0);
 const v1={...p,configuracaoGuiada:{versaoEsquema:1 as const,metodo:'guiado_ldl_friedewald',nhbIds:['n']}};
 const [i]=planejarMigracaoModelos([v1]);assert.equal(i.tipo,'cardiovascular_v2');assert.equal(i.definicao?.configuracaoGuiada?.versaoEsquema,2);assert.deepEqual(i.definicao?.configuracaoGuiada?.nhbIds,['n']);
 assert.equal(planejarMigracaoModelos([registro('gcs','guiado_glasgow_adulto')]).length,0);
});
