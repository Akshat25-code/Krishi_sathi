// Smart Farming Intelligence - Core Type Definitions

// ============================================================================
// CORE INTELLIGENCE INTERFACES
// ============================================================================

export interface IntelligenceOrchestrator {
    generateFarmIntelligence(farmId: string, context: FarmContext): Promise<FarmIntelligence>;
    processRealTimeData(sensorData: SensorReading[]): Promise<void>;
    triggerPredictiveAnalysis(farmId: string, analysisType: AnalysisType): Promise<PredictionResult>;
    assessRisks(farmId: string, timeHorizon: number): Promise<RiskAssessment>;
    optimizeResources(farmId: string, constraints: ResourceConstraints): Promise<OptimizationPlan>;
}

export interface FarmIntelligence {
    farmId: string;
    generatedAt: Date;
    yieldPredictions: YieldForecast[];
    riskAlerts: RiskAlert[];
    optimizationRecommendations: OptimizationRecommendation[];
    collaborativeInsights: CommunityInsight[];
    performanceMetrics: PerformanceMetrics;
}

// ============================================================================
// FARM CONTEXT AND DATA MODELS
// ============================================================================

export interface FarmContext {
    farmProfile: FarmProfile;
    currentCrops: CropData[];
    environmentalData: EnvironmentalData;
    historicalData: HistoricalFarmData;
    iotSensorData: SensorReading[];
    marketContext: MarketContext;
}

