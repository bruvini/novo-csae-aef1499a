import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type {
  InstrumentoClinico,
  InstrumentoClinicoDados,
} from '@/types/instrumentoClinico';
import { validarInstrumentoClinico } from '@/utils/instrumentosClinicos';

export interface AtorInstrumento {
  uid: string;
  nome: string;
}

export interface SubconjuntoReferencia {
  id: string;
  tipoSubconjunto: 'protocolo' | 'nhb';
  tituloSubconjunto: string;
}

const COLECAO = 'instrumentosClinicos';

function limparDadosParaFirestore(dados: InstrumentoClinicoDados): Record<string, unknown> {
  const base: Record<string, unknown> = {
    instrumentoId: dados.instrumentoId.trim(),
    versao: dados.versao,
    status: dados.status,
    tipo: dados.tipo,
    nome: dados.nome.trim(),
    sigla: dados.sigla.trim(),
    finalidade: dados.finalidade.trim(),
    instrucoes: dados.instrucoes.trim(),
    protocoloIds: Array.from(new Set(dados.protocoloIds.filter(Boolean))),
    fontes: dados.fontes.map((f) => {
      const item: Record<string, unknown> = {
        id: f.id,
        tipo: f.tipo,
        titulo: f.titulo.trim(),
      };
      if (f.url?.trim()) item.url = f.url.trim();
      if (f.identificacao?.trim()) item.identificacao = f.identificacao.trim();
      if (f.observacao?.trim()) item.observacao = f.observacao.trim();
      return item;
    }),
    perguntas: dados.perguntas.map((p) => {
      const item: Record<string, unknown> = {
        id: p.id,
        texto: p.texto.trim(),
        obrigatoria: Boolean(p.obrigatoria),
        alternativas: p.alternativas.map((a) => ({
          id: a.id,
          texto: a.texto.trim(),
          pontos: a.pontos,
        })),
      };
      if (p.codigo?.trim()) item.codigo = p.codigo.trim();
      return item;
    }),
    faixasInterpretacao: dados.faixasInterpretacao.map((faixa) => ({
      id: faixa.id,
      pontuacaoMinima: faixa.pontuacaoMinima,
      pontuacaoMaxima: faixa.pontuacaoMaxima,
      titulo: faixa.titulo.trim(),
      significadoClinico: faixa.significadoClinico.trim(),
      sinalizacao: faixa.sinalizacao,
      nhbIds: Array.from(new Set(faixa.nhbIds.filter(Boolean))),
    })),
  };

  if (dados.versaoAnteriorId?.trim()) {
    base.versaoAnteriorId = dados.versaoAnteriorId.trim();
  }
  if (dados.dataRevisaoCientifica?.trim()) {
    base.dataRevisaoCientifica = dados.dataRevisaoCientifica.trim();
  }
  if (dados.dataProximaRevisao?.trim()) {
    base.dataProximaRevisao = dados.dataProximaRevisao.trim();
  }
  return base;
}

