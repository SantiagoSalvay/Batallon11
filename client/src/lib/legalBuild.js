const MARKER = /\[COMPLETAR[^\]]*\]/g;
const LEGAL_FILE = /\/(shared\/legal|src\/legal\/[\w-]+)\.json$/;

/** Plugin de Vite: el build falla si falta un dato legal. `testData` lo reemplaza, solo para probar. */
export function legalData(testData) {
  return {
    name: 'legal-data',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!LEGAL_FILE.test(id) || !code.includes('[COMPLETAR')) return null;
      if (testData) return { code: code.replace(MARKER, 'DATO DE PRUEBA'), map: null };
      const data = JSON.parse(code);
      // Con el registro cerrado no se publica ninguna página que use estos datos.
      if (data.registroAbierto === false) return null;
      const keys = Object.entries(data)
        .filter(([, value]) => JSON.stringify(value).includes('[COMPLETAR'))
        .map(([key]) => key);
      return this.error(`Faltan datos legales en ${id}: ${keys.join(', ')}. Completá los "[COMPLETAR: …]".`);
    },
  };
}
