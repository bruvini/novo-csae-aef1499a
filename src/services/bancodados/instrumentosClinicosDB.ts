import {
  collection, doc, getDocs, getDocsFromServer, getDocFromServer, runTransaction, serverTimestamp,
  setDoc, updateDoc, deleteField,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { InstrumentoDefinicao, InstrumentoRegistro, ReferenciaClinica } from '@/types/instrumentosClinicos';
import { validarInstrumento } from '@/utils/instrumentosClinicos';
import {confirmarMigracao,type ItemMigracao} from '@/domain/instrumentosClinicos/migracaoModelos';

/** Catálogo administrativo; a publicação não modifica o Processo de Enfermagem. */
export async function listarInstrumentosClinicos(): Promise<InstrumentoRegistro[]> {
  const snap = await getDocsFromServer(collection(db, 'instrumentosClinicos'));
  return snap.docs.map(item => ({ ...item.data(), id: item.id }) as InstrumentoRegistro);
}
export async function listarReferenciasClinicas(): Promise<ReferenciaClinica[]> {
  const snap = await getDocs(collection(db, 'subconjuntosEnfermagem'));
  return snap.docs.map(item => ({
    id: item.id,
    tituloSubconjunto: String(item.data().tituloSubconjunto ?? ''),
    tipoSubconjunto: String(item.data().tipoSubconjunto ?? ''),
    volumeProtocolo: item.data().volumeProtocolo,
    urlProtocolo: item.data().urlProtocolo,
  }));
}
export function ehProtocolo(ref: ReferenciaClinica): boolean {
  return ref.tipoSubconjunto.toLocaleLowerCase('pt-BR').includes('protocolo');
}
export function ehNHB(ref: ReferenciaClinica): boolean {
  return ref.tipoSubconjunto.toLocaleLowerCase('pt-BR') === 'nhb';
}
/** Firestore rejeita valores undefined, inclusive em propriedades opcionais de saída. */
function dadosSerializaveis(d: InstrumentoDefinicao): InstrumentoDefinicao {
  return JSON.parse(JSON.stringify(d)) as InstrumentoDefinicao;
}
function checarDefinicao(d: InstrumentoDefinicao, publicar: boolean) {
  const erros = validarInstrumento(d, publicar);
  if (erros.length) throw new Error(erros.join(' '));
}
function apenasDefinicao(r: InstrumentoRegistro): InstrumentoDefinicao {
  return {
    ...(r.modeloOrigemId ? {modeloOrigemId: r.modeloOrigemId} : {}),
    titulo: r.titulo, sigla: r.sigla, descricao: r.descricao, instrucoes: r.instrucoes,
    ...(r.imagemApoioUrl!==undefined?{imagemApoioUrl:r.imagemApoioUrl}:{}),
    tipoMotor: r.tipoMotor, ...(r.configuracaoFormula ? {configuracaoFormula:r.configuracaoFormula} : {}),
    ...(r.configuracaoClassificador ? {configuracaoClassificador:r.configuracaoClassificador} : {}),
    ...(r.configuracaoTabela ? {configuracaoTabela:r.configuracaoTabela} : {}),
    ...(r.configuracaoCurva ? {configuracaoCurva:r.configuracaoCurva} : {}),
    ...(r.configuracaoGuiada ? {configuracaoGuiada:r.configuracaoGuiada} : {}),
    protocoloIds: r.protocoloIds, fontes: r.fontes,
    perguntas: r.perguntas, faixas: r.faixas,
    ultimaRevisaoCientifica: r.ultimaRevisaoCientifica,
    proximaRevisaoCientifica: r.proximaRevisaoCientifica,
  };
}
export async function criarRascunho(dados: InstrumentoDefinicao, uid: string, nome: string): Promise<string> {
  checarDefinicao(dados, false);
  // Chave determinística impede duplicidade por dois administradores simultâneos.
  // Instrumentos sem modelo continuam com IDs aleatórios gerados pelo Firestore.
  const ref = dados.modeloOrigemId
    ? doc(db, 'instrumentosClinicos', `modelo_${dados.modeloOrigemId}`)
    : doc(collection(db, 'instrumentosClinicos'));
  const registro = {
    ...dadosSerializaveis(dados), serieId: ref.id, versao: 1, origemVersaoId: '', estado: 'rascunho',
    criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
    criadoPorUid: uid, criadoPorNome: nome,
    atualizadoPorUid: uid, atualizadoPorNome: nome,
  };
  if (dados.modeloOrigemId) {
    await runTransaction(db, async transaction => {
      if ((await transaction.get(ref)).exists()) {
        throw new Error('Este modelo já foi cadastrado. Abra o registro existente para continuar a revisão.');
      }
      transaction.set(ref, registro);
    });
  } else {
    await setDoc(ref, registro);
  }
  return ref.id;
}
export async function atualizarRascunho(
  registro: InstrumentoRegistro, dados: InstrumentoDefinicao, uid: string, nome: string,
): Promise<void> {
  if (registro.estado !== 'rascunho') throw new Error('Versões publicadas são imutáveis.');
  checarDefinicao(dados, false);
  await updateDoc(doc(db, 'instrumentosClinicos', registro.id), {
    ...dadosSerializaveis(dados), ...(registro.configuracaoGuiada&&!dados.configuracaoGuiada?{configuracaoGuiada:deleteField()}:{}), atualizadoEm: serverTimestamp(), atualizadoPorUid: uid, atualizadoPorNome: nome,
  });
}
export async function publicarInstrumento(id: string, uid: string, nome: string): Promise<void> {
  const ref = doc(db, 'instrumentosClinicos', id);
  await runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) throw new Error('Instrumento não encontrado.');
    const registro = { ...snap.data(), id: snap.id } as InstrumentoRegistro;
    if (registro.estado !== 'rascunho') throw new Error('Esse instrumento já foi publicado.');
    checarDefinicao(apenasDefinicao(registro), true);
    transaction.update(ref, {
      estado: 'publicado', publicadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(), atualizadoPorUid: uid, atualizadoPorNome: nome,
    });
  });
}
export async function criarNovaVersao(
  registro: InstrumentoRegistro, uid: string, nome: string,
): Promise<string> {
  if (registro.estado !== 'publicado') throw new Error('Crie novas versões apenas de instrumentos publicados.');
  const origem = doc(db, 'instrumentosClinicos', registro.id);
  const novaId = `${registro.serieId}_v${registro.versao+1}`;
  const proxima = doc(db, 'instrumentosClinicos', novaId);
  await runTransaction(db, async transaction => {
    const [atual, existente] = await Promise.all([transaction.get(origem),transaction.get(proxima)]);
    if (!atual.exists() || atual.data().estado !== 'publicado') throw new Error('A versão anterior não está publicada.');
    if (existente.exists()) {
      if(existente.data().estado==='rascunho'&&existente.data().serieId===registro.serieId&&existente.data().origemVersaoId===registro.id)return;
      throw new Error('A próxima versão já existe. Abra a versão correspondente no catálogo.');
    }
    const base = { ...atual.data(), id: atual.id } as InstrumentoRegistro;
    transaction.set(proxima, {
      ...apenasDefinicao(base), serieId: base.serieId, versao: base.versao+1,
      origemVersaoId: base.id, estado: 'rascunho',
      criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(),
      criadoPorUid: uid, criadoPorNome: nome, atualizadoPorUid: uid, atualizadoPorNome: nome,
    });
  });
  return novaId;
}
export async function obterInstrumento(id: string): Promise<InstrumentoRegistro | null> {
  const snap = await getDocFromServer(doc(db, 'instrumentosClinicos', id));
  return snap.exists() ? { ...snap.data(), id: snap.id } as InstrumentoRegistro : null;
}

