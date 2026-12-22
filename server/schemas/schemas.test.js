const { loginSchema } = require('./authSchemas');
const { stagePostBodyUpdateSchema } = require('./contentSchemas');

test('el email del login no distingue mayúsculas ni espacios', () => {
  expect(loginSchema.parse({ email: ' Soles@Batallon11.com ', password: 'x' }).email).toBe(
    'soles@batallon11.com'
  );
});

test('editar una publicación de etapa sin mandar published no la publica', () => {
  expect(stagePostBodyUpdateSchema.parse({ title: 'a' })).toEqual({ title: 'a' });
  expect(stagePostBodyUpdateSchema.parse({ published: 'false' })).toEqual({ published: false });
});
