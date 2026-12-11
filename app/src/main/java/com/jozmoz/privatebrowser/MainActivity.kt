package com.jozmoz.privatebrowser

import android.annotation.SuppressLint
import android.content.res.Configuration
import android.content.res.Resources
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.HttpAuthHandler
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.PermissionRequest
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.PushPin
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.PushPin
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.jozmoz.privatebrowser.data.AppDatabase
import com.jozmoz.privatebrowser.data.Profile
import com.jozmoz.privatebrowser.data.ProfileDao
import com.jozmoz.privatebrowser.data.ProxyCredentialStore
import com.jozmoz.privatebrowser.net.ProxyErrorCode
import com.jozmoz.privatebrowser.net.ProxyTestResult
import com.jozmoz.privatebrowser.net.ProxyTester
import com.jozmoz.privatebrowser.net.UrlSanitizer
import com.jozmoz.privatebrowser.stealth.FingerprintPresets
import com.jozmoz.privatebrowser.stealth.StealthScriptBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.util.Locale
import java.util.UUID

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val db = AppDatabase.getInstance(applicationContext)
        val dao = db.profileDao()

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    background = Color(0xFF0F172A),
                    surface = Color(0xFF1E293B),
                    primary = Color(0xFF38BDF8),
                    onPrimary = Color(0xFF0F172A),
                    secondary = Color(0xFFA78BFA),
                    onBackground = Color(0xFFF8FAFC),
                    onSurface = Color(0xFFF8FAFC),
                    error = Color(0xFFEF4444)
                )
            ) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    JozmozApp(dao = dao)
                }
            }
        }
    }

    override fun onDestroy() {
        ProxyTester.clearProxyOverrideNonBlocking()
        super.onDestroy()
    }
}

private data class LocalizedStrings(val resources: Resources) {
    fun get(@StringRes id: Int, vararg args: Any): String {
        return if (args.isEmpty()) resources.getString(id) else resources.getString(id, *args)
    }
}

@Composable
private fun rememberLocalizedStrings(isFarsi: Boolean): LocalizedStrings {
    val context = LocalContext.current
    return remember(isFarsi, context) {
        val config = Configuration(context.resources.configuration).apply {
            setLocale(Locale(if (isFarsi) "fa" else "en"))
        }
        LocalizedStrings(context.createConfigurationContext(config).resources)
    }
}

