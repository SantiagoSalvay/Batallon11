-- AlterTable
ALTER TABLE "integrantes" ADD COLUMN     "aprobadoEn" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "verificaciones_identidad" (
    "userId" INTEGER NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'FALTA',
    "metodo" TEXT,
    "resultadoAutomatico" TEXT,
    "diferencias" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "motivo" TEXT,
    "cambioDatosEn" TIMESTAMP(3),
    "consentimientoEn" TIMESTAMP(3),
    "versionTextos" TEXT,
    "enviadaEn" TIMESTAMP(3),
    "decididaEn" TIMESTAMP(3),
    "decididaPorId" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "verificaciones_identidad_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "fotos_dni" (
    "userId" INTEGER NOT NULL,
    "datosCifrados" BYTEA NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fotos_dni_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "hojas_planilla" (
    "clave" TEXT NOT NULL,
    "hojaId" INTEGER,
    "versionPendiente" INTEGER NOT NULL DEFAULT 1,
    "versionEscrita" INTEGER NOT NULL DEFAULT 0,
    "escritaEn" TIMESTAMP(3),

    CONSTRAINT "hojas_planilla_pkey" PRIMARY KEY ("clave")
);

-- CreateTable
CREATE TABLE "estado_planilla" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "turno" TEXT,
    "turnoHasta" TIMESTAMP(3),
    "ultimaEn" TIMESTAMP(3),
    "ultimoErrorEn" TIMESTAMP(3),

    CONSTRAINT "estado_planilla_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "verificaciones_identidad_estado_idx" ON "verificaciones_identidad"("estado");

-- CreateIndex
CREATE INDEX "fotos_dni_creadaEn_idx" ON "fotos_dni"("creadaEn");

-- CreateIndex
CREATE UNIQUE INDEX "hojas_planilla_hojaId_key" ON "hojas_planilla"("hojaId");

-- AddForeignKey
ALTER TABLE "verificaciones_identidad" ADD CONSTRAINT "verificaciones_identidad_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verificaciones_identidad" ADD CONSTRAINT "verificaciones_identidad_decididaPorId_fkey" FOREIGN KEY ("decididaPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fotos_dni" ADD CONSTRAINT "fotos_dni_userId_fkey" FOREIGN KEY ("userId") REFERENCES "verificaciones_identidad"("userId") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sin políticas ni grants, como el resto: la API de datos de Amplify es pública.
ALTER TABLE "verificaciones_identidad" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fotos_dni" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hojas_planilla" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "estado_planilla" ENABLE ROW LEVEL SECURITY;
