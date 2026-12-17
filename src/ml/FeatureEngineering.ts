/**
 * Feature Engineering Pipeline for Smart Farming Intelligence
 * 
 * This module transforms raw agricultural data into features suitable for
 * machine learning models, including data preprocessing, normalization,
 * and feature extraction.
 */

import { 
  FarmContext, 
  SensorReading, 
  CropData, 
  FarmProfile,
  FeatureVector 
} from '../types/intelligence';

// ============================================================================
// FEATURE ENGINEERING INTERFACES
// ============================================================================

export interface FeatureEngineeringPipeline {
  name: string;
  version: string;
  steps: FeatureEngineeringStep[];
  outputFeatures: string[];
}

export interface FeatureEngineeringStep {
  stepName: string;
  stepType: FeatureStepType;
  parameters: Record<string, any>;
  inputFeatures: string[];
  outputFeatures: string[];
}

export interface ProcessedFeatures {
  features: Record<string, number>;
  metadata: {
    processingTime: number;
    featureCount: number;
    missingValues: string[];
    outliers: string[];
    transformations: string[];
  };
}

export interface FeatureStatistics {
  featureName: string;
  mean: number;
  std: number;
  min: number;
  max: number;
  median: number;
  nullCount: number;
  outlierCount: number;
}

export type FeatureStepType = 
  | 'NORMALIZATION'
  | 'SCALING'
  | 'ENCODING'
  | 'AGGREGATION'
  | 'TEMPORAL'
  | 'GEOSPATIAL'
  | 'DOMAIN_SPECIFIC';

// ============================================================================
// FEATURE ENGINEERING CLASS
// ============================================================================

export class FeatureEngineer {
  private pipelines: Map<string, FeatureEngineeringPipeline> = new Map();
  private featureStats: Map<string, FeatureStatistics> = new Map();
  private config: FeatureEngineeringConfig;

  constructor(config: FeatureEngineeringConfig) {
    this.config = config;
    this.initializePipelines();
  }

  /**
   * Process farm context into features for ML models
   */
  async processFarmContext(
    farmContext: FarmContext, 
    pipelineName: string = 'default'
  ): Promise<ProcessedFeatures> {
    const startTime = Date.now();
    
    try {
      const pipeline = this.pipelines.get(pipelineName);
      if (!pipeline) {
        throw new Error(`Pipeline not found: ${pipelineName}`);
      }

      console.log(`🔄 Processing farm context with pipeline: ${pipelineName}`);
      
      // Extract raw features from farm context
      const rawFeatures = await this.extractRawFeatures(farmContext);
      
      // Apply feature engineering pipeline
      let processedFeatures = rawFeatures;
      const transformations: string[] = [];
      
      for (const step of pipeline.steps) {
        processedFeatures = await this.applyFeatureStep(processedFeatures, step);
        transformations.push(step.stepName);
      }
      
      // Validate and clean features
      const cleanedFeatures = this.validateAndCleanFeatures(processedFeatures);
      
      const processingTime = Date.now() - startTime;
      
      const result: ProcessedFeatures = {
        features: cleanedFeatures,
        metadata: {
          processingTime,
          featureCount: Object.keys(cleanedFeatures).length,
          missingValues: this.findMissingValues(cleanedFeatures),
          outliers: this.detectOutliers(cleanedFeatures),
          transformations
        }
      };
      
      console.log(`✅ Feature processing completed: ${result.metadata.featureCount} features (${processingTime}ms)`);
      return result;
      
    } catch (error) {
      console.error('❌ Feature processing failed:', error);
      throw error;
    }
  }

  /**
   * Process sensor readings into time-series features
   */
  async processSensorData(
    sensorReadings: SensorReading[],
    timeWindowHours: number = 24
  ): Promise<ProcessedFeatures> {
    const startTime = Date.now();
    
    try {
      console.log(`🔄 Processing ${sensorReadings.length} sensor readings`);
      
      // Filter recent readings
      const cutoffTime = new Date(Date.now() - timeWindowHours * 60 * 60 * 1000);
      const recentReadings = sensorReadings.filter(r => r.timestamp >= cutoffTime);
      
      if (recentReadings.length === 0) {
        throw new Error('No recent sensor readings available');
      }
      
      // Extract time-series features
      const features = await this.extractTimeSeriesFeatures(recentReadings);
      
      const processingTime = Date.now() - startTime;
      
      return {
        features,
        metadata: {
          processingTime,
          featureCount: Object.keys(features).length,
          missingValues: [],
          outliers: [],
          transformations: ['time_series_aggregation']
        }
      };
      
    } catch (error) {
      console.error('❌ Sensor data processing failed:', error);
      throw error;
    }
  }

