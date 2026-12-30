package br.com.essense.equipe

import io.ktor.client.HttpClient
import io.ktor.client.engine.cio.CIO
import io.ktor.client.plugins.HttpTimeout
import io.ktor.http.HttpStatusCode
import io.ktor.serialization.kotlinx.json.json
import io.ktor.server.application.Application
import io.ktor.server.application.ApplicationCall
import io.ktor.server.application.install
import io.ktor.server.engine.embeddedServer
import io.ktor.server.netty.Netty
import io.ktor.server.plugins.calllogging.CallLogging
import io.ktor.server.plugins.contentnegotiation.ContentNegotiation
import io.ktor.server.plugins.statuspages.StatusPages
import io.ktor.server.request.header
import io.ktor.server.request.receive
import io.ktor.server.request.uri
import io.ktor.server.response.respond
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.routing
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.slf4j.LoggerFactory
import java.security.MessageDigest

@Serializable data class Erro(val erro: String)
@Serializable data class Celular(val token: String, val plataforma: String = "")

fun main() {
    val cfg = Config.doAmbiente()
    embeddedServer(Netty, port = cfg.porta, host = "0.0.0.0") { modulo(cfg) }.start(wait = true)
}

fun Application.modulo(cfg: Config, httpCliente: HttpClient? = null) {
    val log = LoggerFactory.getLogger("Essense")
    val http = httpCliente ?: HttpClient(CIO) { install(HttpTimeout) { requestTimeoutMillis = 20_000 } }
    val db = Supabase(cfg, http)
    val servico = Atendimentos(db, Push(http), cfg, http)
    val versao = System.getenv("VERSAO") ?: "dev"

    install(ContentNegotiation) { json(Json { ignoreUnknownKeys = true; explicitNulls = false }) }
    install(CallLogging) { filter { !it.request.uri.startsWith("/saude") } }
    install(StatusPages) {
        exception<ErroApi> { call, e ->
            if (e.status >= 500) log.error("{} {}", e.message, e.detalhe.take(500))
            call.respond(HttpStatusCode.fromValue(e.status), Erro(e.message))
        }
        exception<io.ktor.server.plugins.BadRequestException> { call, _ -> call.respond(HttpStatusCode.BadRequest, Erro("Dados inválidos.")) }
        exception<Throwable> { call, e ->
            log.error("Erro inesperado", e)
            call.respond(HttpStatusCode.InternalServerError, Erro("Erro inesperado."))
        }
    }

    /** Login do app: Authorization: Bearer <token do Supabase Auth>. */
    suspend fun ApplicationCall.usuario(): String {
        val token = request.header("Authorization")?.removePrefix("Bearer ")?.trim().orEmpty()
        if (token.isEmpty()) throw ErroApi(401, "Faça login no app.")
        return db.usuarioDoToken(token) ?: throw ErroApi(401, "Sessão expirada. Entre de novo.")
    }

    /** n8n: cabeçalho X-App-Token, comparado em tempo constante. */
    fun ApplicationCall.exigirN8n() {
        val recebido = request.header("X-App-Token").orEmpty()
        if (!MessageDigest.isEqual(recebido.toByteArray(), cfg.tokenN8n.toByteArray())) throw ErroApi(401, "Token inválido.")
    }

    fun ApplicationCall.idDaRota(): Long = parameters["id"]?.toLongOrNull() ?: throw ErroApi(400, "Atendimento inválido.")

    routing {
        get("/saude") {
            call.respond(buildJsonObject { put("ok", true); put("api", "App da Equipe Essense"); put("versao", versao) })
        }

        // ---- n8n ----
        post("/eventos/pedido") {
            call.exigirN8n()
            call.respond(servico.receberPedido(call.receive<PedidoNovo>()))
        }

        // ---- App ----
        get("/eu") {
            val id = call.usuario()
            val m = servico.membro(id)
            call.respond(buildJsonObject {
                put("id", id); put("nome", m.texto("nome")); put("admin", m.texto("admin") == "true")
                put("setores", JsonArray(servico.setoresDe(id).map { JsonPrimitive(it) }))
            })
        }
        post("/dispositivos") {
            val id = call.usuario()
            val c = call.receive<Celular>()
            servico.registrarCelular(id, c.token.trim(), c.plataforma)
            call.respond(HttpStatusCode.NoContent)
        }
        delete("/dispositivos") {
            val id = call.usuario()
            servico.removerCelular(id, call.receive<Celular>().token.trim())
            call.respond(HttpStatusCode.NoContent)
        }
        post("/atendimentos/{id}/assumir") { call.respond(servico.assumir(call.usuario(), call.idDaRota())) }
        post("/atendimentos/{id}/concluir") { call.respond(servico.concluir(call.usuario(), call.idDaRota())) }
        post("/atendimentos/{id}/devolver") { call.respond(servico.devolver(call.usuario(), call.idDaRota())) }
    }
}
