package br.com.essense.equipe

import io.ktor.client.HttpClient
import io.ktor.client.request.header
import io.ktor.client.request.patch
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.HttpMethod
import io.ktor.http.contentType
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.slf4j.LoggerFactory
import java.net.URLEncoder
import java.time.Instant

@Serializable
data class PedidoNovo(
    val pedidoId: Long,
    val assunto: String = "",
    val nome: String = "",
    val telefone: String = "",
    val resumo: String = "",
    val resumoIa: String = "",
)

@Serializable
data class RespostaEvento(val atendimentoId: Long, val setor: String, val novo: Boolean, val notificados: Int)

/** Regras dos atendimentos: separação por setor, notificação e "assumir". */
class Atendimentos(
    private val db: Supabase,
    private val push: Push,
    private val cfg: Config,
    private val http: HttpClient,
) {
    private val log = LoggerFactory.getLogger(Atendimentos::class.java)

    companion object {
        /** Texto curto da notificação. Sem nome, telefone ou CPF: aparece na tela bloqueada. */
        val ROTULO = mapOf(
            "boleto" to "2ª via ou dúvida de boleto",
            "manutencao" to "Pedido de manutenção",
            "rescisao" to "Rescisão de contrato",
            "interesse" to "Interesse em alugar",
            "vendas" to "Interesse em comprar ou vender",
            "financiamento" to "Financiamento",
            "atendimento" to "Quer falar com uma pessoa",
            "outro" to "Novo atendimento",
        )
        const val SETOR_PADRAO = "recepcao"

        fun urgente(vararg textos: String) = textos.any { it.contains("URGENTE", ignoreCase = true) }

        fun aviso(setorNome: String, assunto: String, urgente: Boolean): Pair<String, String> {
            val titulo = (if (urgente) "URGENTE · " else "") + "Novo cliente em $setorNome"
            return titulo to (ROTULO[assunto] ?: "Novo atendimento")
        }
    }

    private fun enc(v: String) = URLEncoder.encode(v, Charsets.UTF_8)

    /** Chamado pelo n8n depois que o pedido é criado e resumido. Não notifica duas vezes o mesmo pedido. */
    suspend fun receberPedido(p: PedidoNovo): RespostaEvento {
        if (p.pedidoId <= 0) throw ErroApi(400, "Informe pedidoId.")
        val assunto = p.assunto.trim().lowercase()
        val setor = db.get("assunto_setor?select=setor_id&assunto=eq.${enc(assunto)}").firstOrNull()?.texto("setor_id")
            ?: SETOR_PADRAO
        val urg = urgente(p.resumo, p.resumoIa)
        val dados = buildJsonObject {
            put("pedido_id", p.pedidoId)
            put("setor_id", setor)
            put("assunto", assunto)
            put("cliente_nome", p.nome.take(120))
            put("cliente_telefone", p.telefone.filter { it.isDigit() }.take(20))
            put("resumo", p.resumo.take(2000))
            put("resumo_ia", p.resumoIa.take(3000))
            put("urgente", urg)
        }

        val existente = db.get("atendimentos?select=id&pedido_id=eq.${p.pedidoId}").firstOrNull()
        if (existente != null) {
            val id = existente.texto("id").toLong()
            val atualizacao = buildJsonObject {
                put("resumo", p.resumo.take(2000)); put("resumo_ia", p.resumoIa.take(3000)); put("urgente", urg)
                put("updated_at", Instant.now().toString())
            }
            db.rest(HttpMethod.Patch, "atendimentos?id=eq.$id", atualizacao, "return=minimal")
            return RespostaEvento(id, setor, novo = false, notificados = 0)
        }

        val criado = try {
            db.rest(HttpMethod.Post, "atendimentos?select=id", dados, "return=representation").first()
        } catch (e: ErroApi) {
            if (e.status != 409) throw e
            val id = db.get("atendimentos?select=id&pedido_id=eq.${p.pedidoId}").first().texto("id").toLong()
            return RespostaEvento(id, setor, novo = false, notificados = 0)
        }
        val id = criado.texto("id").toLong()
        val notificados = notificarSetor(id, setor, assunto, urg)
        return RespostaEvento(id, setor, novo = true, notificados = notificados)
    }

    /** Notifica só os celulares das pessoas ativas do setor. */
    private suspend fun notificarSetor(atendimentoId: Long, setor: String, assunto: String, urg: Boolean): Int {
        val pessoas = db.get("membro_setores?select=user_id,membros!inner(ativo)&setor_id=eq.${enc(setor)}&membros.ativo=is.true")
            .map { it.texto("user_id") }.distinct()
        if (pessoas.isEmpty()) return 0
        val celulares = db.get("dispositivos?select=user_id,expo_token&user_id=in.(${pessoas.joinToString(",")})")
        if (celulares.isEmpty()) return 0
        val setorNome = db.get("setores?select=nome&id=eq.${enc(setor)}").firstOrNull()?.texto("nome") ?: setor
        val (titulo, corpo) = aviso(setorNome, assunto, urg)
        val dono = celulares.associate { it.texto("expo_token") to it.texto("user_id") }
        val resultados = push.enviar(dono.keys.map { Aviso(it, titulo, corpo, atendimentoId, urg) })

        // Registro, e remove celulares que desinstalaram o app
        val registros = kotlinx.serialization.json.buildJsonArray {
            resultados.forEach { r ->
                add(buildJsonObject {
                    put("atendimento_id", atendimentoId); put("user_id", dono[r.token]); put("ok", r.ok); put("erro", r.erro.take(300))
                })
            }
        }
        runCatching { db.rest(HttpMethod.Post, "notificacoes", registros, "return=minimal") }
        resultados.filter { it.erro == "DeviceNotRegistered" }.forEach { r ->
            runCatching { db.rest(HttpMethod.Delete, "dispositivos?expo_token=eq.${enc(r.token)}") }
        }
        return resultados.count { it.ok }
    }

    suspend fun setoresDe(userId: String): List<String> =
        db.get("membro_setores?select=setor_id,membros!inner(ativo)&user_id=eq.$userId&membros.ativo=is.true").map { it.texto("setor_id") }

    suspend fun membro(userId: String): JsonObject =
        db.get("membros?select=user_id,nome,ativo,admin&user_id=eq.$userId").firstOrNull()?.takeIf { it.texto("ativo") == "true" }
            ?: throw ErroApi(403, "Seu usuário ainda não foi liberado. Fale com a coordenação.")

    private suspend fun doMeuSetor(userId: String, id: Long): JsonObject {
        val a = db.get("atendimentos?select=*&id=eq.$id").firstOrNull() ?: throw ErroApi(404, "Atendimento não encontrado.")
        if (a.texto("setor_id") !in setoresDe(userId)) throw ErroApi(404, "Atendimento não encontrado.")
        return a
    }

    /** Assumir: só um consegue. Quem chegar depois recebe 409 com o nome de quem assumiu. */
    suspend fun assumir(userId: String, id: Long): JsonObject {
        val eu = membro(userId)
        doMeuSetor(userId, id)
        val agora = Instant.now().toString()
        val dados = buildJsonObject {
            put("assumido_por", userId); put("assumido_nome", eu.texto("nome")); put("assumido_em", agora)
            put("status", "em andamento"); put("updated_at", agora)
        }
        val r = db.rest(HttpMethod.Patch, "atendimentos?id=eq.$id&assumido_por=is.null&status=eq.aberto", dados, "return=representation")
        val a = r.firstOrNull() ?: run {
            val atual = db.get("atendimentos?select=assumido_nome,status&id=eq.$id").first()
            val quem = atual.texto("assumido_nome").ifEmpty { "outra pessoa" }
            throw ErroApi(409, if (atual.texto("status") == "concluido") "Este atendimento já foi concluído." else "Já assumido por $quem.")
        }
        sincronizarPortal(a.texto("pedido_id"), "em andamento", eu.texto("nome"))
        return a
    }

    suspend fun concluir(userId: String, id: Long): JsonObject = mudarMeu(userId, id, "concluido")
    suspend fun devolver(userId: String, id: Long): JsonObject = mudarMeu(userId, id, "aberto")

    private suspend fun mudarMeu(userId: String, id: Long, status: String): JsonObject {
        val eu = membro(userId)
        val a = doMeuSetor(userId, id)
        val admin = eu.texto("admin") == "true"
        if (a.texto("assumido_por") != userId && !admin) throw ErroApi(403, "Só quem assumiu pode alterar este atendimento.")
        val agora = Instant.now().toString()
        val dados = buildJsonObject {
            put("status", status); put("updated_at", agora)
            if (status == "concluido") put("concluido_em", agora)
            if (status == "aberto") { put("assumido_por", null as String?); put("assumido_nome", ""); put("assumido_em", null as String?) }
        }
        val r = db.rest(HttpMethod.Patch, "atendimentos?id=eq.$id", dados, "return=representation").first()
        sincronizarPortal(a.texto("pedido_id"), status, if (status == "aberto") "" else a.texto("assumido_nome"))
        return r
    }

    /** Mantém a aba Pedidos do portal igual ao app (opcional: precisa de PORTAL_API_URL e PORTAL_API_TOKEN). */
    private suspend fun sincronizarPortal(pedidoId: String, status: String, responsavel: String) {
        if (cfg.portalApiUrl.isEmpty() || cfg.portalApiToken.isEmpty() || pedidoId.isEmpty()) return
        runCatching {
            http.patch("${cfg.portalApiUrl}/pedidos/$pedidoId") {
                header("X-Portal-Token", cfg.portalApiToken)
                contentType(ContentType.Application.Json)
                setBody(buildJsonObject { put("status", status); put("responsavel", responsavel) }.toString())
            }
        }.onFailure { log.warn("Não foi possível atualizar o pedido {} no portal: {}", pedidoId, it.message) }
    }

    suspend fun registrarCelular(userId: String, token: String, plataforma: String) {
        membro(userId)
        if (!Regex("^(ExponentPushToken|ExpoPushToken)\\[[^\\]]+]$").matches(token)) throw ErroApi(400, "Token de notificação inválido.")
        val dados = buildJsonObject {
            put("user_id", userId); put("expo_token", token); put("plataforma", plataforma.take(20)); put("atualizado_em", Instant.now().toString())
        }
        db.rest(HttpMethod.Post, "dispositivos?on_conflict=expo_token", dados, "resolution=merge-duplicates,return=minimal")
    }

    suspend fun removerCelular(userId: String, token: String) {
        db.rest(HttpMethod.Delete, "dispositivos?user_id=eq.$userId&expo_token=eq.${enc(token)}")
    }
}