@Composable
private fun JozmozApp(dao: ProfileDao) {
    val context = LocalContext.current
    val appContext = remember(context) { context.applicationContext }
    val scope = rememberCoroutineScope()
    val dbMutex = remember { Mutex() }
    val snackbarHostState = remember { SnackbarHostState() }

    var isFarsi by remember { mutableStateOf(false) }
    val strings = rememberLocalizedStrings(isFarsi)
    val layoutDirection = if (isFarsi) LayoutDirection.Rtl else LayoutDirection.Ltr

    val profiles by dao.getAllProfiles().collectAsState(initial = emptyList())

    var activeProfile by remember { mutableStateOf<Profile?>(null) }
    var editingProfile by remember { mutableStateOf<Profile?>(null) }
    var showProfileDialog by remember { mutableStateOf(false) }
    var profilePendingDelete by remember { mutableStateOf<Profile?>(null) }
    var showWipeAllConfirm by remember { mutableStateOf(false) }

    var searchQuery by remember { mutableStateOf("") }
    var selectedGroup by remember { mutableStateOf<String?>(null) }
    var selectedStatus by remember { mutableStateOf<String?>(null) }
    var pinnedOnly by remember { mutableStateOf(false) }

    CompositionLocalProvider(LocalLayoutDirection provides layoutDirection) {
        val runningProfile = activeProfile
        if (runningProfile != null) {
            BrowserSessionScreen(
                profile = runningProfile,
                strings = strings,
                onClose = {
                    val closing = runningProfile
                    activeProfile = null
                    scope.launch {
                        ProxyTester.clearProxyOverride()
                        withContext(Dispatchers.IO) {
                            dbMutex.withLock {
                                val current = dao.getProfileById(closing.id)
                                if (current != null && current.status == Profile.STATUS_ACTIVE) {
                                    dao.updateStatus(closing.id, Profile.STATUS_READY)
                                }
                            }
                        }
                    }
                }
            )
            return@CompositionLocalProvider
        }

        val availableGroups = remember(profiles) {
            profiles.map { it.groupName.trim() }
                .filter { it.isNotEmpty() }
                .distinct()
                .sorted()
        }

        val filteredProfiles = remember(profiles, searchQuery, selectedGroup, selectedStatus, pinnedOnly) {
            val q = searchQuery.trim().lowercase(Locale.ROOT)
            profiles.filter { profile ->
                val matchesPin = !pinnedOnly || profile.pinned
                val matchesGroup = selectedGroup == null ||
                    profile.groupName.trim().equals(selectedGroup, ignoreCase = true)
                val matchesStatus = selectedStatus == null ||
                    profile.status.equals(selectedStatus, ignoreCase = true)
                val matchesSearch = q.isEmpty() ||
                    profile.name.lowercase(Locale.ROOT).contains(q) ||
                    profile.groupName.lowercase(Locale.ROOT).contains(q) ||
                    profile.tags.lowercase(Locale.ROOT).contains(q) ||
                    profile.os.lowercase(Locale.ROOT).contains(q) ||
                    profile.webglGpuName.lowercase(Locale.ROOT).contains(q) ||
                    profile.proxyHost.lowercase(Locale.ROOT).contains(q)
                matchesPin && matchesGroup && matchesStatus && matchesSearch
            }
        }

        Scaffold(
            containerColor = MaterialTheme.colorScheme.background,
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) }
        ) { innerPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .padding(16.dp)
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = strings.get(R.string.app_name),
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF38BDF8)
                        )
                        Text(
                            text = strings.get(R.string.app_subtitle),
                            style = MaterialTheme.typography.bodySmall,
                            color = Color(0xFF94A3B8)
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedButton(onClick = { isFarsi = !isFarsi }) {
                            Text(
                                text = if (isFarsi) strings.get(R.string.btn_english)
                                else strings.get(R.string.btn_farsi)
                            )
                        }
                        Button(
                            onClick = {
                                editingProfile = null
                                showProfileDialog = true
                            }
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = strings.get(R.string.btn_new_profile))
                        }
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                // Search & Wipe Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text(strings.get(R.string.search_placeholder), maxLines = 1) },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedButton(onClick = { showWipeAllConfirm = true }) {
                        Text(text = strings.get(R.string.wipe_btn))
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Status & Pinned Filter Pills
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    FilterChip(
                        selected = pinnedOnly,
                        onClick = { pinnedOnly = !pinnedOnly },
                        label = { Text(strings.get(R.string.pinned_only)) },
                        leadingIcon = {
                            Icon(
                                imageVector = if (pinnedOnly) Icons.Filled.PushPin else Icons.Outlined.PushPin,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    )
                    FilterChip(
                        selected = selectedStatus == null,
                        onClick = { selectedStatus = null },
                        label = { Text(strings.get(R.string.status_all)) }
                    )
                    Profile.VALID_STATUSES.forEach { st ->
                        FilterChip(
                            selected = selectedStatus == st,
                            onClick = { selectedStatus = if (selectedStatus == st) null else st },
                            label = { Text(statusLabel(strings, st)) }
                        )
                    }
                }

                // Group Filter Chips
                if (availableGroups.isNotEmpty()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = strings.get(R.string.filter_by_group),
                            style = MaterialTheme.typography.labelMedium,
                            color = Color(0xFF94A3B8)
                        )
                        FilterChip(
                            selected = selectedGroup == null,
                            onClick = { selectedGroup = null },
                            label = { Text(strings.get(R.string.status_all)) }
                        )
                        availableGroups.forEach { grp ->
                            FilterChip(
                                selected = selectedGroup == grp,
                                onClick = { selectedGroup = if (selectedGroup == grp) null else grp },
                                label = { Text(grp) }
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                if (profiles.isEmpty()) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(text = strings.get(R.string.empty_title), fontWeight = FontWeight.Bold)
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = strings.get(R.string.empty_desc),
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFF94A3B8)
                            )
                        }
                    }
                } else if (filteredProfiles.isEmpty()) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text(
                            text = strings.get(R.string.empty_filtered),
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color(0xFF94A3B8)
                        )
                    }
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(filteredProfiles, key = { it.id }) { profile ->
                            ProfileCard(
                                profile = profile,
                                strings = strings,
                                onTogglePin = {
                                    scope.launch {
                                        val ok = runCatching {
                                            withContext(Dispatchers.IO) {
                                                dbMutex.withLock {
                                                    dao.updatePinned(profile.id, !profile.pinned)
                                                }
                                            }
                                        }.isSuccess
                                        if (!ok) snackbarHostState.showSnackbar(strings.get(R.string.err_storage_operation))
                                    }
                                },
                                onLaunch = {
                                    scope.launch {
                                        val launchedProfile = runCatching {
                                            withContext(Dispatchers.IO) {
                                                dbMutex.withLock {
                                                    val now = System.currentTimeMillis()
                                                    dao.markLaunched(profile.id, now, Profile.STATUS_ACTIVE)
                                                    dao.getProfileById(profile.id) ?: profile.copy(
                                                        lastLaunched = now,
                                                        status = Profile.STATUS_ACTIVE
                                                    )
                                                }
                                            }
                                        }.getOrNull()
                                        if (launchedProfile != null) {
                                            activeProfile = launchedProfile
                                        } else {
                                            snackbarHostState.showSnackbar(strings.get(R.string.err_launch_failed))
                                        }
                                    }
                                },
                                onEdit = {
                                    editingProfile = profile
                                    showProfileDialog = true
                                },
                                onClone = {
                                    scope.launch {
                                        val ok = runCatching {
                                            withContext(Dispatchers.IO) {
                                                dbMutex.withLock {
                                                    val newId = "p_" + UUID.randomUUID().toString()
                                                        .replace("-", "").take(12)
                                                    val now = System.currentTimeMillis()
                                                    ProxyCredentialStore.cloneCredentials(appContext, profile.id, newId)
                                                    dao.insertProfile(
                                                        profile.copy(
                                                            id = newId,
                                                            name = "${profile.name} (Copy)",
                                                            status = Profile.STATUS_READY,
                                                            pinned = false,
                                                            createdAt = now,
                                                            lastLaunched = 0L,
                                                            proxyUser = "",
                                                            proxyPass = ""
                                                        )
                                                    )
                                                }
                                            }
                                        }.isSuccess
                                        if (!ok) snackbarHostState.showSnackbar(strings.get(R.string.err_storage_operation))
                                    }
                                },
                                onWipe = {
                                    scope.launch {
                                        wipeWebViewStorageOnMain()
                                        snackbarHostState.showSnackbar(strings.get(R.string.session_wiped))
                                    }
                                },
                                onDelete = { profilePendingDelete = profile }
                            )
                        }
                    }
                }
            }
        }

        if (showProfileDialog) {
            ProfileEditorDialog(
                initial = editingProfile,
                strings = strings,
                onDismiss = { showProfileDialog = false },
                onSave = { savedProfile, proxyUser, proxyPass ->
                    scope.launch {
                        val savedOk = runCatching {
                            withContext(Dispatchers.IO) {
                                dbMutex.withLock {
                                    if (savedProfile.proxyEnabled &&
                                        (proxyUser.isNotBlank() || proxyPass.isNotBlank())
                                    ) {
                                        ProxyCredentialStore.saveCredentials(
                                            appContext,
                                            savedProfile.id,
                                            proxyUser,
                                            proxyPass
                                        )
                                    } else {
                                        ProxyCredentialStore.clearCredentials(appContext, savedProfile.id)
                                    }
                                    dao.insertProfile(savedProfile.copy(proxyUser = "", proxyPass = ""))
                                }
                            }
                        }.isSuccess
                        if (savedOk) {
                            showProfileDialog = false
                        } else {
                            snackbarHostState.showSnackbar(strings.get(R.string.err_storage_operation))
                        }
                    }
                }
            )
        }

        profilePendingDelete?.let { target ->
            AlertDialog(
                onDismissRequest = { profilePendingDelete = null },
                title = { Text(target.name) },
                text = { Text(strings.get(R.string.confirm_delete)) },
                confirmButton = {
                    Button(
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                        onClick = {
                            val toDelete = target
                            profilePendingDelete = null
                            scope.launch {
                                val deletedOk = runCatching {
                                    withContext(Dispatchers.IO) {
                                        dbMutex.withLock {
                                            ProxyCredentialStore.clearCredentials(appContext, toDelete.id)
                                            dao.deleteProfile(toDelete)
                                        }
                                    }
                                }.isSuccess
                                if (!deletedOk) {
                                    snackbarHostState.showSnackbar(strings.get(R.string.err_storage_operation))
                                }
                            }
                        }
                    ) {
                        Text(strings.get(R.string.delete_btn), color = Color.White)
                    }
                },
                dismissButton = {
                    TextButton(onClick = { profilePendingDelete = null }) {
                        Text(strings.get(R.string.cancel))
                    }
                }
            )
        }

        if (showWipeAllConfirm) {
            AlertDialog(
                onDismissRequest = { showWipeAllConfirm = false },
                title = { Text(strings.get(R.string.btn_clean_all)) },
                text = { Text(strings.get(R.string.confirm_wipe_all)) },
                confirmButton = {
                    Button(
                        onClick = {
                            showWipeAllConfirm = false
                            scope.launch {
                                wipeWebViewStorageOnMain()
                                snackbarHostState.showSnackbar(strings.get(R.string.session_wiped))
                            }
                        }
                    ) {
                        Text(strings.get(R.string.confirm))
                    }
                },
                dismissButton = {
                    TextButton(onClick = { showWipeAllConfirm = false }) {
                        Text(strings.get(R.string.cancel))
                    }
                }
            )
        }
    }
}

