package com.jozmoz.privatebrowser.net

import android.util.Base64
import androidx.webkit.ProxyConfig
import androidx.webkit.ProxyController
import androidx.webkit.WebViewFeature
import com.jozmoz.privatebrowser.data.Profile
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.Inet4Address
import java.net.Inet6Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import java.nio.charset.StandardCharsets
import java.util.Locale
import java.util.concurrent.Executor
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory
import kotlin.coroutines.resume

enum class ProxyErrorCode {
    NONE,
    UNSUPPORTED_TYPE,
    INVALID_PORT,
    INVALID_HOST,
    BLOCKED_PRIVATE_HOST,
    DNS_FAILED,
    INVALID_CREDENTIALS,
    AUTH_FAILED,
    TIMEOUT,
    CONNECTION_FAILED
}

data class ProxyTestResult(
    val success: Boolean,
    val pingMs: Long = 0,
    val errorCode: ProxyErrorCode = ProxyErrorCode.NONE
)

sealed class ValidatedProxy {
    data class Valid(
        val host: String,
        val port: Int,
        val type: String,
        val resolvedAddress: InetAddress
    ) : ValidatedProxy()

    data class Invalid(val errorCode: ProxyErrorCode) : ValidatedProxy()
}

private class ProxyHandshakeException(val errorCode: ProxyErrorCode) : Exception()

object ProxyTester {

    private const val CONNECT_TIMEOUT_MS = 6000
    private const val READ_TIMEOUT_MS = 6000
    private const val PROXY_APPLY_TIMEOUT_MS = 3000L
    private const val PROBE_HOST = "1.1.1.1"
    private const val PROBE_PORT = 443

    private val ALLOWED_PROXY_TYPES = setOf("http", "https", "socks5")
    private val DIRECT_EXECUTOR = Executor { runnable -> runnable.run() }

    /**
     * Validates proxy type, host syntax, port range, and resolves the host to ensure it
     * does not target loopback, private, link-local, metadata, or reserved IP ranges (SSRF).
     */
    suspend fun validateProxyTarget(
        rawHost: String,
        port: Int,
        rawType: String
    ): ValidatedProxy = withContext(Dispatchers.IO) {
        val type = rawType.trim().lowercase(Locale.ROOT)
        if (type !in ALLOWED_PROXY_TYPES) {
            return@withContext ValidatedProxy.Invalid(ProxyErrorCode.UNSUPPORTED_TYPE)
        }
        if (port !in 1..65535) {
            return@withContext ValidatedProxy.Invalid(ProxyErrorCode.INVALID_PORT)
        }

        val host = rawHost.trim().trimStart('[').trimEnd(']')
        if (host.isEmpty() || host.length > 253) {
            return@withContext ValidatedProxy.Invalid(ProxyErrorCode.INVALID_HOST)
        }
        if (host.any { it.isWhitespace() || it.isISOControl() } ||
            host.contains('@') || host.contains('/') || host.contains('\\') ||
            host.contains('?') || host.contains('#') || host.contains("://") ||
            host.contains('%')
        ) {
            return@withContext ValidatedProxy.Invalid(ProxyErrorCode.INVALID_HOST)
        }

        val hostLower = host.lowercase(Locale.ROOT)
        if (hostLower == "localhost" ||
            hostLower.endsWith(".localhost") ||
            hostLower.endsWith(".local") ||
            hostLower.endsWith(".internal")
        ) {
            return@withContext ValidatedProxy.Invalid(ProxyErrorCode.BLOCKED_PRIVATE_HOST)
        }

        val resolved = try {
            InetAddress.getAllByName(host)
        } catch (_: Exception) {
            return@withContext ValidatedProxy.Invalid(ProxyErrorCode.DNS_FAILED)
        }
        if (resolved.isEmpty()) {
            return@withContext ValidatedProxy.Invalid(ProxyErrorCode.DNS_FAILED)
        }

        for (addr in resolved) {
            if (isBlockedAddress(addr)) {
                return@withContext ValidatedProxy.Invalid(ProxyErrorCode.BLOCKED_PRIVATE_HOST)
            }
        }

        ValidatedProxy.Valid(
            host = host,
            port = port,
            type = type,
            resolvedAddress = resolved[0]
        )
    }