  /**
   * Create features for yield prediction
   */
  async createYieldPredictionFeatures(farmContext: FarmContext): Promise<FeatureVector> {
    const processedFeatures = await this.processFarmContext(farmContext, 'yield_prediction');
    
    return {
      features: processedFeatures.features,
      metadata: {
        pipelineUsed: 'yield_prediction',
        processingTime: processedFeatures.metadata.processingTime,
        featureCount: processedFeatures.metadata.featureCount
      }
    };
  }

  /**
   * Create features for growth stage prediction
   */
  async createGrowthStageFeatures(farmContext: FarmContext): Promise<FeatureVector> {
    const processedFeatures = await this.processFarmContext(farmContext, 'growth_stage');
    
    return {
      features: processedFeatures.features,
      metadata: {
        pipelineUsed: 'growth_stage',
        processingTime: processedFeatures.metadata.processingTime,
        featureCount: processedFeatures.metadata.featureCount
      }
    };
  }

  /**
   * Create features for disease detection
   */
  async createDiseaseDetectionFeatures(farmContext: FarmContext): Promise<FeatureVector> {
    const processedFeatures = await this.processFarmContext(farmContext, 'disease_detection');
    
    return {
      features: processedFeatures.features,
      metadata: {
        pipelineUsed: 'disease_detection',
        processingTime: processedFeatures.metadata.processingTime,
        featureCount: processedFeatures.metadata.featureCount
      }
    };
  }

  // ============================================================================
  // PRIVATE FEATURE EXTRACTION METHODS
  // ============================================================================

  private async extractRawFeatures(farmContext: FarmContext): Promise<Record<string, number>> {
    const features: Record<string, number> = {};
    
    // Farm profile features
    features.farm_size = farmContext.farmProfile.farmSize ?? 0;
    features.latitude = farmContext.farmProfile.location?.latitude ?? 0;
    features.longitude = farmContext.farmProfile.location?.longitude ?? 0;
    features.altitude = farmContext.farmProfile.location?.altitude || 0;
    
    // Crop features
    if (farmContext.currentCrops.length > 0) {
      const primaryCrop = farmContext.currentCrops[0];
      const cropEncoded = this.encodeCropType(primaryCrop.cropType);

      features.crop_type = cropEncoded;
      features.crop_type_encoded = cropEncoded;
      features.area_planted = primaryCrop.areaPlanted ?? 0;
      features.target_yield = primaryCrop.targetYield || 0;
      features.days_since_planting = this.calculateDaysSincePlanting(primaryCrop.plantingDate);
      features.days_to_harvest = this.calculateDaysToHarvest(primaryCrop.expectedHarvestDate);
      features.growth_stage_encoded = this.encodeGrowthStage(primaryCrop.currentGrowthStage);
    }

    // Persisted historical yield features (if available)
    const prevYields = farmContext.historicalData?.previousYields ?? [];
    if (prevYields.length > 0) {
      const validYields = prevYields
        .map((y) => y.actualYieldKg)
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0);
      if (validYields.length > 0) {
        features.historical_yield_count = validYields.length;
        features.historical_yield_mean = this.calculateMean(validYields);
      }
    }

    // Persisted weather observation features (if available)
    const weather = farmContext.environmentalData?.weather;
    if (weather) {
      if (weather.temperatureC !== undefined) {
        features.weather_temperature = weather.temperatureC;
        features.temperature = weather.temperatureC;
      } else if (weather.tempMinC !== undefined && weather.tempMaxC !== undefined) {
        const midTemp = (weather.tempMinC + weather.tempMaxC) / 2;
        features.weather_temperature = midTemp;
        features.temperature = midTemp;
      }
      if (weather.humidityPct !== undefined) {
        features.weather_humidity = weather.humidityPct;
        features.humidity = weather.humidityPct;
      }
      if (weather.rainfallMm !== undefined) {
        features.weather_rainfall = weather.rainfallMm;
        features.rainfall = weather.rainfallMm;
      }
      if (weather.windSpeedKmh !== undefined) {
        features.weather_wind_speed = weather.windSpeedKmh;
      }
      if (weather.evapotranspirationMm !== undefined) {
        features.weather_evapotranspiration = weather.evapotranspirationMm;
      }
    }

