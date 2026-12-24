-- Todo anulable: las cuentas anteriores a estos textos no los aceptaron.
-- AlterTable
ALTER TABLE "datos_registrados" ADD COLUMN     "versionTextos" TEXT,
ADD COLUMN     "terminosEn" TIMESTAMP(3),
ADD COLUMN     "consintio" TEXT,
ADD COLUMN     "fotosAutorizadasEn" TIMESTAMP(3),
ADD COLUMN     "fotosRetiradasEn" TIMESTAMP(3);
