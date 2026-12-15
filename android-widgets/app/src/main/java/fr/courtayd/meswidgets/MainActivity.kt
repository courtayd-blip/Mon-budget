package fr.courtayd.meswidgets

import android.app.Activity
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {
    private val navy = 0xFF071725.toInt()
    private val panel = 0xFF10283A.toInt()
    private val mint = 0xFF69DCAE.toInt()
    private val white = 0xFFF2FBFC.toInt()

    private fun text(value: String, size: Float = 16f): TextView = TextView(this).apply {
        text = value; textSize = size; setTextColor(white); setPadding(0, 8, 0, 8)
    }
    private fun field(hintText: String, numeric: Boolean = false) = EditText(this).apply {
        hint = hintText; setTextColor(white); setHintTextColor(0xFFA9C5CF.toInt())
        setPadding(28, 22, 28, 22); setBackgroundColor(panel)
        if (numeric) inputType = android.text.InputType.TYPE_CLASS_NUMBER or android.text.InputType.TYPE_NUMBER_FLAG_DECIMAL
    }
    private fun button(label: String, action: () -> Unit) = Button(this).apply {
        text = label; setTextColor(navy); setBackgroundColor(mint); setOnClickListener { action() }
    }
    private fun base(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; setPadding(28, 32, 28, 24); setBackgroundColor(navy)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = navy
        window.navigationBarColor = navy
        if (!SupabaseApi.isSignedIn(this)) showLogin()
        else when (intent.getStringExtra("mode")) {
            "expense" -> showExpenseScreen()
            "agenda" -> showAgendaScreen()
            else -> showHome()
        }
    }

    private fun showLogin(message: String? = null) {
        val root = base()
        root.addView(text("MES WIDGETS", 13f))
        root.addView(text("Dépenses & agenda", 25f))
        root.addView(text("Connecte-toi avec le même compte Supabase que Mon Budget et Mon Quotidien.", 14f))
        if (message != null) root.addView(text(message, 13f))
        val email = field("Adresse e-mail")
        val password = field("Mot de passe")
        password.inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD
        root.addView(email); root.addView(password)
        root.addView(button("Se connecter") {
            Thread {
                try {
                    SupabaseApi.signIn(this, email.text.toString().trim(), password.text.toString())
                    runOnUiThread {
                        WidgetRefresh.schedule(this)
                        if (intent.getStringExtra("mode") == "expense") showExpenseScreen() else showHome()
                    }
                } catch (e: Exception) {
                    runOnUiThread { showLogin(e.message ?: "Connexion impossible.") }
                }
            }.start()
        })
        setContentView(root)
    }

    private fun showHome() {
        val root = base()
        root.addView(text("MES WIDGETS", 13f))
        root.addView(text("Tout est prêt !", 25f))
        root.addView(text("Compte connecté. Ajoute les widgets sur ton écran d’accueil."))
        root.addView(button("＋ Ajouter une dépense") { showExpenseScreen() })
        root.addView(button("Actualiser l’agenda") {
            WidgetRefresh.refresh(this)
            Toast.makeText(this, "Actualisation demandée", Toast.LENGTH_SHORT).show()
        })
        root.addView(button("Déconnexion") {
            SupabaseApi.signOut(this)
            WidgetRefresh.render(this)
            showLogin("Tu es déconnecté.")
        })
        setContentView(root)
    }

    private fun showAgendaScreen() {
        val root = base()
        root.addView(text("Mon agenda", 23f))
        root.addView(text("Prochains rendez-vous, tâches et rappels.", 14f))
        val summary = text("Chargement de l’agenda…", 15f)
        root.addView(summary)
        root.addView(button("Actualiser") {
            Thread {
                try {
                    val result = SupabaseApi.upcomingAgenda(this)
                    runOnUiThread { summary.text = result }
                } catch (e: Exception) {
                    runOnUiThread { summary.text = e.message ?: "Lecture impossible." }
                }
            }.start()
        })
        root.addView(button("Ouvrir Mon Quotidien") {
            startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW,
                android.net.Uri.parse("https://courtayd-blip.github.io/mon-quotidien/?detail=1")))
        })
        root.addView(button("Retour") { showHome() })
        setContentView(root)
        Thread {
            try {
                val result = SupabaseApi.upcomingAgenda(this)
                runOnUiThread { summary.text = result }
            } catch (e: Exception) {
                runOnUiThread { summary.text = e.message ?: "Lecture impossible." }
            }
        }.start()
    }

    private fun showExpenseScreen() {
        val root = base()
        root.addView(text("Nouvelle dépense", 23f))
        root.addView(text("La dépense sera ajoutée à Mon Budget.", 14f))
        val name = field("Détail (ex. courses, essence)")
        val amount = field("Montant en euros", true)
        root.addView(name); root.addView(amount)
        root.addView(button("Enregistrer la dépense") {
            val value = amount.text.toString().replace(',', '.').toDoubleOrNull()
            if (name.text.isNullOrBlank() || value == null || value <= 0) {
                Toast.makeText(this, "Indique un détail et un montant valide.", Toast.LENGTH_LONG).show()
            } else Thread {
                try {
                    SupabaseApi.addExpense(this, name.text.toString(), value)
                    runOnUiThread {
                        Toast.makeText(this, "Dépense ajoutée à Mon Budget.", Toast.LENGTH_LONG).show()
                        WidgetRefresh.refresh(this)
                        showHome()
                    }
                } catch (e: Exception) {
                    runOnUiThread { Toast.makeText(this, e.message ?: "Erreur", Toast.LENGTH_LONG).show() }
                }
            }.start()
        })
        root.addView(button("Retour") { showHome() })
        setContentView(root)
    }
}
