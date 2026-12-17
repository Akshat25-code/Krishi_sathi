/**
 * Pattern Recognition Service for Smart Farming Intelligence
 * 
 * This service implements advanced algorithms for analyzing historical agricultural
 * data to identify patterns, trends, and anomalies that improve yield predictions
 * and farming recommendations.
 */

import { EventEmitter } from 'events';
import { FarmContext, SensorReading, CropData, YieldForecast } from '../types/intelligence';

// ============================================================================
// PATTERN RECOGNITION INTERFACES
// ============================================================================

export interface PatternAnalysisResult {
  patternId: string;
  patternType: PatternType;
  confidence: number;
  description: string;
  timeframe: DateRange;
  impact: PatternImpact;
  recommendations: PatternRecommendation[];
  historicalOccurrences: number;
  nextPredictedOccurrence?: Date;
}

export interface SeasonalPattern {
  season: Season;
  cropType: string;
  averageYield: number;
  yieldVariability: number;
  optimalPlantingWindow: DateRange;
  criticalGrowthPeriods: CriticalPeriod[];
  weatherPatterns: WeatherPattern[];
}

export interface WeatherPattern {
  patternName: string;
  description: string;
  typicalDuration: number; // days
  averageTemperature: number;
  averageRainfall: number;
  averageHumidity: number;
  yieldImpact: number; // -1 to 1
}

export interface CriticalPeriod {
  periodName: string;
  startDaysAfterPlanting: number;
  durationDays: number;
  criticalFactors: string[];
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  mitigationStrategies: string[];
}

export interface PatternRecommendation {
  action: string;
  timing: string;
  expectedBenefit: string;
  implementationCost: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface AnomalyDetectionResult {
  anomalyId: string;
  anomalyType: AnomalyType;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  detectedAt: Date;
  affectedMetrics: string[];
  possibleCauses: string[];
  recommendedActions: string[];
  confidence: number;
}

export interface TrendAnalysis {
  metric: string;
  trendDirection: 'INCREASING' | 'DECREASING' | 'STABLE' | 'VOLATILE';
  trendStrength: number; // 0-1
  changeRate: number; // per unit time
  seasonalComponent: number;
  cyclicalComponent: number;
  forecast: TrendForecast[];
}

export interface TrendForecast {
  date: Date;
  predictedValue: number;
  confidenceInterval: [number, number];
  factors: string[];
}

export type PatternType = 
  | 'SEASONAL_YIELD'
  | 'WEATHER_CYCLE'
  | 'PEST_OUTBREAK'
  | 'DISEASE_PATTERN'
  | 'MARKET_CYCLE'
  | 'SOIL_DEGRADATION'
  | 'IRRIGATION_EFFICIENCY';

export type AnomalyType = 
  | 'YIELD_ANOMALY'
  | 'WEATHER_ANOMALY'
  | 'SENSOR_ANOMALY'
  | 'GROWTH_ANOMALY'
  | 'MARKET_ANOMALY';

export type Season = 'KHARIF' | 'RABI' | 'ZAID';

export interface PatternImpact {
  yieldImpact: number; // percentage change
  costImpact: number; // monetary impact
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  affectedArea: number; // percentage of farm affected
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

// ============================================================================
// PATTERN RECOGNITION SERVICE
// ============================================================================

export class PatternRecognitionService extends EventEmitter {
  private historicalData: Map<string, any[]> = new Map();
  private detectedPatterns: Map<string, PatternAnalysisResult> = new Map();
  private seasonalPatterns: Map<string, SeasonalPattern> = new Map();
  private config: PatternRecognitionConfig;

  constructor(config: PatternRecognitionConfig) {
    super();
    this.config = config;
    this.initializePatternRecognition();
  }

