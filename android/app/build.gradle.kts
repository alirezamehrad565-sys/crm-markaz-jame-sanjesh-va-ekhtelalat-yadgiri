// پشتهٔ اپ «مرکز جامع» — موج ۶: پوستهٔ WebView آفلاین (UI = خود سایت شاخهٔ main)
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "ir.sdt144.center.therapist"
    compileSdk = 34

    defaultConfig {
        applicationId = "ir.sdt144.center.therapist"
        minSdk = 26
        targetSdk = 34
        versionCode = 6
        versionName = "0.4.2"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
}
