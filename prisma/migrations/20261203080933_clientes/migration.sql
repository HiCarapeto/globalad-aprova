-- CreateEnum
CREATE TYPE "rede" AS ENUM ('instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube');

-- CreateTable
CREATE TABLE "clientes" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "arroba" TEXT,
    "segmento" TEXT,
    "cor" TEXT,
    "logo_drive_id" TEXT,
    "site" TEXT,
    "cidade" TEXT,
    "redes" "rede"[],
    "pasta_drive_id" TEXT,
    "aprovador_id" UUID,
    "responsavel_id" UUID,
    "excluido_em" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios_clientes" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "usuarios_clientes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "usuarios_clientes_cliente_id_idx" ON "usuarios_clientes"("cliente_id");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_clientes_usuario_id_cliente_id_key" ON "usuarios_clientes"("usuario_id", "cliente_id");

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_aprovador_id_fkey" FOREIGN KEY ("aprovador_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_responsavel_id_fkey" FOREIGN KEY ("responsavel_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuarios_clientes" ADD CONSTRAINT "usuarios_clientes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuarios_clientes" ADD CONSTRAINT "usuarios_clientes_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
