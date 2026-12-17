/**
 * Market Forecaster Service for Smart Farming Intelligence
 * 
 * This service implements advanced market analysis and price prediction models
 * to help farmers optimize their selling strategies and maximize profitability
 * through intelligent market timing and price forecasting.
 */

import { EventEmitter } from 'events';
import { FarmContext, CropData } from '../types/intelligence';
import { MLInfrastructureManager, MLPredictionRequest } from '../ml/MLInfrastructure';

// ============================================================================
// MARKET FORECASTING INTERFACES
// ============================================================================

export interface MarketForecast {
  cropType: string;
  region: string;
  forecastDate: Date;
  priceForecasts: PriceForecast[];
  marketTrends: MarketTrend[];
  optimalSellingWindows: SellingWindow[];
  demandAnalysis: DemandAnalysis;
  supplyAnalysis: SupplyAnalysis;
  riskFactors: MarketRiskFactor[];
  recommendations: MarketRecommendation[];
  confidence: number;
}

export interface PriceForecast {
  date: Date;
  predictedPrice: number;
  priceRange: [number, number];
  confidence: number;
  influencingFactors: PriceInfluenceFactor[];
  marketConditions: MarketCondition;
}

export interface MarketTrend {
  trendId: string;
  trendType: TrendType;
  direction: 'BULLISH' | 'BEARISH' | 'SIDEWAYS';
  strength: number;
  duration: number;
  description: string;
  impact: number;
  reliability: number;
}

export interface SellingWindow {
  windowId: string;
  startDate: Date;
  endDate: Date;
  expectedPrice: number;
  priceConfidence: number;
  marketCondition: MarketCondition;
  urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  reasoning: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  expectedProfit: number;
  marketShare: number;
}

export interface DemandAnalysis {
  currentDemand: number;
  demandTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
  seasonalDemand: SeasonalDemandPattern[];
  demandDrivers: DemandDriver[];
  demandForecast: DemandForecast[];
  elasticity: number;
}

export interface SupplyAnalysis {
  currentSupply: number;
  supplyTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
  competitorAnalysis: CompetitorAnalysis[];
  supplyConstraints: SupplyConstraint[];
  supplyForecast: SupplyForecast[];
  marketShare: number;
}

export interface MarketRiskFactor {
  riskType: MarketRiskType;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  probability: number;
  impact: string;
  mitigation: string;
  timeframe: number;
}

export interface MarketRecommendation {
  recommendationId: string;
  type: RecommendationType;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  action: string;
  timing: string;
  expectedBenefit: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  implementationSteps: string[];
  costBenefit: MarketCostBenefit;
}

export interface PriceInfluenceFactor {
  factor: string;
  impact: number;
  confidence: number;
  description: string;
  timeframe: string;
}

export type TrendType = 
  | 'SEASONAL'
  | 'CYCLICAL'
  | 'STRUCTURAL'
  | 'WEATHER_DRIVEN'
  | 'POLICY_DRIVEN'
  | 'EXPORT_DRIVEN';

export type MarketCondition = 
  | 'OVERSUPPLY'
  | 'BALANCED'
  | 'UNDERSUPPLY'
  | 'VOLATILE'
  | 'STABLE';

export type MarketRiskType = 
  | 'PRICE_VOLATILITY'
  | 'DEMAND_SHOCK'
  | 'SUPPLY_DISRUPTION'
  | 'POLICY_CHANGE'
  | 'WEATHER_IMPACT'
  | 'EXPORT_RESTRICTION';

export type RecommendationType = 
  | 'SELLING_TIMING'
  | 'PRICE_STRATEGY'
  | 'STORAGE_DECISION'
  | 'CONTRACT_FARMING'
  | 'DIVERSIFICATION';

export interface SeasonalDemandPattern {
  month: number;
  demandIndex: number;
  drivers: string[];
}

export interface DemandDriver {
  driver: string;
  impact: number;
  trend: string;
}

export interface DemandForecast {
  date: Date;
  predictedDemand: number;
  confidence: number;
}

export interface CompetitorAnalysis {
  region: string;
  marketShare: number;
  priceStrategy: string;
  qualityLevel: string;
  competitiveAdvantage: string[];
}

export interface SupplyConstraint {
  constraint: string;
  severity: number;
  duration: number;
  impact: string;
}