/** Exclusão física apenas de rascunhos; versões publicadas nunca são apagadas. */
export async function excluirRascunhoInstrumento(id: string): Promise<void> {
  const ref = doc(db, 'instrumentosClinicos', id);
  await runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) throw new Error('O rascunho não existe mais.');
    if (snap.data().estado !== 'rascunho') throw new Error('Somente rascunhos podem ser excluídos. Arquive versões publicadas.');
    transaction.delete(ref);
  });
}

/** Retira um instrumento publicado do catálogo ativo, preservando definição, autoria e versão. */
export async function arquivarInstrumentoPublicado(id: string, uid: string, nome: string): Promise<void> {
  if (!uid) throw new Error('Identificação do gestor ausente.');
  const ref = doc(db, 'instrumentosClinicos', id);
  await runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists() || snap.data().estado !== 'publicado') {
      throw new Error('Somente uma versão publicada pode ser arquivada.');
    }
    transaction.update(ref, {
      estado: 'arquivado',
      arquivadoEm: serverTimestamp(), arquivadoPorUid: uid, arquivadoPorNome: nome,
      atualizadoEm: serverTimestamp(), atualizadoPorUid: uid, atualizadoPorNome: nome,
    });
  });
}

/** Reativa a mesma versão, sem modificar perguntas, fontes, escores ou data da publicação original. */
export async function restaurarInstrumentoArquivado(id: string, uid: string, nome: string): Promise<void> {
  if (!uid) throw new Error('Identificação do gestor ausente.');
  const ref = doc(db, 'instrumentosClinicos', id);
  await runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists() || snap.data().estado !== 'arquivado') {
      throw new Error('Somente uma versão arquivada pode ser restaurada.');
    }
    transaction.update(ref, {
      estado: 'publicado',
      restauradoEm: serverTimestamp(), restauradoPorUid: uid, restauradoPorNome: nome,
      atualizadoEm: serverTimestamp(), atualizadoPorUid: uid, atualizadoPorNome: nome,
    });
  });
}

