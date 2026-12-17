/**
 * Offline Sensor Data Manager for Smart Farming Intelligence
 *
 * This service manages offline data storage, synchronization, edge computing,
 * and conflict resolution for IoT sensor data in remote farming environments.
 */

const { EventEmitter } = require("events");
const fs = require("fs").promises;
const path = require("path");

class OfflineSensorDataManager extends EventEmitter {
  constructor(farmContext, iotDeviceManager, config) {
    super();
    this.farmContext = farmContext;
    this.iotDeviceManager = iotDeviceManager;
    this.config = config;
    this.offlineStorage = new OfflineStorage(config.storagePath);
    this.syncEngine = new SynchronizationEngine(config);
    this.edgeComputing = new EdgeComputingEngine(config);
    this.conflictResolver = new ConflictResolver(config);
    this.isOnline = true;
    this.pendingSyncData = new Map();
    this.offlineQueue = [];
    this.lastSyncTimestamp = new Date();
    this.initializeOfflineManager();
  }

  /**
   * Initialize the Offline Sensor Data Manager
   */
  async initializeOfflineManager() {
    console.log(
      `💾 Initializing Offline Sensor Data Manager for farm ${this.farmContext.farmProfile.farmId}`
    );

    try {
      // Initialize offline storage
      await this.offlineStorage.initialize();

      // Initialize synchronization engine
      await this.syncEngine.initialize();

      // Initialize edge computing capabilities
      await this.edgeComputing.initialize();

      // Set up connectivity monitoring
      this.setupConnectivityMonitoring();

      // Set up automatic synchronization
      this.setupAutoSync();

      // Load pending sync data
      await this.loadPendingSyncData();

      console.log("✅ Offline Sensor Data Manager initialized successfully");
    } catch (error) {
      console.error(
        "❌ Offline Sensor Data Manager initialization failed:",
        error
      );
      throw error;
    }
  }

  /**
   * Store sensor reading offline
   */
  async storeOfflineReading(deviceId, reading) {
    try {
      const offlineEntry = {
        entryId: `offline_${Date.now()}_${Math.random()
          .toString(36)
          .substr(2, 9)}`,
        deviceId,
        reading,
        timestamp: new Date(),
        syncStatus: "PENDING",
        retryCount: 0,
        priority: this.calculatePriority(reading),
        edgeProcessed: false,
      };

      // Store in offline storage
      await this.offlineStorage.storeReading(offlineEntry);

      // Add to offline queue
      this.offlineQueue.push(offlineEntry);

      // Process with edge computing if enabled
      if (this.config.edgeComputingEnabled) {
        await this.edgeComputing.processReading(offlineEntry);
        offlineEntry.edgeProcessed = true;
      }

      console.log(
        `💾 Stored offline reading: ${reading.sensorType} = ${reading.value} ${reading.unit} (Device: ${deviceId})`
      );

      this.emit("offlineReadingStored", { deviceId, reading, offlineEntry });

      return offlineEntry.entryId;
    } catch (error) {
      console.error(
        `❌ Failed to store offline reading from device ${deviceId}:`,
        error
      );
      return null;
    }
  }

