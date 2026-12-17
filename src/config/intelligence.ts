import { pool } from './database';
import { IntelligenceRepository } from '../repositories/IntelligenceRepository';
import { MLInfrastructureManager, defaultMLInfrastructureConfig } from '../ml/MLInfrastructure';
import { YieldPredictor, YieldPredictorConfig } from '../services/YieldPredictor';
import { GrowthStagePredictor, defaultGrowthStagePredictorConfig } from '../services/GrowthStagePredictor';
import { FertilizerOptimizer, defaultFertilizerOptimizerConfig } from '../services/FertilizerOptimizer';
import { SmartIrrigationOptimizer, defaultSmartIrrigationOptimizerConfig } from '../services/SmartIrrigationOptimizer';
import { InputCostOptimizer } from '../services/InputCostOptimizerCore';
import { MarketForecaster, MarketForecasterConfig } from '../services/MarketForecaster';
import { MarketRiskAssessor, MarketRiskAssessorConfig, defaultMarketRiskAssessorConfig } from '../services/MarketRiskAssessor';
import { WeatherRiskService, defaultWeatherRiskAnalyzerConfig } from '../services/WeatherRiskAnalyzer';
import { PestDiseaseScreeningAdapter } from '../services/PestDiseaseScreeningAdapter';
import { IntelligenceOrchestrator } from '../services/IntelligenceOrchestrator';

export interface IntelligenceConfig {
  models: {
    yieldPrediction: ModelConfig;
    riskAssessment: ModelConfig;
    resourceOptimization: ModelConfig;
    cropGrowth: ModelConfig;
  };
  apis: {
    weather: ApiConfig;
    satellite: ApiConfig;
    market: ApiConfig;
    iot: ApiConfig;
  };
  services: {
    predictionAccuracyThreshold: number;
    riskAlertThreshold: number;
    optimizationImprovementThreshold: number;
    sensorQualityThreshold: number;
    realTimeProcessingInterval: number;
    cacheExpirationTime: number;
  };
  performance: {
    maxConcurrentPredictions: number;
    predictionTimeoutMs: number;
    batchProcessingSize: number;
    enableGpuAcceleration: boolean;
  };
}

interface ModelConfig {
  modelPath: string;
  version: string;
  accuracyThreshold: number;
  retrainingInterval: number;
  enabled: boolean;
}

interface ApiConfig {
  baseUrl: string;
  apiKey: string;
  timeout: number;
  retryAttempts: number;
  rateLimitPerMinute: number;
}

export const defaultIntelligenceConfig: IntelligenceConfig = {
  models: {
    yieldPrediction: {
      modelPath: '/models/yield_prediction_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.85,
      retrainingInterval: 168,
      enabled: true,
    },
    riskAssessment: {
      modelPath: '/models/risk_assessment_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.80,
      retrainingInterval: 72,
      enabled: true,
    },
    resourceOptimization: {
      modelPath: '/models/resource_optimization_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.75,
      retrainingInterval: 24,
      enabled: true,
    },
    cropGrowth: {
      modelPath: '/models/crop_growth_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.80,
      retrainingInterval: 48,
      enabled: true,
    },
  },
  apis: {
    weather: {
      baseUrl: process.env.WEATHER_API_URL || 'https://api.openweathermap.org/data/2.5',
      apiKey: process.env.WEATHER_API_KEY || '',
      timeout: 10000,
      retryAttempts: 3,
      rateLimitPerMinute: 60,
    },
    satellite: {
      baseUrl: process.env.SATELLITE_API_URL || 'https://api.sentinel-hub.com',
      apiKey: process.env.SATELLITE_API_KEY || '',
      timeout: 30000,
      retryAttempts: 2,
      rateLimitPerMinute: 10,
    },
    market: {
      baseUrl: process.env.MARKET_API_URL || 'https://api.agmarknet.gov.in',
      apiKey: process.env.MARKET_API_KEY || '',
      timeout: 15000,
      retryAttempts: 3,
      rateLimitPerMinute: 30,
    },
    iot: {
      baseUrl: process.env.IOT_API_URL || 'https://api.thingspeak.com',
      apiKey: process.env.IOT_API_KEY || '',
      timeout: 5000,
      retryAttempts: 2,
      rateLimitPerMinute: 100,
    },
  },
  services: {
    predictionAccuracyThreshold: 0.80,
    riskAlertThreshold: 0.70,
    optimizationImprovementThreshold: 0.10,
    sensorQualityThreshold: 0.70,
    realTimeProcessingInterval: 60000,
    cacheExpirationTime: 3600000,
  },
  performance: {
    maxConcurrentPredictions: 10,
    predictionTimeoutMs: 30000,
    batchProcessingSize: 100,
    enableGpuAcceleration: false,
  },
};

