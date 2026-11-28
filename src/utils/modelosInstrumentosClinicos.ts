/**
 * Modelos de cadastro, sem escrita automática.
 * As definições derivam dos quadros informados nos Protocolos de Enfermagem de Florianópolis.
 * Responsável pelo catálogo deve conferir versão/licença/pertinência clínica antes de publicar.
 */
import type { InstrumentoDefinicao, InstrumentoRegistro, ReferenciaClinica, PerguntaInstrumento, FaixaInterpretacao, FonteCientifica } from '@/types/instrumentosClinicos';
import { criarAlternativa, criarInstrumentoVazio, gerarIdItem, modeloCAGE, normalizar } from './instrumentosClinicos';

type Item = [string, number];
type Fila = [number, number, string, string, 'sem_alerta' | 'atencao'];
export type ModeloInstrumentoId = 'cage' | 'fagerstrom' | 'audit' | 'braden' | 'flacc' | 'vcss' | 'dermatite_incontinencia' | 'ciwa_ar';
export type ModeloInstrumento = {
  id: ModeloInstrumentoId;
  nome: string;
  sigla: string;
  volumes: number[];
  aviso?: string;
  criar: () => InstrumentoDefinicao;
  aliases: string[];
};

function pergunta(codigo: string, texto: string, itens: Item[]): PerguntaInstrumento {
  return {
    id: gerarIdItem(), codigo, texto, obrigatoria: true,
    alternativas: itens.map(([rotulo,pontos])=>criarAlternativa(rotulo,pontos)),
  };
}
function faixa([minimo,maximo,titulo,significado,sinalizacao]: Fila): FaixaInterpretacao {
  return { id: gerarIdItem(), minimo,maximo,titulo,significado,sinalizacao,nhbIds:[] };
}
function fonteProtocolo(vol:number,pagina:string,descricao:string):FonteCientifica {
  return {
    id:gerarIdItem(),tipo:'protocolo',
    titulo:`Protocolos de Enfermagem de Florianópolis — Volume ${vol}, ${descricao}, página(s) ${pagina} do PDF`,
    url:'',anoOuVersao:'Conferir edição vigente',observacoes:'Conferir documento integral, transcrição e eventuais atualizações antes da publicação.',
  };
}
function fonteExterna(titulo:string,url:string,anoOuVersao:string,observacoes=''):FonteCientifica {
  return { id:gerarIdItem(),tipo:'diretriz',titulo,url,anoOuVersao,observacoes };
}
function base(nome:string,sigla:string,descricao:string,instrucoes:string,perguntas:PerguntaInstrumento[],faixas:Fila[],fontes:FonteCientifica[]):InstrumentoDefinicao {
  return {...criarInstrumentoVazio(),titulo:nome,sigla,descricao,instrucoes,perguntas,faixas:faixas.map(faixa),fontes};
}
const simNao: Item[] = [['Não',0],['Sim',1]];
const frequencia:Item[] = [['Nunca',0],['Menos de uma vez por mês',1],['Mensalmente',2],['Semanalmente',3],['Todos ou quase todos os dias',4]];
function fagerstrom():InstrumentoDefinicao {
  return base('Teste de Dependência à Nicotina de Fagerström','FTND',
    'Questionário de rastreamento do grau de dependência física à nicotina em pessoas que fumam cigarros.',
    'Aplicar somente a pessoas fumantes; seis perguntas de seleção única; somar os pontos (0–10). Complementar com avaliação clínica e disposição para cessação.',
    [
      pergunta('F1','Quanto tempo após acordar você fuma o primeiro cigarro?', [['Dentro de 5 minutos',3],['Entre 6 e 30 minutos',2],['Entre 31 e 60 minutos',1],['Após 60 minutos',0]]),
      pergunta('F2','Você acha difícil não fumar em lugares onde o fumo é proibido?',simNao),
      pergunta('F3','Qual cigarro do dia lhe traz mais satisfação ou seria mais difícil abandonar?',[['O primeiro da manhã',1],['Outros',0]]),
      pergunta('F4','Quantos cigarros você fuma por dia?',[['10 ou menos',0],['11 a 20',1],['21 a 30',2],['31 ou mais',3]]),
      pergunta('F5','Você fuma mais nas primeiras horas após acordar do que no restante do dia?',simNao),
      pergunta('F6','Você fuma mesmo doente a ponto de ficar na cama a maior parte do tempo?',simNao),
    ],
    [
      [0,2,'Dependência muito baixa','Pontuação muito baixa no teste; interpretar com histórico de consumo.','sem_alerta'],
      [3,4,'Dependência baixa','Dependência baixa segundo a versão do protocolo municipal.','sem_alerta'],
      [5,5,'Dependência média','Dependência média; considerar no planejamento compartilhado.','atencao'],
      [6,7,'Dependência elevada','Dependência elevada; exige atenção ao planejamento de cessação.','atencao'],
      [8,10,'Dependência muito elevada','Dependência muito elevada; exige abordagem individualizada.','atencao'],
    ],[
      fonteProtocolo(1,'31','seção 3.1 — Teste de Fagerström'),
      fonteExterna('INCA — Teste de Fagerström','https://www.gov.br/inca/pt-br/assuntos/gestor-e-profissional-de-saude/programa-nacional-de-controle-do-tabagismo/teste-de-fargestrom','Página revisada em abril de 2026'),
    ]);
}
function audit():InstrumentoDefinicao {
  return base('AUDIT — Teste de Identificação de Problemas Relacionados ao Uso de Álcool','AUDIT',
    'Instrumento OMS de rastreamento do consumo de álcool e de suas possíveis consequências; não estabelece diagnóstico isoladamente.',
    'Aplicar considerando os últimos 12 meses, conforme os protocolos municipais. As perguntas 9 e 10 usam pontuações 0, 2 e 4. Para não consumidores, revisar pertinência e registrar respostas coerentes.',
    [
      pergunta('A1','Com que frequência você consome bebidas alcoólicas?',[['Nunca',0],['Mensalmente ou menos',1],['De 2 a 4 vezes por mês',2],['De 2 a 3 vezes por semana',3],['4 ou mais vezes por semana',4]]),
      pergunta('A2','Quantas doses alcoólicas você costuma beber em um dia típico?',[['0 ou 1',0],['2 ou 3',1],['4 ou 5',2],['6 ou 7',3],['8 ou mais',4]]),
      pergunta('A3','Com que frequência você consome seis ou mais doses em uma mesma ocasião?',frequencia),
      pergunta('A4','Nos últimos 12 meses, com que frequência você percebeu que não conseguiria parar de beber depois de começar?',frequencia),
      pergunta('A5','Nos últimos 12 meses, com que frequência você deixou de fazer o esperado por causa do álcool?',frequencia),
      pergunta('A6','Nos últimos 12 meses, com que frequência precisou beber pela manhã após ter bebido bastante no dia anterior?',frequencia),
      pergunta('A7','Nos últimos 12 meses, com que frequência sentiu culpa ou remorso depois de beber?',frequencia),
      pergunta('A8','Nos últimos 12 meses, com que frequência não conseguiu lembrar o ocorrido devido à bebida?',frequencia),
      pergunta('A9','Você causou ferimentos ou prejuízos a si ou a outra pessoa após beber?',[['Não',0],['Sim, mas não nos últimos 12 meses',2],['Sim, nos últimos 12 meses',4]]),
      pergunta('A10','Algum familiar, amigo ou profissional de saúde já se preocupou com seu consumo ou sugeriu parar de beber?',[['Não',0],['Sim, mas não nos últimos 12 meses',2],['Sim, nos últimos 12 meses',4]]),
    ],
    [
      [0,7,'Consumo de baixo risco pela escala','Abaixo do ponto de corte de risco do protocolo; não significa consumo seguro em todas as situações.','sem_alerta'],
      [8,15,'Uso de risco','Indica necessidade de orientação e avaliação contextual.','atencao'],
      [16,19,'Uso nocivo/prejudicial','Indica necessidade de avaliação clínica, aconselhamento e acompanhamento.','atencao'],
      [20,40,'Possível dependência','Rastreamento elevado; avaliação diagnóstica e cuidado compartilhado. Não é diagnóstico automático.','atencao'],
    ],[
      fonteProtocolo(1,'54','Anexo IV — AUDIT'),
      fonteProtocolo(8,'51–52','seção 7.3 — AUDIT completo'),
      fonteExterna('OMS — AUDIT: guidelines for use in primary health care','https://www.who.int/publications/i/item/WHO-MSD-MSB-01.6a','2001'),
    ]);
}
function braden():InstrumentoDefinicao {
  const itens=[
    ['B1','Percepção sensorial',[['Completamente limitada',1],['Muito limitada',2],['Ligeiramente limitada',3],['Nenhuma limitação',4]]],
    ['B2','Umidade',[['Pele constantemente úmida',1],['Pele muito úmida',2],['Pele ocasionalmente úmida',3],['Pele raramente úmida',4]]],
    ['B3','Atividade',[['Acamado',1],['Sentado',2],['Anda ocasionalmente',3],['Anda frequentemente',4]]],
    ['B4','Mobilidade',[['Completamente imobilizado',1],['Muito limitada',2],['Ligeiramente limitada',3],['Nenhuma limitação',4]]],
    ['B5','Nutrição',[['Muito pobre',1],['Provavelmente inadequada',2],['Adequada',3],['Excelente',4]]],
    ['B6','Fricção e cisalhamento',[['Problema',1],['Problema potencial',2],['Nenhum problema',3]]],
  ] as [string,string,Item[]][];
  return base('Escala de Braden — risco de lesão por pressão','Braden',
    'Avaliação estruturada do risco de lesão por pressão a partir de seis domínios; complementar à inspeção da pele e ao julgamento clínico.',
    'Seis domínios; 1–4 pontos nos cinco primeiros e 1–3 em fricção/cisalhamento. Escore 6–23; menor escore implica maior risco. Conferir as descrições completas do Anexo 3 antes da publicação.',
    itens.map(([c,t,o])=>pergunta(c,t,o)),
    [
      [6,9,'Risco altíssimo','Elevado risco de lesão por pressão segundo o protocolo.','atencao'],
      [10,12,'Risco alto','Risco alto de lesão por pressão segundo o protocolo.','atencao'],
      [13,14,'Risco moderado','Risco moderado de lesão por pressão segundo o protocolo.','atencao'],
      [15,18,'Risco leve','Risco leve de lesão por pressão segundo o protocolo.','atencao'],
      [19,23,'Sem risco pela faixa do instrumento','A classificação do escore não dispensa avaliação individual de pele e fatores associados.','sem_alerta'],
    ],[
      fonteProtocolo(6,'41 e 112','seção 4.3 e Anexo 3 — Escala de Braden'),
      fonteExterna('International Guideline — Risk Assessment, 4th edition','https://www.internationalguideline.com/risk','2026','Diretriz contextual; conferir direitos de reprodução e aplicação da Braden conforme versão validada.'),
    ]);
}
function flacc():InstrumentoDefinicao {
  return base('FLACC — avaliação observacional de dor pediátrica','FLACC',
    'Escala observacional de dor para crianças que não conseguem comunicar adequadamente a intensidade da dor.',
    'Observar face, pernas, atividade, choro e consolabilidade. Cada domínio recebe 0–2 pontos; total 0–10. Aplicar à população e situação apropriadas conforme o Protocolo 7.',
    [
      pergunta('F','Face',[['Expressão neutra ou sorriso',0],['Careta ocasional, retraimento ou preocupação',1],['Fronte saliente ou face muito contraída/angustiada',2]]),
      pergunta('L','Pernas',[['Posição normal ou relaxada',0],['Inquietas, tensas, tremores ocasionais',1],['Chutes, tensão ou espasticidade intensas',2]]),
      pergunta('A','Atividade',[['Tranquilo, postura normal, movimento fácil',0],['Inquietude moderada ou tensão/movimento alterado',1],['Corpo arqueado, rígido, tremores ou agitação intensa',2]]),
      pergunta('C','Choro',[['Sem choro, acordado ou dormindo',0],['Gemidos, reclamações ou choramingos ocasionais',1],['Choro ou gritos persistentes',2]]),
      pergunta('C','Consolabilidade',[['Contente e relaxado',0],['Consolado por contato, abraço ou conversa',1],['Difícil de consolar; resiste ao conforto',2]]),
    ],[
      [0,0,'Nenhuma dor observada','Sem sinais comportamentais de dor pela escala.','sem_alerta'],
      [1,3,'Dor leve','Dor leve pela faixa do Protocolo 7.','atencao'],
      [4,5,'Dor moderada','Dor moderada pela faixa do Protocolo 7.','atencao'],
      [6,8,'Dor intensa','Dor intensa pela faixa do Protocolo 7.','atencao'],
      [9,10,'Dor insuportável','Sinais comportamentais de dor muito intensa segundo o protocolo.','atencao'],
    ],[fonteProtocolo(7,'28','Quadro 10.1 — FLACC')]);
}
function vcss():InstrumentoDefinicao {
  const v=(c:string,t:string,options:string[])=>pergunta(c,t,options.map((o,i)=>[o,i] as Item));
  return base('VCSS — Escore de Gravidade Clínica Venosa Revisado','VCSS',
    'Avaliação da gravidade clínica venosa e acompanhamento longitudinal, incluindo sintomas, alterações cutâneas, úlceras e terapia compressiva.',
    'Dez itens com quatro níveis (0–3). O protocolo municipal não estabelece faixas universais de gravidade pelo total. O item terapia compressiva pontua adesão e deve ser interpretado separadamente; NÃO inferir que o escore total isolado sempre representa gravidade crescente.',
    [
      v('V1','Dor ou desconforto venoso',['Nenhuma','Ocasional, sem limitar atividades regulares','Diária, interfere mas não impede atividades','Diária, limita a maioria das atividades']),
      v('V2','Varizes',['Nenhuma','Poucas, dispersas ou agrupadas','Limitadas à perna ou à coxa','Envolvem perna e coxa']),
      v('V3','Edema venoso',['Nenhum','Limitado a pé e tornozelo','Acima do tornozelo, abaixo do joelho','Até o joelho ou acima']),
      v('V4','Pigmentação cutânea',['Ausente ou focal','Limitada à região perimaleolar','Difusa no terço inferior da perna','Acima do terço inferior da perna']),
      v('V5','Inflamação',['Nenhuma','Limitada à região perimaleolar','Difusa no terço inferior da perna','Acima do terço inferior da perna']),
      v('V6','Induração',['Nenhuma','Limitada à região perimaleolar','Difusa no terço inferior da perna','Acima do terço inferior da perna']),
      v('V7','Número de úlceras ativas',['Nenhuma','Uma','Duas','Três ou mais']),
      v('V8','Duração da úlcera ativa mais antiga',['Nenhuma','Menos de 3 meses','3 meses até menos de 1 ano','1 ano ou mais']),
      v('V9','Tamanho da úlcera ativa',['Nenhuma','Menos de 2 cm de diâmetro','De 2 a 6 cm de diâmetro','Mais de 6 cm de diâmetro']),
      v('V10','Uso de terapia compressiva',['Não utilizada','Intermitente','Na maioria dos dias','Adesão total ao uso']),
    ],[
      [0,30,'Escore VCSS registrado','Não há classificação universal por intervalos nesta fonte. Interpretar itens, contexto e evolução entre avaliações.','sem_alerta'],
    ],[
      fonteProtocolo(6,'58','Quadro 6.4 — VCSS Revisado'),
      fonteExterna('Society of Cardiovascular Angiography and Interventions — Guidelines for chronic venous disease','https://pmc.ncbi.nlm.nih.gov/articles/PMC12462076/','2025','Documento contextual: não altera automaticamente pontos do Quadro 6.4.'),
    ]);
}
function dermatite():InstrumentoDefinicao {
  return base('Risco de dermatite associada à incontinência — avaliação da pele','DAI',
    'Quatro fatores para estratificação de risco de alterações cutâneas relacionadas à incontinência, conforme o Quadro 8.1.',
    'REVISÃO CLÍNICA OBRIGATÓRIA ANTES DA PUBLICAÇÃO: a quarta questão no Protocolo 6 apresenta sobreposição entre “zero a um” e “um a dois” fatores. Corrigir a definição com fonte validada sem presumir um corte inexistente.',
    [
      pergunta('D1','Tipo e intensidade do agente irritante',[['Fezes formadas e/ou urina',0],['Fezes moles com ou sem urina',1],['Fezes líquidas com ou sem urina',2]]),
      pergunta('D2','Duração do contato com o agente irritante',[['Troca do absorvente a cada 2 horas ou menos',0],['Troca a cada 4 horas ou menos',1],['Troca a cada 8 horas ou menos',2]]),
      pergunta('D3','Condições da pele perineal',[['Pele clara e intacta',0],['Eritema/dermatite, com ou sem candidíase',1],['Pele desnuda ou erodida, com ou sem dermatite',2]]),
      pergunta('D4','Fatores contribuintes: albumina baixa, antibióticos, alimentação por sonda, C. difficile',[['0–1 fator (texto original sobrepõe a alternativa de 1 ponto; corrigir)',0],['1–2 fatores (sobrepõe a alternativa anterior; corrigir)',1],['3 ou mais fatores',2]]),
    ],[
      [0,2,'Risco baixo','Pontuação baixa conforme Quadro 8.1, após resolver a sobreposição da quarta pergunta.','sem_alerta'],
      [3,5,'Risco moderado','Pontuação moderada conforme Quadro 8.1, após revisão do critério.','atencao'],
      [6,8,'Risco alto','Pontuação alta conforme Quadro 8.1, após revisão do critério.','atencao'],
    ],[fonteProtocolo(6,'74','Quadro 8.1 — fatores de avaliação da pele')]);
}
function ciwa():InstrumentoDefinicao {

  return base('CIWA-Ar — Avaliação da abstinência alcoólica','CIWA-Ar',
    'Escala estruturada para acompanhar sinais e sintomas de abstinência alcoólica; exige avaliação clínica, podendo apoiar decisões de cuidado e encaminhamento.',
    'Conferir e adaptar o instrumento integral validado para o contexto antes da publicação. A versão do Quadro 7.13 do Volume 8 utiliza alternativas abreviadas em alguns itens. Em caso de sinais graves, não usar a pontuação isolada para adiar assistência.',
    [
      pergunta('C1','Náuseas e vômitos',[['Não',0],['Náusea leve sem vômitos',1],['Náusea recorrente com ânsia de vômito',4],['Náusea constante, ânsia e vômitos',7]]),
      pergunta('C2','Tremor com braços estendidos e dedos separados',[['Não',0],['Não visível, mas percebido',1],['Moderado, com braços estendidos',4],['Grave, mesmo com braços estendidos',7]]),
      pergunta('C3','Sudorese',[['Não',0],['Facial',4],['Profusa',7]]),
      pergunta('C4','Alterações táteis: prurido, formigamento ou sensação de insetos',[['Não',0],['Muito leve',1],['Leve',2],['Moderada',3],['Moderada a grave',4],['Grave',5],['Muito grave',6],['Extremamente grave',7]]),
      pergunta('C5','Alterações auditivas',[['Não',0],['Muito leve',1],['Leve',2],['Moderada',3],['Moderada a grave',4],['Grave',5],['Muito grave',6],['Extremamente grave',7]]),
      pergunta('C6','Alterações visuais',[['Não',0],['Muito leves',1],['Leves',2],['Moderadas',3],['Alucinações moderadas',4],['Alucinações graves',5],['Extremamente graves',6],['Contínuas',7]]),
      pergunta('C7','Ansiedade observada',[['Não',0],['Muito leve',1],['Leve',4],['Grave ou estado de pânico',7]]),
      pergunta('C8','Cefaleia ou sensação de pressão na cabeça',[['Não',0],['Muito leve',1],['Leve',2],['Moderada',3],['Moderada a grave',4],['Grave',5],['Muito grave',6],['Extremamente grave',7]]),
      pergunta('C9','Agitação observada',[['Normal',0],['Pouco acima da atividade habitual',1],['Moderada',4],['Constante',7]]),
      pergunta('C10','Orientação no tempo, lugar e pessoa',[['Orientado',0],['Incerto sobre a data',1],['Desorientação temporal de até 2 dias',2],['Desorientação temporal superior a 2 dias',3],['Desorientação no lugar ou pessoa',4]]),
    ],[
      [0,9,'Abstinência leve pela escala','Pontuação baixa; contexto clínico e outros fatores podem indicar risco.','sem_alerta'],
      [10,18,'Abstinência moderada','Requer avaliação clínica e acompanhamento próximo.','atencao'],
      [19,67,'Abstinência grave pela escala','Requer avaliação clínica imediata e conduta conforme o serviço e protocolo.','atencao'],
    ],[
      fonteProtocolo(4,'61–62','Quadro 17.5 — CIWA-Ar'),
      fonteProtocolo(8,'66–68','Quadros 7.13 e 7.14 — CIWA-Ar'),
      fonteExterna('ASAM — Clinical Practice Guideline on Alcohol Withdrawal Management','https://www.asam.org/quality-care/clinical-guidelines/alcohol-withdrawal-management-guideline','2020','Conferir diferenças entre a graduação completa e os descritores abreviados do protocolo municipal.'),
    ]);
}
export const MODELOS_INSTRUMENTOS: readonly ModeloInstrumento[] = [
  {id:'cage',nome:'CAGE',sigla:'CAGE',volumes:[1],aliases:['questionario cage'],criar:modeloCAGE},
  {id:'fagerstrom',nome:'Fagerström',sigla:'FTND',volumes:[1],aliases:['fagerstrom','fargestrom','teste de fagerstrom','teste de fargestrom','teste de dependencia a nicotina de fagerstrom'],criar:fagerstrom},
  {id:'audit',nome:'AUDIT',sigla:'AUDIT',volumes:[1,8],aliases:['teste audit'],criar:audit},
  {id:'braden',nome:'Braden',sigla:'Braden',volumes:[6],aliases:['escala de braden'],aviso:'Conferir licença de reprodução e versão validada.',criar:braden},
  {id:'flacc',nome:'FLACC',sigla:'FLACC',volumes:[7],aliases:['escala flacc'],criar:flacc},
  {id:'vcss',nome:'VCSS revisado',sigla:'VCSS',volumes:[6],aliases:['escore de gravidade clinica venosa revisado'],aviso:'Sem faixas universais; revisar a pontuação do item compressão.',criar:vcss},
  {id:'dermatite_incontinencia',nome:'Risco de dermatite associada à incontinência',sigla:'DAI',volumes:[6],aliases:['risco de dermatite associada a incontinencia','avaliacao de risco de dermatite associada a incontinencia'],aviso:'Há sobreposição de alternativas no Quadro 8.1. Revisar antes de publicar.',criar:dermatite},
  {id:'ciwa_ar',nome:'CIWA-Ar',sigla:'CIWA-Ar',volumes:[4,8],aliases:['escala ciwa ar','ciwa ar'],aviso:'Conferir todos os descritores com o instrumento validado antes de publicar.',criar:ciwa},
];

