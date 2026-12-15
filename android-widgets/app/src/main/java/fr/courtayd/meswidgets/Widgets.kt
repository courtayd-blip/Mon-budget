package fr.courtayd.meswidgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

object WidgetRefresh {
    fun schedule(context: Context) {
        val work = PeriodicWorkRequestBuilder<WidgetRefreshWorker>(30, TimeUnit.MINUTES)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            "mes-widgets-refresh", ExistingPeriodicWorkPolicy.UPDATE, work
        )
        refresh(context)
    }

    fun refresh(context: Context) {
        WorkManager.getInstance(context).enqueue(OneTimeWorkRequestBuilder<WidgetRefreshWorker>().build())
    }

    fun render(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        val budget = ComponentName(context, BudgetWidgetProvider::class.java)
        manager.getAppWidgetIds(budget).forEach { id ->
            val views = RemoteViews(context.packageName, R.layout.widget_budget)
            val label = if (SupabaseApi.isSignedIn(context)) "Saisie rapide prête." else "Connecte-toi dans Mes Widgets."
            views.setTextViewText(R.id.budget_widget_status, label)
            views.setOnClickPendingIntent(R.id.budget_widget_button, PendingIntent.getActivity(
                context, 101, Intent(context, MainActivity::class.java).putExtra("mode", "expense"),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            ))
            manager.updateAppWidget(id, views)
        }
        val agenda = ComponentName(context, AgendaWidgetProvider::class.java)
        manager.getAppWidgetIds(agenda).forEach { id ->
            val views = RemoteViews(context.packageName, R.layout.widget_agenda)
            views.setTextViewText(R.id.agenda_widget_date, "Prochains rendez-vous")
            views.setTextViewText(R.id.agenda_widget_events, "Actualisation en cours…")
            views.setOnClickPendingIntent(R.id.agenda_widget_button, PendingIntent.getActivity(
                context, 102, Intent(context, MainActivity::class.java).putExtra("mode", "agenda"),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            ))
            manager.updateAppWidget(id, views)
        }
    }

    fun showAgenda(context: Context, text: String) {
        val manager = AppWidgetManager.getInstance(context)
        val component = ComponentName(context, AgendaWidgetProvider::class.java)
        manager.getAppWidgetIds(component).forEach { id ->
            val views = RemoteViews(context.packageName, R.layout.widget_agenda)
            views.setTextViewText(R.id.agenda_widget_date, "Mis à jour · " +
                java.text.SimpleDateFormat("HH:mm", java.util.Locale.FRANCE).format(java.util.Date()))
            views.setTextViewText(R.id.agenda_widget_events, text)
            views.setOnClickPendingIntent(R.id.agenda_widget_button, PendingIntent.getActivity(
                context, 102, Intent(context, MainActivity::class.java).putExtra("mode", "agenda"),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            ))
            manager.updateAppWidget(id, views)
        }
    }
}

class WidgetRefreshWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result = try {
        val agenda = if (SupabaseApi.isSignedIn(applicationContext))
            SupabaseApi.upcomingAgenda(applicationContext)
        else "Connecte-toi dans Mes Widgets pour voir tes rendez-vous."
        WidgetRefresh.render(applicationContext)
        WidgetRefresh.showAgenda(applicationContext, agenda)
        Result.success()
    } catch (e: Exception) {
        WidgetRefresh.showAgenda(applicationContext, e.message ?: "Actualisation impossible.")
        Result.retry()
    }
}

class BudgetWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        WidgetRefresh.render(context)
        WidgetRefresh.schedule(context)
    }
}

class AgendaWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        WidgetRefresh.render(context)
        WidgetRefresh.schedule(context)
    }
}
