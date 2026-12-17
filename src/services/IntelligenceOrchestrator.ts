import { randomUUID } from 'crypto';
import {
  IntelligenceOrchestrator as IIntelligenceOrchestrator,
  FarmIntelligence,
  FarmContext,
  SensorReading,
  AnalysisType,
  PredictionResult,
  RiskAssessment,
  RiskAlert,
  RiskCategory,
  ImmediateThreat,
  PreventiveAction,
  MonitoringRecommendation,
  ResourceConstraints,
  OptimizationPlan,
  OptimizationRecommendation,
  ResourceAllocation,
  YieldForecast,
  CommunityInsight,
  PerformanceMetrics,
  EngineExecutionStatus,
  ExplainabilityMetadata,
  FarmIntelligenceStatusReport,
  IntelligenceRunRecord,
  CropType,
  SoilConditions,
  WeatherData,
} from '../types/intelligence';
import { MLInfrastructureManager, defaultMLInfrastructureConfig } from '../ml/MLInfrastructure';
import { IntelligenceRepository } from '../repositories/IntelligenceRepository';
import { YieldPredictor, YieldPredictorConfig } from './YieldPredictor';
import { GrowthStagePredictor, defaultGrowthStagePredictorConfig } from './GrowthStagePredictor';
import {
  FertilizerOptimizer,
  defaultFertilizerOptimizerConfig,
  FertilizerOptimizationPlan,
} from './FertilizerOptimizer';
import {
  SmartIrrigationOptimizer,
  defaultSmartIrrigationOptimizerConfig,
  IrrigationOptimizationPlan,
} from './SmartIrrigationOptimizer';
import { InputCostOptimizer } from './InputCostOptimizerCore';
import { MarketForecaster, MarketForecasterConfig, MarketForecast } from './MarketForecaster';
import {
  MarketRiskAssessor,
  MarketRiskAssessorConfig,
  MarketRiskAssessment,
  defaultMarketRiskAssessorConfig,
} from './MarketRiskAssessor';
import { WeatherRiskService, defaultWeatherRiskAnalyzerConfig } from './WeatherRiskAnalyzer';
import { PestDiseaseScreeningAdapter } from './PestDiseaseScreeningAdapter';

export interface OrchestratorDependencies {
  repository?: IntelligenceRepository;
  mlInfrastructure?: MLInfrastructureManager;
  yieldPredictor?: YieldPredictor;
  growthStagePredictor?: GrowthStagePredictor;
  fertilizerOptimizer?: FertilizerOptimizer;
  smartIrrigationOptimizer?: SmartIrrigationOptimizer;
  inputCostOptimizer?: InputCostOptimizer;
  marketForecaster?: MarketForecaster;
  marketRiskAssessor?: MarketRiskAssessor;
  weatherRiskService?: WeatherRiskService;
  pestDiseaseAdapter?: PestDiseaseScreeningAdapter;
  predictiveEngine?: any;
  riskEngine?: any;
  optimizationEngine?: any;
  collaborativeEngine?: any;
}

const DEFAULT_YIELD_CONFIG: YieldPredictorConfig = {
  maxConcurrentPredictions: 5,
  predictionCacheSize: 100,
  modelMonitoringIntervalMs: 3600000,
  maxDaysSinceTraining: 180,
  enableHistoricalComparison: true,
  enableScenarioGeneration: true,
};

const DEFAULT_MARKET_FORECAST_CONFIG: MarketForecasterConfig = {
  forecastHorizonDays: 90,
  priceUpdateIntervalMs: 3600000,
  monitoringIntervalMs: 3600000,
  enableRealTimeMonitoring: false,
  volatilityThreshold: 0.3,
  confidenceThreshold: 0.7,
  strictMarketDataOnly: false,
};

const DEFAULT_MARKET_RISK_CONFIG: MarketRiskAssessorConfig = {
  ...defaultMarketRiskAssessorConfig,
  enableRealTimeMonitoring: false,
};

function isDependenciesObject(value: unknown): value is OrchestratorDependencies {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    'repository' in obj ||
    'mlInfrastructure' in obj ||
    'yieldPredictor' in obj ||
    'growthStagePredictor' in obj ||
    'fertilizerOptimizer' in obj ||
    'smartIrrigationOptimizer' in obj ||
    'marketForecaster' in obj ||
    'marketRiskAssessor' in obj ||
    'weatherRiskService' in obj
  );
}

/**
 * Intelligence Orchestrator - Central coordination service for Smart Farming Intelligence.
 *
 * Coordinates database-backed domain engines (Yield, Growth Stage, Fertilizer,
 * Smart Irrigation, Input Cost, Weather Risk, Market Forecasting & Risk, and
 * explicit NOT_CONFIGURED pest/disease screening) with error isolation,
 * explainability metadata, idempotency, and PostgreSQL persistence.
 */
export class IntelligenceOrchestrator implements IIntelligenceOrchestrator {
  private repository?: IntelligenceRepository;
  private predictiveEngine: any;
  private riskEngine: any;
  private optimizationEngine: any;
  private collaborativeEngine: any;

  private mlInfrastructure: MLInfrastructureManager;
  private ownsMlInfrastructure: boolean;
  private yieldPredictor: YieldPredictor;
  private growthStagePredictor: GrowthStagePredictor;
  private fertilizerOptimizer: FertilizerOptimizer;
  private smartIrrigationOptimizer: SmartIrrigationOptimizer;
  private inputCostOptimizer: InputCostOptimizer;
  private marketForecaster: MarketForecaster;
  private marketRiskAssessor: MarketRiskAssessor;
  private weatherRiskService: WeatherRiskService;
  private pestDiseaseAdapter: PestDiseaseScreeningAdapter;

  private healthMonitor: ServiceHealthMonitor;
  private configManager: IntelligenceConfigManager;

  constructor(
    predictiveEngineOrDeps?: any,
    riskEngine?: any,
    optimizationEngine?: any,
    collaborativeEngine?: any
  ) {
    const deps: OrchestratorDependencies = isDependenciesObject(predictiveEngineOrDeps)
      ? predictiveEngineOrDeps
      : {
          predictiveEngine: predictiveEngineOrDeps,
          riskEngine,
          optimizationEngine,
          collaborativeEngine,
        };

    this.repository = deps.repository;
    this.predictiveEngine = deps.predictiveEngine;
    this.riskEngine = deps.riskEngine;
    this.optimizationEngine = deps.optimizationEngine;
    this.collaborativeEngine = deps.collaborativeEngine;

    this.ownsMlInfrastructure = !deps.mlInfrastructure;
    this.mlInfrastructure =
      deps.mlInfrastructure ??
      new MLInfrastructureManager({
        ...defaultMLInfrastructureConfig,
        enablePerformanceMonitoring: false,
      });

    this.yieldPredictor =
      deps.yieldPredictor ?? new YieldPredictor(this.mlInfrastructure, DEFAULT_YIELD_CONFIG);
    this.growthStagePredictor =
      deps.growthStagePredictor ??
      new GrowthStagePredictor(this.mlInfrastructure, defaultGrowthStagePredictorConfig);
    this.fertilizerOptimizer =
      deps.fertilizerOptimizer ??
      new FertilizerOptimizer(this.mlInfrastructure, defaultFertilizerOptimizerConfig);
    this.smartIrrigationOptimizer =
      deps.smartIrrigationOptimizer ??
      new SmartIrrigationOptimizer(this.mlInfrastructure, defaultSmartIrrigationOptimizerConfig);
    this.inputCostOptimizer =
      deps.inputCostOptimizer ?? new InputCostOptimizer(this.mlInfrastructure);
    this.marketForecaster =
      deps.marketForecaster ??
      new MarketForecaster(this.mlInfrastructure, {
        ...DEFAULT_MARKET_FORECAST_CONFIG,
        strictMarketDataOnly: Boolean(this.repository),
      });
    this.marketRiskAssessor =
      deps.marketRiskAssessor ??
      new MarketRiskAssessor(this.mlInfrastructure, DEFAULT_MARKET_RISK_CONFIG);
    this.weatherRiskService =
      deps.weatherRiskService ??
      new WeatherRiskService(this.mlInfrastructure, defaultWeatherRiskAnalyzerConfig);
    this.pestDiseaseAdapter = deps.pestDiseaseAdapter ?? new PestDiseaseScreeningAdapter();

    this.healthMonitor = new ServiceHealthMonitor();
    this.configManager = new IntelligenceConfigManager();
  }