export interface SupplyForecast {
  date: Date;
  predictedSupply: number;
  confidence: number;
}

export interface MarketCostBenefit {
  implementationCost: number;
  expectedRevenue: number;
  netBenefit: number;
  roi: number;
  paybackPeriod: number;
}

export interface PriceHistory {
  date: Date;
  price: number;
  volume: number;
  marketCondition: MarketCondition;
}

export interface AlternativeSellingOption {
  optionId: string;
  description: string;
  expectedPrice: number;
  timing: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  pros: string[];
  cons: string[];
}

export interface HedgingRecommendation {
  strategy: string;
  description: string;
  costBenefit: MarketCostBenefit;
  riskReduction: number;
}

export interface MarketAlertThresholds {
  priceHigh: number;
  priceLow: number;
  volatilityHigh: number;
  oversupplyRatio: number;
}

export interface MarketForecasterConfig {
  forecastHorizonDays: number;
  priceUpdateIntervalMs: number;
  monitoringIntervalMs: number;
  enableRealTimeMonitoring: boolean;
  volatilityThreshold: number;
  confidenceThreshold: number;
}

export const defaultMarketForecasterConfig: MarketForecasterConfig = {
  forecastHorizonDays: 90,
  priceUpdateIntervalMs: 3600000,
  monitoringIntervalMs: 1800000,
  enableRealTimeMonitoring: true,
  volatilityThreshold: 0.3,
  confidenceThreshold: 0.7
};

// ============================================================================
// MARKET FORECASTER SERVICE
// ============================================================================

export class MarketForecaster extends EventEmitter {
  private mlInfrastructure: MLInfrastructureManager;
  private marketData: Map<string, any[]> = new Map();
  private priceHistory: Map<string, PriceHistory[]> = new Map();
  private config: MarketForecasterConfig;

  constructor(mlInfrastructure: MLInfrastructureManager, config: MarketForecasterConfig) {
    super();
    this.mlInfrastructure = mlInfrastructure;
    this.config = config;
    this.initializeMarketForecaster();
  }

  /**
   * Generate comprehensive market forecast for a crop
   */
  async generateMarketForecast(
    cropType: string,
    region: string,
    forecastHorizon: number = 90
  ): Promise<MarketForecast> {
    const startTime = Date.now();
    
    try {
      console.log(`📈 Generating market forecast for ${cropType} in ${region}`);
      
      const mlRequest: MLPredictionRequest = {
        requestId: this.generateRequestId(),
        analysisType: 'MARKET_ANALYSIS',
        farmContext: this.createMarketContext(cropType, region),
        priority: 'MEDIUM',
        batchSize: 1
      };
      
      const mlResponse = await this.mlInfrastructure.predict(mlRequest);
      const priceForecasts = await this.generatePriceForecasts(cropType, region, forecastHorizon);
      const marketTrends = await this.analyzeMarketTrends(cropType, region);
      const sellingWindows = await this.identifyOptimalSellingWindows(priceForecasts, marketTrends);
      const demandAnalysis = await this.analyzeDemand(cropType, region);
      const supplyAnalysis = await this.analyzeSupply(cropType, region);
      const riskFactors = await this.assessMarketRisks(cropType, region);
      const recommendations = await this.generateMarketRecommendations(priceForecasts, sellingWindows, riskFactors);
      
      const forecast: MarketForecast = {
        cropType,
        region,
        forecastDate: new Date(),
        priceForecasts,
        marketTrends,
        optimalSellingWindows: sellingWindows,
        demandAnalysis,
        supplyAnalysis,
        riskFactors,
        recommendations,
        confidence: this.calculateOverallConfidence(priceForecasts, marketTrends)
      };
      
      const processingTime = Date.now() - startTime;
      console.log(`✅ Market forecast completed: ${priceForecasts.length} price points (${processingTime}ms)`);
      
      this.emit('marketForecastGenerated', { forecast, processingTime });
      return forecast;
      
    } catch (error) {
      console.error(`❌ Market forecast failed for ${cropType}:`, error);
      this.emit('forecastFailed', { cropType, region, error });
      throw error;
    }
  }

