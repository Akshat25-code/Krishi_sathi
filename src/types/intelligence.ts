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

export type CalculationMethod = 'ML_MODEL' | 'RULE_BASED' | 'HYBRID' | 'UNAVAILABLE';

export interface ExplainabilityFactor {
    factor: string;
    impact: number | string;
    description: string;
    actionable?: boolean;
}

export interface ExplainabilityMetadata {
    calculationMethod: CalculationMethod;
    inputsUsed: Record<string, unknown>;
    influencingFactors: ExplainabilityFactor[];
    explanation: string;
    limitations: string[];
    missingData: string[];
    evidence?: {
        confidence?: number;
        confidenceBasis?: string;
        sampleCount?: number;
        dataQualityScore?: number;
        modelId?: string;
        modelVersion?: string;
    };
    generatedAt: Date;
}

export interface EngineExecutionStatus {
    status: 'COMPLETED' | 'PARTIAL' | 'UNAVAILABLE_MISSING_DATA' | 'NOT_CONFIGURED' | 'FAILED';
    calculationMethod?: CalculationMethod;
    missingInputs?: string[];
    limitations?: string[];
    error?: string;
}

export interface SoilTestRecord {
    sampleId: string;
    farmId: string;
    sampleDate: Date;
    ph?: number;
    organicMatterPct?: number;
    nitrogenPpm?: number;
    phosphorusPpm?: number;
    potassiumPpm?: number;
    electricalConductivity?: number;
    micronutrients?: Record<string, number>;
    laboratoryName?: string;
    rawResults?: Record<string, unknown>;
}

export interface WeatherObservationRecord {
    observationId: string;
    farmId: string;
    observedAt: Date;
    source: string;
    isForecast: boolean;
    temperatureC?: number;
    tempMinC?: number;
    tempMaxC?: number;
    humidityPct?: number;
    rainfallMm?: number;
    windSpeedKmh?: number;
    solarRadiation?: number;
    evapotranspirationMm?: number;
    rawPayload?: Record<string, unknown>;
}

export interface CropYieldHistoryRecord {
    historyId: string;
    farmId: string;
    cropId?: string;
    cropType: string;
    harvestYear: number;
    harvestDate?: Date;
    actualYieldKg: number;
    areaPlantedAcres?: number;
    yieldPerAcre?: number;
    weatherSummary?: Record<string, unknown>;
    notes?: string;
}

export interface MarketPriceRecord {
    priceId?: string;
    cropType: string;
    region: string;
    mandiName?: string;
    recordedDate: Date;
    pricePerQuintal: number;
    volumeQuintals?: number;
    marketCondition?: string;
    source?: string;
    metadata?: Record<string, unknown>;
}

export interface IntelligenceRunRecord {
    runId: string;
    farmId: string;
    idempotencyKey?: string;
    requestType: string;
    status: 'COMPLETED' | 'PARTIAL' | 'INSUFFICIENT_DATA' | 'FAILED';
    engineStatuses: Record<string, EngineExecutionStatus>;
    missingInputs: string[];
    failedEngines: Array<{ engine: string; error: string }>;
    responsePayload: Record<string, unknown>;
    createdAt: Date;
}

export interface FarmIntelligenceStatusReport {
    farmId: string;
    farmExists: boolean;
    checkedAt: Date;
    dataInventory: {
        cropsCount: number;
        sensorReadingsCount: number;
        iotDevicesCount: number;
        soilTestsCount: number;
        yieldHistoryCount: number;
        weatherObservationsCount: number;
        marketPriceRecordsCount: number;
    };
    engineReadiness: Record<string, EngineExecutionStatus>;
    missingInputs: string[];
    incompleteModules: Array<{
        moduleName: string;
        status: 'NOT_CONFIGURED' | 'INTERFACE_ONLY';
        reason: string;
    }>;
    lastRun?: {
        runId: string;
        status: string;
        createdAt: Date;
    } | null;
}