  /**
   * Generate comprehensive farm intelligence combining all analytical engines.
   */
  async generateFarmIntelligence(
    farmId: string,
    context?: FarmContext,
    options: { idempotencyKey?: string; persist?: boolean } = {}
  ): Promise<FarmIntelligence> {
    if (!farmId || farmId.trim().length === 0) {
      throw new IntelligenceError('Invalid farm ID: farmId is required', 400);
    }

    const shouldPersist = options.persist !== false && Boolean(this.repository);
    const idempotencyKey = options.idempotencyKey?.trim() || undefined;

    try {
      if (this.repository && idempotencyKey) {
        const existing = await this.repository.findIntelligenceRunByIdempotencyKey(
          farmId,
          idempotencyKey
        );
        if (existing) {
          return this.hydrateRunPayload(existing);
        }
      }

      const resolvedContext = await this.resolveFarmContext(farmId, context);
      const strictDbMode = Boolean(this.repository);
      const runId = `run_${randomUUID()}`;
      const engineStatuses: Record<string, EngineExecutionStatus> = {};
      const failedEngines: Array<{ engine: string; error: string }> = [];
      const missingInputSet = new Set<string>();

      const hasCrops = resolvedContext.currentCrops.length > 0;
      if (!hasCrops) {
        missingInputSet.add('current_crops');
      }

      // Run independent analytical engines in parallel with individual error isolation
      const [
        yieldResult,
        growthResult,
        fertilizerResult,
        irrigationResult,
        riskResult,
        marketResult,
        communityResult,
      ] = await Promise.allSettled([
        hasCrops
          ? this.runYieldPredictionsForContext(resolvedContext)
          : Promise.resolve({
              forecasts: [] as YieldForecast[],
              status: {
                status: 'UNAVAILABLE_MISSING_DATA',
                calculationMethod: 'UNAVAILABLE',
                missingInputs: ['current_crops'],
              } as EngineExecutionStatus,
            }),
        hasCrops
          ? this.runGrowthPredictionsForContext(resolvedContext)
          : Promise.resolve([]),
        hasCrops
          ? this.fertilizerOptimizer.optimizeFertilization(resolvedContext, 120, {
              strictLabData: strictDbMode,
            })
          : Promise.resolve(null),
        hasCrops
          ? this.smartIrrigationOptimizer.optimizeIrrigation(resolvedContext, 7)
          : Promise.resolve(null),
        this.runIntegratedRiskAssessment(resolvedContext, 72, strictDbMode),
        hasCrops
          ? this.runMarketAnalysisForContext(resolvedContext, strictDbMode)
          : Promise.resolve(null),
        this.loadCommunityInsights(resolvedContext),
      ]);

      // Yield Predictions
      let yieldPredictions: YieldForecast[] = [];
      if (yieldResult.status === 'fulfilled') {
        yieldPredictions = yieldResult.value.forecasts;
        engineStatuses.yieldPrediction = yieldResult.value.status;
        yieldResult.value.status.missingInputs?.forEach((m) => missingInputSet.add(m));
      } else {
        const errMsg = getErrorMessage(yieldResult.reason);
        engineStatuses.yieldPrediction = { status: 'FAILED', error: errMsg };
        failedEngines.push({ engine: 'yieldPrediction', error: errMsg });
      }

      // Growth Stage Predictions
      let growthStagePredictions: any[] = [];
      if (growthResult.status === 'fulfilled') {
        growthStagePredictions = growthResult.value;
        engineStatuses.growthStage = hasCrops
          ? { status: 'COMPLETED', calculationMethod: 'HYBRID' }
          : {
              status: 'UNAVAILABLE_MISSING_DATA',
              calculationMethod: 'UNAVAILABLE',
              missingInputs: ['current_crops'],
            };
      } else {
        const errMsg = getErrorMessage(growthResult.reason);
        engineStatuses.growthStage = { status: 'FAILED', error: errMsg };
        failedEngines.push({ engine: 'growthStage', error: errMsg });
      }

      // Fertilizer Plan
      let fertilizerPlan: FertilizerOptimizationPlan | null = null;
      if (fertilizerResult.status === 'fulfilled') {
        fertilizerPlan = fertilizerResult.value;
        if (fertilizerPlan) {
          const fertMissing = fertilizerPlan.missingInputs ?? [];
          fertMissing.forEach((m) => missingInputSet.add(m));
          engineStatuses.fertilizerOptimization = {
            status: fertMissing.length > 0 ? 'PARTIAL' : 'COMPLETED',
            calculationMethod: 'HYBRID',
            missingInputs: fertMissing,
            limitations: fertilizerPlan.limitations,
          };
        } else {
          engineStatuses.fertilizerOptimization = {
            status: 'UNAVAILABLE_MISSING_DATA',
            calculationMethod: 'UNAVAILABLE',
            missingInputs: ['current_crops'],
          };
        }
      } else {
        const errMsg = getErrorMessage(fertilizerResult.reason);
        engineStatuses.fertilizerOptimization = { status: 'FAILED', error: errMsg };
        failedEngines.push({ engine: 'fertilizerOptimization', error: errMsg });
      }

      // Irrigation Plan
      let irrigationPlan: IrrigationOptimizationPlan | null = null;
      if (irrigationResult.status === 'fulfilled') {
        irrigationPlan = irrigationResult.value;
        if (irrigationPlan) {
          const irrMissing = irrigationPlan.missingInputs ?? [];
          irrMissing.forEach((m) => missingInputSet.add(m));
          engineStatuses.smartIrrigation = {
            status: irrMissing.length > 0 ? 'PARTIAL' : 'COMPLETED',
            calculationMethod: 'HYBRID',
            missingInputs: irrMissing,
            limitations: irrigationPlan.limitations,
          };
        } else {
          engineStatuses.smartIrrigation = {
            status: 'UNAVAILABLE_MISSING_DATA',
            calculationMethod: 'UNAVAILABLE',
            missingInputs: ['current_crops'],
          };
        }
      } else {
        const errMsg = getErrorMessage(irrigationResult.reason);
        engineStatuses.smartIrrigation = { status: 'FAILED', error: errMsg };
        failedEngines.push({ engine: 'smartIrrigation', error: errMsg });
      }

      // Risk Assessment
      let riskAssessment: RiskAssessment | undefined;
      let riskAlerts: RiskAlert[] = [];
      if (riskResult.status === 'fulfilled') {
        riskAssessment = riskResult.value.assessment;
        Object.assign(engineStatuses, riskResult.value.assessment.engineStatuses ?? {});
        riskResult.value.assessment.explainability?.missingData?.forEach((m) =>
          missingInputSet.add(m)
        );
        riskAlerts = riskResult.value.alerts;
      } else {
        const errMsg = getErrorMessage(riskResult.reason);
        engineStatuses.riskAssessment = { status: 'FAILED', error: errMsg };
        failedEngines.push({ engine: 'riskAssessment', error: errMsg });
      }

      // Market Intelligence
      let marketIntelligence: MarketForecast | null = null;
      if (marketResult.status === 'fulfilled') {
        marketIntelligence = marketResult.value;
        if (marketIntelligence) {
          const mktMissing = marketIntelligence.missingInputs ?? [];
          mktMissing.forEach((m) => missingInputSet.add(m));
          engineStatuses.marketForecast = {
            status:
              marketIntelligence.dataSource === 'UNAVAILABLE'
                ? 'UNAVAILABLE_MISSING_DATA'
                : mktMissing.length > 0
                  ? 'PARTIAL'
                  : 'COMPLETED',
            calculationMethod:
              marketIntelligence.dataSource === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'RULE_BASED',
            missingInputs: mktMissing,
            limitations: marketIntelligence.limitations,
          };
        } else {
          engineStatuses.marketForecast = {
            status: 'UNAVAILABLE_MISSING_DATA',
            calculationMethod: 'UNAVAILABLE',
            missingInputs: ['current_crops'],
          };
        }
      } else {
        const errMsg = getErrorMessage(marketResult.reason);
        engineStatuses.marketForecast = { status: 'FAILED', error: errMsg };
        failedEngines.push({ engine: 'marketForecast', error: errMsg });
      }

      // Community Insights
      const collaborativeInsights =
        communityResult.status === 'fulfilled' ? communityResult.value : [];

      // Optimization Plan & Recommendations
      const optimizationPlan = this.buildCombinedOptimizationPlan(
        farmId,
        fertilizerPlan,
        irrigationPlan,
        resolvedContext
      );
      const optimizationRecommendations = this.extractOptimizationRecommendations(
        optimizationPlan,
        fertilizerPlan,
        irrigationPlan
      );

      // Performance Metrics from real context/history (no invented revenue)
      const performanceMetrics = this.computeRealPerformanceMetrics(
        farmId,
        resolvedContext,
        yieldPredictions,
        fertilizerPlan
      );

      const missingInputs = Array.from(missingInputSet);
      const limitations: string[] = [];
      if (missingInputs.length > 0) {
        limitations.push(`Incomplete farm inputs: ${missingInputs.join(', ')}.`);
      }
      if (failedEngines.length > 0) {
        limitations.push(
          `Partial engine failures isolated: ${failedEngines.map((f) => f.engine).join(', ')}.`
        );
      }

      const explainability: ExplainabilityMetadata = {
        calculationMethod: 'HYBRID',
        inputsUsed: {
          farmId,
          farmSizeAcres: resolvedContext.farmProfile.farmSize,
          cropsCount: resolvedContext.currentCrops.length,
          sensorReadingsCount: resolvedContext.iotSensorData?.length ?? 0,
          soilLabSamplesCount: resolvedContext.environmentalData?.soilConditions?.samples?.length ?? 0,
          historicalYieldCount: resolvedContext.historicalData?.previousYields?.length ?? 0,
          marketPriceCount: resolvedContext.marketContext?.currentPrices?.length ?? 0,
        },
        influencingFactors: yieldPredictions.flatMap((y) => y.influencingFactors).slice(0, 10),
        explanation: `Orchestrated intelligence for farm ${farmId} across ${resolvedContext.currentCrops.length} crop(s) with ${failedEngines.length} failed engine(s) and ${missingInputs.length} missing input category(ies).`,
        limitations,
        missingData: missingInputs,
        evidence: {
          confidence:
            yieldPredictions.length > 0
              ? Number(
                  (
                    yieldPredictions.reduce((s, y) => s + y.confidenceLevel, 0) /
                    yieldPredictions.length
                  ).toFixed(2)
                )
              : 0,
          sampleCount:
            (resolvedContext.iotSensorData?.length ?? 0) +
            (resolvedContext.historicalData?.previousYields?.length ?? 0) +
            (resolvedContext.marketContext?.currentPrices?.length ?? 0),
        },
        generatedAt: new Date(),
      };

      const intelligence: FarmIntelligence = {
        farmId,
        runId,
        generatedAt: new Date(),
        yieldPredictions,
        riskAlerts,
        optimizationRecommendations,
        collaborativeInsights,
        performanceMetrics,
        riskAssessment,
        optimizationPlan,
        growthStagePredictions,
        fertilizerPlan,
        irrigationPlan,
        marketIntelligence,
        engineStatuses,
        missingInputs,
        explainability,
      };

      if (shouldPersist && this.repository) {
        await this.persistFarmIntelligence(
          farmId,
          intelligence,
          resolvedContext,
          failedEngines,
          idempotencyKey
        );
      }

      return intelligence;
    } catch (error) {
      if (error instanceof IntelligenceError) {
        throw error;
      }
      console.error(`Error generating farm intelligence for farm ${farmId}:`, error);
      throw new IntelligenceError(`Failed to generate farm intelligence: ${getErrorMessage(error)}`);
    }
  }

