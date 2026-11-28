import type {ConfiguracaoFormulaClinica,TermoFormula,EixoTabelaFormula,CampoDeEntradaClinica,FaixaReferenciaFormula,CondicaoOpcoesFormula} from './motores';
import {matrizesHeartsParaModelo,coeficientesPreventParaModelo} from './riscoCardiovascular';
const n=(chave:string,titulo:string,minimo:number,maximo:number,unidade='',inteiro=false):CampoDeEntradaClinica=>({chave,titulo,minimo,maximo,unidade,tipo:inteiro?'inteiro':'numero',obrigatorio:true});
const o=(chave:string,titulo:string,opcoes:{valor:string;titulo:string}[]):CampoDeEntradaClinica=>({chave,titulo,tipo:'opcao',obrigatorio:true,opcoes});
const yn=(chave:string,titulo:string,incerto=false)=>o(chave,titulo,[{valor:'sim',titulo:'Sim'},{valor:'nao',titulo:'Não'},...(incerto?[{valor:'incerto',titulo:'Não avaliado / incerto'}]:[])]);
const sexo=o('sexo','Sexo usado na equação',[{valor:'m',titulo:'Masculino'},{valor:'f',titulo:'Feminino'}]);
const elegivel=yn('elegivel','Confirma prevenção primária e ausência de condições de exclusão?');
const c=(valor:number):TermoFormula=>({tipo:'constante',valor});
const v=(chave:string):TermoFormula=>({tipo:'entrada_numerica',chave});
const op=(operador:Extract<TermoFormula,{tipo:'operacao'}>['operador'],...termos:TermoFormula[]):TermoFormula=>({tipo:'operacao',operador,termos});
const mapped=(chave:string,values:Record<string,number|null>):TermoFormula=>({tipo:'valor_opcao',chave,valores:Object.entries(values).map(([opcao,valor])=>({opcao,valor}))});
const bool=(chave:string)=>mapped(chave,{sim:1,nao:0});
const cat=(campo:string,...opcoes:string[]):EixoTabelaFormula=>({tipo:'opcao',campo,opcoes});
const num=(entrada:TermoFormula,limites:number[],decrescente=false):EixoTabelaFormula=>({tipo:'numero',entrada,limites,decrescente});
const tabela=(eixos:EixoTabelaFormula[],valores:number[]):TermoFormula=>({tipo:'tabela_multidimensional',eixos,valores});
const cond=(campo:string,...valores:string[]):CondicaoOpcoesFormula=>({campo,valores});
const soma=(termos:TermoFormula[]):TermoFormula=>termos.length<=4?op('somar',...termos):op('somar',soma(termos.slice(0,3)),soma(termos.slice(3)));
const faixa=(id:string,chaveSaida:string,titulo:string,interpretacao:string,nhbIds:string[],minimo?:number,maximo?:number,sinalizacao:'normal'|'atencao'|'alterado'='atencao'):FaixaReferenciaFormula=>({id,chaveSaida,titulo,interpretacao,nhbIds,minimo,maximo,sinalizacao});
const saida=(chave:string,titulo:string,expressao:TermoFormula,unidade=''):ConfiguracaoFormulaClinica['saidas'][number]=>({chave,titulo,formato:'numero',expressao,unidade});
export function heartsNativo(nhb:string[]):ConfiguracaoFormulaClinica{
 const [semDM,comDM,semLab]=matrizesHeartsParaModelo();
 const eixos=[num(v('idade'),[45,50,55,60,65,70],true),num(v('pas'),[120,140,160,180],true),cat('sexo','m','f'),cat('tabaco','nao','sim')];
 const faixas=(chave:string)=>[[0,5,'Baixo'],[5,10,'Moderado'],[10,20,'Alto'],[20,30,'Muito alto'],[30,101,'≥30%']].map(([min,max,t],i)=>faixa(chave+'_'+i,chave,String(t),'Risco estimado de IAM, AVC ou morte cardiovascular em dez anos pela tabela OMS 2019 para América Latina Tropical. Não equivale a prescrição ou meta terapêutica individual.',i===0?[]:nhb,Number(min),Number(max),i===0?'normal':'atencao'));
 return {versaoEsquema:1,entradas:[elegivel,n('idade','Idade completa',40,74,'anos',true),sexo,n('pas','Pressão arterial sistólica',90,200,'mmHg'),yn('tabaco','Tabagismo atual'),yn('diabetes','Diabetes conhecido'),o('metodo','Método',[{valor:'laboratorial',titulo:'Com laboratório'},{valor:'nao_laboratorial',titulo:'Sem laboratório'}]),{...n('ct','Colesterol total',50,500,'mg/dL'),quando:cond('metodo','laboratorial')},{...n('imc','IMC',15,60,'kg/m²'),quando:cond('metodo','nao_laboratorial')}],
 parametros:[{chave:'conversao_ct',titulo:'Conversão CT mg/dL para mmol/L (divisor)',valor:38.67,unidade:'mg/dL por mmol/L'}],
 restricoes:[{tipo:'opcao_igual',campo:'elegivel',valor:'sim',mensagem:'Fora da população indicada para estimar risco em prevenção primária.'},{tipo:'implica',se:{campo:'metodo',operador:'igual',valor:'nao_laboratorial'},exigir:{campo:'diabetes',operador:'igual',valor:'nao'},mensagem:'Não aplicar tabela sem laboratório em diabetes conhecida; preferir avaliação laboratorial.'}],
 saidas:[{...saida('risco_lab','Risco cardiovascular em 10 anos — laboratorial',tabela([cat('diabetes','nao','sim'),...eixos,num(op('dividir',v('ct'),{tipo:'parametro_numerico',chave:'conversao_ct'}),[4,5,6,7])],[...semDM,...comDM]),'%'),minimo:0,maximo:100,quando:cond('metodo','laboratorial')},{...saida('risco_sem_lab','Risco cardiovascular em 10 anos — sem laboratório',tabela([...eixos,num(v('imc'),[20,25,30,35])],semLab),'%'),minimo:0,maximo:100,quando:cond('metodo','nao_laboratorial')}],
 interpretacoes:[...faixas('risco_lab'),...faixas('risco_sem_lab')]};
}
export function preventNativo(nhb:string[]):ConfiguracaoFormulaClinica{
 const b=coeficientesPreventParaModelo();
 const a=op('dividir',op('subtrair',v('idade'),c(55)),c(10));
 const col=op('subtrair',op('multiplicar',op('subtrair',v('ct'),v('hdl')),c(.02586)),c(3.5));
 const h=op('dividir',op('subtrair',op('multiplicar',v('hdl'),c(.02586)),c(1.3)),c(.3));
 const p=op('dividir',op('subtrair',op('minimo',v('pas'),c(110)),c(110)),c(20));
 const q=op('dividir',op('subtrair',op('maximo',v('pas'),c(110)),c(130)),c(20));
 const d=bool('diabetes'),s=bool('tabaco'),g=op('dividir',op('subtrair',op('minimo',v('tfge'),c(60)),c(60)),c(-15)),j=op('dividir',op('subtrair',op('maximo',v('tfge'),c(60)),c(90)),c(-15)),t=bool('antihtn'),l=bool('statin');
 const termos=[c(1),a,col,h,p,q,d,s,g,j,t,l,op('multiplicar',t,q),op('multiplicar',l,col),op('multiplicar',a,col),op('multiplicar',a,h),op('multiplicar',a,q),op('multiplicar',a,d),op('multiplicar',a,s),op('multiplicar',a,g)];
 const titulos=['Intercepto','Idade','Não-HDL','HDL','PAS abaixo de 110','PAS acima de 110','Diabetes','Tabagismo','TFGe abaixo de 60','TFGe acima de 60','Anti-hipertensivo','Estatina','Tratamento × PAS','Estatina × não-HDL','Idade × não-HDL','Idade × HDL','Idade × PAS','Idade × diabetes','Idade × tabagismo','Idade × TFGe'];
 const regressao=(desfecho:'cvd'|'ascvd'):TermoFormula=>({tipo:'regressao_logistica',termos:termos.map((valor,i)=>({titulo:titulos[i],valor,coeficiente:mapped('sexo',{f:b.f[desfecho][i],m:b.m[desfecho][i]})}))});
 return {versaoEsquema:1,entradas:[elegivel,n('idade','Idade completa',30,79,'anos',true),sexo,n('ct','Colesterol total',130,320,'mg/dL'),n('hdl','HDL',20,100,'mg/dL'),n('pas','Pressão arterial sistólica',90,200,'mmHg'),n('tfge','TFGe indexada',15,140,'mL/min/1,73 m²'),yn('diabetes','Diabetes'),yn('tabaco','Tabagismo atual'),yn('antihtn','Em uso de anti-hipertensivo'),yn('statin','Em uso de estatina')],parametros:[],restricoes:[{tipo:'opcao_igual',campo:'elegivel',valor:'sim',mensagem:'Fora da população indicada para PREVENT.'}],saidas:[{...saida('cvd','PREVENT-CVD — DCV total em 10 anos',regressao('cvd'),'%'),minimo:0,maximo:100},{...saida('ascvd','PREVENT-ASCVD — risco aterosclerótico em 10 anos',regressao('ascvd'),'%'),minimo:0,maximo:100}],interpretacoes:[
 faixa('cvd_contexto','cvd','Risco de DCV total','Estimativa PREVENT base, derivada nos EUA. Não aplicar automaticamente os limiares de ASCVD a este desfecho.',[],0,101,'normal'),
 ...[[0,3,'Baixo'],[3,5,'Limítrofe'],[5,10,'Intermediário'],[10,101,'Alto']].map(([min,max,t],i)=>faixa('ascvd_'+i,'ascvd',String(t),'Estimativa PREVENT-ASCVD em dez anos. Modelo dos EUA, sem validação de calibração brasileira neste portal; conferir diretriz, população e contexto.',i===0?[]:nhb,Number(min),Number(max),i===0?'normal':'atencao'))]};
}
export function framinghamNativo(nhb:string[]):ConfiguracaoFormulaClinica{
 const semAlto=cond('alto','nao');
 const fatores=['tabaco','has','obesidade','sedentarismo','familia'];
 const conhecido={...semAlto,tambem:[...fatores,'tratada'].map(campo=>({campo,valores:['sim','nao']}))};
 const pontos=tabela([cat('sexo','m','f'),num(v('idade'),[35,40,45,50,55,60,65,70,75])],[-9,-4,0,3,6,8,10,11,12,13,-7,-3,0,3,6,8,10,12,14,16]);
 const idadeDec=num(v('idade'),[40,50,60,70]);
 const col=tabela([cat('sexo','m','f'),num(v('ct'),[160,200,240,280]),idadeDec],[0,0,0,0,0,4,3,2,1,0,7,5,3,1,0,9,6,4,2,1,11,8,5,3,1,0,0,0,0,0,4,3,2,1,1,8,6,4,2,1,11,8,5,3,2,13,10,7,4,2]);
 const tab=tabela([cat('sexo','m','f'),cat('tabaco','nao','sim'),idadeDec],[0,0,0,0,0,8,5,3,1,1,0,0,0,0,0,9,7,4,2,1]);
 const hdl=tabela([num(v('hdl'),[40,50,60])],[2,1,0,-1]);
 const pas=tabela([cat('sexo','m','f'),cat('tratada','nao','sim'),num(v('pas'),[120,130,140,160])],[0,0,1,1,2,0,1,2,2,3,0,1,2,3,4,0,3,4,5,6]);
 const expr=soma([pontos,col,tab,hdl,pas]);
 const contagem=soma([...fatores.map(k=>mapped(k,{sim:1,nao:0,incerto:null})),mapped('sexo',{m:1,f:0}),tabela([num(v('idade'),[66])],[0,1])]);
 const risk=(chave:string,min:number,values:number[],max:number)=>{
  const descricao='Risco histórico de IAM/morte coronariana em 10 anos — ATP III; não é risco global de AVC/DCV e não determina prescrição.';
  const r=[faixa(chave+'_abaixo',chave,'Baixo — <1%',descricao,[],undefined,min,'normal')];
  for(let i=0;i<values.length;i++){const val=values[i],label=val<10?'Baixo':val<=20?'Intermediário':'Alto';r.push(faixa(chave+'_'+i,chave,label+' — '+val+'%',descricao,val<10?[]:nhb,min+i,min+i+1,val<10?'normal':'atencao'));}
  r.push(faixa(chave+'_acima',chave,'Alto — ≥30%',descricao,nhb,max,undefined));return r;
 };
 return {versaoEsquema:1,entradas:[yn('alto','Algum fator de alto risco do Quadro 2? (AVC/AIT, IAM, lesão de órgão-alvo, doença arterial periférica, aneurisma de aorta abdominal, estenose carotídea sintomática ou diabetes)',true),...[n('idade','Idade completa',20,79,'anos',true),sexo,yn('tabaco','Tabagismo atual',true),yn('has','Hipertensão arterial',true),yn('obesidade','Obesidade',true),yn('sedentarismo','Sedentarismo',true),yn('familia','História familiar de evento precoce (homem <55, mulher <65 anos)',true),n('ct','Colesterol total',50,800,'mg/dL'),n('hdl','HDL',5,200,'mg/dL'),n('pas','Pressão arterial sistólica',50,300,'mmHg'),yn('tratada','PAS sob tratamento anti-hipertensivo?',true)].map(x=>({...x,quando:semAlto}))],parametros:[],restricoes:[{tipo:'numero_maior_igual',maior:'ct',menor:'hdl',mensagem:'O HDL não pode exceder o colesterol total.'}],
 avisosCondicionais:[{quando:cond('alto','sim'),mensagem:'Alto risco pelo fluxo municipal histórico. Não emitir percentual pelo escore; avaliar conforme diretriz atual.'},{quando:cond('alto','incerto'),mensagem:'Fatores de alto risco não avaliados. Não calcular antes de concluir a avaliação.'}],
 saidas:[{...saida('fatores','Fatores de risco baixo/intermediário do Quadro 2',contagem),quando:conhecido,mensagemNaoAplicavel:'Contagem não aplicável: alto risco identificado ou fatores insuficientemente avaliados.'},...['m','f'].map(sexo=>({...saida('pontos_'+sexo,'Pontos ATP III — '+(sexo==='m'?'masculino':'feminino'),expr),quando:{...conhecido,tambem:[...conhecido.tambem,{campo:'sexo',valores:[sexo]}]},quandoMinimo:{chave:'fatores',valor:2}}))],
 interpretacoes:[faixa('fatores_zero','fatores','Sem fator informado — revisão necessária','O fluxo não explicita zero fatores; não atribuir risco baixo automaticamente.',nhb,0,1),faixa('fatores_um','fatores','Baixo pelo fluxo municipal histórico','Um fator baixo/intermediário sem fator alto: não equivale a percentual contemporâneo.',[],1,2,'normal'),faixa('fatores_dois','fatores','Aplicar escore histórico ATP III','Dois ou mais fatores; consultar o resultado de pontos e faixa de risco coronariano.',[],2,8,'normal'),...risk('pontos_m',0,[1,1,1,1,1,2,2,3,4,5,6,8,10,12,16,20,25],17),...risk('pontos_f',9,[1,1,1,1,2,2,3,4,5,6,8,11,14,17,22,27],25)]};
}
