import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resumirIndicadoresInstrumentos} from './indicadoresInstrumentosClinicos';
type R=Parameters<typeof resumirIndicadoresInstrumentos>[0][number];
const r=(serieId:string,versao:number,estado:R['estado'],tipoMotor:R['tipoMotor']='tabela_referencia',proximaRevisaoCientifica=''):R=>({id:serieId+'_'+versao,serieId,versao,estado,tipoMotor,proximaRevisaoCientifica});
test('indicadores por série: publicação mais recente, rascunho e arquivo não duplicam',()=>{
 const x=resumirIndicadoresInstrumentos([r('fr',1,'publicado','tabela_referencia','2026-01-01'),r('fr',2,'publicado'),r('fr',3,'rascunho'),r('peso',1,'publicado','curva_percentil','2026-11-28'),r('cage',1,'rascunho','questionario_pontuado'),r('antigo',1,'arquivado'),r('fr',4,'arquivado')],'2026-11-28');
 assert.equal(x.totalAtivos,3);assert.equal(x.publicados,2);assert.equal(x.comRascunho,2);assert.equal(x.apenasArquivados,1);assert.equal(x.semPrazo,1);assert.equal(x.vencidas,0);assert.equal(x.motoresUsados,2);assert.equal(x.porMotor.tabela_referencia,1);assert.equal(x.porMotor.curva_percentil,1);
});
test('revisão vencida, dia do prazo, catálogo vazio',()=>{
 const x=resumirIndicadoresInstrumentos([r('a',1,'publicado','formula_numerica','2026-11-27'),r('b',1,'publicado','formula_numerica','2026-11-28')],'2026-11-28');
 assert.equal(x.vencidas,1);assert.equal(x.semPrazo,0);assert.equal(x.motoresUsados,1);
 const vazio=resumirIndicadoresInstrumentos([],'2026-11-28');assert.equal(vazio.publicados,0);assert.equal(vazio.totalMotores,5);assert.equal(vazio.totalAtivos,0);
});
