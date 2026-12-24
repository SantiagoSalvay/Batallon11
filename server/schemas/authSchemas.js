const { z } = require('zod');
const { isStrongPassword } = require('../lib/syncUsers');
const { ageOf, today } = require('../utils/age');
const { text, personName, phone, dni, birthDate } = require('./fields');

const loginSchema = z.object({
  // El teclado del celular suele poner mayúscula inicial.
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(256),
  totpCode: z.string().regex(/^[0-9]{6}$/).optional(),
  turnstileToken: z.string().max(4000).optional(),
});

const personFields = {
  firstName: personName('Ingresá tu nombre (hasta 80 caracteres).'),
  lastName: personName('Ingresá tu apellido (hasta 80 caracteres).'),
  dni,
  // Una fecha futura ya tiene su propio mensaje.
  birthDate: birthDate.refine(
    (date) => date > today() || ageOf(date) >= 18,
    'Para crear la cuenta tenés que tener 18 años o más.'
  ),
  address: text(5, 200, 'Ingresá tu dirección (entre 5 y 200 caracteres).'),
  phone: phone('Ingresá tu celular con código de área (10 a 15 números).'),
};
const consentFields = {
  acceptTerms: z.literal(true, 'Para registrarte hace falta aceptar los términos y condiciones.'),
  consent: z.literal(true, 'Para registrarte hace falta aceptar el uso de los datos.'),
};

const PASSWORD_ERROR = 'Usá una contraseña de 12 a 256 caracteres que no sea fácil de adivinar.';
const registerSchema = z
  .object({
    ...personFields,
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
    ...consentFields,
  })
  .transform(({ passwordConfirm, acceptTerms: _terms, consent: _consent, ...data }, ctx) => {
    if (passwordConfirm !== data.password) {
      ctx.addIssue({
        code: 'custom',
        path: ['passwordConfirm'],
        message: 'Las contraseñas no coinciden.',
      });
    }
    return data;
  });

/** Sin email ni contraseña: el email sale de la cookie que se creó al volver de Google. */
const googleRegisterSchema = z
  .object({ ...personFields, ...consentFields })
  .transform(({ acceptTerms: _terms, consent: _consent, ...data }) => data);

const googleStartSchema = z.object({ intent: z.enum(['login', 'link']) });

module.exports = { loginSchema, registerSchema, googleRegisterSchema, googleStartSchema };