  /**
   * Process real-time sensor data and persist valid readings to PostgreSQL.
   */
  async processRealTimeData(sensorData: SensorReading[], farmId?: string): Promise<void> {
    try {
      const validSensorData = this.validateSensorData(sensorData);
      if (validSensorData.length === 0) {
        console.warn('No valid sensor data to process');
        return;
      }

      if (this.repository) {
        const mismatched = farmId
          ? validSensorData.find((r) => r.farmId && r.farmId !== farmId)
          : undefined;
        if (mismatched) {
          throw new IntelligenceError(
            `Cross-farm access denied: sensor "${mismatched.sensorId}" references another farm`,
            403
          );
        }
        await this.repository.saveSensorReadings(validSensorData, { farmId });
      }

      await Promise.allSettled([
        this.processRealTimeRiskAssessment(validSensorData),
        this.processRealTimeOptimization(validSensorData),
        this.updatePredictiveModels(validSensorData),
      ]);
    } catch (error) {
      if (error instanceof IntelligenceError) {
        throw error;
      }
      console.error('Error processing real-time sensor data:', error);
      throw new IntelligenceError(`Failed to process real-time data: ${getErrorMessage(error)}`);
    }
  }

  /**
   * Trigger specific predictive analysis for a farm.
   */
  async triggerPredictiveAnalysis(
    farmId: string,
    analysisType: AnalysisType
  ): Promise<PredictionResult> {
    if (!farmId || farmId.trim().length === 0) {
      throw new IntelligenceError('Invalid farm ID: farmId is required', 400);
    }
    if (!this.healthMonitor.isServiceHealthy('predictive')) {
      throw new IntelligenceError('Predictive analytics service is currently unavailable', 503);
    }

    const supportedTypes: AnalysisType[] = [
      'YIELD_PREDICTION',
      'GROWTH_FORECAST',
      'MARKET_ANALYSIS',
      'RISK_ASSESSMENT',
      'RESOURCE_OPTIMIZATION',
    ];
    if (!supportedTypes.includes(analysisType)) {
      throw new IntelligenceError(`Unsupported analysis type: ${analysisType}`, 400);
    }

    try {
      let context: FarmContext;
      if (this.repository) {
        context = await this.resolveFarmContext(farmId);
      } else {
        if (this.predictiveEngine) {
          const standalone = await this.runLegacyPredictiveEngine(farmId, analysisType);
          if (standalone) {
            return standalone;
          }
        }
        context = this.buildStandaloneFallbackContext(farmId);
      }

      const prediction = await this.executeSingleAnalysis(farmId, analysisType, context);

      if (this.repository) {
        await this.repository.savePredictionResult(farmId, prediction, {
          cropId: context.currentCrops[0]?.cropId,
        });
      }

      return prediction;
    } catch (error) {
      if (error instanceof IntelligenceError) {
        throw error;
      }
      console.error(`Error in predictive analysis for farm ${farmId}:`, error);
      throw new IntelligenceError(
        `Failed to complete predictive analysis: ${getErrorMessage(error)}`
      );
    }
  }

  /**
   * Assess risks for a specific farm within a time horizon.
   */
  async assessRisks(farmId: string, timeHorizon: number): Promise<RiskAssessment> {
    if (!farmId || farmId.trim().length === 0) {
      throw new IntelligenceError('Invalid farm ID: farmId is required', 400);
    }
    if (!this.healthMonitor.isServiceHealthy('risk')) {
      throw new IntelligenceError('Risk assessment service is currently unavailable', 503);
    }

    try {
      if (!this.repository) {
        if (this.riskEngine) {
          const weatherRisks = await this.riskEngine.assessWeatherRisks(farmId, timeHorizon);
          const diseaseRisks = await this.riskEngine.assessDiseaseRisks(farmId, timeHorizon);
          const marketRisks = await this.riskEngine.assessMarketRisks(farmId, timeHorizon);
          return {
            farmId,
            assessmentDate: new Date(),
            overallRiskScore: this.calculateOverallRiskScore([
              weatherRisks,
              diseaseRisks,
              marketRisks,
            ]),
            riskCategories: [],
            immediateThreats: [],
            preventiveActions: [],
            monitoringRecommendations: [],
          };
        }

        const standaloneCtx = this.buildStandaloneFallbackContext(farmId);
        const { assessment } = await this.runIntegratedRiskAssessment(
          standaloneCtx,
          timeHorizon,
          false
        );
        return assessment;
      }

      const context = await this.resolveFarmContext(farmId);
      const { assessment, alerts } = await this.runIntegratedRiskAssessment(
        context,
        timeHorizon,
        true
      );
      await this.repository.saveRiskAssessment(assessment, timeHorizon);
      if (alerts.length > 0) {
        await this.repository.saveRiskAlerts(farmId, alerts);
      }
      return assessment;
    } catch (error) {
      if (error instanceof IntelligenceError) {
        throw error;
      }
      console.error(`Error assessing risks for farm ${farmId}:`, error);
      throw new IntelligenceError(`Failed to assess risks: ${getErrorMessage(error)}`);
    }
  }

  /**
   * Optimize resource usage based on constraints.
   */
  async optimizeResources(farmId: string, constraints: ResourceConstraints): Promise<OptimizationPlan> {
    if (!farmId || farmId.trim().length === 0) {
      throw new IntelligenceError('Invalid farm ID: farmId is required', 400);
    }
    if (!this.healthMonitor.isServiceHealthy('optimization')) {
      throw new IntelligenceError('Resource optimization service is currently unavailable', 503);
    }

    try {
      if (!this.repository) {
        if (this.optimizationEngine) {
          const irrigation = await this.optimizationEngine.optimizeIrrigation(farmId, constraints);
          const fertilizing = await this.optimizationEngine.optimizeFertilization(
            farmId,
            constraints
          );
          return {
            farmId,
            planDate: new Date(),
            optimizationGoals: [],
            resourceAllocations: [
              ...(irrigation?.allocations || []),
              ...(fertilizing?.allocations || []),
            ],
            timingRecommendations: [],
            expectedOutcomes: [],
            implementationSchedule: {},
          };
        }
        const standaloneCtx = this.buildStandaloneFallbackContext(farmId);
        const horizon = this.computeHorizonDays(constraints);
        const [fert, irr] = await Promise.all([
          this.fertilizerOptimizer.optimizeFertilization(standaloneCtx, horizon),
          this.smartIrrigationOptimizer.optimizeIrrigation(standaloneCtx, Math.min(30, horizon)),
        ]);
        return this.buildCombinedOptimizationPlan(farmId, fert, irr, standaloneCtx, constraints);
      }

      const context = await this.resolveFarmContext(farmId);
      const horizon = this.computeHorizonDays(constraints);
      const [fert, irr] = await Promise.all([
        context.currentCrops.length > 0
          ? this.fertilizerOptimizer.optimizeFertilization(context, horizon, {
              strictLabData: true,
            })
          : Promise.resolve(null),
        context.currentCrops.length > 0
          ? this.smartIrrigationOptimizer.optimizeIrrigation(context, Math.min(30, horizon))
          : Promise.resolve(null),
      ]);

      const plan = this.buildCombinedOptimizationPlan(farmId, fert, irr, context, constraints);
      await this.repository.saveOptimizationPlan(plan, {
        cropId: context.currentCrops[0]?.cropId,
        optimizationType: 'INTEGRATED_RESOURCE',
      });
      return plan;
    } catch (error) {
      if (error instanceof IntelligenceError) {
        throw error;
      }
      console.error(`Error optimizing resources for farm ${farmId}:`, error);
      throw new IntelligenceError(`Failed to optimize resources: ${getErrorMessage(error)}`);
    }
  }

  /**
   * Dedicated Phase 3 domain getters / persistence-backed endpoints.
   */
  async getFarmIntelligenceHistory(farmId: string): Promise<{
    farmId: string;
    runs: IntelligenceRunRecord[];
    yieldForecasts: YieldForecast[];
    riskAssessments: RiskAssessment[];
    activeRiskAlerts: RiskAlert[];
    optimizationPlans: OptimizationPlan[];
    predictions: PredictionResult[];
  }> {
    const repo = this.requireRepository();
    const farm = await repo.getFarmProfile(farmId);
    if (!farm) {
      throw new IntelligenceError(`Farm "${farmId}" not found`, 404);
    }

    const [
      runs,
      yieldForecasts,
      riskAssessments,
      activeRiskAlerts,
      optimizationPlans,
      predictions,
    ] = await Promise.all([
      repo.getIntelligenceRunsByFarmId(farmId, 20),
      repo.getYieldForecastsByFarmId(farmId, 20),
      repo.getRiskAssessmentsByFarmId(farmId, 20),
      repo.getActiveRiskAlertsByFarmId(farmId, 20),
      repo.getOptimizationPlansByFarmId(farmId, undefined, 20),
      repo.getPredictionResultsByFarmId(farmId, undefined, 20),
    ]);

    return {
      farmId,
      runs,
      yieldForecasts,
      riskAssessments,
      activeRiskAlerts,
      optimizationPlans,
      predictions,
    };
  }

