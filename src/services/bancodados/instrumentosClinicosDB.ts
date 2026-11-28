import {
  collection, doc, getDocs, getDoc, runTransaction, serverTimestamp,
  setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { InstrumentoDefinicao, InstrumentoRegistro, ReferenciaClinica } from '@/types/instrumentosClinicos';
import { validarInstrumento } from '@/utils/instrumentosClinicos';

/** Catálogo administrativo; a publicação não modifica o Processo de Enfermagem. */
export async function listarInstrumentosClinicos(): Promise<InstrumentoRegistro[]> {
  const snap = await getDocs(collection(db, 'instrumentosClinicos'));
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
function checarDefinicao(d: InstrumentoDefinicao, publicar: boolean) {
  const erros = validarInstrumento(d, publicar);
  if (erros.length) throw new Error(erros.join(' '));
}
function apenasDefinicao(r: InstrumentoRegistro): InstrumentoDefinicao {
  return {
    ...(r.modeloOrigemId ? {modeloOrigemId: r.modeloOrigemId} : {}),
    titulo: r.titulo, sigla: r.sigla, descricao: r.descricao, instrucoes: r.instrucoes,
    tipoMotor: r.tipoMotor, protocoloIds: r.protocoloIds, fontes: r.fontes,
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
    ...dados, serieId: ref.id, versao: 1, origemVersaoId: '', estado: 'rascunho',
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
    ...dados, atualizadoEm: serverTimestamp(), atualizadoPorUid: uid, atualizadoPorNome: nome,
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
    if (existente.exists()) throw new Error('A próxima versão já existe. Abra o rascunho correspondente.');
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
  const snap = await getDoc(doc(db, 'instrumentosClinicos', id));
  return snap.exists() ? { ...snap.data(), id: snap.id } as InstrumentoRegistro : null;
}
