-- Un mensaje de WhatsApp (id de Meta) se guarda una sola vez, aunque Meta reintente
-- el aviso varias veces al mismo tiempo. Los mensajes sin id (respuestas, notas) no cuentan.
CREATE UNIQUE INDEX "messages_external_id_unico" ON "messages" USING btree ("external_id") WHERE "external_id" <> '';
