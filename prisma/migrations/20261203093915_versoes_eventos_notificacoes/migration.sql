-- CreateTable
CREATE TABLE "versoes" (
    "id" UUID NOT NULL,
    "variante_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "formato" "formato" NOT NULL,
    "titulo" TEXT,
    "legenda" TEXT NOT NULL,
    "subtitulo" TEXT,
    "data_publicacao" TIMESTAMPTZ,
    "cta" TEXT,
    "link" TEXT,
    "enquete_opcoes" TEXT[],
    "enquete_dias" INTEGER,
    "impulsionar" BOOLEAN NOT NULL DEFAULT false,
    "impulso_valor" DECIMAL(10,2),
    "impulso_dias" INTEGER,
    "link_drive" TEXT,
    "midias" JSONB NOT NULL,
    "capa" JSONB,
    "enviada_por_id" UUID,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "versoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventos" (
    "id" UUID NOT NULL,
    "publicacao_id" UUID NOT NULL,
    "variante_id" UUID,
    "acao" TEXT NOT NULL,
    "status_anterior" TEXT,
    "status_novo" TEXT,
    "comentario" TEXT,
    "versao" INTEGER,
    "autor_id" UUID,
    "papel_autor" "papel" NOT NULL,
    "em_nome_do_cliente" BOOLEAN NOT NULL DEFAULT false,
    "meio" TEXT,
    "data_informada" TIMESTAMPTZ,
    "midia_prova_id" UUID,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacoes" (
    "id" UUID NOT NULL,
    "destinatario_id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "lida_em" TIMESTAMPTZ,
    "email_enviado_em" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "notificacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "versoes_variante_id_numero_key" ON "versoes"("variante_id", "numero");

-- CreateIndex
CREATE INDEX "eventos_publicacao_id_criado_em_idx" ON "eventos"("publicacao_id", "criado_em");

-- CreateIndex
CREATE INDEX "notificacoes_destinatario_id_lida_em_idx" ON "notificacoes"("destinatario_id", "lida_em");

-- AddForeignKey
ALTER TABLE "versoes" ADD CONSTRAINT "versoes_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variantes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versoes" ADD CONSTRAINT "versoes_enviada_por_id_fkey" FOREIGN KEY ("enviada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_publicacao_id_fkey" FOREIGN KEY ("publicacao_id") REFERENCES "publicacoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variantes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_destinatario_id_fkey" FOREIGN KEY ("destinatario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Histórico só de inclusão: o banco recusa editar ou apagar eventos,
-- venha o pedido do app ou de fora dele.
CREATE FUNCTION eventos_somente_inclusao() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'A tabela eventos é só de inclusão: % não é permitido', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER eventos_sem_alteracao
  BEFORE UPDATE OR DELETE ON "eventos"
  FOR EACH ROW EXECUTE FUNCTION eventos_somente_inclusao();

CREATE TRIGGER eventos_sem_truncate
  BEFORE TRUNCATE ON "eventos"
  FOR EACH STATEMENT EXECUTE FUNCTION eventos_somente_inclusao();
