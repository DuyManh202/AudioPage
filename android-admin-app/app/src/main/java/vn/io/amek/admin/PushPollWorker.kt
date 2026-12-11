package vn.io.amek.admin

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

class PushPollWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : Worker(appContext, workerParams) {

    override fun doWork(): Result {
        return try {
            pollNow(applicationContext)
            Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }

    companion object {
        const val UNIQUE_WORK_NAME = "tuaudio_admin_push_poll"
        private const val API_EVENTS_BASE = "https://api.amek.io.vn/api/v1/admin/push/events?afterId="

        @Synchronized
        fun pollNow(context: Context) {
            val token = NotificationHelper.getAuthToken(context)
            if (token.isBlank()) return
            if (!NotificationHelper.hasNotificationPermission(context)) return

            val lastId = NotificationHelper.getLastEventId(context)
            val queryAfterId = if (lastId < 0L) 0L else lastId

            var conn: HttpURLConnection? = null
            try {
                val url = URL("$API_EVENTS_BASE$queryAfterId")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8_000
                    readTimeout = 8_000
                    setRequestProperty("Authorization", "Bearer $token")
                    setRequestProperty("Accept", "application/json")
                }

                val code = conn.responseCode
                if (code == HttpURLConnection.HTTP_UNAUTHORIZED || code == HttpURLConnection.HTTP_FORBIDDEN) {
                    return
                }
                if (code !in 200..299) return

                val body = BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { it.readText() }
                val json = JSONObject(body)
                if (!json.optBoolean("success", false)) return

                val latestEventId = json.optLong("latestEventId", queryAfterId)

                // Lần chạy đầu tiên: đồng bộ mốc ID mới nhất để không báo lại các sự kiện cũ trong quá khứ
                if (lastId < 0L) {
                    NotificationHelper.setLastEventId(context, latestEventId)
                    return
                }

                val events = json.optJSONArray("events")
                var maxSeenId = lastId
                if (events != null) {
                    for (i in 0 until events.length()) {
                        val ev = events.optJSONObject(i) ?: continue
                        val evId = ev.optLong("id", 0L)
                        if (evId <= lastId) continue
                        if (evId > maxSeenId) maxSeenId = evId

                        val evType = ev.optString("event_type", "general")
                        if (evType == "test" && NotificationHelper.isRecentLocalTest(context)) {
                            continue
                        }

                        val title = ev.optString("title", "Tú Audio Admin")
                        val evBody = ev.optString("body", "")
                        val targetUrl = ev.optString("url", "/admin/dashboard")

                        NotificationHelper.showHeadsUpNotification(
                            context = context,
                            title = title,
                            body = evBody,
                            targetUrl = targetUrl,
                            notificationId = (evId and 0x7FFFFFFF).toInt().coerceAtLeast(1000)
                        )
                    }
                }

                val nextCursor = maxOf(maxSeenId, latestEventId)
                if (nextCursor > lastId) {
                    NotificationHelper.setLastEventId(context, nextCursor)
                }
            } catch (_: Exception) {
                // Giữ im lặng khi mạng chập chờn
            } finally {
                conn?.disconnect()
            }
        }
    }
}
