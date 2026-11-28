import type {InstrumentoDefinicao,InstrumentoRegistro} from '@/types/instrumentosClinicos';
import {converterComplementarNativo,podeConverterComplementar} from './modelosComplementaresNativos';
import {atualizarModeloGuiado,podeAtualizarGuiado} from './modelosGuiados';
import {validarInstrumento} from '@/utils/instrumentosClinicos';

export function definicaoDaVersao(r:InstrumentoRegistro):InstrumentoDefinicao{
 return {
 ...(r.modeloOrigemId?{modeloOrigemId:r.modeloOrigemId}:{}),
 titulo:r.titulo,sigla:r.sigla,descricao:r.descricao,instrucoes:r.instrucoes,tipoMotor:r.tipoMotor,
 ...(r.imagemApoioUrl!==undefined?{imagemApoioUrl:r.imagemApoioUrl}:{}),
 ...(r.configuracaoFormula?{configuracaoFormula:r.configuracaoFormula}:{}),
 ...(r.configuracaoClassificador?{configuracaoClassificador:r.configuracaoClassificador}:{}),
 ...(r.configuracaoTabela?{configuracaoTabela:r.configuracaoTabela}:{}),
 ...(r.configuracaoCurva?{configuracaoCurva:r.configuracaoCurva}:{}),
 ...(r.configuracaoGuiada?{configuracaoGuiada:r.configuracaoGuiada}:{}),
 protocoloIds:r.protocoloIds,fontes:r.fontes,perguntas:r.perguntas,faixas:r.faixas,
 ultimaRevisaoCientifica:r.ultimaRevisaoCientifica,proximaRevisaoCientifica:r.proximaRevisaoCientifica};
}
function canonico(v:unknown):unknown{
 if(Array.isArray(v))return v.map(canonico);
 if(v!==null&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonico(x)]));
 return v;
}
export function assinaturaDefinicao(d:InstrumentoDefinicao):string{return JSON.stringify(canonico(d));}
export type TipoMigracao='nativo'|'cardiovascular_v2';
export type ItemMigracao={serieId:string;titulo:string;tipo:TipoMigracao;origem:InstrumentoRegistro;rascunho?:InstrumentoRegistro;destinoId:string;versaoDestino:number;acao:'criar'|'reaproveitar'|'manual';motivo:string;definicao?:InstrumentoDefinicao};
function tipo(d:InstrumentoDefinicao):TipoMigracao|null{
 return podeConverterComplementar(d)?'nativo':podeAtualizarGuiado(d.configuracaoGuiada)?'cardiovascular_v2':null;
}
export function prepararDefinicaoMigrada(d:InstrumentoDefinicao):InstrumentoDefinicao{
 const t=tipo(d);if(!t)throw Error('Não há atualização compatível.');
 // A conversão não sabe traduzir personalizações adicionais para as novas entradas/saídas.
 if(d.configuracaoGuiada?.rotulosEntradas?.length||d.configuracaoGuiada?.faixasResultado?.length)throw Error('O instrumento contém personalizações de entradas ou interpretações; requer revisão manual.');
 const nova=t==='nativo'?converterComplementarNativo(d):atualizarModeloGuiado(d);
 const erros=validarInstrumento(nova,false);if(erros.length)throw Error(erros.join(' '));
 return nova;
}
/** Apenas a versão mais recente de cada série. Não toca histórico, arquivados ou rascunhos editados. */
export function planejarMigracaoModelos(registros:InstrumentoRegistro[]):ItemMigracao[]{
 const series=new Map<string,InstrumentoRegistro[]>();
 for(const r of registros){const grupo=series.get(r.serieId)??[];grupo.push(r);series.set(r.serieId,grupo);}
 const itens:ItemMigracao[]=[];
 for(const grupo of series.values()){
  const ordenados=[...grupo].sort((a,b)=>b.versao-a.versao);
  const ultimo=ordenados[0];if(ultimo.estado==='arquivado')continue;
  const t=tipo(ultimo);if(!t)continue;
  const origem=ultimo.estado==='rascunho'?ordenados.find(r=>r.id===ultimo.origemVersaoId&&r.estado==='publicado'&&r.versao===ultimo.versao-1):ultimo;
  const rascunho=ultimo.estado==='rascunho'?ultimo:undefined;
  const item:ItemMigracao={serieId:ultimo.serieId,titulo:ultimo.titulo,tipo:t,origem:origem??ultimo,rascunho,destinoId:rascunho?.id??ultimo.serieId+'_v'+(ultimo.versao+1),versaoDestino:rascunho?.versao??ultimo.versao+1,acao:'manual',motivo:''};
  if(ordenados.filter(r=>r.versao===ultimo.versao).length!==1){item.motivo='Há mais de um registro com a mesma versão; conferir histórico.';}
  else if(!origem){item.motivo='Rascunho sem versão publicada de origem; revisar manualmente.';}
  else if(rascunho&&assinaturaDefinicao(definicaoDaVersao(rascunho))!==assinaturaDefinicao(definicaoDaVersao(origem))){item.motivo='Rascunho com alterações próprias; preservado para revisão manual.';}
  else {try{
   item.definicao=prepararDefinicaoMigrada(definicaoDaVersao(origem));
   item.acao=rascunho?'reaproveitar':'criar';item.motivo=rascunho?'Rascunho idêntico à publicação anterior.':'Criar nova versão em rascunho.';
  }catch(e){item.motivo=e instanceof Error?e.message:'Não foi possível preparar atualização.';}}
  itens.push(item);
 }
 return itens.sort((a,b)=>a.titulo.localeCompare(b.titulo,'pt-BR'));
}
/** Revalida a prévia com as leituras da transação: qualquer mudança exige nova prévia. */
export function confirmarMigracao(item:ItemMigracao,origem:InstrumentoRegistro|null,destino:InstrumentoRegistro|null):InstrumentoDefinicao{
 if(item.acao==='manual'||!item.definicao)throw Error('Item não elegível para migração automática.');
 if(!origem||origem.id!==item.origem.id||origem.estado!=='publicado'||origem.serieId!==item.serieId||origem.versao+1!==item.versaoDestino||assinaturaDefinicao(definicaoDaVersao(origem))!==assinaturaDefinicao(definicaoDaVersao(item.origem)))throw Error('A publicação de origem mudou; atualize a prévia.');
 if(item.destinoId!==origem.serieId+'_v'+item.versaoDestino)throw Error('Identificador da próxima versão não corresponde ao padrão; revisão manual.');
 if(item.acao==='criar'&&destino)throw Error('Outra versão foi criada após a prévia; nenhuma alteração realizada.');
 if(item.acao==='reaproveitar'&&(!destino||destino.id!==item.destinoId||destino.estado!=='rascunho'||destino.origemVersaoId!==origem.id||destino.serieId!==origem.serieId||destino.versao!==item.versaoDestino||assinaturaDefinicao(definicaoDaVersao(destino))!==assinaturaDefinicao(definicaoDaVersao(origem))))throw Error('O rascunho mudou; nenhuma alteração realizada.');
 const nova=prepararDefinicaoMigrada(definicaoDaVersao(origem));
 if(assinaturaDefinicao(nova)!==assinaturaDefinicao(item.definicao))throw Error('A configuração proposta mudou; atualize a prévia.');
 return nova;
}
