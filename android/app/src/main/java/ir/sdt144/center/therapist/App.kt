package ir.sdt144.center.therapist

import android.app.Application
import android.content.Context
import ir.sdt144.center.therapist.core.Wechsler
import ir.sdt144.center.therapist.data.AppDatabase
import ir.sdt144.center.therapist.data.Seed
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * کانتینر دستی (بدون Hilt برای سادگی فاز ۱) — دیتابیس، نرم‌های وکسلر و سید اولیه.
 * db تزریق‌پذیر است تا تست‌های Robolectric/Roborazzi دیتابیس in-memory بدهند.
 */
class AppContainer(context: Context, val db: AppDatabase = AppDatabase.build(context)) {
    val appScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    val norms: Wechsler.WiscNorms by lazy {
        context.assets.open("norms/wisc-norms.json").use { Wechsler.loadNorms(it) }
    }

    init {
        appScope.launch { Seed.seedIfEmpty(context, db) }
    }
}

class App : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
