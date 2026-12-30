package br.com.essense.equipe

import io.ktor.client.HttpClient
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import org.slf4j.LoggerFactory

data class Aviso(val token: String, val titulo: String, val corpo: String, val atendimentoId: Long, val urgente: Boolean)
data class ResultadoAviso(val token: String, val ok: Boolean, val erro: String)

/** Envia notificações pelo Expo Push (que entrega pelo Google FCM e pela Apple APNs). */
class Push(private val http: HttpClient) {
    private val log = LoggerFactory.getLogger(Push::class.java)
    private val json = Json { ignoreUnknownKeys = true }

    suspend fun enviar(avisos: List<Aviso>): List<ResultadoAviso> =
        avisos.chunked(100).flatMap { lote ->
            val corpo = buildJsonArray {
                lote.forEach { a ->
                    add(buildJsonObject {
                        put("to", a.token)
                        put("title", a.titulo)
                        put("body", a.corpo)
                        put("sound", "default")
                        put("priority", "high")
                        put("channelId", if (a.urgente) "urgente" else "atendimentos")
                        put("data", buildJsonObject { put("atendimentoId", a.atendimentoId) })
                    })
                }
            }
            try {
                val resp = http.post("https://exp.host/--/api/v2/push/send") {
                    contentType(ContentType.Application.Json)
                    setBody(corpo.toString())
                }
                val dados = json.parseToJsonElement(resp.bodyAsText()).jsonObject["data"] as? JsonArray
                lote.mapIndexed { i, a ->
                    val r = dados?.getOrNull(i)?.jsonObject
                    val ok = r?.texto("status") == "ok"
                    val erro = if (ok) "" else (r?.get("details")?.jsonObject?.texto("error")?.ifEmpty { null } ?: r?.texto("message") ?: "sem resposta")
                    ResultadoAviso(a.token, ok, erro)
                }
            } catch (e: Exception) {
                log.warn("Falha ao enviar notificações: {}", e.message)
                lote.map { ResultadoAviso(it.token, false, e.message ?: "erro") }
            }
        }
}