  /**
   * Synchronize offline data with online systems
   */
  async synchronizeOfflineData() {
    if (!this.isOnline) {
      console.log("📡 Cannot synchronize - system is offline");
      return { success: false, reason: "OFFLINE" };
    }

    const syncStartTime = Date.now();

    try {
      console.log(
        `🔄 Starting offline data synchronization (${this.offlineQueue.length} items pending)`
      );

      const syncResult = {
        syncId: `sync_${Date.now()}`,
        startTime: new Date(),
        totalItems: this.offlineQueue.length,
        successfulSyncs: 0,
        failedSyncs: 0,
        conflictsResolved: 0,
        dataTransferred: 0,
        errors: [],
      };

      // Sort queue by priority and timestamp
      const sortedQueue = [...this.offlineQueue].sort((a, b) => {
        if (a.priority !== b.priority) {
          return b.priority - a.priority; // Higher priority first
        }
        const aTime =
          a.timestamp instanceof Date
            ? a.timestamp.getTime()
            : new Date(a.timestamp).getTime();
        const bTime =
          b.timestamp instanceof Date
            ? b.timestamp.getTime()
            : new Date(b.timestamp).getTime();
        return aTime - bTime; // Older first
      });

      // Process items in batches
      const batchSize = this.config.syncBatchSize || 50;
      for (let i = 0; i < sortedQueue.length; i += batchSize) {
        const batch = sortedQueue.slice(i, i + batchSize);
        const batchResult = await this.syncBatch(batch);

        syncResult.successfulSyncs += batchResult.successful;
        syncResult.failedSyncs += batchResult.failed;
        syncResult.conflictsResolved += batchResult.conflicts;
        syncResult.dataTransferred += batchResult.dataSize;
        syncResult.errors.push(...batchResult.errors);
      }

      // Update sync status
      syncResult.endTime = new Date();
      syncResult.duration = Date.now() - syncStartTime;
      syncResult.success = syncResult.failedSyncs === 0;

      // Update last sync timestamp
      this.lastSyncTimestamp = new Date();

      // Clean up successfully synced items
      await this.cleanupSyncedItems(syncResult);

      console.log(
        `✅ Synchronization completed: ${syncResult.successfulSyncs}/${syncResult.totalItems} items synced (${syncResult.duration}ms)`
      );

      this.emit("synchronizationComplete", syncResult);

      return syncResult;
    } catch (error) {
      console.error("❌ Synchronization failed:", error);
      return {
        success: false,
        error: error.message,
        duration: Date.now() - syncStartTime,
      };
    }
  }

  /**
   * Handle connectivity changes
   */
  async handleConnectivityChange(isOnline) {
    const previousState = this.isOnline;
    this.isOnline = isOnline;

    console.log(`📡 Connectivity changed: ${isOnline ? "ONLINE" : "OFFLINE"}`);

    if (isOnline && !previousState) {
      // Just came online - trigger synchronization
      console.log(
        "🔄 Connection restored - starting automatic synchronization"
      );
      setTimeout(() => {
        this.synchronizeOfflineData();
      }, this.config.syncDelayAfterReconnect || 5000);
    } else if (!isOnline && previousState) {
      // Just went offline - switch to offline mode
      console.log("💾 Connection lost - switching to offline mode");
      await this.switchToOfflineMode();
    }

    this.emit("connectivityChanged", { isOnline, previousState });
  }

  /**
   * Get offline data statistics
   */
  getOfflineDataStats() {
    const stats = {
      totalOfflineItems: this.offlineQueue.length,
      pendingSync: this.offlineQueue.filter(
        (item) => item.syncStatus === "PENDING"
      ).length,
      failedSync: this.offlineQueue.filter(
        (item) => item.syncStatus === "FAILED"
      ).length,
      lastSyncTime: this.lastSyncTimestamp,
      isOnline: this.isOnline,
      storageUsed: 0,
      oldestPendingItem: null,
      priorityDistribution: {
        HIGH: 0,
        MEDIUM: 0,
        LOW: 0,
      },
    };

    // Calculate priority distribution
    this.offlineQueue.forEach((item) => {
      const priority = this.getPriorityLabel(item.priority);
      stats.priorityDistribution[priority]++;
    });

    // Find oldest pending item
    const pendingItems = this.offlineQueue.filter(
      (item) => item.syncStatus === "PENDING"
    );
    if (pendingItems.length > 0) {
      stats.oldestPendingItem = pendingItems.reduce((oldest, item) =>
        item.timestamp < oldest.timestamp ? item : oldest
      );
    }

    return stats;
  }

  /**
   * Force synchronization of specific device data
   */
  async forceSyncDevice(deviceId) {
    const deviceItems = this.offlineQueue.filter(
      (item) => item.deviceId === deviceId
    );

    if (deviceItems.length === 0) {
      return {
        success: true,
        message: "No offline data for device",
        itemsSynced: 0,
      };
    }

    console.log(
      `🔄 Force syncing ${deviceItems.length} items for device ${deviceId}`
    );

    const syncResult = await this.syncBatch(deviceItems);

    return {
      success: syncResult.failed === 0,
      itemsSynced: syncResult.successful,
      itemsFailed: syncResult.failed,
      conflictsResolved: syncResult.conflicts,
    };
  }

