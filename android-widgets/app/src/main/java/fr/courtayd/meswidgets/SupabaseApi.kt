package fr.courtayd.meswidgets

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object SupabaseApi {
    private const val BASE = "https://wimxwebgokzqmnsdukkm.supabase.co"
    private const val API_KEY = "sb_publishable__OBYbGkI-M5tjjjZ8zP6fA_IYORHKmV"
    private const val PREFS = "mes_widgets_secure"

    private fun prefs(context: Context) = EncryptedSharedPreferences.create(
        context, PREFS,
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )

    fun isSignedIn(context: Context) = prefs(context).contains("refresh_token")

    private fun request(method: String, path: String, body: JSONObject? = null, token: String? = null): String {
        val conn = URL(BASE + path).openConnection() as HttpURLConnection
        conn.requestMethod = method
        conn.connectTimeout = 15000
        conn.readTimeout = 15000
        conn.setRequestProperty("apikey", API_KEY)
        conn.setRequestProperty("Accept", "application/json")
        if (token != null) conn.setRequestProperty("Authorization", "Bearer " + token)
        if (body != null) {
            conn.doOutput = true
            conn.setRequestProperty("Content-Type", "application/json")
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val response = stream?.bufferedReader()?.use { it.readText() } ?: ""
        conn.disconnect()
        if (code !in 200..299) {
            val message = try {
                val error = JSONObject(response)
                error.optString("msg").ifBlank { error.optString("message").ifBlank { error.optString("error_description") } }
            } catch (_: Exception) { response }
            throw IllegalStateException(message.ifBlank { "Erreur de connexion (" + code + ")." })
        }
        return response
    }

    fun signIn(context: Context, email: String, password: String) {
        val result = JSONObject(request("POST", "/auth/v1/token?grant_type=password",
            JSONObject().put("email", email).put("password", password)))
        prefs(context).edit()
            .putString("access_token", result.getString("access_token"))
            .putString("refresh_token", result.getString("refresh_token"))
            .putLong("expires_at", System.currentTimeMillis() + result.optLong("expires_in", 3600) * 1000)
            .putString("user_id", result.getJSONObject("user").getString("id"))
            .apply()
    }

    fun signOut(context: Context) { prefs(context).edit().clear().apply() }

    private fun accessToken(context: Context): String {
        val p = prefs(context)
        val current = p.getString("access_token", null)
        if (current != null && System.currentTimeMillis() < p.getLong("expires_at", 0L) - 60000) return current
        val refresh = p.getString("refresh_token", null) ?: throw IllegalStateException("Connecte-toi à ton compte Supabase.")
        val result = JSONObject(request("POST", "/auth/v1/token?grant_type=refresh_token", JSONObject().put("refresh_token", refresh)))
        p.edit().putString("access_token", result.getString("access_token"))
            .putString("refresh_token", result.optString("refresh_token", refresh))
            .putLong("expires_at", System.currentTimeMillis() + result.optLong("expires_in", 3600) * 1000).apply()
        return result.getString("access_token")
    }

    fun addExpense(context: Context, name: String, amount: Double) {
        require(name.isNotBlank()) { "Indique le détail de la dépense." }
        require(amount > 0) { "Le montant doit être supérieur à zéro." }
        val date = SimpleDateFormat("yyyy-MM-dd", Locale.FRANCE).format(Date())
        val payload = JSONObject().put("p_name", name.trim()).put("p_amount", amount).put("p_date", date)
        request("POST", "/rest/v1/rpc/add_budget_expense_from_widget", payload, accessToken(context))
    }

    fun upcomingAgenda(context: Context): String {
        val user = prefs(context).getString("user_id", null) ?: return "Connecte-toi pour afficher ton agenda."
        val path = "/rest/v1/quotidien_backups?select=backup_data&user_id=eq." +
            URLEncoder.encode(user, "UTF-8") + "&limit=1"
        val rows = JSONArray(request("GET", path, token = accessToken(context)))
        if (rows.length() == 0) return "Aucune sauvegarde Mon Quotidien trouvée."
        val data = rows.getJSONObject(0).optJSONObject("backup_data")?.optJSONObject("data")
            ?: return "Aucune donnée d'agenda."
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.FRANCE).format(Date())
        val entries = mutableListOf<Triple<String, String, String>>()

        fun collect(key: String, kind: String) {
            val list = data.optJSONArray(key) ?: JSONArray()
            for (i in 0 until list.length()) {
                val item = list.optJSONObject(i) ?: continue
                val date = if (kind == "leave") item.optString("start") else item.optString("date")
                if (date.isBlank() || date < today || item.optBoolean("done", false)) continue
                val time = item.optString("time").takeIf { it.isNotBlank() } ?: "99:99"
                val title = item.optString("title").ifBlank { item.optString("name").ifBlank { kind } }
                entries.add(Triple(date, time, title))
            }
        }
        collect("events", "Rendez-vous")
        collect("tasks", "Tâche")
        collect("reminders", "Rappel")
        if (entries.isEmpty()) return "Rien de prévu pour le moment."
        return entries.sortedWith(compareBy<Triple<String, String, String>> { it.first }.thenBy { it.second })
            .take(3).joinToString("\n") { entry ->
                val display = try {
                    SimpleDateFormat("EEE d MMM", Locale.FRANCE).format(
                        SimpleDateFormat("yyyy-MM-dd", Locale.FRANCE).parse(entry.first)!!
                    )
                } catch (_: Exception) { entry.first }
                val time = if (entry.second == "99:99") "" else " · " + entry.second
                "• " + display + time + " — " + entry.third
            }
    }
}
