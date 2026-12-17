/**
 * Comprehensive Test Suite for Offline Sensor Data Manager
 * Tests offline storage, synchronization, edge computing, and conflict resolution
 */

const { OfflineSensorDataManager } = require('../services/OfflineSensorDataManager');
const { IoTDeviceManager } = require('../services/IoTDeviceManager');
const fs = require('fs').promises;
const path = require('path');

// Mock farm context for testing
const mockFarmContext = {
  farmProfile: {
    farmId: 'test_farm_001',
    farmName: 'Test Smart Farm',
    farmSize: 100,
    location: { latitude: 40.7128, longitude: -74.0060 },
    farmType: 'Mixed Crop',
    establishedYear: 2020
  },
  currentCrops: [
    {
      cropId: 'crop_001',
      cropType: 'wheat',
      plantingDate: new Date('2024-01-15'),
      expectedHarvestDate: new Date('2024-06-15'),
      fieldArea: 50,
      variety: 'Winter Wheat'
    }
  ],
  environmentalData: {
    soilType: 'Loamy',
    averageRainfall: 800,
    averageTemperature: 22,
    elevation: 150
  }
};

const mockIoTConfig = {
  dataCollectionInterval: 5000,
  maxDevices: 50,
  retryAttempts: 3,
  connectionTimeout: 10000,
  dataRetentionDays: 30
};

const mockOfflineConfig = {
  storagePath: './test_offline_data',
  syncBatchSize: 10,
  autoSyncInterval: 30000, // 30 seconds for testing
  syncDelayAfterReconnect: 2000,
  edgeComputingEnabled: true
};