export interface FarmProfile {
    farmId: string;
    farmerId: string;
    location: GeoLocation;
    farmSize: number; // in acres
    soilType: SoilType;
    irrigationType: IrrigationType;
    technologyLevel: TechnologyLevel;
    preferredLanguage: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CropData {
    cropId: string;
    farmId?: string;
    cropType: CropType;
    variety: string;
    plantingDate: Date;
    expectedHarvestDate: Date;
    currentGrowthStage: GrowthStage;
    areaPlanted: number; // in acres
    targetYield: number;
    currentHealth: CropHealthStatus;
}

// ============================================================================
// PREDICTIVE ANALYTICS MODELS
// ============================================================================

export interface YieldForecast {
    cropId: string;
    forecastDate: Date;
    predictedYield: number;
    confidenceLevel: number; // 0-1
    influencingFactors: InfluenceFactor[];
    scenarioAnalysis: YieldScenario[];
    recommendations: YieldOptimizationRecommendation[];
}

export interface InfluenceFactor {
    factor: string;
    impact: number; // -1 to 1
    description: string;
    actionable: boolean;
}

export interface YieldScenario {
    scenario: 'BEST_CASE' | 'MOST_LIKELY' | 'WORST_CASE';
    predictedYield: number;
    probability: number;
    conditions: string[];
}

export interface YieldOptimizationRecommendation {
    action: string;
    expectedImpact: number;
    costBenefit: CostBenefitAnalysis;
    urgency: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    implementationSteps: ActionStep[];
}

// ============================================================================
// RISK ASSESSMENT MODELS
// ============================================================================

export interface RiskAssessment {
    farmId: string;
    assessmentDate: Date;
    overallRiskScore: number; // 0-100
    riskCategories: RiskCategory[];
    immediateThreats: ImmediateThreat[];
    preventiveActions: PreventiveAction[];
    monitoringRecommendations: MonitoringRecommendation[];
}

export interface RiskAlert {
    alertId: string;
    riskType: RiskType;
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    probability: number; // 0-1
    timeToImpact: number; // hours
    preventiveActions: PreventiveAction[];
    estimatedImpact: ImpactEstimate;
    createdAt: Date;
}

export interface RiskCategory {
    category: 'WEATHER' | 'DISEASE' | 'PEST' | 'MARKET' | 'OPERATIONAL';
    riskLevel: RiskLevel;
    probability: number;
    potentialImpact: ImpactAssessment;
    mitigationStrategies: MitigationStrategy[];
}

// ============================================================================
// OPTIMIZATION MODELS
// ============================================================================

export interface OptimizationPlan {
    farmId: string;
    planDate: Date;
    optimizationGoals: OptimizationGoal[];
    resourceAllocations: ResourceAllocation[];
    timingRecommendations: TimingRecommendation[];
    expectedOutcomes: ExpectedOutcome[];
    implementationSchedule: ImplementationSchedule;
}

export interface OptimizationRecommendation {
    recommendationId: string;
    resourceType: ResourceType;
    currentUsage: ResourceUsage;
    optimizedUsage: ResourceUsage;
    expectedSavings: number;
    implementationSteps: ActionStep[];
    riskFactors: string[];
    priority: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ResourceConstraints {
    budget: number;
    timeframe: DateRange;
    availableResources: AvailableResource[];
    restrictions: string[];
}

// ============================================================================
// IOT AND SENSOR MODELS
// ============================================================================

export interface SensorReading {
    sensorId: string;
    farmId?: string;
    sensorType: SensorType;
    location: GeoLocation;
    timestamp: Date;
    readings: SensorData;
    qualityScore: number; // 0-1
    calibrationStatus: CalibrationStatus;
}

export interface SensorData {
    temperature?: number;
    humidity?: number;
    soilMoisture?: number;
    soilPH?: number;
    lightIntensity?: number;
    windSpeed?: number;
    rainfall?: number;
    [key: string]: number | undefined;
}

// ============================================================================
// COLLABORATIVE INTELLIGENCE MODELS
// ============================================================================

export interface CommunityInsight {
    insightId: string;
    practiceType: PracticeType;
    successRate: number;
    averageImprovement: number;
    applicableConditions: Condition[];
    farmerTestimonials: Testimonial[];
    implementationGuide: ImplementationGuide;
    region: string;
    cropType: CropType;
}

export interface PerformanceMetrics {
    farmId: string;
    period: DateRange;
    yieldEfficiency: number;
    costEfficiency: number;
    resourceUtilization: number;
    sustainabilityScore: number;
    totalYieldKg?: number;
    totalCost?: number;
    totalRevenue?: number;
    benchmarkComparison: BenchmarkComparison;
}

// ============================================================================
// SUPPORTING TYPES AND ENUMS
// ============================================================================

export type AnalysisType =
    | 'YIELD_PREDICTION'
    | 'RISK_ASSESSMENT'
    | 'RESOURCE_OPTIMIZATION'
    | 'GROWTH_FORECAST'
    | 'MARKET_ANALYSIS';

export type RiskType =
    | 'WEATHER_RISK'
    | 'DISEASE_RISK'
    | 'PEST_RISK'
    | 'MARKET_RISK'
    | 'OPERATIONAL_RISK';

export type ResourceType =
    | 'WATER'
    | 'FERTILIZER'
    | 'PESTICIDE'
    | 'SEEDS'
    | 'LABOR'
    | 'EQUIPMENT';

export type CropType =
    | 'WHEAT'
    | 'RICE'
    | 'COTTON'
    | 'SUGARCANE'
    | 'MAIZE'
    | 'SOYBEAN'
    | 'TOMATO'
    | 'POTATO'
    | 'ONION';

export type GrowthStage =
    | 'GERMINATION'
    | 'SEEDLING'
    | 'VEGETATIVE'
    | 'FLOWERING'
    | 'FRUITING'
    | 'MATURITY'
    | 'HARVEST_READY';

export type SensorType =
    | 'SOIL_MOISTURE'
    | 'TEMPERATURE'
    | 'HUMIDITY'
    | 'PH_SENSOR'
    | 'LIGHT_SENSOR'
    | 'WEATHER_STATION';

export type PracticeType =
    | 'IRRIGATION'
    | 'FERTILIZATION'
    | 'PEST_CONTROL'
    | 'CROP_ROTATION'
    | 'SOIL_MANAGEMENT';

// ============================================================================
// UTILITY INTERFACES
// ============================================================================

export interface GeoLocation {
    latitude: number;
    longitude: number;
    altitude?: number;
    accuracy?: number;
}

export interface DateRange {
    startDate: Date;
    endDate: Date;
}

export interface ActionStep {
    stepNumber: number;
    description: string;
    estimatedTime: number; // minutes
    requiredResources: string[];
    cost?: number;
}

export interface CostBenefitAnalysis {
    totalCost: number;
    expectedBenefit: number;
    roi: number; // Return on Investment
    paybackPeriod: number; // days
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface PredictionResult {
    predictionId: string;
    analysisType: AnalysisType;
    result: any;
    confidence: number;
    generatedAt: Date;
    validUntil: Date;
}

export interface FeatureVector {
    features: Record<string, number>;
    metadata?: Record<string, any>;
}

// ============================================================================
// PLACEHOLDER INTERFACES (TO BE EXPANDED)
// ============================================================================

export interface EnvironmentalData {
    weather: WeatherData;
    soilConditions: SoilConditions;
    climateData: ClimateData;
}

export interface HistoricalFarmData {
    previousYields: YieldRecord[];
    weatherHistory: WeatherRecord[];
    practiceHistory: PracticeRecord[];
}

export interface MarketContext {
    currentPrices: PriceData[];
    priceForecasts: PriceForecast[];
    marketTrends: MarketTrend[];
}

// These will be expanded in subsequent tasks
export interface WeatherData { }
export interface SoilConditions { }
export interface ClimateData { }
export interface YieldRecord { }
export interface WeatherRecord { }
export interface PracticeRecord { }
export interface PriceData { }
export interface PriceForecast { }
export interface MarketTrend { }
export type JsonFieldValue =
  | Record<string, unknown>
  | unknown[]
  | string
  | number
  | boolean
  | null;

export type SoilType = JsonFieldValue;
export type IrrigationType = JsonFieldValue;
export type TechnologyLevel = JsonFieldValue;
export interface CropHealthStatus { }
export interface RiskLevel { }
export interface ImpactAssessment { }
export interface MitigationStrategy { }
export interface ImmediateThreat { }
export interface PreventiveAction { }
export interface MonitoringRecommendation { }
export interface ImpactEstimate { }
export interface OptimizationGoal { }
export interface ResourceAllocation { }
export interface TimingRecommendation { }
export interface ExpectedOutcome { }
export interface ImplementationSchedule { }
export interface ResourceUsage { }
export interface AvailableResource { }
export interface CalibrationStatus { }
export interface Condition { }
export interface Testimonial { }
export interface ImplementationGuide { }
export interface BenchmarkComparison { }