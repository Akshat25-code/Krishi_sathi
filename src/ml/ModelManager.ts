/**
 * AI/ML Model Manager for Smart Farming Intelligence
 * 
 * This module manages machine learning models for agricultural predictions,
 * including model loading, versioning, deployment, and inference.
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { FeatureVector } from '../types/intelligence';
export type { FeatureVector };

// ============================================================================
// MODEL INTERFACES AND TYPES
// ============================================================================

export interface MLModel {
    modelId: string;
    modelName: string;
    version: string;
    modelType: ModelType;
    accuracy: number;
    trainingDate: Date;
    isActive: boolean;
    metadata: ModelMetadata;
}

export interface ModelMetadata {
    description: string;
    inputFeatures: string[];
    outputFormat: string;
    trainingDataSize: number;
    validationAccuracy: number;
    testAccuracy: number;
    hyperparameters: Record<string, any>;
    performanceMetrics: PerformanceMetrics;
}

export interface PerformanceMetrics {
    mse?: number; // Mean Squared Error
    mae?: number; // Mean Absolute Error
    r2Score?: number; // R-squared
    precision?: number;
    recall?: number;
    f1Score?: number;
    auc?: number; // Area Under Curve
}

export interface ModelPrediction {
    predictionId: string;
    modelId: string;
    input: any;
    output: any;
    confidence: number;
    timestamp: Date;
    processingTimeMs: number;
}

export type ModelType =
    | 'YIELD_PREDICTION'
    | 'GROWTH_STAGE_PREDICTION'
    | 'DISEASE_DETECTION'
    | 'PEST_PREDICTION'
    | 'WEATHER_FORECAST'
    | 'MARKET_PREDICTION'
    | 'RESOURCE_OPTIMIZATION'
    | 'SOIL_ANALYSIS';

// ============================================================================
// MODEL MANAGER CLASS
// ============================================================================

export class ModelManager extends EventEmitter {
    private models: Map<string, MLModel> = new Map();
    private loadedModels: Map<string, any> = new Map(); // Actual model instances
    private modelCache: Map<string, ModelPrediction[]> = new Map();
    private config: ModelManagerConfig;
    private monitoringInterval?: NodeJS.Timeout;

    constructor(config: ModelManagerConfig) {
        super();
        this.config = config;
        this.initializeModelManager();
    }

    /**
     * Initialize the model manager
     */
    private async initializeModelManager(): Promise<void> {
        try {
            console.log('🧠 Initializing ML Model Manager...');

            // Load model registry
            await this.loadModelRegistry();

            // Load active models
            await this.loadActiveModels();

            // Start model monitoring
            this.startModelMonitoring();

            console.log(`✅ Model Manager initialized with ${this.models.size} models`);
            this.emit('initialized');

        } catch (error) {
            console.error('❌ Failed to initialize Model Manager:', error);
            this.emit('error', error);
        }
    }

    /**
     * Register a new model
     */
    async registerModel(model: MLModel): Promise<void> {
        try {
            // Validate model
            this.validateModel(model);

            // Store model metadata
            this.models.set(model.modelId, model);

            // Load model if active
            if (model.isActive) {
                await this.loadModel(model.modelId);
            }

            console.log(`✅ Model registered: ${model.modelName} v${model.version}`);
            this.emit('modelRegistered', model);

        } catch (error) {
            console.error(`❌ Failed to register model ${model.modelName}:`, error);
            throw error;
        }
    }

    /**
     * Load a model for inference
     */
    async loadModel(modelId: string): Promise<void> {
        try {
            const model = this.models.get(modelId);
            if (!model) {
                throw new Error(`Model not found: ${modelId}`);
            }

            if (this.loadedModels.has(modelId)) {
                console.log(`Model already loaded: ${model.modelName}`);
                return;
            }

            console.log(`🔄 Loading model: ${model.modelName} v${model.version}`);

            // Create mock model instance (in production, this would load actual ML models)
            const modelInstance = this.createModelInstance(model);

            this.loadedModels.set(modelId, modelInstance);

            console.log(`✅ Model loaded successfully: ${model.modelName}`);
            this.emit('modelLoaded', model);

        } catch (error) {
            console.error(`❌ Failed to load model ${modelId}:`, error);
            throw error;
        }
    }

    /**
     * Unload a model from memory
     */
    async unloadModel(modelId: string): Promise<void> {
        try {
            const model = this.models.get(modelId);
            if (!model) {
                throw new Error(`Model not found: ${modelId}`);
            }

            if (!this.loadedModels.has(modelId)) {
                console.log(`Model not loaded: ${model.modelName}`);
                return;
            }

            // Cleanup model instance
            this.loadedModels.delete(modelId);

            console.log(`✅ Model unloaded: ${model.modelName}`);
            this.emit('modelUnloaded', model);

        } catch (error) {
            console.error(`❌ Failed to unload model ${modelId}:`, error);
            throw error;
        }
    }

    /**
     * Make a prediction using a specific model
     */
    async predict(modelId: string, input: FeatureVector): Promise<ModelPrediction> {
        const startTime = Date.now();

        try {
            const model = this.models.get(modelId);
            if (!model) {
                throw new Error(`Model not found: ${modelId}`);
            }

            const modelInstance = this.loadedModels.get(modelId);
            if (!modelInstance) {
                // Auto-load model if not loaded
                await this.loadModel(modelId);
            }

            // Validate input features
            this.validateInput(model, input);

            // Make prediction
            const output = await this.runInference(modelId, input);

            const prediction: ModelPrediction = {
                predictionId: this.generatePredictionId(),
                modelId,
                input: input.features,
                output,
                confidence: this.calculateConfidence(model, output),
                timestamp: new Date(),
                processingTimeMs: Date.now() - startTime
            };

            // Cache prediction
            this.cachePrediction(prediction);

            console.log(`✅ Prediction completed: ${model.modelName} (${prediction.processingTimeMs}ms)`);
            this.emit('predictionMade', prediction);

            return prediction;

        } catch (error) {
            console.error(`❌ Prediction failed for model ${modelId}:`, error);
            throw error;
        }
    }

    /**
     * Batch prediction for multiple inputs
     */
    async batchPredict(modelId: string, inputs: FeatureVector[]): Promise<ModelPrediction[]> {
        try {
            console.log(`🔄 Running batch prediction: ${inputs.length} inputs`);

            const predictions = await Promise.all(
                inputs.map(input => this.predict(modelId, input))
            );

            console.log(`✅ Batch prediction completed: ${predictions.length} predictions`);
            return predictions;

        } catch (error) {
            console.error(`❌ Batch prediction failed:`, error);
            throw error;
        }
    }

    /**
     * Get model information
     */
    getModel(modelId: string): MLModel | undefined {
        return this.models.get(modelId);
    }

    /**
     * Get all models of a specific type
     */
    getModelsByType(modelType: ModelType): MLModel[] {
        return Array.from(this.models.values()).filter(model => model.modelType === modelType);
    }

    /**
     * Get active models
     */
    getActiveModels(): MLModel[] {
        return Array.from(this.models.values()).filter(model => model.isActive);
    }

    /**
     * Get model performance metrics
     */
    getModelMetrics(modelId: string): PerformanceMetrics | undefined {
        const model = this.models.get(modelId);
        return model?.metadata.performanceMetrics;
    }

    /**
     * Update model status
     */
    async updateModelStatus(modelId: string, isActive: boolean): Promise<void> {
        const model = this.models.get(modelId);
        if (!model) {
            throw new Error(`Model not found: ${modelId}`);
        }

        model.isActive = isActive;

        if (isActive) {
            await this.loadModel(modelId);
        } else {
            await this.unloadModel(modelId);
        }

        console.log(`✅ Model status updated: ${model.modelName} - ${isActive ? 'Active' : 'Inactive'}`);
        this.emit('modelStatusChanged', model);
    }

    // ============================================================================
    // PRIVATE HELPER METHODS
    // ============================================================================

    private async loadModelRegistry(): Promise<void> {
        // In production, this would load from database or model registry
        const defaultModels: MLModel[] = [
            {
                modelId: 'yield_predictor_v1',
                modelName: 'Crop Yield Predictor',
                version: '1.0.0',
                modelType: 'YIELD_PREDICTION',
                accuracy: 0.85,
                trainingDate: new Date('2024-01-01'),
                isActive: true,
                metadata: {
                    description: 'Predicts crop yield using environmental, crop, and historical factors',
                    inputFeatures: [],
                    outputFormat: 'predicted_yield_kg',
                    trainingDataSize: 10000,
                    validationAccuracy: 0.87,
                    testAccuracy: 0.85,
                    hyperparameters: { learning_rate: 0.001, epochs: 100 },
                    performanceMetrics: { mse: 0.15, mae: 0.12, r2Score: 0.85 }
                }
            },
            {
                modelId: 'growth_stage_predictor_v1',
                modelName: 'Growth Stage Predictor',
                version: '1.0.0',
                modelType: 'GROWTH_STAGE_PREDICTION',
                accuracy: 0.82,
                trainingDate: new Date('2024-01-01'),
                isActive: true,
                metadata: {
                    description: 'Predicts crop growth stage transitions',
                    inputFeatures: [],
                    outputFormat: 'growth_stage_probability',
                    trainingDataSize: 8000,
                    validationAccuracy: 0.84,
                    testAccuracy: 0.82,
                    hyperparameters: { learning_rate: 0.002, epochs: 80 },
                    performanceMetrics: { precision: 0.83, recall: 0.81, f1Score: 0.82 }
                }
            },
            {
                modelId: 'disease_detector_v1',
                modelName: 'Crop Disease Detector',
                version: '1.0.0',
                modelType: 'DISEASE_DETECTION',
                accuracy: 0.88,
                trainingDate: new Date('2024-01-01'),
                isActive: true,
                metadata: {
                    description: 'Assesses environmental disease risk preconditions',
                    inputFeatures: [],
                    outputFormat: 'disease_probability',
                    trainingDataSize: 12000,
                    validationAccuracy: 0.89,
                    testAccuracy: 0.88,
                    hyperparameters: { learning_rate: 0.001, epochs: 120 },
                    performanceMetrics: { precision: 0.89, recall: 0.87, f1Score: 0.88, auc: 0.92 }
                }
            },
            {
                modelId: 'resource_optimizer_v1',
                modelName: 'Resource Optimization Model',
                version: '1.0.0',
                modelType: 'RESOURCE_OPTIMIZATION',
                accuracy: 0.84,
                trainingDate: new Date('2024-01-01'),
                isActive: true,
                metadata: {
                    description: 'Optimizes water, fertilizer, and farm input allocations',
                    inputFeatures: [],
                    outputFormat: 'optimization_score',
                    trainingDataSize: 9000,
                    validationAccuracy: 0.85,
                    testAccuracy: 0.84,
                    hyperparameters: { learning_rate: 0.001, epochs: 100 },
                    performanceMetrics: { mse: 0.14, mae: 0.11, r2Score: 0.84 }
                }
            },
            {
                modelId: 'market_predictor_v1',
                modelName: 'Market Price Forecaster Model',
                version: '1.0.0',
                modelType: 'MARKET_PREDICTION',
                accuracy: 0.81,
                trainingDate: new Date('2024-01-01'),
                isActive: true,
                metadata: {
                    description: 'Forecasts agricultural commodity price trends and volatility',
                    inputFeatures: [],
                    outputFormat: 'price_trend_score',
                    trainingDataSize: 10000,
                    validationAccuracy: 0.82,
                    testAccuracy: 0.81,
                    hyperparameters: { learning_rate: 0.001, epochs: 100 },
                    performanceMetrics: { mse: 0.18, mae: 0.14, r2Score: 0.81 }
                }
            }
        ];

        for (const model of defaultModels) {
            this.models.set(model.modelId, model);
        }
    }

    private async loadActiveModels(): Promise<void> {
        const activeModels = this.getActiveModels();

        for (const model of activeModels) {
            try {
                await this.loadModel(model.modelId);
            } catch (error) {
                console.warn(`⚠️ Failed to load model ${model.modelName}:`, error);
            }
        }
    }

    private createModelInstance(model: MLModel): any {
        return {
            modelId: model.modelId,
            modelType: model.modelType,
            predict: (input: FeatureVector) => this.computeDeterministicModelOutput(model, input),
            getMetadata: () => model.metadata
        };
    }

    private async runInference(modelId: string, input: FeatureVector): Promise<any> {
        const modelInstance = this.loadedModels.get(modelId);
        const model = this.models.get(modelId);

        if (!modelInstance || !model) {
            throw new Error(`Model not available: ${modelId}`);
        }

        return this.computeDeterministicModelOutput(model, input);
    }

    private computeDeterministicModelOutput(model: MLModel, input: FeatureVector): any {
        const f = input.features ?? {};
        const cropBaselineYieldPerAcre: Record<number, number> = {
            1: 1800, // WHEAT
            2: 2200, // RICE
            3: 900,  // COTTON
            4: 30000,// SUGARCANE
            5: 2400, // MAIZE
            6: 1100, // SOYBEAN
            7: 12000,// TOMATO
            8: 9500, // POTATO
            9: 8000, // ONION
        };

        switch (model.modelType) {
            case 'YIELD_PREDICTION': {
                const area = f.area_planted ?? f.farm_size ?? 1;
                const cropCode = Math.round(f.crop_type ?? f.crop_type_encoded ?? 1);
                const historicalMean = f.historical_yield_mean;
                const targetYield = f.target_yield;
                const baseline =
                    typeof historicalMean === 'number' && historicalMean > 0
                        ? historicalMean
                        : typeof targetYield === 'number' && targetYield > 0
                            ? targetYield
                            : area * (cropBaselineYieldPerAcre[cropCode] ?? 1800);

                let multiplier = 1.0;
                const usedFactors: string[] = [];

                const moisture = f.soil_moisture_mean ?? f.soil_moisture;
                if (moisture !== undefined) {
                    usedFactors.push('soil_moisture');
                    if (moisture < 25) multiplier -= 0.14;
                    else if (moisture < 35) multiplier -= 0.06;
                    else if (moisture <= 65) multiplier += 0.04;
                    else multiplier -= 0.08;
                }

                const temp = f.temperature ?? f.temperature_mean ?? f.weather_temperature;
                if (temp !== undefined) {
                    usedFactors.push('temperature');
                    if (temp >= 18 && temp <= 30) multiplier += 0.03;
                    else if (temp > 38 || temp < 10) multiplier -= 0.12;
                    else multiplier -= 0.04;
                }

                if (f.soil_ph !== undefined) {
                    usedFactors.push('soil_ph');
                    if (f.soil_ph >= 6.0 && f.soil_ph <= 7.5) multiplier += 0.03;
                    else if (f.soil_ph < 5.2 || f.soil_ph > 8.4) multiplier -= 0.08;
                }

                if (historicalMean !== undefined) {
                    usedFactors.push('historical_yield');
                }

                const predictedYield = Math.max(0, Math.round(baseline * multiplier));
                const confidence = this.calculateConfidence(model, { usedFactorCount: usedFactors.length });
                return {
                    predictedYield,
                    confidence,
                    factors: usedFactors.length > 0 ? usedFactors : ['crop_baseline'],
                    isEmpiricalBaseline: true
                };
            }

            case 'GROWTH_STAGE_PREDICTION': {
                const stages = ['GERMINATION', 'SEEDLING', 'VEGETATIVE', 'FLOWERING', 'FRUITING', 'MATURITY', 'HARVEST_READY'];
                const daysSincePlanting = Math.max(0, f.days_since_planting ?? 0);
                const stageIdx = Math.min(
                    stages.length - 1,
                    Math.max(0, Math.round((f.growth_stage_encoded ?? 1) - 1))
                );
                const temp = f.temperature ?? f.temperature_mean ?? f.weather_temperature;
                const gddRate = temp !== undefined ? Math.max(0.5, Math.min(1.5, temp / 24)) : 1.0;
                const estimatedDaysToNext = Math.max(3, Math.round(14 / gddRate));
                const daysPerStage = Math.max(7, Math.round(daysSincePlanting / Math.max(1, stageIdx + 1)));

                return {
                    currentStage: stages[stageIdx],
                    nextStage: stages[Math.min(stages.length - 1, stageIdx + 1)],
                    nextStageDate: new Date(Date.now() + estimatedDaysToNext * 24 * 60 * 60 * 1000),
                    progressPercentage: Math.min(100, Math.round(((stageIdx + 1) / stages.length) * 100)),
                    confidence: this.calculateConfidence(model, {
                        usedFactorCount: (temp !== undefined ? 2 : 1)
                    }),
                    estimatedDaysPerStage: daysPerStage,
                    isEmpiricalBaseline: true
                };
            }

            case 'DISEASE_DETECTION': {
                const humidity = f.humidity ?? f.humidity_mean ?? f.weather_humidity;
                const temp = f.temperature ?? f.temperature_mean ?? f.weather_temperature;
                if (humidity === undefined && temp === undefined) {
                    return {
                        diseaseRisk: null,
                        diseaseType: 'unavailable',
                        status: 'INSUFFICIENT_DATA',
                        confidence: 0,
                        recommendations: []
                    };
                }

                let diseaseRisk = 0.15;
                if (humidity !== undefined && humidity >= 80) diseaseRisk += 0.35;
                else if (humidity !== undefined && humidity >= 65) diseaseRisk += 0.15;
                if (temp !== undefined && temp >= 20 && temp <= 32 && humidity !== undefined && humidity >= 75) {
                    diseaseRisk += 0.2;
                }
                const clampedRisk = Math.max(0, Math.min(1, Number(diseaseRisk.toFixed(2))));

                return {
                    diseaseRisk: clampedRisk,
                    diseaseType: clampedRisk >= 0.6 ? 'fungal_blight_precondition' : 'none',
                    confidence: this.calculateConfidence(model, {
                        usedFactorCount: (humidity !== undefined ? 1 : 0) + (temp !== undefined ? 1 : 0)
                    }),
                    recommendations:
                        clampedRisk >= 0.5
                            ? ['monitor_humidity', 'inspect_foliage_for_fungal_spots']
                            : ['maintain_standard_field_scouting'],
                    isEmpiricalBaseline: true
                };
            }

            default: {
                const featureCount = Object.keys(f).length;
                const score = Math.max(0.1, Math.min(0.95, Number((0.4 + Math.min(featureCount, 20) * 0.02).toFixed(2))));
                return {
                    prediction: score,
                    confidence: this.calculateConfidence(model, { usedFactorCount: Math.min(featureCount, 4) }),
                    isEmpiricalBaseline: true
                };
            }
        }
    }

    private validateModel(model: MLModel): void {
        if (!model.modelId || !model.modelName || !model.version) {
            throw new Error('Model must have id, name, and version');
        }

        if (model.accuracy < 0 || model.accuracy > 1) {
            throw new Error('Model accuracy must be between 0 and 1');
        }
    }

    private validateInput(model: MLModel, input: FeatureVector): void {
        const requiredFeatures = model.metadata.inputFeatures;
        const providedFeatures = Object.keys(input.features ?? {});

        for (const feature of requiredFeatures) {
            if (!providedFeatures.includes(feature)) {
                throw new Error(`Missing required feature: ${feature}`);
            }
        }

        for (const [key, value] of Object.entries(input.features ?? {})) {
            if (typeof value !== 'number' || !Number.isFinite(value)) {
                throw new Error(`Invalid numeric value for feature "${key}"`);
            }
        }
    }

    private calculateConfidence(model: MLModel, output: any): number {
        const factorCount = typeof output?.usedFactorCount === 'number' ? output.usedFactorCount : 1;
        const completenessRatio = Math.max(0.45, Math.min(1.0, 0.55 + factorCount * 0.1));
        return Number(Math.max(0.1, Math.min(0.98, model.accuracy * completenessRatio)).toFixed(2));
    }

    private cachePrediction(prediction: ModelPrediction): void {
        const modelCache = this.modelCache.get(prediction.modelId) || [];
        modelCache.push(prediction);

        // Keep only last 100 predictions per model
        if (modelCache.length > 100) {
            modelCache.shift();
        }

        this.modelCache.set(prediction.modelId, modelCache);
    }

    private generatePredictionId(): string {
        return `pred_${randomUUID()}`;
    }

    private startModelMonitoring(): void {
        // Monitor model performance and health
        this.monitoringInterval = setInterval(() => {
            this.monitorModelHealth();
        }, this.config.monitoringIntervalMs);
        this.monitoringInterval.unref?.();
    }

    destroy(): void {
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
            this.monitoringInterval = undefined;
        }
    }

    private monitorModelHealth(): void {
        for (const [modelId, model] of this.models) {
            if (model.isActive && this.loadedModels.has(modelId)) {
                // Check model health metrics
                const predictions = this.modelCache.get(modelId) || [];
                const recentPredictions = predictions.filter(
                    p => Date.now() - p.timestamp.getTime() < 60000 // Last minute
                );

                if (recentPredictions.length > 0) {
                    const avgProcessingTime = recentPredictions.reduce(
                        (sum, p) => sum + p.processingTimeMs, 0
                    ) / recentPredictions.length;

                    if (avgProcessingTime > this.config.maxProcessingTimeMs) {
                        console.warn(`⚠️ Model ${model.modelName} processing time high: ${avgProcessingTime}ms`);
                        this.emit('modelPerformanceWarning', { modelId, avgProcessingTime });
                    }
                }
            }
        }
    }
}

// ============================================================================
// CONFIGURATION INTERFACE
// ============================================================================

export interface ModelManagerConfig {
    modelStoragePath: string;
    maxConcurrentPredictions: number;
    maxProcessingTimeMs: number;
    monitoringIntervalMs: number;
    enableGpuAcceleration: boolean;
    cacheSize: number;
}

export const defaultModelManagerConfig: ModelManagerConfig = {
    modelStoragePath: './models',
    maxConcurrentPredictions: 10,
    maxProcessingTimeMs: 5000,
    monitoringIntervalMs: 60000, // 1 minute
    enableGpuAcceleration: false,
    cacheSize: 1000
};