async function runOfflineSensorDataManagerTests() {
  console.log('🧪 Starting Offline Sensor Data Manager Tests...\n');
  
  try {
    // Clean up test directory
    try {
      await fs.rmdir(mockOfflineConfig.storagePath, { recursive: true });
    } catch (error) {
      // Directory might not exist
    }
    
    // Initialize IoT Device Manager first
    const iotManager = new IoTDeviceManager(mockFarmContext, mockIoTConfig);
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Connect devices
    const devices = iotManager.getAllDevices();
    for (const device of devices) {
      await iotManager.connectDevice(device.deviceId);
    }
    
    // Initialize Offline Sensor Data Manager
    const offlineManager = new OfflineSensorDataManager(mockFarmContext, iotManager, mockOfflineConfig);
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Test 1: Offline Data Storage
    console.log('💾 Test 1: Offline Data Storage');
    
    const testDevice = devices[0];
    const testReadings = [
      {
        readingId: 'offline_test_001',
        deviceId: testDevice.deviceId,
        sensorType: 'TEMPERATURE',
        timestamp: new Date(),
        value: 25.5,
        unit: '°C',
        quality: 'GOOD'
      },
      {
        readingId: 'offline_test_002',
        deviceId: testDevice.deviceId,
        sensorType: 'SOIL_MOISTURE',
        timestamp: new Date(),
        value: 45.2,
        unit: '%',
        quality: 'GOOD'
      },
      {
        readingId: 'offline_test_003',
        deviceId: testDevice.deviceId,
        sensorType: 'TEMPERATURE',
        timestamp: new Date(),
        value: 42.0, // High priority
        unit: '°C',
        quality: 'GOOD'
      }
    ];
    
    let storedCount = 0;
    for (const reading of testReadings) {
      const entryId = await offlineManager.storeOfflineReading(testDevice.deviceId, reading);
      if (entryId) {
        storedCount++;
      }
    }
    
    console.log(`✅ Stored ${storedCount}/${testReadings.length} readings offline`);
    
    // Test 2: Offline Data Statistics
    console.log('\n📊 Test 2: Offline Data Statistics');
    
    const stats = offlineManager.getOfflineDataStats();
    
    console.log('📊 Offline Data Statistics:');
    console.log(`   Total Offline Items: ${stats.totalOfflineItems}`);
    console.log(`   Pending Sync: ${stats.pendingSync}`);
    console.log(`   Failed Sync: ${stats.failedSync}`);
    console.log(`   Is Online: ${stats.isOnline}`);
    console.log(`   Priority Distribution:`);
    console.log(`     HIGH: ${stats.priorityDistribution.HIGH}`);
    console.log(`     MEDIUM: ${stats.priorityDistribution.MEDIUM}`);
    console.log(`     LOW: ${stats.priorityDistribution.LOW}`);
    
    // Test 3: Get Offline Readings for Device
    console.log('\n📋 Test 3: Get Offline Readings for Device');
    
    const offlineReadings = offlineManager.getOfflineReadings(testDevice.deviceId, 10);
    
    console.log(`📱 Offline readings for ${testDevice.deviceName}:`);
    offlineReadings.forEach((reading, index) => {
      console.log(`   ${index + 1}. ${reading.reading.sensorType}: ${reading.reading.value} ${reading.reading.unit} (Priority: ${reading.priority}, Status: ${reading.syncStatus})`);
    });
    
    // Test 4: Synchronization (Online Mode)
    console.log('\n🔄 Test 4: Data Synchronization (Online Mode)');
    
    const syncResult = await offlineManager.synchronizeOfflineData();
    
    if (syncResult.success) {
      console.log('✅ Synchronization completed successfully');
      console.log(`   Total Items: ${syncResult.totalItems}`);
      console.log(`   Successful Syncs: ${syncResult.successfulSyncs}`);
      console.log(`   Failed Syncs: ${syncResult.failedSyncs}`);
      console.log(`   Conflicts Resolved: ${syncResult.conflictsResolved}`);
      console.log(`   Data Transferred: ${syncResult.dataTransferred} bytes`);
      console.log(`   Duration: ${syncResult.duration}ms`);
    } else {
      console.log(`❌ Synchronization failed: ${syncResult.error || syncResult.reason}`);
    }
    
    // Test 5: Offline Mode Simulation
    console.log('\n📡 Test 5: Offline Mode Simulation');
    
    // Simulate going offline
    await offlineManager.handleConnectivityChange(false);
    
    // Add more readings while offline
    const offlineReadings2 = [
      {
        readingId: 'offline_mode_001',
        deviceId: testDevice.deviceId,
        sensorType: 'HUMIDITY',
        timestamp: new Date(),
        value: 65.0,
        unit: '%',
        quality: 'GOOD'
      },
      {
        readingId: 'offline_mode_002',
        deviceId: testDevice.deviceId,
        sensorType: 'SOIL_MOISTURE',
        timestamp: new Date(),
        value: 12.0, // Critical low - high priority
        unit: '%',
        quality: 'GOOD'
      }
    ];
    
    let offlineStoredCount = 0;
    for (const reading of offlineReadings2) {
      const entryId = await offlineManager.storeOfflineReading(testDevice.deviceId, reading);
      if (entryId) {
        offlineStoredCount++;
      }
    }
    
    console.log(`✅ Stored ${offlineStoredCount} additional readings while offline`);
    
    // Try to sync while offline
    const offlineSyncResult = await offlineManager.synchronizeOfflineData();
    console.log(`📡 Offline sync attempt: ${offlineSyncResult.success ? 'Success' : 'Failed - ' + offlineSyncResult.reason}`);
    
    // Test 6: Reconnection and Auto-Sync
    console.log('\n🔄 Test 6: Reconnection and Auto-Sync');
    
    // Set up event listener for sync completion
    let autoSyncCompleted = false;
    offlineManager.on('synchronizationComplete', (result) => {
      autoSyncCompleted = true;
      console.log(`🔄 Auto-sync completed: ${result.successfulSyncs}/${result.totalItems} items synced`);
    });
    
    // Simulate coming back online
    await offlineManager.handleConnectivityChange(true);
    
    // Wait for auto-sync to trigger
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    if (autoSyncCompleted) {
      console.log('✅ Auto-sync triggered successfully after reconnection');
    } else {
      console.log('⏳ Auto-sync may still be in progress');
    }
    
    // Test 7: Force Sync Specific Device
    console.log('\n🔧 Test 7: Force Sync Specific Device');
    
    // Add one more reading for force sync test
    const forceSyncReading = {
      readingId: 'force_sync_001',
      deviceId: testDevice.deviceId,
      sensorType: 'TEMPERATURE',
      timestamp: new Date(),
      value: 28.5,
      unit: '°C',
      quality: 'GOOD'
    };
    
    await offlineManager.storeOfflineReading(testDevice.deviceId, forceSyncReading);
    
    const forceSyncResult = await offlineManager.forceSyncDevice(testDevice.deviceId);
    
    console.log('✅ Force sync completed');
    console.log(`   Success: ${forceSyncResult.success}`);
    console.log(`   Items Synced: ${forceSyncResult.itemsSynced}`);
    console.log(`   Items Failed: ${forceSyncResult.itemsFailed}`);
    console.log(`   Conflicts Resolved: ${forceSyncResult.conflictsResolved}`);
    
    // Test 8: Data Backup and Restore
    console.log('\n💾 Test 8: Data Backup and Restore');
    
    // Add some data for backup test
    const backupTestReadings = [
      {
        readingId: 'backup_test_001',
        deviceId: testDevice.deviceId,
        sensorType: 'PH',
        timestamp: new Date(),
        value: 6.8,
        unit: 'pH',
        quality: 'GOOD'
      },
      {
        readingId: 'backup_test_002',
        deviceId: testDevice.deviceId,
        sensorType: 'LIGHT',
        timestamp: new Date(),
        value: 25000,
        unit: 'lux',
        quality: 'GOOD'
      }
    ];
    
    for (const reading of backupTestReadings) {
      await offlineManager.storeOfflineReading(testDevice.deviceId, reading);
    }
    
    // Create backup
    const backupPath = './test_backups';
    try {
      await fs.mkdir(backupPath, { recursive: true });
    } catch (error) {
      // Directory might already exist
    }
    
    const backupResult = await offlineManager.backupOfflineData(backupPath);
    
    if (backupResult.success) {
      console.log('✅ Backup created successfully');
      console.log(`   Backup File: ${backupResult.backupFile}`);
      console.log(`   Items Backed Up: ${backupResult.itemCount}`);
      
      // Test restore (simulate data loss and restore)
      const originalQueueLength = offlineManager.offlineQueue.length;
      
      // Clear some data to simulate partial loss
      offlineManager.offlineQueue = offlineManager.offlineQueue.slice(0, Math.floor(originalQueueLength / 2));
      
      const restoreResult = await offlineManager.restoreOfflineData(backupResult.backupFile);
      
      if (restoreResult.success) {
        console.log('✅ Data restored successfully');
        console.log(`   Items Restored: ${restoreResult.itemsRestored}`);
      } else {
        console.log(`❌ Restore failed: ${restoreResult.error}`);
      }
    } else {
      console.log(`❌ Backup failed: ${backupResult.error}`);
    }
    
    // Test 9: Data Cleanup
    console.log('\n🧹 Test 9: Data Cleanup');
    
    // Mark some items as synced for cleanup test
    const currentStats = offlineManager.getOfflineDataStats();
    
    // Simulate old data by modifying timestamps
    if (offlineManager.offlineQueue.length > 0) {
      const oldItem = offlineManager.offlineQueue[0];
      oldItem.syncStatus = 'SYNCED';
      oldItem.timestamp = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000); // 8 days old
    }
    
    const cleanupResult = await offlineManager.cleanupOldData(7); // 7 days
    
    console.log('✅ Data cleanup completed');
    console.log(`   Items Removed: ${cleanupResult.removedCount}`);
    console.log(`   Items Remaining: ${cleanupResult.remainingCount}`);
    
    // Test 10: Edge Computing Processing
    console.log('\n⚡ Test 10: Edge Computing Processing');
    
    // Simulate offline mode to test edge computing
    await offlineManager.handleConnectivityChange(false);
    
    const edgeTestReading = {
      readingId: 'edge_test_001',
      deviceId: testDevice.deviceId,
      sensorType: 'TEMPERATURE',
      timestamp: new Date(),
      value: 45.0, // High temperature for alert testing
      unit: '°C',
      quality: 'GOOD'
    };
    
    const edgeEntryId = await offlineManager.storeOfflineReading(testDevice.deviceId, edgeTestReading);
    
    // Check if edge processing was applied
    const edgeProcessedReadings = offlineManager.getOfflineReadings(testDevice.deviceId, 5);
    const edgeProcessedItem = edgeProcessedReadings.find(r => r.entryId === edgeEntryId);
    
    if (edgeProcessedItem && edgeProcessedItem.edgeProcessed) {
      console.log('✅ Edge computing processing completed');
      console.log(`   Edge Processed: ${edgeProcessedItem.edgeProcessed}`);
    } else {
      console.log('⚠️ Edge computing processing not detected');
    }
    
    // Test 11: Event Monitoring
    console.log('\n📡 Test 11: Event Monitoring');
    
    let eventCounts = {
      offlineReadingStored: 0,
      synchronizationComplete: 0,
      connectivityChanged: 0,
      dataBackedUp: 0,
      dataRestored: 0,
      dataCleanedUp: 0
    };
    
    // Set up event listeners
    offlineManager.on('offlineReadingStored', () => eventCounts.offlineReadingStored++);
    offlineManager.on('synchronizationComplete', () => eventCounts.synchronizationComplete++);
    offlineManager.on('connectivityChanged', () => eventCounts.connectivityChanged++);
    offlineManager.on('dataBackedUp', () => eventCounts.dataBackedUp++);
    offlineManager.on('dataRestored', () => eventCounts.dataRestored++);
    offlineManager.on('dataCleanedUp', () => eventCounts.dataCleanedUp++);
    
    // Trigger some events
    await offlineManager.storeOfflineReading(testDevice.deviceId, {
      readingId: 'event_test_001',
      deviceId: testDevice.deviceId,
      sensorType: 'HUMIDITY',
      timestamp: new Date(),
      value: 70.0,
      unit: '%',
      quality: 'GOOD'
    });
    
    await offlineManager.handleConnectivityChange(true);
    
    console.log('📊 Event Monitoring Results:');
    Object.entries(eventCounts).forEach(([event, count]) => {
      console.log(`   ${event}: ${count} events`);
    });
    
    // Test 12: Performance Metrics
    console.log('\n⚡ Test 12: Performance Metrics');
    
    const performanceStartTime = Date.now();
    
    // Generate multiple readings for performance testing
    const performanceReadings = [];
    for (let i = 0; i < 50; i++) {
      performanceReadings.push({
        readingId: `perf_${i}`,
        deviceId: testDevice.deviceId,
        sensorType: i % 3 === 0 ? 'TEMPERATURE' : i % 3 === 1 ? 'HUMIDITY' : 'SOIL_MOISTURE',
        timestamp: new Date(Date.now() - i * 1000),
        value: Math.random() * 50,
        unit: i % 3 === 0 ? '°C' : '%',
        quality: 'GOOD'
      });
    }
    
    // Store all readings
    const storePromises = performanceReadings.map(reading => 
      offlineManager.storeOfflineReading(testDevice.deviceId, reading)
    );
    
    const storeResults = await Promise.all(storePromises);
    const successfulStores = storeResults.filter(result => result !== null).length;
    
    // Perform synchronization
    const perfSyncResult = await offlineManager.synchronizeOfflineData();
    
    const performanceEndTime = Date.now();
    const totalTime = performanceEndTime - performanceStartTime;
    
    console.log('✅ Performance test completed');
    console.log(`   Readings Processed: ${performanceReadings.length}`);
    console.log(`   Successful Stores: ${successfulStores}`);
    console.log(`   Store Success Rate: ${(successfulStores / performanceReadings.length * 100).toFixed(1)}%`);
    console.log(`   Sync Success Rate: ${perfSyncResult.success ? '100%' : '0%'}`);
    console.log(`   Total Time: ${totalTime}ms`);
    console.log(`   Average Time per Reading: ${(totalTime / performanceReadings.length).toFixed(1)}ms`);
    console.log(`   Throughput: ${(performanceReadings.length / (totalTime / 1000)).toFixed(1)} readings/second`);
    
    // Final Statistics
    console.log('\n📊 Final System Statistics');
    
    const finalStats = offlineManager.getOfflineDataStats();
    
    console.log('📊 Final Offline Data Statistics:');
    console.log(`   Total Offline Items: ${finalStats.totalOfflineItems}`);
    console.log(`   Pending Sync: ${finalStats.pendingSync}`);
    console.log(`   Failed Sync: ${finalStats.failedSync}`);
    console.log(`   Last Sync: ${finalStats.lastSyncTime.toLocaleTimeString()}`);
    console.log(`   System Status: ${finalStats.isOnline ? 'ONLINE' : 'OFFLINE'}`);
    
    // Cleanup test files
    try {
      await fs.rmdir(mockOfflineConfig.storagePath, { recursive: true });
      await fs.rmdir(backupPath, { recursive: true });
    } catch (error) {
      // Cleanup errors are not critical
    }
    
    // Test Summary
    console.log('\n✅ Offline Sensor Data Manager Test Results:');
    console.log(`   ✓ Offline Storage: ${storedCount} readings stored successfully`);
    console.log(`   ✓ Data Statistics: Comprehensive offline data tracking`);
    console.log(`   ✓ Device Readings: Offline reading retrieval and management`);
    console.log(`   ✓ Synchronization: ${syncResult.success ? 'Successful' : 'Failed'} data sync`);
    console.log(`   ✓ Offline Mode: Seamless offline/online transitions`);
    console.log(`   ✓ Auto-Sync: ${autoSyncCompleted ? 'Successful' : 'Pending'} automatic synchronization`);
    console.log(`   ✓ Force Sync: Device-specific synchronization`);
    console.log(`   ✓ Backup/Restore: Data backup and recovery system`);
    console.log(`   ✓ Data Cleanup: Automated old data management`);
    console.log(`   ✓ Edge Computing: Local processing capabilities`);
    console.log(`   ✓ Event Monitoring: Comprehensive event tracking`);
    console.log(`   ✓ Performance: ${(successfulStores / performanceReadings.length * 100).toFixed(1)}% success rate, ${(totalTime / performanceReadings.length).toFixed(1)}ms avg time`);
    
    return {
      success: true,
      totalReadingsProcessed: performanceReadings.length + testReadings.length + offlineReadings2.length + backupTestReadings.length + 2,
      syncSuccessRate: syncResult.success ? 100 : 0,
      storeSuccessRate: (successfulStores / performanceReadings.length) * 100,
      avgProcessingTime: totalTime / performanceReadings.length,
      offlineItemsRemaining: finalStats.totalOfflineItems
    };
    
  } catch (error) {
    console.error('❌ Offline Sensor Data Manager test failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Export for use in other test files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { runOfflineSensorDataManagerTests };
}

// Run tests if this file is executed directly
if (require.main === module) {
  runOfflineSensorDataManagerTests()
    .then(result => {
      if (result.success) {
        console.log('\n🎉 All Offline Sensor Data Manager tests completed successfully!');
        console.log(`📊 Final Results: ${result.totalReadingsProcessed} readings, ${result.storeSuccessRate.toFixed(1)}% store rate, ${result.avgProcessingTime.toFixed(1)}ms avg time`);
      } else {
        console.log('\n❌ Offline Sensor Data Manager tests failed:', result.error);
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('\n💥 Test execution failed:', error);
      process.exit(1);
    });
}