  async getYieldIntelligence(farmId: string): Promise<{
    farmId: string;
    forecasts: YieldForecast[];
    persistedHistory: any[];
    cropsCount: number;
    explainability: ExplainabilityMetadata;
  }> {
    const repo = this.requireRepository();
    const context = await this.resolveFarmContext(farmId);
    const persistedHistory = await repo.getHistoricalYieldRecords(farmId, undefined, 25);

    if (context.currentCrops.length === 0) {
      return {
        farmId,
        forecasts: [],
        persistedHistory,
        cropsCount: 0,
        explainability: {
          calculationMethod: 'UNAVAILABLE',
          inputsUsed: { farmId, cropsCount: 0 },
          influencingFactors: [],
          explanation: 'No crops registered for this farm; add crop records before generating yield forecasts.',
          limitations: ['At least one planted crop is required for yield prediction.'],
          missingData: ['current_crops'],
          evidence: { confidence: 0, sampleCount: persistedHistory.length },
          generatedAt: new Date(),
        },
      };
    }

    const { forecasts } = await this.runYieldPredictionsForContext(context);
    for (const forecast of forecasts) {
      await repo.saveYieldForecast(forecast);
    }

    return {
      farmId,
      forecasts,
      persistedHistory,
      cropsCount: context.currentCrops.length,
      explainability: forecasts[0]?.explainability ?? {
        calculationMethod: 'HYBRID',
        inputsUsed: { farmId, cropsCount: context.currentCrops.length },
        influencingFactors: [],
        explanation: 'Generated yield predictions from persisted farm and crop records.',
        limitations: [],
        missingData: [],
        generatedAt: new Date(),
      },
    };
  }

  async getFertilizerIntelligence(
    farmId: string,
    planningHorizon: number = 120
  ): Promise<{
    farmId: string;
    plan: FertilizerOptimizationPlan | null;
    persistedSoilTests: number;
    explainability: ExplainabilityMetadata;
  }> {
    const context = await this.resolveFarmContext(farmId);
    const soilSamples = context.environmentalData?.soilConditions?.samples ?? [];

    if (context.currentCrops.length === 0) {
      return {
        farmId,
        plan: null,
        persistedSoilTests: soilSamples.length,
        explainability: {
          calculationMethod: 'UNAVAILABLE',
          inputsUsed: { farmId, soilTestsCount: soilSamples.length },
          influencingFactors: [],
          explanation: 'No crops registered for this farm to compute crop nutrient requirements.',
          limitations: ['Register at least one crop to compute fertilizer dosages.'],
          missingData: ['current_crops', ...(soilSamples.length === 0 ? ['soil_lab_results'] : [])],
          evidence: { confidence: 0, sampleCount: soilSamples.length },
          generatedAt: new Date(),
        },
      };
    }

    const plan = await this.fertilizerOptimizer.optimizeFertilization(context, planningHorizon, {
      strictLabData: true,
    });

    if (this.repository) {
      const optPlan = this.buildCombinedOptimizationPlan(farmId, plan, null, context);
      await this.repository.saveOptimizationPlan(optPlan, {
        cropId: context.currentCrops[0]?.cropId,
        optimizationType: 'FERTILIZATION',
      });
    }

    const missingData = plan.missingInputs ?? [];
    return {
      farmId,
      plan,
      persistedSoilTests: soilSamples.length,
      explainability: {
        calculationMethod: 'HYBRID',
        inputsUsed: {
          farmId,
          cropsCount: context.currentCrops.length,
          soilTestsCount: soilSamples.length,
          soilDataSource: plan.soilAnalysisResults.soilDataSource,
        },
        influencingFactors: [],
        explanation:
          soilSamples.length > 0
            ? `Computed nutrient balance and dosing from ${soilSamples.length} persisted soil lab test(s).`
            : 'No soil laboratory test recorded; missing NPK/OM inputs explicitly disclosed and lab testing prioritized.',
        limitations: plan.limitations ?? [],
        missingData,
        evidence: {
          confidence: plan.confidence,
          confidenceBasis: `Soil source: ${plan.soilAnalysisResults.soilDataSource}`,
          sampleCount: soilSamples.length,
        },
        generatedAt: new Date(),
      },
    };
  }

  async getIrrigationIntelligence(
    farmId: string,
    planningHorizon: number = 7
  ): Promise<{
    farmId: string;
    plan: IrrigationOptimizationPlan | null;
    sensorReadingsCount: number;
    explainability: ExplainabilityMetadata;
  }> {
    const context = await this.resolveFarmContext(farmId);
    const sensorCount = context.iotSensorData?.length ?? 0;

    if (context.currentCrops.length === 0) {
      return {
        farmId,
        plan: null,
        sensorReadingsCount: sensorCount,
        explainability: {
          calculationMethod: 'UNAVAILABLE',
          inputsUsed: { farmId, sensorReadingsCount: sensorCount },
          influencingFactors: [],
          explanation: 'No crops registered for this farm to compute crop irrigation water demand.',
          limitations: ['Register at least one crop to compute zone water scheduling.'],
          missingData: ['current_crops'],
          evidence: { confidence: 0, sampleCount: sensorCount },
          generatedAt: new Date(),
        },
      };
    }

    const plan = await this.smartIrrigationOptimizer.optimizeIrrigation(context, planningHorizon);

    if (this.repository) {
      const optPlan = this.buildCombinedOptimizationPlan(farmId, null, plan, context);
      await this.repository.saveOptimizationPlan(optPlan, {
        cropId: context.currentCrops[0]?.cropId,
        optimizationType: 'IRRIGATION',
      });
    }

    const missingData = plan.missingInputs ?? [];
    return {
      farmId,
      plan,
      sensorReadingsCount: sensorCount,
      explainability: {
        calculationMethod: 'HYBRID',
        inputsUsed: {
          farmId,
          cropsCount: context.currentCrops.length,
          sensorReadingsCount: sensorCount,
          sensorDataQuality: plan.sensorDataQuality,
          dataSources: plan.dataSources,
        },
        influencingFactors: [],
        explanation: `Computed ${plan.zoneOptimizations.length} irrigation zone schedule(s) using persisted crop water needs${sensorCount > 0 ? ' and IoT soil moisture telemetry' : ' without IoT moisture sensors (Kc baseline)'}.`,
        limitations: plan.limitations ?? [],
        missingData,
        evidence: {
          confidence: plan.confidence,
          dataQualityScore: plan.sensorDataQuality,
          sampleCount: sensorCount,
        },
        generatedAt: new Date(),
      },
    };
  }

  async getMarketIntelligence(
    farmId: string,
    forecastHorizonDays: number = 30
  ): Promise<{
    farmId: string;
    forecasts: MarketForecast[];
    marketRisk: MarketRiskAssessment;
    explainability: ExplainabilityMetadata;
  }> {
    const context = await this.resolveFarmContext(farmId);
    const persistedPrices = context.marketContext?.currentPrices ?? [];
    const region = context.environmentalData?.climateData?.region || 'DEFAULT';

    const forecasts: MarketForecast[] = [];
    for (const crop of context.currentCrops) {
      const forecast = await this.marketForecaster.forecastFromPersistedHistory(
        crop.cropType,
        region,
        persistedPrices,
        forecastHorizonDays
      );
      forecasts.push(forecast);
    }

    const marketRisk = await this.marketRiskAssessor.assessMarketRisks(context, true, {
      strictMarketDataOnly: true,
    });

    const missingInputs = new Set<string>(marketRisk.missingInputs ?? []);
    forecasts.forEach((f) => f.missingInputs?.forEach((m) => missingInputs.add(m)));
    if (context.currentCrops.length === 0) {
      missingInputs.add('current_crops');
    }

    const explainability: ExplainabilityMetadata = {
      calculationMethod: persistedPrices.length > 0 ? 'RULE_BASED' : 'UNAVAILABLE',
      inputsUsed: {
        farmId,
        cropsCount: context.currentCrops.length,
        persistedPricePoints: persistedPrices.length,
        forecastHorizonDays,
      },
      influencingFactors: [],
      explanation:
        persistedPrices.length > 0
          ? `Computed market forecasts and volatility metrics strictly from ${persistedPrices.length} persisted mandi price point(s).`
          : 'No persisted mandi prices exist for this farm crops; synthetic market prices were NOT fabricated.',
      limitations: [
        ...(marketRisk.limitations ?? []),
        ...forecasts.flatMap((f) => f.limitations ?? []),
      ],
      missingData: Array.from(missingInputs),
      evidence: {
        confidence: marketRisk.confidence,
        sampleCount: persistedPrices.length,
      },
      generatedAt: new Date(),
    };

    return {
      farmId,
      forecasts,
      marketRisk,
      explainability,
    };
  }

