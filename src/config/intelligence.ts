import { IntelligenceOrchestrator } from '../services/IntelligenceOrchestrator';

/**
 * Smart Farming Intelligence Configuration
 * 
 * This module handles configuration management for all intelligence services,
 * including ML model settings, API endpoints, and service dependencies.
 */

// ============================================================================
// ENVIRONMENT CONFIGURATION
// ============================================================================

export interface IntelligenceConfig {
  // ML Model Configuration
  models: {
    yieldPrediction: ModelConfig;
    riskAssessment: ModelConfig;
    resourceOptimization: ModelConfig;
    cropGrowth: ModelConfig;
  };
  
  // External API Configuration
  apis: {
    weather: ApiConfig;
    satellite: ApiConfig;
    market: ApiConfig;
    iot: ApiConfig;
  };
  
  // Service Configuration
  services: {
    predictionAccuracyThreshold: number;
    riskAlertThreshold: number;
    optimizationImprovementThreshold: number;
    sensorQualityThreshold: number;
    realTimeProcessingInterval: number; // milliseconds
    cacheExpirationTime: number; // milliseconds
  };
  
  // Performance Configuration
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
  retrainingInterval: number; // hours
  enabled: boolean;
}

interface ApiConfig {
  baseUrl: string;
  apiKey: string;
  timeout: number;
  retryAttempts: number;
  rateLimitPerMinute: number;
}

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

export const defaultIntelligenceConfig: IntelligenceConfig = {
  models: {
    yieldPrediction: {
      modelPath: '/models/yield_prediction_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.85,
      retrainingInterval: 168, // 1 week
      enabled: true
    },
    riskAssessment: {
      modelPath: '/models/risk_assessment_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.80,
      retrainingInterval: 72, // 3 days
      enabled: true
    },
    resourceOptimization: {
      modelPath: '/models/resource_optimization_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.75,
      retrainingInterval: 24, // 1 day
      enabled: true
    },
    cropGrowth: {
      modelPath: '/models/crop_growth_v1.0',
      version: '1.0.0',
      accuracyThreshold: 0.80,
      retrainingInterval: 48, // 2 days
      enabled: true
    }
  },
  
  apis: {
    weather: {
      baseUrl: process.env.WEATHER_API_URL || 'https://api.openweathermap.org/data/2.5',
      apiKey: process.env.WEATHER_API_KEY || '',
      timeout: 10000,
      retryAttempts: 3,
      rateLimitPerMinute: 60
    },
    satellite: {
      baseUrl: process.env.SATELLITE_API_URL || 'https://api.sentinel-hub.com',
      apiKey: process.env.SATELLITE_API_KEY || '',
      timeout: 30000,
      retryAttempts: 2,
      rateLimitPerMinute: 10
    },
    market: {
      baseUrl: process.env.MARKET_API_URL || 'https://api.agmarknet.gov.in',
      apiKey: process.env.MARKET_API_KEY || '',
      timeout: 15000,
      retryAttempts: 3,
      rateLimitPerMinute: 30
    },
    iot: {
      baseUrl: process.env.IOT_API_URL || 'https://api.thingspeak.com',
      apiKey: process.env.IOT_API_KEY || '',
      timeout: 5000,
      retryAttempts: 2,
      rateLimitPerMinute: 100
    }
  },
  
  services: {
    predictionAccuracyThreshold: 0.80,
    riskAlertThreshold: 0.70,
    optimizationImprovementThreshold: 0.10,
    sensorQualityThreshold: 0.70,
    realTimeProcessingInterval: 60000, // 1 minute
    cacheExpirationTime: 3600000 // 1 hour
  },
  
  performance: {
    maxConcurrentPredictions: 10,
    predictionTimeoutMs: 30000,
    batchProcessingSize: 100,
    enableGpuAcceleration: false
  }
};

// ============================================================================
// DEPENDENCY INJECTION CONTAINER
// ============================================================================

export class IntelligenceDependencyContainer {
  private static instance: IntelligenceDependencyContainer;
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

  /**
   * Load configuration from environment variables and defaults
   */
  private loadConfiguration(): IntelligenceConfig {
    // Start with default configuration
    const config = { ...defaultIntelligenceConfig };
    
    // Override with environment variables if available
    if (process.env.PREDICTION_ACCURACY_THRESHOLD) {
      config.services.predictionAccuracyThreshold = parseFloat(process.env.PREDICTION_ACCURACY_THRESHOLD);
    }
    
    if (process.env.RISK_ALERT_THRESHOLD) {
      config.services.riskAlertThreshold = parseFloat(process.env.RISK_ALERT_THRESHOLD);
    }
    
    if (process.env.ENABLE_GPU_ACCELERATION) {
      config.performance.enableGpuAcceleration = process.env.ENABLE_GPU_ACCELERATION === 'true';
    }
    
    return config;
  }

  /**
   * Register all intelligence services with dependency injection
   */
  private registerServices(): void {
    try {
      // Register core services (placeholder implementations for now)
      this.services.set('predictiveEngine', this.createPredictiveEngine());
      this.services.set('riskEngine', this.createRiskEngine());
      this.services.set('optimizationEngine', this.createOptimizationEngine());
      this.services.set('collaborativeEngine', this.createCollaborativeEngine());
      
      // Register the main Intelligence Orchestrator
      this.services.set('intelligenceOrchestrator', this.createIntelligenceOrchestrator());
      
      console.log('Intelligence services registered successfully');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error registering intelligence services:', error);
      throw new Error(`Failed to register intelligence services: ${errorMessage}`);
    }
  }

