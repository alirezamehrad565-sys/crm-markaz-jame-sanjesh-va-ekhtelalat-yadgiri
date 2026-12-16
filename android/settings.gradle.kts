// پشتهٔ اپ «دفتر درمانگر» — قراردادهای فاز ۱ و ۲ سند PLAN.fa.md روی شاخهٔ therapist-app
pluginManagement {
    repositories {
        google()
        // آینهٔ محلی سندباکس — rate-limit مراکز اصلی را دور می‌زند؛ کامیت نمی‌شود
        maven("https://maven.aliyun.com/repository/public")
        mavenCentral()
    }
    // دور زدن plugin markerها که فقط روی plugins.gradle.org هستند (آینهٔ ناپایدار) —
    // مستقیم آرتیفکت اصلی از google/public؛ نسخه‌ها هم‌قرانداد با build.gradle.kts
    resolutionStrategy {
        eachPlugin {
            when (requested.id.id) {
                "com.android.application" -> useModule("com.android.tools.build:gradle:8.5.2")
                "org.jetbrains.kotlin.android" -> useModule("org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21")
                "org.jetbrains.kotlin.plugin.compose" -> useModule("org.jetbrains.kotlin:compose-compiler-gradle-plugin:2.0.21")
                "org.jetbrains.kotlin.plugin.serialization" -> useModule("org.jetbrains.kotlin:kotlin-serialization:2.0.21")
                "com.google.devtools.ksp" -> useModule("com.google.devtools.ksp:symbol-processing-gradle-plugin:2.0.21-1.0.25")
            }
        }
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        maven("https://maven.aliyun.com/repository/public")
        mavenCentral()
    }
}

rootProject.name = "TherapistApp"
include(":app")
