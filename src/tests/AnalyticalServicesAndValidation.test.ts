import { GrowthStagePredictor, defaultGrowthStagePredictorConfig } from '../services/GrowthStagePredictor';
import { SmartIrrigationOptimizer, defaultSmartIrrigationOptimizerConfig } from '../services/SmartIrrigationOptimizer';
import { MarketRiskAssessor, defaultMarketRiskAssessorConfig } from '../services/MarketRiskAssessor';
import { InputCostOptimizer } from '../services/InputCostOptimizerCore';
import { defaultInputCostOptimizerConfig } from '../services/InputCostOptimizer';
import { MLInfrastructureManager } from '../ml/MLInfrastructure';
import {
  validateFarmProfile,
  validateCropData,
  validateSensorReading,
  validateFarmContext,
  validateResourceConstraints
} from '../validation/intelligenceValidation';
import { FarmContext, CropType } from '../types/intelligence';

function createMockMLInfrastructure(): jest.Mocked<MLInfrastructureManager> {
  return {
    predict: jest.fn().mockResolvedValue({
      requestId: 'req_test',
      predictionId: 'pred_test',
      analysisType: 'RESOURCE_OPTIMIZATION',
      result: { confidence: 0.85 },
      confidence: 0.85,
      processingTimeMs: 50,
      modelUsed: 'test_model',
      featuresUsed: ['temperature', 'soil_moisture'],
      metadata: {
        featureProcessingTime: 10,
        inferenceTime: 30,
        postProcessingTime: 10,
        resourceUsed: 'cpu_01'
      }
    }),
    batchPredict: jest.fn(),
    getSystemHealth: jest.fn(),
    getAvailableModels: jest.fn(),
    updateModelConfiguration: jest.fn(),
    scaleComputeResources: jest.fn(),
    destroy: jest.fn()
  } as unknown as jest.Mocked<MLInfrastructureManager>;
}

function createSampleFarmContext(cropType: CropType = 'WHEAT'): FarmContext {
  const now = new Date();
  return {
    farmProfile: {
      farmId: 'farm001',
      farmerId: 'farmer001',
      location: { latitude: 28.6139, longitude: 77.209 },
      farmSize: 10,
      soilType: {},
      irrigationType: {},
      technologyLevel: {},
      preferredLanguage: 'en',
      createdAt: now,
      updatedAt: now
    },
    currentCrops: [
      {
        cropId: 'crop001',
        cropType,
        variety: 'Test Variety',
        plantingDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        expectedHarvestDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        currentGrowthStage: 'VEGETATIVE',
        areaPlanted: 5,
        targetYield: 3000,
        currentHealth: {}
      }
    ],
    environmentalData: {
      weather: {},
      soilConditions: {},
      climateData: {}
    },
    historicalData: {
      previousYields: [],
      weatherHistory: [],
      practiceHistory: []
    },
    iotSensorData: [
      {
        sensorId: 'sensor001',
        sensorType: 'SOIL_MOISTURE',
        location: { latitude: 28.6139, longitude: 77.209 },
        timestamp: new Date(Date.now() - 60 * 60 * 1000),
        readings: {
          temperature: 24,
          humidity: 60,
          soilMoisture: 45,
          soilPH: 6.5
        },
        qualityScore: 0.9,
        calibrationStatus: {}
      }
    ],
    marketContext: {
      currentPrices: [],
      priceForecasts: [],
      marketTrends: []
    }
  };
}

