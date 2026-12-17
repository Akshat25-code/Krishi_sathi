import { IntelligenceOrchestrator, IntelligenceError } from '../services/IntelligenceOrchestrator';
import { 
  FarmContext, 
  FarmProfile, 
  CropData, 
  SensorReading, 
  AnalysisType,
  GeoLocation,
  CropType,
  GrowthStage,
  SensorType
} from '../types/intelligence';

describe('IntelligenceOrchestrator', () => {
  let orchestrator: IntelligenceOrchestrator;
  let mockFarmContext: FarmContext;

  beforeEach(() => {
    // Initialize orchestrator with mock engines
    orchestrator = new IntelligenceOrchestrator();
    
    // Create mock farm context
    mockFarmContext = {
      farmProfile: {
        farmId: 'farm_123',
        farmerId: 'farmer_456',
        location: { latitude: 28.6139, longitude: 77.2090 } as GeoLocation,
        farmSize: 5,
        soilType: {} as any,
        irrigationType: {} as any,
        technologyLevel: {} as any,
        preferredLanguage: 'hi',
        createdAt: new Date(),
        updatedAt: new Date()
      } as FarmProfile,
      currentCrops: [
        {
          cropId: 'crop_789',
          cropType: 'WHEAT' as CropType,
          variety: 'HD-2967',
          plantingDate: new Date('2024-01-15'),
          expectedHarvestDate: new Date('2024-05-15'),
          currentGrowthStage: 'VEGETATIVE' as GrowthStage,
          areaPlanted: 3,
          targetYield: 1500,
          currentHealth: {} as any
        } as CropData
      ],
      environmentalData: {} as any,
      historicalData: {} as any,
      iotSensorData: [],
      marketContext: {} as any
    };
  });

  afterEach(() => {
    orchestrator.destroy();
  });

  describe('generateFarmIntelligence', () => {
    it('should generate comprehensive farm intelligence successfully', async () => {
      const result = await orchestrator.generateFarmIntelligence('farm_123', mockFarmContext);
      
      expect(result).toBeDefined();
      expect(result.farmId).toBe('farm_123');
      expect(result.generatedAt).toBeInstanceOf(Date);
      expect(Array.isArray(result.yieldPredictions)).toBe(true);
      expect(Array.isArray(result.riskAlerts)).toBe(true);
      expect(Array.isArray(result.optimizationRecommendations)).toBe(true);
      expect(Array.isArray(result.collaborativeInsights)).toBe(true);
      expect(result.performanceMetrics).toBeDefined();
    });

    it('should handle invalid farm context gracefully', async () => {
      const invalidContext = { ...mockFarmContext };
      invalidContext.farmProfile.farmId = '';

      await expect(orchestrator.generateFarmIntelligence('farm_123', invalidContext))
        .rejects.toThrow(IntelligenceError);
    });

    it('should generate yield predictions for all crops', async () => {
      const result = await orchestrator.generateFarmIntelligence('farm_123', mockFarmContext);
      
      expect(result.yieldPredictions).toHaveLength(1);
      expect(result.yieldPredictions[0].cropId).toBe('crop_789');
      expect(result.yieldPredictions[0].predictedYield).toBeGreaterThan(0);
      expect(result.yieldPredictions[0].confidenceLevel).toBeGreaterThan(0);
    });
  });

  describe('processRealTimeData', () => {
    it('should process valid sensor data successfully', async () => {
      const sensorData: SensorReading[] = [
        {
          sensorId: 'sensor_001',
          sensorType: 'SOIL_MOISTURE' as SensorType,
          location: { latitude: 28.6139, longitude: 77.2090 } as GeoLocation,
          timestamp: new Date(),
          readings: { soilMoisture: 45, temperature: 25 },
          qualityScore: 0.9,
          calibrationStatus: {} as any
        }
      ];

      await expect(orchestrator.processRealTimeData(sensorData)).resolves.toBeUndefined();
    });

    it('should filter out low-quality sensor data', async () => {
      const sensorData: SensorReading[] = [
        {
          sensorId: 'sensor_002',
          sensorType: 'TEMPERATURE' as SensorType,
          location: { latitude: 28.6139, longitude: 77.2090 } as GeoLocation,
          timestamp: new Date(),
          readings: { temperature: 25 },
          qualityScore: 0.5, // Below threshold
          calibrationStatus: {} as any
        }
      ];

      // Should not throw error but should log warning about no valid data
      await expect(orchestrator.processRealTimeData(sensorData)).resolves.toBeUndefined();
    });

    it('should handle empty sensor data array', async () => {
      await expect(orchestrator.processRealTimeData([])).resolves.toBeUndefined();
    });
  });

  describe('triggerPredictiveAnalysis', () => {
    it('should trigger yield prediction analysis successfully', async () => {
      const result = await orchestrator.triggerPredictiveAnalysis('farm_123', 'YIELD_PREDICTION');
      
      expect(result).toBeDefined();
      expect(result.analysisType).toBe('YIELD_PREDICTION');
      expect(result.predictionId).toBeDefined();
      expect(result.generatedAt).toBeInstanceOf(Date);
      expect(result.validUntil).toBeInstanceOf(Date);
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should trigger growth forecast analysis successfully', async () => {
      const result = await orchestrator.triggerPredictiveAnalysis('farm_123', 'GROWTH_FORECAST');
      
      expect(result.analysisType).toBe('GROWTH_FORECAST');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should trigger market analysis successfully', async () => {
      const result = await orchestrator.triggerPredictiveAnalysis('farm_123', 'MARKET_ANALYSIS');
      
      expect(result.analysisType).toBe('MARKET_ANALYSIS');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should throw error for unsupported analysis type', async () => {
      await expect(orchestrator.triggerPredictiveAnalysis('farm_123', 'UNSUPPORTED_TYPE' as AnalysisType))
        .rejects.toThrow(IntelligenceError);
    });
  });

  describe('assessRisks', () => {
    it('should assess risks successfully with valid parameters', async () => {
      const result = await orchestrator.assessRisks('farm_123', 72);
      
      expect(result).toBeDefined();
      expect(result.farmId).toBe('farm_123');
      expect(result.assessmentDate).toBeInstanceOf(Date);
      expect(result.overallRiskScore).toBeGreaterThanOrEqual(0);
      expect(result.overallRiskScore).toBeLessThanOrEqual(100);
      expect(Array.isArray(result.riskCategories)).toBe(true);
      expect(Array.isArray(result.immediateThreats)).toBe(true);
      expect(Array.isArray(result.preventiveActions)).toBe(true);
    });

    it('should handle different time horizons', async () => {
      const shortTerm = await orchestrator.assessRisks('farm_123', 24);
      const longTerm = await orchestrator.assessRisks('farm_123', 168);
      
      expect(shortTerm.overallRiskScore).toBeGreaterThanOrEqual(0);
      expect(longTerm.overallRiskScore).toBeGreaterThanOrEqual(0);
    });
  });

  describe('optimizeResources', () => {
    it('should optimize resources successfully', async () => {
      const constraints = {
        budget: 10000,
        timeframe: {
          startDate: new Date(),
          endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        },
        availableResources: [],
        restrictions: []
      };

      const result = await orchestrator.optimizeResources('farm_123', constraints);
      
      expect(result).toBeDefined();
      expect(result.farmId).toBe('farm_123');
      expect(result.planDate).toBeInstanceOf(Date);
      expect(Array.isArray(result.optimizationGoals)).toBe(true);
      expect(Array.isArray(result.resourceAllocations)).toBe(true);
      expect(Array.isArray(result.timingRecommendations)).toBe(true);
      expect(Array.isArray(result.expectedOutcomes)).toBe(true);
    });

    it('should handle budget constraints', async () => {
      const lowBudgetConstraints = {
        budget: 1000,
        timeframe: {
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
        },
        availableResources: [],
        restrictions: ['no_chemical_fertilizers']
      };

      const result = await orchestrator.optimizeResources('farm_123', lowBudgetConstraints);
      expect(result).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should handle service failures gracefully', async () => {
      // Test with invalid farm ID
      await expect(orchestrator.generateFarmIntelligence('', mockFarmContext))
        .rejects.toThrow(IntelligenceError);
    });

    it('should validate input parameters', async () => {
      const invalidContext = { ...mockFarmContext };
      invalidContext.currentCrops = [];

      await expect(orchestrator.generateFarmIntelligence('farm_123', invalidContext))
        .rejects.toThrow(IntelligenceError);
    });
  });

  describe('performance', () => {
    it('should complete farm intelligence generation within reasonable time', async () => {
      const startTime = Date.now();
      
      await orchestrator.generateFarmIntelligence('farm_123', mockFarmContext);
      
      const endTime = Date.now();
      const executionTime = endTime - startTime;
      
      // Should complete within 5 seconds for mock implementation
      expect(executionTime).toBeLessThan(5000);
    });

    it('should handle concurrent requests', async () => {
      const promises = Array.from({ length: 5 }, (_, i) => 
        orchestrator.generateFarmIntelligence(`farm_${i}`, mockFarmContext)
      );

      const results = await Promise.all(promises);
      
      expect(results).toHaveLength(5);
      results.forEach((result, index) => {
        expect(result.farmId).toBe(`farm_${index}`);
      });
    });
  });
});