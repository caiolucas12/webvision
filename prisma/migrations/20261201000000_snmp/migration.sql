-- AlterTable
ALTER TABLE "Dispositivo" ADD COLUMN "snmpAtivo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Dispositivo" ADD COLUMN "snmpCommunity" TEXT;
ALTER TABLE "Dispositivo" ADD COLUMN "snmpPorta" INTEGER NOT NULL DEFAULT 161;
ALTER TABLE "Dispositivo" ADD COLUMN "oidVms" TEXT;
ALTER TABLE "Dispositivo" ADD COLUMN "vmsAtivas" INTEGER;

-- AlterTable
ALTER TABLE "Leitura" ADD COLUMN "trafegoEntradaBps" REAL;
ALTER TABLE "Leitura" ADD COLUMN "trafegoSaidaBps" REAL;
ALTER TABLE "Leitura" ADD COLUMN "vmsAtivas" INTEGER;
