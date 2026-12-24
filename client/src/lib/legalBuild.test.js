// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'vite';
import { legalData } from './legalBuild.js';

let root;
const write = (file, data) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), typeof data === 'string' ? data : JSON.stringify(data));
};
const run = async (testData = false) => {
  const { output } = await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [legalData(testData)],
    build: { write: false, rollupOptions: { input: path.join(root, 'main.js') } },
  });
  return output[0].code;
};

beforeAll(() => {
  root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'b11-legal-')));
  write('main.js', "import a from './shared/legal.json'; import b from './src/legal/x.json'; console.log(a, b);");
});
afterAll(() => fs.rmSync(root, { recursive: true }));

describe('build con datos legales', () => {
  it('falla y nombra las claves que faltan', async () => {
    write('shared/legal.json', { version: '2026-01-01', cuit: '[COMPLETAR: CUIT]', domicilio: '[COMPLETAR: calle]' });
    write('src/legal/x.json', { title: 'Hola' });
    await expect(run()).rejects.toThrow(/cuit, domicilio/);
    const code = await run(true);
    expect(code).toContain('DATO DE PRUEBA');
    expect(code).not.toContain('[COMPLETAR');
  });

  it('también falla si el marcador quedó dentro de un texto', async () => {
    write('shared/legal.json', { cuit: 'no tiene' });
    write('src/legal/x.json', { sections: [{ blocks: ['Son [COMPLETAR: días] días.'] }] });
    await expect(run()).rejects.toThrow(/sections/);
  });

  it('con el registro cerrado, los datos pueden faltar', async () => {
    write('shared/legal.json', { registroAbierto: false, cuit: '[COMPLETAR: CUIT]' });
    write('src/legal/x.json', { title: 'Hola' });
    await expect(run()).resolves.toContain('Hola');
    expect(await run(true)).toMatch(/registroAbierto"?:\s*(true|!0)/);
    write('shared/legal.json', { registroAbierto: true, cuit: '[COMPLETAR: CUIT]' });
    await expect(run()).rejects.toThrow(/cuit/);
    write('shared/legal.json', { cuit: 'no tiene' });
  });

  it('pasa con todo completo', async () => {
    write('src/legal/x.json', { title: 'Hola' });
    expect(await run()).toContain('no tiene');
  });
});