  /**
   * Analyze historical data to identify patterns
   */
  async analyzeHistoricalPatterns(
    farmId: string,
    dataType: 'yield' | 'weather' | 'sensor' | 'all',
    timeframe: DateRange
  ): Promise<PatternAnalysisResult[]> {
    try {
      console.log(`🔍 Analyzing historical patterns for farm ${farmId} (${dataType})`);
      
      // Load historical data
      const historicalData = await this.loadHistoricalData(farmId, dataType, timeframe);
      
      if (historicalData.length === 0) {
        console.warn('No historical data available for pattern analysis');
        return [];
      }
      
      const patterns: PatternAnalysisResult[] = [];
      
      // Analyze different pattern types
      if (dataType === 'yield' || dataType === 'all') {
        const yieldPatterns = await this.analyzeYieldPatterns(historicalData, timeframe);
        patterns.push(...yieldPatterns);
      }
      
      if (dataType === 'weather' || dataType === 'all') {
        const weatherPatterns = await this.analyzeWeatherPatterns(historicalData, timeframe);
        patterns.push(...weatherPatterns);
      }
      
      if (dataType === 'sensor' || dataType === 'all') {
        const sensorPatterns = await this.analyzeSensorPatterns(historicalData, timeframe);
        patterns.push(...sensorPatterns);
      }
      
      // Store detected patterns
      for (const pattern of patterns) {
        this.detectedPatterns.set(pattern.patternId, pattern);
      }
      
      console.log(`✅ Pattern analysis completed: ${patterns.length} patterns detected`);
      this.emit('patternsDetected', { farmId, patterns });
      
      return patterns;
      
    } catch (error) {
      console.error('❌ Pattern analysis failed:', error);
      throw error;
    }
  }

  /**
   * Detect anomalies in real-time data
   */
  async detectAnomalies(
    farmId: string,
    currentData: any,
    dataType: string
  ): Promise<AnomalyDetectionResult[]> {
    try {
      const anomalies: AnomalyDetectionResult[] = [];
      
      // Get historical baseline for comparison
      const baseline = await this.getHistoricalBaseline(farmId, dataType);
      
      if (!baseline) {
        console.warn('No baseline data available for anomaly detection');
        return [];
      }
      
      // Statistical anomaly detection
      const statisticalAnomalies = this.detectStatisticalAnomalies(currentData, baseline);
      anomalies.push(...statisticalAnomalies);
      
      // Pattern-based anomaly detection
      const patternAnomalies = this.detectPatternBasedAnomalies(currentData, farmId);
      anomalies.push(...patternAnomalies);
      
      // Seasonal anomaly detection
      const seasonalAnomalies = this.detectSeasonalAnomalies(currentData, farmId);
      anomalies.push(...seasonalAnomalies);
      
      if (anomalies.length > 0) {
        console.log(`⚠️ ${anomalies.length} anomalies detected for farm ${farmId}`);
        this.emit('anomaliesDetected', { farmId, anomalies });
      }
      
      return anomalies;
      
    } catch (error) {
      console.error('❌ Anomaly detection failed:', error);
      throw error;
    }
  }

  /**
   * Analyze trends in agricultural metrics
   */
  async analyzeTrends(
    farmId: string,
    metric: string,
    timeframe: DateRange
  ): Promise<TrendAnalysis> {
    try {
      console.log(`📈 Analyzing trends for ${metric} on farm ${farmId}`);
      
      // Load time series data
      const timeSeriesData = await this.loadTimeSeriesData(farmId, metric, timeframe);
      
      if (timeSeriesData.length < this.config.minDataPointsForTrend) {
        throw new Error(`Insufficient data points for trend analysis (need ${this.config.minDataPointsForTrend})`);
      }
      
      // Decompose time series
      const decomposition = this.decomposeTimeSeries(timeSeriesData);
      
      // Calculate trend direction and strength
      const trendDirection = this.calculateTrendDirection(decomposition.trend);
      const trendStrength = this.calculateTrendStrength(decomposition.trend);
      const changeRate = this.calculateChangeRate(decomposition.trend);
      
      // Generate forecast
      const forecast = this.generateTrendForecast(decomposition, 30); // 30 days ahead
      
      const trendAnalysis: TrendAnalysis = {
        metric,
        trendDirection,
        trendStrength,
        changeRate,
        seasonalComponent: this.calculateSeasonalStrength(decomposition.seasonal),
        cyclicalComponent: this.calculateCyclicalStrength(decomposition.cyclical),
        forecast
      };
      
      console.log(`✅ Trend analysis completed: ${metric} is ${trendDirection}`);
      return trendAnalysis;
      
    } catch (error) {
      console.error('❌ Trend analysis failed:', error);
      throw error;
    }
  }

