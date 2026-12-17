/**
 * Sensor Data Analyzer for Smart Farming Intelligence
 * 
 * This service provides automated sensor data analysis with real-time threshold
 * monitoring, automated response triggers, and predictive maintenance capabilities.
 */

const { EventEmitter } = require('events');

class SensorDataAnalyzer extends EventEmitter {
  constructor(farmContext, iotDeviceManager, config) {
    super();
    this.farmContext = farmContext;
    this.iotDeviceManager = iotDeviceManager;
    this.config = config;
    this.analysisRules = new Map();
    this.alertHistory = [];
    this.automatedResponses = new Map();
    this.dataFusionEngine = new DataFusionEngine();
    this.predictiveMaintenanceEngine = new PredictiveMaintenanceEngine();
    this.initializeAnalyzer();
  }

  /**
   * Initialize the Sensor Data Analyzer
   */
  async initializeAnalyzer() {
    console.log(`🔬 Initializing Sensor Data Analyzer for farm ${this.farmContext.farmProfile.farmId}`);
    
    try {
      // Load analysis rules
      await this.loadAnalysisRules();
      
      // Initialize automated response system
      await this.initializeAutomatedResponses();
      
      // Set up real-time monitoring
      this.setupRealTimeMonitoring();
      
      // Initialize data fusion engine
      await this.dataFusionEngine.initialize();
      
      // Initialize predictive maintenance
      await this.predictiveMaintenanceEngine.initialize(this.iotDeviceManager);
      
      console.log('✅ Sensor Data Analyzer initialized successfully');
      
    } catch (error) {
      console.error('❌ Sensor Data Analyzer initialization failed:', error);
      throw error;
    }
  }

  /**
   * Analyze real-time sensor reading
   */
  async analyzeSensorReading(deviceId, reading) {
    try {
      const analysisResult = {
        readingId: reading.readingId,
        deviceId,
        analysisTimestamp: new Date(),
        thresholdAnalysis: null,
        anomalyDetection: null,
        trendAnalysis: null,
        correlationAnalysis: null,
        recommendations: [],
        alertsTriggered: [],
        automatedActionsTriggered: []
      };

      // 1. Threshold Analysis
      analysisResult.thresholdAnalysis = await this.performThresholdAnalysis(deviceId, reading);
      
      // 2. Anomaly Detection
      analysisResult.anomalyDetection = await this.detectAnomalies(deviceId, reading);
      
      // 3. Trend Analysis
      analysisResult.trendAnalysis = await this.analyzeTrends(deviceId, reading);
      
      // 4. Multi-sensor Correlation Analysis
      analysisResult.correlationAnalysis = await this.analyzeCorrelations(deviceId, reading);
      
      // 5. Generate Recommendations
      analysisResult.recommendations = await this.generateRecommendations(analysisResult);
      
      // 6. Check for Alert Triggers
      analysisResult.alertsTriggered = await this.checkAlertTriggers(analysisResult);
      
      // 7. Execute Automated Responses
      analysisResult.automatedActionsTriggered = await this.executeAutomatedResponses(analysisResult);
      
      // Emit analysis complete event
      this.emit('analysisComplete', {
        deviceId,
        reading,
        analysisResult
      });
      
      return analysisResult;
      
    } catch (error) {
      console.error(`❌ Failed to analyze sensor reading from device ${deviceId}:`, error);
      return null;
    }
  }

