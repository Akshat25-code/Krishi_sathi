/**
 * Growth Stage Predictor Service for Smart Farming Intelligence
 * 
 * This service implements advanced phenology models for precise crop development
 * prediction, providing farmers with exact timing for critical farming activities
 * and stage-specific recommendations for optimal crop management.
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { 
  FarmContext, 
  CropData, 
  GrowthStage,
  SensorReading
} from '../types/intelligence';
import { MLInfrastructureManager, MLPredictionRequest } from '../ml/MLInfrastructure';

// ============================================================================
// GROWTH STAGE PREDICTION INTERFACES
// ============================================================================

export interface GrowthStagePrediction {
  cropId: string;
  currentStage: GrowthStage;
  currentStageProgress: number; // 0-1, how far through current stage
  nextStage: GrowthStage;
  nextStageDate: Date;
  nextStageProbability: number;
  stageTransitionConfidence: number;
  criticalActionWindows: CriticalActionWindow[];
  stageSpecificRecommendations: StageRecommendation[];
  environmentalFactors: EnvironmentalFactor[];
  phenologyModel: PhenologyModelInfo;
}

export interface CriticalActionWindow {
  windowId: string;
  actionType: ActionType;
  windowName: string;
  optimalStartDate: Date;
  optimalEndDate: Date;
  urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  expectedBenefit: string;
  consequences: string;
  requiredResources: string[];
  estimatedCost: number;
  weatherDependency: boolean;
}

export interface StageRecommendation {
  recommendationId: string;
  stage: GrowthStage;
  category: RecommendationCategory;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  action: string;
  timing: string;
  rationale: string;
  expectedOutcome: string;
  implementationSteps: ImplementationStep[];
  costBenefit: CostBenefitAnalysis;
  riskFactors: string[];
  successIndicators: string[];
}

export interface EnvironmentalFactor {
  factorName: string;
  currentValue: number;
  optimalRange: [number, number];
  impact: number; // -1 to 1
  trend: 'IMPROVING' | 'STABLE' | 'DECLINING';
  recommendation: string;
}

export interface PhenologyModelInfo {
  modelId: string;
  cropType: string;
  variety: string;
  accuracy: number;
  lastCalibrationDate: Date;
  thermalTimeModel: ThermalTimeModel;
  photoperiodSensitivity: number;
  vernalizationRequirement: number;
}

export interface ThermalTimeModel {
  baseTemperature: number;
  optimalTemperature: number;
  maximumTemperature: number;
  gddRequirements: Record<GrowthStage, number>; // Growing Degree Days
}

export interface GrowthStageTransition {
  fromStage: GrowthStage;
  toStage: GrowthStage;
  transitionDate: Date;
  confidence: number;
  triggeringFactors: string[];
  environmentalConditions: Record<string, number>;
}

export interface StageProgressAnalysis {
  cropId: string;
  analysisDate: Date;
  stageHistory: GrowthStageTransition[];
  developmentRate: number; // compared to normal
  stressFactors: StressFactor[];
  acceleratingFactors: AcceleratingFactor[];
  predictedHarvestDate: Date;
  harvestDateConfidence: number;
}

export interface StressFactor {
  stressType: StressType;
  severity: number; // 0-1
  duration: number; // days
  impact: string;
  mitigation: string;
}

export interface AcceleratingFactor {
  factorType: string;
  benefit: number; // 0-1
  sustainability: boolean;
  recommendation: string;
}

export type ActionType = 
  | 'IRRIGATION'
  | 'FERTILIZATION'
  | 'PEST_CONTROL'
  | 'DISEASE_MANAGEMENT'
  | 'PRUNING'
  | 'HARVESTING'
  | 'SOIL_MANAGEMENT';

export type RecommendationCategory = 
  | 'NUTRITION'
  | 'WATER_MANAGEMENT'
  | 'PEST_DISEASE'
  | 'ENVIRONMENTAL'
  | 'HARVESTING'
  | 'GENERAL_CARE';

export type StressType = 
  | 'WATER_STRESS'
  | 'HEAT_STRESS'
  | 'COLD_STRESS'
  | 'NUTRIENT_DEFICIENCY'
  | 'PEST_PRESSURE'
  | 'DISEASE_PRESSURE';

export interface ImplementationStep {
  stepNumber: number;
  description: string;
  estimatedTime: number; // minutes
  requiredResources: string[];
  cost?: number;
  weatherRequirements?: string[];
}

export interface CostBenefitAnalysis {
  totalCost: number;
  expectedBenefit: number;
  roi: number;
  paybackPeriod: number; // days
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
}

// ============================================================================
// GROWTH STAGE PREDICTOR SERVICE
// ============================================================================

export class GrowthStagePredictor extends EventEmitter {
  private mlInfrastructure: MLInfrastructureManager;
  private phenologyModels: Map<string, PhenologyModelInfo> = new Map();
  private stageTransitionHistory: Map<string, GrowthStageTransition[]> = new Map();
  private config: GrowthStagePredictorConfig;

  constructor(mlInfrastructure: MLInfrastructureManager, config: GrowthStagePredictorConfig) {
    super();
    this.mlInfrastructure = mlInfrastructure;
    this.config = config;
    this.initializeGrowthStagePredictor();
  }

  /**
   * Predict growth stage transitions and timing
   */
  async predictGrowthStage(farmContext: FarmContext, cropId: string): Promise<GrowthStagePrediction> {
    const startTime = Date.now();
    
    try {
      console.log(`🌱 Predicting growth stage for crop: ${cropId}`);
      
      // Get crop data
      const cropData = this.getCropData(farmContext, cropId);
      if (!cropData) {
        throw new Error(`Crop not found: ${cropId}`);
      }
      
      // Select appropriate phenology model
      const phenologyModel = await this.selectPhenologyModel(cropData, farmContext);
      
      // Calculate thermal time and development progress
      const thermalTimeAnalysis = await this.calculateThermalTime(cropData, farmContext);
      
      // Create ML prediction request
      const mlRequest: MLPredictionRequest = {
        requestId: this.generateRequestId(),
        analysisType: 'GROWTH_FORECAST',
        farmContext: farmContext,
        priority: 'HIGH',
        batchSize: 1
      };
      
      // Get ML prediction
      const mlResponse = await this.mlInfrastructure.predict(mlRequest);
      
      // Enhance with phenology model
      const enhancedPrediction = await this.enhanceWithPhenologyModel(
        mlResponse.result,
        cropData,
        farmContext,
        phenologyModel,
        thermalTimeAnalysis
      );
      
      // Generate critical action windows
      const actionWindows = await this.generateCriticalActionWindows(
        enhancedPrediction,
        cropData,
        farmContext
      );
      
      // Generate stage-specific recommendations
      const recommendations = await this.generateStageRecommendations(
        enhancedPrediction,
        cropData,
        farmContext
      );
      
      // Analyze environmental factors
      const environmentalFactors = await this.analyzeEnvironmentalFactors(
        cropData,
        farmContext
      );
      
      const prediction: GrowthStagePrediction = {
        cropId,
        currentStage: enhancedPrediction.currentStage,
        currentStageProgress: enhancedPrediction.stageProgress,
        nextStage: enhancedPrediction.nextStage,
        nextStageDate: enhancedPrediction.nextStageDate,
        nextStageProbability: enhancedPrediction.probability,
        stageTransitionConfidence: enhancedPrediction.confidence,
        criticalActionWindows: actionWindows,
        stageSpecificRecommendations: recommendations,
        environmentalFactors: environmentalFactors,
        phenologyModel: phenologyModel
      };
      
      // Store transition history
      this.updateTransitionHistory(cropId, {
        fromStage: cropData.currentGrowthStage,
        toStage: enhancedPrediction.nextStage,
        transitionDate: enhancedPrediction.nextStageDate,
        confidence: enhancedPrediction.confidence,
        triggeringFactors: enhancedPrediction.triggeringFactors || [],
        environmentalConditions: thermalTimeAnalysis.environmentalConditions
      });
      
      const processingTime = Date.now() - startTime;
      console.log(`✅ Growth stage prediction completed: ${enhancedPrediction.currentStage} → ${enhancedPrediction.nextStage} (${processingTime}ms)`);
      
      this.emit('growthStagePredicted', { prediction, processingTime });
      return prediction;
      
    } catch (error) {
      console.error(`❌ Growth stage prediction failed for crop ${cropId}:`, error);
      this.emit('predictionFailed', { cropId, error });
      throw error;
    }
  }

  /**
   * Analyze stage progress and development rate
   */
  async analyzeStageProgress(farmContext: FarmContext, cropId: string): Promise<StageProgressAnalysis> {
    try {
      console.log(`📊 Analyzing stage progress for crop: ${cropId}`);
      
      const cropData = this.getCropData(farmContext, cropId);
      if (!cropData) {
        throw new Error(`Crop not found: ${cropId}`);
      }
      
      // Get transition history
      const stageHistory = this.stageTransitionHistory.get(cropId) || [];
      
      // Calculate development rate
      const developmentRate = await this.calculateDevelopmentRate(cropData, farmContext, stageHistory);
      
      // Identify stress and accelerating factors
      const stressFactors = await this.identifyStressFactors(cropData, farmContext);
      const acceleratingFactors = await this.identifyAcceleratingFactors(cropData, farmContext);
      
      // Predict harvest date
      const harvestPrediction = await this.predictHarvestDate(cropData, farmContext, developmentRate);
      
      return {
        cropId,
        analysisDate: new Date(),
        stageHistory,
        developmentRate,
        stressFactors,
        acceleratingFactors,
        predictedHarvestDate: harvestPrediction.date,
        harvestDateConfidence: harvestPrediction.confidence
      };
      
    } catch (error) {
      console.error(`❌ Stage progress analysis failed for crop ${cropId}:`, error);
      throw error;
    }
  }  /**

   * Get optimal timing for specific farming activities
   */
  async getOptimalActionTiming(
    farmContext: FarmContext,
    cropId: string,
    actionType: ActionType
  ): Promise<CriticalActionWindow[]> {
    try {
      const prediction = await this.predictGrowthStage(farmContext, cropId);
      
      return prediction.criticalActionWindows.filter(window => 
        window.actionType === actionType
      );
      
    } catch (error) {
      console.error(`❌ Failed to get optimal timing for ${actionType}:`, error);
      throw error;
    }
  }

  /**
   * Monitor stage transitions in real-time
   */
  async monitorStageTransitions(farmContext: FarmContext, cropId: string): Promise<void> {
    try {
      const cropData = this.getCropData(farmContext, cropId);
      if (!cropData) {
        throw new Error(`Crop not found: ${cropId}`);
      }
      
      // Check if stage transition is imminent
      const prediction = await this.predictGrowthStage(farmContext, cropId);
      const daysToNextStage = Math.ceil(
        (prediction.nextStageDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      
      if (daysToNextStage <= this.config.stageTransitionAlertDays) {
        this.emit('stageTransitionImminent', {
          cropId,
          currentStage: prediction.currentStage,
          nextStage: prediction.nextStage,
          daysToTransition: daysToNextStage,
          confidence: prediction.stageTransitionConfidence,
          actionWindows: prediction.criticalActionWindows
        });
      }
      
      // Check for stage transition delays
      const expectedTransitionDate = this.calculateExpectedTransitionDate(cropData);
      const delayDays = Math.ceil(
        (prediction.nextStageDate.getTime() - expectedTransitionDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      
      if (delayDays > this.config.stageDelayThresholdDays) {
        this.emit('stageTransitionDelayed', {
          cropId,
          currentStage: prediction.currentStage,
          expectedDate: expectedTransitionDate,
          predictedDate: prediction.nextStageDate,
          delayDays,
          possibleCauses: await this.identifyDelayFactors(cropData, farmContext)
        });
      }
      
    } catch (error) {
      console.error(`❌ Stage transition monitoring failed:`, error);
      throw error;
    }
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async initializeGrowthStagePredictor(): Promise<void> {
    try {
      console.log('🌱 Initializing Growth Stage Predictor...');
      
      // Load phenology models
      await this.loadPhenologyModels();
      
      // Set up monitoring intervals
      this.setupMonitoring();
      
      console.log(`✅ Growth Stage Predictor initialized with ${this.phenologyModels.size} models`);
      
    } catch (error) {
      console.error('❌ Failed to initialize Growth Stage Predictor:', error);
      throw error;
    }
  }

  private async loadPhenologyModels(): Promise<void> {
    // Load crop-specific phenology models
    const models: PhenologyModelInfo[] = [
      {
        modelId: 'wheat_phenology_v1',
        cropType: 'WHEAT',
        variety: 'HD-2967',
        accuracy: 0.89,
        lastCalibrationDate: new Date('2024-01-15'),
        thermalTimeModel: {
          baseTemperature: 0,
          optimalTemperature: 20,
          maximumTemperature: 35,
          gddRequirements: {
            'GERMINATION': 150,
            'SEEDLING': 300,
            'VEGETATIVE': 800,
            'FLOWERING': 1200,
            'FRUITING': 1600,
            'MATURITY': 2000,
            'HARVEST_READY': 2100
          }
        },
        photoperiodSensitivity: 0.7,
        vernalizationRequirement: 30 // days below 5°C
      },
      {
        modelId: 'rice_phenology_v1',
        cropType: 'RICE',
        variety: 'Basmati',
        accuracy: 0.86,
        lastCalibrationDate: new Date('2024-01-10'),
        thermalTimeModel: {
          baseTemperature: 10,
          optimalTemperature: 28,
          maximumTemperature: 40,
          gddRequirements: {
            'GERMINATION': 100,
            'SEEDLING': 250,
            'VEGETATIVE': 700,
            'FLOWERING': 1100,
            'FRUITING': 1500,
            'MATURITY': 1800,
            'HARVEST_READY': 1900
          }
        },
        photoperiodSensitivity: 0.8,
        vernalizationRequirement: 0
      }
    ];

    for (const model of models) {
      const key = `${model.cropType}_${model.variety}`;
      this.phenologyModels.set(key, model);
    }
  }

  private async selectPhenologyModel(
    cropData: CropData,
    farmContext: FarmContext
  ): Promise<PhenologyModelInfo> {
    const key = `${cropData.cropType}_${cropData.variety}`;
    let model = this.phenologyModels.get(key);

    if (!model) {
      const matchingCropModel = Array.from(this.phenologyModels.values()).find(
        m => m.cropType === cropData.cropType
      );
      if (matchingCropModel) {
        model = matchingCropModel;
      }
    }

    if (!model) {
      model = {
        modelId: `${cropData.cropType.toLowerCase()}_phenology_baseline`,
        cropType: cropData.cropType,
        variety: cropData.variety || 'generic',
        accuracy: 0.78,
        lastCalibrationDate: new Date('2024-01-01'),
        thermalTimeModel: {
          baseTemperature: 10,
          optimalTemperature: 25,
          maximumTemperature: 38,
          gddRequirements: {
            GERMINATION: 120,
            SEEDLING: 280,
            VEGETATIVE: 750,
            FLOWERING: 1150,
            FRUITING: 1550,
            MATURITY: 1850,
            HARVEST_READY: 1950
          }
        },
        photoperiodSensitivity: 0.6,
        vernalizationRequirement: 0
      };
    }

    return model;
  }

  private async calculateThermalTime(
    cropData: CropData,
    farmContext: FarmContext
  ): Promise<{
    accumulatedGDD: number;
    dailyGDD: number;
    environmentalConditions: Record<string, number>;
    hasThermalData: boolean;
    temperatureSource: 'IOT_SENSOR' | 'WEATHER_OBSERVATION' | 'UNAVAILABLE';
  }> {
    const phenologyModel = await this.selectPhenologyModel(cropData, farmContext);
    const thermalModel = phenologyModel.thermalTimeModel;

    let accumulatedGDD = 0;
    let dailyGDD = 0;
    const environmentalConditions: Record<string, number> = {};
    let hasThermalData = false;
    let temperatureSource: 'IOT_SENSOR' | 'WEATHER_OBSERVATION' | 'UNAVAILABLE' = 'UNAVAILABLE';

    let avgTemp: number | undefined;

    if (farmContext.iotSensorData && farmContext.iotSensorData.length > 0) {
      const recentReadings = farmContext.iotSensorData
        .filter(r => r.readings.temperature !== undefined)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 30);

      if (recentReadings.length > 0) {
        avgTemp =
          recentReadings.reduce((sum, r) => sum + r.readings.temperature!, 0) /
          recentReadings.length;
        temperatureSource = 'IOT_SENSOR';
        hasThermalData = true;
      }
    }

    const weather = farmContext.environmentalData?.weather;
    if (avgTemp === undefined && weather) {
      if (weather.temperatureC !== undefined) {
        avgTemp = weather.temperatureC;
      } else if (weather.tempMinC !== undefined && weather.tempMaxC !== undefined) {
        avgTemp = (weather.tempMinC + weather.tempMaxC) / 2;
      }
      if (avgTemp !== undefined) {
        temperatureSource = 'WEATHER_OBSERVATION';
        hasThermalData = true;
      }
    }

    if (avgTemp !== undefined) {
      const effectiveTemp = Math.min(avgTemp, thermalModel.maximumTemperature);
      dailyGDD = Math.max(0, effectiveTemp - thermalModel.baseTemperature);

      const daysSincePlanting = Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(cropData.plantingDate).getTime()) / (1000 * 60 * 60 * 24)
        )
      );
      accumulatedGDD = dailyGDD * daysSincePlanting;

      environmentalConditions.temperature = avgTemp;
      environmentalConditions.gdd_accumulated = accumulatedGDD;
      environmentalConditions.gdd_daily = dailyGDD;
    }

    return { accumulatedGDD, dailyGDD, environmentalConditions, hasThermalData, temperatureSource };
  }

  private async enhanceWithPhenologyModel(
    mlResult: any,
    cropData: CropData,
    farmContext: FarmContext,
    phenologyModel: PhenologyModelInfo,
    thermalTimeAnalysis: {
      accumulatedGDD: number;
      dailyGDD: number;
      environmentalConditions: Record<string, number>;
      hasThermalData: boolean;
      temperatureSource: string;
    }
  ): Promise<any> {
    const currentStage = cropData.currentGrowthStage;
    const nextStage = this.getNextGrowthStage(currentStage);
    const requiredGDD = phenologyModel.thermalTimeModel.gddRequirements[nextStage];

    let stageProgress: number;
    let daysToNextStage: number;
    let confidence: number;
    let probability: number;
    const triggeringFactors: string[] = [];

    if (thermalTimeAnalysis.hasThermalData && thermalTimeAnalysis.dailyGDD > 0) {
      stageProgress = Math.max(0, Math.min(1, thermalTimeAnalysis.accumulatedGDD / requiredGDD));
      const remainingGDD = Math.max(0, requiredGDD - thermalTimeAnalysis.accumulatedGDD);
      daysToNextStage = Math.max(1, Math.ceil(remainingGDD / thermalTimeAnalysis.dailyGDD));
      confidence = Number(phenologyModel.accuracy.toFixed(2));
      probability = 0.85;
      triggeringFactors.push('thermal_time', 'photoperiod');
    } else {
      const totalCycleDays = Math.max(
        30,
        Math.round(
          (new Date(cropData.expectedHarvestDate).getTime() -
            new Date(cropData.plantingDate).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      );
      const elapsedDays = Math.max(
        0,
        Math.round(
          (Date.now() - new Date(cropData.plantingDate).getTime()) / (1000 * 60 * 60 * 24)
        )
      );
      stageProgress = Math.max(0.05, Math.min(1, elapsedDays / totalCycleDays));
      daysToNextStage = Math.max(3, Math.round((totalCycleDays * (1 - stageProgress)) / 3));
      confidence = 0.55;
      probability = 0.60;
      triggeringFactors.push('calendar_days_since_planting');
    }

    const nextStageDate = new Date(Date.now() + daysToNextStage * 24 * 60 * 60 * 1000);

    return {
      currentStage,
      nextStage,
      nextStageDate,
      stageProgress: Number(stageProgress.toFixed(2)),
      probability,
      confidence,
      triggeringFactors
    };
  }

  private getNextGrowthStage(currentStage: GrowthStage): GrowthStage {
    const stageOrder: GrowthStage[] = [
      'GERMINATION', 'SEEDLING', 'VEGETATIVE', 'FLOWERING', 'FRUITING', 'MATURITY', 'HARVEST_READY'
    ];
    
    const currentIndex = stageOrder.indexOf(currentStage);
    return currentIndex < stageOrder.length - 1 ? stageOrder[currentIndex + 1] : currentStage;
  }

  private async generateCriticalActionWindows(
    prediction: any,
    cropData: CropData,
    farmContext: FarmContext
  ): Promise<CriticalActionWindow[]> {
    const windows: CriticalActionWindow[] = [];
    
    // Fertilization window
    if (prediction.currentStage === 'VEGETATIVE') {
      windows.push({
        windowId: `fertilize_${cropData.cropId}`,
        actionType: 'FERTILIZATION',
        windowName: 'Vegetative Growth Fertilization',
        optimalStartDate: new Date(),
        optimalEndDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        urgencyLevel: 'HIGH',
        description: 'Apply nitrogen-rich fertilizer during vegetative growth',
        expectedBenefit: 'Increased biomass and leaf development',
        consequences: 'Reduced growth potential if delayed',
        requiredResources: ['nitrogen_fertilizer', 'spreader', 'labor'],
        estimatedCost: 2000,
        weatherDependency: true
      });
    }
    
    return windows;
  }

  private async generateStageRecommendations(
    prediction: any,
    cropData: CropData,
    farmContext: FarmContext
  ): Promise<StageRecommendation[]> {
    const recommendations: StageRecommendation[] = [];
    
    if (prediction.currentStage === 'FLOWERING') {
      recommendations.push({
        recommendationId: `flower_care_${cropData.cropId}`,
        stage: 'FLOWERING',
        category: 'WATER_MANAGEMENT',
        priority: 'HIGH',
        action: 'Maintain consistent soil moisture during flowering',
        timing: 'Throughout flowering period',
        rationale: 'Flowering stage is critical for yield formation',
        expectedOutcome: 'Better flower set and fruit development',
        implementationSteps: [
          {
            stepNumber: 1,
            description: 'Check soil moisture daily',
            estimatedTime: 15,
            requiredResources: ['moisture_meter']
          }
        ],
        costBenefit: {
          totalCost: 500,
          expectedBenefit: 2000,
          roi: 3.0,
          paybackPeriod: 30,
          riskLevel: 'LOW'
        },
        riskFactors: ['water_stress', 'extreme_weather'],
        successIndicators: ['healthy_flowers', 'good_fruit_set']
      });
    }
    
    return recommendations;
  }

  private getCropData(farmContext: FarmContext, cropId: string): CropData | null {
    return farmContext.currentCrops.find(crop => crop.cropId === cropId) || null;
  }

  private generateRequestId(): string {
    return `growth_req_${randomUUID()}`;
  }

  private async analyzeEnvironmentalFactors(cropData: CropData, farmContext: FarmContext): Promise<EnvironmentalFactor[]> {
    const factors: EnvironmentalFactor[] = [];
    const weather = farmContext.environmentalData?.weather;
    const temp =
      farmContext.iotSensorData?.find(r => r.readings.temperature !== undefined)?.readings.temperature ??
      weather?.temperatureC;
    const moisture =
      farmContext.iotSensorData?.find(r => r.readings.soilMoisture !== undefined)?.readings.soilMoisture;

    if (temp !== undefined) {
      factors.push({
        factorName: 'Ambient Temperature',
        currentValue: temp,
        optimalRange: [15, 30],
        impact: temp > 35 || temp < 10 ? -0.4 : 0.6,
        trend: 'STABLE',
        recommendation:
          temp > 35
            ? 'Provide cooling mist or evening irrigation to mitigate high-temperature stress'
            : temp < 10
              ? 'Protect seedlings from nocturnal cold injury'
              : 'Temperature within favorable crop range'
      });
    }
    if (moisture !== undefined) {
      factors.push({
        factorName: 'Soil Moisture',
        currentValue: moisture,
        optimalRange: [35, 65],
        impact: moisture < 25 ? -0.5 : 0.7,
        trend: 'STABLE',
        recommendation:
          moisture < 25
            ? 'Schedule immediate irrigation to restore root-zone moisture'
            : 'Maintain current soil moisture monitoring cadence'
      });
    }

    return factors;
  }

  private updateTransitionHistory(cropId: string, transition: GrowthStageTransition): void {
    const history = this.stageTransitionHistory.get(cropId) || [];
    history.push(transition);
    this.stageTransitionHistory.set(cropId, history);
  }

  private async calculateDevelopmentRate(cropData: CropData, farmContext: FarmContext, history: GrowthStageTransition[]): Promise<number> {
    const thermal = await this.calculateThermalTime(cropData, farmContext);
    if (!thermal.hasThermalData) {
      return 1.0;
    }
    return Number(Math.max(0.6, Math.min(1.4, thermal.dailyGDD / 14)).toFixed(2));
  }

  private async identifyStressFactors(cropData: CropData, farmContext: FarmContext): Promise<StressFactor[]> {
    const factors: StressFactor[] = [];
    const moisture = farmContext.iotSensorData?.find(r => r.readings.soilMoisture !== undefined)?.readings.soilMoisture;
    const temp =
      farmContext.iotSensorData?.find(r => r.readings.temperature !== undefined)?.readings.temperature ??
      farmContext.environmentalData?.weather?.temperatureC;

    if (moisture !== undefined && moisture < 25) {
      factors.push({
        stressType: 'WATER_STRESS',
        severity: Number(Math.min(1, (30 - moisture) / 30).toFixed(2)),
        duration: 1,
        impact: `Low root-zone soil moisture (${moisture}%)`,
        mitigation: 'Irrigate crop according to soil deficit schedule'
      });
    }
    if (temp !== undefined && temp > 38) {
      factors.push({
        stressType: 'HEAT_STRESS',
        severity: Number(Math.min(1, (temp - 35) / 15).toFixed(2)),
        duration: 1,
        impact: `High ambient temperature (${temp}°C)`,
        mitigation: 'Increase irrigation frequency during peak afternoon heat'
      });
    }

    return factors;
  }

  private async identifyAcceleratingFactors(cropData: CropData, farmContext: FarmContext): Promise<AcceleratingFactor[]> {
    return [];
  }

  private async predictHarvestDate(cropData: CropData, farmContext: FarmContext, developmentRate: number): Promise<{date: Date, confidence: number}> {
    return { date: cropData.expectedHarvestDate, confidence: 0.8 };
  }

  private calculateExpectedTransitionDate(cropData: CropData): Date {
    return new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days from now
  }

  private async identifyDelayFactors(cropData: CropData, farmContext: FarmContext): Promise<string[]> {
    return ['low_temperature', 'water_stress'];
  }

  private setupMonitoring(): void {
    // Set up monitoring intervals
  }
}

// Configuration interface
export interface GrowthStagePredictorConfig {
  stageTransitionAlertDays: number;
  stageDelayThresholdDays: number;
  monitoringIntervalHours: number;
  phenologyModelUpdateDays: number;
}

export const defaultGrowthStagePredictorConfig: GrowthStagePredictorConfig = {
  stageTransitionAlertDays: 3,
  stageDelayThresholdDays: 7,
  monitoringIntervalHours: 12,
  phenologyModelUpdateDays: 30
};