  async getFarmIntelligenceStatus(farmId: string): Promise<FarmIntelligenceStatusReport> {
    const repo = this.requireRepository();
    const inventory = await repo.getFarmDataInventory(farmId);

    const missingInputs: string[] = [];
    if (!inventory.farmExists) {
      missingInputs.push('farm_profile');
    } else {
      if (inventory.cropsCount === 0) missingInputs.push('current_crops');
      if (inventory.sensorReadingsCount === 0) missingInputs.push('sensor_readings');
      if (inventory.soilTestsCount === 0) missingInputs.push('soil_test_results');
      if (inventory.yieldHistoryCount === 0) missingInputs.push('crop_yield_history');
      if (inventory.weatherObservationsCount === 0) missingInputs.push('weather_observations');
      if (inventory.marketPriceRecordsCount === 0) missingInputs.push('market_price_history');
    }

    const incompleteModules = this.pestDiseaseAdapter.getIncompleteModuleStatuses();

    const engineReadiness: Record<string, EngineExecutionStatus> = {
      yieldPredictor: {
        status:
          !inventory.farmExists || inventory.cropsCount === 0
            ? 'UNAVAILABLE_MISSING_DATA'
            : inventory.yieldHistoryCount > 0 && inventory.weatherObservationsCount > 0
              ? 'COMPLETED'
              : 'PARTIAL',
        calculationMethod: 'HYBRID',
        missingInputs: [
          ...(inventory.cropsCount === 0 ? ['current_crops'] : []),
          ...(inventory.yieldHistoryCount === 0 ? ['crop_yield_history'] : []),
          ...(inventory.weatherObservationsCount === 0 ? ['weather_observations'] : []),
        ],
      },
      fertilizerOptimizer: {
        status:
          !inventory.farmExists || inventory.cropsCount === 0
            ? 'UNAVAILABLE_MISSING_DATA'
            : inventory.soilTestsCount > 0
              ? 'COMPLETED'
              : 'PARTIAL',
        calculationMethod: 'HYBRID',
        missingInputs: [
          ...(inventory.cropsCount === 0 ? ['current_crops'] : []),
          ...(inventory.soilTestsCount === 0 ? ['soil_test_results'] : []),
        ],
      },
      smartIrrigationOptimizer: {
        status:
          !inventory.farmExists || inventory.cropsCount === 0
            ? 'UNAVAILABLE_MISSING_DATA'
            : inventory.sensorReadingsCount > 0 && inventory.weatherObservationsCount > 0
              ? 'COMPLETED'
              : 'PARTIAL',
        calculationMethod: 'HYBRID',
        missingInputs: [
          ...(inventory.cropsCount === 0 ? ['current_crops'] : []),
          ...(inventory.sensorReadingsCount === 0 ? ['sensor_readings'] : []),
          ...(inventory.weatherObservationsCount === 0 ? ['weather_observations'] : []),
        ],
      },
      weatherRiskAnalyzer: {
        status:
          inventory.weatherObservationsCount > 0 || inventory.sensorReadingsCount > 0
            ? 'COMPLETED'
            : 'UNAVAILABLE_MISSING_DATA',
        calculationMethod:
          inventory.weatherObservationsCount > 0 || inventory.sensorReadingsCount > 0
            ? 'RULE_BASED'
            : 'UNAVAILABLE',
        missingInputs:
          inventory.weatherObservationsCount === 0 && inventory.sensorReadingsCount === 0
            ? ['weather_observations', 'sensor_readings']
            : [],
      },
      marketForecaster: {
        status:
          inventory.marketPriceRecordsCount > 0 ? 'COMPLETED' : 'UNAVAILABLE_MISSING_DATA',
        calculationMethod: inventory.marketPriceRecordsCount > 0 ? 'RULE_BASED' : 'UNAVAILABLE',
        missingInputs: inventory.marketPriceRecordsCount === 0 ? ['market_price_history'] : [],
      },
      diseaseRiskDetector: {
        status: 'NOT_CONFIGURED',
        calculationMethod: 'UNAVAILABLE',
        missingInputs: ['trained_crop_disease_model'],
      },
      pestRiskAnalyzer: {
        status: 'NOT_CONFIGURED',
        calculationMethod: 'UNAVAILABLE',
        missingInputs: ['pest_trap_surveillance_data'],
      },
      satelliteImageryService: {
        status: 'NOT_CONFIGURED',
        calculationMethod: 'UNAVAILABLE',
        missingInputs: ['satellite_ndvi_feed'],
      },
    };

    return {
      farmId,
      farmExists: inventory.farmExists,
      checkedAt: new Date(),
      dataInventory: {
        cropsCount: inventory.cropsCount,
        sensorReadingsCount: inventory.sensorReadingsCount,
        iotDevicesCount: inventory.iotDevicesCount,
        soilTestsCount: inventory.soilTestsCount,
        yieldHistoryCount: inventory.yieldHistoryCount,
        weatherObservationsCount: inventory.weatherObservationsCount,
        marketPriceRecordsCount: inventory.marketPriceRecordsCount,
      },
      engineReadiness,
      missingInputs,
      incompleteModules,
      lastRun: inventory.lastRun,
    };
  }

  getRepository(): IntelligenceRepository | undefined {
    return this.repository;
  }

  getIncompleteModules() {
    return this.pestDiseaseAdapter.getIncompleteModuleStatuses();
  }

  destroy(): void {
    this.yieldPredictor.destroy();
    this.fertilizerOptimizer.stopAutomatedOptimization();
    this.marketForecaster.destroy();
    this.marketRiskAssessor.stopRealTimeMonitoring();
    if (this.ownsMlInfrastructure) {
      this.mlInfrastructure.destroy();
    }
  }

  // ============================================================================
  // PRIVATE COORDINATION HELPERS
  // ============================================================================

  private requireRepository(): IntelligenceRepository {
    if (!this.repository) {
      throw new IntelligenceError(
        'PostgreSQL IntelligenceRepository is not configured on orchestrator',
        503
      );
    }
    return this.repository;
  }

  private async resolveFarmContext(farmId: string, override?: FarmContext): Promise<FarmContext> {
    if (this.repository) {
      if (override?.farmProfile?.farmId && override.farmProfile.farmId !== farmId) {
        throw new IntelligenceError(
          `Cross-farm access denied: context farmId "${override.farmProfile.farmId}" does not match "${farmId}"`,
          403
        );
      }

      const dbContext = await this.repository.loadFarmIntelligenceContext(farmId);
      if (!dbContext) {
        throw new IntelligenceError(`Farm "${farmId}" not found`, 404);
      }

      if (!override) {
        return dbContext;
      }

      return {
        farmProfile: dbContext.farmProfile,
        currentCrops:
          override.currentCrops && override.currentCrops.length > 0
            ? override.currentCrops
            : dbContext.currentCrops,
        environmentalData: {
          weather:
            override.environmentalData?.weather &&
            Object.keys(override.environmentalData.weather).length > 0
              ? { ...dbContext.environmentalData.weather, ...override.environmentalData.weather }
              : dbContext.environmentalData.weather,
          soilConditions:
            override.environmentalData?.soilConditions &&
            Object.keys(override.environmentalData.soilConditions).length > 0
              ? ({
                  ...dbContext.environmentalData.soilConditions,
                  ...override.environmentalData.soilConditions,
                } as SoilConditions)
              : dbContext.environmentalData.soilConditions,
          climateData: {
            ...dbContext.environmentalData.climateData,
            ...(override.environmentalData?.climateData ?? {}),
          },
        },
        historicalData: {
          previousYields:
            override.historicalData?.previousYields &&
            override.historicalData.previousYields.length > 0
              ? override.historicalData.previousYields
              : dbContext.historicalData.previousYields,
          weatherHistory:
            override.historicalData?.weatherHistory &&
            override.historicalData.weatherHistory.length > 0
              ? override.historicalData.weatherHistory
              : dbContext.historicalData.weatherHistory,
          practiceHistory:
            override.historicalData?.practiceHistory ?? dbContext.historicalData.practiceHistory,
        },
        iotSensorData:
          override.iotSensorData && override.iotSensorData.length > 0
            ? override.iotSensorData
            : dbContext.iotSensorData,
        marketContext: {
          currentPrices:
            override.marketContext?.currentPrices &&
            override.marketContext.currentPrices.length > 0
              ? override.marketContext.currentPrices
              : dbContext.marketContext.currentPrices,
          priceForecasts:
            override.marketContext?.priceForecasts ?? dbContext.marketContext.priceForecasts,
          marketTrends:
            override.marketContext?.marketTrends ?? dbContext.marketContext.marketTrends,
        },
      };
    }

    if (!override) {
      throw new IntelligenceError('FarmContext is required when repository is unavailable', 400);
    }
    this.validateFarmContext(override);
    return {
      farmProfile: override.farmProfile,
      currentCrops: override.currentCrops ?? [],
      environmentalData: override.environmentalData ?? {
        weather: {} as WeatherData,
        soilConditions: {} as SoilConditions,
        climateData: {},
      },
      historicalData: override.historicalData ?? {
        previousYields: [],
        weatherHistory: [],
        practiceHistory: [],
      },
      iotSensorData: override.iotSensorData ?? [],
      marketContext: override.marketContext ?? {
        currentPrices: [],
        priceForecasts: [],
        marketTrends: [],
      },
    };
  }

  private async runYieldPredictionsForContext(context: FarmContext): Promise<{
    forecasts: YieldForecast[];
    status: EngineExecutionStatus;
  }> {
    const forecasts: YieldForecast[] = [];
    const missingInputs = new Set<string>();

    for (const crop of context.currentCrops) {
      const forecast = await this.yieldPredictor.predictYield({
        farmContext: context,
        cropId: crop.cropId,
        predictionHorizon: 30,
        includeScenarios: true,
        includeRecommendations: true,
      });
      forecasts.push(forecast);
      forecast.explainability?.missingData?.forEach((m) => missingInputs.add(m));
    }

    return {
      forecasts,
      status: {
        status: missingInputs.size > 0 ? 'PARTIAL' : 'COMPLETED',
        calculationMethod: 'HYBRID',
        missingInputs: Array.from(missingInputs),
      },
    };
  }

  private async runGrowthPredictionsForContext(context: FarmContext): Promise<any[]> {
    const predictions: any[] = [];
    for (const crop of context.currentCrops) {
      const pred = await this.growthStagePredictor.predictGrowthStage(context, crop.cropId);
      predictions.push(pred);
    }
    return predictions;
  }

  private async runMarketAnalysisForContext(
    context: FarmContext,
    strictDbMode: boolean
  ): Promise<MarketForecast | null> {
    if (context.currentCrops.length === 0) {
      return null;
    }
    const primaryCrop = context.currentCrops[0];
    const region = context.environmentalData?.climateData?.region || 'DEFAULT';
    const persistedPrices = context.marketContext?.currentPrices ?? [];

    if (strictDbMode) {
      return await this.marketForecaster.forecastFromPersistedHistory(
        primaryCrop.cropType,
        region,
        persistedPrices,
        30
      );
    }

    if (persistedPrices.length > 0) {
      return await this.marketForecaster.forecastFromPersistedHistory(
        primaryCrop.cropType,
        region,
        persistedPrices,
        30
      );
    }

    return await this.marketForecaster.generateMarketForecast(primaryCrop.cropType, region, 30);
  }