  /**
   * Get optimal selling timing for specific quantity
   */
  async getOptimalSellingTiming(
    cropType: string,
    region: string,
    quantity: number,
    qualityGrade: string = 'A'
  ): Promise<{
    optimalDate: Date;
    expectedPrice: number;
    confidence: number;
    reasoning: string;
    alternatives: AlternativeSellingOption[];
  }> {
    try {
      console.log(`🎯 Finding optimal selling timing for ${quantity}kg of ${cropType}`);
      
      const forecast = await this.generateMarketForecast(cropType, region, 60);
      const bestWindow = forecast.optimalSellingWindows.sort((a, b) => b.expectedPrice - a.expectedPrice)[0];
      
      if (!bestWindow) {
        throw new Error('No optimal selling windows found');
      }
      
      const priceAdjustment = this.calculatePriceAdjustment(quantity, qualityGrade, cropType);
      const adjustedPrice = bestWindow.expectedPrice * priceAdjustment;
      const alternatives = await this.generateAlternativeSellingOptions(forecast, quantity, qualityGrade);
      
      return {
        optimalDate: bestWindow.startDate,
        expectedPrice: adjustedPrice,
        confidence: bestWindow.priceConfidence,
        reasoning: bestWindow.reasoning,
        alternatives
      };
      
    } catch (error) {
      console.error(`❌ Failed to get optimal selling timing:`, error);
      throw error;
    }
  }

  /**
   * Analyze price volatility and risk
   */
  async analyzePriceVolatility(
    cropType: string,
    region: string,
    timeframe: number = 365
  ): Promise<{
    volatilityIndex: number;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
    volatilityTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
    riskMitigation: string[];
    hedgingRecommendations: HedgingRecommendation[];
  }> {
    try {
      const priceHistory = await this.getPriceHistory(cropType, region, timeframe);
      
      if (priceHistory.length < 30) {
        throw new Error('Insufficient price history for volatility analysis');
      }
      
      const prices = priceHistory.map(p => p.price);
      const returns = this.calculateReturns(prices);
      const volatilityIndex = this.calculateVolatility(returns);
      const riskLevel = this.categorizeRiskLevel(volatilityIndex);
      const volatilityTrend = this.analyzeVolatilityTrend(priceHistory);
      const riskMitigation = this.generateRiskMitigationStrategies(riskLevel, volatilityTrend);
      const hedgingRecommendations = await this.generateHedgingRecommendations(cropType, volatilityIndex, riskLevel);
      
      return {
        volatilityIndex,
        riskLevel,
        volatilityTrend,
        riskMitigation,
        hedgingRecommendations
      };
      
    } catch (error) {
      console.error(`❌ Price volatility analysis failed:`, error);
      throw error;
    }
  }