  /**
   * Perform batch analysis on multiple readings
   */
  async performBatchAnalysis(readings) {
    const batchResults = {
      batchId: `batch_${Date.now()}`,
      analysisTimestamp: new Date(),
      totalReadings: readings.length,
      deviceSummary: new Map(),
      overallTrends: {},
      systemHealthScore: 0,
      criticalAlerts: [],
      recommendations: []
    };

    try {
      console.log(`🔄 Performing batch analysis on ${readings.length} readings`);
      
      // Analyze each reading
      const analysisPromises = readings.map(reading => 
        this.analyzeSensorReading(reading.deviceId, reading)
      );
      
      const individualResults = await Promise.all(analysisPromises);
      
      // Aggregate results by device
      for (const result of individualResults) {
        if (result) {
          const deviceId = result.deviceId;
          if (!batchResults.deviceSummary.has(deviceId)) {
            batchResults.deviceSummary.set(deviceId, {
              deviceId,
              readingsAnalyzed: 0,
              alertsCount: 0,
              anomaliesCount: 0,
              averageQuality: 0,
              trends: {}
            });
          }
          
          const deviceSummary = batchResults.deviceSummary.get(deviceId);
          deviceSummary.readingsAnalyzed++;
          deviceSummary.alertsCount += result.alertsTriggered.length;
          deviceSummary.anomaliesCount += result.anomalyDetection.anomaliesDetected;
        }
      }
      
      // Calculate overall system health
      batchResults.systemHealthScore = this.calculateSystemHealthScore(batchResults);
      
      // Generate batch recommendations
      batchResults.recommendations = await this.generateBatchRecommendations(batchResults);
      
      console.log(`✅ Batch analysis completed: ${batchResults.systemHealthScore.toFixed(1)}% system health`);
      
      this.emit('batchAnalysisComplete', batchResults);
      
      return batchResults;
      
    } catch (error) {
      console.error('❌ Batch analysis failed:', error);
      return batchResults;
    }
  }

  /**
   * Get analysis summary for a device
   */
  getDeviceAnalysisSummary(deviceId, timeRange = 24) { // hours
    const cutoffTime = new Date(Date.now() - timeRange * 60 * 60 * 1000);
    
    // Get recent readings for the device
    const recentReadings = this.iotDeviceManager.getRecentReadings(deviceId, 100);
    const relevantReadings = recentReadings.filter(r => r.timestamp >= cutoffTime);
    
    const summary = {
      deviceId,
      timeRange: `${timeRange} hours`,
      totalReadings: relevantReadings.length,
      dataQuality: this.calculateDataQuality(relevantReadings),
      alertsGenerated: this.getDeviceAlerts(deviceId, cutoffTime),
      trends: this.calculateDeviceTrends(relevantReadings),
      anomalies: this.getDeviceAnomalies(deviceId, cutoffTime),
      recommendations: this.getDeviceRecommendations(deviceId),
      healthScore: this.calculateDeviceHealthScore(deviceId, relevantReadings)
    };
    
    return summary;
  }

  /**
   * Configure automated response for specific conditions
   */
  async configureAutomatedResponse(responseConfig) {
    const response = {
      responseId: responseConfig.responseId || `response_${Date.now()}`,
      name: responseConfig.name,
      triggerConditions: responseConfig.triggerConditions,
      actions: responseConfig.actions,
      isEnabled: responseConfig.isEnabled !== false,
      priority: responseConfig.priority || 'MEDIUM',
      cooldownPeriod: responseConfig.cooldownPeriod || 300, // seconds
      lastTriggered: null,
      triggerCount: 0
    };
    
    this.automatedResponses.set(response.responseId, response);
    
    console.log(`⚙️ Automated response configured: ${response.name}`);
    
    this.emit('automatedResponseConfigured', response);
    
    return response.responseId;
  }

  /**
   * Get system-wide analysis dashboard data
   */
  getSystemAnalysisDashboard() {
    const allDevices = this.iotDeviceManager.getAllDevices();
    
    const dashboard = {
      timestamp: new Date(),
      totalDevices: allDevices.length,
      onlineDevices: allDevices.filter(d => d.status === 'ONLINE').length,
      systemHealthScore: 0,
      activeAlerts: this.getActiveAlerts(),
      recentAnomalies: this.getRecentAnomalies(24), // last 24 hours
      dataQualityMetrics: this.getSystemDataQuality(),
      automatedResponsesActive: Array.from(this.automatedResponses.values()).filter(r => r.isEnabled).length,
      predictiveMaintenanceAlerts: this.predictiveMaintenanceEngine.getMaintenanceAlerts(),
      performanceMetrics: this.getSystemPerformanceMetrics()
    };
    
    // Calculate overall system health
    dashboard.systemHealthScore = this.calculateOverallSystemHealth(dashboard);
    
    return dashboard;
  }