  private async runIntegratedRiskAssessment(
    context: FarmContext,
    timeHorizonHours: number,
    strictDbMode: boolean
  ): Promise<{ assessment: RiskAssessment; alerts: RiskAlert[] }> {
    const farmId = context.farmProfile.farmId;

    const [weatherRes, marketRiskRes, pestScreening] = await Promise.all([
      this.weatherRiskService.analyzeWeatherRisks(context, timeHorizonHours),
      this.marketRiskAssessor.assessMarketRisks(context, true, {
        strictMarketDataOnly: strictDbMode,
      }),
      Promise.resolve(this.pestDiseaseAdapter.evaluateMicroclimatePreconditions(context)),
    ]);

    const riskCategories: RiskCategory[] = [
      {
        category: 'WEATHER',
        riskLevel: weatherRes.riskLevel as unknown as RiskCategory['riskLevel'],
        probability: weatherRes.probability,
        potentialImpact: {
          description: weatherRes.explainability.explanation,
          score: weatherRes.overallRiskScore,
        },
        mitigationStrategies: [],
      },
      {
        category: 'MARKET',
        riskLevel:
          marketRiskRes.dataSource === 'UNAVAILABLE'
            ? ('UNAVAILABLE' as RiskCategory['riskLevel'])
            : (marketRiskRes.riskLevel as unknown as RiskCategory['riskLevel']),
        probability: Number(Math.max(0, Math.min(1, marketRiskRes.overallMarketRisk)).toFixed(2)),
        potentialImpact: {
          description:
            marketRiskRes.dataSource === 'UNAVAILABLE'
              ? 'No mandi price history available for market risk calculation'
              : `Overall market risk ${(marketRiskRes.overallMarketRisk * 100).toFixed(0)}%`,
        },
        mitigationStrategies: [],
      },
      {
        category: 'DISEASE',
        riskLevel:
          pestScreening.microclimatePreconditionRiskScore !== null
            ? ('PRECONDITION_ONLY' as RiskCategory['riskLevel'])
            : ('NOT_CONFIGURED' as RiskCategory['riskLevel']),
        probability:
          pestScreening.microclimatePreconditionRiskScore !== null
            ? Number((pestScreening.microclimatePreconditionRiskScore / 100).toFixed(2))
            : 0,
        potentialImpact: {
          description: pestScreening.explainability.explanation,
        },
        mitigationStrategies: [],
      },
      {
        category: 'PEST',
        riskLevel: 'NOT_CONFIGURED' as RiskCategory['riskLevel'],
        probability: 0,
        potentialImpact: {
          description: 'PestRiskAnalyzer is interface-only (NOT_CONFIGURED).',
        },
        mitigationStrategies: [],
      },
    ];

    const scoreParts: number[] = [];
    if (weatherRes.riskLevel !== 'UNAVAILABLE') scoreParts.push(weatherRes.overallRiskScore);
    if (marketRiskRes.dataSource !== 'UNAVAILABLE')
      scoreParts.push(Math.round(marketRiskRes.overallMarketRisk * 100));
    if (pestScreening.microclimatePreconditionRiskScore !== null)
      scoreParts.push(pestScreening.microclimatePreconditionRiskScore);

    const overallRiskScore =
      scoreParts.length > 0
        ? Math.max(
            0,
            Math.min(
              100,
              Math.round(scoreParts.reduce((s, v) => s + v, 0) / scoreParts.length)
            )
          )
        : 0;

    const immediateThreats: ImmediateThreat[] = [
      ...weatherRes.threats,
      ...pestScreening.threats,
    ];
    const preventiveActions: PreventiveAction[] = [
      ...weatherRes.preventiveActions,
      ...pestScreening.preventiveActions,
    ];
    const monitoringRecommendations: MonitoringRecommendation[] = [
      ...weatherRes.monitoringRecommendations,
      ...pestScreening.monitoringRecommendations,
    ];

    const engineStatuses: Record<string, EngineExecutionStatus> = {
      weatherRisk: weatherRes.status,
      marketRisk: {
        status:
          marketRiskRes.dataSource === 'UNAVAILABLE' ? 'UNAVAILABLE_MISSING_DATA' : 'COMPLETED',
        calculationMethod:
          marketRiskRes.dataSource === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'RULE_BASED',
        missingInputs: marketRiskRes.missingInputs ?? [],
        limitations: marketRiskRes.limitations ?? [],
      },
      diseaseRiskDetector: pestScreening.diseaseStatus,
      pestRiskAnalyzer: pestScreening.pestStatus,
      satelliteImageryService: pestScreening.satelliteStatus,
    };

    const missingDataSet = new Set<string>([
      ...(weatherRes.explainability.missingData ?? []),
      ...(marketRiskRes.missingInputs ?? []),
      ...(pestScreening.explainability.missingData ?? []),
    ]);

    const limitations = [
      ...(weatherRes.explainability.limitations ?? []),
      ...(marketRiskRes.limitations ?? []),
      ...(pestScreening.explainability.limitations ?? []),
    ];

    const explainability: ExplainabilityMetadata = {
      calculationMethod: scoreParts.length > 0 ? 'RULE_BASED' : 'UNAVAILABLE',
      inputsUsed: {
        farmId,
        timeHorizonHours,
        weatherInputsAvailable: weatherRes.riskLevel !== 'UNAVAILABLE',
        marketPricesAvailable: marketRiskRes.dataSource !== 'UNAVAILABLE',
        microclimateScreeningAvailable: pestScreening.microclimatePreconditionRiskScore !== null,
      },
      influencingFactors: weatherRes.explainability.influencingFactors,
      explanation:
        scoreParts.length > 0
          ? `Assessed risk score ${overallRiskScore}/100 across available weather & market signals (Pest/Disease ML models explicitly flagged NOT_CONFIGURED).`
          : 'Risk assessment could not evaluate hazard thresholds because weather observations and mandi prices are missing and Pest/Disease modules are NOT_CONFIGURED.',
      limitations,
      missingData: Array.from(missingDataSet),
      evidence: {
        confidence: weatherRes.explainability.evidence?.confidence ?? 0,
        sampleCount:
          (context.iotSensorData?.length ?? 0) +
          (context.marketContext?.currentPrices?.length ?? 0),
      },
      generatedAt: new Date(),
    };

    const alerts: RiskAlert[] = immediateThreats.map((t) => ({
      alertId: t.threatId ?? `alert_${randomUUID()}`,
      riskType: t.threatType?.includes('WEATHER') ? 'WEATHER_RISK' : 'DISEASE_RISK',
      severity: t.severity ?? 'MEDIUM',
      probability: t.probability ?? 0.6,
      timeToImpact: t.timeToImpactHours ?? timeHorizonHours,
      preventiveActions,
      estimatedImpact: { description: t.description ?? 'Elevated risk detected' },
      createdAt: new Date(),
    }));

    return {
      assessment: {
        farmId,
        assessmentDate: new Date(),
        overallRiskScore,
        riskCategories,
        immediateThreats,
        preventiveActions,
        monitoringRecommendations,
        engineStatuses,
        explainability,
      },
      alerts,
    };
  }

  private async loadCommunityInsights(context: FarmContext): Promise<CommunityInsight[]> {
    if (this.repository) {
      const cropType = context.currentCrops[0]?.cropType;
      const region = context.environmentalData?.climateData?.region;
      return await this.repository.getCommunityInsights(cropType, region, 10);
    }
    if (this.collaborativeEngine) {
      const cropType = context.currentCrops[0]?.cropType ?? 'WHEAT';
      const region = context.environmentalData?.climateData?.region ?? '';
      return await this.collaborativeEngine.getCommunityInsights(region, cropType);
    }
    return [];
  }