  /**
   * Get seasonal patterns for crop planning
   */
  async getSeasonalPatterns(
    region: string,
    cropType: string
  ): Promise<SeasonalPattern[]> {
    try {
      const patterns: SeasonalPattern[] = [];
      
      // Generate patterns for each season
      for (const season of ['KHARIF', 'RABI', 'ZAID'] as Season[]) {
        const pattern = await this.generateSeasonalPattern(region, cropType, season);
        if (pattern) {
          patterns.push(pattern);
        }
      }
      
      return patterns;
      
    } catch (error) {
      console.error('❌ Failed to get seasonal patterns:', error);
      throw error;
    }
  }

  /**
   * Predict optimal planting windows based on patterns
   */
  async predictOptimalPlantingWindows(
    farmId: string,
    cropType: string,
    year: number
  ): Promise<DateRange[]> {
    try {
      console.log(`🌱 Predicting optimal planting windows for ${cropType} in ${year}`);
      
      // Analyze historical planting success patterns
      const historicalData = await this.loadHistoricalPlantingData(farmId, cropType);
      
      // Consider weather patterns
      const weatherPatterns = await this.analyzeWeatherPatterns(historicalData, {
        startDate: new Date(year - 5, 0, 1),
        endDate: new Date(year, 11, 31)
      });
      
      // Generate optimal windows
      const windows = this.calculateOptimalPlantingWindows(
        cropType,
        weatherPatterns,
        historicalData
      );
      
      console.log(`✅ ${windows.length} optimal planting windows identified`);
      return windows;
      
    } catch (error) {
      console.error('❌ Failed to predict planting windows:', error);
      throw error;
    }
  }

  // ============================================================================
  // PRIVATE PATTERN ANALYSIS METHODS
  // ============================================================================

  private async initializePatternRecognition(): Promise<void> {
    console.log('🔍 Initializing Pattern Recognition Service...');
    
    // Load pre-trained pattern models
    await this.loadPatternModels();
    
    // Initialize seasonal patterns
    await this.initializeSeasonalPatterns();
    
    console.log('✅ Pattern Recognition Service initialized');
  }

  private async loadPatternModels(): Promise<void> {
    // In production, this would load trained ML models for pattern recognition
    console.log('📚 Loading pattern recognition models...');
  }

  private async initializeSeasonalPatterns(): Promise<void> {
    // Initialize known seasonal patterns for Indian agriculture
    const patterns: SeasonalPattern[] = [
      {
        season: 'KHARIF',
        cropType: 'RICE',
        averageYield: 2500,
        yieldVariability: 0.15,
        optimalPlantingWindow: {
          startDate: new Date(2024, 5, 15), // June 15
          endDate: new Date(2024, 6, 31)    // July 31
        },
        criticalGrowthPeriods: [
          {
            periodName: 'Transplanting',
            startDaysAfterPlanting: 15,
            durationDays: 10,
            criticalFactors: ['water_availability', 'temperature'],
            riskLevel: 'HIGH',
            mitigationStrategies: ['ensure_adequate_water', 'monitor_temperature']
          }
        ],
        weatherPatterns: [
          {
            patternName: 'Monsoon Onset',
            description: 'Heavy rainfall period crucial for rice cultivation',
            typicalDuration: 45,
            averageTemperature: 28,
            averageRainfall: 800,
            averageHumidity: 85,
            yieldImpact: 0.3
          }
        ]
      },
      {
        season: 'RABI',
        cropType: 'WHEAT',
        averageYield: 3000,
        yieldVariability: 0.12,
        optimalPlantingWindow: {
          startDate: new Date(2024, 10, 1),  // November 1
          endDate: new Date(2024, 11, 15)   // December 15
        },
        criticalGrowthPeriods: [
          {
            periodName: 'Grain Filling',
            startDaysAfterPlanting: 90,
            durationDays: 30,
            criticalFactors: ['temperature', 'water_stress'],
            riskLevel: 'CRITICAL',
            mitigationStrategies: ['temperature_monitoring', 'irrigation_scheduling']
          }
        ],
        weatherPatterns: [
          {
            patternName: 'Winter Cool Period',
            description: 'Cool, dry weather optimal for wheat growth',
            typicalDuration: 60,
            averageTemperature: 18,
            averageRainfall: 100,
            averageHumidity: 60,
            yieldImpact: 0.25
          }
        ]
      }
    ];

    for (const pattern of patterns) {
      const key = `${pattern.season}_${pattern.cropType}`;
      this.seasonalPatterns.set(key, pattern);
    }
  }