    // Persisted soil test features (if available)
    const soil = farmContext.environmentalData?.soilConditions;
    if (soil) {
      if (soil.ph !== undefined) features.soil_ph = soil.ph;
      if (soil.organicMatterPct !== undefined) features.soil_organic_matter_pct = soil.organicMatterPct;
      if (soil.nitrogenPpm !== undefined) features.soil_nitrogen_ppm = soil.nitrogenPpm;
      if (soil.phosphorusPpm !== undefined) features.soil_phosphorus_ppm = soil.phosphorusPpm;
      if (soil.potassiumPpm !== undefined) features.soil_potassium_ppm = soil.potassiumPpm;
    }

    // Sensor data features (if available)
    if (farmContext.iotSensorData && farmContext.iotSensorData.length > 0) {
      const sensorFeatures = await this.extractSensorFeatures(farmContext.iotSensorData);
      Object.assign(features, sensorFeatures);

      if (features.temperature === undefined && sensorFeatures.temperature_mean !== undefined) {
        features.temperature = sensorFeatures.temperature_mean;
      }
      if (features.humidity === undefined && sensorFeatures.humidity_mean !== undefined) {
        features.humidity = sensorFeatures.humidity_mean;
      }
      if (features.rainfall === undefined && sensorFeatures.rainfall_mean !== undefined) {
        features.rainfall = sensorFeatures.rainfall_mean;
      }
      if (sensorFeatures.soil_moisture_mean !== undefined) {
        features.soil_moisture = sensorFeatures.soil_moisture_mean;
      }
      if (features.soil_ph === undefined && sensorFeatures.soil_ph_mean !== undefined) {
        features.soil_ph = sensorFeatures.soil_ph_mean;
      }
    }
    
    // Seasonal features
    const seasonalFeatures = this.extractSeasonalFeatures(new Date());
    Object.assign(features, seasonalFeatures);
    
    // Geospatial features
    const geospatialFeatures = this.extractGeospatialFeatures(farmContext.farmProfile.location);
    Object.assign(features, geospatialFeatures);
    