export interface FarmIntelligence {
    farmId: string;
    runId?: string;
    generatedAt: Date;
    yieldPredictions: YieldForecast[];
    riskAlerts: RiskAlert[];
    optimizationRecommendations: OptimizationRecommendation[];
    collaborativeInsights: CommunityInsight[];
    performanceMetrics: PerformanceMetrics;
    riskAssessment?: RiskAssessment;
    optimizationPlan?: OptimizationPlan;
    growthStagePredictions?: any[];
    fertilizerPlan?: any;
    irrigationPlan?: any;
    marketIntelligence?: any;
    engineStatuses?: Record<string, EngineExecutionStatus>;
    missingInputs?: string[];
    explainability?: ExplainabilityMetadata;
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
    modelUsed?: string;
    explainability?: ExplainabilityMetadata;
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
    engineStatuses?: Record<string, EngineExecutionStatus>;
    explainability?: ExplainabilityMetadata;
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
    explainability?: ExplainabilityMetadata;
    details?: Record<string, unknown>;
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
    explainability?: ExplainabilityMetadata;
    engineName?: string;
    status?: 'COMPLETED' | 'PARTIAL' | 'UNAVAILABLE' | 'FAILED';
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
export interface WeatherData {
    temperatureC?: number;
    tempMinC?: number;
    tempMaxC?: number;
    humidityPct?: number;
    rainfallMm?: number;
    windSpeedKmh?: number;
    solarRadiation?: number;
    evapotranspirationMm?: number;
    observedAt?: Date;
    source?: string;
    forecastDays?: Array<{
        date: Date;
        tempMinC?: number;
        tempMaxC?: number;
        humidityPct?: number;
        rainfallMm?: number;
        windSpeedKmh?: number;
        solarRadiation?: number;
        evapotranspirationMm?: number;
    }>;
}
export interface SoilConditions {
    ph?: number;
    organicMatterPct?: number;
    nitrogenPpm?: number;
    phosphorusPpm?: number;
    potassiumPpm?: number;
    electricalConductivity?: number;
    latestSampleDate?: Date;
    samples?: SoilTestRecord[];
}
export interface ClimateData {
    region?: string;
    season?: string;
}
export interface YieldRecord {
    historyId?: string;
    cropId?: string;
    cropType: string;
    harvestYear: number;
    harvestDate?: Date;
    actualYieldKg: number;
    areaPlantedAcres?: number;
    yieldPerAcre?: number;
    weatherSummary?: Record<string, unknown>;
}
export interface WeatherRecord {
    observedAt: Date;
    temperatureC?: number;
    humidityPct?: number;
    rainfallMm?: number;
    windSpeedKmh?: number;
    source?: string;
}
export interface PracticeRecord { }
export interface PriceData {
    cropType: string;
    region: string;
    mandiName?: string;
    date: Date;
    price: number;
    volume?: number;
    marketCondition?: string;
    source?: string;
}
export interface PriceForecast {
    date?: Date;
    predictedPrice?: number;
    confidence?: number;
}
export interface MarketTrend {
    direction?: string;
    description?: string;
}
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
export interface CropHealthStatus {
    score?: number;
}
export interface RiskLevel { }
export interface ImpactAssessment { }
export interface MitigationStrategy { }
export interface ImmediateThreat {
    threatId?: string;
    threatType?: string;
    severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    description?: string;
    probability?: number;
    timeToImpactHours?: number;
}
export interface PreventiveAction {
    actionId?: string;
    description?: string;
    priority?: number | string;
    estimatedCost?: number;
    timeToCompleteHours?: number;
    requiredResources?: string[];
}
export interface MonitoringRecommendation {
    parameter?: string;
    frequency?: string;
    threshold?: string;
    reason?: string;
}
export interface ImpactEstimate { }
export interface OptimizationGoal {
    goal?: string;
    targetMetric?: string;
    priority?: string;
}
export interface ResourceAllocation {
    allocationId?: string;
    resourceType?: ResourceType;
    currentUsageAmount?: number;
    currentUsageUnit?: string;
    optimizedUsageAmount?: number;
    optimizedUsageUnit?: string;
    expectedSavings?: number;
    confidenceScore?: number;
}
export interface TimingRecommendation {
    activity?: string;
    recommendedDate?: Date | string;
    rationale?: string;
}
export interface ExpectedOutcome {
    metric?: string;
    expectedChange?: string | number;
}
export interface ImplementationSchedule {
    startDate?: Date;
    endDate?: Date;
    steps?: Array<{ phase: string; window: string; action: string }>;
}
export interface ResourceUsage {
    amount?: number;
    unit?: string;
}
export interface AvailableResource { }
export interface CalibrationStatus {
    status?: string;
}
export interface Condition { }
export interface Testimonial { }
export interface ImplementationGuide { }
export interface BenchmarkComparison {
    [key: string]: unknown;
}