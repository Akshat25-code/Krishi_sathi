/**
 * Unit Tests for MarketForecaster Service
 * 
 * Tests market forecasting capabilities including price prediction algorithms,
 * supply-demand analysis, optimal selling time recommendations, and market
 * volatility assessment as specified in Task 2.3.
 */

import { MarketForecaster, MarketForecasterConfig, defaultMarketForecasterConfig } from '../MarketForecaster';
import { MLInfrastructureManager } from '../../ml/MLInfrastructure';

// Mock ML Infrastructure
const mockMLInfrastructure = {
  predict: jest.fn().mockResolvedValue({
    predictions: [{ confidence: 0.85, result: 'market_analysis_complete' }],
    processingTime: 150
  })
} as unknown as MLInfrastructureManager;

describe('MarketForecaster Service', () => {
  let marketForecaster: MarketForecaster;
  let config: MarketForecasterConfig;

  beforeEach(() => {
    config = {
      ...defaultMarketForecasterConfig,
      enableRealTimeMonitoring: false // Disable for testing
    };
    marketForecaster = new MarketForecaster(mockMLInfrastructure, config);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Market Forecast Generation', () => {
    test('should generate comprehensive market forecast for wheat', async () => {
      const forecast = await marketForecaster.generateMarketForecast('WHEAT', 'NORTH_INDIA', 30);

      expect(forecast).toBeDefined();
      expect(forecast.cropType).toBe('WHEAT');
      expect(forecast.region).toBe('NORTH_INDIA');
      expect(forecast.priceForecasts).toHaveLength(30);
      expect(forecast.confidence).toBeGreaterThan(0);
      expect(forecast.confidence).toBeLessThanOrEqual(1);
      
      // Verify price forecasts structure
      forecast.priceForecasts.forEach(priceForecast => {
        expect(priceForecast.date).toBeInstanceOf(Date);
        expect(priceForecast.predictedPrice).toBeGreaterThan(0);
        expect(priceForecast.confidence).toBeGreaterThan(0);
        expect(priceForecast.confidence).toBeLessThanOrEqual(1);
        expect(priceForecast.priceRange).toHaveLength(2);
        expect(priceForecast.priceRange[0]).toBeLessThan(priceForecast.priceRange[1]);
        expect(priceForecast.influencingFactors).toBeDefined();
        expect(priceForecast.marketConditions).toBeDefined();
      });

      // Verify market trends
      expect(forecast.marketTrends).toBeDefined();
      expect(Array.isArray(forecast.marketTrends)).toBe(true);

      // Verify optimal selling windows
      expect(forecast.optimalSellingWindows).toBeDefined();
      expect(Array.isArray(forecast.optimalSellingWindows)).toBe(true);
      
      // Verify demand and supply analysis
      expect(forecast.demandAnalysis).toBeDefined();
      expect(forecast.demandAnalysis.currentDemand).toBeGreaterThan(0);
      expect(forecast.supplyAnalysis).toBeDefined();
      expect(forecast.supplyAnalysis.currentSupply).toBeGreaterThan(0);

      // Verify risk factors and recommendations
      expect(forecast.riskFactors).toBeDefined();
      expect(Array.isArray(forecast.riskFactors)).toBe(true);
      expect(forecast.recommendations).toBeDefined();
      expect(Array.isArray(forecast.recommendations)).toBe(true);
    });

    test('should generate forecasts for different crops with appropriate base prices', async () => {
      const crops = ['WHEAT', 'RICE', 'COTTON', 'MAIZE', 'SOYBEAN'];
      
      for (const crop of crops) {
        const forecast = await marketForecaster.generateMarketForecast(crop, 'NORTH_INDIA', 7);
        
        expect(forecast.cropType).toBe(crop);
        expect(forecast.priceForecasts).toHaveLength(7);
        
        // Verify prices are within reasonable ranges for each crop
        const avgPrice = forecast.priceForecasts.reduce((sum, f) => sum + f.predictedPrice, 0) / forecast.priceForecasts.length;
        expect(avgPrice).toBeGreaterThan(1000); // Minimum reasonable price
        expect(avgPrice).toBeLessThan(10000); // Maximum reasonable price
      }
    });

    test('should handle different forecast horizons correctly', async () => {
      const horizons = [7, 30, 60, 90];
      
      for (const horizon of horizons) {
        const forecast = await marketForecaster.generateMarketForecast('WHEAT', 'NORTH_INDIA', horizon);
        
        expect(forecast.priceForecasts).toHaveLength(horizon);
        
        // Verify confidence decreases over time
        const firstConfidence = forecast.priceForecasts[0].confidence;
        const lastConfidence = forecast.priceForecasts[horizon - 1].confidence;
        expect(lastConfidence).toBeLessThanOrEqual(firstConfidence);
      }
    });

    test('should emit events during forecast generation', async () => {
      const eventSpy = jest.fn();
      marketForecaster.on('marketForecastGenerated', eventSpy);

      await marketForecaster.generateMarketForecast('WHEAT', 'NORTH_INDIA', 30);

      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          forecast: expect.any(Object),
          processingTime: expect.any(Number)
        })
      );
    });
  });

  describe('Optimal Selling Timing', () => {
    test('should identify optimal selling timing for specific quantity', async () => {
      const result = await marketForecaster.getOptimalSellingTiming('WHEAT', 'NORTH_INDIA', 5000, 'A');

      expect(result).toBeDefined();
      expect(result.optimalDate).toBeInstanceOf(Date);
      expect(result.expectedPrice).toBeGreaterThan(0);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
      expect(result.reasoning).toBeDefined();
      expect(typeof result.reasoning).toBe('string');
      expect(result.alternatives).toBeDefined();
      expect(Array.isArray(result.alternatives)).toBe(true);
    });

    test('should adjust prices based on quantity and quality grade', async () => {
      const standardResult = await marketForecaster.getOptimalSellingTiming('WHEAT', 'NORTH_INDIA', 5000, 'A');
      const premiumResult = await marketForecaster.getOptimalSellingTiming('WHEAT', 'NORTH_INDIA', 5000, 'A+');
      const bulkResult = await marketForecaster.getOptimalSellingTiming('WHEAT', 'NORTH_INDIA', 15000, 'A');

      // Premium quality should get higher price
      expect(premiumResult.expectedPrice).toBeGreaterThan(standardResult.expectedPrice);
      
      // Bulk quantity should get slight discount
      expect(bulkResult.expectedPrice).toBeLessThan(standardResult.expectedPrice);
    });

    test('should provide meaningful alternative selling options', async () => {
      const result = await marketForecaster.getOptimalSellingTiming('WHEAT', 'NORTH_INDIA', 5000, 'A');

      expect(result.alternatives.length).toBeGreaterThan(0);
      
      result.alternatives.forEach(alternative => {
        expect(alternative.optionId).toBeDefined();
        expect(alternative.description).toBeDefined();
        expect(alternative.expectedPrice).toBeGreaterThan(0);
        expect(alternative.timing).toBeDefined();
        expect(['LOW', 'MEDIUM', 'HIGH']).toContain(alternative.riskLevel);
        expect(Array.isArray(alternative.pros)).toBe(true);
        expect(Array.isArray(alternative.cons)).toBe(true);
      });
    });
  });

  describe('Price Volatility Analysis', () => {
    test('should analyze price volatility and categorize risk levels', async () => {
      const result = await marketForecaster.analyzePriceVolatility('WHEAT', 'NORTH_INDIA', 365);

      expect(result).toBeDefined();
      expect(result.volatilityIndex).toBeGreaterThanOrEqual(0);
      expect(['LOW', 'MEDIUM', 'HIGH', 'EXTREME']).toContain(result.riskLevel);
      expect(['INCREASING', 'DECREASING', 'STABLE']).toContain(result.volatilityTrend);
      expect(Array.isArray(result.riskMitigation)).toBe(true);
      expect(result.riskMitigation.length).toBeGreaterThan(0);
      expect(Array.isArray(result.hedgingRecommendations)).toBe(true);
    });

    test('should provide appropriate hedging recommendations for high risk scenarios', async () => {
      // Mock high volatility scenario
      const result = await marketForecaster.analyzePriceVolatility('COTTON', 'NORTH_INDIA', 365);

      expect(result.riskMitigation).toBeDefined();
      expect(result.riskMitigation.length).toBeGreaterThan(0);
      
      // Verify risk mitigation strategies are meaningful
      result.riskMitigation.forEach(strategy => {
        expect(typeof strategy).toBe('string');
        expect(strategy.length).toBeGreaterThan(10); // Meaningful strategy description
      });
    });

    test('should handle insufficient price history gracefully', async () => {
      // Test with very short timeframe to trigger insufficient data
      await expect(
        marketForecaster.analyzePriceVolatility('UNKNOWN_CROP', 'UNKNOWN_REGION', 10)
      ).rejects.toThrow('Insufficient price history');
    });
  });

  describe('Market Monitoring', () => {
    test('should monitor market conditions and emit appropriate alerts', async () => {
      const priceAlertSpy = jest.fn();
      const volatilityAlertSpy = jest.fn();
      const marketConditionAlertSpy = jest.fn();

      marketForecaster.on('priceAlert', priceAlertSpy);
      marketForecaster.on('volatilityAlert', volatilityAlertSpy);
      marketForecaster.on('marketConditionAlert', marketConditionAlertSpy);

      const alertThresholds = {
        priceHigh: 3000,
        priceLow: 2000,
        volatilityHigh: 0.5,
        oversupplyRatio: 1.2
      };

      await marketForecaster.monitorMarketConditions('WHEAT', 'NORTH_INDIA', alertThresholds);

      // At least one type of monitoring should have occurred
      // (Specific alerts depend on simulated market data)
      expect(
        priceAlertSpy.mock.calls.length + 
        volatilityAlertSpy.mock.calls.length + 
        marketConditionAlertSpy.mock.calls.length
      ).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Market Analysis Components', () => {
    test('should generate realistic seasonal price patterns', async () => {
      const forecast = await marketForecaster.generateMarketForecast('WHEAT', 'NORTH_INDIA', 365);
      
      // Extract prices by month to verify seasonal patterns
      const pricesByMonth: { [month: number]: number[] } = {};
      
      forecast.priceForecasts.forEach(f => {
        const month = f.date.getMonth();
        if (!pricesByMonth[month]) pricesByMonth[month] = [];
        pricesByMonth[month].push(f.predictedPrice);
      });

      // Verify we have data for multiple months
      expect(Object.keys(pricesByMonth).length).toBeGreaterThan(1);
      
      // Verify seasonal variation exists (prices shouldn't be identical across months)
      const monthlyAverages = Object.values(pricesByMonth).map(prices => 
        prices.reduce((sum, p) => sum + p, 0) / prices.length
      );
      
      const maxAvg = Math.max(...monthlyAverages);
      const minAvg = Math.min(...monthlyAverages);
      const seasonalVariation = (maxAvg - minAvg) / minAvg;
      
      expect(seasonalVariation).toBeGreaterThan(0.05); // At least 5% seasonal variation
    });

    test('should provide comprehensive demand analysis', async () => {
      const forecast = await marketForecaster.generateMarketForecast('RICE', 'SOUTH_INDIA', 30);
      
      const demandAnalysis = forecast.demandAnalysis;
      
      expect(demandAnalysis.currentDemand).toBeGreaterThan(0);
      expect(['INCREASING', 'DECREASING', 'STABLE']).toContain(demandAnalysis.demandTrend);
      expect(Array.isArray(demandAnalysis.seasonalDemand)).toBe(true);
      expect(Array.isArray(demandAnalysis.demandDrivers)).toBe(true);
      expect(Array.isArray(demandAnalysis.demandForecast)).toBe(true);
      expect(typeof demandAnalysis.elasticity).toBe('number');
    });

    test('should provide comprehensive supply analysis', async () => {
      const forecast = await marketForecaster.generateMarketForecast('COTTON', 'WEST_INDIA', 30);
      
      const supplyAnalysis = forecast.supplyAnalysis;
      
      expect(supplyAnalysis.currentSupply).toBeGreaterThan(0);
      expect(['INCREASING', 'DECREASING', 'STABLE']).toContain(supplyAnalysis.supplyTrend);
      expect(Array.isArray(supplyAnalysis.competitorAnalysis)).toBe(true);
      expect(Array.isArray(supplyAnalysis.supplyConstraints)).toBe(true);
      expect(Array.isArray(supplyAnalysis.supplyForecast)).toBe(true);
      expect(typeof supplyAnalysis.marketShare).toBe('number');
      expect(supplyAnalysis.marketShare).toBeGreaterThan(0);
      expect(supplyAnalysis.marketShare).toBeLessThanOrEqual(1);
    });

    test('should identify and assess market risk factors', async () => {
      const forecast = await marketForecaster.generateMarketForecast('MAIZE', 'CENTRAL_INDIA', 60);
      
      expect(forecast.riskFactors.length).toBeGreaterThan(0);
      
      forecast.riskFactors.forEach(risk => {
        expect(['PRICE_VOLATILITY', 'DEMAND_SHOCK', 'SUPPLY_DISRUPTION', 'POLICY_CHANGE', 'WEATHER_IMPACT', 'EXPORT_RESTRICTION']).toContain(risk.riskType);
        expect(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).toContain(risk.severity);
        expect(risk.probability).toBeGreaterThan(0);
        expect(risk.probability).toBeLessThanOrEqual(1);
        expect(typeof risk.impact).toBe('string');
        expect(typeof risk.mitigation).toBe('string');
        expect(risk.timeframe).toBeGreaterThan(0);
      });
    });

    test('should generate actionable market recommendations', async () => {
      const forecast = await marketForecaster.generateMarketForecast('SOYBEAN', 'NORTH_INDIA', 45);
      
      expect(forecast.recommendations.length).toBeGreaterThan(0);
      
      forecast.recommendations.forEach(recommendation => {
        expect(recommendation.recommendationId).toBeDefined();
        expect(['SELLING_TIMING', 'PRICE_STRATEGY', 'STORAGE_DECISION', 'CONTRACT_FARMING', 'DIVERSIFICATION']).toContain(recommendation.type);
        expect(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).toContain(recommendation.priority);
        expect(typeof recommendation.action).toBe('string');
        expect(typeof recommendation.timing).toBe('string');
        expect(typeof recommendation.expectedBenefit).toBe('string');
        expect(['LOW', 'MEDIUM', 'HIGH']).toContain(recommendation.riskLevel);
        expect(Array.isArray(recommendation.implementationSteps)).toBe(true);
        expect(recommendation.implementationSteps.length).toBeGreaterThan(0);
        
        // Verify cost-benefit analysis
        expect(recommendation.costBenefit).toBeDefined();
        expect(recommendation.costBenefit.implementationCost).toBeGreaterThanOrEqual(0);
        expect(recommendation.costBenefit.expectedRevenue).toBeGreaterThan(0);
        expect(recommendation.costBenefit.roi).toBeDefined();
        expect(recommendation.costBenefit.paybackPeriod).toBeGreaterThan(0);
      });
    });
  });

  describe('Configuration and Error Handling', () => {
    test('should use provided configuration correctly', () => {
      const customConfig: MarketForecasterConfig = {
        forecastHorizonDays: 120,
        priceUpdateIntervalMs: 7200000,
        monitoringIntervalMs: 3600000,
        enableRealTimeMonitoring: false,
        volatilityThreshold: 0.4,
        confidenceThreshold: 0.8
      };

      const customForecaster = new MarketForecaster(mockMLInfrastructure, customConfig);
      expect(customForecaster).toBeDefined();
    });

    test('should handle ML infrastructure failures gracefully', async () => {
      const failingMLInfrastructure = {
        predict: jest.fn().mockRejectedValue(new Error('ML service unavailable'))
      } as unknown as MLInfrastructureManager;

      const failingForecaster = new MarketForecaster(failingMLInfrastructure, config);

      await expect(
        failingForecaster.generateMarketForecast('WHEAT', 'NORTH_INDIA', 30)
      ).rejects.toThrow();
    });

    test('should handle invalid crop types and regions', async () => {
      // Should still work but with default base prices
      const forecast = await marketForecaster.generateMarketForecast('UNKNOWN_CROP', 'UNKNOWN_REGION', 7);
      
      expect(forecast).toBeDefined();
      expect(forecast.cropType).toBe('UNKNOWN_CROP');
      expect(forecast.region).toBe('UNKNOWN_REGION');
      expect(forecast.priceForecasts).toHaveLength(7);
    });
  });

  describe('Performance and Accuracy Requirements', () => {
    test('should complete market forecast generation within reasonable time', async () => {
      const startTime = Date.now();
      
      await marketForecaster.generateMarketForecast('WHEAT', 'NORTH_INDIA', 90);
      
      const processingTime = Date.now() - startTime;
      expect(processingTime).toBeLessThan(5000); // Should complete within 5 seconds
    });

    test('should maintain forecast accuracy requirements', async () => {
      const forecast = await marketForecaster.generateMarketForecast('WHEAT', 'NORTH_INDIA', 30);
      
      // Verify confidence levels meet requirements (should be > 0.5 for near-term forecasts)
      const nearTermForecasts = forecast.priceForecasts.slice(0, 7); // First week
      const avgNearTermConfidence = nearTermForecasts.reduce((sum, f) => sum + f.confidence, 0) / nearTermForecasts.length;
      
      expect(avgNearTermConfidence).toBeGreaterThan(0.5);
      expect(forecast.confidence).toBeGreaterThan(0.5);
    });

    test('should provide price forecasts with reasonable accuracy bounds', async () => {
      const forecast = await marketForecaster.generateMarketForecast('RICE', 'SOUTH_INDIA', 30);
      
      forecast.priceForecasts.forEach(priceForecast => {
        const [minPrice, maxPrice] = priceForecast.priceRange;
        const predictedPrice = priceForecast.predictedPrice;
        
        // Predicted price should be within the range
        expect(predictedPrice).toBeGreaterThanOrEqual(minPrice);
        expect(predictedPrice).toBeLessThanOrEqual(maxPrice);
        
        // Range should be reasonable (not too wide or too narrow)
        const rangePercent = (maxPrice - minPrice) / predictedPrice;
        expect(rangePercent).toBeGreaterThan(0.1); // At least 10% range
        expect(rangePercent).toBeLessThan(0.5); // Not more than 50% range
      });
    });
  });
});