export async function listarInstrumentosClinicos(): Promise<InstrumentoClinico[]> {
  const q = query(collection(db, COLECAO), orderBy('atualizadoEm', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({
    id: item.id,
    ...(item.data() as Omit<InstrumentoClinico, 'id'>),
  }));
}

export async function listarProtocolosENhbsReais(): Promise<{
  protocolos: SubconjuntoReferencia[];
  nhbs: SubconjuntoReferencia[];
}> {
  const snapshot = await getDocs(collection(db, 'subconjuntosEnfermagem'));
  const protocolos: SubconjuntoReferencia[] = [];
  const nhbs: SubconjuntoReferencia[] = [];

  snapshot.docs.forEach((item) => {
    const data = item.data();
    const tipo = String(data.tipoSubconjunto || '').trim().toLowerCase();
    const titulo = String(data.tituloSubconjunto || '').trim();
    if (!titulo) return;
    if (tipo === 'protocolo') {
      protocolos.push({ id: item.id, tipoSubconjunto: 'protocolo', tituloSubconjunto: titulo });
    } else if (tipo === 'nhb') {
      nhbs.push({ id: item.id, tipoSubconjunto: 'nhb', tituloSubconjunto: titulo });
    }
  });

  protocolos.sort((a, b) => a.tituloSubconjunto.localeCompare(b.tituloSubconjunto, 'pt-BR'));
  nhbs.sort((a, b) => a.tituloSubconjunto.localeCompare(b.tituloSubconjunto, 'pt-BR'));
  return { protocolos, nhbs };
}

export async function criarInstrumentoRascunho(
  dados: InstrumentoClinicoDados,
  ator: AtorInstrumento
): Promise<string> {
  const validacao = validarInstrumentoClinico(dados, 'rascunho');
  if (!validacao.valido) {
    throw new Error(validacao.erros[0]);
  }

  const ref = doc(collection(db, COLECAO));
  const instrumentoId = dados.instrumentoId?.trim() || ref.id;
  const payload = limparDadosParaFirestore({
    ...dados,
    instrumentoId,
    versao: dados.versao || 1,
    status: 'rascunho',
  });

  await setDoc(ref, {
    ...payload,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
    criadoPorUid: ator.uid,
    criadoPorNome: ator.nome,
    atualizadoPorUid: ator.uid,
    atualizadoPorNome: ator.nome,
  });

  return ref.id;
}

export async function atualizarInstrumentoRascunho(
  docId: string,
  dados: InstrumentoClinicoDados,
  ator: AtorInstrumento
): Promise<void> {
  const validacao = validarInstrumentoClinico(dados, 'rascunho');
  if (!validacao.valido) {
    throw new Error(validacao.erros[0]);
  }

  const payload = limparDadosParaFirestore({
    ...dados,
    status: 'rascunho',
  });

  await updateDoc(doc(db, COLECAO, docId), {
    ...payload,
    atualizadoEm: serverTimestamp(),
    atualizadoPorUid: ator.uid,
    atualizadoPorNome: ator.nome,
  });
}

export async function publicarInstrumentoClinico(
  docId: string | null,
  dados: InstrumentoClinicoDados,
  ator: AtorInstrumento
): Promise<string> {
  const validacao = validarInstrumentoClinico(dados, 'publicacao');
  if (!validacao.valido) {
    throw new Error(validacao.erros[0]);
  }

  if (docId) {
    const payload = limparDadosParaFirestore({
      ...dados,
      status: 'publicado',
    });
    await updateDoc(doc(db, COLECAO, docId), {
      ...payload,
      atualizadoEm: serverTimestamp(),
      publicadoEm: serverTimestamp(),
      atualizadoPorUid: ator.uid,
      atualizadoPorNome: ator.nome,
      publicadoPorUid: ator.uid,
      publicadoPorNome: ator.nome,
    });
    return docId;
  }

  const ref = doc(collection(db, COLECAO));
  const instrumentoId = dados.instrumentoId?.trim() || ref.id;
  const payload = limparDadosParaFirestore({
    ...dados,
    instrumentoId,
    versao: dados.versao || 1,
    status: 'publicado',
  });

  await setDoc(ref, {
    ...payload,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
    publicadoEm: serverTimestamp(),
    criadoPorUid: ator.uid,
    criadoPorNome: ator.nome,
    atualizadoPorUid: ator.uid,
    atualizadoPorNome: ator.nome,
    publicadoPorUid: ator.uid,
    publicadoPorNome: ator.nome,
  });
  return ref.id;
}

export async function criarNovaVersaoRascunho(
  versaoAnterior: InstrumentoClinico,
  ator: AtorInstrumento
): Promise<string> {
  const dadosNovaVersao: InstrumentoClinicoDados = {
    instrumentoId: versaoAnterior.instrumentoId || versaoAnterior.id,
    versao: versaoAnterior.versao + 1,
    versaoAnteriorId: versaoAnterior.id,
    status: 'rascunho',
    tipo: versaoAnterior.tipo,
    nome: versaoAnterior.nome,
    sigla: versaoAnterior.sigla,
    finalidade: versaoAnterior.finalidade,
    instrucoes: versaoAnterior.instrucoes,
    protocoloIds: [...versaoAnterior.protocoloIds],
    fontes: versaoAnterior.fontes.map((f) => ({ ...f })),
    dataRevisaoCientifica: versaoAnterior.dataRevisaoCientifica,
    dataProximaRevisao: versaoAnterior.dataProximaRevisao,
    perguntas: versaoAnterior.perguntas.map((p) => ({
      ...p,
      alternativas: p.alternativas.map((a) => ({ ...a })),
    })),
    faixasInterpretacao: versaoAnterior.faixasInterpretacao.map((f) => ({
      ...f,
      nhbIds: [...f.nhbIds],
    })),
  };
  return criarInstrumentoRascunho(dadosNovaVersao, ator);
}

export async function excluirRascunhoInstrumento(docId: string): Promise<void> {
  await deleteDoc(doc(db, COLECAO, docId));
}