  private async loadHistoricalData(
    farmId: string,
    dataType: string,
    timeframe: DateRange
  ): Promise<any[]> {
    // In production, this would query the database
    // For now, generate simulated historical data
    const data: any[] = [];
    const startTime = timeframe.startDate.getTime();
    const endTime = timeframe.endDate.getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    
    for (let time = startTime; time <= endTime; time += dayMs) {
      const date = new Date(time);
      
      if (dataType === 'yield' || dataType === 'all') {
        data.push({
          type: 'yield',
          date,
          value: 1000 + Math.random() * 500 + Math.sin((date.getMonth() / 12) * 2 * Math.PI) * 200,
          cropType: 'WHEAT'
        });
      }
      
      if (dataType === 'weather' || dataType === 'all') {
        data.push({
          type: 'weather',
          date,
          temperature: 20 + Math.random() * 15 + Math.sin((date.getMonth() / 12) * 2 * Math.PI) * 10,
          rainfall: Math.random() * 50,
          humidity: 40 + Math.random() * 40
        });
      }
      
      if (dataType === 'sensor' || dataType === 'all') {
        data.push({
          type: 'sensor',
          date,
          soilMoisture: 30 + Math.random() * 40,
          soilPH: 6.0 + Math.random() * 2.0,
          temperature: 22 + Math.random() * 12
        });
      }
    }
    
    return data;
  }

  private async analyzeYieldPatterns(
    historicalData: any[],
    timeframe: DateRange
  ): Promise<PatternAnalysisResult[]> {
    const patterns: PatternAnalysisResult[] = [];
    
    // Analyze seasonal yield patterns
    const yieldData = historicalData.filter(d => d.type === 'yield');
    if (yieldData.length > 0) {
      const seasonalPattern = this.detectSeasonalYieldPattern(yieldData);
      if (seasonalPattern) {
        patterns.push(seasonalPattern);
      }
    }
    
    return patterns;
  }

  private async analyzeWeatherPatterns(
    historicalData: any[],
    timeframe: DateRange
  ): Promise<PatternAnalysisResult[]> {
    const patterns: PatternAnalysisResult[] = [];
    
    // Analyze weather cycles
    const weatherData = historicalData.filter(d => d.type === 'weather');
    if (weatherData.length > 0) {
      const weatherCycle = this.detectWeatherCycle(weatherData);
      if (weatherCycle) {
        patterns.push(weatherCycle);
      }
    }
    
    return patterns;
  }

  private async analyzeSensorPatterns(
    historicalData: any[],
    timeframe: DateRange
  ): Promise<PatternAnalysisResult[]> {
    const patterns: PatternAnalysisResult[] = [];
    
    // Analyze sensor data patterns
    const sensorData = historicalData.filter(d => d.type === 'sensor');
    if (sensorData.length > 0) {
      const irrigationPattern = this.detectIrrigationEfficiencyPattern(sensorData);
      if (irrigationPattern) {
        patterns.push(irrigationPattern);
      }
    }
    
    return patterns;
  }

  private detectSeasonalYieldPattern(yieldData: any[]): PatternAnalysisResult | null {
    // Simple seasonal pattern detection
    const monthlyYields = new Map<number, number[]>();
    
    for (const data of yieldData) {
      const month = data.date.getMonth();
      if (!monthlyYields.has(month)) {
        monthlyYields.set(month, []);
      }
      monthlyYields.get(month)!.push(data.value);
    }
    
    // Calculate seasonal variation
    const monthlyAverages = new Map<number, number>();
    for (const [month, yields] of monthlyYields) {
      const average = yields.reduce((sum, y) => sum + y, 0) / yields.length;
      monthlyAverages.set(month, average);
    }
    
    const allAverages = Array.from(monthlyAverages.values());
    const overallAverage = allAverages.reduce((sum, avg) => sum + avg, 0) / allAverages.length;
    const variation = Math.max(...allAverages) - Math.min(...allAverages);
    
    if (variation > overallAverage * 0.2) { // 20% variation threshold
      return {
        patternId: `seasonal_yield_${Date.now()}`,
        patternType: 'SEASONAL_YIELD',
        confidence: 0.8,
        description: `Seasonal yield variation detected with ${(variation/overallAverage*100).toFixed(1)}% difference between peak and low months`,
        timeframe: { startDate: yieldData[0].date, endDate: yieldData[yieldData.length-1].date },
        impact: {
          yieldImpact: variation / overallAverage,
          costImpact: 0,
          riskLevel: 'MEDIUM',
          affectedArea: 100
        },
        recommendations: [
          {
            action: 'Adjust planting schedule to optimize for high-yield months',
            timing: 'Before next planting season',
            expectedBenefit: 'Increase average yield by 10-15%',
            implementationCost: 500,
            riskLevel: 'LOW'
          }
        ],
        historicalOccurrences: 1
      };
    }
    
    return null;
  }

