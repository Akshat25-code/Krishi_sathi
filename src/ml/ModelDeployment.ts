/**
 * Model Deployment and Versioning System for Smart Farming Intelligence
 * 
 * This module handles ML model deployment, versioning, A/B testing,
 * and production model management with rollback capabilities.
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { MLModel, ModelPrediction, PerformanceMetrics } from './ModelManager';

// ============================================================================
// DEPLOYMENT INTERFACES
// ============================================================================

export interface ModelDeployment {
  deploymentId: string;
  modelId: string;
  version: string;
  environment: DeploymentEnvironment;
  status: DeploymentStatus;
  trafficPercentage: number;
  deployedAt: Date;
  deployedBy: string;
  rollbackVersion?: string;
  healthCheck: HealthCheckConfig;
  performanceMetrics: DeploymentMetrics;
}

export interface DeploymentMetrics {
  requestCount: number;
  averageLatency: number;
  errorRate: number;
  throughput: number;
  accuracy: number;
  lastUpdated: Date;
}

export interface HealthCheckConfig {
  enabled: boolean;
  intervalMs: number;
  timeoutMs: number;
  failureThreshold: number;
  successThreshold: number;
}

export interface ABTestConfig {
  testId: string;
  name: string;
  description: string;
  controlModelId: string;
  treatmentModelId: string;
  trafficSplit: number; // 0-100, percentage for treatment
  startDate: Date;
  endDate: Date;
  successMetrics: string[];
  isActive: boolean;
}

export interface DeploymentStrategy {
  strategyType: DeploymentStrategyType;
  parameters: Record<string, any>;
}

export type DeploymentEnvironment = 'development' | 'staging' | 'production';
export type DeploymentStatus = 'pending' | 'deploying' | 'active' | 'failed' | 'rolled_back';
export type DeploymentStrategyType = 'blue_green' | 'canary' | 'rolling' | 'immediate';

// ============================================================================
// MODEL DEPLOYMENT MANAGER
// ============================================================================

export class ModelDeploymentManager extends EventEmitter {
  private deployments: Map<string, ModelDeployment> = new Map();
  private abTests: Map<string, ABTestConfig> = new Map();
  private config: DeploymentConfig;
  private healthCheckIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor(config: DeploymentConfig) {
    super();
    this.config = config;
    this.initializeDeploymentManager();
  }

  /**
   * Deploy a model to specified environment
   */
  async deployModel(
    model: MLModel,
    environment: DeploymentEnvironment,
    strategy: DeploymentStrategy,
    deployedBy: string = 'system'
  ): Promise<ModelDeployment> {
    try {
      console.log(`🚀 Deploying model ${model.modelName} v${model.version} to ${environment}`);
      
      const deploymentId = this.generateDeploymentId();
      
      const deployment: ModelDeployment = {
        deploymentId,
        modelId: model.modelId,
        version: model.version,
        environment,
        status: 'pending',
        trafficPercentage: 0,
        deployedAt: new Date(),
        deployedBy,
        healthCheck: {
          enabled: true,
          intervalMs: this.config.healthCheckIntervalMs,
          timeoutMs: this.config.healthCheckTimeoutMs,
          failureThreshold: 3,
          successThreshold: 2
        },
        performanceMetrics: {
          requestCount: 0,
          averageLatency: 0,
          errorRate: 0,
          throughput: 0,
          accuracy: model.accuracy,
          lastUpdated: new Date()
        }
      };

      // Store deployment
      this.deployments.set(deploymentId, deployment);
      
      // Execute deployment strategy
      await this.executeDeploymentStrategy(deployment, strategy);
      
      // Start health monitoring
      this.startHealthMonitoring(deployment);
      
      console.log(`✅ Model deployed successfully: ${deploymentId}`);
      this.emit('modelDeployed', deployment);
      
      return deployment;
      
    } catch (error) {
      console.error(`❌ Model deployment failed:`, error);
      throw error;
    }
  }

  /**
   * Rollback a deployment to previous version
   */
  async rollbackDeployment(deploymentId: string, reason: string): Promise<ModelDeployment> {
    try {
      const deployment = this.deployments.get(deploymentId);
      if (!deployment) {
        throw new Error(`Deployment not found: ${deploymentId}`);
      }

      console.log(`🔄 Rolling back deployment ${deploymentId}: ${reason}`);
      
      // Stop health monitoring
      this.stopHealthMonitoring(deploymentId);
      
      // Update deployment status
      deployment.status = 'rolled_back';
      deployment.trafficPercentage = 0;
      
      // If there's a rollback version, activate it
      if (deployment.rollbackVersion) {
        const rollbackDeployment = Array.from(this.deployments.values())
          .find(d => d.modelId === deployment.modelId && d.version === deployment.rollbackVersion);
        
        if (rollbackDeployment) {
          rollbackDeployment.status = 'active';
          rollbackDeployment.trafficPercentage = 100;
          this.startHealthMonitoring(rollbackDeployment);
        }
      }
      
      console.log(`✅ Deployment rolled back successfully: ${deploymentId}`);
      this.emit('deploymentRolledBack', { deployment, reason });
      
      return deployment;
      
    } catch (error) {
      console.error(`❌ Rollback failed:`, error);
      throw error;
    }
  }

  /**
   * Start A/B test between two models
   */
  async startABTest(testConfig: ABTestConfig): Promise<void> {
    try {
      console.log(`🧪 Starting A/B test: ${testConfig.name}`);
      
      // Validate test configuration
      this.validateABTestConfig(testConfig);
      
      // Get control and treatment deployments
      const controlDeployment = this.getActiveDeployment(testConfig.controlModelId);
      const treatmentDeployment = this.getActiveDeployment(testConfig.treatmentModelId);
      
      if (!controlDeployment || !treatmentDeployment) {
        throw new Error('Both control and treatment models must be deployed');
      }
      
      // Update traffic split
      controlDeployment.trafficPercentage = 100 - testConfig.trafficSplit;
      treatmentDeployment.trafficPercentage = testConfig.trafficSplit;
      
      // Store A/B test configuration
      testConfig.isActive = true;
      this.abTests.set(testConfig.testId, testConfig);
      
      console.log(`✅ A/B test started: ${testConfig.testId}`);
      this.emit('abTestStarted', testConfig);
      
    } catch (error) {
      console.error(`❌ Failed to start A/B test:`, error);
      throw error;
    }
  }

  /**
   * Stop A/B test and promote winner
   */
  async stopABTest(testId: string, winnerModelId: string): Promise<void> {
    try {
      const testConfig = this.abTests.get(testId);
      if (!testConfig) {
        throw new Error(`A/B test not found: ${testId}`);
      }

      console.log(`🏆 Stopping A/B test ${testId}, promoting winner: ${winnerModelId}`);
      
      // Update traffic allocation
      const winnerDeployment = this.getActiveDeployment(winnerModelId);
      const loserModelId = winnerModelId === testConfig.controlModelId 
        ? testConfig.treatmentModelId 
        : testConfig.controlModelId;
      const loserDeployment = this.getActiveDeployment(loserModelId);
      
      if (winnerDeployment) {
        winnerDeployment.trafficPercentage = 100;
      }
      
      if (loserDeployment) {
        loserDeployment.trafficPercentage = 0;
        loserDeployment.status = 'rolled_back';
      }
      
      // Mark test as inactive
      testConfig.isActive = false;
      testConfig.endDate = new Date();
      
      console.log(`✅ A/B test completed: ${testId}`);
      this.emit('abTestCompleted', { testConfig, winner: winnerModelId });
      
    } catch (error) {
      console.error(`❌ Failed to stop A/B test:`, error);
      throw error;
    }
  }

  /**
   * Get deployment by ID
   */
  getDeployment(deploymentId: string): ModelDeployment | undefined {
    return this.deployments.get(deploymentId);
  }

  /**
   * Get active deployment for a model
   */
  getActiveDeployment(modelId: string): ModelDeployment | undefined {
    return Array.from(this.deployments.values())
      .find(d => d.modelId === modelId && d.status === 'active');
  }

  /**
   * Get all deployments for an environment
   */
  getDeploymentsByEnvironment(environment: DeploymentEnvironment): ModelDeployment[] {
    return Array.from(this.deployments.values())
      .filter(d => d.environment === environment);
  }

  /**
   * Get deployment metrics
   */
  getDeploymentMetrics(deploymentId: string): DeploymentMetrics | undefined {
    const deployment = this.deployments.get(deploymentId);
    return deployment?.performanceMetrics;
  }

  /**
   * Update deployment metrics
   */
  updateDeploymentMetrics(deploymentId: string, metrics: Partial<DeploymentMetrics>): void {
    const deployment = this.deployments.get(deploymentId);
    if (deployment) {
      Object.assign(deployment.performanceMetrics, metrics);
      deployment.performanceMetrics.lastUpdated = new Date();
      
      // Check if metrics indicate issues
      this.checkMetricsHealth(deployment);
    }
  }

  /**
   * Record prediction for deployment metrics
   */
  recordPrediction(deploymentId: string, prediction: ModelPrediction): void {
    const deployment = this.deployments.get(deploymentId);
    if (deployment) {
      const metrics = deployment.performanceMetrics;
      
      // Update request count
      metrics.requestCount++;
      
      // Update average latency (exponential moving average)
      const alpha = 0.1;
      metrics.averageLatency = alpha * prediction.processingTimeMs + (1 - alpha) * metrics.averageLatency;
      
      // Update throughput (requests per second)
      const now = Date.now();
      const timeSinceLastUpdate = now - metrics.lastUpdated.getTime();
      if (timeSinceLastUpdate > 0) {
        metrics.throughput = 1000 / timeSinceLastUpdate; // Convert to per second
      }
      
      metrics.lastUpdated = new Date();
    }
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async initializeDeploymentManager(): Promise<void> {
    console.log('🔧 Initializing Model Deployment Manager...');
    
    // Load existing deployments (in production, this would be from database)
    await this.loadExistingDeployments();
    
    // Start monitoring active deployments
    this.startActiveDeploymentMonitoring();
    
    console.log(`✅ Deployment Manager initialized with ${this.deployments.size} deployments`);
  }

  private async loadExistingDeployments(): Promise<void> {
    // In production, load from database
    // For now, we'll start with empty state
  }

  private async executeDeploymentStrategy(
    deployment: ModelDeployment, 
    strategy: DeploymentStrategy
  ): Promise<void> {
    deployment.status = 'deploying';
    
    switch (strategy.strategyType) {
      case 'immediate':
        await this.executeImmediateDeployment(deployment);
        break;
      case 'canary':
        await this.executeCanaryDeployment(deployment, strategy.parameters);
        break;
      case 'blue_green':
        await this.executeBlueGreenDeployment(deployment);
        break;
      case 'rolling':
        await this.executeRollingDeployment(deployment, strategy.parameters);
        break;
      default:
        throw new Error(`Unsupported deployment strategy: ${strategy.strategyType}`);
    }
  }

  private async executeImmediateDeployment(deployment: ModelDeployment): Promise<void> {
    // Simulate deployment process
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    deployment.status = 'active';
    deployment.trafficPercentage = 100;
  }

  private async executeCanaryDeployment(
    deployment: ModelDeployment, 
    parameters: Record<string, any>
  ): Promise<void> {
    const initialTraffic = parameters.initialTrafficPercentage || 5;
    
    // Start with small traffic percentage
    deployment.status = 'active';
    deployment.trafficPercentage = initialTraffic;
    
    // In production, this would gradually increase traffic based on metrics
    console.log(`🐤 Canary deployment started with ${initialTraffic}% traffic`);
  }

  private async executeBlueGreenDeployment(deployment: ModelDeployment): Promise<void> {
    // In blue-green deployment, we switch all traffic at once after validation
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    deployment.status = 'active';
    deployment.trafficPercentage = 100;
    
    console.log('🔵🟢 Blue-green deployment completed');
  }

  private async executeRollingDeployment(
    deployment: ModelDeployment, 
    parameters: Record<string, any>
  ): Promise<void> {
    const batchSize = parameters.batchSize || 25;
    
    // Simulate rolling deployment in batches
    for (let i = 0; i < 100; i += batchSize) {
      await new Promise(resolve => setTimeout(resolve, 500));
      deployment.trafficPercentage = Math.min(i + batchSize, 100);
      console.log(`📊 Rolling deployment: ${deployment.trafficPercentage}% complete`);
    }
    
    deployment.status = 'active';
  }

  private startHealthMonitoring(deployment: ModelDeployment): void {
    if (!deployment.healthCheck.enabled) return;
    
    const interval = setInterval(() => {
      this.performHealthCheck(deployment);
    }, deployment.healthCheck.intervalMs);
    interval.unref?.();
    
    this.healthCheckIntervals.set(deployment.deploymentId, interval);
  }

  private stopHealthMonitoring(deploymentId: string): void {
    const interval = this.healthCheckIntervals.get(deploymentId);
    if (interval) {
      clearInterval(interval);
      this.healthCheckIntervals.delete(deploymentId);
    }
  }

  private async performHealthCheck(deployment: ModelDeployment): Promise<void> {
    try {
      const metrics = deployment.performanceMetrics;
      const isHealthy =
        metrics.errorRate <= this.config.maxErrorRate &&
        metrics.averageLatency <= this.config.maxLatencyMs;

      if (!isHealthy) {
        console.warn(`⚠️ Health check failed for deployment ${deployment.deploymentId}`);
        this.emit('healthCheckFailed', deployment);

        if (this.config.autoRollbackOnHealthFailure) {
          await this.rollbackDeployment(deployment.deploymentId, 'Health check threshold exceeded');
        }
      }
    } catch (error) {
      console.error(`❌ Health check error for ${deployment.deploymentId}:`, error);
    }
  }

  private checkMetricsHealth(deployment: ModelDeployment): void {
    const metrics = deployment.performanceMetrics;
    
    // Check error rate
    if (metrics.errorRate > this.config.maxErrorRate) {
      console.warn(`⚠️ High error rate detected: ${metrics.errorRate}%`);
      this.emit('highErrorRate', { deployment, errorRate: metrics.errorRate });
    }
    
    // Check latency
    if (metrics.averageLatency > this.config.maxLatencyMs) {
      console.warn(`⚠️ High latency detected: ${metrics.averageLatency}ms`);
      this.emit('highLatency', { deployment, latency: metrics.averageLatency });
    }
    
    // Check accuracy degradation
    const accuracyThreshold = deployment.performanceMetrics.accuracy * 0.9; // 10% degradation
    if (metrics.accuracy < accuracyThreshold) {
      console.warn(`⚠️ Accuracy degradation detected: ${metrics.accuracy}`);
      this.emit('accuracyDegradation', { deployment, accuracy: metrics.accuracy });
    }
  }

  private validateABTestConfig(config: ABTestConfig): void {
    if (config.trafficSplit < 0 || config.trafficSplit > 100) {
      throw new Error('Traffic split must be between 0 and 100');
    }
    
    if (config.endDate <= config.startDate) {
      throw new Error('End date must be after start date');
    }
    
    if (config.controlModelId === config.treatmentModelId) {
      throw new Error('Control and treatment models must be different');
    }
  }

  private startActiveDeploymentMonitoring(): void {
    // Start health monitoring for all active deployments
    for (const deployment of this.deployments.values()) {
      if (deployment.status === 'active') {
        this.startHealthMonitoring(deployment);
      }
    }
  }

  private generateDeploymentId(): string {
    return `deploy_${randomUUID()}`;
  }

  destroy(): void {
    for (const interval of this.healthCheckIntervals.values()) {
      clearInterval(interval);
    }
    this.healthCheckIntervals.clear();
  }
}

// ============================================================================
// CONFIGURATION INTERFACE
// ============================================================================

export interface DeploymentConfig {
  healthCheckIntervalMs: number;
  healthCheckTimeoutMs: number;
  maxErrorRate: number;
  maxLatencyMs: number;
  autoRollbackOnHealthFailure: boolean;
  enableMetricsCollection: boolean;
  metricsRetentionDays: number;
}

export const defaultDeploymentConfig: DeploymentConfig = {
  healthCheckIntervalMs: 30000, // 30 seconds
  healthCheckTimeoutMs: 5000, // 5 seconds
  maxErrorRate: 5, // 5%
  maxLatencyMs: 10000, // 10 seconds
  autoRollbackOnHealthFailure: true,
  enableMetricsCollection: true,
  metricsRetentionDays: 30
};