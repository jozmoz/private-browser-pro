package com.jozmoz.privatebrowser.net

import android.net.Uri
import java.util.Locale

/**
 * Strict URL validation and sanitization for WebView navigation and profile startup URLs.
 * Rejects dangerous schemes such as intent://, file://, javascript:, data:, content:, and blob:.
 */
object UrlSanitizer {

    const val DEFAULT_START_URL = "https://www.google.com"
    private val ALLOWED_SCHEMES = setOf("http", "https")

    /**
     * Validates an already-schemed URL strictly against the http/https allowlist.
     * Used by WebView navigation callbacks where scheme smuggling must be blocked.
     */
    fun isAllowedNavigationUri(uri: Uri?): Boolean {
        if (uri == null) return false
        val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return false
        if (scheme !in ALLOWED_SCHEMES) return false
        val host = uri.host?.trim()
        if (host.isNullOrEmpty()) return false
        val raw = uri.toString()
        if (raw.any { it.isWhitespace() || it.isISOControl() }) return false
        return true
    }

    /**
     * Normalizes user-entered URLs (prepending https:// only when no scheme is present)
     * and returns null if the resulting URL uses a disallowed scheme or is malformed.
     */
    fun sanitizeUserInputUrl(rawInput: String): String? {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return null
        if (trimmed.any { it.isISOControl() || it == '\n' || it == '\r' }) return null
        if (trimmed.contains(" ")) return null

        val lower = trimmed.lowercase(Locale.ROOT)
        // Explicitly reject explicit non-http(s) schemes before adding https://
        val schemeMatch = Regex("^([a-z][a-z0-9+.-]*):").find(lower)
        val candidate = if (schemeMatch != null) {
            val scheme = schemeMatch.groupValues[1]
            if (scheme !in ALLOWED_SCHEMES) return null
            // Normalize scheme casing cleanly (e.g., HTTP:// -> http://)
            scheme + trimmed.substring(scheme.length)
        } else {
            if (trimmed.startsWith("//")) return null
            "https://$trimmed"
        }

        val parsed = runCatching { Uri.parse(candidate) }.getOrNull() ?: return null
        return if (isAllowedNavigationUri(parsed)) parsed.toString() else null
    }

    /**
     * Returns only the host for display in prompts/headers so internal paths,
     * credentials, or non-http(s) URIs are never surfaced.
     */
    fun safeDisplayHost(rawUrl: String?): String {
        if (rawUrl.isNullOrBlank()) return ""
        val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return ""
        return if (isAllowedNavigationUri(parsed)) parsed.host.orEmpty() else ""
    }

    fun parseStartupUrls(startupUrls: String, fallbackSingleUrl: String): List<String> {
        val combined = buildList {
            startupUrls.lines().forEach { line ->
                val clean = sanitizeUserInputUrl(line)
                if (clean != null && clean !in this) add(clean)
            }
            if (isEmpty() && fallbackSingleUrl.isNotBlank()) {
                sanitizeUserInputUrl(fallbackSingleUrl)?.let { add(it) }
            }
        }
        return if (combined.isEmpty()) listOf(DEFAULT_START_URL) else combined
    }
}
