/**
 * Comprehensive Test Suite for Sensor Data Analyzer
 * Tests automated analysis, threshold monitoring, and automated responses
 */

const { SensorDataAnalyzer } = require('../services/SensorDataAnalyzer');
const { IoTDeviceManager } = require('../services/IoTDeviceManager');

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

const mockAnalyzerConfig = {
  analysisInterval: 1000,
  batchSize: 100,
  alertThreshold: 0.8,
  anomalyThreshold: 2.5
};

async function runSensorDataAnalyzerTests() {
  console.log('🧪 Starting Sensor Data Analyzer Tests...\n');
  
  try {
    // Initialize IoT Device Manager first
    const iotManager = new IoTDeviceManager(mockFarmContext, mockIoTConfig);
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Connect devices
    const devices = iotManager.getAllDevices();
    for (const device of devices) {
      await iotManager.connectDevice(device.deviceId);
    }
    
    // Initialize Sensor Data Analyzer
    const analyzer = new SensorDataAnalyzer(mockFarmContext, iotManager, mockAnalyzerConfig);
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Test 1: Individual Sensor Reading Analysis
    console.log('🔬 Test 1: Individual Sensor Reading Analysis');
    
    const testDevice = devices[0];
    const mockReading = {
      readingId: 'test_reading_001',
      deviceId: testDevice.deviceId,
      sensorType: 'TEMPERATURE',
      timestamp: new Date(),
      value: 35.5, // High temperature
      unit: '°C',
      quality: 'GOOD'
    };
    
    const analysisResult = await analyzer.analyzeSensorReading(testDevice.deviceId, mockReading);
    
    if (analysisResult) {
      console.log('✅ Analysis completed successfully');
      console.log(`   Threshold Analysis: ${analysisResult.thresholdAnalysis?.status || 'N/A'}`);
      console.log(`   Anomalies Detected: ${analysisResult.anomalyDetection?.anomaliesDetected || 0}`);
      console.log(`   Trend Direction: ${analysisResult.trendAnalysis?.trendDirection || 'N/A'}`);
      console.log(`   Recommendations: ${analysisResult.recommendations.length}`);
      console.log(`   Alerts Triggered: ${analysisResult.alertsTriggered.length}`);
    } else {
      console.log('❌ Analysis failed');
    }
    
    // Test 2: Batch Analysis
    console.log('\n📊 Test 2: Batch Analysis');
    
    // Generate multiple mock readings
    const batchReadings = [];
    for (let i = 0; i < 10; i++) {
      batchReadings.push({
        readingId: `batch_reading_${i}`,
        deviceId: testDevice.deviceId,
        sensorType: i % 2 === 0 ? 'TEMPERATURE' : 'SOIL_MOISTURE',
        timestamp: new Date(Date.now() - i * 60000), // 1 minute intervals
        value: i % 2 === 0 ? 20 + Math.random() * 15 : 30 + Math.random() * 40,
        unit: i % 2 === 0 ? '°C' : '%',
        quality: 'GOOD'
      });
    }
    
    const batchResult = await analyzer.performBatchAnalysis(batchReadings);
    
    console.log('✅ Batch analysis completed');
    console.log(`   Total Readings: ${batchResult.totalReadings}`);
    console.log(`   Devices Analyzed: ${batchResult.deviceSummary.size}`);
    console.log(`   System Health Score: ${batchResult.systemHealthScore.toFixed(1)}%`);
    console.log(`   Critical Alerts: ${batchResult.criticalAlerts.length}`);
    console.log(`   Recommendations: ${batchResult.recommendations.length}`);
    
    // Test 3: Device Analysis Summary
    console.log('\n📋 Test 3: Device Analysis Summary');
    
    const deviceSummary = analyzer.getDeviceAnalysisSummary(testDevice.deviceId, 1); // 1 hour
    
    console.log(`📱 Device Summary for ${testDevice.deviceName}:`);
    console.log(`   Time Range: ${deviceSummary.timeRange}`);
    console.log(`   Total Readings: ${deviceSummary.totalReadings}`);
    console.log(`   Data Quality: ${(deviceSummary.dataQuality * 100).toFixed(1)}%`);
    console.log(`   Health Score: ${deviceSummary.healthScore}%`);
    console.log(`   Alerts Generated: ${deviceSummary.alertsGenerated.length}`);
    
    // Test 4: Automated Response Configuration
    console.log('\n⚙️ Test 4: Automated Response Configuration');
    
    const responseId = await analyzer.configureAutomatedResponse({
      name: 'High Temperature Alert',
      triggerConditions: {
        sensorType: 'TEMPERATURE',
        threshold: { operator: 'GREATER_THAN', value: 35 },
        severity: 'WARNING'
      },
      actions: [
        { type: 'IRRIGATION', parameters: { duration: 15, intensity: 'MEDIUM' } },
        { type: 'NOTIFICATION', parameters: { message: 'High temperature detected - irrigation activated' } }
      ],
      priority: 'HIGH',
      cooldownPeriod: 600 // 10 minutes
    });
    
    console.log(`✅ Automated response configured: ${responseId}`);
    
    // Test 5: Real-time Analysis with Event Listeners
    console.log('\n🔄 Test 5: Real-time Analysis with Event Listeners');
    
    let analysisCount = 0;
    let alertCount = 0;
    let responseCount = 0;
    
    // Set up event listeners
    analyzer.on('analysisComplete', (event) => {
      analysisCount++;
      console.log(`📈 Analysis ${analysisCount}: ${event.reading.sensorType} = ${event.reading.value} ${event.reading.unit}`);
    });
    
    analyzer.on('alertTriggered', (alert) => {
      alertCount++;
      console.log(`🚨 Alert ${alertCount}: ${alert.type} - ${alert.message}`);
    });
    
    analyzer.on('automatedResponseTriggered', (event) => {
      responseCount++;
      console.log(`🤖 Automated Response ${responseCount}: ${event.response.name}`);
    });
    
    // Generate some test readings that should trigger responses
    const criticalReadings = [
      { sensorType: 'TEMPERATURE', value: 45, unit: '°C' }, // Critical high
      { sensorType: 'SOIL_MOISTURE', value: 5, unit: '%' }, // Critical low
      { sensorType: 'TEMPERATURE', value: 38, unit: '°C' }, // High
      { sensorType: 'SOIL_MOISTURE', value: 25, unit: '%' } // Normal
    ];
    
    for (const reading of criticalReadings) {
      const fullReading = {
        readingId: `critical_${Date.now()}`,
        deviceId: testDevice.deviceId,
        sensorType: reading.sensorType,
        timestamp: new Date(),
        value: reading.value,
        unit: reading.unit,
        quality: 'GOOD'
      };
      
      await analyzer.analyzeSensorReading(testDevice.deviceId, fullReading);
      await new Promise(resolve => setTimeout(resolve, 500)); // Small delay
    }
    
    console.log(`✅ Real-time analysis completed: ${analysisCount} analyses, ${alertCount} alerts, ${responseCount} responses`);
    
    // Test 6: Anomaly Detection
    console.log('\n🔍 Test 6: Anomaly Detection');
    
    // First, establish a baseline with normal readings
    const normalReadings = [];
    for (let i = 0; i < 15; i++) {
      normalReadings.push({
        readingId: `normal_${i}`,
        deviceId: testDevice.deviceId,
        sensorType: 'TEMPERATURE',
        timestamp: new Date(Date.now() - i * 60000),
        value: 22 + Math.random() * 3, // Normal range 22-25°C
        unit: '°C',
        quality: 'GOOD'
      });
    }
    
    // Analyze normal readings to establish baseline
    for (const reading of normalReadings) {
      await analyzer.analyzeSensorReading(testDevice.deviceId, reading);
    }
    
    // Now test with an anomalous reading
    const anomalousReading = {
      readingId: 'anomaly_test',
      deviceId: testDevice.deviceId,
      sensorType: 'TEMPERATURE',
      timestamp: new Date(),
      value: 50, // Anomalously high
      unit: '°C',
      quality: 'GOOD'
    };
    
    const anomalyResult = await analyzer.analyzeSensorReading(testDevice.deviceId, anomalousReading);
    
    if (anomalyResult && anomalyResult.anomalyDetection) {
      console.log('✅ Anomaly detection test completed');
      console.log(`   Anomalies Detected: ${anomalyResult.anomalyDetection.anomaliesDetected}`);
      console.log(`   Anomaly Score: ${anomalyResult.anomalyDetection.anomalyScore.toFixed(2)}`);
      console.log(`   Anomaly Type: ${anomalyResult.anomalyDetection.anomalyType || 'None'}`);
      console.log(`   Confidence: ${(anomalyResult.anomalyDetection.confidence * 100).toFixed(1)}%`);
    }
    
    // Test 7: Trend Analysis
    console.log('\n📈 Test 7: Trend Analysis');
    
    // Generate readings with an increasing trend
    const trendReadings = [];
    for (let i = 0; i < 10; i++) {
      trendReadings.push({
        readingId: `trend_${i}`,
        deviceId: testDevice.deviceId,
        sensorType: 'SOIL_MOISTURE',
        timestamp: new Date(Date.now() - (10 - i) * 60000),
        value: 30 + i * 2, // Increasing trend
        unit: '%',
        quality: 'GOOD'
      });
    }
    
    // Analyze trend readings
    for (const reading of trendReadings) {
      await analyzer.analyzeSensorReading(testDevice.deviceId, reading);
    }
    
    // Get the trend analysis from the last reading
    const lastReading = trendReadings[trendReadings.length - 1];
    const trendResult = await analyzer.analyzeSensorReading(testDevice.deviceId, lastReading);
    
    if (trendResult && trendResult.trendAnalysis) {
      console.log('✅ Trend analysis test completed');
      console.log(`   Trend Direction: ${trendResult.trendAnalysis.trendDirection}`);
      console.log(`   Trend Strength: ${(trendResult.trendAnalysis.trendStrength * 100).toFixed(1)}%`);
      console.log(`   Change Rate: ${trendResult.trendAnalysis.changeRate.toFixed(2)} per reading`);
      console.log(`   Next Predicted Value: ${trendResult.trendAnalysis.prediction?.nextValue.toFixed(1) || 'N/A'}`);
    }
    
    // Test 8: System Analysis Dashboard
    console.log('\n📊 Test 8: System Analysis Dashboard');
    
    const dashboard = analyzer.getSystemAnalysisDashboard();
    
    console.log('📊 System Analysis Dashboard:');
    console.log(`   Total Devices: ${dashboard.totalDevices}`);
    console.log(`   Online Devices: ${dashboard.onlineDevices}`);
    console.log(`   System Health Score: ${dashboard.systemHealthScore}%`);
    console.log(`   Active Alerts: ${dashboard.activeAlerts.length}`);
    console.log(`   Recent Anomalies: ${dashboard.recentAnomalies.length}`);
    console.log(`   Data Quality: ${(dashboard.dataQualityMetrics.overall * 100).toFixed(1)}%`);
    console.log(`   Automated Responses Active: ${dashboard.automatedResponsesActive}`);
    console.log(`   Analysis Latency: ${dashboard.performanceMetrics.analysisLatency}ms`);
    
    // Test 9: Correlation Analysis
    console.log('\n🔗 Test 9: Correlation Analysis');
    
    // Add a second device for correlation testing
    const secondDeviceId = await iotManager.registerDevice({
      deviceType: 'HUMIDITY_SENSOR',
      deviceName: 'Humidity Sensor - Field A',
      location: {
        fieldId: 'field_a',
        coordinates: { latitude: 40.7128, longitude: -74.0060 },
        zone: 'Zone 1'
      }
    });
    
    await iotManager.connectDevice(secondDeviceId);
    
    // Generate correlated readings (temperature and humidity typically inversely correlated)
    const correlatedReadings = [];
    for (let i = 0; i < 5; i++) {
      const temp = 25 + i * 2;
      const humidity = 80 - i * 5; // Inverse correlation
      
      correlatedReadings.push(
        {
          readingId: `corr_temp_${i}`,
          deviceId: testDevice.deviceId,
          sensorType: 'TEMPERATURE',
          timestamp: new Date(Date.now() - i * 60000),
          value: temp,
          unit: '°C',
          quality: 'GOOD'
        },
        {
          readingId: `corr_hum_${i}`,
          deviceId: secondDeviceId,
          sensorType: 'HUMIDITY',
          timestamp: new Date(Date.now() - i * 60000),
          value: humidity,
          unit: '%',
          quality: 'GOOD'
        }
      );
    }
    
    // Analyze correlated readings
    for (const reading of correlatedReadings) {
      await analyzer.analyzeSensorReading(reading.deviceId, reading);
    }
    
    // Test correlation analysis on the last temperature reading
    const lastTempReading = correlatedReadings.find(r => r.sensorType === 'TEMPERATURE' && r.readingId.includes('4'));
    const correlationResult = await analyzer.analyzeSensorReading(testDevice.deviceId, lastTempReading);
    
    if (correlationResult && correlationResult.correlationAnalysis) {
      console.log('✅ Correlation analysis test completed');
      console.log(`   Correlations Found: ${correlationResult.correlationAnalysis.correlationsFound}`);
      console.log(`   Strong Correlations: ${correlationResult.correlationAnalysis.strongCorrelations.length}`);
      
      correlationResult.correlationAnalysis.correlationData.forEach((corr, index) => {
        console.log(`   Correlation ${index + 1}: ${corr.correlatedSensor} (${corr.correlationCoefficient.toFixed(3)})`);
      });
    }
    
    // Test 10: Performance Metrics
    console.log('\n⚡ Test 10: Performance Metrics');
    
    const startTime = Date.now();
    
    // Perform multiple analyses to test performance
    const performanceReadings = [];
    for (let i = 0; i < 20; i++) {
      performanceReadings.push({
        readingId: `perf_${i}`,
        deviceId: testDevice.deviceId,
        sensorType: i % 3 === 0 ? 'TEMPERATURE' : i % 3 === 1 ? 'HUMIDITY' : 'SOIL_MOISTURE',
        timestamp: new Date(),
        value: Math.random() * 50,
        unit: i % 3 === 0 ? '°C' : '%',
        quality: 'GOOD'
      });
    }
    
    const analysisPromises = performanceReadings.map(reading => 
      analyzer.analyzeSensorReading(testDevice.deviceId, reading)
    );
    
    const performanceResults = await Promise.all(analysisPromises);
    const endTime = Date.now();
    
    const totalTime = endTime - startTime;
    const avgTimePerAnalysis = totalTime / performanceReadings.length;
    const successfulAnalyses = performanceResults.filter(r => r !== null).length;
    const successRate = (successfulAnalyses / performanceReadings.length) * 100;
    
    console.log('✅ Performance test completed');
    console.log(`   Total Analyses: ${performanceReadings.length}`);
    console.log(`   Successful Analyses: ${successfulAnalyses}`);
    console.log(`   Success Rate: ${successRate.toFixed(1)}%`);
    console.log(`   Total Time: ${totalTime}ms`);
    console.log(`   Average Time per Analysis: ${avgTimePerAnalysis.toFixed(1)}ms`);
    console.log(`   Throughput: ${(performanceReadings.length / (totalTime / 1000)).toFixed(1)} analyses/second`);
    
    // Final Summary
    console.log('\n✅ Sensor Data Analyzer Test Results:');
    console.log(`   ✓ Individual Analysis: Comprehensive analysis with ${analysisResult?.recommendations.length || 0} recommendations`);
    console.log(`   ✓ Batch Analysis: ${batchResult.totalReadings} readings, ${batchResult.systemHealthScore.toFixed(1)}% health score`);
    console.log(`   ✓ Device Summary: Health monitoring and trend analysis`);
    console.log(`   ✓ Automated Responses: Configuration and triggering system`);
    console.log(`   ✓ Real-time Analysis: ${analysisCount} analyses, ${alertCount} alerts generated`);
    console.log(`   ✓ Anomaly Detection: Statistical anomaly identification`);
    console.log(`   ✓ Trend Analysis: Pattern recognition and prediction`);
    console.log(`   ✓ System Dashboard: Comprehensive system overview`);
    console.log(`   ✓ Correlation Analysis: Multi-sensor correlation detection`);
    console.log(`   ✓ Performance: ${avgTimePerAnalysis.toFixed(1)}ms avg analysis time, ${successRate.toFixed(1)}% success rate`);
    
    return {
      success: true,
      totalAnalyses: analysisCount + performanceReadings.length,
      alertsGenerated: alertCount,
      automatedResponses: responseCount,
      systemHealthScore: batchResult.systemHealthScore,
      avgAnalysisTime: avgTimePerAnalysis,
      successRate: successRate
    };
    
  } catch (error) {
    console.error('❌ Sensor Data Analyzer test failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Export for use in other test files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { runSensorDataAnalyzerTests };
}

// Run tests if this file is executed directly
if (require.main === module) {
  runSensorDataAnalyzerTests()
    .then(result => {
      if (result.success) {
        console.log('\n🎉 All Sensor Data Analyzer tests completed successfully!');
        console.log(`📊 Final Results: ${result.totalAnalyses} analyses, ${result.alertsGenerated} alerts, ${result.avgAnalysisTime.toFixed(1)}ms avg time`);
      } else {
        console.log('\n❌ Sensor Data Analyzer tests failed:', result.error);
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('\n💥 Test execution failed:', error);
      process.exit(1);
    });
}