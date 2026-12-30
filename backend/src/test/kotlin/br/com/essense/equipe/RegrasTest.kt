package br.com.essense.equipe

import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.statement.bodyAsText
import io.ktor.http.HttpStatusCode
import io.ktor.server.testing.testApplication
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class RegrasTest {
    private val cfg = Config(8080, "http://127.0.0.1:9", "sb_secret_teste", "token-n8n", "", "")

    @Test
    fun `notificacao nao leva dados pessoais`() {
        val (titulo, corpo) = Atendimentos.aviso("Locação", "boleto", urgente = false)
        assertEquals("Novo cliente em Locação", titulo)
        assertEquals("2ª via ou dúvida de boleto", corpo)
        val (t2, _) = Atendimentos.aviso("Locação", "manutencao", urgente = true)
        assertTrue(t2.startsWith("URGENTE"))
    }

    @Test
    fun `detecta urgencia no resumo`() {
        assertTrue(Atendimentos.urgente("", "URGENTE: cheiro de gás"))
        assertFalse(Atendimentos.urgente("2ª via do boleto", ""))
    }

    @Test
    fun `rotas exigem token ou login`() = testApplication {
        application { modulo(cfg) }
        assertEquals(HttpStatusCode.OK, client.get("/saude").status)
        assertEquals(HttpStatusCode.Unauthorized, client.post("/eventos/pedido").status)
        assertEquals(HttpStatusCode.Unauthorized, client.post("/eventos/pedido") { header("X-App-Token", "errado") }.status)
        val r = client.get("/eu")
        assertEquals(HttpStatusCode.Unauthorized, r.status)
        assertTrue(r.bodyAsText().contains("login"))
        assertEquals(HttpStatusCode.Unauthorized, client.post("/atendimentos/1/assumir").status)
    }
}