export class IntelligenceDependencyContainer {
  private static instance: IntelligenceDependencyContainer | null = null;
  private services: Map<string, any> = new Map();
  private config: IntelligenceConfig;

  private constructor() {
    this.config = this.loadConfiguration();
    this.registerServices();
  }

  public static getInstance(): IntelligenceDependencyContainer {
    if (!IntelligenceDependencyContainer.instance) {
      IntelligenceDependencyContainer.instance = new IntelligenceDependencyContainer();
    }
    return IntelligenceDependencyContainer.instance;
  }

  public static isInitialized(): boolean {
    return IntelligenceDependencyContainer.instance !== null;
  }

  public static destroyInstance(): void {
    if (IntelligenceDependencyContainer.instance) {
      const container = IntelligenceDependencyContainer.instance;
      const orchestrator = container.services.get('intelligenceOrchestrator') as
        | IntelligenceOrchestrator
        | undefined;
      orchestrator?.destroy();

      const mlInfrastructure = container.services.get('mlInfrastructure') as
        | MLInfrastructureManager
        | undefined;
      mlInfrastructure?.destroy();

      container.services.clear();
      IntelligenceDependencyContainer.instance = null;
    }
  }

  private loadConfiguration(): IntelligenceConfig {
    const config = { ...defaultIntelligenceConfig };

    if (process.env.PREDICTION_ACCURACY_THRESHOLD) {
      config.services.predictionAccuracyThreshold = parseFloat(
        process.env.PREDICTION_ACCURACY_THRESHOLD
      );
    }

    if (process.env.RISK_ALERT_THRESHOLD) {
      config.services.riskAlertThreshold = parseFloat(process.env.RISK_ALERT_THRESHOLD);
    }

    if (process.env.ENABLE_GPU_ACCELERATION) {
      config.performance.enableGpuAcceleration = process.env.ENABLE_GPU_ACCELERATION === 'true';
    }

    return config;
  }

  private registerServices(): void {
    try {
      const repository = new IntelligenceRepository(pool);

      const mlInfrastructure = new MLInfrastructureManager({
        ...defaultMLInfrastructureConfig,
        enablePerformanceMonitoring: false,
        computeOptimization: {
          ...defaultMLInfrastructureConfig.computeOptimization,
          enableGpuAcceleration: this.config.performance.enableGpuAcceleration,
        },
      });

      const yieldConfig: YieldPredictorConfig = {
        maxConcurrentPredictions: this.config.performance.maxConcurrentPredictions,
        predictionCacheSize: 200,
        modelMonitoringIntervalMs: 3600000,
        maxDaysSinceTraining: 180,
        enableHistoricalComparison: true,
        enableScenarioGeneration: true,
      };
      const yieldPredictor = new YieldPredictor(mlInfrastructure, yieldConfig);
      const growthStagePredictor = new GrowthStagePredictor(
        mlInfrastructure,
        defaultGrowthStagePredictorConfig
      );
      const fertilizerOptimizer = new FertilizerOptimizer(
        mlInfrastructure,
        defaultFertilizerOptimizerConfig
      );
      const smartIrrigationOptimizer = new SmartIrrigationOptimizer(
        mlInfrastructure,
        defaultSmartIrrigationOptimizerConfig
      );
      const inputCostOptimizer = new InputCostOptimizer(mlInfrastructure);

      const marketForecastConfig: MarketForecasterConfig = {
        forecastHorizonDays: 90,
        priceUpdateIntervalMs: 3600000,
        monitoringIntervalMs: 3600000,
        enableRealTimeMonitoring: false,
        volatilityThreshold: 0.3,
        confidenceThreshold: 0.7,
        strictMarketDataOnly: true,
      };
      const marketForecaster = new MarketForecaster(mlInfrastructure, marketForecastConfig);

      const marketRiskConfig: MarketRiskAssessorConfig = {
        ...defaultMarketRiskAssessorConfig,
        enableRealTimeMonitoring: false,
      };
      const marketRiskAssessor = new MarketRiskAssessor(mlInfrastructure, marketRiskConfig);

      const weatherRiskService = new WeatherRiskService(
        mlInfrastructure,
        defaultWeatherRiskAnalyzerConfig
      );
      const pestDiseaseAdapter = new PestDiseaseScreeningAdapter();

      const orchestrator = new IntelligenceOrchestrator({
        repository,
        mlInfrastructure,
        yieldPredictor,
        growthStagePredictor,
        fertilizerOptimizer,
        smartIrrigationOptimizer,
        inputCostOptimizer,
        marketForecaster,
        marketRiskAssessor,
        weatherRiskService,
        pestDiseaseAdapter,
      });

      this.services.set('repository', repository);
      this.services.set('mlInfrastructure', mlInfrastructure);
      this.services.set('yieldPredictor', yieldPredictor);
      this.services.set('growthStagePredictor', growthStagePredictor);
      this.services.set('fertilizerOptimizer', fertilizerOptimizer);
      this.services.set('smartIrrigationOptimizer', smartIrrigationOptimizer);
      this.services.set('inputCostOptimizer', inputCostOptimizer);
      this.services.set('marketForecaster', marketForecaster);
      this.services.set('marketRiskAssessor', marketRiskAssessor);
      this.services.set('weatherRiskService', weatherRiskService);
      this.services.set('pestDiseaseAdapter', pestDiseaseAdapter);
      this.services.set('intelligenceOrchestrator', orchestrator);

      console.log('Intelligence services registered with PostgreSQL repository');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error registering intelligence services:', error);
      throw new Error(`Failed to register intelligence services: ${errorMessage}`);
    }
  }