  private detectWeatherCycle(weatherData: any[]): PatternAnalysisResult | null {
    // Detect recurring weather patterns
    const temperatures = weatherData.map(d => d.temperature);
    const rainfall = weatherData.map(d => d.rainfall);
    
    // Simple cycle detection using autocorrelation
    const tempCycle = this.detectCyclicalPattern(temperatures);
    const rainCycle = this.detectCyclicalPattern(rainfall);
    
    if (tempCycle.strength > 0.6 || rainCycle.strength > 0.6) {
      return {
        patternId: `weather_cycle_${Date.now()}`,
        patternType: 'WEATHER_CYCLE',
        confidence: Math.max(tempCycle.strength, rainCycle.strength),
        description: `Weather cycle detected with ${tempCycle.period}-day temperature cycle and ${rainCycle.period}-day rainfall cycle`,
        timeframe: { startDate: weatherData[0].date, endDate: weatherData[weatherData.length-1].date },
        impact: {
          yieldImpact: 0.1,
          costImpact: 0,
          riskLevel: 'LOW',
          affectedArea: 100
        },
        recommendations: [
          {
            action: 'Plan irrigation and fertilization based on weather cycles',
            timing: 'Ongoing',
            expectedBenefit: 'Optimize resource usage and timing',
            implementationCost: 200,
            riskLevel: 'LOW'
          }
        ],
        historicalOccurrences: Math.floor(weatherData.length / Math.max(tempCycle.period, rainCycle.period))
      };
    }
    
    return null;
  }

  private detectIrrigationEfficiencyPattern(sensorData: any[]): PatternAnalysisResult | null {
    // Analyze soil moisture patterns to detect irrigation efficiency
    const moistureData = sensorData.map(d => d.soilMoisture);
    
    if (moistureData.length < 30) return null; // Need at least 30 data points
    
    // Calculate irrigation efficiency metrics
    const avgMoisture = moistureData.reduce((sum, m) => sum + m, 0) / moistureData.length;
    const moistureVariability = this.calculateVariability(moistureData);
    
    // Detect if irrigation is inefficient (high variability)
    if (moistureVariability > 0.3) { // 30% coefficient of variation
      return {
        patternId: `irrigation_efficiency_${Date.now()}`,
        patternType: 'IRRIGATION_EFFICIENCY',
        confidence: 0.75,
        description: `Irrigation inefficiency detected with high soil moisture variability (${(moistureVariability*100).toFixed(1)}%)`,
        timeframe: { startDate: sensorData[0].date, endDate: sensorData[sensorData.length-1].date },
        impact: {
          yieldImpact: -0.1, // Negative impact
          costImpact: 1000, // Additional water costs
          riskLevel: 'MEDIUM',
          affectedArea: 100
        },
        recommendations: [
          {
            action: 'Implement drip irrigation or improve irrigation scheduling',
            timing: 'Before next growing season',
            expectedBenefit: 'Reduce water usage by 20-30% and improve yield consistency',
            implementationCost: 5000,
            riskLevel: 'LOW'
          }
        ],
        historicalOccurrences: 1
      };
    }
    
    return null;
  }

  private detectCyclicalPattern(data: number[]): { period: number; strength: number } {
    // Simple autocorrelation-based cycle detection
    let bestPeriod = 1;
    let bestCorrelation = 0;
    
    for (let period = 7; period <= Math.min(365, data.length / 3); period++) {
      const correlation = this.calculateAutocorrelation(data, period);
      if (correlation > bestCorrelation) {
        bestCorrelation = correlation;
        bestPeriod = period;
      }
    }
    
    return { period: bestPeriod, strength: bestCorrelation };
  }

