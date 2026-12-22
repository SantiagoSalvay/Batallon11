const { execFileSync } = require('node:child_process');
const { dependencies } = require('./package.json');

// El runtime de Amplify corre sin require() de módulos ESM; Node 24 local sí lo permite.
// file-type es solo ESM y se carga con import().
it('las dependencias del servidor cargan sin require(esm)', () => {
  const names = Object.keys(dependencies).filter((name) => name !== 'file-type');
  execFileSync(
    process.execPath,
    ['--no-experimental-require-module', '-e', `${JSON.stringify(names)}.forEach((n) => require(n))`],
    { cwd: __dirname, stdio: 'pipe' }
  );
}, 30_000);
