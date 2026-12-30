plugins {
    kotlin("jvm") version "2.1.21"
    kotlin("plugin.serialization") version "2.1.21"
    application
}

group = "br.com.essense"
version = "1.0.0"

application {
    mainClass.set("br.com.essense.equipe.MainKt")
}

kotlin { jvmToolchain(21) }

val ktor = "3.1.3"

dependencies {
    implementation(platform("io.ktor:ktor-bom:$ktor"))
    implementation("io.ktor:ktor-server-core")
    implementation("io.ktor:ktor-server-netty")
    implementation("io.ktor:ktor-server-content-negotiation")
    implementation("io.ktor:ktor-server-status-pages")
    implementation("io.ktor:ktor-server-call-logging")
    implementation("io.ktor:ktor-server-cors")
    implementation("io.ktor:ktor-serialization-kotlinx-json")
    implementation("io.ktor:ktor-client-core")
    implementation("io.ktor:ktor-client-cio")
    implementation("io.ktor:ktor-client-content-negotiation")
    implementation("ch.qos.logback:logback-classic:1.5.18")

    testImplementation(platform("io.ktor:ktor-bom:$ktor"))
    testImplementation("io.ktor:ktor-server-test-host")
    testImplementation(kotlin("test"))
}

tasks.test { useJUnitPlatform() }
