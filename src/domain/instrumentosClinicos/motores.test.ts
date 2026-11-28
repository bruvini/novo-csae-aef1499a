import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOGO_MOTORES, informacoesMotor } from './motores';

test('registro contém os cinco motores administrativos disponíveis', () => {
  assert.deepEqual(CATALOGO_MOTORES.filter(m=>m.estado==='disponivel').map(m=>m.id),['questionario_pontuado','formula_numerica','classificador_criterios','tabela_referencia','curva_percentil']);
  assert.ok(CATALOGO_MOTORES.every(m=>m.estado==='disponivel'));
  assert.equal(new Set(CATALOGO_MOTORES.map(m=>m.id)).size,CATALOGO_MOTORES.length);
  assert.equal(informacoesMotor('formula_numerica')?.estado,'disponivel');
  assert.equal(informacoesMotor('motor_desconhecido'),undefined);
  assert.ok(CATALOGO_MOTORES.every(m=>m.titulo && m.descricao && m.exemplos.length>0));
});
