-- CreateTable
CREATE TABLE "Usuario" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" TEXT NOT NULL DEFAULT 'USER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Dispositivo" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "sistema" TEXT NOT NULL,
    "cpu" REAL,
    "ram" REAL,
    "status" TEXT NOT NULL DEFAULT 'online',
    "icone" TEXT NOT NULL,
    "tipo_icone" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Alerta" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "severidade" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispositivoId" INTEGER,
    "criadoPorId" INTEGER,
    CONSTRAINT "Alerta_dispositivoId_fkey" FOREIGN KEY ("dispositivoId") REFERENCES "Dispositivo" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Alerta_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Leitura" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cpu" REAL NOT NULL,
    "ram" REAL NOT NULL,
    "latenciaMs" REAL NOT NULL,
    "uptimePercent" REAL NOT NULL,
    "coletadoEm" DATETIME NOT NULL,
    "dispositivoId" INTEGER NOT NULL,
    CONSTRAINT "Leitura_dispositivoId_fkey" FOREIGN KEY ("dispositivoId") REFERENCES "Dispositivo" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConfiguracaoSistema" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "intervaloAtualizacao" TEXT NOT NULL,
    "fusoHorario" TEXT NOT NULL,
    "tema" TEXT NOT NULL,
    "subrede" TEXT NOT NULL,
    "portaAgente" INTEGER NOT NULL,
    "timeoutConexao" INTEGER NOT NULL,
    "alertasEmail" BOOLEAN NOT NULL,
    "emailDestino" TEXT NOT NULL,
    "limiteCPU" INTEGER NOT NULL,
    "limiteRAM" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE INDEX "Leitura_dispositivoId_coletadoEm_idx" ON "Leitura"("dispositivoId", "coletadoEm");