    internal fun isBlockedAddress(addr: InetAddress): Boolean {
        if (addr.isAnyLocalAddress ||
            addr.isLoopbackAddress ||
            addr.isLinkLocalAddress ||
            addr.isSiteLocalAddress ||
            addr.isMulticastAddress
        ) {
            return true
        }

        val raw = addr.address
        if (addr is Inet4Address && raw.size == 4) {
            return isBlockedIpv4Bytes(raw)
        }

        if (addr is Inet6Address && raw.size == 16) {
            // Check IPv4-mapped IPv6 (::ffff:a.b.c.d)
            val isV4Mapped = (0..9).all { raw[it].toInt() == 0 } &&
                raw[10] == 0xFF.toByte() &&
                raw[11] == 0xFF.toByte()
            if (isV4Mapped) {
                return isBlockedIpv4Bytes(raw.copyOfRange(12, 16))
            }
            // Unique local IPv6 (fc00::/7)
            if ((raw[0].toInt() and 0xFE) == 0xFC) return true
            // Unspecified ::
            if (raw.all { it.toInt() == 0 }) return true
        }
        return false
    }

    private fun isBlockedIpv4Bytes(b: ByteArray): Boolean {
        val o0 = b[0].toInt() and 0xFF
        val o1 = b[1].toInt() and 0xFF
        return when {
            o0 == 0 -> true // 0.0.0.0/8 "this network"
            o0 == 10 -> true // 10.0.0.0/8 private
            o0 == 100 && o1 in 64..127 -> true // 100.64.0.0/10 CGNAT
            o0 == 127 -> true // 127.0.0.0/8 loopback
            o0 == 169 && o1 == 254 -> true // 169.254.0.0/16 link-local / cloud metadata
            o0 == 172 && o1 in 16..31 -> true // 172.16.0.0/12 private
            o0 == 192 && o1 == 0 && (b[2].toInt() and 0xFF) == 0 -> true // 192.0.0.0/24 IETF protocol
            o0 == 192 && o1 == 0 && (b[2].toInt() and 0xFF) == 2 -> true // 192.0.2.0/24 TEST-NET-1
            o0 == 192 && o1 == 168 -> true // 192.168.0.0/16 private
            o0 == 198 && (o1 == 18 || o1 == 19) -> true // 198.18.0.0/15 benchmark
            o0 >= 224 -> true // Multicast + reserved 240.0.0.0/4
            else -> false
        }
    }

    suspend fun testProxy(
        host: String,
        port: Int,
        type: String,
        user: String = "",
        pass: String = ""
    ): ProxyTestResult = withContext(Dispatchers.IO) {
        val validation = validateProxyTarget(host, port, type)
        if (validation is ValidatedProxy.Invalid) {
            return@withContext ProxyTestResult(false, 0, validation.errorCode)
        }
        val valid = validation as ValidatedProxy.Valid

        // Reject CRLF injection in credentials
        if (user.contains('\r') || user.contains('\n') || pass.contains('\r') || pass.contains('\n')) {
            return@withContext ProxyTestResult(false, 0, ProxyErrorCode.INVALID_CREDENTIALS)
        }

        val startTime = System.currentTimeMillis()
        val rawSocket = Socket()
        var outerTlsSocket: SSLSocket? = null
        var innerTlsSocket: SSLSocket? = null
        try {
            rawSocket.soTimeout = READ_TIMEOUT_MS
            rawSocket.connect(InetSocketAddress(valid.resolvedAddress, valid.port), CONNECT_TIMEOUT_MS)

            val tlsFactory = SSLSocketFactory.getDefault() as SSLSocketFactory
            val tunnelSocket: Socket = when (valid.type) {
                "socks5" -> {
                    performSocks5TunnelHandshake(rawSocket, user, pass)
                    rawSocket
                }
                "https" -> {
                    val proxyTls = tlsFactory.createSocket(
                        rawSocket,
                        valid.host,
                        valid.port,
                        false
                    ) as SSLSocket
                    outerTlsSocket = proxyTls
                    proxyTls.soTimeout = READ_TIMEOUT_MS
                    proxyTls.startHandshake()
                    performHttpConnectHandshake(proxyTls, user, pass)
                    proxyTls
                }
                else -> {
                    performHttpConnectHandshake(rawSocket, user, pass)
                    rawSocket
                }
            }

            // Verify end-to-end TLS handshake through the established tunnel
            val probeTls = tlsFactory.createSocket(tunnelSocket, PROBE_HOST, PROBE_PORT, false) as SSLSocket
            innerTlsSocket = probeTls
            probeTls.soTimeout = READ_TIMEOUT_MS
            probeTls.startHandshake()

            val ping = System.currentTimeMillis() - startTime
            ProxyTestResult(true, ping, ProxyErrorCode.NONE)
        } catch (e: ProxyHandshakeException) {
            val ping = System.currentTimeMillis() - startTime
            ProxyTestResult(false, ping, e.errorCode)
        } catch (_: SocketTimeoutException) {
            val ping = System.currentTimeMillis() - startTime
            ProxyTestResult(false, ping, ProxyErrorCode.TIMEOUT)
        } catch (_: Exception) {
            val ping = System.currentTimeMillis() - startTime
            ProxyTestResult(false, ping, ProxyErrorCode.CONNECTION_FAILED)
        } finally {
            runCatching { innerTlsSocket?.close() }
            runCatching { outerTlsSocket?.close() }
            runCatching { rawSocket.close() }
        }
    }

