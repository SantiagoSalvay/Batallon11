-- Identificador público al azar. El valor por defecto completa las filas que ya existen, una por
-- una, y las que cree la versión anterior del sitio mientras se despliega esta.
-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "idPublico" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "integrantes" ADD COLUMN     "idPublico" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "publicaciones" ADD COLUMN     "idPublico" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "imagenes_galeria" ADD COLUMN     "idPublico" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "imagenes_galeria_etapa" ADD COLUMN     "idPublico" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "eventos" ADD COLUMN     "idPublico" UUID NOT NULL DEFAULT gen_random_uuid();

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_idPublico_key" ON "usuarios"("idPublico");
CREATE UNIQUE INDEX "integrantes_idPublico_key" ON "integrantes"("idPublico");
CREATE UNIQUE INDEX "publicaciones_idPublico_key" ON "publicaciones"("idPublico");
CREATE UNIQUE INDEX "imagenes_galeria_idPublico_key" ON "imagenes_galeria"("idPublico");
CREATE UNIQUE INDEX "imagenes_galeria_etapa_idPublico_key" ON "imagenes_galeria_etapa"("idPublico");
CREATE UNIQUE INDEX "eventos_idPublico_key" ON "eventos"("idPublico");

-- Solo se agrega: PostgreSQL no deja usar un valor nuevo en la misma transacción.
-- AlterEnum
ALTER TYPE "Rol" ADD VALUE IF NOT EXISTS 'UNIFORMS';

-- CreateTable
CREATE TABLE "ajustes_uniformes" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "habilitada" BOOLEAN NOT NULL DEFAULT false,
    "texto" TEXT NOT NULL DEFAULT '',
    "actualizadoPorId" INTEGER,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ajustes_uniformes_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ajustes_uniformes" ADD CONSTRAINT "ajustes_uniformes_actualizadoPorId_fkey" FOREIGN KEY ("actualizadoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Sin políticas ni grants, como el resto: la API de datos de Amplify es pública.
ALTER TABLE "ajustes_uniformes" ENABLE ROW LEVEL SECURITY;