  // ============================================================================
  // PRIVATE ANALYSIS METHODS
  // ============================================================================

  async performThresholdAnalysis(deviceId, reading) {
    const device = this.iotDeviceManager.getDeviceStatus(deviceId).device;
    if (!device) return null;
    
    const thresholds = device.configuration.thresholds.find(t => t.sensorType === reading.sensorType);
    if (!thresholds) return null;
    
    const analysis = {
      sensorType: reading.sensorType,
      currentValue: reading.value,
      thresholds: thresholds,
      status: 'NORMAL',
      violationType: null,
      severity: null,
      timeInViolation: 0
    };
    
    // Check threshold violations
    if (reading.value < thresholds.criticalMin || reading.value > thresholds.criticalMax) {
      analysis.status = 'CRITICAL_VIOLATION';
      analysis.violationType = reading.value < thresholds.criticalMin ? 'CRITICAL_LOW' : 'CRITICAL_HIGH';
      analysis.severity = 'CRITICAL';
    } else if (reading.value < thresholds.minValue || reading.value > thresholds.maxValue) {
      analysis.status = 'WARNING_VIOLATION';
      analysis.violationType = reading.value < thresholds.minValue ? 'WARNING_LOW' : 'WARNING_HIGH';
      analysis.severity = 'WARNING';
    }
    
    return analysis;
  }

  async detectAnomalies(deviceId, reading) {
    // Get historical readings for comparison
    const historicalReadings = this.iotDeviceManager.getRecentReadings(deviceId, 50);
    const sameTypeReadings = historicalReadings.filter(r => r.sensorType === reading.sensorType);
    
    if (sameTypeReadings.length < 10) {
      return {
        anomaliesDetected: 0,
        anomalyScore: 0,
        anomalyType: null,
        confidence: 0
      };
    }
    
    // Calculate statistical measures
    const values = sameTypeReadings.map(r => r.value);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    
    // Z-score anomaly detection
    const zScore = Math.abs((reading.value - mean) / stdDev);
    const isAnomaly = zScore > 2.5; // 2.5 standard deviations
    
    return {
      anomaliesDetected: isAnomaly ? 1 : 0,
      anomalyScore: zScore,
      anomalyType: isAnomaly ? (reading.value > mean ? 'HIGH_OUTLIER' : 'LOW_OUTLIER') : null,
      confidence: Math.min(zScore / 3, 1), // Normalize to 0-1
      statisticalMeasures: {
        mean,
        stdDev,
        zScore
      }
    };
  }

  async analyzeTrends(deviceId, reading) {
    const historicalReadings = this.iotDeviceManager.getRecentReadings(deviceId, 20);
    const sameTypeReadings = historicalReadings
      .filter(r => r.sensorType === reading.sensorType)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    if (sameTypeReadings.length < 5) {
      return {
        trendDirection: 'INSUFFICIENT_DATA',
        trendStrength: 0,
        changeRate: 0,
        prediction: null
      };
    }
    
    // Calculate trend using linear regression
    const values = sameTypeReadings.map(r => r.value);
    const n = values.length;
    const x = Array.from({length: n}, (_, i) => i);
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * values[i], 0);
    const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Determine trend direction and strength
    let trendDirection = 'STABLE';
    if (Math.abs(slope) > 0.1) {
      trendDirection = slope > 0 ? 'INCREASING' : 'DECREASING';
    }
    
    const trendStrength = Math.min(Math.abs(slope), 1);
    
