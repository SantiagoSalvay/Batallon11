-- El valor nuevo no se puede usar en esta misma transacción: acá no se escribe ninguna fila.
-- AlterEnum
ALTER TYPE "Rol" ADD VALUE 'MEMBER';

-- CreateTable
CREATE TABLE "datos_registrados" (
    "userId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "apellido" TEXT NOT NULL,
    "dniCifrado" TEXT NOT NULL,
    "fechaNacimiento" DATE NOT NULL,
    "direccion" TEXT NOT NULL,
    "celular" TEXT NOT NULL,
    "adultoNombre" TEXT,
    "adultoCelular" TEXT,
    "consentimientoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "datos_registrados_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "datos_registrados" ADD CONSTRAINT "datos_registrados_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sin políticas ni grants, como el resto: la API de datos de Amplify es pública.
ALTER TABLE "datos_registrados" ENABLE ROW LEVEL SECURITY;