    return features;
  }

  private async extractSensorFeatures(sensorReadings: SensorReading[]): Promise<Record<string, number>> {
    const features: Record<string, number> = {};
    
    if (sensorReadings.length === 0) return features;
    
    // Get recent readings (last 24 hours; fall back to available recent readings if all older)
    const nowMs = Date.now();
    const last24hReadings = sensorReadings.filter(
      r => nowMs - new Date(r.timestamp).getTime() < 24 * 60 * 60 * 1000
    );
    const recentReadings = last24hReadings.length > 0 ? last24hReadings : sensorReadings.slice(0, 50);
    
    // Aggregate sensor values
    const sensorValues = {
      temperature: [] as number[],
      humidity: [] as number[],
      soilMoisture: [] as number[],
      soilPH: [] as number[],
      lightIntensity: [] as number[],
      windSpeed: [] as number[],
      rainfall: [] as number[]
    };
    
    for (const reading of recentReadings) {
      if (reading.readings.temperature !== undefined) {
        sensorValues.temperature.push(reading.readings.temperature);
      }
      if (reading.readings.humidity !== undefined) {
        sensorValues.humidity.push(reading.readings.humidity);
      }
      if (reading.readings.soilMoisture !== undefined) {
        sensorValues.soilMoisture.push(reading.readings.soilMoisture);
      }
      if (reading.readings.soilPH !== undefined) {
        sensorValues.soilPH.push(reading.readings.soilPH);
      }
      if (reading.readings.lightIntensity !== undefined) {
        sensorValues.lightIntensity.push(reading.readings.lightIntensity);
      }
      if (reading.readings.windSpeed !== undefined) {
        sensorValues.windSpeed.push(reading.readings.windSpeed);
      }
      if (reading.readings.rainfall !== undefined) {
        sensorValues.rainfall.push(reading.readings.rainfall);
      }
    }
    
    // Calculate statistical features for each sensor type
    const snakeAliases: Record<string, string> = {
      soilMoisture: 'soil_moisture',
      soilPH: 'soil_ph',
      lightIntensity: 'light_intensity',
      windSpeed: 'wind_speed',
    };

    for (const [sensorType, values] of Object.entries(sensorValues)) {
      if (values.length > 0) {
        const mean = this.calculateMean(values);
        const std = this.calculateStandardDeviation(values);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const median = this.calculateMedian(values);
        const trend = this.calculateTrend(values);

        features[`${sensorType}_mean`] = mean;
        features[`${sensorType}_std`] = std;
        features[`${sensorType}_min`] = min;
        features[`${sensorType}_max`] = max;
        features[`${sensorType}_median`] = median;
        features[`${sensorType}_trend`] = trend;

        const alias = snakeAliases[sensorType];
        if (alias) {
          features[`${alias}_mean`] = mean;
          features[`${alias}_std`] = std;
          features[`${alias}_min`] = min;
          features[`${alias}_max`] = max;
          features[`${alias}_median`] = median;
          features[`${alias}_trend`] = trend;
        }
      }
    }
    
    return features;
  }

  private async extractTimeSeriesFeatures(sensorReadings: SensorReading[]): Promise<Record<string, number>> {
    const features: Record<string, number> = {};
    
    // Sort readings by timestamp
    const sortedReadings = sensorReadings.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    // Extract hourly aggregations
    const hourlyData = this.aggregateByHour(sortedReadings);
    
    // Calculate time-series features
    features.reading_count = sortedReadings.length;
    features.time_span_hours = (
      sortedReadings[sortedReadings.length - 1].timestamp.getTime() - 
      sortedReadings[0].timestamp.getTime()
    ) / (1000 * 60 * 60);
    
    // Data quality features
    features.avg_quality_score = sortedReadings.reduce((sum, r) => sum + r.qualityScore, 0) / sortedReadings.length;
    features.high_quality_ratio = sortedReadings.filter(r => r.qualityScore >= 0.8).length / sortedReadings.length;
    
    return features;
  }

  private extractSeasonalFeatures(date: Date): Record<string, number> {
    const features: Record<string, number> = {};
    
    const month = date.getMonth() + 1; // 1-12
    const dayOfYear = this.getDayOfYear(date);
    
    // Cyclical encoding for seasonal patterns
    features.month_sin = Math.sin(2 * Math.PI * month / 12);
    features.month_cos = Math.cos(2 * Math.PI * month / 12);
    features.day_of_year_sin = Math.sin(2 * Math.PI * dayOfYear / 365);
    features.day_of_year_cos = Math.cos(2 * Math.PI * dayOfYear / 365);
    
    // Season encoding
    features.is_winter = (month === 12 || month <= 2) ? 1 : 0;
    features.is_spring = (month >= 3 && month <= 5) ? 1 : 0;
    features.is_summer = (month >= 6 && month <= 8) ? 1 : 0;
    features.is_autumn = (month >= 9 && month <= 11) ? 1 : 0;
    
    // Indian agricultural seasons
    features.is_kharif = (month >= 6 && month <= 10) ? 1 : 0; // Monsoon season
    features.is_rabi = (month >= 11 || month <= 3) ? 1 : 0; // Winter season
    features.is_zaid = (month >= 4 && month <= 6) ? 1 : 0; // Summer season
    
    return features;
  }

  private extractGeospatialFeatures(location: { latitude: number; longitude: number; altitude?: number }): Record<string, number> {
    const features: Record<string, number> = {};
    
    // Basic location features
    features.latitude_normalized = location.latitude / 90; // Normalize to [-1, 1]
    features.longitude_normalized = location.longitude / 180; // Normalize to [-1, 1]
    features.altitude_normalized = (location.altitude || 0) / 8848; // Normalize by Mount Everest height
    
    // Distance from major agricultural regions in India
    const agriculturalCenters = [
      { name: 'punjab', lat: 31.1471, lon: 75.3412 }, // Punjab
      { name: 'haryana', lat: 29.0588, lon: 76.0856 }, // Haryana
      { name: 'uttar_pradesh', lat: 26.8467, lon: 80.9462 }, // UP
      { name: 'maharashtra', lat: 19.7515, lon: 75.7139 }, // Maharashtra
      { name: 'karnataka', lat: 15.3173, lon: 75.7139 } // Karnataka
    ];
    
    for (const center of agriculturalCenters) {
      const distance = this.calculateHaversineDistance(
        location.latitude, location.longitude,
        center.lat, center.lon
      );
      features[`distance_to_${center.name}`] = distance / 1000; // Convert to km
    }
    
    // Climate zone approximation based on latitude
    features.tropical_zone = (location.latitude >= 8 && location.latitude <= 37) ? 1 : 0;
    features.subtropical_zone = (location.latitude >= 23 && location.latitude <= 35) ? 1 : 0;
    
    return features;
  }

  // ============================================================================
  // FEATURE TRANSFORMATION METHODS
  // ============================================================================

  private async applyFeatureStep(
    features: Record<string, number>, 
    step: FeatureEngineeringStep
  ): Promise<Record<string, number>> {
    switch (step.stepType) {
      case 'NORMALIZATION':
        return this.applyNormalization(features, step);
      case 'SCALING':
        return this.applyScaling(features, step);
      case 'ENCODING':
        return this.applyEncoding(features, step);
      case 'AGGREGATION':
        return this.applyAggregation(features, step);
      default:
        return features;
    }
  }

  private applyNormalization(
    features: Record<string, number>, 
    step: FeatureEngineeringStep
  ): Record<string, number> {
    const normalized = { ...features };
    
    for (const featureName of step.inputFeatures) {
      if (features[featureName] !== undefined) {
        const stats = this.featureStats.get(featureName);
        if (stats) {
          // Z-score normalization
          normalized[featureName] = (features[featureName] - stats.mean) / stats.std;
        }
      }
    }
    
    return normalized;
  }

  private applyScaling(
    features: Record<string, number>, 
    step: FeatureEngineeringStep
  ): Record<string, number> {
    const scaled = { ...features };
    
    for (const featureName of step.inputFeatures) {
      if (features[featureName] !== undefined) {
        const stats = this.featureStats.get(featureName);
        if (stats) {
          // Min-max scaling to [0, 1]
          scaled[featureName] = (features[featureName] - stats.min) / (stats.max - stats.min);
        }
      }
    }
    
    return scaled;
  }

  private applyEncoding(
    features: Record<string, number>, 
    step: FeatureEngineeringStep
  ): Record<string, number> {
    // Categorical encoding is already handled in extraction
    return features;
  }

  private applyAggregation(
    features: Record<string, number>, 
    step: FeatureEngineeringStep
  ): Record<string, number> {
    const aggregated = { ...features };
    
    // Example: Create interaction features
    if (step.parameters.createInteractions) {
      for (let i = 0; i < step.inputFeatures.length; i++) {
        for (let j = i + 1; j < step.inputFeatures.length; j++) {
          const feature1 = step.inputFeatures[i];
          const feature2 = step.inputFeatures[j];
          
          if (features[feature1] !== undefined && features[feature2] !== undefined) {
            aggregated[`${feature1}_x_${feature2}`] = features[feature1] * features[feature2];
          }
        }
      }
    }
    
    return aggregated;
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  private encodeCropType(cropType: string): number {
    const cropEncoding: Record<string, number> = {
      'WHEAT': 1, 'RICE': 2, 'COTTON': 3, 'SUGARCANE': 4, 'MAIZE': 5,
      'SOYBEAN': 6, 'TOMATO': 7, 'POTATO': 8, 'ONION': 9
    };
    return cropEncoding[cropType] || 0;
  }

  private encodeGrowthStage(growthStage: string): number {
    const stageEncoding: Record<string, number> = {
      'GERMINATION': 1, 'SEEDLING': 2, 'VEGETATIVE': 3, 'FLOWERING': 4,
      'FRUITING': 5, 'MATURITY': 6, 'HARVEST_READY': 7
    };
    return stageEncoding[growthStage] || 0;
  }

  private calculateDaysSincePlanting(plantingDate?: Date | string): number {
    if (!plantingDate) return 0;
    const ms = new Date(plantingDate).getTime();
    if (!Number.isFinite(ms)) return 0;
    return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
  }

  private calculateDaysToHarvest(harvestDate?: Date | string): number {
    if (!harvestDate) return 0;
    const ms = new Date(harvestDate).getTime();
    if (!Number.isFinite(ms)) return 0;
    return Math.floor((ms - Date.now()) / (1000 * 60 * 60 * 24));
  }

  private calculateMean(values: number[]): number {
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  private calculateStandardDeviation(values: number[]): number {
    const mean = this.calculateMean(values);
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  private calculateMedian(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  }

  private calculateTrend(values: number[]): number {
    if (values.length < 2) return 0;
    
    // Simple linear trend calculation
    const n = values.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = values.reduce((sum, val) => sum + val, 0);
    const sumXY = values.reduce((sum, val, idx) => sum + idx * val, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;
    
    return (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  }

  private getDayOfYear(date: Date): number {
    const start = new Date(date.getFullYear(), 0, 0);
    const diff = date.getTime() - start.getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  }

  private calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  private aggregateByHour(readings: SensorReading[]): Record<string, SensorReading[]> {
    const hourlyData: Record<string, SensorReading[]> = {};
    
    for (const reading of readings) {
      const hour = reading.timestamp.toISOString().substring(0, 13); // YYYY-MM-DDTHH
      if (!hourlyData[hour]) {
        hourlyData[hour] = [];
      }
      hourlyData[hour].push(reading);
    }
    
    return hourlyData;
  }

  private validateAndCleanFeatures(features: Record<string, number>): Record<string, number> {
    const cleaned: Record<string, number> = {};
    
    for (const [key, value] of Object.entries(features)) {
      if (typeof value === 'number' && !isNaN(value) && isFinite(value)) {
        cleaned[key] = value;
      }
    }
    
    return cleaned;
  }

  private findMissingValues(features: Record<string, number>): string[] {
    return Object.entries(features)
      .filter(([_, value]) => value === null || value === undefined || isNaN(value))
      .map(([key, _]) => key);
  }

  private detectOutliers(features: Record<string, number>): string[] {
    const outliers: string[] = [];
    
    for (const [key, value] of Object.entries(features)) {
      const stats = this.featureStats.get(key);
      if (stats) {
        const zScore = Math.abs((value - stats.mean) / stats.std);
        if (zScore > 3) { // 3-sigma rule
          outliers.push(key);
        }
      }
    }
    
    return outliers;
  }

  private initializePipelines(): void {
    // Initialize default feature engineering pipelines
    const defaultPipeline: FeatureEngineeringPipeline = {
      name: 'default',
      version: '1.0.0',
      steps: [
        {
          stepName: 'normalization',
          stepType: 'NORMALIZATION',
          parameters: {},
          inputFeatures: ['temperature_mean', 'humidity_mean', 'soil_moisture_mean'],
          outputFeatures: ['temperature_mean_norm', 'humidity_mean_norm', 'soil_moisture_mean_norm']
        }
      ],
      outputFeatures: []
    };
    
    this.pipelines.set('default', defaultPipeline);
    this.pipelines.set('yield_prediction', defaultPipeline);
    this.pipelines.set('growth_stage', defaultPipeline);
    this.pipelines.set('disease_detection', defaultPipeline);
  }
}

// ============================================================================
// CONFIGURATION INTERFACE
// ============================================================================

export interface FeatureEngineeringConfig {
  enableOutlierDetection: boolean;
  outlierThreshold: number;
  enableFeatureSelection: boolean;
  maxFeatures: number;
  enableCaching: boolean;
  cacheExpirationMs: number;
}

export const defaultFeatureEngineeringConfig: FeatureEngineeringConfig = {
  enableOutlierDetection: true,
  outlierThreshold: 3.0,
  enableFeatureSelection: true,
  maxFeatures: 100,
  enableCaching: true,
  cacheExpirationMs: 3600000 // 1 hour
};