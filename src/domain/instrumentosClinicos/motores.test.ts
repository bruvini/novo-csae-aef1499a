import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOGO_MOTORES, informacoesMotor } from './motores';

test('registro de motores distingue o único motor já executável dos contratos futuros', () => {
  assert.deepEqual(CATALOGO_MOTORES.filter(m=>m.estado==='disponivel').map(m=>m.id),['questionario_pontuado']);
  assert.deepEqual(CATALOGO_MOTORES.filter(m=>m.estado==='planejado').map(m=>m.id),[
    'formula_numerica','classificador_criterios','tabela_referencia','curva_percentil',
  ]);
  assert.equal(new Set(CATALOGO_MOTORES.map(m=>m.id)).size,CATALOGO_MOTORES.length);
  assert.equal(informacoesMotor('formula_numerica')?.estado,'planejado');
  assert.equal(informacoesMotor('motor_desconhecido'),undefined);
  assert.ok(CATALOGO_MOTORES.every(m=>m.titulo && m.descricao && m.exemplos.length>0));
});