/** Uma única gravação: publicar nunca deixa um rascunho parcialmente salvo. */
export async function salvarEPublicarInstrumento(registro:InstrumentoRegistro|null,dados:InstrumentoDefinicao,uid:string,nome:string):Promise<string>{
 checarDefinicao(dados,true);
 const ref=registro?doc(db,'instrumentosClinicos',registro.id):dados.modeloOrigemId?doc(db,'instrumentosClinicos','modelo_'+dados.modeloOrigemId):doc(collection(db,'instrumentosClinicos'));
 await runTransaction(db,async tx=>{
  const snap=await tx.get(ref);
  const publicacao={...dadosSerializaveis(dados),estado:'publicado',publicadoEm:serverTimestamp(),atualizadoEm:serverTimestamp(),atualizadoPorUid:uid,atualizadoPorNome:nome};
  if(registro){
   if(!snap.exists()||snap.data().estado!=='rascunho')throw Error('O rascunho não está mais disponível para edição. Recarregue o catálogo.');
   if(snap.data().tipoMotor!==dados.tipoMotor||snap.data().modeloOrigemId!==dados.modeloOrigemId)throw Error('O método de origem não pode ser trocado.');
   tx.update(ref,{...publicacao,...(snap.data().configuracaoGuiada&&!dados.configuracaoGuiada?{configuracaoGuiada:deleteField()}: {})});
  }else{
   if(snap.exists())throw Error('Este modelo já foi cadastrado. Abra o registro existente.');
   tx.set(ref,{...publicacao,serieId:ref.id,versao:1,origemVersaoId:'',criadoEm:serverTimestamp(),criadoPorUid:uid,criadoPorNome:nome});
  }
 });
 return ref.id;
}

/** Uma transação por série: permite retomada parcial sem sobrescrever versões ou publicar. */
export async function migrarModeloEmRascunho(item:ItemMigracao,uid:string,nome:string):Promise<string>{
 if(!uid)throw Error('Identificação do gestor ausente.');
 const origem=doc(db,'instrumentosClinicos',item.origem.id),destino=doc(db,'instrumentosClinicos',item.destinoId);
 await runTransaction(db,async tx=>{
  const [a,b]=await Promise.all([tx.get(origem),tx.get(destino)]);
  const reg=(s:typeof a)=>s.exists()?({...s.data(),id:s.id} as InstrumentoRegistro):null;
  const nova=confirmarMigracao(item,reg(a),reg(b));checarDefinicao(nova,false);
  const dados={...dadosSerializaveis(nova),atualizadoEm:serverTimestamp(),atualizadoPorUid:uid,atualizadoPorNome:nome};
  if(b.exists()){
   tx.update(destino,{...dados,...(b.data().configuracaoGuiada&&!nova.configuracaoGuiada?{configuracaoGuiada:deleteField()}: {})});
  }else{
   tx.set(destino,{...dados,serieId:item.serieId,versao:item.versaoDestino,origemVersaoId:item.origem.id,estado:'rascunho',criadoEm:serverTimestamp(),criadoPorUid:uid,criadoPorNome:nome});
  }
 });
 return item.destinoId;
}
