import { YieldPredictor, YieldPredictionInput, defaultYieldPredictorConfig } from '../services/YieldPredictor';
import { MLInfrastructureManager } from '../ml/MLInfrastructure';
import { 
  FarmContext, 
  FarmProfile, 
  CropData, 
  SensorReading,
  GeoLocation,
  CropType,
  GrowthStage,
  SensorType
} from '../types/intelligence';

describe('YieldPredictor', () => {
  let yieldPredictor: YieldPredictor;
  let mockMLInfrastructure: jest.Mocked<MLInfrastructureManager>;
  let mockFarmContext: FarmContext;

  beforeEach(() => {
    // Create mock ML infrastructure
    mockMLInfrastructure = {
      predict: jest.fn(),
      batchPredict: jest.fn(),
      getSystemHealth: jest.fn(),
      getAvailableModels: jest.fn(),
      updateModelConfiguration: jest.fn(),
      scaleComputeResources: jest.fn(),
      destroy: jest.fn()
    } as any;

    // Initialize yield predictor
    yieldPredictor = new YieldPredictor(mockMLInfrastructure, defaultYieldPredictorConfig);

    // Create mock farm context
    mockFarmContext = {
      farmProfile: {
        farmId: 'test_farm_001',
        farmerId: 'farmer_123',
        location: { latitude: 28.6139, longitude: 77.2090, altitude: 216 } as GeoLocation,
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
          cropId: 'crop_wheat_001',
          cropType: 'WHEAT' as CropType,
          variety: 'HD-2967',
          plantingDate: new Date('2024-01-15'),
          expectedHarvestDate: new Date('2024-05-15'),
          currentGrowthStage: 'VEGETATIVE' as GrowthStage,
          areaPlanted: 3,
          targetYield: 1500,
          currentHealth: { score: 0.8 } as any
        } as CropData
      ],
      environmentalData: {} as any,
      historicalData: {} as any,
      iotSensorData: [
        {
          sensorId: 'sensor_001',
          sensorType: 'SOIL_MOISTURE' as SensorType,
          location: { latitude: 28.6139, longitude: 77.2090 } as GeoLocation,
          timestamp: new Date(),
          readings: { 
            temperature: 25, 
            humidity: 65, 
            soilMoisture: 45, 
            soilPH: 6.5 
          },
          qualityScore: 0.9,
          calibrationStatus: {} as any
        } as SensorReading
      ],
      marketContext: {} as any
    };
  });

  afterEach(() => {
    yieldPredictor.destroy();
  });

  describe('predictYield', () => {
    it('should predict yield successfully with valid input', async () => {
      // Mock ML infrastructure response
      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: {
          predictedYield: 1350,
          confidence: 0.87,
          factors: ['weather', 'soil', 'fertilizer']
        },
        confidence: 0.87,
        processingTimeMs: 250,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature', 'soil_moisture', 'growth_stage'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 150,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: true,
        includeRecommendations: true
      };

      const result = await yieldPredictor.predictYield(input);

      expect(result).toBeDefined();
      expect(result.cropId).toBe('crop_wheat_001');
      expect(result.predictedYield).toBeGreaterThan(0);
      expect(result.confidenceLevel).toBeGreaterThan(0);
      expect(result.confidenceLevel).toBeLessThanOrEqual(1);
      expect(result.influencingFactors).toBeDefined();
      expect(Array.isArray(result.scenarioAnalysis)).toBe(true);
      expect(Array.isArray(result.recommendations)).toBe(true);
      expect(mockMLInfrastructure.predict).toHaveBeenCalledTimes(1);
    });

    it('should handle missing crop data gracefully', async () => {
      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'non_existent_crop',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: false
      };

      await expect(yieldPredictor.predictYield(input)).rejects.toThrow('Crop not found');
    });

    it('should validate prediction input parameters', async () => {
      const invalidInput: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 500, // Invalid horizon
        includeScenarios: false,
        includeRecommendations: false
      };

      await expect(yieldPredictor.predictYield(invalidInput)).rejects.toThrow('Prediction horizon must be between 1 and 365 days');
    });

    it('should apply weather adjustments correctly', async () => {
      // Add extreme temperature sensor data
      mockFarmContext.iotSensorData = [
        {
          sensorId: 'sensor_002',
          sensorType: 'TEMPERATURE' as SensorType,
          location: { latitude: 28.6139, longitude: 77.2090 } as GeoLocation,
          timestamp: new Date(),
          readings: { temperature: 45, humidity: 30 }, // Extreme temperature
          qualityScore: 0.9,
          calibrationStatus: {} as any
        } as SensorReading
      ];

      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1500, confidence: 0.85 },
        confidence: 0.85,
        processingTimeMs: 200,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 100,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: false
      };

      const result = await yieldPredictor.predictYield(input);

      // Should have weather-related influencing factors
      const weatherFactor = result.influencingFactors.find(f => f.factor === 'Weather Conditions');
      expect(weatherFactor).toBeDefined();
      expect(weatherFactor?.impact).toBeLessThan(0); // Negative impact from extreme temperature
    });

    it('should generate yield scenarios when requested', async () => {
      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1400, confidence: 0.85 },
        confidence: 0.85,
        processingTimeMs: 200,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 100,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: true,
        includeRecommendations: false
      };

      const result = await yieldPredictor.predictYield(input);

      expect(result.scenarioAnalysis).toHaveLength(3);
      expect(result.scenarioAnalysis.map(s => s.scenario)).toEqual(
        expect.arrayContaining(['BEST_CASE', 'MOST_LIKELY', 'WORST_CASE'])
      );
      
      const bestCase = result.scenarioAnalysis.find(s => s.scenario === 'BEST_CASE');
      const worstCase = result.scenarioAnalysis.find(s => s.scenario === 'WORST_CASE');
      
      expect(bestCase?.predictedYield).toBeGreaterThan(worstCase?.predictedYield || 0);
    });

    it('should generate optimization recommendations when requested', async () => {
      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1400, confidence: 0.85 },
        confidence: 0.85,
        processingTimeMs: 200,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 100,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: true
      };

      const result = await yieldPredictor.predictYield(input);

      expect(Array.isArray(result.recommendations)).toBe(true);
      
      if (result.recommendations.length > 0) {
        const recommendation = result.recommendations[0];
        expect(recommendation.action).toBeDefined();
        expect(recommendation.expectedImpact).toBeGreaterThan(0);
        expect(recommendation.costBenefit).toBeDefined();
        expect(recommendation.urgency).toMatch(/LOW|MEDIUM|HIGH|CRITICAL/);
        expect(Array.isArray(recommendation.implementationSteps)).toBe(true);
      }
    });
  });

  describe('batchPredictYield', () => {
    it('should handle batch predictions successfully', async () => {
      const inputs: YieldPredictionInput[] = [
        {
          farmContext: mockFarmContext,
          cropId: 'crop_wheat_001',
          predictionHorizon: 90,
          includeScenarios: false,
          includeRecommendations: false
        },
        {
          farmContext: mockFarmContext,
          cropId: 'crop_wheat_001',
          predictionHorizon: 60,
          includeScenarios: false,
          includeRecommendations: false
        }
      ];

      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1400, confidence: 0.85 },
        confidence: 0.85,
        processingTimeMs: 200,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 100,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const results = await yieldPredictor.batchPredictYield(inputs);

      expect(results).toHaveLength(2);
      expect(mockMLInfrastructure.predict).toHaveBeenCalledTimes(2);
    });

    it('should handle partial failures in batch processing', async () => {
      const inputs: YieldPredictionInput[] = [
        {
          farmContext: mockFarmContext,
          cropId: 'crop_wheat_001',
          predictionHorizon: 90,
          includeScenarios: false,
          includeRecommendations: false
        },
        {
          farmContext: mockFarmContext,
          cropId: 'non_existent_crop',
          predictionHorizon: 60,
          includeScenarios: false,
          includeRecommendations: false
        }
      ];

      mockMLInfrastructure.predict
        .mockResolvedValueOnce({
          requestId: 'req_123',
          predictionId: 'pred_456',
          analysisType: 'YIELD_PREDICTION',
          result: { predictedYield: 1400, confidence: 0.85 },
          confidence: 0.85,
          processingTimeMs: 200,
          modelUsed: 'wheat_yield_v2',
          featuresUsed: ['temperature'],
          metadata: {
            featureProcessingTime: 50,
            inferenceTime: 100,
            postProcessingTime: 50,
            resourceUsed: 'cpu_primary'
          }
        })
        .mockRejectedValueOnce(new Error('Crop not found'));

      const results = await yieldPredictor.batchPredictYield(inputs);

      expect(results).toHaveLength(1); // Only successful prediction
    });
  });

  describe('analyzeYieldFactors', () => {
    it('should analyze yield factors comprehensively', async () => {
      const result = await yieldPredictor.analyzeYieldFactors(mockFarmContext, 'crop_wheat_001');

      expect(result).toBeDefined();
      expect(result.weatherImpact).toBeDefined();
      expect(result.soilHealth).toBeDefined();
      expect(result.managementPractices).toBeDefined();
      expect(Array.isArray(result.recommendations)).toBe(true);
    });

    it('should handle missing crop data in factor analysis', async () => {
      await expect(
        yieldPredictor.analyzeYieldFactors(mockFarmContext, 'non_existent_crop')
      ).rejects.toThrow('Crop not found');
    });
  });

  describe('getHistoricalYieldTrends', () => {
    it('should return historical yield trends', async () => {
      const trends = await yieldPredictor.getHistoricalYieldTrends('test_farm_001', 'WHEAT', 3);

      expect(Array.isArray(trends)).toBe(true);
      expect(trends).toHaveLength(3);
      
      if (trends.length > 0) {
        const trend = trends[0];
        expect(trend.year).toBeDefined();
        expect(trend.cropType).toBe('WHEAT');
        expect(trend.actualYield).toBeGreaterThan(0);
        expect(trend.predictedYield).toBeGreaterThan(0);
        expect(trend.accuracy).toBeGreaterThan(0);
        expect(trend.accuracy).toBeLessThanOrEqual(1);
      }
    });

    it('should sort trends by year in descending order', async () => {
      const trends = await yieldPredictor.getHistoricalYieldTrends('test_farm_001', 'WHEAT', 5);

      for (let i = 1; i < trends.length; i++) {
        expect(trends[i-1].year).toBeGreaterThanOrEqual(trends[i].year);
      }
    });
  });

  describe('updateModelWithActualYield', () => {
    it('should record actual yield data successfully', async () => {
      const actualYield = 1450;
      const harvestDate = new Date('2024-05-20');

      // Listen for the event
      const eventPromise = new Promise((resolve) => {
        yieldPredictor.once('actualYieldRecorded', resolve);
      });

      await yieldPredictor.updateModelWithActualYield('crop_wheat_001', actualYield, harvestDate);

      const eventData = await eventPromise;
      expect(eventData).toMatchObject({
        cropId: 'crop_wheat_001',
        actualYield: 1450,
        harvestDate: harvestDate
      });
    });
  });

  describe('error handling', () => {
    it('should handle ML infrastructure failures gracefully', async () => {
      mockMLInfrastructure.predict.mockRejectedValue(new Error('ML service unavailable'));

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: false
      };

      await expect(yieldPredictor.predictYield(input)).rejects.toThrow('ML service unavailable');
    });

    it('should emit prediction failed events on errors', async () => {
      mockMLInfrastructure.predict.mockRejectedValue(new Error('Test error'));

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: false
      };

      // Listen for the error event
      const errorEventPromise = new Promise((resolve) => {
        yieldPredictor.once('predictionFailed', resolve);
      });

      try {
        await yieldPredictor.predictYield(input);
      } catch (error) {
        // Expected to throw
      }

      const errorEvent = await errorEventPromise;
      expect(errorEvent).toMatchObject({
        input: input,
        error: expect.any(Error)
      });
    });
  });

  describe('performance', () => {
    it('should complete predictions within reasonable time', async () => {
      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1400, confidence: 0.85 },
        confidence: 0.85,
        processingTimeMs: 200,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 100,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: true,
        includeRecommendations: true
      };

      const startTime = Date.now();
      await yieldPredictor.predictYield(input);
      const endTime = Date.now();

      const executionTime = endTime - startTime;
      expect(executionTime).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle concurrent predictions efficiently', async () => {
      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1400, confidence: 0.85 },
        confidence: 0.85,
        processingTimeMs: 200,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 100,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: false
      };

      // Run 5 concurrent predictions
      const promises = Array.from({ length: 5 }, () => yieldPredictor.predictYield(input));
      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      results.forEach(result => {
        expect(result.predictedYield).toBeGreaterThan(0);
      });
    });
  });

  describe('crop-specific optimizations', () => {
    it('should apply wheat-specific parameters correctly', async () => {
      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1400, confidence: 0.85 },
        confidence: 0.85,
        processingTimeMs: 200,
        modelUsed: 'wheat_yield_v2',
        featuresUsed: ['temperature'],
        metadata: {
          featureProcessingTime: 50,
          inferenceTime: 100,
          postProcessingTime: 50,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_wheat_001',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: true
      };

      const result = await yieldPredictor.predictYield(input);

      // Should have wheat-specific recommendations
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it('should handle different crop types appropriately', async () => {
      // Add rice crop to context
      const riceCrop: CropData = {
        cropId: 'crop_rice_001',
        cropType: 'RICE' as CropType,
        variety: 'Basmati',
        plantingDate: new Date('2024-06-15'),
        expectedHarvestDate: new Date('2024-10-15'),
        currentGrowthStage: 'FLOWERING' as GrowthStage,
        areaPlanted: 2,
        targetYield: 2000,
        currentHealth: { score: 0.85 } as any
      };

      mockFarmContext.currentCrops.push(riceCrop);

      mockMLInfrastructure.predict.mockResolvedValue({
        requestId: 'req_123',
        predictionId: 'pred_456',
        analysisType: 'YIELD_PREDICTION',
        result: { predictedYield: 1800, confidence: 0.83 },
        confidence: 0.83,
        processingTimeMs: 220,
        modelUsed: 'rice_yield_v2',
        featuresUsed: ['temperature', 'humidity'],
        metadata: {
          featureProcessingTime: 60,
          inferenceTime: 120,
          postProcessingTime: 40,
          resourceUsed: 'cpu_primary'
        }
      });

      const input: YieldPredictionInput = {
        farmContext: mockFarmContext,
        cropId: 'crop_rice_001',
        predictionHorizon: 90,
        includeScenarios: false,
        includeRecommendations: false
      };

      const result = await yieldPredictor.predictYield(input);

      expect(result.cropId).toBe('crop_rice_001');
      expect(result.predictedYield).toBeGreaterThan(0);
    });
  });
});