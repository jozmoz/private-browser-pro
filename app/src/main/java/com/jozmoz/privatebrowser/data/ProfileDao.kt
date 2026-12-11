package com.jozmoz.privatebrowser.data

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface ProfileDao {
    @Query("SELECT * FROM profiles ORDER BY pinned DESC, lastLaunched DESC, createdAt DESC")
    fun getAllProfiles(): Flow<List<Profile>>

    @Query("SELECT * FROM profiles ORDER BY pinned DESC, lastLaunched DESC, createdAt DESC")
    suspend fun getAllProfilesOnce(): List<Profile>

    @Query("SELECT * FROM profiles WHERE id = :id")
    suspend fun getProfileById(id: String): Profile?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertProfile(profile: Profile)

    @Update
    suspend fun updateProfile(profile: Profile)

    @Query("UPDATE profiles SET pinned = :pinned WHERE id = :id")
    suspend fun updatePinned(id: String, pinned: Boolean)

    @Query("UPDATE profiles SET status = :status WHERE id = :id")
    suspend fun updateStatus(id: String, status: String)

    @Query("UPDATE profiles SET lastLaunched = :timestamp, status = :status WHERE id = :id")
    suspend fun markLaunched(id: String, timestamp: Long, status: String)

    @Query("UPDATE profiles SET proxyStatus = :proxyStatus, proxyLatencyMs = :latencyMs WHERE id = :id")
    suspend fun updateProxyTestResult(id: String, proxyStatus: String, latencyMs: Long)

    @Delete
    suspend fun deleteProfile(profile: Profile)

    @Query("DELETE FROM profiles WHERE id = :id")
    suspend fun deleteProfileById(id: String)

    @Query("DELETE FROM profiles")
    suspend fun deleteAllProfiles()
}