  /**
   * Get a registered service by name
   */
  public getService<T>(serviceName: string): T {
    const service = this.services.get(serviceName);
    if (!service) {
      throw new Error(`Service '${serviceName}' not found in dependency container`);
    }
    return service as T;
  }

  /**
   * Get the current configuration
   */
  public getConfig(): IntelligenceConfig {
    return this.config;
  }

  /**
   * Update configuration (useful for testing or runtime configuration changes)
   */
  public updateConfig(newConfig: Partial<IntelligenceConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  // ============================================================================
  // SERVICE FACTORY METHODS
  // ============================================================================

  private createIntelligenceOrchestrator(): IntelligenceOrchestrator {
    return new IntelligenceOrchestrator(
      this.services.get('predictiveEngine'),
      this.services.get('riskEngine'),
      this.services.get('optimizationEngine'),
      this.services.get('collaborativeEngine')
    );
  }

  private createPredictiveEngine(): any {
    // Placeholder implementation - will be replaced with actual ML engine
    return {
      predictYield: async (farmId: string) => {
        console.log(`Predicting yield for farm ${farmId}`);
        return { predictedYield: 1000, confidence: 0.85 };
      },
      forecastGrowth: async (farmId: string) => {
        console.log(`Forecasting growth for farm ${farmId}`);
        return { nextStage: 'FLOWERING', daysToNext: 7 };
      },
      analyzeMarket: async (farmId: string) => {
        console.log(`Analyzing market for farm ${farmId}`);
        return { optimalSellingTime: new Date(), expectedPrice: 2500 };
      }
    };
  }

  private createRiskEngine(): any {
    // Placeholder implementation - will be replaced with actual risk assessment engine
    return {
      assessWeatherRisks: async (farmId: string, timeHorizon: number) => {
        console.log(`Assessing weather risks for farm ${farmId} over ${timeHorizon} hours`);
        return { riskScore: 0.3, threats: [] };
      },
      assessDiseaseRisks: async (farmId: string, timeHorizon: number) => {
        console.log(`Assessing disease risks for farm ${farmId} over ${timeHorizon} hours`);
        return { riskScore: 0.2, threats: [] };
      },
      assessMarketRisks: async (farmId: string, timeHorizon: number) => {
        console.log(`Assessing market risks for farm ${farmId} over ${timeHorizon} hours`);
        return { riskScore: 0.4, threats: [] };
      }
    };
  }

  private createOptimizationEngine(): any {
    // Placeholder implementation - will be replaced with actual optimization engine
    return {
      optimizeIrrigation: async (farmId: string, constraints: any) => {
        console.log(`Optimizing irrigation for farm ${farmId}`);
        return { allocations: [], expectedSavings: 500 };
      },
      optimizeFertilization: async (farmId: string, constraints: any) => {
        console.log(`Optimizing fertilization for farm ${farmId}`);
        return { allocations: [], expectedSavings: 300 };
      }
    };
  }

  private createCollaborativeEngine(): any {
    // Placeholder implementation - will be replaced with actual collaborative intelligence
    return {
      getCommunityInsights: async (region: string, cropType: string) => {
        console.log(`Getting community insights for ${cropType} in ${region}`);
        return [];
      },
      sharePractice: async (farmId: string, practice: any) => {
        console.log(`Sharing practice from farm ${farmId}`);
        return { success: true };
      }
    };
  }
}

// ============================================================================
// CONFIGURATION VALIDATION
// ============================================================================

export function validateIntelligenceConfig(config: IntelligenceConfig): boolean {
  try {
    // Validate model configurations
    for (const [modelName, modelConfig] of Object.entries(config.models)) {
      if (!modelConfig.modelPath || !modelConfig.version) {
        throw new Error(`Invalid model configuration for ${modelName}`);
      }
      if (modelConfig.accuracyThreshold < 0 || modelConfig.accuracyThreshold > 1) {
        throw new Error(`Invalid accuracy threshold for ${modelName}`);
      }
    }

    // Validate API configurations
    for (const [apiName, apiConfig] of Object.entries(config.apis)) {
      if (!apiConfig.baseUrl) {
        console.warn(`Missing base URL for ${apiName} API`);
      }
      if (apiConfig.timeout <= 0) {
        throw new Error(`Invalid timeout for ${apiName} API`);
      }
    }

    // Validate service configurations
    if (config.services.predictionAccuracyThreshold < 0 || config.services.predictionAccuracyThreshold > 1) {
      throw new Error('Invalid prediction accuracy threshold');
    }

    console.log('Intelligence configuration validation passed');
    return true;
  } catch (error) {
    console.error('Intelligence configuration validation failed:', error);
    return false;
  }
}

// ============================================================================
// EXPORT CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Get the Intelligence Orchestrator instance
 */
export function getIntelligenceOrchestrator(): IntelligenceOrchestrator {
  const container = IntelligenceDependencyContainer.getInstance();
  return container.getService<IntelligenceOrchestrator>('intelligenceOrchestrator');
}

/**
 * Get the current intelligence configuration
 */
export function getIntelligenceConfig(): IntelligenceConfig {
  const container = IntelligenceDependencyContainer.getInstance();
  return container.getConfig();
}

/**
 * Initialize intelligence services (call this during app startup)
 */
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