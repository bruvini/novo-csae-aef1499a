import type {InstrumentoDefinicao,InstrumentoRegistro,ReferenciaClinica,TipoInstrumentoClinico} from '@/types/instrumentosClinicos';
import {modelosDisponiveis,montarModeloInstrumento} from '@/utils/modelosInstrumentosClinicos';
import {modelosFormulaDisponiveis,montarModeloFormulaClinica} from './modelosFormulaClinica';
import {modelosClassificadorDisponiveis,montarModeloClassificador} from './modelosClassificador';
import {modelosTabelaDisponiveis,montarModeloTabela} from './modelosTabelaReferencia';
import {modelosCurvaDisponiveis,montarModeloCurva} from './modelosCurvaOMS';
import {modelosGuiadosDisponiveis,montarModeloGuiado} from './modelosGuiados';
import {converterComplementarNativo} from './modelosComplementaresNativos';

export type ModeloCatalogo={
 id:string;titulo:string;motor:TipoInstrumentoClinico;volumes?:readonly number[];aviso?:string;
 montar:(protocolos:ReferenciaClinica[])=>InstrumentoDefinicao;
};

/** Única lista para seleção e prevenção de duplicidade. Preserva os critérios
 * de identificação de cada família e não instancia modelos até a seleção. */
export function catalogoModelosDisponiveis(registros:InstrumentoRegistro[]):ModeloCatalogo[]{
 const itens:ModeloCatalogo[]=[
  ...modelosDisponiveis(registros).map(m=>({id:m.id,titulo:m.nome,motor:'questionario_pontuado' as const,volumes:m.volumes,aviso:m.aviso,montar:(p:ReferenciaClinica[])=>montarModeloInstrumento(m.id,p)})),
  ...modelosFormulaDisponiveis(registros).map(m=>({id:m.id,titulo:m.titulo,motor:'formula_numerica' as const,volumes:m.volume?[m.volume]:[],montar:(p:ReferenciaClinica[])=>montarModeloFormulaClinica(m.id,p)})),
  ...modelosClassificadorDisponiveis(registros).map(m=>({id:m.id,titulo:m.titulo,motor:'classificador_criterios' as const,volumes:[m.volume],montar:(p:ReferenciaClinica[])=>montarModeloClassificador(m.id,p)})),
  ...modelosTabelaDisponiveis(registros).map(m=>({id:m.id,titulo:m.titulo,motor:'tabela_referencia' as const,volumes:[m.volume],montar:(p:ReferenciaClinica[])=>montarModeloTabela(m.id,p)})),
  ...modelosCurvaDisponiveis(registros).map(m=>({id:m.id,titulo:m.titulo,motor:'curva_percentil' as const,montar:(p:ReferenciaClinica[])=>montarModeloCurva(m.id,p)})),
  ...modelosGuiadosDisponiveis(registros).map(m=>({id:m.id,titulo:m.titulo,motor:m.motor,volumes:m.volumes,aviso:m.alertaRevisao,montar:(p:ReferenciaClinica[])=>converterComplementarNativo(montarModeloGuiado(m.id,p))})),
 ];
 return itens.sort((a,b)=>a.titulo.localeCompare(b.titulo,'pt-BR'));
}