  private buildCombinedOptimizationPlan(
    farmId: string,
    fertilizerPlan: FertilizerOptimizationPlan | null,
    irrigationPlan: IrrigationOptimizationPlan | null,
    context: FarmContext,
    constraints?: ResourceConstraints
  ): OptimizationPlan {
    const resourceAllocations: ResourceAllocation[] = [];
    const timingRecommendations: OptimizationPlan['timingRecommendations'] = [];
    const expectedOutcomes: OptimizationPlan['expectedOutcomes'] = [];

    if (irrigationPlan) {
      for (const zone of irrigationPlan.zoneOptimizations) {
        resourceAllocations.push({
          allocationId: `alloc_water_${zone.zoneId}_${randomUUID().slice(0, 8)}`,
          resourceType: 'WATER',
          currentUsageAmount: Number((zone.waterRequirements.weeklyRequirement * 1.15).toFixed(2)),
          currentUsageUnit: 'liters/week',
          optimizedUsageAmount: Number(zone.waterRequirements.weeklyRequirement.toFixed(2)),
          optimizedUsageUnit: 'liters/week',
          expectedSavings: Number(zone.performanceMetrics.waterSavings.toFixed(2)),
          confidenceScore: irrigationPlan.confidence,
        });
      }
      expectedOutcomes.push({
        metric: 'Water Savings',
        expectedChange: `${irrigationPlan.totalWaterSavings.toFixed(0)} L`,
      });
    }

    if (fertilizerPlan) {
      for (const rec of fertilizerPlan.fertilizerRecommendations) {
        resourceAllocations.push({
          allocationId: `alloc_fert_${rec.cropId}_${rec.nutrientType}_${randomUUID().slice(0, 8)}`,
          resourceType: 'FERTILIZER',
          currentUsageAmount: Number((rec.applicationRate.totalQuantity * 1.15).toFixed(2)),
          currentUsageUnit: rec.applicationRate.rateUnit,
          optimizedUsageAmount: Number(rec.applicationRate.totalQuantity.toFixed(2)),
          optimizedUsageUnit: rec.applicationRate.rateUnit,
          expectedSavings: Number((rec.costAnalysis.totalCost * 0.15).toFixed(2)),
          confidenceScore: fertilizerPlan.confidence,
        });
      }
      expectedOutcomes.push({
        metric: 'Fertilizer Nutrient Efficiency',
        expectedChange: `${(fertilizerPlan.overallNutrientEfficiency * 100).toFixed(0)}%`,
      });
    }

    const missingData = Array.from(
      new Set([
        ...(fertilizerPlan?.missingInputs ?? []),
        ...(irrigationPlan?.missingInputs ?? []),
      ])
    );

    const limitations = [
      ...(fertilizerPlan?.limitations ?? []),
      ...(irrigationPlan?.limitations ?? []),
    ];

    return {
      farmId,
      planDate: new Date(),
      optimizationGoals: [
        {
          goal: 'Optimize water and nutrient input efficiency for farm crops',
          targetMetric: 'resource_utilization',
          priority: 'HIGH',
        },
        ...(constraints
          ? [
              {
                goal: `Respect budget limit of ${constraints.budget}`,
                targetMetric: 'cost_within_budget',
                priority: 'HIGH',
              },
            ]
          : []),
      ],
      resourceAllocations,
      timingRecommendations,
      expectedOutcomes,
      implementationSchedule: {
        startDate: constraints?.timeframe?.startDate ?? new Date(),
        endDate:
          constraints?.timeframe?.endDate ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        steps: [],
      },
      explainability: {
        calculationMethod: 'HYBRID',
        inputsUsed: {
          farmId,
          cropsCount: context.currentCrops.length,
          budgetConstraint: constraints?.budget,
          soilDataSource: fertilizerPlan?.soilAnalysisResults.soilDataSource,
          irrigationDataSources: irrigationPlan?.dataSources,
        },
        influencingFactors: [],
        explanation: `Combined water & nutrient optimization across ${resourceAllocations.length} allocation item(s).`,
        limitations,
        missingData,
        evidence: {
          confidence: Number(
            (
              ((fertilizerPlan?.confidence ?? 0.5) + (irrigationPlan?.confidence ?? 0.5)) /
              2
            ).toFixed(2)
          ),
          sampleCount: context.iotSensorData?.length ?? 0,
        },
        generatedAt: new Date(),
      },
      details: {
        fertilizerPlanSummary: fertilizerPlan
          ? {
              planId: fertilizerPlan.planId,
              soilDataSource: fertilizerPlan.soilAnalysisResults.soilDataSource,
              totalCostSavings: fertilizerPlan.totalCostSavings,
            }
          : null,
        irrigationPlanSummary: irrigationPlan
          ? {
              planId: irrigationPlan.planId,
              overallWaterEfficiency: irrigationPlan.overallWaterEfficiency,
              totalWaterSavings: irrigationPlan.totalWaterSavings,
              sensorDataQuality: irrigationPlan.sensorDataQuality,
            }
          : null,
      },
    };
  }

  private extractOptimizationRecommendations(
    plan: OptimizationPlan | null,
    fertilizerPlan: FertilizerOptimizationPlan | null,
    irrigationPlan: IrrigationOptimizationPlan | null
  ): OptimizationRecommendation[] {
    if (!plan) return [];

    return (plan.resourceAllocations ?? []).map((allocation) => ({
      recommendationId: `rec_${randomUUID()}`,
      resourceType: allocation.resourceType ?? 'WATER',
      currentUsage: {
        amount: allocation.currentUsageAmount ?? 0,
        unit: allocation.currentUsageUnit ?? 'units',
      },
      optimizedUsage: {
        amount: allocation.optimizedUsageAmount ?? 0,
        unit: allocation.optimizedUsageUnit ?? 'units',
      },
      expectedSavings: allocation.expectedSavings ?? 0,
      implementationSteps: [],
      riskFactors: [],
      priority: allocation.resourceType === 'FERTILIZER' && fertilizerPlan?.missingInputs?.length
        ? 'HIGH'
        : irrigationPlan && (irrigationPlan.missingInputs?.length ?? 0) > 0
          ? 'MEDIUM'
          : 'MEDIUM',
    }));
  }

  private computeRealPerformanceMetrics(
    farmId: string,
    context: FarmContext,
    forecasts: YieldForecast[],
    fertilizerPlan: FertilizerOptimizationPlan | null
  ): PerformanceMetrics {
    const prevYields = context.historicalData?.previousYields ?? [];
    const totalTarget = context.currentCrops.reduce((s, c) => s + (c.targetYield || 0), 0);
    const totalPredicted = forecasts.reduce((s, f) => s + f.predictedYield, 0);
    const totalRecordedYield = prevYields.reduce((s, y) => s + y.actualYieldKg, 0);

    const yieldEfficiency =
      totalTarget > 0 && totalPredicted > 0
        ? Number(Math.max(0, Math.min(1, totalPredicted / totalTarget)).toFixed(2))
        : 0;
    const costEfficiency = fertilizerPlan
      ? Number(Math.max(0, Math.min(1, fertilizerPlan.overallNutrientEfficiency)).toFixed(2))
      : 0;
    const sustainabilityScore = fertilizerPlan
      ? Number(
          Math.max(0, Math.min(1, fertilizerPlan.environmentalImpactAssessment.sustainabilityScore)).toFixed(2)
        )
      : 0;
    const resourceUtilization = Number(((yieldEfficiency + costEfficiency) / 2).toFixed(2));

    const totalFertilizerCost = fertilizerPlan?.costBenefitAnalysis?.totalInvestment;
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    return {
      farmId,
      period: { startDate: periodStart, endDate: periodEnd },
      yieldEfficiency,
      costEfficiency,
      resourceUtilization,
      sustainabilityScore,
      totalYieldKg: totalRecordedYield > 0 ? totalRecordedYield : totalPredicted > 0 ? totalPredicted : undefined,
      totalCost: totalFertilizerCost,
      benchmarkComparison: {
        basis: prevYields.length > 0 ? 'PERSISTED_YIELD_HISTORY' : 'CURRENT_FORECAST_VS_TARGET',
        historicalRecordCount: prevYields.length,
      },
    };
  }

  private async executeSingleAnalysis(
    farmId: string,
    analysisType: AnalysisType,
    context: FarmContext
  ): Promise<PredictionResult> {
    const predictionId = this.generatePredictionId();
    const generatedAt = new Date();
    const validUntil = new Date(generatedAt.getTime() + 24 * 60 * 60 * 1000);

    switch (analysisType) {
      case 'YIELD_PREDICTION': {
        const { forecasts, status } = await this.runYieldPredictionsForContext(context);
        const primary = forecasts[0];
        return {
          predictionId,
          analysisType,
          result: forecasts,
          confidence: primary?.confidenceLevel ?? 0,
          generatedAt,
          validUntil,
          engineName: 'YieldPredictor',
          status: status.status === 'UNAVAILABLE_MISSING_DATA' ? 'UNAVAILABLE' : 'COMPLETED',
          explainability: primary?.explainability,
        };
      }
      case 'GROWTH_FORECAST': {
        const stages = await this.runGrowthPredictionsForContext(context);
        const primary = stages[0];
        return {
          predictionId,
          analysisType,
          result: stages,
          confidence: primary?.stageTransitionConfidence ?? 0,
          generatedAt,
          validUntil,
          engineName: 'GrowthStagePredictor',
          status: stages.length > 0 ? 'COMPLETED' : 'UNAVAILABLE',
        };
      }
      case 'MARKET_ANALYSIS': {
        const market = await this.runMarketAnalysisForContext(context, Boolean(this.repository));
        const unavailable = !market || market.dataSource === 'UNAVAILABLE';
        return {
          predictionId,
          analysisType,
          result: market,
          confidence: market?.confidence ?? 0,
          generatedAt,
          validUntil,
          engineName: 'MarketForecaster',
          status: unavailable ? 'UNAVAILABLE' : 'COMPLETED',
          explainability: {
            calculationMethod: unavailable ? 'UNAVAILABLE' : 'RULE_BASED',
            inputsUsed: {
              farmId,
              persistedPricesCount: context.marketContext?.currentPrices?.length ?? 0,
            },
            influencingFactors: [],
            explanation: unavailable
              ? 'No persisted mandi price history available for farm crop.'
              : `Generated market forecast using ${market?.dataSource}.`,
            limitations: market?.limitations ?? [],
            missingData: market?.missingInputs ?? [],
            evidence: { confidence: market?.confidence ?? 0 },
            generatedAt,
          },
        };
      }
      case 'RISK_ASSESSMENT': {
        const { assessment } = await this.runIntegratedRiskAssessment(
          context,
          72,
          Boolean(this.repository)
        );
        return {
          predictionId,
          analysisType,
          result: assessment,
          confidence: assessment.explainability?.evidence?.confidence ?? 0,
          generatedAt,
          validUntil,
          engineName: 'IntegratedRiskAssessment',
          status: 'COMPLETED',
          explainability: assessment.explainability,
        };
      }
      case 'RESOURCE_OPTIMIZATION': {
        const fert =
          context.currentCrops.length > 0
            ? await this.fertilizerOptimizer.optimizeFertilization(context, 120, {
                strictLabData: Boolean(this.repository),
              })
            : null;
        const irr =
          context.currentCrops.length > 0
            ? await this.smartIrrigationOptimizer.optimizeIrrigation(context, 7)
            : null;
        const plan = this.buildCombinedOptimizationPlan(farmId, fert, irr, context);
        return {
          predictionId,
          analysisType,
          result: plan,
          confidence: plan.explainability?.evidence?.confidence ?? 0,
          generatedAt,
          validUntil,
          engineName: 'ResourceOptimization',
          status: context.currentCrops.length > 0 ? 'COMPLETED' : 'UNAVAILABLE',
          explainability: plan.explainability,
        };
      }
      default:
        throw new IntelligenceError(`Unsupported analysis type: ${analysisType}`, 400);
    }
  }

