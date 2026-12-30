package br.com.essense.equipe

import io.ktor.client.HttpClient
import io.ktor.client.request.header
import io.ktor.client.request.request
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpMethod
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.util.concurrent.ConcurrentHashMap

/** Acesso ao Supabase do app (REST e Auth) com a chave secreta, que fica só no servidor. */
class Supabase(private val cfg: Config, private val http: HttpClient) {
    private val json = Json { ignoreUnknownKeys = true }
    private val sessoes = ConcurrentHashMap<String, Pair<String, Long>>()

    /** Chama a API REST (PostgREST). Devolve sempre uma lista de linhas. */
    suspend fun rest(
        metodo: HttpMethod,
        caminho: String,
        corpo: JsonElement? = null,
        prefer: String? = null,
    ): List<JsonObject> {
        val resp = http.request("${cfg.supabaseUrl}/rest/v1/$caminho") {
            method = metodo
            header("apikey", cfg.supabaseChave)
            prefer?.let { header("Prefer", it) }
            if (corpo != null) {
                contentType(ContentType.Application.Json)
                setBody(corpo.toString())
            }
        }
        val texto = resp.bodyAsText()
        if (!resp.status.isSuccess()) {
            if (resp.status.value == 409) throw ErroApi(409, "Registro duplicado.")
            throw ErroApi(502, "O banco respondeu ${resp.status.value}.", texto)
        }
        if (texto.isBlank()) return emptyList()
        return when (val el = json.parseToJsonElement(texto)) {
            is JsonArray -> el.map { it.jsonObject }
            is JsonObject -> listOf(el)
            else -> emptyList()
        }
    }

    suspend fun get(caminho: String) = rest(HttpMethod.Get, caminho)

    /** Confere o login do app (token do Supabase Auth) e devolve o id do usuário. Guarda por 60 s. */
    suspend fun usuarioDoToken(token: String): String? {
        val agora = System.currentTimeMillis()
        sessoes[token]?.let { (id, ate) -> if (ate > agora) return id }
        val resp = http.request("${cfg.supabaseUrl}/auth/v1/user") {
            method = HttpMethod.Get
            header("apikey", cfg.supabaseChave)
            header("Authorization", "Bearer $token")
        }
        if (!resp.status.isSuccess()) return null
        val id = json.parseToJsonElement(resp.bodyAsText()).jsonObject["id"]?.jsonPrimitive?.content ?: return null
        if (sessoes.size > 5000) sessoes.clear()
        sessoes[token] = id to agora + 60_000
        return id
    }
}

class ErroApi(val status: Int, override val message: String, val detalhe: String = "") : RuntimeException(message)

fun JsonObject.texto(campo: String): String =
    this[campo]?.takeUnless { it is JsonNull }?.jsonPrimitive?.content.orEmpty()
