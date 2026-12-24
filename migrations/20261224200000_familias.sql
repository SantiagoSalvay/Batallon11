-- La cuenta de Google se reconoce por su "sub", nunca por el email.
-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "googleSub" TEXT;

-- CreateTable
CREATE TABLE "integrantes" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "titularId" INTEGER,
    "vinculo" TEXT,
    "nombre" TEXT NOT NULL,
    "apellido" TEXT NOT NULL,
    "dniCifrado" TEXT NOT NULL,
    "dniHuella" TEXT NOT NULL,
    "fechaNacimiento" DATE NOT NULL,
    "etapaSlug" TEXT,
    "emergenciaNombre" TEXT,
    "emergenciaVinculo" TEXT,
    "emergenciaCelular" TEXT,
    "fotosAutorizadasEn" TIMESTAMP(3),
    "fotosRetiradasEn" TIMESTAMP(3),
    "fotosVersionTextos" TEXT,
    "bajaEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integrantes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fichas_salud" (
    "integranteId" INTEGER NOT NULL,
    "datosCifrados" TEXT NOT NULL,
    "consentimientoEn" TIMESTAMP(3) NOT NULL,
    "versionTextos" TEXT NOT NULL,
    "consintio" TEXT NOT NULL,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fichas_salud_pkey" PRIMARY KEY ("integranteId")
);

-- CreateTable
CREATE TABLE "listas_asistencia" (
    "id" SERIAL NOT NULL,
    "etapaSlug" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "guardadaPorId" INTEGER,
    "guardadaEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "listas_asistencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asistencias" (
    "integranteId" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "listaId" INTEGER NOT NULL,
    "presente" BOOLEAN NOT NULL,
    "cargadaPorId" INTEGER,

    CONSTRAINT "asistencias_pkey" PRIMARY KEY ("integranteId","fecha")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_googleSub_key" ON "usuarios"("googleSub");

-- CreateIndex
CREATE UNIQUE INDEX "integrantes_titularId_key" ON "integrantes"("titularId");

-- CreateIndex
CREATE INDEX "integrantes_etapaSlug_idx" ON "integrantes"("etapaSlug");

-- CreateIndex
CREATE INDEX "integrantes_dniHuella_idx" ON "integrantes"("dniHuella");

-- CreateIndex
CREATE UNIQUE INDEX "integrantes_userId_dniHuella_key" ON "integrantes"("userId", "dniHuella");

-- CreateIndex
CREATE UNIQUE INDEX "listas_asistencia_etapaSlug_fecha_key" ON "listas_asistencia"("etapaSlug", "fecha");

-- CreateIndex
CREATE INDEX "asistencias_listaId_idx" ON "asistencias"("listaId");

-- AddForeignKey
ALTER TABLE "integrantes" ADD CONSTRAINT "integrantes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fichas_salud" ADD CONSTRAINT "fichas_salud_integranteId_fkey" FOREIGN KEY ("integranteId") REFERENCES "integrantes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listas_asistencia" ADD CONSTRAINT "listas_asistencia_guardadaPorId_fkey" FOREIGN KEY ("guardadaPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias" ADD CONSTRAINT "asistencias_integranteId_fkey" FOREIGN KEY ("integranteId") REFERENCES "integrantes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias" ADD CONSTRAINT "asistencias_listaId_fkey" FOREIGN KEY ("listaId") REFERENCES "listas_asistencia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias" ADD CONSTRAINT "asistencias_cargadaPorId_fkey" FOREIGN KEY ("cargadaPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Sin políticas ni grants, como el resto: la API de datos de Amplify es pública.
ALTER TABLE "integrantes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fichas_salud" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "listas_asistencia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asistencias" ENABLE ROW LEVEL SECURITY;