  private async runLegacyPredictiveEngine(
    farmId: string,
    analysisType: AnalysisType
  ): Promise<PredictionResult | null> {
    const generatedAt = new Date();
    const validUntil = new Date(generatedAt.getTime() + 24 * 60 * 60 * 1000);
    switch (analysisType) {
      case 'YIELD_PREDICTION':
        return {
          predictionId: this.generatePredictionId(),
          analysisType,
          result: await this.predictiveEngine.predictYield(farmId),
          confidence: 0.8,
          generatedAt,
          validUntil,
          engineName: 'CustomPredictiveEngine',
          status: 'COMPLETED',
        };
      case 'GROWTH_FORECAST':
        return {
          predictionId: this.generatePredictionId(),
          analysisType,
          result: await this.predictiveEngine.forecastGrowth(farmId),
          confidence: 0.8,
          generatedAt,
          validUntil,
          engineName: 'CustomPredictiveEngine',
          status: 'COMPLETED',
        };
      case 'MARKET_ANALYSIS':
        return {
          predictionId: this.generatePredictionId(),
          analysisType,
          result: await this.predictiveEngine.analyzeMarket(farmId),
          confidence: 0.75,
          generatedAt,
          validUntil,
          engineName: 'CustomPredictiveEngine',
          status: 'COMPLETED',
        };
      default:
        return null;
    }
  }

  private async persistFarmIntelligence(
    farmId: string,
    intelligence: FarmIntelligence,
    context: FarmContext,
    failedEngines: Array<{ engine: string; error: string }>,
    idempotencyKey?: string
  ): Promise<void> {
    if (!this.repository) return;

    const persistErrors: Array<{ engine: string; error: string }> = [...failedEngines];

    for (const forecast of intelligence.yieldPredictions) {
      try {
        await this.repository.saveYieldForecast(forecast);
      } catch (err) {
        persistErrors.push({ engine: 'saveYieldForecast', error: getErrorMessage(err) });
      }
    }

    if (intelligence.riskAssessment) {
      try {
        await this.repository.saveRiskAssessment(intelligence.riskAssessment, 72);
      } catch (err) {
        persistErrors.push({ engine: 'saveRiskAssessment', error: getErrorMessage(err) });
      }
    }

    if (intelligence.riskAlerts.length > 0) {
      try {
        await this.repository.saveRiskAlerts(farmId, intelligence.riskAlerts);
      } catch (err) {
        persistErrors.push({ engine: 'saveRiskAlerts', error: getErrorMessage(err) });
      }
    }

    if (intelligence.optimizationPlan) {
      try {
        await this.repository.saveOptimizationPlan(intelligence.optimizationPlan, {
          cropId: context.currentCrops[0]?.cropId,
          optimizationType: 'INTEGRATED_RESOURCE',
          recommendations: intelligence.optimizationRecommendations.map((r) => ({
            resourceType: r.resourceType,
            recommendationText: `Optimize ${r.resourceType} usage to ${r.optimizedUsage.amount} ${r.optimizedUsage.unit}`,
            expectedSavings: r.expectedSavings,
            priority: r.priority,
          })),
        });
      } catch (err) {
        persistErrors.push({ engine: 'saveOptimizationPlan', error: getErrorMessage(err) });
      }
    }

    if (intelligence.performanceMetrics.period) {
      try {
        await this.repository.savePerformanceMetrics(intelligence.performanceMetrics);
      } catch (err) {
        persistErrors.push({ engine: 'savePerformanceMetrics', error: getErrorMessage(err) });
      }
    }

    const runStatus: IntelligenceRunRecord['status'] =
      context.currentCrops.length === 0
        ? 'INSUFFICIENT_DATA'
        : persistErrors.length > 0 || (intelligence.missingInputs?.length ?? 0) > 0
          ? 'PARTIAL'
          : 'COMPLETED';

    await this.repository.saveIntelligenceRun({
      runId: intelligence.runId ?? `run_${randomUUID()}`,
      farmId,
      idempotencyKey,
      requestType: 'GENERATE_FARM_INTELLIGENCE',
      status: runStatus,
      engineStatuses: intelligence.engineStatuses ?? {},
      missingInputs: intelligence.missingInputs ?? [],
      failedEngines: persistErrors,
      responsePayload: intelligence as unknown as Record<string, unknown>,
      createdAt: intelligence.generatedAt,
    });
  }

  private hydrateRunPayload(run: IntelligenceRunRecord): FarmIntelligence {
    const payload = run.responsePayload as unknown as FarmIntelligence;
    return {
      ...payload,
      farmId: run.farmId,
      runId: run.runId,
      generatedAt: payload.generatedAt ? new Date(payload.generatedAt) : run.createdAt,
    };
  }

  private buildStandaloneFallbackContext(farmId: string): FarmContext {
    return {
      farmProfile: {
        farmId,
        farmerId: farmId,
        location: { latitude: 28.6139, longitude: 77.209 },
        farmSize: 5,
        soilType: 'LOAM',
        irrigationType: 'DRIP',
        technologyLevel: 'MEDIUM',
        preferredLanguage: 'hi',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      currentCrops: [
        {
          cropId: `${farmId}_default_crop`,
          farmId,
          cropType: 'WHEAT' as CropType,
          variety: 'HD-2967',
          plantingDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
          expectedHarvestDate: new Date(Date.now() + 75 * 24 * 60 * 60 * 1000),
          currentGrowthStage: 'VEGETATIVE',
          areaPlanted: 5,
          targetYield: 1800,
          currentHealth: { score: 0.8 },
        },
      ],
      environmentalData: {
        weather: {} as WeatherData,
        soilConditions: {} as SoilConditions,
        climateData: {},
      },
      historicalData: {
        previousYields: [],
        weatherHistory: [],
        practiceHistory: [],
      },
      iotSensorData: [],
      marketContext: {
        currentPrices: [],
        priceForecasts: [],
        marketTrends: [],
      },
    };
  }

  private computeHorizonDays(constraints?: ResourceConstraints): number {
    if (!constraints?.timeframe) return 30;
    const start = new Date(constraints.timeframe.startDate).getTime();
    const end = new Date(constraints.timeframe.endDate).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return 30;
    }
    return Math.max(1, Math.min(365, Math.ceil((end - start) / (1000 * 60 * 60 * 24))));
  }

  private validateFarmContext(context: FarmContext): void {
    if (!context.farmProfile?.farmId) {
      throw new IntelligenceError('Invalid farm context: missing farm profile', 400);
    }
    if (!context.currentCrops || context.currentCrops.length === 0) {
      throw new IntelligenceError('Invalid farm context: no current crops data', 400);
    }
  }

  private validateSensorData(sensorData: SensorReading[]): SensorReading[] {
    return sensorData.filter((reading) => {
      return Boolean(
        reading &&
          reading.qualityScore >= 0.7 &&
          reading.timestamp &&
          reading.sensorId &&
          reading.readings
      );
    });
  }

  private async processRealTimeRiskAssessment(sensorData: SensorReading[]): Promise<void> {
    console.log(`Processing real-time risk assessment for ${sensorData.length} sensors`);
  }

  private async processRealTimeOptimization(sensorData: SensorReading[]): Promise<void> {
    console.log(`Processing real-time optimization for ${sensorData.length} sensors`);
  }

  private async updatePredictiveModels(sensorData: SensorReading[]): Promise<void> {
    console.log(`Updating predictive models with ${sensorData.length} sensor readings`);
  }

  private calculateOverallRiskScore(riskAssessments: any[]): number {
    const scores = riskAssessments
      .map((r) => (typeof r?.riskScore === 'number' ? r.riskScore * 100 : 25))
      .filter((n) => Number.isFinite(n));
    if (scores.length === 0) return 0;
    return Math.min(100, Math.round(scores.reduce((s, v) => s + v, 0) / scores.length));
  }

  private generatePredictionId(): string {
    return `pred_${randomUUID()}`;
  }
}

class ServiceHealthMonitor {
  private serviceHealth: Map<string, boolean> = new Map();

  constructor() {
    this.serviceHealth.set('predictive', true);
    this.serviceHealth.set('risk', true);
    this.serviceHealth.set('optimization', true);
    this.serviceHealth.set('collaborative', true);
  }

  isServiceHealthy(serviceName: string): boolean {
    return this.serviceHealth.get(serviceName) ?? false;
  }

  setServiceHealth(serviceName: string, isHealthy: boolean): void {
    this.serviceHealth.set(serviceName, isHealthy);
  }

  getAllServiceHealth(): Record<string, boolean> {
    return Object.fromEntries(this.serviceHealth);
  }
}

class IntelligenceConfigManager {
  private config: Map<string, any> = new Map();

  constructor() {
    this.loadDefaultConfig();
  }

  private loadDefaultConfig(): void {
    this.config.set('prediction_accuracy_threshold', 0.8);
    this.config.set('risk_alert_threshold', 0.7);
    this.config.set('optimization_improvement_threshold', 0.1);
    this.config.set('sensor_quality_threshold', 0.7);
  }

  getConfig(key: string): any {
    return this.config.get(key);
  }

  setConfig(key: string, value: any): void {
    this.config.set(key, value);
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

export class IntelligenceError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number = 500) {
    super(message);
    this.name = 'IntelligenceError';
    this.statusCode = statusCode;
  }
}
