package com.jozmoz.privatebrowser.stealth

import kotlin.random.Random

data class GpuPreset(
    val id: String,
    val name: String,
    val vendor: String,
    val renderer: String
)

data class FingerprintTemplate(
    val os: String,
    val resolution: String,
    val timezone: String,
    val language: String,
    val gpu: GpuPreset,
    val cpuCores: Int,
    val memoryGb: Int
)

object FingerprintPresets {

    val OS_OPTIONS = listOf("windows", "mac", "linux", "android")

    val RESOLUTIONS = listOf(
        "1920x1080",
        "2560x1440",
        "1366x768",
        "1440x900",
        "390x844",
        "412x915"
    )

    val TIMEZONES = listOf(
        "America/New_York",
        "America/Los_Angeles",
        "Europe/London",
        "Europe/Berlin",
        "Asia/Tehran",
        "Asia/Dubai",
        "Asia/Tokyo"
    )

    val LANGUAGES = listOf(
        "en-US",
        "en-GB",
        "de-DE",
        "fr-FR",
        "fa-IR",
        "ar-AE",
        "ja-JP"
    )

    val GPUS = listOf(
        GpuPreset(
            id = "nvidia-rtx4070",
            name = "NVIDIA GeForce RTX 4070",
            vendor = "Google Inc. (NVIDIA)",
            renderer = "ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)"
        ),
        GpuPreset(
            id = "nvidia-rtx3060",
            name = "NVIDIA GeForce RTX 3060",
            vendor = "Google Inc. (NVIDIA)",
            renderer = "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)"
        ),
        GpuPreset(
            id = "apple-m3",
            name = "Apple M3 GPU",
            vendor = "Google Inc. (Apple)",
            renderer = "ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)"
        ),
        GpuPreset(
            id = "intel-iris-xe",
            name = "Intel Iris Xe Graphics",
            vendor = "Google Inc. (Intel)",
            renderer = "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)"
        ),
        GpuPreset(
            id = "adreno-740",
            name = "Qualcomm Adreno 740",
            vendor = "Qualcomm",
            renderer = "Adreno (TM) 740"
        )
    )

    val CPU_OPTIONS = listOf(4, 6, 8, 12, 16)
    val RAM_OPTIONS = listOf(4, 8, 16, 32)

    val COLOR_TAGS = listOf(
        "#38BDF8",
        "#22C55E",
        "#A78BFA",
        "#F59E0B",
        "#EF4444",
        "#EC4899"
    )

    fun gpuById(id: String): GpuPreset {
        return GPUS.firstOrNull { it.id == id } ?: GPUS.first()
    }

    fun smartRandomize(preferredOs: String? = null): FingerprintTemplate {
        val os = preferredOs?.takeIf { it in OS_OPTIONS } ?: OS_OPTIONS.random(Random)
        val gpuPool = when (os) {
            "mac" -> GPUS.filter { it.id == "apple-m3" }
            "android" -> GPUS.filter { it.id == "adreno-740" }
            else -> GPUS.filter { it.id != "apple-m3" && it.id != "adreno-740" }
        }.ifEmpty { GPUS }

        val resolution = when (os) {
            "android" -> listOf("390x844", "412x915").random(Random)
            "mac" -> listOf("1440x900", "2560x1440").random(Random)
            else -> listOf("1920x1080", "2560x1440", "1366x768").random(Random)
        }

        val cpu = when (os) {
            "android" -> listOf(4, 8).random(Random)
            else -> listOf(4, 6, 8, 12, 16).random(Random)
        }

        val ram = when (os) {
            "android" -> listOf(4, 8).random(Random)
            else -> listOf(8, 16, 32).random(Random)
        }

        return FingerprintTemplate(
            os = os,
            resolution = resolution,
            timezone = TIMEZONES.random(Random),
            language = LANGUAGES.random(Random),
            gpu = gpuPool.random(Random),
            cpuCores = cpu,
            memoryGb = ram
        )
    }
}
