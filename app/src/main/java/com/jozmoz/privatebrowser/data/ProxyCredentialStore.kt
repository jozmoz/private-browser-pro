package com.jozmoz.privatebrowser.data

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import java.nio.charset.StandardCharsets
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.security.ProviderException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Hardware-backed Android Keystore AES-256-GCM store for upstream proxy credentials.
 *
 * Security invariants:
 * - Keys live exclusively inside AndroidKeyStore (never exported to app storage).
 * - Every write uses AES/GCM/NoPadding with a fresh random IV and 128-bit auth tag.
 * - Never falls back to plaintext storage on Keystore or decryption failure.
 * - Corrupted or invalidated entries are purged safely rather than crashing.
 */
object ProxyCredentialStore {

    private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
    private const val KEY_ALIAS = "jozmoz_proxy_aes_gcm_v2"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"
    private const val GCM_TAG_LENGTH_BITS = 128
    private const val CIPHER_PREFIX = "v2:"

    private const val PREFS_FILE = "jozmoz_proxy_creds_v2"
    private const val LEGACY_PREFS_FILE = "proxy_credentials_enc"
    private const val MIGRATED_FLAG = "_legacy_migrated_v2"
    private const val KEY_USER_PREFIX = "proxy_user_"
    private const val KEY_PASS_PREFIX = "proxy_pass_"

    private val lock = Any()

    private fun prefs(context: Context): SharedPreferences {
        return context.applicationContext.getSharedPreferences(PREFS_FILE, Context.MODE_PRIVATE)
    }

