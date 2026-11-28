import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcularLmsCentral, executarMotorAvancado, validarMotorAvancado, type MotorAvancado } from './motoresAvancados';
const resultado=(titulo:string,sinalizacao:'normal'|'alterado'|'atencao'='atencao')=>({titulo,interpretacao:'Caso sintético de teste, não clínico.',sinalizacao,nhbIds:[]});
const classificador:MotorAvancado={versaoEsquema:1,tipoMotor:'classificador_criterios',entradas:[{chave:'a',titulo:'A',tipo:'booleano'},{chave:'b',titulo:'B',tipo:'booleano'}],regras:[
  {id:'alerta',modo:'algum',prioridade:1,condicoes:[{campo:'a',operador:'igual',valor:true},{campo:'b',operador:'igual',valor:true}],resultado:resultado('Alerta')},
  {id:'normal',modo:'todos',prioridade:2,condicoes:[{campo:'a',operador:'igual',valor:false},{campo:'b',operador:'igual',valor:false}],resultado:resultado('Normal','normal')}
]};
const tabela:MotorAvancado={versaoEsquema:1,tipoMotor:'tabela_referencia',entradas:[{chave:'idade',titulo:'Idade',tipo:'numero',unidade:'meses',minimo:0,maximo:215},{chave:'medida',titulo:'Medida',tipo:'numero',unidade:'u',minimo:0,maximo:100}],linhas:[
  {id:'a',condicoes:[{campo:'idade',operador:'menor',valor:12},{campo:'medida',operador:'menor_ou_igual',valor:50}],resultado:resultado('A')},
  {id:'b',condicoes:[{campo:'idade',operador:'maior_ou_igual',valor:12},{campo:'medida',operador:'menor_ou_igual',valor:40}],resultado:resultado('B')}
]};
const curva:MotorAvancado={versaoEsquema:1,tipoMotor:'curva_percentil',indicador:'peso_idade',unidade:'kg',metodo:'lms_central_sem_extrapolacao',referencia:{titulo:'Dados sintéticos — não clínicos',versao:'teste',url:'https://example.org'},linhas:[{sexo:'feminino',idadeDias:100,l:1,m:10,s:0.1},{sexo:'masculino',idadeDias:100,l:0,m:12,s:0.1}]};
test('critérios: AND/OR, ausência e prioridade sem coerção de tipos',()=>{
  assert.deepEqual(validarMotorAvancado(classificador),[]);
  for(const [a,b] of [[true,false],[false,true],[true,true],[false,false]]){
    const r=executarMotorAvancado(classificador,{a,b}); assert.equal(r.estado,'classificado');
    if(r.estado==='classificado')assert.equal(r.regraId,a||b?'alerta':'normal');
  }
  assert.equal(executarMotorAvancado(classificador,{a:false}).estado,'entrada_invalida');
  assert.equal(executarMotorAvancado(classificador,{a:'false',b:false}).estado,'entrada_invalida');
  const c=structuredClone(classificador);c.regras[1].prioridade=1;
  assert.equal(executarMotorAvancado(c,{a:false,b:false}).estado,'configuracao_invalida');
});
test('tabela: fronteira inclusiva, lacuna e sobreposição sem classificação',()=>{
  assert.deepEqual(validarMotorAvancado(tabela),[]);
  const a=executarMotorAvancado(tabela,{idade:11,medida:50});assert.equal(a.estado,'classificado');
  const b=executarMotorAvancado(tabela,{idade:12,medida:40});assert.equal(b.estado,'classificado');
  if(b.estado==='classificado')assert.equal(b.regraId,'b');
  assert.equal(executarMotorAvancado(tabela,{idade:12,medida:41}).estado,'sem_classificacao');
  const c=structuredClone(tabela);c.linhas.push({...c.linhas[0],id:'c'});
  assert.equal(executarMotorAvancado(c,{idade:11,medida:50}).estado,'sem_classificacao');
  assert.equal(executarMotorAvancado(tabela,{idade:-1,medida:50}).estado,'entrada_invalida');
});
test('LMS: mediana, L zero, domínio limitado, seleção exata e dados sintéticos',()=>{
  assert.equal(calcularLmsCentral(10,1,10,0.1),0);
  assert.ok(Math.abs(calcularLmsCentral(12,1,10,0.1)!-2)<1e-12);
  assert.ok(Math.abs(calcularLmsCentral(12*Math.exp(0.1),0,12,0.1)!-1)<1e-12);
  assert.equal(calcularLmsCentral(20,1,10,0.1),null);
  assert.equal(calcularLmsCentral(10,1,10,0),null);
  const r=executarMotorAvancado(curva,{sexo:'feminino',idadeDias:100,medida:10});
  assert.equal(r.estado,'calculado');if(r.estado==='calculado'){assert.equal(r.escoreZ,0);assert.equal(r.percentil,50);}
  const p=executarMotorAvancado(curva,{sexo:'feminino',idadeDias:100,medida:11});
  if(p.estado==='calculado')assert.ok(Math.abs(p.percentil-84.13447)<0.001);else assert.fail('resultado esperado');
  assert.equal(executarMotorAvancado(curva,{sexo:'feminino',idadeDias:101,medida:10}).estado,'sem_classificacao');
  assert.equal(executarMotorAvancado(curva,{sexo:'feminino',idadeDias:100,medida:20}).estado,'sem_classificacao');
  const c=structuredClone(curva);c.linhas.push(c.linhas[0]);assert.equal(executarMotorAvancado(c,{}).estado,'configuracao_invalida');
});
test('rejeita campos arbitrários, valores não finitos e condições incompatíveis',()=>{
  assert.ok(validarMotorAvancado({...classificador,script:'alert(1)'}).length);
  const c=structuredClone(tabela);c.linhas[0].condicoes[0].valor=Infinity;assert.ok(validarMotorAvancado(c).length);
  const d=structuredClone(classificador);d.regras[0].condicoes[0].operador='maior';assert.ok(validarMotorAvancado(d).length);
});
