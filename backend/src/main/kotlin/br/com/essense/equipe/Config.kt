package br.com.essense.equipe

/** Configuração lida das variáveis de ambiente (nunca coloque valores no código). */
data class Config(
    val porta: Int,
    val supabaseUrl: String,
    val supabaseChave: String,
    val tokenN8n: String,
    val portalApiUrl: String,
    val portalApiToken: String,
) {
    companion object {
        fun doAmbiente(env: Map<String, String> = System.getenv()): Config {
            fun obrigatoria(nome: String) = env[nome]?.trim()?.takeIf { it.isNotEmpty() }
                ?: error("Variável de ambiente $nome não configurada.")
            return Config(
                porta = env["PORT"]?.toIntOrNull() ?: 8080,
                supabaseUrl = obrigatoria("SUPABASE_URL").trimEnd('/'),
                supabaseChave = obrigatoria("SUPABASE_SECRET_KEY"),
                tokenN8n = obrigatoria("APP_TOKEN"),
                portalApiUrl = env["PORTAL_API_URL"].orEmpty().trim().trimEnd('/'),
                portalApiToken = env["PORTAL_API_TOKEN"].orEmpty().trim(),
            )
        }
    }
}
