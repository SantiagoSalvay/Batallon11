import { describe, expect, it, test } from 'vitest';
import {
  emergencyFromForm,
  emergencyToForm,
  familyErrorMessage,
  healthFromForm,
  healthToForm,
  nextStep,
  stagePreview,
  validateChild,
  validateHealth,
} from './family.js';

const TODAY = '2026-06-15';
const child = {
  firstName: 'Lola',
  lastName: 'Prueba',
  dni: '50.123.456',
  birthDate: '2017-06-15',
  relationship: 'MADRE',
  ...emergencyToForm(null),
};
const answered = (answer) => ({
  ...healthToForm(null),
  'health.allergies.answer': answer,
  'health.conditions.answer': 'NO',
  'health.medication.answer': 'NO',
  'health.diet.answer': 'NO',
  consent: true,
});

test.each([
  ['2018-06-16', 7, undefined],
  ['2018-06-15', 8, 'horneros-pichones'],
  ['2016-06-16', 9, 'horneros-pichones'],
  ['2016-06-15', 10, 'caminantes-chispistas'],
  ['1980-01-01', 46, 'baqueanos'],
])('quien nació el %s tiene %i y va a %s', (birthDate, age, slug) => {
  const preview = stagePreview(birthDate, TODAY);
  expect(preview.age).toBe(age);
  expect(preview.stage?.slug).toBe(slug);
});

it('sin una fecha válida no adelanta la etapa', () => {
  expect(stagePreview('', TODAY)).toBeNull();
  expect(stagePreview('2026-06-16', TODAY)).toBeNull();
});

describe('validateChild', () => {
  it('el contacto de emergencia es opcional, pero va completo', () => {
    expect(validateChild(child, TODAY)).toEqual({});
    expect(emergencyFromForm(child)).toBeNull();
    const errors = validateChild({ ...child, 'emergency.name': 'Abuela Inventada' }, TODAY);
    expect(Object.keys(errors)).toEqual(['emergency.relationship', 'emergency.phone']);
  });

  it('pide el vínculo', () => {
    expect(Object.keys(validateChild({ ...child, relationship: '' }, TODAY))).toEqual(['relationship']);
  });
});

describe('ficha de salud', () => {
  it('sin responder no se puede guardar, ni se supone "No tiene"', () => {
    expect(healthFromForm(healthToForm(null)).allergies.answer).toBe('');
    expect(Object.keys(validateHealth(healthToForm(null)))).toEqual([
      'health.allergies.answer',
      'health.conditions.answer',
      'health.medication.answer',
      'health.diet.answer',
      'consent',
    ]);
  });

  it('"Sí" exige el detalle; las otras respuestas lo descartan', () => {
    expect(Object.keys(validateHealth(answered('YES')))).toEqual(['health.allergies.detail']);
    expect(validateHealth(answered('TALK'))).toEqual({});
    const changed = { ...answered('NO'), 'health.allergies.detail': 'maní' };
    expect(healthFromForm(changed).allergies).toEqual({ answer: 'NO', detail: '' });
  });

  it('al corregir, el consentimiento se vuelve a pedir', () => {
    const saved = healthFromForm(answered('TALK'));
    expect(healthToForm(saved)['health.allergies.answer']).toBe('TALK');
    expect(Object.keys(validateHealth(healthToForm(saved)))).toEqual(['consent']);
  });
});

it('sin conexión avisa que lo escrito sigue ahí', () => {
  expect(familyErrorMessage({})).toContain('sigue acá');
  expect(familyErrorMessage({ response: { status: 409, data: { message: 'Tope' } } })).toBe('Tope');
  expect(familyErrorMessage({ response: { status: 503, data: { message: 'Muchas fotos' } } })).toBe('Muchas fotos');
  expect(familyErrorMessage({ response: { status: 500, data: { message: 'interno' } } })).not.toContain('interno');
});

test.each([
  [{ needsData: true, canAdd: false }, [], 'account'],
  [{ canAdd: false }, [], 'identity'],
  [{ canAdd: false }, [{}], 'identity'],
  [{ canAdd: true }, [], 'child'],
  [{ canAdd: true }, [{}], null],
  [{ canEnroll: false, canAdd: false }, [], null],
])('con %o y %o, el paso que falta es %s', (account, members, step) => {
  expect(nextStep({ account: { canEnroll: true, ...account }, members })).toBe(step);
});
