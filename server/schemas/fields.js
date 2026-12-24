const { z } = require('zod');
const { today } = require('../utils/age');

// Sin caracteres de control: Postgres rechaza el nulo con un 500.
const text = (min, max, error) =>
  z.string(error).trim().min(min, error).max(max, error).regex(/^\P{Cc}*$/u, error);

const digits = (allowed, length, error) =>
  z
    .string(error)
    .regex(allowed, error)
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().regex(length, error));

const personName = (error) => text(1, 80, error);
const phone = (error) => digits(/^[\d\s()+-]+$/, /^\d{10,15}$/, error);

const dni = digits(/^[\d.\s]+$/, /^\d{7,8}$/, 'Ingresá un DNI de 7 u 8 números.');

const BIRTH_DATE_ERROR = 'Ingresá una fecha de nacimiento válida.';

const birthDate = z.iso
  .date({ error: BIRTH_DATE_ERROR, abort: true })
  .refine((date) => date >= '1900-01-01' && date <= today(), BIRTH_DATE_ERROR);

module.exports = { text, digits, personName, phone, dni, birthDate };