  /**
   * Monitor market conditions in real-time
   */
  async monitorMarketConditions(
    cropType: string,
    region: string,
    alertThresholds: MarketAlertThresholds
  ): Promise<void> {
    try {
      const currentMarketData = await this.getCurrentMarketData(cropType, region);
      
      if (currentMarketData.currentPrice > alertThresholds.priceHigh) {
        this.emit('priceAlert', {
          type: 'HIGH_PRICE',
          cropType,
          region,
          currentPrice: currentMarketData.currentPrice,
          threshold: alertThresholds.priceHigh,
          recommendation: 'Consider selling immediately to capitalize on high prices'
        });
      }
      
      if (currentMarketData.currentPrice < alertThresholds.priceLow) {
        this.emit('priceAlert', {
          type: 'LOW_PRICE',
          cropType,
          region,
          currentPrice: currentMarketData.currentPrice,
          threshold: alertThresholds.priceLow,
          recommendation: 'Consider holding or finding alternative markets'
        });
      }
      
      if (currentMarketData.volatility > alertThresholds.volatilityHigh) {
        this.emit('volatilityAlert', {
          type: 'HIGH_VOLATILITY',
          cropType,
          region,
          currentVolatility: currentMarketData.volatility,
          threshold: alertThresholds.volatilityHigh,
          recommendation: 'Exercise caution and consider risk management strategies'
        });
      }
      
      const supplyDemandRatio = currentMarketData.supply / currentMarketData.demand;
      if (supplyDemandRatio > alertThresholds.oversupplyRatio) {
        this.emit('marketConditionAlert', {
          type: 'OVERSUPPLY',
          cropType,
          region,
          ratio: supplyDemandRatio,
          recommendation: 'Market oversupply detected - consider storage or alternative markets'
        });
      }
      
    } catch (error) {
      console.error(`❌ Market monitoring failed:`, error);
      throw error;
    }
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async initializeMarketForecaster(): Promise<void> {
    try {
      console.log('📈 Initializing Market Forecaster...');
      await this.loadHistoricalMarketData();
      this.setupPriceTracking();
      
      if (this.config.enableRealTimeMonitoring) {
        this.startMarketMonitoring();
      }
      
      console.log('✅ Market Forecaster initialized');
    } catch (error) {
      console.error('❌ Failed to initialize Market Forecaster:', error);
      throw error;
    }
  }

  private async loadHistoricalMarketData(): Promise<void> {
    const crops = ['WHEAT', 'RICE', 'COTTON', 'MAIZE', 'SOYBEAN'];
    const regions = ['NORTH_INDIA', 'SOUTH_INDIA', 'CENTRAL_INDIA', 'WEST_INDIA'];
    
    for (const crop of crops) {
      for (const region of regions) {
        const priceHistory = this.generateSimulatedPriceHistory(crop, region);
        const key = `${crop}_${region}`;
        this.priceHistory.set(key, priceHistory);
      }
    }
  }

  private generateSimulatedPriceHistory(cropType: string, region: string): PriceHistory[] {
    const history: PriceHistory[] = [];
    const basePrice = this.getBasePriceForCrop(cropType);
    
    for (let i = 365; i >= 0; i--) {
      const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const seasonalFactor = this.getSeasonalFactor(cropType, date.getMonth());
      const randomFactor = 0.95 + Math.random() * 0.1;
      const currentPrice = basePrice * seasonalFactor * randomFactor;
      
      history.push({
        date,
        price: Math.round(currentPrice),
        volume: Math.floor(1000 + Math.random() * 5000),
        marketCondition: this.determineMarketCondition(currentPrice, basePrice)
      });
    }
    
    return history;
  }

  private getBasePriceForCrop(cropType: string): number {
    const basePrices: Record<string, number> = {
      'WHEAT': 2500,
      'RICE': 3000,
      'COTTON': 5500,
      'MAIZE': 2200,
      'SOYBEAN': 4000
    };
    return basePrices[cropType] || 2500;
  }

  private getSeasonalFactor(cropType: string, month: number): number {
    const seasonalPatterns: Record<string, number[]> = {
      'WHEAT': [1.1, 1.15, 1.2, 1.1, 0.9, 0.8, 0.85, 0.9, 0.95, 1.0, 1.05, 1.08],
      'RICE': [0.9, 0.85, 0.8, 0.85, 0.9, 1.0, 1.1, 1.15, 1.2, 1.1, 1.0, 0.95],
      'COTTON': [1.0, 1.05, 1.1, 1.15, 1.2, 1.1, 0.9, 0.85, 0.8, 0.9, 0.95, 1.0]
    };
    
    return seasonalPatterns[cropType]?.[month] || 1.0;
  }

  private determineMarketCondition(currentPrice: number, basePrice: number): MarketCondition {
    const ratio = currentPrice / basePrice;
    
    if (ratio > 1.2) return 'UNDERSUPPLY';
    if (ratio < 0.8) return 'OVERSUPPLY';
    if (Math.abs(ratio - 1) < 0.1) return 'STABLE';
    return 'BALANCED';
  }

  private async generatePriceForecasts(
    cropType: string,
    region: string,
    forecastHorizon: number
  ): Promise<PriceForecast[]> {
    const forecasts: PriceForecast[] = [];
    const key = `${cropType}_${region}`;
    let priceHistory = this.priceHistory.get(key) || [];
    
    // If no history exists for this crop/region, generate it on the fly
    if (priceHistory.length === 0) {
      console.log(`📊 Generating price history for unknown crop/region: ${cropType} in ${region}`);
      priceHistory = this.generateSimulatedPriceHistory(cropType, region);
      this.priceHistory.set(key, priceHistory);
    }
    
    const latestPrice = priceHistory[priceHistory.length - 1].price;
    
    for (let i = 1; i <= forecastHorizon; i++) {
      const forecastDate = new Date(Date.now() + i * 24 * 60 * 60 * 1000);
      const trendFactor = this.calculateTrendFactor(priceHistory, i);
      const seasonalFactor = this.getSeasonalFactor(cropType, forecastDate.getMonth());
      const volatilityFactor = 0.95 + Math.random() * 0.1;
      
      const predictedPrice = latestPrice * trendFactor * seasonalFactor * volatilityFactor;
      const priceRange: [number, number] = [predictedPrice * 0.9, predictedPrice * 1.1];
      
      forecasts.push({
        date: forecastDate,
        predictedPrice: Math.round(predictedPrice),
        priceRange: [Math.round(priceRange[0]), Math.round(priceRange[1])],
        confidence: Math.max(0.5, 0.9 - (i / forecastHorizon) * 0.4),
        influencingFactors: this.generateInfluencingFactors(cropType, i),
        marketConditions: this.determineMarketCondition(predictedPrice, latestPrice)
      });
    }
    
    return forecasts;
  }

  private calculateTrendFactor(priceHistory: PriceHistory[], forecastDay: number): number {
    if (priceHistory.length < 30) return 1.0;
    
    const recentPrices = priceHistory.slice(-30).map(p => p.price);
    const firstPrice = recentPrices[0];
    const lastPrice = recentPrices[recentPrices.length - 1];
    
    const trendRate = (lastPrice - firstPrice) / firstPrice / 30;
    return 1 + (trendRate * forecastDay);
  }

  private generateInfluencingFactors(cropType: string, forecastDay: number): PriceInfluenceFactor[] {
    return [
      {
        factor: 'Seasonal Demand',
        impact: 0.3,
        confidence: 0.8,
        description: 'Seasonal variation in demand patterns',
        timeframe: 'Medium-term'
      },
      {
        factor: 'Weather Conditions',
        impact: 0.2,
        confidence: 0.7,
        description: 'Impact of weather on supply and quality',
        timeframe: 'Short-term'
      },
      {
        factor: 'Government Policy',
        impact: 0.15,
        confidence: 0.6,
        description: 'MSP and policy changes affecting prices',
        timeframe: 'Long-term'
      }
    ];
  }

  private createMarketContext(cropType: string, region: string): any {
    return {
      farmProfile: { farmId: 'market_analysis', location: { latitude: 28.6, longitude: 77.2 } },
      currentCrops: [{ cropType, variety: 'standard' }],
      environmentalData: {},
      historicalData: {},
      iotSensorData: [],
      marketContext: { cropType, region }
    };
  }

  private generateRequestId(): string {
    return `market_req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private async analyzeMarketTrends(cropType: string, region: string): Promise<MarketTrend[]> {
    return [
      {
        trendId: 'seasonal_trend_001',
        trendType: 'SEASONAL',
        direction: 'BULLISH',
        strength: 0.7,
        duration: 45,
        description: 'Seasonal price increase expected due to harvest timing',
        impact: 0.15,
        reliability: 0.8
      }
    ];
  }

  private async identifyOptimalSellingWindows(
    priceForecasts: PriceForecast[],
    marketTrends: MarketTrend[]
  ): Promise<SellingWindow[]> {
    const windows: SellingWindow[] = [];
    const sortedForecasts = [...priceForecasts].sort((a, b) => b.predictedPrice - a.predictedPrice);
    const topPrices = sortedForecasts.slice(0, 3);
    
    for (let i = 0; i < topPrices.length; i++) {
      const forecast = topPrices[i];
      windows.push({
        windowId: `window_${i + 1}`,
        startDate: forecast.date,
        endDate: new Date(forecast.date.getTime() + 7 * 24 * 60 * 60 * 1000),
        expectedPrice: forecast.predictedPrice,
        priceConfidence: forecast.confidence,
        marketCondition: forecast.marketConditions,
        urgencyLevel: i === 0 ? 'HIGH' : 'MEDIUM',
        reasoning: `Price peak expected with ${(forecast.confidence * 100).toFixed(0)}% confidence`,
        riskLevel: 'MEDIUM',
        expectedProfit: forecast.predictedPrice * 0.1,
        marketShare: 0.05
      });
    }
    
    return windows;
  }

  private async analyzeDemand(cropType: string, region: string): Promise<DemandAnalysis> {
    return {
      currentDemand: 10000,
      demandTrend: 'STABLE',
      seasonalDemand: [
        { month: 1, demandIndex: 1.1, drivers: ['Festival season', 'Winter consumption'] },
        { month: 6, demandIndex: 0.9, drivers: ['Monsoon season', 'Reduced activity'] }
      ],
      demandDrivers: [
        { driver: 'Population growth', impact: 0.2, trend: 'Increasing' },
        { driver: 'Income levels', impact: 0.15, trend: 'Stable' }
      ],
      demandForecast: [],
      elasticity: -0.5
    };
  }

  private async analyzeSupply(cropType: string, region: string): Promise<SupplyAnalysis> {
    return {
      currentSupply: 9500,
      supplyTrend: 'INCREASING',
      competitorAnalysis: [
        {
          region: 'Neighboring State',
          marketShare: 0.25,
          priceStrategy: 'Competitive pricing',
          qualityLevel: 'Premium',
          competitiveAdvantage: ['Better logistics', 'Quality certification']
        }
      ],
      supplyConstraints: [
        {
          constraint: 'Transportation bottlenecks',
          severity: 0.3,
          duration: 15,
          impact: 'Delayed deliveries and higher costs'
        }
      ],
      supplyForecast: [],
      marketShare: 0.15
    };
  }

  private async assessMarketRisks(cropType: string, region: string): Promise<MarketRiskFactor[]> {
    return [
      {
        riskType: 'PRICE_VOLATILITY',
        severity: 'MEDIUM',
        probability: 0.6,
        impact: 'Price swings of 15-20% possible due to seasonal factors',
        mitigation: 'Consider forward contracts or storage options',
        timeframe: 30
      },
      {
        riskType: 'WEATHER_IMPACT',
        severity: 'HIGH',
        probability: 0.4,
        impact: 'Monsoon delays could affect supply and prices',
        mitigation: 'Monitor weather forecasts and adjust timing',
        timeframe: 60
      }
    ];
  }

  private async generateMarketRecommendations(
    priceForecasts: PriceForecast[],
    sellingWindows: SellingWindow[],
    riskFactors: MarketRiskFactor[]
  ): Promise<MarketRecommendation[]> {
    return [
      {
        recommendationId: 'timing_001',
        type: 'SELLING_TIMING',
        priority: 'HIGH',
        action: 'Sell during the first optimal window for maximum profit',
        timing: 'Within next 2 weeks',
        expectedBenefit: '15-20% higher prices than current market rates',
        riskLevel: 'MEDIUM',
        implementationSteps: [
          'Monitor daily price movements',
          'Prepare crop for immediate sale',
          'Contact potential buyers',
          'Arrange transportation'
        ],
        costBenefit: {
          implementationCost: 500,
          expectedRevenue: 15000,
          netBenefit: 14500,
          roi: 29.0,
          paybackPeriod: 1
        }
      }
    ];
  }

  private calculateOverallConfidence(priceForecasts: PriceForecast[], marketTrends: MarketTrend[]): number {
    const avgPriceConfidence = priceForecasts.reduce((sum, f) => sum + f.confidence, 0) / priceForecasts.length;
    const avgTrendReliability = marketTrends.reduce((sum, t) => sum + t.reliability, 0) / marketTrends.length;
    return (avgPriceConfidence + avgTrendReliability) / 2;
  }

  private calculatePriceAdjustment(quantity: number, qualityGrade: string, cropType: string): number {
    let adjustment = 1.0;
    
    const qualityAdjustments: Record<string, number> = {
      'A+': 1.15,
      'A': 1.0,
      'B': 0.9,
      'C': 0.8
    };
    adjustment *= qualityAdjustments[qualityGrade] || 1.0;
    
    if (quantity > 10000) {
      adjustment *= 0.98;
    } else if (quantity < 1000) {
      adjustment *= 1.02;
    }
    
    return adjustment;
  }

  private async generateAlternativeSellingOptions(
    forecast: MarketForecast,
    quantity: number,
    qualityGrade: string
  ): Promise<AlternativeSellingOption[]> {
    const alternatives: AlternativeSellingOption[] = [];
    const topWindows = forecast.optimalSellingWindows.slice(1, 4);
    
    for (let i = 0; i < topWindows.length; i++) {
      const window = topWindows[i];
      alternatives.push({
        optionId: `alt_${i + 1}`,
        description: `Sell during ${window.windowId} for good returns`,
        expectedPrice: window.expectedPrice * this.calculatePriceAdjustment(quantity, qualityGrade, forecast.cropType),
        timing: `${window.startDate.toDateString()} to ${window.endDate.toDateString()}`,
        riskLevel: window.riskLevel,
        pros: [
          `${(window.priceConfidence * 100).toFixed(0)}% confidence level`,
          'Lower market competition',
          'Flexible timing'
        ],
        cons: [
          'Lower price than optimal window',
          'Market conditions may change',
          'Storage costs if delayed'
        ]
      });
    }
    
    return alternatives;
  }

  private async getPriceHistory(cropType: string, region: string, timeframe: number): Promise<PriceHistory[]> {
    const key = `${cropType}_${region}`;
    const fullHistory = this.priceHistory.get(key) || [];
    const cutoffDate = new Date(Date.now() - timeframe * 24 * 60 * 60 * 1000);
    return fullHistory.filter(h => h.date >= cutoffDate);
  }

  private calculateReturns(prices: number[]): number[] {
    const returns: number[] = [];
    for (let i = 1; i < prices.length; i++) {
      returns.push((prices[i] - prices[i-1]) / prices[i-1]);
    }
    return returns;
  }

  private calculateVolatility(returns: number[]): number {
    const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
    return Math.sqrt(variance) * Math.sqrt(252);
  }

  private categorizeRiskLevel(volatility: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME' {
    if (volatility < 0.2) return 'LOW';
    if (volatility < 0.4) return 'MEDIUM';
    if (volatility < 0.6) return 'HIGH';
    return 'EXTREME';
  }

  private analyzeVolatilityTrend(priceHistory: PriceHistory[]): 'INCREASING' | 'DECREASING' | 'STABLE' {
    if (priceHistory.length < 60) return 'STABLE';
    
    const midPoint = Math.floor(priceHistory.length / 2);
    const firstHalf = priceHistory.slice(0, midPoint).map(p => p.price);
    const secondHalf = priceHistory.slice(midPoint).map(p => p.price);
    
    const firstHalfVolatility = this.calculateVolatility(this.calculateReturns(firstHalf));
    const secondHalfVolatility = this.calculateVolatility(this.calculateReturns(secondHalf));
    
    const volatilityChange = (secondHalfVolatility - firstHalfVolatility) / firstHalfVolatility;
    
    if (volatilityChange > 0.1) return 'INCREASING';
    if (volatilityChange < -0.1) return 'DECREASING';
    return 'STABLE';
  }

  private generateRiskMitigationStrategies(riskLevel: string, volatilityTrend: string): string[] {
    const strategies: string[] = [];
    
    if (riskLevel === 'HIGH' || riskLevel === 'EXTREME') {
      strategies.push('Consider forward contracts to lock in prices');
      strategies.push('Diversify selling dates to reduce timing risk');
      strategies.push('Explore multiple market channels');
    }
    
    if (volatilityTrend === 'INCREASING') {
      strategies.push('Monitor market closely for sudden changes');
      strategies.push('Set stop-loss price levels');
    }
    
    strategies.push('Maintain quality standards to command premium prices');
    strategies.push('Build relationships with reliable buyers');
    
    return strategies;
  }

  private async generateHedgingRecommendations(
    cropType: string,
    volatilityIndex: number,
    riskLevel: string
  ): Promise<HedgingRecommendation[]> {
    const recommendations: HedgingRecommendation[] = [];
    
    if (riskLevel === 'HIGH' || riskLevel === 'EXTREME') {
      recommendations.push({
        strategy: 'Forward Contract',
        description: 'Lock in current prices for future delivery to eliminate price risk',
        costBenefit: {
          implementationCost: 1000,
          expectedRevenue: 12000,
          netBenefit: 11000,
          roi: 11.0,
          paybackPeriod: 30
        },
        riskReduction: 0.8
      });
    }
    
    return recommendations;
  }

  private async getCurrentMarketData(cropType: string, region: string): Promise<any> {
    const basePrice = this.getBasePriceForCrop(cropType);
    const currentPrice = basePrice * (0.95 + Math.random() * 0.1);
    
    return {
      currentPrice: Math.round(currentPrice),
      volatility: 0.2 + Math.random() * 0.2,
      supply: 9000 + Math.random() * 2000,
      demand: 9500 + Math.random() * 1000
    };
  }

  private setupPriceTracking(): void {
    console.log('📊 Setting up price tracking systems');
  }

  private startMarketMonitoring(): void {
    setInterval(() => {
      this.performMarketHealthCheck();
    }, this.config.monitoringIntervalMs);
  }

  private performMarketHealthCheck(): void {
    console.log('📊 Performing market health check');
  }
}