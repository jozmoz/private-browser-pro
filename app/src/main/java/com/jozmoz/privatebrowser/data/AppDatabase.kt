package com.jozmoz.privatebrowser.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Database(entities = [Profile::class], version = 3, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun profileDao(): ProfileDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getInstance(context: Context): AppDatabase {
            val appContext = context.applicationContext
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    appContext,
                    AppDatabase::class.java,
                    "private_browser_db"
                )
                    .addMigrations(MIGRATION_1_2, migration2To3(appContext))
                    .build()
                    .also { INSTANCE = it }
            }
        }

        /**
         * Schema is unchanged from v1->v2; [Profile.proxyUser] / [Profile.proxyPass]
         * are deprecated and cleared deterministically in [migration2To3].
         */
        val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                // Handled cleanly in migration2To3 when upgrading past v2.
            }
        }

        fun migration2To3(appContext: Context): Migration = object : Migration(2, 3) {
            override fun migrate(db: SupportSQLiteDatabase) {
                val existingColumns = mutableSetOf<String>()
                db.query("PRAGMA table_info(profiles)").use { cursor ->
                    val nameIdx = cursor.getColumnIndex("name")
                    while (cursor.moveToNext()) {
                        if (nameIdx >= 0) {
                            cursor.getString(nameIdx)?.let { existingColumns.add(it) }
                        }
                    }
                }

                if ("groupName" !in existingColumns) {
                    db.execSQL("ALTER TABLE profiles ADD COLUMN groupName TEXT NOT NULL DEFAULT ''")
                }
                if ("status" !in existingColumns) {
                    db.execSQL("ALTER TABLE profiles ADD COLUMN status TEXT NOT NULL DEFAULT 'ready'")
                }
                if ("pinned" !in existingColumns) {
                    db.execSQL("ALTER TABLE profiles ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0")
                }
                if ("startupUrls" !in existingColumns) {
                    db.execSQL("ALTER TABLE profiles ADD COLUMN startupUrls TEXT NOT NULL DEFAULT ''")
                }
                if ("createdAt" !in existingColumns) {
                    db.execSQL("ALTER TABLE profiles ADD COLUMN createdAt INTEGER NOT NULL DEFAULT 0")
                }
                if ("proxyStatus" !in existingColumns) {
                    db.execSQL("ALTER TABLE profiles ADD COLUMN proxyStatus TEXT NOT NULL DEFAULT 'untested'")
                }
                if ("proxyLatencyMs" !in existingColumns) {
                    db.execSQL("ALTER TABLE profiles ADD COLUMN proxyLatencyMs INTEGER NOT NULL DEFAULT 0")
                }

                // Backfill multi-tab startupUrls and createdAt from existing v1/v2 data
                db.execSQL(
                    "UPDATE profiles SET startupUrls = startupUrl WHERE startupUrls = '' AND startupUrl != ''"
                )
                db.execSQL(
                    "UPDATE profiles SET createdAt = lastLaunched WHERE createdAt = 0 AND lastLaunched > 0"
                )

                // Synchronously migrate any remaining plaintext proxy credentials into
                // AndroidKeyStore-backed ProxyCredentialStore before any DAO query runs.
                if ("proxyUser" in existingColumns && "proxyPass" in existingColumns) {
                    val movedIds = mutableListOf<String>()
                    db.query("SELECT id, proxyUser, proxyPass FROM profiles").use { cursor ->
                        val idIdx = cursor.getColumnIndex("id")
                        val userIdx = cursor.getColumnIndex("proxyUser")
                        val passIdx = cursor.getColumnIndex("proxyPass")
                        while (cursor.moveToNext()) {
                            val id = if (idIdx >= 0) cursor.getString(idIdx) else null
                            if (id.isNullOrBlank()) continue
                            val user = if (userIdx >= 0) cursor.getString(userIdx).orEmpty() else ""
                            val pass = if (passIdx >= 0) cursor.getString(passIdx).orEmpty() else ""
                            if (user.isNotEmpty() || pass.isNotEmpty()) {
                                ProxyCredentialStore.saveCredentials(appContext, id, user, pass)
                                movedIds.add(id)
                            }
                        }
                    }
                    for (id in movedIds) {
                        db.execSQL(
                            "UPDATE profiles SET proxyUser = '', proxyPass = '' WHERE id = ?",
                            arrayOf<Any>(id)
                        )
                    }
                }
            }
        }
    }
}
