package com.example

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.test.core.app.ApplicationProvider
import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Robolectric Android device-readiness, lifecycle, manifest, Play policy, and Schema v6
 * persistence verification tests for Update 2.8.5.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class MainActivityAndAccessibilityRobolectricTest {

  @Test
  fun mainActivityCompletesFullLifecycleAndRegistersPredictiveBackDispatcher() {
    val controller = Robolectric.buildActivity(MainActivity::class.java)
    val activity = controller.setup().get()

    assertNotNull(activity)
    assertFalse(activity.isFinishing)
    assertTrue(
      "MainActivity must register an enabled OnBackPressedCallback for modal/sheet back handling",
      activity.onBackPressedDispatcher.hasEnabledCallbacks()
    )

    // Simulate backgrounding, returning to foreground, stopping, and process destruction
    controller.pause().resume().stop().destroy()
    assertTrue(activity.isDestroyed)
  }

  @Test
  fun manifestEnforcesLeastPrivilegePermissionsAndPlayPolicyAppMetadata() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val appName = context.getString(R.string.app_name)

    // Google Play policy: app title must be <= 30 characters and non-empty
    assertTrue("app_name must not be blank", appName.isNotBlank())
    assertTrue("app_name must be <= 30 chars for Play policy, got ${appName.length}", appName.length <= 30)

    val pkgInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.packageManager.getPackageInfo(
        context.packageName,
        PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong())
      )
    } else {
      @Suppress("DEPRECATION")
      context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
    }

    val requested = pkgInfo.requestedPermissions?.toSet() ?: emptySet()
    val androidSystemPermissions = requested.filter { it.startsWith("android.permission.") }.toSet()
    assertEquals(
      "App must declare strictly least-privilege Android system permissions (INTERNET + VIBRATE only)",
      setOf(Manifest.permission.INTERNET, Manifest.permission.VIBRATE),
      androidSystemPermissions
    )

    // Verify Predictive Back opt-in is declared in AndroidManifest.xml
    val manifestFile = File("src/main/AndroidManifest.xml")
    assertTrue("Expected src/main/AndroidManifest.xml to exist", manifestFile.exists())
    val manifestXml = manifestFile.readText()
    assertTrue(
      "Manifest must opt into Predictive Back via android:enableOnBackInvokedCallback=\"true\"",
      manifestXml.contains("android:enableOnBackInvokedCallback=\"true\"")
    )
    assertFalse(
      "Manifest must not declare removed notification or Bluetooth permissions",
      manifestXml.contains("POST_NOTIFICATIONS") || manifestXml.contains("BLUETOOTH")
    )
  }

  @Test
  fun buildVersionMetadataMatchesUpdate285Release() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val pkgInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.packageManager.getPackageInfo(
        context.packageName,
        PackageManager.PackageInfoFlags.of(0L)
      )
    } else {
      @Suppress("DEPRECATION")
      context.packageManager.getPackageInfo(context.packageName, 0)
    }

    assertEquals("2.8.5", pkgInfo.versionName)
    assertEquals(21L, pkgInfo.longVersionCode)
  }

  @Test
  fun saveStorageManagerPersistsAndRecoversSchemaV6AccessibilityAndLateGamePayload() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val storage = SaveStorageManager(context)
    try {
      storage.clearSave()

      val payloadV6 = JSONObject().apply {
        put("saveVersion", 6)
        put("fish", 1.25e18)
        put("runFish", 4.8e17)
        put("lifetimeFish", 9.5e18)
        put("glacierLevel", 142)
        put("totalRebirths", 100)
        put("prestigeShards", 8292)
        put(
          "accessibility",
          JSONObject().apply {
            put("reducedMotion", "on")
            put("highContrast", true)
            put("largeText", true)
          }
        )
      }.toString()

      assertTrue("Synchronous Schema v6 save should succeed", storage.saveSync(payloadV6))
      val loaded = storage.loadSave()
      assertEquals(payloadV6, loaded)

      val parsed = JSONObject(loaded)
      assertEquals(6, parsed.getInt("saveVersion"))
      assertEquals(100, parsed.getInt("totalRebirths"))
      assertEquals(142, parsed.getInt("glacierLevel"))
      val a11y = parsed.getJSONObject("accessibility")
      assertEquals("on", a11y.getString("reducedMotion"))
      assertTrue(a11y.getBoolean("highContrast"))
      assertTrue(a11y.getBoolean("largeText"))

      // Verify health JSON reports primary slot intact
      val health = JSONObject(storage.getHealthJson())
      assertTrue(health.getBoolean("hasPrimary"))

      // Write a second valid save to populate backup slot, then corrupt primary to verify atomic recovery
      val payloadV6Updated = JSONObject(payloadV6).apply {
        put("glacierLevel", 145)
        put("totalRebirths", 101)
      }.toString()
      assertTrue(storage.saveSync(payloadV6Updated))

      // Corrupt primary SharedPreferences and verify recovery from atomic backup file
      context.getSharedPreferences(SaveStorageManager.PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(SaveStorageManager.KEY_SAVE_STATE, "{corrupted-truncated-json")
        .commit()

      val recoveredFromBackup = storage.loadSaveDetailed()
      assertTrue("Corrupted primary must recover cleanly from backup slot", recoveredFromBackup.recovered)
      assertEquals("backup", recoveredFromBackup.source)
      val backupJson = JSONObject(recoveredFromBackup.data)
      assertEquals(6, backupJson.getInt("saveVersion"))
      assertEquals(145, backupJson.getInt("glacierLevel"))
      assertTrue(backupJson.getJSONObject("accessibility").getBoolean("highContrast"))

      // Corrupt both SharedPreferences and primary backup file to verify secondary last_good recovery
      context.getSharedPreferences(SaveStorageManager.PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(SaveStorageManager.KEY_SAVE_STATE, "{bad-primary")
        .commit()
      val backupFile = File(context.filesDir, SaveStorageManager.BACKUP_FILENAME)
      assertTrue("Backup save file should exist on disk", backupFile.exists())
      backupFile.writeText("{bad-backup")

      val recoveredFromLastGood = storage.loadSaveDetailed()
      assertTrue("Double corruption must recover from last_good snapshot", recoveredFromLastGood.recovered)
      assertEquals("last_good", recoveredFromLastGood.source)
      val lastGoodJson = JSONObject(recoveredFromLastGood.data)
      assertEquals(6, lastGoodJson.getInt("saveVersion"))
      assertEquals(142, lastGoodJson.getInt("glacierLevel"))
      assertTrue(lastGoodJson.getJSONObject("accessibility").getBoolean("largeText"))
    } finally {
      storage.clearSave()
      storage.shutdown()
    }
  }
}