    private fun performHttpConnectHandshake(socket: Socket, user: String, pass: String) {
        val out = socket.getOutputStream()
        val headerBuilder = StringBuilder()
            .append("CONNECT ").append(PROBE_HOST).append(':').append(PROBE_PORT).append(" HTTP/1.1\r\n")
            .append("Host: ").append(PROBE_HOST).append(':').append(PROBE_PORT).append("\r\n")

        if (user.isNotEmpty() || pass.isNotEmpty()) {
            val encoded = Base64.encodeToString(
                "$user:$pass".toByteArray(StandardCharsets.UTF_8),
                Base64.NO_WRAP
            )
            headerBuilder.append("Proxy-Authorization: Basic ").append(encoded).append("\r\n")
        }
        headerBuilder.append("\r\n")

        out.write(headerBuilder.toString().toByteArray(StandardCharsets.US_ASCII))
        out.flush()

        val responseHeader = readHttpResponseHeader(socket.getInputStream())
        val statusLine = responseHeader.lineSequence().firstOrNull()?.trim().orEmpty()
        if (Regex("^HTTP/\\d(?:\\.\\d)? 407(?: |$)").containsMatchIn(statusLine)) {
            throw ProxyHandshakeException(ProxyErrorCode.AUTH_FAILED)
        }
        if (!Regex("^HTTP/\\d(?:\\.\\d)? 2\\d\\d(?: |$)").containsMatchIn(statusLine)) {
            throw ProxyHandshakeException(ProxyErrorCode.CONNECTION_FAILED)
        }
    }

    private fun readHttpResponseHeader(input: InputStream): String {
        val buf = ByteArrayOutputStream()
        var prev3 = 0
        var prev2 = 0
        var prev1 = 0
        var count = 0
        while (count < 8192) {
            val b = input.read()
            if (b == -1) break
            buf.write(b)
            count++
            if (prev3 == '\r'.code && prev2 == '\n'.code && prev1 == '\r'.code && b == '\n'.code) {
                break
            }
            prev3 = prev2
            prev2 = prev1
            prev1 = b
        }
        return buf.toString(StandardCharsets.US_ASCII.name())
    }