@Composable
private fun ProfileCard(
    profile: Profile,
    strings: LocalizedStrings,
    onTogglePin: () -> Unit,
    onLaunch: () -> Unit,
    onEdit: () -> Unit,
    onClone: () -> Unit,
    onWipe: () -> Unit,
    onDelete: () -> Unit
) {
    val accentColor = remember(profile.color) { parseHexColor(profile.color) }

    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF1E293B)),
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color(0xFF334155), RoundedCornerShape(12.dp))
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(accentColor)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = profile.name,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (profile.groupName.isNotBlank()) {
                        Spacer(modifier = Modifier.width(6.dp))
                        BadgePill(text = profile.groupName, color = Color(0xFF334155), textColor = Color(0xFFCBD5E1))
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    BadgePill(
                        text = statusLabel(strings, profile.status),
                        color = statusBadgeBg(profile.status),
                        textColor = statusBadgeFg(profile.status)
                    )
                }

                IconButton(onClick = onTogglePin, modifier = Modifier.size(32.dp)) {
                    Icon(
                        imageVector = if (profile.pinned) Icons.Filled.PushPin else Icons.Outlined.PushPin,
                        contentDescription = strings.get(
                            if (profile.pinned) R.string.unpin_profile else R.string.pin_profile
                        ),
                        tint = if (profile.pinned) Color(0xFFF59E0B) else Color(0xFF64748B),
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "${profile.os} • ${profile.resolution} • ${profile.timezone} • ${profile.webglGpuName}",
                style = MaterialTheme.typography.bodySmall,
                color = Color(0xFF94A3B8)
            )

            if (profile.proxyEnabled && profile.proxyHost.isNotBlank()) {
                Spacer(modifier = Modifier.height(4.dp))
                val statusText = when (profile.proxyStatus) {
                    Profile.PROXY_ALIVE -> "${strings.get(R.string.proxy_status_alive)} (${profile.proxyLatencyMs}ms)"
                    Profile.PROXY_DEAD -> strings.get(R.string.proxy_status_dead)
                    else -> strings.get(R.string.proxy_status_untested)
                }
                Text(
                    text = "${profile.proxyType.uppercase(Locale.ROOT)} ${profile.proxyHost}:${profile.proxyPort} • $statusText",
                    style = MaterialTheme.typography.labelSmall,
                    color = when (profile.proxyStatus) {
                        Profile.PROXY_ALIVE -> Color(0xFF22C55E)
                        Profile.PROXY_DEAD -> Color(0xFFEF4444)
                        else -> Color(0xFF38BDF8)
                    }
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Button(
                    onClick = onLaunch,
                    modifier = Modifier.weight(1f)
                ) {
                    Text(text = strings.get(R.string.launch_profile))
                }
                IconButton(onClick = onEdit) {
                    Icon(Icons.Default.Edit, contentDescription = strings.get(R.string.edit_btn))
                }
                IconButton(onClick = onClone) {
                    Icon(Icons.Default.ContentCopy, contentDescription = strings.get(R.string.clone_profile))
                }
                IconButton(onClick = onWipe) {
                    Icon(Icons.Default.Refresh, contentDescription = strings.get(R.string.wipe_btn))
                }
                IconButton(onClick = onDelete) {
                    Icon(
                        Icons.Default.Delete,
                        contentDescription = strings.get(R.string.delete_btn),
                        tint = Color(0xFFEF4444)
                    )
                }
            }
        }
    }
}

@Composable
private fun BadgePill(text: String, color: Color, textColor: Color) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(color)
            .padding(horizontal = 6.dp, vertical = 2.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            color = textColor,
            maxLines = 1
        )
    }
}

