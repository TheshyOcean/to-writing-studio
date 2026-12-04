plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val appVersionName = (findProperty("appVersionName") as String?) ?: "4.1.4"
val appVersionCode = (findProperty("appVersionCode") as String?)?.toIntOrNull() ?: 40104
val appVersionLabel = (findProperty("appVersionLabel") as String?) ?: "Beta V$appVersionName"
val appCommit = (findProperty("appCommit") as String?) ?: "local"
val appBuildTime = (findProperty("appBuildTime") as String?)?.toLongOrNull() ?: 0L
val nativeVersion = 3
val updateFeedUrl = (findProperty("updateFeedUrl") as String?)
    ?: "https://to-update-mirror-production.up.railway.app/android/update.json"
val fallbackUpdateFeedUrl = (findProperty("fallbackUpdateFeedUrl") as String?)
    ?: "https://github.com/TheshyOcean/to-writing-studio/releases/download/android-latest/android-update.json"

android {
    namespace = "com.towritingstudio.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.towritingstudio.app"
        minSdk = 24
        targetSdk = 35
        versionCode = appVersionCode
        versionName = appVersionName

        buildConfigField("int", "NATIVE_VERSION", "$nativeVersion")
        buildConfigField("String", "VERSION_LABEL", "\"$appVersionLabel\"")
        buildConfigField("String", "GIT_COMMIT", "\"$appCommit\"")
        buildConfigField("long", "BUILD_TIME", "${appBuildTime}L")
        buildConfigField("String", "UPDATE_FEED_URL", "\"$updateFeedUrl\"")
        buildConfigField("String", "FALLBACK_UPDATE_FEED_URL", "\"$fallbackUpdateFeedUrl\"")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        create("release") {
            val storePath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (!storePath.isNullOrBlank()) {
                storeFile = file(storePath)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD") ?: "towritingstudio"
                keyAlias = System.getenv("ANDROID_KEY_ALIAS") ?: "towritingstudio"
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD") ?: "towritingstudio"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            val relSigning = signingConfigs.getByName("release")
            signingConfig = if (relSigning.storeFile != null) relSigning else signingConfigs.getByName("debug")
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    androidResources {
        // Keep .gz files (PDF.js bundles) uncompressed as raw bytes so JS DecompressionStream works cleanly
        noCompress += listOf("gz", "woff2", "webp")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
