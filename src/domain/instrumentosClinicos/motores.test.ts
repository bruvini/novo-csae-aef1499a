import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOGO_MOTORES, informacoesMotor } from './motores';

test('registro de motores distingue questionário e fórmula dos contratos futuros', () => {
  assert.deepEqual(CATALOGO_MOTORES.filter(m=>m.estado==='disponivel').map(m=>m.id),['questionario_pontuado','formula_numerica','classificador_criterios','tabela_referencia']);
  assert.deepEqual(CATALOGO_MOTORES.filter(m=>m.estado==='planejado').map(m=>m.id),[
    'curva_percentil',
  ]);
  assert.equal(new Set(CATALOGO_MOTORES.map(m=>m.id)).size,CATALOGO_MOTORES.length);
  assert.equal(informacoesMotor('formula_numerica')?.estado,'disponivel');
  assert.equal(informacoesMotor('motor_desconhecido'),undefined);
  assert.ok(CATALOGO_MOTORES.every(m=>m.titulo && m.descricao && m.exemplos.length>0));
});
