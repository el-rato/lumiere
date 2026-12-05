// Lumiere for Android: a Trusted Web Activity, i.e. the live website full screen in the phone's
// Chrome engine, with no browser bar once the site proves it owns the app (assetlinks.json).
// Built and signed by .github/workflows/android.yml; see android/README.md.
plugins {
    id("com.android.application")
}

val host = providers.gradleProperty("lumiere.host").get()
val keystorePath: String? = System.getenv("ANDROID_KEYSTORE_PATH")
val buildNumber = (System.getenv("VERSION_CODE") ?: "1").toInt()

android {
    namespace = "app.lumiere.android"
    compileSdk = 35

    defaultConfig {
        // Permanent: Android treats a different id as a different app. Don't change it.
        applicationId = "app.lumiere.android"
        minSdk = 21
        targetSdk = 35
        versionCode = buildNumber
        versionName = System.getenv("VERSION_NAME") ?: "1.0.$buildNumber"

        manifestPlaceholders["hostName"] = host
        manifestPlaceholders["launchUrl"] = "https://$host/?source=android"
        resValue(
            "string",
            "asset_statements",
            """[{ "relation": ["delegate_permission/common.handle_all_urls"], "target": { "namespace": "web", "site": "https://$host" } }]""",
        )
    }

    signingConfigs {
        create("release") {
            if (keystorePath != null) {
                storeFile = file(keystorePath)
                storeType = "pkcs12"
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = "lumiere"
                keyPassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (keystorePath != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
