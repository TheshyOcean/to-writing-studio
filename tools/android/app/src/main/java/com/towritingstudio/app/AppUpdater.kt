package com.towritingstudio.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import java.util.zip.ZipInputStream
import kotlin.math.roundToInt

class AppUpdater(
    private val activity: AppCompatActivity,
    private val onWebUpdated: () -> Unit
) {

    data class UpdateInfo(
        val versionName: String,
        val versionLabel: String,
        val versionCode: Int,
        val nativeVersion: Int,
        val commit: String,
        val buildTime: Long,
        val webUrl: String,
        val fallbackWebUrl: String,
        val webSha256: String,
        val webSize: Long,
        val apkUrl: String,
        val fallbackApkUrl: String,
        val sha256: String,
        val notes: String
    )

    private val prefs by lazy {
        activity.getSharedPreferences("tws_updater", Context.MODE_PRIVATE)
    }
    private val checking = AtomicBoolean(false)
    private val downloading = AtomicBoolean(false)
    private var pendingInstallApk: File? = null

    init {
        // When a newer APK is installed over an older one, discard any stale web hot-update overlay
        val storedApkCode = prefs.getInt("apk_version_code", 0)
        val storedApkTime = prefs.getLong("apk_build_time", 0L)
        if (storedApkCode != BuildConfig.VERSION_CODE || storedApkTime != BuildConfig.BUILD_TIME) {
            File(activity.filesDir, "web-update").deleteRecursively()
            File(activity.filesDir, "web-update-staging").deleteRecursively()
            prefs.edit()
                .putInt("apk_version_code", BuildConfig.VERSION_CODE)
                .putLong("apk_build_time", BuildConfig.BUILD_TIME)
                .putInt("applied_version_code", BuildConfig.VERSION_CODE)
                .putString("applied_version_label", BuildConfig.VERSION_LABEL)
                .putString("applied_commit", BuildConfig.GIT_COMMIT)
                .putLong("applied_build_time", BuildConfig.BUILD_TIME)
                .apply()
        }
    }

    fun currentVersionLabel(): String {
        return prefs.getString("applied_version_label", BuildConfig.VERSION_LABEL) ?: BuildConfig.VERSION_LABEL
    }

    fun checkForUpdate(manual: Boolean) {
        if (!checking.compareAndSet(false, true)) {
            if (manual) showToast("正在检查更新…")
            return
        }

        if (manual) showToast("正在检查更新…")

        Thread {
            try {
                val info = fetchManifestWithFallback()
                if (info == null) {
                    if (manual) showToast("暂时获取不到更新信息，请稍后再试")
                    return@Thread
                }
                if (isNewer(info)) {
                    activity.runOnUiThread {
                        if (!activity.isFinishing && !activity.isDestroyed) {
                            showUpdateDialog(info)
                        }
                    }
                } else if (manual) {
                    showToast("当前已是最新版本（${currentVersionLabel()}）")
                }
            } catch (_: Exception) {
                if (manual) showToast("检查更新失败，请检查网络连接")
            } finally {
                checking.set(false)
            }
        }.start()
    }

    fun onHostResume() {
        val apk = pendingInstallApk ?: return
        if (!apk.exists()) {
            pendingInstallApk = null
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.packageManager.canRequestPackageInstalls()) {
            pendingInstallApk = null
            launchInstaller(apk)
        }
    }

    private fun needsFullApk(info: UpdateInfo): Boolean {
        if (info.nativeVersion > BuildConfig.NATIVE_VERSION) return true
        return info.webUrl.isBlank() && info.fallbackWebUrl.isBlank()
    }

    private fun isNewer(info: UpdateInfo): Boolean {
        val hasTarget = info.webUrl.isNotBlank() || info.fallbackWebUrl.isNotBlank() ||
            info.apkUrl.isNotBlank() || info.fallbackApkUrl.isNotBlank()
        if (!hasTarget) return false
        if (info.nativeVersion > BuildConfig.NATIVE_VERSION) return true

        val localCode = prefs.getInt("applied_version_code", BuildConfig.VERSION_CODE)
        val localCommit = prefs.getString("applied_commit", BuildConfig.GIT_COMMIT) ?: BuildConfig.GIT_COMMIT
        val localTime = prefs.getLong("applied_build_time", BuildConfig.BUILD_TIME)

        if (info.versionCode > localCode) return true
        if (info.versionCode == localCode) {
            val sameCommit = info.commit.isNotBlank() && info.commit == localCommit
            if (!sameCommit && info.buildTime > localTime) return true
        }
        return false
    }

    private fun openFollowedConnection(
        rawUrl: String,
        connectMs: Int = 15_000,
        readMs: Int = 30_000,
        rangeStart: Long = 0L
    ): HttpURLConnection {
        var current = rawUrl
        var redirects = 0
        while (redirects < 6) {
            val conn = (URL(current).openConnection() as HttpURLConnection).apply {
                connectTimeout = connectMs
                readTimeout = readMs
                instanceFollowRedirects = false
                setRequestProperty("User-Agent", "ToWritingStudio-Android/${BuildConfig.VERSION_NAME}")
                setRequestProperty("Cache-Control", "no-cache")
                if (rangeStart > 0L) {
                    setRequestProperty("Range", "bytes=$rangeStart-")
                }
            }
            val code = conn.responseCode
            if (code in listOf(301, 302, 303, 307, 308)) {
                val loc = conn.getHeaderField("Location")
                conn.disconnect()
                if (loc.isNullOrBlank()) throw IllegalStateException("Empty redirect")
                current = URL(URL(current), loc).toString()
                redirects++
                continue
            }
            return conn
        }
        throw IllegalStateException("Too many redirects")
    }

    private fun fetchManifestWithFallback(): UpdateInfo? {
        val primary = BuildConfig.UPDATE_FEED_URL
        val fallback = BuildConfig.FALLBACK_UPDATE_FEED_URL
        // Try primary Railway Singapore mirror twice before falling back to GitHub
        val attempts = buildList {
            if (primary.isNotBlank()) {
                add(primary)
                add(primary)
            }
            if (fallback.isNotBlank() && fallback != primary) {
                add(fallback)
            }
        }
        for ((idx, url) in attempts.withIndex()) {
            try {
                val parsed = fetchManifest(url)
                if (parsed != null) return parsed
            } catch (_: Exception) {
                if (idx == 0) {
                    try { Thread.sleep(600L) } catch (_: InterruptedException) {}
                }
            }
        }
        return null
    }

    private fun fetchManifest(url: String): UpdateInfo? {
        val conn = openFollowedConnection(url, connectMs = 15_000, readMs = 20_000)
        try {
            if (conn.responseCode !in 200..299) return null
            val raw = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val json = JSONObject(raw)
            return UpdateInfo(
                versionName = json.optString("versionName", ""),
                versionLabel = json.optString("versionLabel", json.optString("versionName", "新版本")),
                versionCode = json.optInt("versionCode", 0),
                nativeVersion = json.optInt("nativeVersion", BuildConfig.NATIVE_VERSION),
                commit = json.optString("commit", ""),
                buildTime = json.optLong("buildTime", 0L),
                webUrl = json.optString("webUrl", ""),
                fallbackWebUrl = json.optString("fallbackWebUrl", ""),
                webSha256 = json.optString("webSha256", "").lowercase(),
                webSize = json.optLong("webSize", 0L),
                apkUrl = json.optString("apkUrl", ""),
                fallbackApkUrl = json.optString("fallbackApkUrl", ""),
                sha256 = json.optString("sha256", "").lowercase(),
                notes = json.optString("notes", "").trim()
            )
        } finally {
            conn.disconnect()
        }
    }

    private fun showUpdateDialog(info: UpdateInfo) {
        val fullApk = needsFullApk(info)
        val sizeHint = if (!fullApk && info.webSize > 0) {
            if (info.webSize < 1024L * 1024L) {
                String.format(" · 轻量热更 %.0f KB", info.webSize / 1024.0)
            } else {
                String.format(" · 轻量热更 %.1f MB", info.webSize / (1024.0 * 1024.0))
            }
        } else if (!fullApk) {
            " · 轻量热更"
        } else {
            " · 完整安装包"
        }

        val details = buildString {
            append("检测到新版本：${info.versionLabel}$sizeHint")
            if (info.commit.isNotBlank()) append(" (${info.commit})")
            if (info.notes.isNotBlank()) {
                append("\n\n")
                append(info.notes)
            }
        }
        AlertDialog.Builder(activity)
            .setTitle("发现新版本")
            .setMessage(details)
            .setPositiveButton("立即升级") { _, _ ->
                if (fullApk) startApkDownload(info) else startWebHotUpdate(info)
            }
            .setNegativeButton("稍后再说", null)
            .show()
    }

    private fun sha256OfFile(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        BufferedInputStream(FileInputStream(file), 64 * 1024).use { input ->
            val buf = ByteArray(64 * 1024)
            while (true) {
                val n = input.read(buf)
                if (n <= 0) break
                digest.update(buf, 0, n)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun parseContentRangeTotal(header: String?): Long {
        if (header.isNullOrBlank()) return -1L
        val slash = header.lastIndexOf('/')
        if (slash < 0) return -1L
        return header.substring(slash + 1).trim().toLongOrNull() ?: -1L
    }

    private fun downloadWithFallback(
        urls: List<String>,
        expectedSha256: String,
        targetFile: File,
        cancelled: AtomicBoolean,
        onProgress: (downloaded: Long, total: Long, speedBps: Long, retrying: Boolean) -> Unit
    ) {
        val tempFile = File(targetFile.parentFile, "${targetFile.name}.part")
        var lastError: Exception? = null
        val maxRetriesPerMirror = 4

        for (url in urls.filter { it.isNotBlank() }.distinct()) {
            tempFile.delete()
            var knownTotal = -1L

            for (attempt in 1..maxRetriesPerMirror) {
                if (cancelled.get()) {
                    tempFile.delete()
                    return
                }
                var conn: HttpURLConnection? = null
                try {
                    val existingBytes = if (tempFile.exists()) tempFile.length() else 0L
                    conn = openFollowedConnection(
                        rawUrl = url,
                        connectMs = 15_000,
                        readMs = 45_000,
                        rangeStart = existingBytes
                    )
                    val code = conn.responseCode
                    val resuming = existingBytes > 0L && code == 206
                    if (code !in 200..299) {
                        if (code == 416 && knownTotal > 0L && existingBytes >= knownTotal) {
                            // Already fully downloaded on disk
                        } else {
                            if (code == 416) tempFile.delete()
                            throw IllegalStateException("HTTP $code")
                        }
                    } else {
                        val total = if (resuming) {
                            val crTotal = parseContentRangeTotal(conn.getHeaderField("Content-Range"))
                            if (crTotal > 0L) crTotal
                            else if (conn.contentLengthLong > 0L) existingBytes + conn.contentLengthLong
                            else knownTotal
                        } else {
                            if (existingBytes > 0L) tempFile.delete()
                            conn.contentLengthLong
                        }
                        if (total > 0L) knownTotal = total

                        var downloaded = if (resuming) existingBytes else 0L
                        var lastUiAt = 0L
                        var speedWindowAt = System.currentTimeMillis()
                        var speedWindowBytes = downloaded
                        var currentSpeedBps = 0L

                        conn.inputStream.use { input ->
                            FileOutputStream(tempFile, resuming).use { output ->
                                val buf = ByteArray(64 * 1024)
                                while (true) {
                                    if (cancelled.get()) {
                                        tempFile.delete()
                                        return
                                    }
                                    val n = input.read(buf)
                                    if (n <= 0) break
                                    output.write(buf, 0, n)
                                    downloaded += n

                                    val now = System.currentTimeMillis()
                                    val dt = now - speedWindowAt
                                    if (dt >= 500L) {
                                        currentSpeedBps = ((downloaded - speedWindowBytes) * 1000L) / dt
                                        speedWindowAt = now
                                        speedWindowBytes = downloaded
                                    }
                                    if (now - lastUiAt >= 140L || (total > 0L && downloaded >= total)) {
                                        lastUiAt = now
                                        onProgress(downloaded, total, currentSpeedBps, false)
                                    }
                                }
                                output.flush()
                            }
                        }

                        if (knownTotal > 0L && downloaded < knownTotal) {
                            throw IllegalStateException("连接中断，已收到 $downloaded/$knownTotal")
                        }
                    }

                    val actualSha = sha256OfFile(tempFile)
                    if (expectedSha256.isNotBlank() && actualSha != expectedSha256) {
                        tempFile.delete()
                        throw IllegalStateException("文件校验失败")
                    }

                    if (targetFile.exists()) targetFile.delete()
                    if (!tempFile.renameTo(targetFile)) {
                        tempFile.copyTo(targetFile, overwrite = true)
                        tempFile.delete()
                    }
                    return
                } catch (e: Exception) {
                    lastError = e
                    if (cancelled.get()) {
                        tempFile.delete()
                        return
                    }
                    val curSize = if (tempFile.exists()) tempFile.length() else 0L
                    if (attempt < maxRetriesPerMirror) {
                        onProgress(curSize, knownTotal, 0L, true)
                        try { Thread.sleep(900L * attempt) } catch (_: InterruptedException) {}
                    }
                } finally {
                    conn?.disconnect()
                }
            }
            tempFile.delete()
        }
        throw lastError ?: IllegalStateException("下载失败")
    }

    private fun formatSpeed(bps: Long): String {
        if (bps <= 0L) return ""
        return if (bps >= 1024L * 1024L) {
            String.format(" · %.2f MB/s", bps / (1024.0 * 1024.0))
        } else {
            String.format(" · %.0f KB/s", bps / 1024.0)
        }
    }

    private fun createProgressDialog(title: String, cancelled: AtomicBoolean): Triple<AlertDialog, TextView, ProgressBar> {
        val density = activity.resources.displayMetrics.density
        val pad = (20 * density).roundToInt()

        val statusText = TextView(activity).apply {
            text = "正在连接加速节点…"
            textSize = 14f
        }
        val progressBar = ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = true
            max = 100
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = (12 * density).roundToInt()
            }
        }
        val box = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(pad, pad, pad, pad / 2)
            addView(statusText)
            addView(progressBar)
        }
        val dialog = AlertDialog.Builder(activity)
            .setTitle(title)
            .setView(box)
            .setCancelable(false)
            .setNegativeButton("取消") { _, _ -> cancelled.set(true) }
            .create()
        return Triple(dialog, statusText, progressBar)
    }

    private fun startWebHotUpdate(info: UpdateInfo) {
        if (!downloading.compareAndSet(false, true)) {
            showToast("正在更新中…")
            return
        }
        val cancelled = AtomicBoolean(false)
        val (dialog, statusText, progressBar) = createProgressDialog("正在热更新 ${info.versionLabel}", cancelled)
        dialog.show()

        Thread {
            val cacheDir = File(activity.cacheDir, "updates").apply { mkdirs() }
            val zipFile = File(cacheDir, "web-core.zip")
            val stagingDir = File(activity.filesDir, "web-update-staging")
            val liveDir = File(activity.filesDir, "web-update")
            val backupDir = File(activity.filesDir, "web-update-prev")

            try {
                downloadWithFallback(
                    urls = listOf(info.webUrl, info.fallbackWebUrl),
                    expectedSha256 = info.webSha256,
                    targetFile = zipFile,
                    cancelled = cancelled
                ) { downloaded, total, speedBps, retrying ->
                    val mb = downloaded / (1024.0 * 1024.0)
                    val pct = if (total > 0) ((downloaded * 100) / total).toInt().coerceIn(0, 100) else -1
                    val spd = formatSpeed(speedBps)
                    activity.runOnUiThread {
                        if (retrying) {
                            statusText.text = String.format("网络波动，正在断点续传（已下 %.2f MB）…", mb)
                        } else if (pct >= 0) {
                            val totalMb = total / (1024.0 * 1024.0)
                            progressBar.isIndeterminate = false
                            progressBar.progress = pct
                            statusText.text = String.format("已下载 %.2f / %.2f MB（%d%%）%s", mb, totalMb, pct, spd)
                        } else {
                            statusText.text = String.format("已下载 %.2f MB%s…", mb, spd)
                        }
                    }
                }
                if (cancelled.get()) return@Thread

                activity.runOnUiThread {
                    progressBar.isIndeterminate = true
                    statusText.text = "正在校验并应用更新…"
                }

                stagingDir.deleteRecursively()
                stagingDir.mkdirs()
                unzipSafely(zipFile, stagingDir)
                zipFile.delete()

                if (!File(stagingDir, "mobile.html").isFile) {
                    stagingDir.deleteRecursively()
                    throw IllegalStateException("更新包缺少入口文件")
                }

                // Atomic swap with rollback protection
                backupDir.deleteRecursively()
                if (liveDir.exists() && !liveDir.renameTo(backupDir)) {
                    liveDir.deleteRecursively()
                }
                if (!stagingDir.renameTo(liveDir)) {
                    if (backupDir.exists()) backupDir.renameTo(liveDir)
                    throw IllegalStateException("写入更新目录失败")
                }
                backupDir.deleteRecursively()

                prefs.edit()
                    .putInt("applied_version_code", info.versionCode)
                    .putString("applied_version_label", info.versionLabel)
                    .putString("applied_commit", info.commit)
                    .putLong("applied_build_time", info.buildTime)
                    .apply()

                activity.runOnUiThread {
                    if (dialog.isShowing) dialog.dismiss()
                    Toast.makeText(activity, "已更新至 ${info.versionLabel}", Toast.LENGTH_SHORT).show()
                    onWebUpdated()
                }
            } catch (e: Exception) {
                zipFile.delete()
                stagingDir.deleteRecursively()
                if (!cancelled.get()) {
                    activity.runOnUiThread {
                        if (dialog.isShowing) dialog.dismiss()
                        Toast.makeText(activity, "热更新失败：${e.message ?: "网络异常"}", Toast.LENGTH_LONG).show()
                    }
                }
            } finally {
                downloading.set(false)
                activity.runOnUiThread {
                    if (dialog.isShowing) dialog.dismiss()
                }
            }
        }.start()
    }

    private fun unzipSafely(zipFile: File, destDir: File) {
        val canonicalDest = destDir.canonicalPath + File.separator
        ZipInputStream(BufferedInputStream(FileInputStream(zipFile))).use { zis ->
            val buf = ByteArray(16 * 1024)
            while (true) {
                val entry = zis.nextEntry ?: break
                val outFile = File(destDir, entry.name)
                val canonicalOut = outFile.canonicalPath
                if (!canonicalOut.startsWith(canonicalDest)) {
                    throw SecurityException("Illegal zip entry: ${entry.name}")
                }
                if (entry.isDirectory) {
                    outFile.mkdirs()
                } else {
                    outFile.parentFile?.mkdirs()
                    FileOutputStream(outFile).use { fos ->
                        while (true) {
                            val n = zis.read(buf)
                            if (n <= 0) break
                            fos.write(buf, 0, n)
                        }
                    }
                }
                zis.closeEntry()
            }
        }
    }

    private fun startApkDownload(info: UpdateInfo) {
        if (!downloading.compareAndSet(false, true)) {
            showToast("正在下载更新中…")
            return
        }
        val cancelled = AtomicBoolean(false)
        val (dialog, statusText, progressBar) = createProgressDialog("正在下载 ${info.versionLabel}", cancelled)
        dialog.show()

        Thread {
            val dir = File(activity.cacheDir, "updates").apply { mkdirs() }
            val targetFile = File(dir, "update.apk")

            try {
                downloadWithFallback(
                    urls = listOf(info.apkUrl, info.fallbackApkUrl),
                    expectedSha256 = info.sha256,
                    targetFile = targetFile,
                    cancelled = cancelled
                ) { downloaded, total, speedBps, retrying ->
                    val mb = downloaded / (1024.0 * 1024.0)
                    val pct = if (total > 0) ((downloaded * 100) / total).toInt().coerceIn(0, 100) else -1
                    val spd = formatSpeed(speedBps)
                    activity.runOnUiThread {
                        if (retrying) {
                            statusText.text = String.format("网络波动，正在断点续传（已下 %.1f MB）…", mb)
                        } else if (pct >= 0) {
                            val totalMb = total / (1024.0 * 1024.0)
                            progressBar.isIndeterminate = false
                            progressBar.progress = pct
                            statusText.text = String.format("已下载 %.1f / %.1f MB（%d%%）%s", mb, totalMb, pct, spd)
                        } else {
                            statusText.text = String.format("已下载 %.1f MB%s…", mb, spd)
                        }
                    }
                }
                if (cancelled.get()) return@Thread

                activity.runOnUiThread {
                    if (dialog.isShowing) dialog.dismiss()
                    installApk(targetFile)
                }
            } catch (e: Exception) {
                if (!cancelled.get()) {
                    activity.runOnUiThread {
                        if (dialog.isShowing) dialog.dismiss()
                        Toast.makeText(activity, "下载失败：${e.message ?: "网络异常"}", Toast.LENGTH_LONG).show()
                    }
                }
            } finally {
                downloading.set(false)
                activity.runOnUiThread {
                    if (dialog.isShowing) dialog.dismiss()
                }
            }
        }.start()
    }

    private fun installApk(apkFile: File) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
            pendingInstallApk = apkFile
            AlertDialog.Builder(activity)
                .setTitle("需要安装权限")
                .setMessage("安装包已下载完成。请在接下来的系统页面中开启「允许来自此来源的应用」，返回后将自动继续安装。")
                .setPositiveButton("去开启") { _, _ ->
                    val intent = Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:${activity.packageName}")
                    )
                    activity.startActivity(intent)
                }
                .setNegativeButton("取消") { _, _ -> pendingInstallApk = null }
                .show()
            return
        }
        launchInstaller(apkFile)
    }

    private fun launchInstaller(apkFile: File) {
        try {
            val contentUri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                apkFile
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(activity, "无法调起安装程序：${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun showToast(message: String) {
        activity.runOnUiThread {
            Toast.makeText(activity, message, Toast.LENGTH_SHORT).show()
        }
    }
}
