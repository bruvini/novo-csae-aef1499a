import {motorComplementarNativo,ehEscoreComposto} from '@/domain/instrumentosClinicos/modelosComplementaresNativos';
import {urlImagemApoioValida} from './imagemInstrumento';
import { validarGuiado, modeloGuiado, nhbsGuiado } from '@/domain/instrumentosClinicos/modelosGuiados';
import { validarCurva, nhbsCurva } from '@/domain/instrumentosClinicos/curvasOMS';
import { validarTabela, nhbsTabela } from '@/domain/instrumentosClinicos/tabelaReferencia';
import { validarClassificador, nhbsClassificador } from '@/domain/instrumentosClinicos/classificador';
import { validarConfiguracaoFormula } from '@/domain/instrumentosClinicos/formulaNumericaTemporal';
import type {
  AlternativaInstrumento, FaixaInterpretacao, FonteCientifica,
  InstrumentoDefinicao, InstrumentoRegistro, PerguntaInstrumento, ReferenciaClinica,
} from '@/types/instrumentosClinicos';

export function gerarIdItem(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
export function criarAlternativa(texto = '', pontos = 0): AlternativaInstrumento {
  return { id: gerarIdItem(), texto, pontos };
}
export function criarPergunta(): PerguntaInstrumento {
  return { id: gerarIdItem(), codigo: '', texto: '', obrigatoria: true,
    alternativas: [criarAlternativa('Não', 0), criarAlternativa('Sim', 1)] };
}
export function criarFaixa(): FaixaInterpretacao {
  return { id: gerarIdItem(), minimo: 0, maximo: 0, titulo: '', significado: '', sinalizacao: 'sem_alerta', nhbIds: [] };
}
export function criarFonte(): FonteCientifica {
  return { id: gerarIdItem(), tipo: 'artigo', titulo: '', url: '', anoOuVersao: '', observacoes: '' };
}
export function criarInstrumentoVazio(): InstrumentoDefinicao {
  return {
    titulo: '', sigla: '', descricao: '', instrucoes: '', tipoMotor: 'questionario_pontuado',
    protocoloIds: [], fontes: [], perguntas: [criarPergunta()], faixas: [criarFaixa()],
    ultimaRevisaoCientifica: '', proximaRevisaoCientifica: '',
  };
}

/** Pré-preenchimento administrativo, sem escrita ou publicação automática. */
export function modeloCAGE(): InstrumentoDefinicao {
  const questoes: [string, string][] = [
    ['C', 'Alguma vez o(a) sr.(a) sentiu que deveria diminuir a quantidade de bebida ou parar de beber?'],
    ['A', 'As pessoas o(a) aborrecem porque criticam o seu modo de beber?'],
    ['G', 'O(a) sr.(a) se sente culpado(a) pela maneira com que costuma beber?'],
    ['E', 'O(a) sr.(a) costuma beber pela manhã (ao acordar) para diminuir o nervosismo ou ressaca?'],
  ];
  return {
    ...criarInstrumentoVazio(),
    titulo: 'Questionário CAGE',
    sigla: 'CAGE',
    descricao: 'Rastreamento breve de possíveis problemas relacionados ao consumo de álcool; não estabelece diagnóstico e tem limitações para detectar consumo problemático inicial.',
    instrucoes: 'Aplicar quatro perguntas. Cada resposta afirmativa soma 1 ponto. Interpretar conforme o ponto de corte do Protocolo de Enfermagem de Florianópolis, Volume 1, seção 4.1.2.',
    perguntas: questoes.map(([codigo, texto]) => ({
      id: gerarIdItem(), codigo, texto, obrigatoria: true,
      alternativas: [criarAlternativa('Não', 0), criarAlternativa('Sim', 1)],
    })),
    fontes: [{
      id: gerarIdItem(), tipo: 'protocolo',
      titulo: 'Protocolos de Enfermagem de Florianópolis — Volume 1, seção 4.1.2 (CAGE), página 37 do PDF',
      url: '', anoOuVersao: 'Versão 1.7, dezembro de 2020',
      observacoes: 'Referência bibliográfica do próprio protocolo. Selecione o Volume 1 na lista de protocolos vinculados; outras fontes podem ser adicionadas.',
    }],
    faixas: [
      { id: gerarIdItem(), minimo: 0, maximo: 1, titulo: 'Abaixo do ponto de corte',
        significado: 'Menos de duas respostas afirmativas. Esse resultado não exclui problemas relacionados ao consumo de álcool.',
        sinalizacao: 'sem_alerta', nhbIds: [] },
      { id: gerarIdItem(), minimo: 2, maximo: 4, titulo: 'Rastreamento positivo',
        significado: 'Duas ou mais respostas afirmativas indicam grande possibilidade de dependência de álcool, segundo o protocolo. Exige avaliação clínica; não confirma diagnóstico.',
        sinalizacao: 'atencao', nhbIds: [] },
    ],
  };
}
export function dominioPontuacao(perguntas: PerguntaInstrumento[]): { minimo: number; maximo: number } | null {
  if (!perguntas.length || perguntas.some(p => !p.alternativas.length)) return null;
  return {
    minimo: perguntas.reduce((v, p) => v + Math.min(...p.alternativas.map(a => a.pontos)), 0),
    maximo: perguntas.reduce((v, p) => v + Math.max(...p.alternativas.map(a => a.pontos)), 0),
  };
}
function dataISOValida(valor: string): boolean {
  if (!valor) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(`${valor}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}
function urlHTTPSValida(valor: string): boolean {
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' && Boolean(u.hostname) && !u.username && !u.password;
  } catch { return false; }
}
export function validarInstrumento(d: InstrumentoDefinicao, publicar: boolean): string[] {
  const erros: string[] = [];
  if (d.modeloOrigemId !== undefined && !['cage','fagerstrom','audit','braden','flacc','vcss','dermatite_incontinencia','ciwa_ar','ig_dum','ig_usg','ig_comparar','imc_adulto','rce_adulto','pam_estimada','intervalo_dias','criterios_desidratacao_infantil','criterios_pe_diabetico','criterios_diarreia_duracao','criterios_dengue_alertas','tabela_fr_pediatrica','tabela_fc_pediatrica','tabela_anemia_infantil','tabela_glicemia_capilar','curva_oms_peso_idade','curva_oms_estatura_idade','curva_oms_imc_idade','curva_oms_pc_idade','curva_oms_peso_comprimento_altura'].includes(d.modeloOrigemId) && !modeloGuiado(d.modeloOrigemId)) erros.push('Modelo de origem não reconhecido.');
  if (!d.titulo.trim() || d.titulo.length > 180) erros.push('Informe um nome de até 180 caracteres.');
  if (!d.descricao.trim() || d.descricao.length > 1500) erros.push('Informe a finalidade do instrumento (até 1.500 caracteres).');
  if(d.imagemApoioUrl!==undefined&&!urlImagemApoioValida(d.imagemApoioUrl))erros.push('Informe uma URL HTTPS válida para a imagem de apoio (até 2.048 caracteres), ou deixe em branco.');
  if (d.sigla.length > 35 || d.instrucoes.length > 2500) erros.push('Sigla ou instruções excedem o limite.');
  if (!['questionario_pontuado','formula_numerica','classificador_criterios','tabela_referencia','curva_percentil'].includes(d.tipoMotor)) erros.push('Tipo de instrumento ainda não implementado.');
  if (d.protocoloIds.length > 20 || new Set(d.protocoloIds).size !== d.protocoloIds.length) erros.push('Revise os protocolos vinculados.');
  if (publicar && !d.protocoloIds.length) erros.push('Vincule pelo menos um protocolo.');
  if (d.fontes.length > 20) erros.push('O limite é de 20 fontes.');
  if (publicar && !d.fontes.length) erros.push('Cadastre ao menos uma fonte científica ou documental.');
  d.fontes.forEach((f, i) => {
    if (!f.titulo.trim() || f.titulo.length > 250) erros.push(`Preencha o título da fonte ${i+1}.`);
    if (f.url.trim() && !urlHTTPSValida(f.url.trim())) erros.push(`A fonte ${i+1} precisa de um link HTTPS válido.`);
    if (f.tipo !== 'protocolo' && publicar && !f.url.trim()) erros.push(`Informe o link HTTPS da fonte ${i+1}.`);
  });
  if (!dataISOValida(d.ultimaRevisaoCientifica) || !dataISOValida(d.proximaRevisaoCientifica))
    erros.push('Datas de revisão devem ser datas válidas.');
  if(d.configuracaoGuiada!==undefined || (modeloGuiado(d.modeloOrigemId)&&motorComplementarNativo(d.modeloOrigemId)!==d.tipoMotor)){
    if(d.perguntas.length||d.faixas.length||d.configuracaoFormula!==undefined||d.configuracaoClassificador!==undefined||d.configuracaoTabela!==undefined||d.configuracaoCurva!==undefined) erros.push('Método guiado não aceita configuração de outro motor.');
    erros.push(...validarGuiado(d.configuracaoGuiada,d.modeloOrigemId,d.tipoMotor));
    if(publicar&&d.configuracaoGuiada?.versaoEsquema===1&&['guiado_hearts_externo','guiado_prevent_externo','guiado_ldl_friedewald'].includes(d.configuracaoGuiada.metodo))erros.push('Carregue a atualização v2 do método antes de publicar.');
    return [...new Set(erros)];
  }
  if(d.tipoMotor==='curva_percentil'){
    if(d.perguntas.length||d.faixas.length||d.configuracaoFormula!==undefined||d.configuracaoClassificador!==undefined||d.configuracaoTabela!==undefined) erros.push('Curva não aceita configuração de outro motor.');
    if(d.modeloOrigemId&&d.modeloOrigemId!=='curva_oms_'+d.configuracaoCurva?.indicador) erros.push('Indicador incompatível com o modelo.');
    erros.push(...validarCurva(d.configuracaoCurva));
    return [...new Set(erros)];
  }
  if(d.configuracaoCurva!==undefined||d.modeloOrigemId?.startsWith('curva_oms_')) erros.push('Configuração de curva incompatível.');
  if(d.tipoMotor==='tabela_referencia'){
    if(d.perguntas.length||d.faixas.length||d.configuracaoFormula!==undefined||d.configuracaoClassificador!==undefined) erros.push('Tabela não aceita configuração de outro motor.');
    if(d.modeloOrigemId&&!d.modeloOrigemId.startsWith('tabela_')) erros.push('Modelo incompatível com tabela.');
    erros.push(...validarTabela(d.configuracaoTabela));
    return [...new Set(erros)];
  }
  if(d.configuracaoTabela!==undefined||d.modeloOrigemId?.startsWith('tabela_')) erros.push('Configuração de tabela incompatível.');
  if(d.tipoMotor==='classificador_criterios'){
    if(d.perguntas.length||d.faixas.length||d.configuracaoFormula!==undefined) erros.push('Classificador não aceita perguntas pontuadas nem fórmulas.');
    if(d.modeloOrigemId&&!d.modeloOrigemId.startsWith('criterios_')&&motorComplementarNativo(d.modeloOrigemId)!=='classificador_criterios') erros.push('Modelo incompatível com classificador.');
    erros.push(...validarClassificador(d.configuracaoClassificador));
    return [...new Set(erros)];
  }
  if(d.configuracaoClassificador!==undefined||d.modeloOrigemId?.startsWith('criterios_')) erros.push('Configuração de classificador incompatível.');
  if (d.tipoMotor === 'formula_numerica') {
    if(d.perguntas.length || d.faixas.length) erros.push('Fórmulas não podem conter perguntas ou faixas do motor de questionários.');
    erros.push(...validarConfiguracaoFormula(d.configuracaoFormula,d.modeloOrigemId));
    return [...new Set(erros)];
  }
  if(ehEscoreComposto(d.modeloOrigemId)&&d.configuracaoFormula){
    if(d.perguntas.length||d.faixas.length)erros.push('Escore composto não aceita soma simples paralela.');
    erros.push(...validarConfiguracaoFormula(d.configuracaoFormula));
    return [...new Set(erros)];
  }
  if(d.configuracaoFormula !== undefined) erros.push('Questionários pontuados não aceitam configuração de fórmula.');
  if (d.perguntas.length < 1 || d.perguntas.length > 50) erros.push('Cadastre de 1 a 50 perguntas.');
  const ids = new Set<string>();
  d.perguntas.forEach((p, i) => {
    if (!p.texto.trim() || p.texto.length > 850) erros.push(`Informe a pergunta ${i+1} (máximo 850 caracteres).`);
    if (publicar && !p.obrigatoria) erros.push('Todas as perguntas devem ser obrigatórias nesta versão.');
    if (ids.has(p.id)) erros.push('Existem perguntas com identificadores duplicados.');
    ids.add(p.id);
    if (p.alternativas.length < 2 || p.alternativas.length > 15) erros.push(`A pergunta ${i+1} precisa de 2 a 15 alternativas.`);
    const rotulos = new Set<string>();
    const altIds = new Set<string>();
    p.alternativas.forEach(a => {
      const texto = normalizar(a.texto);
      if (!texto || a.texto.length > 300) erros.push(`Preencha as alternativas da pergunta ${i+1}.`);
      if (rotulos.has(texto) || altIds.has(a.id)) erros.push(`Há alternativas duplicadas na pergunta ${i+1}.`);
      rotulos.add(texto); altIds.add(a.id);
      if (!Number.isInteger(a.pontos) || a.pontos < 0 || a.pontos > 100) erros.push(`Pontuações inválidas na pergunta ${i+1}.`);
    });
  });
  if (d.faixas.length > 20) erros.push('O limite é de 20 faixas de interpretação.');
  if (publicar) {
    if (!d.faixas.length) erros.push('Cadastre as faixas de interpretação.');
    const limites = dominioPontuacao(d.perguntas);
    if (limites) {
      const faixas = [...d.faixas].sort((a, b) => a.minimo - b.minimo);
      let esperado = limites.minimo;
      for (const faixa of faixas) {
        if (!Number.isInteger(faixa.minimo) || !Number.isInteger(faixa.maximo) || faixa.minimo > faixa.maximo) {
          erros.push('Corrija os limites das faixas de pontuação.'); continue;
        }
        if (faixa.minimo !== esperado) erros.push('As faixas devem cobrir todo o intervalo sem lacunas ou sobreposições.');
        esperado = faixa.maximo + 1;
        if (!faixa.titulo.trim() || !faixa.significado.trim()) erros.push('Informe título e significado de todas as faixas.');
        if (faixa.sinalizacao !== 'atencao' && faixa.nhbIds.length) erros.push('Vincule NHBs apenas a faixas de atenção.');
        if (new Set(faixa.nhbIds).size !== faixa.nhbIds.length || faixa.nhbIds.length > 30)
          erros.push('Revise os vínculos de NHBs.');
      }
      if (esperado !== limites.maximo + 1) erros.push('As faixas devem terminar no escore máximo do instrumento.');
    }
  }
  return Array.from(new Set(erros));
}
export function pontuarInstrumento(d: InstrumentoDefinicao, respostas: Record<string, string>) {
  if (d.tipoMotor !== 'questionario_pontuado' || !d.perguntas.length) return null;
  let pontos = 0;
  for (const pergunta of d.perguntas) {
    const escolhida = pergunta.alternativas.find(a => a.id === respostas[pergunta.id]);
    if (!escolhida) return null;
    pontos += escolhida.pontos;
  }
  return { pontos, faixa: d.faixas.find(f => pontos >= f.minimo && pontos <= f.maximo) ?? null };
}
export function normalizar(v: string): string {
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}
export function revisarSituacao(data: string, agora = new Date()): 'em_dia' | 'pendente' | 'sem_prazo' {
  if (!data) return 'sem_prazo';
  return `${data}` < agora.toISOString().slice(0,10) ? 'pendente' : 'em_dia';
}
export function filtrarInstrumentos(
  todos: InstrumentoRegistro[],
  filtros: { busca: string; protocoloId: string; nhbId: string; estado: string; revisao: string; motor?:string },
): InstrumentoRegistro[] {
  const busca = normalizar(filtros.busca);
  return todos.filter(item => {
    if (busca && !normalizar(`${item.titulo} ${item.sigla} ${item.descricao}`).includes(busca)) return false;
    if (filtros.protocoloId && !item.protocoloIds.includes(filtros.protocoloId)) return false;
    if (filtros.nhbId && ![...item.faixas.flatMap(f=>f.nhbIds),...(item.configuracaoFormula?.interpretacoes??[]).flatMap(f=>f.nhbIds),...nhbsClassificador(item.configuracaoClassificador),...nhbsTabela(item.configuracaoTabela),...nhbsCurva(item.configuracaoCurva),...nhbsGuiado(item.configuracaoGuiada)].includes(filtros.nhbId)) return false;
    if (filtros.motor && item.tipoMotor!==filtros.motor) return false;
    if (filtros.estado && item.estado !== filtros.estado) return false;
    if (filtros.revisao && revisarSituacao(item.proximaRevisaoCientifica) !== filtros.revisao) return false;
    return true;
  });
}
export function obterNomes(ids: string[], referencias: ReferenciaClinica[]): string[] {
  return ids.map(id => referencias.find(ref => ref.id === id)?.tituloSubconjunto ?? 'Referência não localizada');
}

/** Retorna a versão mais recente por série, respeitando estado e opção de histórico. */
export function selecionarVersoesVisiveis(
  registros: InstrumentoRegistro[], estado: string, mostrarHistorico: boolean,
): InstrumentoRegistro[] {
  const elegiveis = registros.filter(item => estado === 'arquivado' ? item.estado === 'arquivado'
    : estado === 'todos' ? item.estado !== 'arquivado' : item.estado === estado);
  if (mostrarHistorico) return elegiveis;
  const porSerie = new Map<string, InstrumentoRegistro>();
  for (const item of elegiveis) {
    const anterior = porSerie.get(item.serieId);
    if (!anterior || item.versao > anterior.versao) porSerie.set(item.serieId, item);
  }
  return [...porSerie.values()];
}