  private calculateAutocorrelation(data: number[], lag: number): number {
    if (lag >= data.length) return 0;
    
    const n = data.length - lag;
    const mean1 = data.slice(0, n).reduce((sum, x) => sum + x, 0) / n;
    const mean2 = data.slice(lag).reduce((sum, x) => sum + x, 0) / n;
    
    let numerator = 0;
    let denom1 = 0;
    let denom2 = 0;
    
    for (let i = 0; i < n; i++) {
      const x1 = data[i] - mean1;
      const x2 = data[i + lag] - mean2;
      numerator += x1 * x2;
      denom1 += x1 * x1;
      denom2 += x2 * x2;
    }
    
    const denominator = Math.sqrt(denom1 * denom2);
    return denominator === 0 ? 0 : numerator / denominator;
  }

  private calculateVariability(data: number[]): number {
    const mean = data.reduce((sum, x) => sum + x, 0) / data.length;
    const variance = data.reduce((sum, x) => sum + Math.pow(x - mean, 2), 0) / data.length;
    const stdDev = Math.sqrt(variance);
    return stdDev / mean; // Coefficient of variation
  }

  // Additional helper methods would be implemented here...
  private async getHistoricalBaseline(farmId: string, dataType: string): Promise<any> {
    // Implementation for getting historical baseline
    return null;
  }

  private detectStatisticalAnomalies(currentData: any, baseline: any): AnomalyDetectionResult[] {
    // Implementation for statistical anomaly detection
    return [];
  }

  private detectPatternBasedAnomalies(currentData: any, farmId: string): AnomalyDetectionResult[] {
    // Implementation for pattern-based anomaly detection
    return [];
  }

  private detectSeasonalAnomalies(currentData: any, farmId: string): AnomalyDetectionResult[] {
    // Implementation for seasonal anomaly detection
    return [];
  }

  private async loadTimeSeriesData(farmId: string, metric: string, timeframe: DateRange): Promise<any[]> {
    // Implementation for loading time series data
    return [];
  }

  private decomposeTimeSeries(data: any[]): { trend: number[]; seasonal: number[]; cyclical: number[] } {
    // Implementation for time series decomposition
    return { trend: [], seasonal: [], cyclical: [] };
  }

  private calculateTrendDirection(trend: number[]): 'INCREASING' | 'DECREASING' | 'STABLE' | 'VOLATILE' {
    // Implementation for trend direction calculation
    return 'STABLE';
  }

  private calculateTrendStrength(trend: number[]): number {
    // Implementation for trend strength calculation
    return 0.5;
  }

  private calculateChangeRate(trend: number[]): number {
    // Implementation for change rate calculation
    return 0;
  }

  private calculateSeasonalStrength(seasonal: number[]): number {
    // Implementation for seasonal strength calculation
    return 0.3;
  }

  private calculateCyclicalStrength(cyclical: number[]): number {
    // Implementation for cyclical strength calculation
    return 0.2;
  }

  private generateTrendForecast(decomposition: any, days: number): TrendForecast[] {
    // Implementation for trend forecasting
    return [];
  }

  private async generateSeasonalPattern(region: string, cropType: string, season: Season): Promise<SeasonalPattern | null> {
    const key = `${season}_${cropType}`;
    return this.seasonalPatterns.get(key) || null;
  }

  private async loadHistoricalPlantingData(farmId: string, cropType: string): Promise<any[]> {
    // Implementation for loading historical planting data
    return [];
  }

  private calculateOptimalPlantingWindows(cropType: string, weatherPatterns: any[], historicalData: any[]): DateRange[] {
    // Implementation for calculating optimal planting windows
    return [];
  }
}

// ============================================================================
// CONFIGURATION INTERFACE
// ============================================================================

export interface PatternRecognitionConfig {
  minDataPointsForPattern: number;
  minDataPointsForTrend: number;
  anomalyDetectionThreshold: number;
  patternConfidenceThreshold: number;
  enableRealTimeDetection: boolean;
  historicalDataRetentionDays: number;
}

export const defaultPatternRecognitionConfig: PatternRecognitionConfig = {
  minDataPointsForPattern: 30,
  minDataPointsForTrend: 50,
  anomalyDetectionThreshold: 2.0, // 2 standard deviations
  patternConfidenceThreshold: 0.7,
  enableRealTimeDetection: true,
  historicalDataRetentionDays: 1095 // 3 years
};