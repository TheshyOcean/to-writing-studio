package com.towritingstudio.app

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
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.roundToInt

class AppUpdater(private val activity: AppCompatActivity) {

    data class UpdateInfo(
        val versionName: String,
        val versionLabel: String,
        val versionCode: Int,
        val commit: String,
        val buildTime: Long,
        val apkUrl: String,
        val sha256: String,
        val notes: String
    )

    private val checking = AtomicBoolean(false)
    private val downloading = AtomicBoolean(false)
    private var pendingInstallApk: File? = null

    fun checkForUpdate(manual: Boolean) {
        if (!checking.compareAndSet(false, true)) {
            if (manual) {
                activity.runOnUiThread {
                    Toast.makeText(activity, "正在检查更新…", Toast.LENGTH_SHORT).show()
                }
            }
            return
        }

        if (manual) {
            activity.runOnUiThread {
                Toast.makeText(activity, "正在检查更新…", Toast.LENGTH_SHORT).show()
            }
        }

        Thread {
            try {
                val info = fetchManifest(BuildConfig.UPDATE_FEED_URL)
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
                    showToast("当前已是最新版本（${BuildConfig.VERSION_LABEL}）")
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

    private fun isNewer(info: UpdateInfo): Boolean {
        if (info.apkUrl.isBlank()) return false
        if (info.versionCode > BuildConfig.VERSION_CODE) return true
        if (info.versionCode == BuildConfig.VERSION_CODE) {
            val sameCommit = info.commit.isNotBlank() && info.commit == BuildConfig.GIT_COMMIT
            if (!sameCommit && info.buildTime > BuildConfig.BUILD_TIME) return true
        }
        return false
    }

    private fun openFollowedConnection(rawUrl: String): HttpURLConnection {
        var current = rawUrl
        var redirects = 0
        while (redirects < 6) {
            val conn = (URL(current).openConnection() as HttpURLConnection).apply {
                connectTimeout = 12_000
                readTimeout = 20_000
                instanceFollowRedirects = false
                setRequestProperty("User-Agent", "ToWritingStudio-Android/${BuildConfig.VERSION_NAME}")
                setRequestProperty("Cache-Control", "no-cache")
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

    private fun fetchManifest(url: String): UpdateInfo? {
        val conn = openFollowedConnection(url)
        try {
            if (conn.responseCode !in 200..299) return null
            val raw = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val json = JSONObject(raw)
            return UpdateInfo(
                versionName = json.optString("versionName", ""),
                versionLabel = json.optString("versionLabel", json.optString("versionName", "新版本")),
                versionCode = json.optInt("versionCode", 0),
                commit = json.optString("commit", ""),
                buildTime = json.optLong("buildTime", 0L),
                apkUrl = json.optString("apkUrl", ""),
                sha256 = json.optString("sha256", "").lowercase(),
                notes = json.optString("notes", "").trim()
            )
        } finally {
            conn.disconnect()
        }
    }

    private fun showUpdateDialog(info: UpdateInfo) {
        val details = buildString {
            append("检测到新版本：${info.versionLabel}")
            if (info.commit.isNotBlank()) append(" (${info.commit})")
            if (info.notes.isNotBlank()) {
                append("\n\n")
                append(info.notes)
            }
        }
        AlertDialog.Builder(activity)
            .setTitle("发现新版本")
            .setMessage(details)
            .setPositiveButton("立即升级") { _, _ -> startDownload(info) }
            .setNegativeButton("稍后再说", null)
            .show()
    }

    private fun startDownload(info: UpdateInfo) {
        if (!downloading.compareAndSet(false, true)) {
            showToast("正在下载更新中…")
            return
        }

        val cancelled = AtomicBoolean(false)
        val density = activity.resources.displayMetrics.density
        val pad = (20 * density).roundToInt()

        val statusText = TextView(activity).apply {
            text = "正在连接服务器…"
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
            .setTitle("正在下载 ${info.versionLabel}")
            .setView(box)
            .setCancelable(false)
            .setNegativeButton("取消") { _, _ -> cancelled.set(true) }
            .create()
        dialog.show()

        Thread {
            val dir = File(activity.cacheDir, "updates").apply { mkdirs() }
            val tempFile = File(dir, "update.apk.part")
            val targetFile = File(dir, "update.apk")
            var conn: HttpURLConnection? = null

            try {
                conn = openFollowedConnection(info.apkUrl)
                if (conn.responseCode !in 200..299) {
                    throw IllegalStateException("HTTP ${conn.responseCode}")
                }
                val total = conn.contentLengthLong
                val digest = MessageDigest.getInstance("SHA-256")
                var downloaded = 0L
                var lastUiAt = 0L

                conn.inputStream.use { input ->
                    FileOutputStream(tempFile).use { output ->
                        val buf = ByteArray(16 * 1024)
                        while (true) {
                            if (cancelled.get()) {
                                tempFile.delete()
                                return@Thread
                            }
                            val n = input.read(buf)
                            if (n <= 0) break
                            output.write(buf, 0, n)
                            digest.update(buf, 0, n)
                            downloaded += n

                            val now = System.currentTimeMillis()
                            if (now - lastUiAt >= 120L || (total > 0 && downloaded >= total)) {
                                lastUiAt = now
                                val mb = downloaded / (1024.0 * 1024.0)
                                val pct = if (total > 0) ((downloaded * 100) / total).toInt().coerceIn(0, 100) else -1
                                activity.runOnUiThread {
                                    if (pct >= 0) {
                                        val totalMb = total / (1024.0 * 1024.0)
                                        progressBar.isIndeterminate = false
                                        progressBar.progress = pct
                                        statusText.text = String.format("已下载 %.1f / %.1f MB（%d%%）", mb, totalMb, pct)
                                    } else {
                                        statusText.text = String.format("已下载 %.1f MB…", mb)
                                    }
                                }
                            }
                        }
                        output.flush()
                    }
                }

                val actualSha = digest.digest().joinToString("") { "%02x".format(it) }
                if (info.sha256.isNotBlank() && actualSha != info.sha256) {
                    tempFile.delete()
                    throw IllegalStateException("安装包校验失败，请重试")
                }

                if (targetFile.exists()) targetFile.delete()
                if (!tempFile.renameTo(targetFile)) {
                    tempFile.copyTo(targetFile, overwrite = true)
                    tempFile.delete()
                }

                activity.runOnUiThread {
                    if (dialog.isShowing) dialog.dismiss()
                    installApk(targetFile)
                }
            } catch (e: Exception) {
                tempFile.delete()
                if (!cancelled.get()) {
                    activity.runOnUiThread {
                        if (dialog.isShowing) dialog.dismiss()
                        Toast.makeText(activity, "下载失败：${e.message ?: "网络异常"}", Toast.LENGTH_LONG).show()
                    }
                }
            } finally {
                conn?.disconnect()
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