    return {
      trendDirection,
      trendStrength,
      changeRate: slope,
      prediction: {
        nextValue: intercept + slope * n,
        confidence: trendStrength
      },
      regressionData: {
        slope,
        intercept,
        dataPoints: n
      }
    };
  }

  async analyzeCorrelations(deviceId, reading) {
    // Get readings from other sensors at similar times
    const allDevices = this.iotDeviceManager.getAllDevices();
    const correlations = [];
    
    for (const device of allDevices) {
      if (device.deviceId === deviceId) continue;
      
      const otherReadings = this.iotDeviceManager.getRecentReadings(device.deviceId, 10);
      const recentReading = otherReadings.find(r => 
        Math.abs(r.timestamp.getTime() - reading.timestamp.getTime()) < 300000 // 5 minutes
      );
      
      if (recentReading && recentReading.sensorType !== reading.sensorType) {
        // Calculate simple correlation coefficient
        const correlation = this.calculateCorrelation(deviceId, reading.sensorType, device.deviceId, recentReading.sensorType);
        
        correlations.push({
          correlatedDevice: device.deviceId,
          correlatedSensor: recentReading.sensorType,
          correlationCoefficient: correlation,
          currentValues: {
            primary: reading.value,
            correlated: recentReading.value
          }
        });
      }
    }
    
    return {
      correlationsFound: correlations.length,
      strongCorrelations: correlations.filter(c => Math.abs(c.correlationCoefficient) > 0.7),
      correlationData: correlations
    };
  }

  async generateRecommendations(analysisResult) {
    const recommendations = [];
    
    // Threshold-based recommendations
    if (analysisResult.thresholdAnalysis && analysisResult.thresholdAnalysis.status !== 'NORMAL') {
      recommendations.push({
        type: 'THRESHOLD_ACTION',
        priority: analysisResult.thresholdAnalysis.severity,
        message: `${analysisResult.thresholdAnalysis.sensorType} is ${analysisResult.thresholdAnalysis.violationType}`,
        suggestedActions: this.getThresholdActions(analysisResult.thresholdAnalysis)
      });
    }
    
    // Anomaly-based recommendations
    if (analysisResult.anomalyDetection && analysisResult.anomalyDetection.anomaliesDetected > 0) {
      recommendations.push({
        type: 'ANOMALY_INVESTIGATION',
        priority: 'MEDIUM',
        message: `Anomalous reading detected (${analysisResult.anomalyDetection.anomalyType})`,
        suggestedActions: ['Verify sensor calibration', 'Check for environmental factors', 'Monitor for pattern']
      });
    }
    
    // Trend-based recommendations
    if (analysisResult.trendAnalysis && analysisResult.trendAnalysis.trendDirection !== 'STABLE') {
      recommendations.push({
        type: 'TREND_MANAGEMENT',
        priority: 'LOW',
        message: `${analysisResult.trendAnalysis.trendDirection} trend detected`,
        suggestedActions: this.getTrendActions(analysisResult.trendAnalysis)
      });
    }
    
    return recommendations;
  }

  async checkAlertTriggers(analysisResult) {
    const alerts = [];
    
    // Critical threshold alerts
    if (analysisResult.thresholdAnalysis && analysisResult.thresholdAnalysis.severity === 'CRITICAL') {
      alerts.push({
        alertId: `alert_${Date.now()}`,
        type: 'CRITICAL_THRESHOLD',
        severity: 'CRITICAL',
        message: `Critical threshold violation: ${analysisResult.thresholdAnalysis.sensorType}`,
        deviceId: analysisResult.deviceId,
        timestamp: new Date(),
        requiresImmediate: true
      });
    }
    
    // Anomaly alerts
    if (analysisResult.anomalyDetection && analysisResult.anomalyDetection.confidence > 0.8) {
      alerts.push({
        alertId: `alert_${Date.now()}_anomaly`,
        type: 'ANOMALY_DETECTED',
        severity: 'WARNING',
        message: `High confidence anomaly detected`,
        deviceId: analysisResult.deviceId,
        timestamp: new Date(),
        requiresImmediate: false
      });
    }
    
    // Store alerts in history
    this.alertHistory.push(...alerts);
    
    // Emit alert events
    alerts.forEach(alert => {
      this.emit('alertTriggered', alert);
    });
    
    return alerts;
  }

  async executeAutomatedResponses(analysisResult) {
    const triggeredActions = [];
    
    for (const [responseId, response] of this.automatedResponses) {
      if (!response.isEnabled) continue;
      
      // Check cooldown period
      if (response.lastTriggered) {
        const timeSinceLastTrigger = Date.now() - response.lastTriggered.getTime();
        if (timeSinceLastTrigger < response.cooldownPeriod * 1000) {
          continue;
        }
      }
      
      // Check if conditions are met
      const conditionsMet = this.evaluateResponseConditions(response.triggerConditions, analysisResult);
      
      if (conditionsMet) {
        // Execute actions
        const actionResults = await this.executeResponseActions(response.actions, analysisResult);
        
        triggeredActions.push({
          responseId,
          responseName: response.name,
          actionsExecuted: actionResults,
          timestamp: new Date()
        });
        
        // Update response tracking
        response.lastTriggered = new Date();
        response.triggerCount++;
        
        this.emit('automatedResponseTriggered', {
          response,
          analysisResult,
          actionResults
        });
      }
    }
    
    return triggeredActions;
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  calculateCorrelation(deviceId1, sensorType1, deviceId2, sensorType2) {
    // Get historical data for both sensors
    const readings1 = this.iotDeviceManager.getRecentReadings(deviceId1, 20)
      .filter(r => r.sensorType === sensorType1)
      .map(r => r.value);
    
    const readings2 = this.iotDeviceManager.getRecentReadings(deviceId2, 20)
      .filter(r => r.sensorType === sensorType2)
      .map(r => r.value);
    
    if (readings1.length < 5 || readings2.length < 5) return 0;
    
    // Calculate Pearson correlation coefficient
    const n = Math.min(readings1.length, readings2.length);
    const x = readings1.slice(0, n);
    const y = readings2.slice(0, n);
    
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);
    const sumYY = y.reduce((sum, yi) => sum + yi * yi, 0);
    
    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumXX - sumX * sumX) * (n * sumYY - sumY * sumY));
    
    return denominator === 0 ? 0 : numerator / denominator;
  }

  getThresholdActions(thresholdAnalysis) {
    const actions = {
      TEMPERATURE: {
        CRITICAL_HIGH: ['Activate cooling system', 'Increase irrigation', 'Provide shade'],
        CRITICAL_LOW: ['Activate heating', 'Cover crops', 'Monitor for frost'],
        WARNING_HIGH: ['Monitor closely', 'Prepare cooling measures'],
        WARNING_LOW: ['Monitor closely', 'Prepare heating measures']
      },
      SOIL_MOISTURE: {
        CRITICAL_HIGH: ['Improve drainage', 'Reduce irrigation', 'Check for waterlogging'],
        CRITICAL_LOW: ['Immediate irrigation', 'Check irrigation system', 'Apply mulch'],
        WARNING_HIGH: ['Monitor drainage', 'Adjust irrigation schedule'],
        WARNING_LOW: ['Schedule irrigation', 'Check soil conditions']
      }
    };
    
    return actions[thresholdAnalysis.sensorType]?.[thresholdAnalysis.violationType] || ['Monitor situation', 'Consult expert'];
  }

  getTrendActions(trendAnalysis) {
    const actions = {
      INCREASING: ['Monitor for upper limits', 'Prepare preventive measures', 'Analyze causes'],
      DECREASING: ['Monitor for lower limits', 'Investigate decline', 'Consider intervention'],
      STABLE: ['Continue current practices', 'Maintain monitoring']
    };
    
    return actions[trendAnalysis.trendDirection] || ['Continue monitoring'];
  }

  calculateSystemHealthScore(batchResults) {
    let totalScore = 100;
    
    // Deduct points for alerts
    const totalAlerts = Array.from(batchResults.deviceSummary.values())
      .reduce((sum, device) => sum + device.alertsCount, 0);
    totalScore -= Math.min(totalAlerts * 5, 30); // Max 30 points deduction
    
    // Deduct points for anomalies
    const totalAnomalies = Array.from(batchResults.deviceSummary.values())
      .reduce((sum, device) => sum + device.anomaliesCount, 0);
    totalScore -= Math.min(totalAnomalies * 3, 20); // Max 20 points deduction
    
    return Math.max(totalScore, 0);
  }

  async loadAnalysisRules() {
    // Load default analysis rules
    const defaultRules = [
      {
        ruleId: 'temp_critical',
        name: 'Temperature Critical Range',
        sensorType: 'TEMPERATURE',
        conditions: { min: -5, max: 50 },
        severity: 'CRITICAL'
      },
      {
        ruleId: 'moisture_critical',
        name: 'Soil Moisture Critical Range',
        sensorType: 'SOIL_MOISTURE',
        conditions: { min: 10, max: 90 },
        severity: 'CRITICAL'
      }
    ];
    
    defaultRules.forEach(rule => {
      this.analysisRules.set(rule.ruleId, rule);
    });
  }

  async initializeAutomatedResponses() {
    // Set up default automated responses
    await this.configureAutomatedResponse({
      name: 'Emergency Irrigation',
      triggerConditions: {
        sensorType: 'SOIL_MOISTURE',
        threshold: { operator: 'LESS_THAN', value: 15 },
        severity: 'CRITICAL'
      },
      actions: [
        { type: 'IRRIGATION', parameters: { duration: 30, intensity: 'HIGH' } },
        { type: 'NOTIFICATION', parameters: { message: 'Emergency irrigation activated' } }
      ],
      priority: 'HIGH',
      cooldownPeriod: 1800 // 30 minutes
    });
  }

  setupRealTimeMonitoring() {
    // Listen for sensor readings from IoT Device Manager
    this.iotDeviceManager.on('sensorReading', async (event) => {
      await this.analyzeSensorReading(event.deviceId, event.reading);
    });
  }

  evaluateResponseConditions(conditions, analysisResult) {
    // Simplified condition evaluation
    if (conditions.sensorType && analysisResult.thresholdAnalysis) {
      return analysisResult.thresholdAnalysis.sensorType === conditions.sensorType &&
             analysisResult.thresholdAnalysis.severity === conditions.severity;
    }
    return false;
  }

  async executeResponseActions(actions, analysisResult) {
    const results = [];
    
    for (const action of actions) {
      try {
        let result;
        
        switch (action.type) {
          case 'IRRIGATION':
            result = await this.triggerIrrigation(action.parameters);
            break;
          case 'NOTIFICATION':
            result = await this.sendNotification(action.parameters);
            break;
          default:
            result = { success: false, message: 'Unknown action type' };
        }
        
        results.push({ action: action.type, result });
        
      } catch (error) {
        results.push({ action: action.type, result: { success: false, error: error.message } });
      }
    }
    
    return results;
  }

  async triggerIrrigation(parameters) {
    // Simulate irrigation trigger
    console.log(`💧 Triggering irrigation: ${parameters.duration} minutes at ${parameters.intensity} intensity`);
    return { success: true, message: 'Irrigation activated' };
  }

  async sendNotification(parameters) {
    // Simulate notification
    console.log(`📢 Notification: ${parameters.message}`);
    return { success: true, message: 'Notification sent' };
  }

  // Placeholder methods for dashboard data
  getActiveAlerts() { return this.alertHistory.filter(a => Date.now() - a.timestamp.getTime() < 3600000); }
  getRecentAnomalies(hours) { return []; }
  getSystemDataQuality() { return { overall: 0.85, byDevice: {} }; }
  getSystemPerformanceMetrics() { return { analysisLatency: 150, throughput: 95 }; }
  calculateOverallSystemHealth(dashboard) { return 85; }
  calculateDataQuality(readings) { return 0.9; }
  getDeviceAlerts(deviceId, cutoffTime) { return []; }
  calculateDeviceTrends(readings) { return { overall: 'STABLE' }; }
  getDeviceAnomalies(deviceId, cutoffTime) { return []; }
  getDeviceRecommendations(deviceId) { return []; }
  calculateDeviceHealthScore(deviceId, readings) { return 85; }
  generateBatchRecommendations(batchResults) { return []; }
}

// Supporting classes
class DataFusionEngine {
  async initialize() {
    console.log('🔗 Data Fusion Engine initialized');
  }
}

class PredictiveMaintenanceEngine {
  async initialize(iotDeviceManager) {
    this.iotDeviceManager = iotDeviceManager;
    console.log('🔧 Predictive Maintenance Engine initialized');
  }
  
  getMaintenanceAlerts() {
    return [];
  }
}

module.exports = { SensorDataAnalyzer };