    private fun performSocks5TunnelHandshake(socket: Socket, user: String, pass: String) {
        val out = socket.getOutputStream()
        val input = socket.getInputStream()
        val useAuth = user.isNotEmpty() || pass.isNotEmpty()

        // Greeting: version 5, 1 or 2 auth methods (0x00 no-auth, 0x02 user/pass)
        if (useAuth) {
            out.write(byteArrayOf(0x05, 0x02, 0x00, 0x02))
        } else {
            out.write(byteArrayOf(0x05, 0x01, 0x00))
        }
        out.flush()

        val methodResp = readExact(input, 2)
        if (methodResp[0] != 0x05.toByte()) {
            throw ProxyHandshakeException(ProxyErrorCode.CONNECTION_FAILED)
        }
        when (methodResp[1].toInt() and 0xFF) {
            0x00 -> Unit
            0x02 -> {
                if (!useAuth) throw ProxyHandshakeException(ProxyErrorCode.AUTH_FAILED)
                val userBytes = user.toByteArray(StandardCharsets.UTF_8)
                val passBytes = pass.toByteArray(StandardCharsets.UTF_8)
                if (userBytes.size > 255 || passBytes.size > 255) {
                    throw ProxyHandshakeException(ProxyErrorCode.INVALID_CREDENTIALS)
                }
                val authReq = ByteArray(3 + userBytes.size + passBytes.size)
                authReq[0] = 0x01
                authReq[1] = userBytes.size.toByte()
                System.arraycopy(userBytes, 0, authReq, 2, userBytes.size)
                authReq[2 + userBytes.size] = passBytes.size.toByte()
                System.arraycopy(passBytes, 0, authReq, 3 + userBytes.size, passBytes.size)
                out.write(authReq)
                out.flush()

                val authResp = readExact(input, 2)
                if (authResp[1] != 0x00.toByte()) {
                    throw ProxyHandshakeException(ProxyErrorCode.AUTH_FAILED)
                }
            }
            else -> throw ProxyHandshakeException(ProxyErrorCode.AUTH_FAILED)
        }

        // CONNECT to IPv4 PROBE_HOST:PROBE_PORT
        val targetBytes = InetAddress.getByName(PROBE_HOST).address
        val connectReq = byteArrayOf(
            0x05, 0x01, 0x00, 0x01,
            targetBytes[0], targetBytes[1], targetBytes[2], targetBytes[3],
            ((PROBE_PORT ushr 8) and 0xFF).toByte(),
            (PROBE_PORT and 0xFF).toByte()
        )
        out.write(connectReq)
        out.flush()

        val head = readExact(input, 4)
        if (head[0] != 0x05.toByte() || head[1] != 0x00.toByte()) {
            throw ProxyHandshakeException(ProxyErrorCode.CONNECTION_FAILED)
        }
        when (head[3].toInt() and 0xFF) {
            0x01 -> readExact(input, 4 + 2)
            0x04 -> readExact(input, 16 + 2)
            0x03 -> {
                val len = readExact(input, 1)[0].toInt() and 0xFF
                readExact(input, len + 2)
            }
            else -> throw ProxyHandshakeException(ProxyErrorCode.CONNECTION_FAILED)
        }
    }

    private fun readExact(input: InputStream, length: Int): ByteArray {
        val buffer = ByteArray(length)
        var offset = 0
        while (offset < length) {
            val read = input.read(buffer, offset, length - offset)
            if (read == -1) throw ProxyHandshakeException(ProxyErrorCode.CONNECTION_FAILED)
            offset += read
        }
        return buffer
    }

    /**
     * Applies or clears the WebView proxy override and suspends until the controller
     * confirms completion so the first navigation does not bypass the proxy.
     */
    suspend fun applyProxyToWebView(profile: Profile): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) {
            return !profile.proxyEnabled
        }

        if (!profile.proxyEnabled) {
            clearProxyOverride()
            return true
        }

        val validation = validateProxyTarget(profile.proxyHost, profile.proxyPort, profile.proxyType)
        if (validation !is ValidatedProxy.Valid) {
            clearProxyOverride()
            return false
        }

        val scheme = when (validation.type) {
            "socks5" -> "socks5"
            "https" -> "https"
            else -> "http"
        }
        val formattedHost = if (validation.host.contains(':')) "[${validation.host}]" else validation.host
        val proxyUrl = "$scheme://$formattedHost:${validation.port}"

        return withTimeoutOrNull(PROXY_APPLY_TIMEOUT_MS) {
            withContext(Dispatchers.Main) {
                suspendCancellableCoroutine { cont ->
                    runCatching {
                        val proxyConfig = ProxyConfig.Builder()
                            .addProxyRule(proxyUrl)
                            .build()
                        ProxyController.getInstance().setProxyOverride(
                            proxyConfig,
                            DIRECT_EXECUTOR
                        ) {
                            if (cont.isActive) cont.resume(true)
                        }
                    }.onFailure {
                        if (cont.isActive) cont.resume(false)
                    }
                }
            }
        } ?: false
    }

    suspend fun clearProxyOverride() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) return
        withTimeoutOrNull(PROXY_APPLY_TIMEOUT_MS) {
            withContext(Dispatchers.Main) {
                suspendCancellableCoroutine<Unit> { cont ->
                    runCatching {
                        ProxyController.getInstance().clearProxyOverride(DIRECT_EXECUTOR) {
                            if (cont.isActive) cont.resume(Unit)
                        }
                    }.onFailure {
                        if (cont.isActive) cont.resume(Unit)
                    }
                }
            }
        }
    }

    fun clearProxyOverrideNonBlocking() {
        runCatching {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) {
                ProxyController.getInstance().clearProxyOverride(DIRECT_EXECUTOR) { }
            }
        }
    }
}