    private fun getOrCreateSecretKey(forceRecreate: Boolean = false): SecretKey {
        val keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        if (forceRecreate && keyStore.containsAlias(KEY_ALIAS)) {
            keyStore.deleteEntry(KEY_ALIAS)
        }
        if (!forceRecreate && keyStore.containsAlias(KEY_ALIAS)) {
            val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
            if (existing != null) return existing
        }

        val keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER)
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()
        keyGenerator.init(spec)
        return keyGenerator.generateKey()
    }

    private fun encryptString(plaintext: String): String {
        val bytes = plaintext.toByteArray(StandardCharsets.UTF_8)
        return try {
            encryptWithKey(getOrCreateSecretKey(forceRecreate = false), bytes)
        } catch (_: KeyPermanentlyInvalidatedException) {
            encryptWithKey(getOrCreateSecretKey(forceRecreate = true), bytes)
        }
    }

    private fun encryptWithKey(key: SecretKey, bytes: ByteArray): String {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, key)
        val iv = cipher.iv
        val ciphertext = cipher.doFinal(bytes)
        val ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP)
        val ctB64 = Base64.encodeToString(ciphertext, Base64.NO_WRAP)
        return "$CIPHER_PREFIX$ivB64:$ctB64"
    }

    private fun decryptString(encoded: String): String? {
        if (!encoded.startsWith(CIPHER_PREFIX)) return null
        val payload = encoded.removePrefix(CIPHER_PREFIX)
        val sep = payload.indexOf(':')
        if (sep <= 0 || sep >= payload.length - 1) return null

        val iv = Base64.decode(payload.substring(0, sep), Base64.NO_WRAP)
        val ciphertext = Base64.decode(payload.substring(sep + 1), Base64.NO_WRAP)
        if (iv.isEmpty() || ciphertext.isEmpty()) return null

        val keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        val key = keyStore.getKey(KEY_ALIAS, null) as? SecretKey ?: return null
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
        val plainBytes = cipher.doFinal(ciphertext)
        return String(plainBytes, StandardCharsets.UTF_8)
    }

    private fun ensureLegacyMigrated(context: Context) {
        val appContext = context.applicationContext
        val store = prefs(appContext)
        if (store.getBoolean(MIGRATED_FLAG, false)) return

        runCatching {
            val masterKey = MasterKey.Builder(appContext)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            val legacy = EncryptedSharedPreferences.create(
                appContext,
                LEGACY_PREFS_FILE,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
            val entries = legacy.all
            if (entries.isNotEmpty()) {
                val editor = store.edit()
                for ((key, value) in entries) {
                    if ((key.startsWith(KEY_USER_PREFIX) || key.startsWith(KEY_PASS_PREFIX)) &&
                        value is String && value.isNotEmpty()
                    ) {
                        runCatching { editor.putString(key, encryptString(value)) }
                    }
                }
                editor.commit()
            }
            legacy.edit().clear().commit()
        }
        appContext.deleteSharedPreferences(LEGACY_PREFS_FILE)
        store.edit().putBoolean(MIGRATED_FLAG, true).commit()
    }

    fun saveCredentials(context: Context, profileId: String, user: String, pass: String) {
        val id = profileId.trim()
        if (id.isEmpty()) return

        synchronized(lock) {
            ensureLegacyMigrated(context)
            val store = prefs(context)
            val editor = store.edit()
            if (user.isEmpty() && pass.isEmpty()) {
                editor.remove(KEY_USER_PREFIX + id)
                    .remove(KEY_PASS_PREFIX + id)
                    .commit()
                return
            }

            try {
                if (user.isNotEmpty()) {
                    editor.putString(KEY_USER_PREFIX + id, encryptString(user))
                } else {
                    editor.remove(KEY_USER_PREFIX + id)
                }
                if (pass.isNotEmpty()) {
                    editor.putString(KEY_PASS_PREFIX + id, encryptString(pass))
                } else {
                    editor.remove(KEY_PASS_PREFIX + id)
                }
                editor.commit()
            } catch (_: GeneralSecurityException) {
                // Never fall back to plaintext; clear stale entry instead.
                store.edit()
                    .remove(KEY_USER_PREFIX + id)
                    .remove(KEY_PASS_PREFIX + id)
                    .commit()
            } catch (_: ProviderException) {
                store.edit()
                    .remove(KEY_USER_PREFIX + id)
                    .remove(KEY_PASS_PREFIX + id)
                    .commit()
            }
        }
    }

    fun getUser(context: Context, profileId: String): String {
        val id = profileId.trim()
        if (id.isEmpty()) return ""
        return readDecrypted(context, KEY_USER_PREFIX + id)
    }

    fun getPass(context: Context, profileId: String): String {
        val id = profileId.trim()
        if (id.isEmpty()) return ""
        return readDecrypted(context, KEY_PASS_PREFIX + id)
    }

    private fun readDecrypted(context: Context, prefKey: String): String {
        synchronized(lock) {
            ensureLegacyMigrated(context)
            val store = prefs(context)
            val encoded = store.getString(prefKey, null) ?: return ""
            return try {
                val decoded = decryptString(encoded)
                if (decoded == null) {
                    store.edit().remove(prefKey).commit()
                    ""
                } else {
                    decoded
                }
            } catch (_: GeneralSecurityException) {
                store.edit().remove(prefKey).commit()
                ""
            } catch (_: ProviderException) {
                store.edit().remove(prefKey).commit()
                ""
            } catch (_: IllegalArgumentException) {
                store.edit().remove(prefKey).commit()
                ""
            }
        }
    }

    fun cloneCredentials(context: Context, sourceProfileId: String, targetProfileId: String) {
        val user = getUser(context, sourceProfileId)
        val pass = getPass(context, sourceProfileId)
        if (user.isNotEmpty() || pass.isNotEmpty()) {
            saveCredentials(context, targetProfileId, user, pass)
        }
    }

    fun clearCredentials(context: Context, profileId: String) {
        val id = profileId.trim()
        if (id.isEmpty()) return
        synchronized(lock) {
            ensureLegacyMigrated(context)
            prefs(context).edit()
                .remove(KEY_USER_PREFIX + id)
                .remove(KEY_PASS_PREFIX + id)
                .commit()
        }
    }

    fun clearAll(context: Context) {
        synchronized(lock) {
            prefs(context).edit()
                .clear()
                .putBoolean(MIGRATED_FLAG, true)
                .commit()
            context.applicationContext.deleteSharedPreferences(LEGACY_PREFS_FILE)
        }
    }
}