@Composable
private fun ProfileEditorDialog(
    initial: Profile?,
    strings: LocalizedStrings,
    onDismiss: () -> Unit,
    onSave: (Profile, String, String) -> Unit
) {
    val context = LocalContext.current
    val appContext = remember(context) { context.applicationContext }
    val scope = rememberCoroutineScope()

    val isEdit = initial != null
    val initialId = remember(initial) {
        initial?.id ?: ("p_" + UUID.randomUUID().toString().replace("-", "").take(12))
    }

    var name by remember { mutableStateOf(initial?.name ?: "") }
    var groupName by remember { mutableStateOf(initial?.groupName ?: "") }
    var status by remember { mutableStateOf(initial?.status ?: Profile.STATUS_READY) }
    var pinned by remember { mutableStateOf(initial?.pinned ?: false) }
    var color by remember { mutableStateOf(initial?.color ?: FingerprintPresets.COLOR_TAGS.first()) }
    var startupUrlsText by remember {
        mutableStateOf(
            initial?.let {
                if (it.startupUrls.isNotBlank()) it.startupUrls else it.startupUrl
            } ?: UrlSanitizer.DEFAULT_START_URL
        )
    }
    var saveData by remember { mutableStateOf(initial?.saveData ?: true) }
    var tags by remember { mutableStateOf(initial?.tags ?: "") }
    var notes by remember { mutableStateOf(initial?.notes ?: "") }

    var os by remember { mutableStateOf(initial?.os ?: "windows") }
    var resolution by remember { mutableStateOf(initial?.resolution ?: "1920x1080") }
    var timezone by remember { mutableStateOf(initial?.timezone ?: "America/New_York") }
    var language by remember { mutableStateOf(initial?.language ?: "en-US") }
    var gpuId by remember { mutableStateOf(initial?.gpuId ?: "nvidia-rtx4070") }
    var cpuCores by remember { mutableStateOf(initial?.hardwareConcurrency ?: 8) }
    var deviceMemory by remember { mutableStateOf(initial?.deviceMemory ?: 16) }

    var captchaSafe by remember { mutableStateOf(initial?.captchaSafe ?: true) }
    var canvasNoise by remember { mutableStateOf(initial?.canvasNoise ?: false) }
    var audioNoise by remember { mutableStateOf(initial?.audioNoise ?: false) }
    var webglNoise by remember { mutableStateOf(initial?.webglNoise ?: false) }
    var webrtcProtection by remember { mutableStateOf(initial?.webrtcProtection ?: true) }
    var dnsProtection by remember { mutableStateOf(initial?.dnsProtection ?: true) }

    var proxyEnabled by remember { mutableStateOf(initial?.proxyEnabled ?: false) }
    var proxyType by remember { mutableStateOf(initial?.proxyType ?: "http") }
    var proxyHost by remember { mutableStateOf(initial?.proxyHost ?: "") }
    var proxyPort by remember { mutableStateOf((initial?.proxyPort ?: 8080).toString()) }
    var proxyUser by remember { mutableStateOf("") }
    var proxyPass by remember { mutableStateOf("") }
    var proxyStatus by remember { mutableStateOf(initial?.proxyStatus ?: Profile.PROXY_UNTESTED) }
    var proxyLatencyMs by remember { mutableStateOf(initial?.proxyLatencyMs ?: 0L) }
    var proxyTestResult by remember { mutableStateOf<ProxyTestResult?>(null) }
    var isTestingProxy by remember { mutableStateOf(false) }

    LaunchedEffect(initialId, isEdit) {
        if (isEdit) {
            val (u, p) = withContext(Dispatchers.IO) {
                ProxyCredentialStore.getUser(appContext, initialId) to
                    ProxyCredentialStore.getPass(appContext, initialId)
            }
            proxyUser = u
            proxyPass = p
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = strings.get(if (isEdit) R.string.edit_profile else R.string.create_profile)
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(480.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text(strings.get(R.string.profile_name)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = groupName,
                    onValueChange = { groupName = it },
                    label = { Text(strings.get(R.string.group_name)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Text(text = strings.get(R.string.status_label), style = MaterialTheme.typography.labelMedium)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Profile.VALID_STATUSES.forEach { st ->
                        FilterChip(
                            selected = status == st,
                            onClick = { status = st },
                            label = { Text(statusLabel(strings, st)) }
                        )
                    }
                }

                Text(text = strings.get(R.string.color_tag), style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FingerprintPresets.COLOR_TAGS.forEach { hex ->
                        val c = parseHexColor(hex)
                        Box(
                            modifier = Modifier
                                .size(26.dp)
                                .clip(CircleShape)
                                .background(c)
                                .border(
                                    width = if (color == hex) 2.5.dp else 0.dp,
                                    color = if (color == hex) Color.White else Color.Transparent,
                                    shape = CircleShape
                                )
                                .clickable { color = hex }
                        )
                    }
                }

                OutlinedTextField(
                    value = startupUrlsText,
                    onValueChange = { startupUrlsText = it },
                    label = { Text(strings.get(R.string.startup_urls)) },
                    placeholder = { Text(strings.get(R.string.startup_url_hint)) },
                    minLines = 2,
                    maxLines = 4,
                    modifier = Modifier.fillMaxWidth()
                )

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = pinned, onCheckedChange = { pinned = it })
                    Text(text = strings.get(R.string.pin_profile), style = MaterialTheme.typography.bodySmall)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = saveData, onCheckedChange = { saveData = it })
                    Column {
                        Text(text = strings.get(R.string.save_data), style = MaterialTheme.typography.bodySmall)
                        Text(
                            text = strings.get(R.string.save_data_hint),
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFF94A3B8)
                        )
                    }
                }

                OutlinedTextField(
                    value = tags,
                    onValueChange = { tags = it },
                    label = { Text(strings.get(R.string.tags)) },
                    placeholder = { Text(strings.get(R.string.tags_hint)) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text(strings.get(R.string.notes)) },
                    minLines = 2,
                    maxLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )

                HorizontalDivider(color = Color(0xFF334155))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = strings.get(R.string.digital_identity),
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.weight(1f)
                    )
                    AssistChip(
                        onClick = {
                            val tpl = FingerprintPresets.smartRandomize()
                            os = tpl.os
                            resolution = tpl.resolution
                            timezone = tpl.timezone
                            language = tpl.language
                            gpuId = tpl.gpu.id
                            cpuCores = tpl.cpuCores
                            deviceMemory = tpl.memoryGb
                        },
                        label = { Text(strings.get(R.string.smart_randomize)) }
                    )
                }

                // OS selector
                Text(text = strings.get(R.string.operating_system), style = MaterialTheme.typography.labelMedium)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FingerprintPresets.OS_OPTIONS.forEach { opt ->
                        FilterChip(
                            selected = os == opt,
                            onClick = { os = opt },
                            label = { Text(opt.replaceFirstChar { it.uppercase() }) }
                        )
                    }
                }

                // Resolution selector
                Text(text = strings.get(R.string.resolution), style = MaterialTheme.typography.labelMedium)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FingerprintPresets.RESOLUTIONS.forEach { res ->
                        FilterChip(
                            selected = resolution == res,
                            onClick = { resolution = res },
                            label = { Text(res) }
                        )
                    }
                }

                // Timezone selector
                Text(text = strings.get(R.string.timezone), style = MaterialTheme.typography.labelMedium)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FingerprintPresets.TIMEZONES.forEach { tz ->
                        FilterChip(
                            selected = timezone == tz,
                            onClick = { timezone = tz },
                            label = { Text(tz) }
                        )
                    }
                }

                // Language selector
                Text(text = strings.get(R.string.browser_language), style = MaterialTheme.typography.labelMedium)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FingerprintPresets.LANGUAGES.forEach { lang ->
                        FilterChip(
                            selected = language == lang,
                            onClick = { language = lang },
                            label = { Text(lang) }
                        )
                    }
                }

                // GPU selector
                Text(text = strings.get(R.string.graphics_card), style = MaterialTheme.typography.labelMedium)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FingerprintPresets.GPUS.forEach { gpu ->
                        FilterChip(
                            selected = gpuId == gpu.id,
                            onClick = { gpuId = gpu.id },
                            label = { Text(gpu.name) }
                        )
                    }
                }

                // CPU & RAM selectors
                Text(text = strings.get(R.string.cpu_cores), style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FingerprintPresets.CPU_OPTIONS.forEach { c ->
                        FilterChip(
                            selected = cpuCores == c,
                            onClick = { cpuCores = c },
                            label = { Text("${c}C") }
                        )
                    }
                }

                Text(text = strings.get(R.string.device_memory), style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FingerprintPresets.RAM_OPTIONS.forEach { ram ->
                        FilterChip(
                            selected = deviceMemory == ram,
                            onClick = { deviceMemory = ram },
                            label = { Text("${ram}GB") }
                        )
                    }
                }

                Text(
                    text = strings.get(R.string.os_consistency_notice),
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(0xFFF59E0B)
                )

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = captchaSafe, onCheckedChange = { captchaSafe = it })
                    Text(strings.get(R.string.captcha_safe), style = MaterialTheme.typography.bodySmall)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = webrtcProtection, onCheckedChange = { webrtcProtection = it })
                    Text(strings.get(R.string.webrtc_protection), style = MaterialTheme.typography.bodySmall)
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = dnsProtection, onCheckedChange = { dnsProtection = it })
                    Text(strings.get(R.string.dns_protection), style = MaterialTheme.typography.bodySmall)
                }
                if (!captchaSafe) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = canvasNoise, onCheckedChange = { canvasNoise = it })
                        Text(strings.get(R.string.canvas_noise), style = MaterialTheme.typography.bodySmall)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = audioNoise, onCheckedChange = { audioNoise = it })
                        Text(strings.get(R.string.audio_noise), style = MaterialTheme.typography.bodySmall)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = webglNoise, onCheckedChange = { webglNoise = it })
                        Text(strings.get(R.string.webgl_noise), style = MaterialTheme.typography.bodySmall)
                    }
                }

                HorizontalDivider(color = Color(0xFF334155))
                Text(
                    text = strings.get(R.string.proxy_settings),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = proxyEnabled, onCheckedChange = { proxyEnabled = it })
                    Text(strings.get(R.string.use_proxy), style = MaterialTheme.typography.bodySmall)
                }

                if (proxyEnabled) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("http", "https", "socks5").forEach { t ->
                            FilterChip(
                                selected = proxyType.equals(t, ignoreCase = true),
                                onClick = { proxyType = t },
                                label = { Text(t.uppercase(Locale.ROOT)) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = proxyHost,
                        onValueChange = { proxyHost = it },
                        label = { Text(strings.get(R.string.proxy_host)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = proxyPort,
                        onValueChange = { proxyPort = it.filter { ch -> ch.isDigit() }.take(5) },
                        label = { Text(strings.get(R.string.proxy_port)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = proxyUser,
                        onValueChange = { proxyUser = it },
                        label = { Text(strings.get(R.string.proxy_user)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = proxyPass,
                        onValueChange = { proxyPass = it },
                        label = { Text(strings.get(R.string.proxy_pass)) },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            enabled = !isTestingProxy,
                            onClick = {
                                isTestingProxy = true
                                proxyTestResult = null
                                scope.launch {
                                    val portInt = proxyPort.toIntOrNull() ?: 0
                                    val res = ProxyTester.testProxy(
                                        host = proxyHost,
                                        port = portInt,
                                        type = proxyType,
                                        user = proxyUser,
                                        pass = proxyPass
                                    )
                                    proxyTestResult = res
                                    proxyStatus = if (res.success) Profile.PROXY_ALIVE else Profile.PROXY_DEAD
                                    proxyLatencyMs = res.pingMs
                                    isTestingProxy = false
                                }
                            }
                        ) {
                            Text(
                                text = strings.get(
                                    if (isTestingProxy) R.string.testing_proxy else R.string.test_proxy
                                )
                            )
                        }
                        if (isTestingProxy) {
                            CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                        }
                    }

                    proxyTestResult?.let { res ->
                        Text(
                            text = friendlyProxyTestMessage(strings, res),
                            style = MaterialTheme.typography.bodySmall,
                            color = if (res.success) Color(0xFF22C55E) else Color(0xFFEF4444)
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val parsedUrls = UrlSanitizer.parseStartupUrls(startupUrlsText, "")
                    val cleanedStartupUrls = startupUrlsText.lines()
                        .mapNotNull { UrlSanitizer.sanitizeUserInputUrl(it) }
                        .distinct()
                        .joinToString("\n")
                    val primaryUrl = parsedUrls.firstOrNull().orEmpty()
                    val selectedGpu = FingerprintPresets.gpuById(gpuId)
                    val now = System.currentTimeMillis()
                    val cleanHost = proxyHost.trim()
                    val cleanPort = (proxyPort.toIntOrNull() ?: 8080).coerceIn(1, 65535)

                    val profile = Profile(
                        id = initialId,
                        name = name.trim().ifBlank { "jozmoz Profile" },
                        color = color,
                        startupUrl = primaryUrl,
                        startupUrls = cleanedStartupUrls,
                        saveData = saveData,
                        tags = tags.trim(),
                        notes = notes.trim(),
                        groupName = groupName.trim(),
                        status = status,
                        pinned = pinned,
                        createdAt = initial?.createdAt?.takeIf { it > 0L } ?: now,
                        lastLaunched = initial?.lastLaunched ?: 0L,
                        proxyStatus = if (proxyEnabled) proxyStatus else Profile.PROXY_UNTESTED,
                        proxyLatencyMs = if (proxyEnabled) proxyLatencyMs else 0L,
                        os = os,
                        resolution = resolution,
                        timezone = timezone,
                        language = language,
                        gpuId = selectedGpu.id,
                        webglVendor = selectedGpu.vendor,
                        webglRenderer = selectedGpu.renderer,
                        webglGpuName = selectedGpu.name,
                        userAgent = initial?.userAgent.orEmpty(),
                        hardwareConcurrency = cpuCores,
                        deviceMemory = deviceMemory,
                        canvasNoise = if (captchaSafe) false else canvasNoise,
                        audioNoise = if (captchaSafe) false else audioNoise,
                        webglNoise = if (captchaSafe) false else webglNoise,
                        captchaSafe = captchaSafe,
                        webrtcProtection = webrtcProtection,
                        dnsProtection = dnsProtection,
                        proxyEnabled = proxyEnabled && cleanHost.isNotEmpty(),
                        proxyType = proxyType.lowercase(Locale.ROOT),
                        proxyHost = cleanHost,
                        proxyPort = cleanPort
                    )
                    onSave(profile, proxyUser, proxyPass)
                }
            ) {
                Text(text = strings.get(if (isEdit) R.string.save else R.string.create))
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(text = strings.get(R.string.cancel))
            }
        }
    )
}

private sealed class JsDialogState {
    data class Alert(val host: String, val message: String, val result: JsResult) : JsDialogState()
    data class Confirm(val host: String, val message: String, val result: JsResult) : JsDialogState()
    data class Prompt(
        val host: String,
        val message: String,
        val defaultValue: String,
        val result: JsPromptResult
    ) : JsDialogState()

    fun cancelResult() {
        when (this) {
            is Alert -> runCatching { result.cancel() }
            is Confirm -> runCatching { result.cancel() }
            is Prompt -> runCatching { result.cancel() }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun BrowserSessionScreen(
    profile: Profile,
    strings: LocalizedStrings,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    val appContext = remember(context) { context.applicationContext }
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }

    val startupTabs = remember(profile.id, profile.startupUrls, profile.startupUrl) {
        profile.resolvedStartupUrls()
    }
    var activeTabIndex by remember(profile.id) { mutableStateOf(0) }
    val initialUrl = startupTabs.getOrElse(0) { UrlSanitizer.DEFAULT_START_URL }

    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var currentUrl by remember(profile.id) { mutableStateOf(initialUrl) }
    var addressInput by remember(profile.id) { mutableStateOf(initialUrl) }
    var loadProgress by remember(profile.id) { mutableStateOf(0) }
    var proxyApplied by remember(profile.id) { mutableStateOf(!profile.proxyEnabled) }
    var proxyError by remember(profile.id) { mutableStateOf(false) }
    var webViewInitError by remember(profile.id) { mutableStateOf(false) }
    var jsDialog by remember(profile.id) { mutableStateOf<JsDialogState?>(null) }
    var jsPromptInput by remember(profile.id) { mutableStateOf("") }

    // Apply proxy strictly BEFORE WebView is instantiated and loads any URL
    LaunchedEffect(profile.id, profile.proxyEnabled, profile.proxyHost, profile.proxyPort, profile.proxyType) {
        proxyApplied = false
        proxyError = false
        if (!profile.saveData) {
            wipeWebViewStorageOnMain()
        }
        val ok = ProxyTester.applyProxyToWebView(profile)
        proxyApplied = ok
        proxyError = !ok
    }

    DisposableEffect(lifecycleOwner, webViewRef) {
        val observer = LifecycleEventObserver { _, event ->
            val wv = webViewRef ?: return@LifecycleEventObserver
            when (event) {
                Lifecycle.Event.ON_PAUSE -> wv.onPause()
                Lifecycle.Event.ON_RESUME -> wv.onResume()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    DisposableEffect(profile.id) {
        onDispose {
            jsDialog?.cancelResult()
            jsDialog = null
            val wv = webViewRef
            webViewRef = null
            if (wv != null) {
                runCatching {
                    wv.stopLoading()
                    if (!profile.saveData) {
                        wv.clearHistory()
                        wv.clearCache(true)
                        wv.clearFormData()
                        CookieManager.getInstance().removeAllCookies(null)
                        CookieManager.getInstance().flush()
                        WebStorage.getInstance().deleteAllData()
                    }
                    (wv.parent as? ViewGroup)?.removeView(wv)
                    wv.removeAllViews()
                    wv.destroy()
                }
            }
            ProxyTester.clearProxyOverrideNonBlocking()
        }
    }

    BackHandler {
        val activeDialog = jsDialog
        if (activeDialog != null) {
            activeDialog.cancelResult()
            jsDialog = null
            return@BackHandler
        }
        val wv = webViewRef
        if (wv != null && wv.canGoBack()) {
            wv.goBack()
        } else {
            onClose()
        }
    }

    Scaffold(
        containerColor = Color(0xFF0F172A),
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(Color(0xFF0F172A))
        ) {
            // Top navigation & URL bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 6.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                IconButton(
                    onClick = { webViewRef?.takeIf { it.canGoBack() }?.goBack() },
                    modifier = Modifier.size(34.dp)
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null)
                }
                IconButton(
                    onClick = { webViewRef?.takeIf { it.canGoForward() }?.goForward() },
                    modifier = Modifier.size(34.dp)
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null)
                }
                IconButton(
                    onClick = { webViewRef?.reload() },
                    modifier = Modifier.size(34.dp)
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = null)
                }
                OutlinedTextField(
                    value = addressInput,
                    onValueChange = { addressInput = it },
                    placeholder = { Text(strings.get(R.string.url_bar_hint)) },
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
                TextButton(
                    onClick = {
                        val safe = UrlSanitizer.sanitizeUserInputUrl(addressInput)
                        if (safe != null) {
                            currentUrl = safe
                            addressInput = safe
                            webViewRef?.loadUrl(safe)
                        } else {
                            scope.launch {
                                snackbarHostState.showSnackbar(strings.get(R.string.invalid_url_blocked))
                            }
                        }
                    }
                ) {
                    Text(strings.get(R.string.go_btn))
                }
                TextButton(onClick = onClose) {
                    Text(text = strings.get(R.string.stop_profile), color = Color(0xFFEF4444))
                }
            }

            if (loadProgress in 1..99) {
                LinearProgressIndicator(
                    progress = { loadProgress / 100f },
                    modifier = Modifier.fillMaxWidth().height(2.dp),
                    color = Color(0xFF38BDF8),
                    trackColor = Color(0xFF1E293B)
                )
            }

            // Multi-tab startup URLs switcher
            if (startupTabs.size > 1) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 8.dp, vertical = 2.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    startupTabs.forEachIndexed { idx, tabUrl ->
                        FilterChip(
                            selected = activeTabIndex == idx,
                            onClick = {
                                activeTabIndex = idx
                                currentUrl = tabUrl
                                addressInput = tabUrl
                                webViewRef?.loadUrl(tabUrl)
                            },
                            label = { Text(strings.get(R.string.tab_label, idx + 1)) }
                        )
                    }
                }
            }

            when {
                proxyError || webViewInitError -> {
                    Box(
                        modifier = Modifier.fillMaxSize().padding(24.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Text(
                                text = strings.get(
                                    if (proxyError) R.string.proxy_apply_failed else R.string.err_webview_init
                                ),
                                color = Color(0xFFEF4444)
                            )
                            Button(onClick = onClose) {
                                Text(strings.get(R.string.stop_profile))
                            }
                        }
                    }
                }

                !proxyApplied -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                }

                else -> {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { ctx ->
                            runCatching {
                                WebView(ctx).apply {
                                    val authAttempts = mutableMapOf<String, Int>()
                                    configureHardenedWebSettings(settings, profile)

                                    val majorMatch = Regex("Chrome/(\\d+)").find(settings.userAgentString)
                                    val chromeMajor = majorMatch?.groupValues?.getOrNull(1) ?: "136"
                                    val stealthJs = StealthScriptBuilder.build(profile, chromeMajor)

                                    if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                                        runCatching {
                                            WebViewCompat.addDocumentStartJavaScript(this, stealthJs, setOf("*"))
                                        }
                                    }

                                    CookieManager.getInstance().setAcceptCookie(true)
                                    CookieManager.getInstance().setAcceptThirdPartyCookies(this, profile.saveData)

                                    webChromeClient = object : WebChromeClient() {
                                        override fun onProgressChanged(view: WebView?, newProgress: Int) {
                                            loadProgress = newProgress.coerceIn(0, 100)
                                        }

                                        override fun onPermissionRequest(request: PermissionRequest?) {
                                            // Deny camera, mic, MIDI, and protected media by default
                                            request?.deny()
                                        }

                                        override fun onPermissionRequestCanceled(request: PermissionRequest?) = Unit

                                        override fun onGeolocationPermissionsShowPrompt(
                                            origin: String?,
                                            callback: GeolocationPermissions.Callback?
                                        ) {
                                            callback?.invoke(origin, false, false)
                                        }

                                        override fun onCreateWindow(
                                            view: WebView?,
                                            isDialog: Boolean,
                                            isUserGesture: Boolean,
                                            resultMsg: Message?
                                        ): Boolean {
                                            return false
                                        }

                                        override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                                            // Suppress page console forwarding to logcat to avoid leaking URLs/tokens
                                            return true
                                        }

                                        override fun onJsAlert(
                                            view: WebView?,
                                            url: String?,
                                            message: String?,
                                            result: JsResult?
                                        ): Boolean {
                                            if (result == null) return true
                                            jsDialog?.cancelResult()
                                            val host = UrlSanitizer.safeDisplayHost(url)
                                                .ifBlank { strings.get(R.string.js_dialog_default_host) }
                                            jsDialog = JsDialogState.Alert(
                                                host = host,
                                                message = message.orEmpty().take(500),
                                                result = result
                                            )
                                            return true
                                        }

                                        override fun onJsConfirm(
                                            view: WebView?,
                                            url: String?,
                                            message: String?,
                                            result: JsResult?
                                        ): Boolean {
                                            if (result == null) return true
                                            jsDialog?.cancelResult()
                                            val host = UrlSanitizer.safeDisplayHost(url)
                                                .ifBlank { strings.get(R.string.js_dialog_default_host) }
                                            jsDialog = JsDialogState.Confirm(
                                                host = host,
                                                message = message.orEmpty().take(500),
                                                result = result
                                            )
                                            return true
                                        }

                                        override fun onJsPrompt(
                                            view: WebView?,
                                            url: String?,
                                            message: String?,
                                            defaultValue: String?,
                                            result: JsPromptResult?
                                        ): Boolean {
                                            if (result == null) return true
                                            jsDialog?.cancelResult()
                                            val host = UrlSanitizer.safeDisplayHost(url)
                                                .ifBlank { strings.get(R.string.js_dialog_default_host) }
                                            val cleanDefault = defaultValue.orEmpty().take(256)
                                            jsPromptInput = cleanDefault
                                            jsDialog = JsDialogState.Prompt(
                                                host = host,
                                                message = message.orEmpty().take(500),
                                                defaultValue = cleanDefault,
                                                result = result
                                            )
                                            return true
                                        }
                                    }

                                    webViewClient = object : WebViewClient() {
                                        override fun onPageStarted(
                                            view: WebView?,
                                            url: String?,
                                            favicon: Bitmap?
                                        ) {
                                            super.onPageStarted(view, url, favicon)
                                            if (url != null && url != "about:blank") {
                                                currentUrl = url
                                                addressInput = url
                                            }
                                            view?.evaluateJavascript(stealthJs, null)
                                        }

                                        override fun shouldOverrideUrlLoading(
                                            view: WebView?,
                                            request: WebResourceRequest?
                                        ): Boolean {
                                            val uri = request?.url
                                            if (!UrlSanitizer.isAllowedNavigationUri(uri)) {
                                                scope.launch {
                                                    snackbarHostState.showSnackbar(
                                                        strings.get(R.string.invalid_url_blocked)
                                                    )
                                                }
                                                return true
                                            }
                                            return false
                                        }

                                        @Deprecated("Deprecated in Java")
                                        override fun shouldOverrideUrlLoading(
                                            view: WebView?,
                                            url: String?
                                        ): Boolean {
                                            val uri = url?.let { runCatching { Uri.parse(it) }.getOrNull() }
                                            if (!UrlSanitizer.isAllowedNavigationUri(uri)) {
                                                scope.launch {
                                                    snackbarHostState.showSnackbar(
                                                        strings.get(R.string.invalid_url_blocked)
                                                    )
                                                }
                                                return true
                                            }
                                            return false
                                        }

                                        override fun onReceivedError(
                                            view: WebView?,
                                            request: WebResourceRequest?,
                                            error: WebResourceError?
                                        ) {
                                            super.onReceivedError(view, request, error)
                                            if (request?.isForMainFrame == true) {
                                                scope.launch {
                                                    snackbarHostState.showSnackbar(
                                                        strings.get(R.string.page_load_error)
                                                    )
                                                }
                                            }
                                        }

                                        override fun onReceivedSslError(
                                            view: WebView?,
                                            handler: SslErrorHandler?,
                                            error: SslError?
                                        ) {
                                            // Never proceed past invalid TLS certificates
                                            handler?.cancel()
                                        }

                                        override fun onReceivedHttpAuthRequest(
                                            view: WebView?,
                                            handler: HttpAuthHandler?,
                                            host: String?,
                                            realm: String?
                                        ) {
                                            // Only supply proxy credentials to the configured proxy host
                                            // so arbitrary 401 web servers cannot harvest proxy credentials.
                                            val normalizedHost = host?.trim().orEmpty()
                                            val matchesConfiguredProxy = profile.proxyEnabled &&
                                                normalizedHost.isNotEmpty() &&
                                                normalizedHost.equals(profile.proxyHost.trim(), ignoreCase = true)

                                            if (matchesConfiguredProxy) {
                                                val attempts = authAttempts[normalizedHost] ?: 0
                                                if (attempts < 2) {
                                                    authAttempts[normalizedHost] = attempts + 1
                                                    val user = ProxyCredentialStore.getUser(appContext, profile.id)
                                                    val pass = ProxyCredentialStore.getPass(appContext, profile.id)
                                                    if (user.isNotEmpty() || pass.isNotEmpty()) {
                                                        handler?.proceed(user, pass)
                                                        return
                                                    }
                                                }
                                            }
                                            handler?.cancel()
                                        }
                                    }

                                    webViewRef = this
                                    loadUrl(initialUrl)
                                }
                            }.getOrElse {
                                webViewInitError = true
                                Box(ctx)
                            }
                        }
                    )
                }
            }
        }
    }

    jsDialog?.let { dlg ->
        when (dlg) {
            is JsDialogState.Alert -> {
                AlertDialog(
                    onDismissRequest = {
                        dlg.cancelResult()
                        jsDialog = null
                    },
                    title = { Text(strings.get(R.string.js_dialog_title, dlg.host)) },
                    text = { Text(dlg.message) },
                    confirmButton = {
                        Button(
                            onClick = {
                                runCatching { dlg.result.confirm() }
                                jsDialog = null
                            }
                        ) {
                            Text(strings.get(R.string.js_dialog_ok))
                        }
                    }
                )
            }

            is JsDialogState.Confirm -> {
                AlertDialog(
                    onDismissRequest = {
                        dlg.cancelResult()
                        jsDialog = null
                    },
                    title = { Text(strings.get(R.string.js_dialog_title, dlg.host)) },
                    text = { Text(dlg.message) },
                    confirmButton = {
                        Button(
                            onClick = {
                                runCatching { dlg.result.confirm() }
                                jsDialog = null
                            }
                        ) {
                            Text(strings.get(R.string.js_dialog_ok))
                        }
                    },
                    dismissButton = {
                        TextButton(
                            onClick = {
                                dlg.cancelResult()
                                jsDialog = null
                            }
                        ) {
                            Text(strings.get(R.string.cancel))
                        }
                    }
                )
            }

            is JsDialogState.Prompt -> {
                AlertDialog(
                    onDismissRequest = {
                        dlg.cancelResult()
                        jsDialog = null
                    },
                    title = { Text(strings.get(R.string.js_dialog_title, dlg.host)) },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (dlg.message.isNotEmpty()) {
                                Text(dlg.message)
                            }
                            OutlinedTextField(
                                value = jsPromptInput,
                                onValueChange = { jsPromptInput = it },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    },
                    confirmButton = {
                        Button(
                            onClick = {
                                runCatching { dlg.result.confirm(jsPromptInput) }
                                jsDialog = null
                            }
                        ) {
                            Text(strings.get(R.string.js_dialog_ok))
                        }
                    },
                    dismissButton = {
                        TextButton(
                            onClick = {
                                dlg.cancelResult()
                                jsDialog = null
                            }
                        ) {
                            Text(strings.get(R.string.cancel))
                        }
                    }
                )
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Suppress("DEPRECATION")
private fun configureHardenedWebSettings(settings: WebSettings, profile: Profile) {
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = profile.saveData
    settings.databaseEnabled = profile.saveData
    settings.cacheMode = if (profile.saveData) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_NO_CACHE
    settings.allowFileAccess = false
    settings.allowContentAccess = false
    settings.allowFileAccessFromFileURLs = false
    settings.allowUniversalAccessFromFileURLs = false
    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
    settings.javaScriptCanOpenWindowsAutomatically = false
    settings.setSupportMultipleWindows(false)
    settings.setGeolocationEnabled(false)
    settings.mediaPlaybackRequiresUserGesture = true
    settings.userAgentString = settings.userAgentString.replace("; wv)", ")")

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        settings.safeBrowsingEnabled = true
    }
    if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
        runCatching { WebSettingsCompat.setSafeBrowsingEnabled(settings, true) }
    }
}

private suspend fun wipeWebViewStorageOnMain() {
    withContext(Dispatchers.Main) {
        runCatching {
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
            WebStorage.getInstance().deleteAllData()
        }
    }
}

private fun friendlyProxyTestMessage(strings: LocalizedStrings, result: ProxyTestResult): String {
    if (result.success) {
        return strings.get(R.string.proxy_connected_ms, result.pingMs)
    }
    return when (result.errorCode) {
        ProxyErrorCode.UNSUPPORTED_TYPE -> strings.get(R.string.proxy_err_unsupported_type)
        ProxyErrorCode.INVALID_PORT -> strings.get(R.string.proxy_err_invalid_port)
        ProxyErrorCode.INVALID_HOST -> strings.get(R.string.proxy_err_invalid_host)
        ProxyErrorCode.BLOCKED_PRIVATE_HOST -> strings.get(R.string.proxy_err_blocked_private)
        ProxyErrorCode.DNS_FAILED -> strings.get(R.string.proxy_err_dns_failed)
        ProxyErrorCode.INVALID_CREDENTIALS -> strings.get(R.string.proxy_err_invalid_credentials)
        ProxyErrorCode.AUTH_FAILED -> strings.get(R.string.proxy_err_auth_failed)
        ProxyErrorCode.TIMEOUT -> strings.get(R.string.proxy_err_timeout)
        ProxyErrorCode.CONNECTION_FAILED, ProxyErrorCode.NONE -> strings.get(R.string.proxy_err_connection_failed)
    }
}

private fun parseHexColor(hex: String): Color {
    return runCatching { Color(android.graphics.Color.parseColor(hex)) }
        .getOrDefault(Color(0xFF38BDF8))
}

private fun statusLabel(strings: LocalizedStrings, status: String): String {
    return when (status.lowercase(Locale.ROOT)) {
        Profile.STATUS_ACTIVE -> strings.get(R.string.status_active)
        Profile.STATUS_REVIEW -> strings.get(R.string.status_review)
        Profile.STATUS_ARCHIVED -> strings.get(R.string.status_archived)
        else -> strings.get(R.string.status_ready)
    }
}

private fun statusBadgeBg(status: String): Color {
    return when (status.lowercase(Locale.ROOT)) {
        Profile.STATUS_ACTIVE -> Color(0x3322C55E)
        Profile.STATUS_REVIEW -> Color(0x33F59E0B)
        Profile.STATUS_ARCHIVED -> Color(0x3364748B)
        else -> Color(0x3338BDF8)
    }
}

private fun statusBadgeFg(status: String): Color {
    return when (status.lowercase(Locale.ROOT)) {
        Profile.STATUS_ACTIVE -> Color(0xFF22C55E)
        Profile.STATUS_REVIEW -> Color(0xFFF59E0B)
        Profile.STATUS_ARCHIVED -> Color(0xFF94A3B8)
        else -> Color(0xFF38BDF8)
    }
}
