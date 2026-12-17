/**
 * Compute Optimization System for Smart Farming Intelligence
 * 
 * This module handles GPU/CPU optimization for ML model inference,
 * including resource allocation, batch processing, and performance monitoring.
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';

// ============================================================================
// COMPUTE OPTIMIZATION INTERFACES
// ============================================================================

export interface ComputeResource {
  resourceId: string;
  resourceType: ComputeResourceType;
  status: ResourceStatus;
  capabilities: ResourceCapabilities;
  utilization: ResourceUtilization;
  allocatedTasks: string[];
  lastHealthCheck: Date;
}

export interface ResourceCapabilities {
  maxConcurrentTasks: number;
  memoryGB: number;
  computeUnits: number;
  supportedModelTypes: string[];
  optimizedOperations: string[];
}

export interface ResourceUtilization {
  cpuUsage: number; // 0-100%
  memoryUsage: number; // 0-100%
  gpuUsage?: number; // 0-100%
  queueLength: number;
  averageTaskTime: number;
  throughput: number; // tasks per second
}

export interface ComputeTask {
  taskId: string;
  taskType: ComputeTaskType;
  modelId: string;
  priority: TaskPriority;
  inputData: any;
  batchSize: number;
  estimatedDuration: number;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  assignedResource?: string;
  status: TaskStatus;
  result?: any;
  error?: string;
}

export interface BatchProcessingConfig {
  maxBatchSize: number;
  batchTimeoutMs: number;
  dynamicBatching: boolean;
  batchingStrategy: BatchingStrategy;
}

export interface OptimizationStrategy {
  strategyName: string;
  resourceAllocation: ResourceAllocationStrategy;
  loadBalancing: LoadBalancingStrategy;
  batchProcessing: BatchProcessingConfig;
  caching: CachingStrategy;
}

export type ComputeResourceType = 'CPU' | 'GPU' | 'TPU' | 'HYBRID';
export type ResourceStatus = 'available' | 'busy' | 'maintenance' | 'error';
export type ComputeTaskType = 'INFERENCE' | 'TRAINING' | 'PREPROCESSING' | 'POSTPROCESSING';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
export type ResourceAllocationStrategy = 'round_robin' | 'least_loaded' | 'capability_based' | 'priority_based';
export type LoadBalancingStrategy = 'weighted' | 'random' | 'sticky_session' | 'adaptive';
export type BatchingStrategy = 'time_based' | 'size_based' | 'adaptive' | 'model_specific';
export type CachingStrategy = 'lru' | 'lfu' | 'ttl' | 'adaptive';

// ============================================================================
// COMPUTE OPTIMIZATION MANAGER
// ============================================================================

export class ComputeOptimizationManager extends EventEmitter {
  private resources: Map<string, ComputeResource> = new Map();
  private taskQueue: ComputeTask[] = [];
  private runningTasks: Map<string, ComputeTask> = new Map();
  private completedTasks: Map<string, ComputeTask> = new Map();
  private config: ComputeOptimizationConfig;
  private optimizationStrategy: OptimizationStrategy;
  private resourceMonitorInterval?: NodeJS.Timeout;
  private taskProcessorInterval?: NodeJS.Timeout;

  constructor(config: ComputeOptimizationConfig) {
    super();
    this.config = config;
    this.optimizationStrategy = this.createDefaultOptimizationStrategy();
    this.initializeComputeManager();
  }

  /**
   * Initialize compute resources and start monitoring
   */
  private async initializeComputeManager(): Promise<void> {
    try {
      console.log('⚡ Initializing Compute Optimization Manager...');
      
      // Detect and register available compute resources
      await this.detectComputeResources();
      
      // Start resource monitoring
      this.startResourceMonitoring();
      
      // Start task processing
      this.startTaskProcessor();
      
      console.log(`✅ Compute Manager initialized with ${this.resources.size} resources`);
      this.emit('initialized');
      
    } catch (error) {
      console.error('❌ Failed to initialize Compute Manager:', error);
      this.emit('error', error);
    }
  }

  /**
   * Submit a compute task for processing
   */
  async submitTask(
    taskType: ComputeTaskType,
    modelId: string,
    inputData: any,
    priority: TaskPriority = 'MEDIUM',
    batchSize: number = 1
  ): Promise<string> {
    const task: ComputeTask = {
      taskId: this.generateTaskId(),
      taskType,
      modelId,
      priority,
      inputData,
      batchSize,
      estimatedDuration: this.estimateTaskDuration(taskType, modelId, batchSize),
      createdAt: new Date(),
      status: 'queued'
    };

    // Add to queue with priority ordering
    this.addTaskToQueue(task);
    
    console.log(`📋 Task submitted: ${task.taskId} (${taskType}, priority: ${priority})`);
    this.emit('taskSubmitted', task);
    
    return task.taskId;
  }

  /**
   * Get task status and result
   */
  getTaskStatus(taskId: string): { status: TaskStatus; result?: any; error?: string } | null {
    // Check running tasks
    const runningTask = this.runningTasks.get(taskId);
    if (runningTask) {
      return { status: runningTask.status };
    }
    
    // Check completed tasks
    const completedTask = this.completedTasks.get(taskId);
    if (completedTask) {
      return { 
        status: completedTask.status, 
        result: completedTask.result, 
        error: completedTask.error 
      };
    }
    
    // Check queued tasks
    const queuedTask = this.taskQueue.find(t => t.taskId === taskId);
    if (queuedTask) {
      return { status: queuedTask.status };
    }
    
    return null;
  }

  /**
   * Cancel a queued or running task
   */
  async cancelTask(taskId: string): Promise<boolean> {
    // Remove from queue if queued
    const queueIndex = this.taskQueue.findIndex(t => t.taskId === taskId);
    if (queueIndex !== -1) {
      const task = this.taskQueue[queueIndex];
      task.status = 'cancelled';
      this.taskQueue.splice(queueIndex, 1);
      this.completedTasks.set(taskId, task);
      
      console.log(`❌ Task cancelled: ${taskId}`);
      this.emit('taskCancelled', task);
      return true;
    }
    
    // Cancel running task
    const runningTask = this.runningTasks.get(taskId);
    if (runningTask) {
      runningTask.status = 'cancelled';
      this.runningTasks.delete(taskId);
      this.completedTasks.set(taskId, runningTask);
      
      // Free up the assigned resource
      if (runningTask.assignedResource) {
        this.freeResource(runningTask.assignedResource, taskId);
      }
      
      console.log(`❌ Running task cancelled: ${taskId}`);
      this.emit('taskCancelled', runningTask);
      return true;
    }
    
    return false;
  }

  /**
   * Get resource utilization statistics
   */
  getResourceUtilization(): Record<string, ResourceUtilization> {
    const utilization: Record<string, ResourceUtilization> = {};
    
    for (const [resourceId, resource] of this.resources) {
      utilization[resourceId] = { ...resource.utilization };
    }
    
    return utilization;
  }

  /**
   * Get queue statistics
   */
  getQueueStatistics(): {
    queueLength: number;
    averageWaitTime: number;
    tasksByPriority: Record<TaskPriority, number>;
    tasksByType: Record<ComputeTaskType, number>;
  } {
    const tasksByPriority: Record<TaskPriority, number> = {
      'LOW': 0, 'MEDIUM': 0, 'HIGH': 0, 'CRITICAL': 0
    };
    
    const tasksByType: Record<ComputeTaskType, number> = {
      'INFERENCE': 0, 'TRAINING': 0, 'PREPROCESSING': 0, 'POSTPROCESSING': 0
    };
    
    for (const task of this.taskQueue) {
      tasksByPriority[task.priority]++;
      tasksByType[task.taskType]++;
    }
    
    const averageWaitTime = this.calculateAverageWaitTime();
    
    return {
      queueLength: this.taskQueue.length,
      averageWaitTime,
      tasksByPriority,
      tasksByType
    };
  }

  /**
   * Update optimization strategy
   */
  updateOptimizationStrategy(strategy: Partial<OptimizationStrategy>): void {
    this.optimizationStrategy = { ...this.optimizationStrategy, ...strategy };
    console.log('🔧 Optimization strategy updated');
    this.emit('strategyUpdated', this.optimizationStrategy);
  }

  /**
   * Add or update a compute resource
   */
  registerResource(resource: ComputeResource): void {
    this.resources.set(resource.resourceId, resource);
    console.log(`🖥️ Resource registered: ${resource.resourceId} (${resource.resourceType})`);
    this.emit('resourceRegistered', resource);
  }

  /**
   * Remove a compute resource
   */
  unregisterResource(resourceId: string): void {
    const resource = this.resources.get(resourceId);
    if (resource) {
      // Cancel all tasks assigned to this resource
      for (const taskId of resource.allocatedTasks) {
        this.cancelTask(taskId);
      }
      
      this.resources.delete(resourceId);
      console.log(`🗑️ Resource unregistered: ${resourceId}`);
      this.emit('resourceUnregistered', resource);
    }
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async detectComputeResources(): Promise<void> {
    // Detect CPU resources
    const cpuResource: ComputeResource = {
      resourceId: 'cpu_primary',
      resourceType: 'CPU',
      status: 'available',
      capabilities: {
        maxConcurrentTasks: this.config.maxConcurrentCpuTasks,
        memoryGB: 8, // Simulated
        computeUnits: 4, // CPU cores
        supportedModelTypes: ['all'],
        optimizedOperations: ['inference', 'preprocessing']
      },
      utilization: {
        cpuUsage: 0,
        memoryUsage: 0,
        queueLength: 0,
        averageTaskTime: 0,
        throughput: 0
      },
      allocatedTasks: [],
      lastHealthCheck: new Date()
    };
    
    this.resources.set(cpuResource.resourceId, cpuResource);
    
    // Detect GPU resources if enabled
    if (this.config.enableGpuAcceleration) {
      const gpuResource: ComputeResource = {
        resourceId: 'gpu_primary',
        resourceType: 'GPU',
        status: 'available',
        capabilities: {
          maxConcurrentTasks: this.config.maxConcurrentGpuTasks,
          memoryGB: 16, // Simulated GPU memory
          computeUnits: 2048, // CUDA cores (simulated)
          supportedModelTypes: ['neural_network', 'deep_learning'],
          optimizedOperations: ['inference', 'training', 'batch_processing']
        },
        utilization: {
          cpuUsage: 0,
          memoryUsage: 0,
          gpuUsage: 0,
          queueLength: 0,
          averageTaskTime: 0,
          throughput: 0
        },
        allocatedTasks: [],
        lastHealthCheck: new Date()
      };
      
      this.resources.set(gpuResource.resourceId, gpuResource);
    }
  }

  private startResourceMonitoring(): void {
    this.resourceMonitorInterval = setInterval(() => {
      this.monitorResources();
    }, this.config.resourceMonitoringIntervalMs);
    this.resourceMonitorInterval.unref?.();
  }

  private startTaskProcessor(): void {
    this.taskProcessorInterval = setInterval(() => {
      this.processTaskQueue();
    }, this.config.taskProcessingIntervalMs);
    this.taskProcessorInterval.unref?.();
  }

  private monitorResources(): void {
    for (const [resourceId, resource] of this.resources) {
      // Simulate resource utilization monitoring
      this.updateResourceUtilization(resource);
      
      // Perform health check
      this.performResourceHealthCheck(resource);
    }
  }

  private updateResourceUtilization(resource: ComputeResource): void {
    const taskLoad = resource.allocatedTasks.length / resource.capabilities.maxConcurrentTasks;

    resource.utilization.cpuUsage = Math.min(100, Number((taskLoad * 80).toFixed(2)));
    resource.utilization.memoryUsage = Math.min(100, Number((taskLoad * 60).toFixed(2)));

    if (resource.resourceType === 'GPU') {
      resource.utilization.gpuUsage = Math.min(100, Number((taskLoad * 90).toFixed(2)));
    }

    resource.utilization.queueLength = this.taskQueue.filter(
      t => this.getPreferredResource(t) === resource.resourceId
    ).length;
  }

  private performResourceHealthCheck(resource: ComputeResource): void {
    const isHealthy = resource.allocatedTasks.length <= resource.capabilities.maxConcurrentTasks;

    if (!isHealthy && resource.status === 'available') {
      resource.status = 'error';
      console.warn(`⚠️ Resource health check failed: ${resource.resourceId}`);
      this.emit('resourceHealthFailed', resource);
      this.reassignTasksFromFailedResource(resource.resourceId);
    } else if (isHealthy && resource.status === 'error') {
      resource.status = 'available';
      console.log(`✅ Resource recovered: ${resource.resourceId}`);
      this.emit('resourceRecovered', resource);
    }

    resource.lastHealthCheck = new Date();
  }

  private processTaskQueue(): void {
    if (this.taskQueue.length === 0) return;
    
    // Sort queue by priority and creation time
    this.taskQueue.sort((a, b) => {
      const priorityOrder = { 'CRITICAL': 4, 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      
      if (priorityDiff !== 0) return priorityDiff;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
    
    // Process tasks that can be assigned to available resources
    const tasksToProcess = [...this.taskQueue];
    
    for (const task of tasksToProcess) {
      const availableResource = this.findAvailableResource(task);
      
      if (availableResource) {
        this.assignTaskToResource(task, availableResource);
        this.executeTask(task);
        
        // Remove from queue
        const queueIndex = this.taskQueue.findIndex(t => t.taskId === task.taskId);
        if (queueIndex !== -1) {
          this.taskQueue.splice(queueIndex, 1);
        }
      }
    }
  }

  private findAvailableResource(task: ComputeTask): ComputeResource | null {
    const availableResources = Array.from(this.resources.values())
      .filter(r => r.status === 'available' && 
                   r.allocatedTasks.length < r.capabilities.maxConcurrentTasks);
    
    if (availableResources.length === 0) return null;
    
    // Apply resource allocation strategy
    switch (this.optimizationStrategy.resourceAllocation) {
      case 'least_loaded':
        return availableResources.reduce((least, current) => 
          current.allocatedTasks.length < least.allocatedTasks.length ? current : least
        );
        
      case 'capability_based':
        return this.findBestCapabilityMatch(task, availableResources);
        
      case 'priority_based':
        return this.findPriorityBasedResource(task, availableResources);
        
      case 'round_robin':
      default:
        return availableResources[0];
    }
  }

  private findBestCapabilityMatch(task: ComputeTask, resources: ComputeResource[]): ComputeResource {
    // Prefer GPU for inference tasks, CPU for preprocessing
    if (task.taskType === 'INFERENCE') {
      const gpuResource = resources.find(r => r.resourceType === 'GPU');
      if (gpuResource) return gpuResource;
    }
    
    return resources[0];
  }

  private findPriorityBasedResource(task: ComputeTask, resources: ComputeResource[]): ComputeResource {
    // For critical tasks, prefer the most powerful resource
    if (task.priority === 'CRITICAL') {
      return resources.reduce((best, current) => 
        current.capabilities.computeUnits > best.capabilities.computeUnits ? current : best
      );
    }
    
    return resources[0];
  }

  private assignTaskToResource(task: ComputeTask, resource: ComputeResource): void {
    task.assignedResource = resource.resourceId;
    task.status = 'running';
    task.startedAt = new Date();
    
    resource.allocatedTasks.push(task.taskId);
    this.runningTasks.set(task.taskId, task);
    
    console.log(`🔄 Task assigned: ${task.taskId} → ${resource.resourceId}`);
    this.emit('taskAssigned', { task, resource });
  }

  private async executeTask(task: ComputeTask): Promise<void> {
    try {
      const executionTime = Math.max(10, task.estimatedDuration);

      const timer = setTimeout(async () => {
        try {
          const result = await this.simulateTaskExecution(task);

          task.status = 'completed';
          task.completedAt = new Date();
          task.result = result;

          if (task.assignedResource) {
            this.freeResource(task.assignedResource, task.taskId);
          }

          this.runningTasks.delete(task.taskId);
          this.completedTasks.set(task.taskId, task);

          console.log(`✅ Task completed: ${task.taskId} (${executionTime.toFixed(0)}ms)`);
          this.emit('taskCompleted', task);
        } catch (error) {
          this.handleTaskError(task, error);
        }
      }, executionTime);
      timer.unref?.();
    } catch (error) {
      this.handleTaskError(task, error);
    }
  }

  private async simulateTaskExecution(task: ComputeTask): Promise<any> {
    const featureCount =
      task.inputData && typeof task.inputData === 'object' && 'features' in task.inputData
        ? Object.keys((task.inputData as { features: Record<string, unknown> }).features ?? {}).length
        : 0;

    switch (task.taskType) {
      case 'INFERENCE':
        return {
          status: 'executed_compute_task',
          featureCount,
          resourceUsed: task.assignedResource || 'cpu_primary'
        };

      case 'PREPROCESSING':
        return {
          processedFeatures: task.batchSize * Math.max(1, featureCount),
          processingTime: Date.now() - (task.startedAt?.getTime() || Date.now())
        };

      case 'TRAINING':
        return {
          modelUpdated: false,
          status: 'offline_training_required'
        };

      default:
        return { status: 'completed' };
    }
  }

  private handleTaskError(task: ComputeTask, error: any): void {
    task.status = 'failed';
    task.completedAt = new Date();
    task.error = error.message || 'Unknown error';
    
    // Free up resource
    if (task.assignedResource) {
      this.freeResource(task.assignedResource, task.taskId);
    }
    
    // Move to completed tasks
    this.runningTasks.delete(task.taskId);
    this.completedTasks.set(task.taskId, task);
    
    console.error(`❌ Task failed: ${task.taskId} - ${task.error}`);
    this.emit('taskFailed', task);
  }

  private freeResource(resourceId: string, taskId: string): void {
    const resource = this.resources.get(resourceId);
    if (resource) {
      const taskIndex = resource.allocatedTasks.indexOf(taskId);
      if (taskIndex !== -1) {
        resource.allocatedTasks.splice(taskIndex, 1);
      }
    }
  }

  private reassignTasksFromFailedResource(resourceId: string): void {
    const failedResource = this.resources.get(resourceId);
    if (!failedResource) return;
    
    // Move running tasks back to queue
    for (const taskId of failedResource.allocatedTasks) {
      const task = this.runningTasks.get(taskId);
      if (task) {
        task.status = 'queued';
        task.assignedResource = undefined;
        task.startedAt = undefined;
        
        this.runningTasks.delete(taskId);
        this.taskQueue.push(task);
        
        console.log(`🔄 Task reassigned to queue: ${taskId}`);
      }
    }
    
    failedResource.allocatedTasks = [];
  }

  private addTaskToQueue(task: ComputeTask): void {
    this.taskQueue.push(task);
  }

  private getPreferredResource(task: ComputeTask): string {
    // Simple heuristic for preferred resource
    if (task.taskType === 'INFERENCE' && this.config.enableGpuAcceleration) {
      return 'gpu_primary';
    }
    return 'cpu_primary';
  }

  private estimateTaskDuration(taskType: ComputeTaskType, modelId: string, batchSize: number): number {
    const baseTime: Record<ComputeTaskType, number> = {
      'INFERENCE': 50,
      'PREPROCESSING': 25,
      'TRAINING': 500,
      'POSTPROCESSING': 15
    };

    return baseTime[taskType] * Math.max(1, batchSize);
  }

  private calculateAverageWaitTime(): number {
    if (this.taskQueue.length === 0) return 0;
    
    const now = Date.now();
    const totalWaitTime = this.taskQueue.reduce((sum, task) => 
      sum + (now - task.createdAt.getTime()), 0
    );
    
    return totalWaitTime / this.taskQueue.length;
  }

  private generateTaskId(): string {
    return `task_${randomUUID()}`;
  }

  private createDefaultOptimizationStrategy(): OptimizationStrategy {
    return {
      strategyName: 'default',
      resourceAllocation: 'least_loaded',
      loadBalancing: 'weighted',
      batchProcessing: {
        maxBatchSize: this.config.maxBatchSize,
        batchTimeoutMs: this.config.batchTimeoutMs,
        dynamicBatching: true,
        batchingStrategy: 'adaptive'
      },
      caching: 'lru'
    };
  }

  /**
   * Cleanup resources and stop monitoring
   */
  destroy(): void {
    if (this.resourceMonitorInterval) {
      clearInterval(this.resourceMonitorInterval);
    }
    
    if (this.taskProcessorInterval) {
      clearInterval(this.taskProcessorInterval);
    }
    
    // Cancel all running tasks
    for (const task of this.runningTasks.values()) {
      this.cancelTask(task.taskId);
    }
    
    console.log('🛑 Compute Optimization Manager destroyed');
  }
}

// ============================================================================
// CONFIGURATION INTERFACE
// ============================================================================

export interface ComputeOptimizationConfig {
  enableGpuAcceleration: boolean;
  maxConcurrentCpuTasks: number;
  maxConcurrentGpuTasks: number;
  maxBatchSize: number;
  batchTimeoutMs: number;
  resourceMonitoringIntervalMs: number;
  taskProcessingIntervalMs: number;
  taskTimeoutMs: number;
  enableTaskPrioritization: boolean;
  enableDynamicResourceAllocation: boolean;
}

export const defaultComputeOptimizationConfig: ComputeOptimizationConfig = {
  enableGpuAcceleration: false,
  maxConcurrentCpuTasks: 4,
  maxConcurrentGpuTasks: 8,
  maxBatchSize: 32,
  batchTimeoutMs: 1000,
  resourceMonitoringIntervalMs: 5000,
  taskProcessingIntervalMs: 1000,
  taskTimeoutMs: 30000,
  enableTaskPrioritization: true,
  enableDynamicResourceAllocation: true
};