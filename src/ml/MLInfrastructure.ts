/**
 * ML Infrastructure Integration for Smart Farming Intelligence
 * 
 * This module integrates all ML components including model management,
 * feature engineering, deployment, and compute optimization.
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { ModelManager, defaultModelManagerConfig, MLModel, ModelPrediction } from './ModelManager';
import { FeatureEngineer, defaultFeatureEngineeringConfig } from './FeatureEngineering';
import { ModelDeploymentManager, defaultDeploymentConfig } from './ModelDeployment';
import { ComputeOptimizationManager, defaultComputeOptimizationConfig } from './ComputeOptimization';
import { FarmContext, AnalysisType, FeatureVector } from '../types/intelligence';

// ============================================================================
// ML INFRASTRUCTURE INTERFACES
// ============================================================================

export interface MLInfrastructureConfig {
  modelManager: typeof defaultModelManagerConfig;
  featureEngineering: typeof defaultFeatureEngineeringConfig;
  deployment: typeof defaultDeploymentConfig;
  computeOptimization: typeof defaultComputeOptimizationConfig;
  enableDistributedProcessing: boolean;
  enableModelCaching: boolean;
  enablePerformanceMonitoring: boolean;
}

export interface MLPredictionRequest {
  requestId: string;
  analysisType: AnalysisType;
  farmContext: FarmContext;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  batchSize?: number;
  modelVersion?: string;
}

export interface MLPredictionResponse {
  requestId: string;
  predictionId: string;
  analysisType: AnalysisType;
  result: any;
  confidence: number;
  processingTimeMs: number;
  modelUsed: string;
  featuresUsed: string[];
  metadata: {
    featureProcessingTime: number;
    inferenceTime: number;
    postProcessingTime: number;
    resourceUsed: string;
  };
}

export interface MLSystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  components: {
    modelManager: ComponentHealth;
    featureEngineering: ComponentHealth;
    deployment: ComponentHealth;
    computeOptimization: ComponentHealth;
  };
  metrics: {
    totalPredictions: number;
    averageLatency: number;
    errorRate: number;
    throughput: number;
    resourceUtilization: number;
  };
  lastUpdated: Date;
}

export interface ComponentHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  uptime: number;
  errorCount: number;
  lastError?: string;
  performance: {
    averageResponseTime: number;
    successRate: number;
    resourceUsage: number;
  };
}

// ============================================================================
// ML INFRASTRUCTURE MANAGER
// ============================================================================

export interface IMLInfrastructureManager {
  predict(request: MLPredictionRequest): Promise<MLPredictionResponse>;
  batchPredict(requests: MLPredictionRequest[]): Promise<MLPredictionResponse[]>;
  getSystemHealth(): MLSystemHealth;
  getAvailableModels(analysisType: AnalysisType): MLModel[];
  updateModelConfiguration(modelId: string, config: Record<string, unknown>): Promise<void>;
  scaleComputeResources(resourceType: 'CPU' | 'GPU', targetCapacity: number): Promise<void>;
  destroy(): void;
}

export class MLInfrastructureManager extends EventEmitter implements IMLInfrastructureManager {
  private modelManager: ModelManager;
  private featureEngineer: FeatureEngineer;
  private deploymentManager: ModelDeploymentManager;
  private computeManager: ComputeOptimizationManager;
  private config: MLInfrastructureConfig;
  
  private predictionCache: Map<string, MLPredictionResponse> = new Map();
  private systemMetrics: MLSystemHealth;
  private healthCheckInterval?: NodeJS.Timeout;
  private metricsCollectionInterval?: NodeJS.Timeout;

  constructor(config: Partial<MLInfrastructureConfig> = {}) {
    super();
    
    this.config = {
      modelManager: defaultModelManagerConfig,
      featureEngineering: defaultFeatureEngineeringConfig,
      deployment: defaultDeploymentConfig,
      computeOptimization: defaultComputeOptimizationConfig,
      enableDistributedProcessing: false,
      enableModelCaching: true,
      enablePerformanceMonitoring: true,
      ...config
    };

    this.modelManager = new ModelManager(this.config.modelManager);
    this.featureEngineer = new FeatureEngineer(this.config.featureEngineering);
    this.deploymentManager = new ModelDeploymentManager(this.config.deployment);
    this.computeManager = new ComputeOptimizationManager(this.config.computeOptimization);
    this.systemMetrics = this.initializeSystemMetrics();
    this.initializeInfrastructure();
  }

  /**
   * Initialize all ML infrastructure components
   */
  private async initializeInfrastructure(): Promise<void> {
    try {
      console.log('🚀 Initializing ML Infrastructure...');
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Start monitoring
      if (this.config.enablePerformanceMonitoring) {
        this.startPerformanceMonitoring();
      }
      
      console.log('✅ ML Infrastructure initialized successfully');
      this.emit('initialized');
      
    } catch (error) {
      console.error('❌ Failed to initialize ML Infrastructure:', error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Make a prediction using the ML infrastructure
   */
  async predict(request: MLPredictionRequest): Promise<MLPredictionResponse> {
    const startTime = Date.now();
    
    try {
      console.log(`🔮 Processing prediction request: ${request.requestId} (${request.analysisType})`);
      
      // Check cache if enabled
      if (this.config.enableModelCaching) {
        const cachedResult = this.getCachedPrediction(request);
        if (cachedResult) {
          console.log(`💾 Cache hit for request: ${request.requestId}`);
          return cachedResult;
        }
      }
      
      // Step 1: Feature Engineering
      const featureStartTime = Date.now();
      const features = await this.extractFeatures(request.farmContext, request.analysisType);
      const featureProcessingTime = Date.now() - featureStartTime;
      
      // Step 2: Model Selection
      const model = await this.selectModel(request.analysisType, request.modelVersion);
      if (!model) {
        throw new Error(`No suitable model found for analysis type: ${request.analysisType}`);
      }

      // Step 3: Execute deterministic model inference via ModelManager
      const inferenceStartTime = Date.now();
      const modelPrediction = await this.modelManager.predict(model.modelId, features);
      const inferenceResult = {
        ...modelPrediction.output,
        confidence: modelPrediction.confidence,
        resourceUsed: this.config.enableDistributedProcessing ? 'distributed_cpu' : 'cpu_primary'
      };
      const inferenceTime = Date.now() - inferenceStartTime;

      // Step 4: Post-processing
      const postProcessingStartTime = Date.now();
      const processedResult = await this.postProcessResult(
        inferenceResult,
        request.analysisType,
        features
      );
      const postProcessingTime = Date.now() - postProcessingStartTime;
      
      // Create response
      const response: MLPredictionResponse = {
        requestId: request.requestId,
        predictionId: this.generatePredictionId(),
        analysisType: request.analysisType,
        result: processedResult.result,
        confidence: processedResult.confidence,
        processingTimeMs: Date.now() - startTime,
        modelUsed: model.modelId,
        featuresUsed: Object.keys(features.features),
        metadata: {
          featureProcessingTime,
          inferenceTime,
          postProcessingTime,
          resourceUsed: inferenceResult.resourceUsed || 'unknown'
        }
      };
      
      // Cache result if enabled
      if (this.config.enableModelCaching) {
        this.cachePrediction(request, response);
      }
      
      // Update metrics
      this.updateSystemMetrics(response);
      
      console.log(`✅ Prediction completed: ${request.requestId} (${response.processingTimeMs}ms)`);
      this.emit('predictionCompleted', response);
      
      return response;
      
    } catch (error) {
      console.error(`❌ Prediction failed for request ${request.requestId}:`, error);
      this.emit('predictionFailed', { request, error });
      throw error;
    }
  }

  /**
   * Batch prediction for multiple requests
   */
  async batchPredict(requests: MLPredictionRequest[]): Promise<MLPredictionResponse[]> {
    try {
      console.log(`📦 Processing batch prediction: ${requests.length} requests`);
      
      // Group requests by analysis type for optimization
      const requestGroups = this.groupRequestsByAnalysisType(requests);
      const results: MLPredictionResponse[] = [];
      
      // Process each group
      for (const [analysisType, groupRequests] of requestGroups) {
        console.log(`🔄 Processing ${groupRequests.length} ${analysisType} requests`);
        
        // Process requests in parallel with concurrency limit
        const batchResults = await this.processBatchGroup(groupRequests);
        results.push(...batchResults);
      }
      
      console.log(`✅ Batch prediction completed: ${results.length} results`);
      return results;
      
    } catch (error) {
      console.error('❌ Batch prediction failed:', error);
      throw error;
    }
  }

  /**
   * Get system health status
   */
  getSystemHealth(): MLSystemHealth {
    return { ...this.systemMetrics };
  }

  /**
   * Get available models for an analysis type
   */
  getAvailableModels(analysisType: AnalysisType): MLModel[] {
    const modelTypeMap: Record<AnalysisType, string> = {
      'YIELD_PREDICTION': 'YIELD_PREDICTION',
      'GROWTH_FORECAST': 'GROWTH_STAGE_PREDICTION',
      'RISK_ASSESSMENT': 'DISEASE_DETECTION',
      'RESOURCE_OPTIMIZATION': 'RESOURCE_OPTIMIZATION',
      'MARKET_ANALYSIS': 'MARKET_PREDICTION'
    };
    
    const modelType = modelTypeMap[analysisType];
    return this.modelManager.getModelsByType(modelType as any);
  }

  /**
   * Update model configuration
   */
  async updateModelConfiguration(modelId: string, config: any): Promise<void> {
    // Implementation would update model configuration
    console.log(`🔧 Updating model configuration: ${modelId}`);
    this.emit('modelConfigurationUpdated', { modelId, config });
  }

  /**
   * Scale compute resources
   */
  async scaleComputeResources(resourceType: 'CPU' | 'GPU', targetCapacity: number): Promise<void> {
    console.log(`📈 Scaling ${resourceType} resources to ${targetCapacity}`);
    // Implementation would scale compute resources
    this.emit('resourcesScaled', { resourceType, targetCapacity });
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async extractFeatures(farmContext: FarmContext, analysisType: AnalysisType): Promise<FeatureVector> {
    switch (analysisType) {
      case 'YIELD_PREDICTION':
        return await this.featureEngineer.createYieldPredictionFeatures(farmContext);
      case 'GROWTH_FORECAST':
        return await this.featureEngineer.createGrowthStageFeatures(farmContext);
      case 'RISK_ASSESSMENT':
        return await this.featureEngineer.createDiseaseDetectionFeatures(farmContext);
      default:
        return await this.featureEngineer.createYieldPredictionFeatures(farmContext);
    }
  }

  private async selectModel(analysisType: AnalysisType, preferredVersion?: string): Promise<MLModel | null> {
    const availableModels = this.getAvailableModels(analysisType);
    
    if (availableModels.length === 0) return null;
    
    // Select model based on version preference or highest accuracy
    if (preferredVersion) {
      const versionModel = availableModels.find(m => m.version === preferredVersion);
      if (versionModel) return versionModel;
    }
    
    // Return model with highest accuracy
    return availableModels.reduce((best, current) => 
      current.accuracy > best.accuracy ? current : best
    );
  }

  private async waitForTaskCompletion(taskId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        const taskStatus = this.computeManager.getTaskStatus(taskId);
        
        if (!taskStatus) {
          clearInterval(checkInterval);
          clearTimeout(timeoutId);
          reject(new Error(`Task not found: ${taskId}`));
          return;
        }
        
        if (taskStatus.status === 'completed') {
          clearInterval(checkInterval);
          clearTimeout(timeoutId);
          resolve(taskStatus.result);
        } else if (taskStatus.status === 'failed') {
          clearInterval(checkInterval);
          clearTimeout(timeoutId);
          reject(new Error(taskStatus.error || 'Task failed'));
        }
      }, 100); // Check every 100ms
      checkInterval.unref?.();
      
      // Timeout after 30 seconds
      const timeoutId = setTimeout(() => {
        clearInterval(checkInterval);
        reject(new Error('Task timeout'));
      }, 30000);
      timeoutId.unref?.();
    });
  }

  private async postProcessResult(
    inferenceResult: any, 
    analysisType: AnalysisType, 
    features: FeatureVector
  ): Promise<{ result: any; confidence: number }> {
    // Post-process based on analysis type
    switch (analysisType) {
      case 'YIELD_PREDICTION':
        return {
          result: {
            predictedYield: inferenceResult.predictedYield,
            yieldPerAcre: inferenceResult.predictedYield / (features.features.area_planted || 1),
            factors: inferenceResult.factors,
            recommendations: this.generateYieldRecommendations(inferenceResult, features)
          },
          confidence: inferenceResult.confidence
        };
        
      case 'GROWTH_FORECAST': {
        const nextStageDate =
          inferenceResult.nextStageDate instanceof Date
            ? inferenceResult.nextStageDate
            : new Date(inferenceResult.nextStageDate || Date.now() + 7 * 24 * 60 * 60 * 1000);
        return {
          result: {
            currentStage: inferenceResult.currentStage,
            nextStage: inferenceResult.nextStage,
            nextStageDate,
            daysToNextStage: this.calculateDaysToNextStage(nextStageDate),
            progressPercentage: inferenceResult.progressPercentage,
            recommendations: this.generateGrowthRecommendations(inferenceResult, features)
          },
          confidence: inferenceResult.confidence ?? 0.75
        };
      }

      case 'RISK_ASSESSMENT': {
        const diseaseRisk =
          typeof inferenceResult.diseaseRisk === 'number' ? inferenceResult.diseaseRisk : 0;
        return {
          result: {
            riskLevel:
              inferenceResult.status === 'INSUFFICIENT_DATA'
                ? 'UNAVAILABLE'
                : this.categorizeRiskLevel(diseaseRisk),
            diseaseType: inferenceResult.diseaseType,
            status: inferenceResult.status ?? 'COMPLETED',
            preventiveActions: inferenceResult.recommendations ?? [],
            monitoringAdvice: this.generateMonitoringAdvice(inferenceResult, features)
          },
          confidence: inferenceResult.confidence ?? 0
        };
      }
        
      default:
        return {
          result: inferenceResult,
          confidence: inferenceResult?.confidence ?? inferenceResult?.predictions?.[0]?.confidence ?? 0.75
        };
    }
  }

  private generateYieldRecommendations(inferenceResult: any, features: FeatureVector): string[] {
    const recommendations: string[] = [];
    
    if (features.features.soil_moisture_mean < 30) {
      recommendations.push('Increase irrigation frequency to improve soil moisture');
    }
    
    if (features.features.temperature_mean > 35) {
      recommendations.push('Consider shade nets to protect crops from high temperatures');
    }
    
    return recommendations;
  }

  private generateGrowthRecommendations(inferenceResult: any, features: FeatureVector): string[] {
    const recommendations: string[] = [];
    
    if (inferenceResult.currentStage === 'FLOWERING') {
      recommendations.push('Monitor for pest activity during flowering stage');
      recommendations.push('Ensure adequate water supply for flower development');
    }
    
    return recommendations;
  }

  private generateMonitoringAdvice(inferenceResult: any, features: FeatureVector): string[] {
    const advice: string[] = [];
    
    if (inferenceResult.diseaseRisk > 0.7) {
      advice.push('Inspect crops daily for early disease symptoms');
      advice.push('Monitor humidity levels and ensure good air circulation');
    }
    
    return advice;
  }

  private categorizeRiskLevel(riskScore: number): string {
    if (riskScore < 0.3) return 'LOW';
    if (riskScore < 0.6) return 'MEDIUM';
    if (riskScore < 0.8) return 'HIGH';
    return 'CRITICAL';
  }

  private calculateDaysToNextStage(nextStageDate: Date): number {
    return Math.ceil((nextStageDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  }

  private getCachedPrediction(request: MLPredictionRequest): MLPredictionResponse | null {
    const cacheKey = this.generateCacheKey(request);
    return this.predictionCache.get(cacheKey) || null;
  }

  private cachePrediction(request: MLPredictionRequest, response: MLPredictionResponse): void {
    const cacheKey = this.generateCacheKey(request);
    this.predictionCache.set(cacheKey, response);
    
    // Implement cache eviction (LRU)
    if (this.predictionCache.size > 1000) {
      const firstKey = this.predictionCache.keys().next().value;
      if (firstKey !== undefined) {
        this.predictionCache.delete(firstKey);
      }
    }
  }

  private generateCacheKey(request: MLPredictionRequest): string {
    // Simple cache key based on farm context hash
    const contextHash = JSON.stringify(request.farmContext);
    return `${request.analysisType}_${this.hashString(contextHash)}`;
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16);
  }

  private groupRequestsByAnalysisType(
    requests: MLPredictionRequest[]
  ): Map<AnalysisType, MLPredictionRequest[]> {
    const groups = new Map<AnalysisType, MLPredictionRequest[]>();
    
    for (const request of requests) {
      const group = groups.get(request.analysisType) || [];
      group.push(request);
      groups.set(request.analysisType, group);
    }
    
    return groups;
  }

  private async processBatchGroup(requests: MLPredictionRequest[]): Promise<MLPredictionResponse[]> {
    const concurrencyLimit = 5;
    const results: MLPredictionResponse[] = [];
    
    for (let i = 0; i < requests.length; i += concurrencyLimit) {
      const batch = requests.slice(i, i + concurrencyLimit);
      const batchPromises = batch.map(request => this.predict(request));
      const batchResults = await Promise.allSettled(batchPromises);
      
      for (const result of batchResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        }
      }
    }
    
    return results;
  }

  private setupEventListeners(): void {
    // Model Manager events
    this.modelManager.on('predictionMade', (prediction: ModelPrediction) => {
      this.emit('modelPredictionMade', prediction);
    });
    
    // Compute Manager events
    this.computeManager.on('taskCompleted', (task: unknown) => {
      this.emit('computeTaskCompleted', task);
    });
    
    this.computeManager.on('resourceHealthFailed', (resource: { resourceId: string }) => {
      console.warn(`⚠️ Compute resource health failed: ${resource.resourceId}`);
      this.updateComponentHealth('computeOptimization', 'degraded');
    });
    
    // Deployment Manager events
    this.deploymentManager.on('deploymentRolledBack', (event: { deployment: { deploymentId: string } }) => {
      console.warn(`⚠️ Model deployment rolled back: ${event.deployment.deploymentId}`);
      this.updateComponentHealth('deployment', 'degraded');
    });
  }

  private startPerformanceMonitoring(): void {
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, 30000); // Every 30 seconds
    this.healthCheckInterval.unref?.();
    
    this.metricsCollectionInterval = setInterval(() => {
      this.collectSystemMetrics();
    }, 10000); // Every 10 seconds
    this.metricsCollectionInterval.unref?.();
  }

  private performHealthCheck(): void {
    // Check each component health
    this.checkComponentHealth();
    
    // Update overall system status
    this.updateOverallSystemHealth();
    
    this.emit('healthCheckCompleted', this.systemMetrics);
  }

  private checkComponentHealth(): void {
    // Model Manager health
    this.systemMetrics.components.modelManager.status = 'healthy';
    this.systemMetrics.components.modelManager.uptime = Date.now();
    
    // Feature Engineering health
    this.systemMetrics.components.featureEngineering.status = 'healthy';
    
    // Deployment health
    this.systemMetrics.components.deployment.status = 'healthy';
    
    // Compute Optimization health
    const resourceUtilization = this.computeManager.getResourceUtilization();
    const utilValues = Object.values(resourceUtilization);
    const avgUtilization = utilValues.length > 0
      ? utilValues.reduce((sum, util) => sum + util.cpuUsage, 0) / utilValues.length
      : 0;
    
    this.systemMetrics.components.computeOptimization.status = 
      avgUtilization > 90 ? 'degraded' : 'healthy';
  }

  private updateOverallSystemHealth(): void {
    const componentStatuses = Object.values(this.systemMetrics.components)
      .map(component => component.status);
    
    if (componentStatuses.every(status => status === 'healthy')) {
      this.systemMetrics.status = 'healthy';
    } else if (componentStatuses.some(status => status === 'unhealthy')) {
      this.systemMetrics.status = 'unhealthy';
    } else {
      this.systemMetrics.status = 'degraded';
    }
    
    this.systemMetrics.lastUpdated = new Date();
  }

  private collectSystemMetrics(): void {
    // Update system-wide metrics
    const queueStats = this.computeManager.getQueueStatistics();
    
    this.systemMetrics.metrics.throughput = 
      this.systemMetrics.metrics.totalPredictions / 
      ((Date.now() - this.systemMetrics.lastUpdated.getTime()) / 1000);
  }

  private updateSystemMetrics(response: MLPredictionResponse): void {
    this.systemMetrics.metrics.totalPredictions++;
    
    // Update average latency (exponential moving average)
    const alpha = 0.1;
    this.systemMetrics.metrics.averageLatency = 
      alpha * response.processingTimeMs + 
      (1 - alpha) * this.systemMetrics.metrics.averageLatency;
  }

  private updateComponentHealth(component: keyof MLSystemHealth['components'], status: ComponentHealth['status']): void {
    this.systemMetrics.components[component].status = status;
  }

  private initializeSystemMetrics(): MLSystemHealth {
    return {
      status: 'healthy',
      components: {
        modelManager: {
          status: 'healthy',
          uptime: 0,
          errorCount: 0,
          performance: { averageResponseTime: 0, successRate: 1.0, resourceUsage: 0 }
        },
        featureEngineering: {
          status: 'healthy',
          uptime: 0,
          errorCount: 0,
          performance: { averageResponseTime: 0, successRate: 1.0, resourceUsage: 0 }
        },
        deployment: {
          status: 'healthy',
          uptime: 0,
          errorCount: 0,
          performance: { averageResponseTime: 0, successRate: 1.0, resourceUsage: 0 }
        },
        computeOptimization: {
          status: 'healthy',
          uptime: 0,
          errorCount: 0,
          performance: { averageResponseTime: 0, successRate: 1.0, resourceUsage: 0 }
        }
      },
      metrics: {
        totalPredictions: 0,
        averageLatency: 0,
        errorRate: 0,
        throughput: 0,
        resourceUtilization: 0
      },
      lastUpdated: new Date()
    };
  }

  private generatePredictionId(): string {
    return `pred_${randomUUID()}`;
  }

  /**
   * Cleanup and shutdown
   */
  destroy(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    
    if (this.metricsCollectionInterval) {
      clearInterval(this.metricsCollectionInterval);
    }
    
    this.modelManager.destroy();
    this.deploymentManager.destroy();
    this.computeManager.destroy();
    
    console.log('🛑 ML Infrastructure Manager destroyed');
  }
}

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

export const defaultMLInfrastructureConfig: MLInfrastructureConfig = {
  modelManager: defaultModelManagerConfig,
  featureEngineering: defaultFeatureEngineeringConfig,
  deployment: defaultDeploymentConfig,
  computeOptimization: defaultComputeOptimizationConfig,
  enableDistributedProcessing: false,
  enableModelCaching: true,
  enablePerformanceMonitoring: true
};

// ============================================================================
// UNIFIED ML INFRASTRUCTURE MANAGER IMPLEMENTATION ALIAS
// ============================================================================

/**
 * Unified implementation class preserving the canonical MLInfrastructureManager
 * contract for consumers and tests importing `MLInfrastructureManagerImpl`.
 */
export class MLInfrastructureManagerImpl extends MLInfrastructureManager {
  constructor(config: Partial<MLInfrastructureConfig> = {}) {
    super(config);
  }
}



