-- CreateEnum
CREATE TYPE "status_pauta" AS ENUM ('rascunho', 'em_aprovacao', 'aprovada', 'standby', 'reprovada', 'cancelada');

-- CreateEnum
CREATE TYPE "status_variante" AS ENUM ('em_producao', 'em_aprovacao', 'ajuste_solicitado', 'aprovada', 'publicada', 'standby', 'gaveta', 'reprovada', 'cancelada');

-- CreateEnum
CREATE TYPE "formato" AS ENUM ('estatico', 'carrossel', 'video', 'reels', 'story', 'shorts', 'texto', 'artigo', 'multiimagem', 'videovertical', 'enquete', 'evento');

-- CreateEnum
CREATE TYPE "tipo_midia" AS ENUM ('imagem', 'video');

-- CreateEnum
CREATE TYPE "uso_midia" AS ENUM ('peca', 'capa', 'prova');

-- CreateTable
CREATE TABLE "publicacoes" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "briefing" TEXT,
    "categoria" TEXT,
    "kpi" TEXT,
    "objetivo" TEXT,
    "data_base" TIMESTAMPTZ,
    "legenda_modelo" TEXT NOT NULL DEFAULT '',
    "recado_cliente" TEXT,
    "nota_interna" TEXT,
    "gaveta" BOOLEAN NOT NULL DEFAULT false,
    "status_pauta" "status_pauta" NOT NULL DEFAULT 'rascunho',
    "responsavel_id" UUID,
    "criado_por_id" UUID,
    "pasta_drive_id" TEXT,
    "excluido_em" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "publicacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "variantes" (
    "id" UUID NOT NULL,
    "publicacao_id" UUID NOT NULL,
    "rede" "rede" NOT NULL,
    "formato" "formato" NOT NULL,
    "titulo" TEXT,
    "legenda" TEXT,
    "data_publicacao" TIMESTAMPTZ,
    "cta" TEXT,
    "link" TEXT,
    "subtitulo" TEXT,
    "enquete_opcoes" TEXT[],
    "enquete_dias" INTEGER,
    "impulsionar" BOOLEAN NOT NULL DEFAULT false,
    "impulso_valor" DECIMAL(10,2),
    "impulso_dias" INTEGER,
    "link_drive" TEXT,
    "status" "status_variante" NOT NULL DEFAULT 'em_producao',
    "versao_atual" INTEGER NOT NULL DEFAULT 1,
    "excluido_em" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "variantes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "midias" (
    "id" UUID NOT NULL,
    "publicacao_id" UUID NOT NULL,
    "variante_id" UUID,
    "drive_id" TEXT NOT NULL,
    "tipo" "tipo_midia" NOT NULL,
    "uso" "uso_midia" NOT NULL DEFAULT 'peca',
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "nome" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "tamanho" BIGINT NOT NULL,
    "largura" INTEGER,
    "altura" INTEGER,
    "duracao_ms" INTEGER,
    "criado_por_id" UUID,
    "excluido_em" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "midias_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "publicacoes_cliente_id_data_base_idx" ON "publicacoes"("cliente_id", "data_base");

-- CreateIndex
CREATE UNIQUE INDEX "variantes_publicacao_id_rede_key" ON "variantes"("publicacao_id", "rede");

-- CreateIndex
CREATE INDEX "midias_publicacao_id_variante_id_idx" ON "midias"("publicacao_id", "variante_id");

-- AddForeignKey
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_responsavel_id_fkey" FOREIGN KEY ("responsavel_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publicacoes" ADD CONSTRAINT "publicacoes_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variantes" ADD CONSTRAINT "variantes_publicacao_id_fkey" FOREIGN KEY ("publicacao_id") REFERENCES "publicacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "midias" ADD CONSTRAINT "midias_publicacao_id_fkey" FOREIGN KEY ("publicacao_id") REFERENCES "publicacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "midias" ADD CONSTRAINT "midias_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variantes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