describe('Repaired Analytical Services and Validation', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GrowthStagePredictor', () => {
    it('should predict the next growth stage and critical action windows', async () => {
      const mockML = createMockMLInfrastructure();
      const predictor = new GrowthStagePredictor(mockML, defaultGrowthStagePredictorConfig);
      const context = createSampleFarmContext('WHEAT');

      const prediction = await predictor.predictGrowthStage(context, 'crop001');

      expect(prediction.cropId).toBe('crop001');
      expect(prediction.currentStage).toBe('VEGETATIVE');
      expect(prediction.nextStage).toBe('FLOWERING');
      expect(prediction.nextStageDate).toBeInstanceOf(Date);
      expect(prediction.stageTransitionConfidence).toBeGreaterThan(0);
      expect(prediction.criticalActionWindows.length).toBeGreaterThan(0);
      expect(mockML.predict).toHaveBeenCalledTimes(1);
    });

    it('should throw when predicting growth stage for an unknown cropId', async () => {
      const mockML = createMockMLInfrastructure();
      const predictor = new GrowthStagePredictor(mockML, defaultGrowthStagePredictorConfig);

      await expect(
        predictor.predictGrowthStage(createSampleFarmContext(), 'missing_crop')
      ).rejects.toThrow('Crop not found');
    });
  });

  describe('SmartIrrigationOptimizer', () => {
    it('should generate irrigation plan, water budget, and analytics', async () => {
      const mockML = createMockMLInfrastructure();
      const optimizer = new SmartIrrigationOptimizer(mockML, defaultSmartIrrigationOptimizerConfig);
      const context = createSampleFarmContext('WHEAT');

      const plan = await optimizer.optimizeIrrigation(context, 7);

      expect(plan.farmId).toBe('farm001');
      expect(plan.planningHorizon).toBe(7);
      expect(plan.overallWaterEfficiency).toBeGreaterThan(0);
      expect(plan.overallWaterEfficiency).toBeLessThanOrEqual(1);
      expect(plan.zoneOptimizations).toHaveLength(1);
      expect(plan.irrigationSchedule).toHaveLength(1);
      expect(plan.waterBudget.totalAllocation).toBeGreaterThan(0);
      expect(plan.conservationStrategies.length).toBeGreaterThan(0);
      expect(plan.automationRecommendations.length).toBeGreaterThan(0);
      expect(plan.alertThresholds.length).toBeGreaterThan(0);

      const analytics = await optimizer.getWaterUsageAnalytics('farm001', {
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(),
        granularity: 'WEEKLY'
      });

      expect(analytics.farmId).toBe('farm001');
      expect(analytics.usageMetrics.totalWaterUsed).toBeGreaterThanOrEqual(0);
      expect(analytics.benchmarks.length).toBeGreaterThan(0);
    });

    it('should fail analytics lookup when no irrigation plan exists', async () => {
      const mockML = createMockMLInfrastructure();
      const optimizer = new SmartIrrigationOptimizer(mockML, defaultSmartIrrigationOptimizerConfig);

      await expect(
        optimizer.getWaterUsageAnalytics('unknown_farm', {
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
          endDate: new Date(),
          granularity: 'DAILY'
        })
      ).rejects.toThrow('No irrigation plan found');
    });
  });

  describe('MarketRiskAssessor', () => {
    it('should assess market risks without NaN for crops lacking seeded history', async () => {
      const mockML = createMockMLInfrastructure();
      const config = { ...defaultMarketRiskAssessorConfig, enableRealTimeMonitoring: false };
      const assessor = new MarketRiskAssessor(mockML, config);
      const context = createSampleFarmContext('POTATO');

      const assessment = await assessor.assessMarketRisks(context);

      expect(assessment.farmId).toBe('farm001');
      expect(Number.isNaN(assessment.overallMarketRisk)).toBe(false);
      expect(assessment.overallMarketRisk).toBeGreaterThanOrEqual(0);
      expect(assessment.overallMarketRisk).toBeLessThanOrEqual(1);
      expect(assessment.priceVolatilityAnalysis.cropPriceAnalysis).toHaveLength(1);
      const range = assessment.priceVolatilityAnalysis.cropPriceAnalysis[0].priceRange;
      expect(Number.isFinite(range.low)).toBe(true);
      expect(Number.isFinite(range.high)).toBe(true);
      expect(Number.isFinite(range.average)).toBe(true);
    });

    it('should handle empty crop lists safely in market risk assessment', async () => {
      const mockML = createMockMLInfrastructure();
      const config = { ...defaultMarketRiskAssessorConfig, enableRealTimeMonitoring: false };
      const assessor = new MarketRiskAssessor(mockML, config);
      const emptyContext = { ...createSampleFarmContext(), currentCrops: [] };

      const assessment = await assessor.assessMarketRisks(emptyContext);

      expect(assessment.overallMarketRisk).toBe(0);
      expect(assessment.priceVolatilityAnalysis.riskExposure.totalExposure).toBe(0);
    });
  });

  describe('InputCostOptimizer', () => {
    it('should calculate positive input cost optimizations and ROI', async () => {
      const mockML = createMockMLInfrastructure();
      const optimizer = new InputCostOptimizer(mockML, defaultInputCostOptimizerConfig);
      const context = createSampleFarmContext('WHEAT');

      const plan = await optimizer.optimizeInputCosts(context, 180);

      expect(plan.farmId).toBe('farm001');
      expect(plan.inputOptimizations.length).toBeGreaterThan(0);
      expect(plan.totalCostSavings).toBeGreaterThan(0);
      expect(plan.overallROI).toBeGreaterThan(0);
      expect(plan.confidence).toBeGreaterThan(0);
    });
  });

  describe('Intelligence Validation', () => {
    it('should accept valid farm context, crop data, sensor reading, and resource constraints', () => {
      const context = createSampleFarmContext('WHEAT');

      expect(validateFarmProfile(context.farmProfile).isValid).toBe(true);
      expect(validateCropData(context.currentCrops[0]).isValid).toBe(true);
      expect(validateSensorReading(context.iotSensorData![0]).isValid).toBe(true);
      expect(validateFarmContext(context).isValid).toBe(true);
      expect(
        validateResourceConstraints({
          budget: 50000,
          timeframe: {
            startDate: new Date(),
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          }
        }).isValid
      ).toBe(true);
    });

    it('should reject invalid coordinates, empty crops, and inverted constraint dates', () => {
      const profileCheck = validateFarmProfile({
        farmId: 'ab',
        farmerId: 'farmer001',
        location: { latitude: 120, longitude: 77 },
        farmSize: 0
      });
      expect(profileCheck.isValid).toBe(false);
      expect(profileCheck.errors?.length).toBeGreaterThan(0);

      const constraintsCheck = validateResourceConstraints({
        budget: -10,
        timeframe: {
          startDate: new Date('2025-05-10'),
          endDate: new Date('2025-05-01')
        }
      });
      expect(constraintsCheck.isValid).toBe(false);
    });
  });
});