  /**
   * Get offline readings for a specific device
   */
  getOfflineReadings(deviceId, limit = 100) {
    return this.offlineQueue
      .filter((item) => item.deviceId === deviceId)
      .sort((a, b) => {
        const aTime =
          a.timestamp instanceof Date
            ? a.timestamp.getTime()
            : new Date(a.timestamp).getTime();
        const bTime =
          b.timestamp instanceof Date
            ? b.timestamp.getTime()
            : new Date(b.timestamp).getTime();
        return bTime - aTime;
      })
      .slice(0, limit)
      .map((item) => ({
        entryId: item.entryId,
        reading: item.reading,
        timestamp: item.timestamp,
        syncStatus: item.syncStatus,
        priority: this.getPriorityLabel(item.priority),
        edgeProcessed: item.edgeProcessed,
      }));
  }

  /**
   * Backup offline data to external storage
   */
  async backupOfflineData(backupPath) {
    try {
      const backupData = {
        farmId: this.farmContext.farmProfile.farmId,
        backupTimestamp: new Date(),
        offlineQueue: this.offlineQueue,
        lastSyncTimestamp: this.lastSyncTimestamp,
        stats: this.getOfflineDataStats(),
      };

      const backupFile = path.join(
        backupPath,
        `offline_backup_${Date.now()}.json`
      );
      await fs.writeFile(backupFile, JSON.stringify(backupData, null, 2));

      console.log(`💾 Offline data backed up to: ${backupFile}`);

      this.emit("dataBackedUp", {
        backupFile,
        itemCount: this.offlineQueue.length,
      });

      return { success: true, backupFile, itemCount: this.offlineQueue.length };
    } catch (error) {
      console.error("❌ Backup failed:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Restore offline data from backup
   */
  async restoreOfflineData(backupFile) {
    try {
      const backupData = JSON.parse(await fs.readFile(backupFile, "utf8"));

      // Validate backup data
      if (backupData.farmId !== this.farmContext.farmProfile.farmId) {
        throw new Error("Backup file is for a different farm");
      }

      // Merge with existing data (avoid duplicates)
      const existingIds = new Set(
        this.offlineQueue.map((item) => item.entryId)
      );
      const newItems = backupData.offlineQueue.filter(
        (item) => !existingIds.has(item.entryId)
      );

      this.offlineQueue.push(...newItems);

      console.log(`📥 Restored ${newItems.length} items from backup`);

      this.emit("dataRestored", { backupFile, itemsRestored: newItems.length });

      return { success: true, itemsRestored: newItems.length };
    } catch (error) {
      console.error("❌ Restore failed:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Clean up old offline data
   */
  async cleanupOldData(maxAge = 7) {
    // days
    const cutoffDate = new Date(Date.now() - maxAge * 24 * 60 * 60 * 1000);
    const initialCount = this.offlineQueue.length;

    // Remove old synced items
    this.offlineQueue = this.offlineQueue.filter((item) => {
      if (item.syncStatus === "SYNCED" && item.timestamp < cutoffDate) {
        return false;
      }
      return true;
    });

    const removedCount = initialCount - this.offlineQueue.length;

    if (removedCount > 0) {
      console.log(`🧹 Cleaned up ${removedCount} old offline items`);
      this.emit("dataCleanedUp", {
        removedCount,
        remainingCount: this.offlineQueue.length,
      });
    }

    return { removedCount, remainingCount: this.offlineQueue.length };
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  async syncBatch(batch) {
    const result = {
      successful: 0,
      failed: 0,
      conflicts: 0,
      dataSize: 0,
      errors: [],
    };

    for (const item of batch) {
      try {
        // Check for conflicts
        const conflict = await this.conflictResolver.checkForConflicts(item);

        if (conflict) {
          const resolution = await this.conflictResolver.resolveConflict(
            conflict
          );
          if (resolution.success) {
            result.conflicts++;
          } else {
            result.failed++;
            result.errors.push(
              `Conflict resolution failed for ${item.entryId}`
            );
            continue;
          }
        }

        // Simulate sync to online system
        const syncSuccess = await this.syncToOnlineSystem(item);

        if (syncSuccess) {
          item.syncStatus = "SYNCED";
          item.syncTimestamp = new Date();
          result.successful++;
          result.dataSize += this.calculateDataSize(item);
        } else {
          item.syncStatus = "FAILED";
          item.retryCount++;
          result.failed++;
          result.errors.push(`Sync failed for ${item.entryId}`);
        }
      } catch (error) {
        item.syncStatus = "FAILED";
        item.retryCount++;
        result.failed++;
        result.errors.push(`Error syncing ${item.entryId}: ${error.message}`);
      }
    }

    return result;
  }

  async syncToOnlineSystem(item) {
    // Simulate network call to sync data
    await new Promise((resolve) =>
      setTimeout(resolve, 100 + Math.random() * 200)
    );

    // Simulate occasional failures
    return Math.random() > 0.05; // 95% success rate
  }

  calculatePriority(reading) {
    // Calculate priority based on sensor type and value criticality
    let priority = 1; // Default LOW

    if (reading.sensorType === "TEMPERATURE") {
      if (reading.value > 40 || reading.value < 5) {
        priority = 3; // HIGH
      } else if (reading.value > 35 || reading.value < 10) {
        priority = 2; // MEDIUM
      }
    } else if (reading.sensorType === "SOIL_MOISTURE") {
      if (reading.value < 15 || reading.value > 85) {
        priority = 3; // HIGH
      } else if (reading.value < 25 || reading.value > 75) {
        priority = 2; // MEDIUM
      }
    }

    return priority;
  }

  getPriorityLabel(priority) {
    const labels = { 1: "LOW", 2: "MEDIUM", 3: "HIGH" };
    return labels[priority] || "LOW";
  }

  calculateDataSize(item) {
    // Estimate data size in bytes
    return JSON.stringify(item).length;
  }

  setupConnectivityMonitoring() {
    // Simulate connectivity monitoring
    setInterval(() => {
      // Randomly simulate connectivity changes for testing
      if (Math.random() < 0.02) {
        // 2% chance per check
        this.handleConnectivityChange(!this.isOnline);
      }
    }, 10000); // Check every 10 seconds
  }

  setupAutoSync() {
    // Auto-sync every configured interval when online
    setInterval(async () => {
      if (this.isOnline && this.offlineQueue.length > 0) {
        await this.synchronizeOfflineData();
      }
    }, this.config.autoSyncInterval || 300000); // Default 5 minutes
  }

  async switchToOfflineMode() {
    console.log(
      "💾 Switching to offline mode - enabling local storage and edge processing"
    );

    // Enable edge computing for local processing
    this.edgeComputing.enableOfflineMode();

    // Set up offline data collection from IoT devices
    this.iotDeviceManager.on("sensorReading", async (event) => {
      await this.storeOfflineReading(event.deviceId, event.reading);
    });
  }

  async loadPendingSyncData() {
    // Load any previously stored offline data
    const storedData = await this.offlineStorage.loadPendingData();
    if (storedData && storedData.length > 0) {
      this.offlineQueue.push(...storedData);
      console.log(`📥 Loaded ${storedData.length} pending offline items`);
    }
  }

  async cleanupSyncedItems(syncResult) {
    // Remove successfully synced items from queue
    const syncedIds = new Set();

    this.offlineQueue.forEach((item) => {
      if (item.syncStatus === "SYNCED") {
        syncedIds.add(item.entryId);
      }
    });

    this.offlineQueue = this.offlineQueue.filter(
      (item) => !syncedIds.has(item.entryId)
    );

    // Update offline storage
    await this.offlineStorage.updatePendingData(this.offlineQueue);
  }
}

// Supporting classes
class OfflineStorage {
  constructor(storagePath) {
    this.storagePath = storagePath || "./offline_data";
  }

  async initialize() {
    try {
      await fs.mkdir(this.storagePath, { recursive: true });
      console.log(`💾 Offline storage initialized at: ${this.storagePath}`);
    } catch (error) {
      console.error("❌ Failed to initialize offline storage:", error);
    }
  }

  async storeReading(offlineEntry) {
    const filename = path.join(
      this.storagePath,
      `${offlineEntry.entryId}.json`
    );
    await fs.writeFile(filename, JSON.stringify(offlineEntry, null, 2));
  }

  async loadPendingData() {
    try {
      const files = await fs.readdir(this.storagePath);
      const pendingData = [];

      for (const file of files) {
        if (file.endsWith(".json")) {
          const filePath = path.join(this.storagePath, file);
          const data = JSON.parse(await fs.readFile(filePath, "utf8"));
          if (data.syncStatus === "PENDING") {
            pendingData.push(data);
          }
        }
      }

      return pendingData;
    } catch (error) {
      console.error("❌ Failed to load pending data:", error);
      return [];
    }
  }

  async updatePendingData(offlineQueue) {
    // This would update the persistent storage
    console.log(
      `💾 Updated offline storage with ${offlineQueue.length} pending items`
    );
  }
}

class SynchronizationEngine {
  constructor(config) {
    this.config = config;
  }

  async initialize() {
    console.log("🔄 Synchronization Engine initialized");
  }
}

class EdgeComputingEngine {
  constructor(config) {
    this.config = config;
    this.isOfflineMode = false;
  }

  async initialize() {
    console.log("⚡ Edge Computing Engine initialized");
  }

  async processReading(offlineEntry) {
    // Perform local edge processing
    const processing = {
      processedAt: new Date(),
      localAnalysis: this.performLocalAnalysis(offlineEntry.reading),
      alerts: this.checkLocalAlerts(offlineEntry.reading),
      recommendations: this.generateLocalRecommendations(offlineEntry.reading),
    };

    offlineEntry.edgeProcessing = processing;

    return processing;
  }

  enableOfflineMode() {
    this.isOfflineMode = true;
    console.log("⚡ Edge computing enabled for offline mode");
  }

  performLocalAnalysis(reading) {
    // Simple local analysis
    return {
      trend: "STABLE",
      quality: "GOOD",
      anomaly: false,
    };
  }

  checkLocalAlerts(reading) {
    const alerts = [];

    if (reading.sensorType === "TEMPERATURE" && reading.value > 40) {
      alerts.push({ type: "HIGH_TEMPERATURE", severity: "WARNING" });
    }

    if (reading.sensorType === "SOIL_MOISTURE" && reading.value < 15) {
      alerts.push({ type: "LOW_MOISTURE", severity: "CRITICAL" });
    }

    return alerts;
  }

  generateLocalRecommendations(reading) {
    const recommendations = [];

    if (reading.sensorType === "SOIL_MOISTURE" && reading.value < 20) {
      recommendations.push("Consider irrigation");
    }

    if (reading.sensorType === "TEMPERATURE" && reading.value > 35) {
      recommendations.push("Monitor for heat stress");
    }

    return recommendations;
  }
}

class ConflictResolver {
  constructor(config) {
    this.config = config;
  }

  async checkForConflicts(item) {
    // Simulate conflict detection
    if (Math.random() < 0.05) {
      // 5% chance of conflict
      return {
        type: "TIMESTAMP_CONFLICT",
        item: item,
        conflictingData: {
          /* mock conflicting data */
        },
      };
    }
    return null;
  }

  async resolveConflict(conflict) {
    // Simulate conflict resolution
    console.log(`🔧 Resolving conflict: ${conflict.type}`);

    // Simple resolution strategy: use latest timestamp
    return {
      success: true,
      resolution: "LATEST_WINS",
      resolvedData: conflict.item,
    };
  }
}

module.exports = { OfflineSensorDataManager };