  public getService<T>(serviceName: string): T {
    const service = this.services.get(serviceName);
    if (!service) {
      throw new Error(`Service '${serviceName}' not found in dependency container`);
    }
    return service as T;
  }

  public getConfig(): IntelligenceConfig {
    return this.config;
  }

  public updateConfig(newConfig: Partial<IntelligenceConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}

export function validateIntelligenceConfig(config: IntelligenceConfig): boolean {
  try {
    for (const [modelName, modelConfig] of Object.entries(config.models)) {
      if (!modelConfig.modelPath || !modelConfig.version) {
        throw new Error(`Invalid model configuration for ${modelName}`);
      }
      if (modelConfig.accuracyThreshold < 0 || modelConfig.accuracyThreshold > 1) {
        throw new Error(`Invalid accuracy threshold for ${modelName}`);
      }
    }

    for (const [apiName, apiConfig] of Object.entries(config.apis)) {
      if (!apiConfig.baseUrl) {
        console.warn(`Missing base URL for ${apiName} API`);
      }
      if (apiConfig.timeout <= 0) {
        throw new Error(`Invalid timeout for ${apiName} API`);
      }
    }

    if (
      config.services.predictionAccuracyThreshold < 0 ||
      config.services.predictionAccuracyThreshold > 1
    ) {
      throw new Error('Invalid prediction accuracy threshold');
    }

    console.log('Intelligence configuration validation passed');
    return true;
  } catch (error) {
    console.error('Intelligence configuration validation failed:', error);
    return false;
  }
}

export function getIntelligenceOrchestrator(): IntelligenceOrchestrator {
  const container = IntelligenceDependencyContainer.getInstance();
  return container.getService<IntelligenceOrchestrator>('intelligenceOrchestrator');
}

export function getIntelligenceRepository(): IntelligenceRepository {
  const container = IntelligenceDependencyContainer.getInstance();
  return container.getService<IntelligenceRepository>('repository');
}

export function getIntelligenceConfig(): IntelligenceConfig {
  const container = IntelligenceDependencyContainer.getInstance();
  return container.getConfig();
}

export function initializeIntelligenceServices(): void {
  try {
    const container = IntelligenceDependencyContainer.getInstance();
    const config = container.getConfig();

    if (!validateIntelligenceConfig(config)) {
      throw new Error('Invalid intelligence configuration');
    }

    console.log('Smart Farming Intelligence services initialized successfully');
  } catch (error) {
    console.error('Failed to initialize intelligence services:', error);
    throw error;
  }
}

export function destroyIntelligenceServices(): void {
  if (IntelligenceDependencyContainer.isInitialized()) {
    IntelligenceDependencyContainer.destroyInstance();
  }
}
