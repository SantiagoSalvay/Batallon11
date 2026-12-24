const WEAK_VALUES = new Set([
  'changeme',
  'secret',
  'password',
  'jwt_secret',
  'test',
  '1234',
  '12345678',
  'admin',
  'qwerty',
]);

function validateEnv() {
  const isProd = process.env.NODE_ENV === 'production';
  // Amplify inyecta la conexión a la base (token IAM + TLS) y la URL del sitio.
  const onAmplify = Boolean(process.env.AMPLIFY_DATABASE_HOST);
  const errors = [];
  const warnings = [];

  const push = (msg, critical = isProd) => {
    (critical ? errors : warnings).push(msg);
  };

  const jwtSecret = process.env.JWT_SECRET;
  const cookieSecret = process.env.COOKIE_SIGNING_SECRET;
  const totpKey = process.env.TOTP_ENCRYPTION_KEY;

  if (!jwtSecret) {
    push('JWT_SECRET no está definido.');
  } else if (jwtSecret.length < 32) {
    push('JWT_SECRET debe tener al menos 32 caracteres.');
  } else if (WEAK_VALUES.has(jwtSecret.toLowerCase())) {
    push('JWT_SECRET tiene un valor demasiado débil.');
  }

  if (!totpKey) {
    push('TOTP_ENCRYPTION_KEY no está definido.');
  } else if (totpKey.length < 32) {
    push('TOTP_ENCRYPTION_KEY debe tener al menos 32 caracteres.');
  } else if (WEAK_VALUES.has(totpKey.toLowerCase())) {
    push('TOTP_ENCRYPTION_KEY tiene un valor demasiado débil.');
  } else if (jwtSecret && totpKey === jwtSecret) {
    push('TOTP_ENCRYPTION_KEY no debe coincidir con JWT_SECRET (dominios de seguridad distintos).');
  }

  if (Boolean(process.env.GOOGLE_CLIENT_ID?.trim()) !== Boolean(process.env.GOOGLE_CLIENT_SECRET?.trim())) {
    warnings.push('Falta GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET: el ingreso con Google queda apagado.');
  }

  const sheetVars = ['GOOGLE_SHEET_ID', 'GOOGLE_SHEETS_EMAIL', 'GOOGLE_SHEETS_KEY'];
  const missingSheet = sheetVars.filter((name) => !process.env[name]?.trim());
  if (missingSheet.length > 0 && missingSheet.length < sheetVars.length) {
    warnings.push(`Falta ${missingSheet.join(' y ')}: la planilla de Google queda sin conectar.`);
  }

  if (isProd) {
    if (!cookieSecret || cookieSecret.length < 32) {
      errors.push('COOKIE_SIGNING_SECRET debe tener al menos 32 caracteres en producción.');
    } else if (WEAK_VALUES.has(cookieSecret.toLowerCase())) {
      errors.push('COOKIE_SIGNING_SECRET tiene un valor demasiado débil.');
    }

    if (jwtSecret && cookieSecret && jwtSecret === cookieSecret) {
      errors.push('JWT_SECRET y COOKIE_SIGNING_SECRET deben ser distintos entre sí.');
    }

    if (onAmplify) {
      /* sin DATABASE_URL: ver config/prisma.js */
    } else if (!process.env.DATABASE_URL) {
      errors.push('DATABASE_URL es requerida en producción.');
    } else if (!process.env.DATABASE_URL.includes('sslmode=require')) {
      errors.push('DATABASE_URL en producción debe incluir sslmode=require.');
    }

    const clientUrl = (process.env.CLIENT_URL || '').trim();
    if (!clientUrl && !onAmplify) {
      errors.push('CLIENT_URL es requerida en producción.');
    } else if (/localhost|127\.0\.0\.1/i.test(clientUrl)) {
      errors.push('CLIENT_URL no debe apuntar a localhost en producción.');
    }

    if (process.env.ALLOW_BEARER_FALLBACK === 'true') {
      errors.push('ALLOW_BEARER_FALLBACK no debe estar habilitado en producción.');
    }

    if (process.env.COOKIE_SECURE === 'false') {
      warnings.push('COOKIE_SECURE=false en producción reduce la seguridad de las cookies.');
    }
  } else {
    if (jwtSecret && cookieSecret && jwtSecret === cookieSecret) {
      warnings.push('JWT_SECRET y COOKIE_SIGNING_SECRET deberían ser distintos.');
    }
    if (!process.env.DATABASE_URL) {
      warnings.push('DATABASE_URL no está definida.');
    } else if (
      process.env.DATABASE_URL.includes('supabase.co') &&
      !process.env.DATABASE_URL.includes(':6543') &&
      !process.env.DATABASE_URL.includes('pgbouncer=true')
    ) {
      warnings.push(
        'DATABASE_URL apunta a Supabase sin pooler (puerto 6543). ' +
          'Usá la URL de Transaction pooler para evitar agotar conexiones.'
      );
    }
  }

  for (const w of warnings) {
    // eslint-disable-next-line no-console
    console.warn(`[env] ${w}`);
  }

  if (errors.length) {
    // eslint-disable-next-line no-console
    console.error('[env] Configuración inválida:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }
}

module.exports = { validateEnv };
