const { z } = require('zod');
const { isStrongPassword } = require('../lib/syncUsers');
const { today, ageOf } = require('../utils/age');

const loginSchema = z.object({
  // El teclado del celular suele poner mayúscula inicial.
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(256),
  totpCode: z.string().regex(/^[0-9]{6}$/).optional(),
  turnstileToken: z.string().max(4000).optional(),
});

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

const guardianFields = {
  guardianName: personName('Ingresá el nombre del adulto responsable (hasta 80 caracteres).'),
  guardianPhone: phone('Ingresá el celular del adulto responsable con código de área (10 a 15 números).'),
};

const PASSWORD_ERROR = 'Usá una contraseña de 12 a 256 caracteres que no sea fácil de adivinar.';
const BIRTH_DATE_ERROR = 'Ingresá una fecha de nacimiento válida.';

const registerSchema = z
  .object({
    firstName: personName('Ingresá tu nombre (hasta 80 caracteres).'),
    lastName: personName('Ingresá tu apellido (hasta 80 caracteres).'),
    dni: digits(/^[\d.\s]+$/, /^\d{7,8}$/, 'Ingresá un DNI de 7 u 8 números.'),
    birthDate: z.iso
      .date({ error: BIRTH_DATE_ERROR, abort: true })
      .refine((date) => date >= '1900-01-01' && date <= today(), BIRTH_DATE_ERROR),
    address: text(5, 200, 'Ingresá tu dirección (entre 5 y 200 caracteres).'),
    phone: phone('Ingresá tu celular con código de área (10 a 15 números).'),
    email: z
      .string('Ingresá un email válido.')
      .trim()
      .toLowerCase()
      .email({ error: 'Ingresá un email válido.', abort: true })
      .max(255, 'El email es demasiado largo.')
      .refine((email) => !email.endsWith('@batallon11.com'), 'Usá tu email personal.'),
    password: z
      .string(PASSWORD_ERROR)
      .max(256, { error: PASSWORD_ERROR, abort: true })
      .refine(isStrongPassword, PASSWORD_ERROR),
    passwordConfirm: z.string('Repetí la contraseña.'),
    // Se validan abajo y solo si es menor: a un adulto no se le rechaza por esto.
    guardianName: z.any().optional(),
    guardianPhone: z.any().optional(),
    acceptTerms: z.literal(true, 'Para registrarte hace falta aceptar los términos y condiciones.'),
    consent: z.literal(true, 'Para registrarte hace falta aceptar el uso de los datos.'),
    photoConsent: z.boolean('La autorización de fotos no es válida.').default(false),
  })
  .transform(({ passwordConfirm, acceptTerms: _terms, consent: _consent, ...data }, ctx) => {
    if (passwordConfirm !== data.password) {
      ctx.addIssue({
        code: 'custom',
        path: ['passwordConfirm'],
        message: 'Las contraseñas no coinciden.',
      });
    }
    const isMinor = ageOf(data.birthDate) < 18;
    for (const [field, schema] of Object.entries(guardianFields)) {
      const parsed = isMinor ? schema.safeParse(data[field]) : { success: true, data: null };
      if (parsed.success) data[field] = parsed.data;
      else ctx.addIssue({ code: 'custom', path: [field], message: parsed.error.issues[0].message });
    }
    return data;
  });

module.exports = { loginSchema, registerSchema };