/** Preserva vínculos editados e detecta modelos antigos sem chave estável pela sigla/título. */
function chave(texto:string):string {
  return normalizar(texto).replace(/[^a-z0-9]/g,'');
}
export function identificarModeloCadastrado(registro: Pick<InstrumentoRegistro,'modeloOrigemId'|'sigla'|'titulo'>): ModeloInstrumentoId | null {
  const marcado = MODELOS_INSTRUMENTOS.find(m => m.id===registro.modeloOrigemId);
  if (marcado) return marcado.id;
  const sigla=chave(registro.sigla||'');
  const titulo=chave(registro.titulo||'');
  return MODELOS_INSTRUMENTOS.find(modelo=>{
    const siglaConfere = sigla.length>0 && chave(modelo.sigla)===sigla;
    const tituloConfere = [modelo.nome,...modelo.aliases].some(alias => chave(alias)===titulo);
    return siglaConfere || tituloConfere;
  })?.id ?? null;
}
export function modelosDisponiveis(registros: InstrumentoRegistro[]): ModeloInstrumento[] {
  const existentes = new Set(registros.map(identificarModeloCadastrado).filter(Boolean));
  return MODELOS_INSTRUMENTOS.filter(modelo=>!existentes.has(modelo.id));
}
/** Gera IDs de itens novos a cada utilização; nunca sobrescreve definições persistidas. */
export function montarModeloInstrumento(id: ModeloInstrumentoId, protocolos: ReferenciaClinica[]):InstrumentoDefinicao {
  const modelo = MODELOS_INSTRUMENTOS.find(m=>m.id===id);
  if(!modelo) throw new Error('Modelo não encontrado.');
  const base = modelo.criar();
  const vinculos = protocolos.filter(ref=>{
    if (ref.volumeProtocolo && modelo.volumes.includes(Number(ref.volumeProtocolo))) return true;
    return modelo.volumes.some(v => new RegExp(`\\b(?:volume|vol\\.?|protocolo)\\s*0?${v}\\b`,'i').test(ref.tituloSubconjunto));
  }).map(ref=>ref.id);
  return {...base, modeloOrigemId:id,protocoloIds:[...new Set(vinculos)]};
}
