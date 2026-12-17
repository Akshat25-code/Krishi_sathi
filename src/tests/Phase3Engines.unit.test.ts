import {
  FarmContext,
  CropType,
  GrowthStage,
  SensorType,
} from '../types/intelligence';
import { MLInfrastructureManager, defaultMLInfrastructureConfig } from '../ml/MLInfrastructure';
import { YieldPredictor } from '../services/YieldPredictor';
import { GrowthStagePredictor, defaultGrowthStagePredictorConfig } from '../services/GrowthStagePredictor';
import { FertilizerOptimizer, defaultFertilizerOptimizerConfig } from '../services/FertilizerOptimizer';
import {
  SmartIrrigationOptimizer,
  defaultSmartIrrigationOptimizerConfig,
} from '../services/SmartIrrigationOptimizer';
import { MarketForecaster, MarketForecasterConfig } from '../services/MarketForecaster';
import { MarketRiskAssessor, defaultMarketRiskAssessorConfig } from '../services/MarketRiskAssessor';
import { WeatherRiskService, defaultWeatherRiskAnalyzerConfig } from '../services/WeatherRiskAnalyzer';
import { PestDiseaseScreeningAdapter } from '../services/PestDiseaseScreeningAdapter';
import { IntelligenceOrchestrator } from '../services/IntelligenceOrchestrator';

function makeSparseFarmContext(farmId: string = 'unit_farm_01'): FarmContext {
  return {
    farmProfile: {
      farmId,
      farmerId: 'farmer_unit_01',
      location: { latitude: 30.9, longitude: 75.85, altitude: 250 },
      farmSize: 6,
      soilType: { texture: 'LOAM', region: 'NORTH_INDIA' },
      irrigationType: { system: 'DRIP' },
      technologyLevel: { tier: 'MEDIUM' },
      preferredLanguage: 'hi',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    currentCrops: [
      {
        cropId: 'unit_crop_wheat',
        farmId,
        cropType: 'WHEAT' as CropType,
        variety: 'HD-2967',
        plantingDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
        expectedHarvestDate: new Date(Date.now() + 80 * 24 * 60 * 60 * 1000),
        currentGrowthStage: 'VEGETATIVE' as GrowthStage,
        areaPlanted: 4,
        targetYield: 7200,
        currentHealth: { score: 0.8 },
      },
    ],
    environmentalData: {
      weather: {},
      soilConditions: {},
      climateData: { region: 'NORTH_INDIA' },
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

function makeRichFarmContext(farmId: string = 'unit_farm_rich'): FarmContext {
  const ctx = makeSparseFarmContext(farmId);
  ctx.environmentalData.weather = {
    temperatureC: 42.5,
    tempMinC: 27,
    tempMaxC: 43,
    humidityPct: 86,
    rainfallMm: 0,
    windSpeedKmh: 22,
    observedAt: new Date(),
    source: 'SUPPLIED',
    forecastDays: [
      {
        date: new Date(Date.now() + 24 * 60 * 60 * 1000),
        tempMinC: 28,
        tempMaxC: 42,
        humidityPct: 84,
        rainfallMm: 0,
        windSpeedKmh: 18,
      },
    ],
  };
  ctx.environmentalData.soilConditions = {
    ph: 5.5,
    nitrogenPpm: 30,
    phosphorusPpm: 16,
    potassiumPpm: 130,
    organicMatterPct: 2.1,
    latestSampleDate: new Date(),
  };
  ctx.iotSensorData = [
    {
      sensorId: 'sensor_moisture_01',
      farmId,
      sensorType: 'SOIL_MOISTURE' as SensorType,
      location: { latitude: 30.9, longitude: 75.85 },
      timestamp: new Date(),
      readings: {
        soilMoisture: 18,
        soilPH: 5.6,
        temperature: 41.5,
        humidity: 85,
      },
      qualityScore: 0.94,
      calibrationStatus: { status: 'CALIBRATED' },
    },
  ];
  ctx.historicalData.previousYields = [
    {
      cropType: 'WHEAT',
      harvestYear: 2025,
      actualYieldKg: 6800,
      areaPlantedAcres: 4,
    },
    {
      cropType: 'WHEAT',
      harvestYear: 2024,
      actualYieldKg: 6400,
      areaPlantedAcres: 4,
    },
  ];
  ctx.marketContext.currentPrices = Array.from({ length: 10 }, (_, idx) => ({
    cropType: 'WHEAT',
    region: 'NORTH_INDIA',
    date: new Date(Date.now() - (10 - idx) * 24 * 60 * 60 * 1000),
    price: 2300 + idx * 25,
    volume: 1500,
    source: 'AGMARKNET_TEST',
  }));
  return ctx;
}

describe('Phase 3 Analytical Engines - Determinism, Missing-Data & Error Isolation', () => {
  let ml: MLInfrastructureManager;
  let yieldPredictor: YieldPredictor;
  let growthPredictor: GrowthStagePredictor;
  let fertilizerOptimizer: FertilizerOptimizer;
  let irrigationOptimizer: SmartIrrigationOptimizer;
  let marketForecaster: MarketForecaster;
  let marketRiskAssessor: MarketRiskAssessor;
  let weatherRiskService: WeatherRiskService;
  let pestDiseaseAdapter: PestDiseaseScreeningAdapter;

  beforeEach(() => {
    ml = new MLInfrastructureManager({
      ...defaultMLInfrastructureConfig,
      enablePerformanceMonitoring: false,
      enableModelCaching: false,
    });
    yieldPredictor = new YieldPredictor(ml, {
      maxConcurrentPredictions: 5,
      predictionCacheSize: 50,
      modelMonitoringIntervalMs: 3600000,
      maxDaysSinceTraining: 180,
      enableHistoricalComparison: true,
      enableScenarioGeneration: true,
    });
    growthPredictor = new GrowthStagePredictor(ml, defaultGrowthStagePredictorConfig);
    fertilizerOptimizer = new FertilizerOptimizer(ml, defaultFertilizerOptimizerConfig);
    irrigationOptimizer = new SmartIrrigationOptimizer(ml, defaultSmartIrrigationOptimizerConfig);
    const mConfig: MarketForecasterConfig = {
      forecastHorizonDays: 30,
      priceUpdateIntervalMs: 3600000,
      monitoringIntervalMs: 3600000,
      enableRealTimeMonitoring: false,
      volatilityThreshold: 0.3,
      confidenceThreshold: 0.7,
      strictMarketDataOnly: true,
    };
    marketForecaster = new MarketForecaster(ml, mConfig);
    marketRiskAssessor = new MarketRiskAssessor(ml, {
      ...defaultMarketRiskAssessorConfig,
      enableRealTimeMonitoring: false,
    });
    weatherRiskService = new WeatherRiskService(ml, defaultWeatherRiskAnalyzerConfig);
    pestDiseaseAdapter = new PestDiseaseScreeningAdapter();
  });

  afterEach(() => {
    yieldPredictor.destroy();
    fertilizerOptimizer.stopAutomatedOptimization();
    marketForecaster.destroy();
    marketRiskAssessor.stopRealTimeMonitoring();
    ml.destroy();
  });

  it('produces 100% deterministic outputs across repeated runs (zero Math.random inference)', async () => {
    const rich = makeRichFarmContext();

    const y1 = await yieldPredictor.predictYield({
      farmContext: rich,
      cropId: 'unit_crop_wheat',
      predictionHorizon: 30,
      includeScenarios: true,
      includeRecommendations: true,
    });
    const y2 = await yieldPredictor.predictYield({
      farmContext: rich,
      cropId: 'unit_crop_wheat',
      predictionHorizon: 30,
      includeScenarios: true,
      includeRecommendations: true,
    });

    expect(y1.predictedYield).toBe(y2.predictedYield);
    expect(y1.confidenceLevel).toBe(y2.confidenceLevel);
    expect(y1.explainability?.missingData).toEqual([]);

    const g1 = await growthPredictor.predictGrowthStage(rich, 'unit_crop_wheat');
    const g2 = await growthPredictor.predictGrowthStage(rich, 'unit_crop_wheat');
    expect(g1.currentStageProgress).toBe(g2.currentStageProgress);
    expect(g1.stageTransitionConfidence).toBe(g2.stageTransitionConfidence);

    const mf1 = await marketForecaster.forecastFromPersistedHistory(
      'WHEAT',
      'NORTH_INDIA',
      rich.marketContext.currentPrices,
      14
    );
    const mf2 = await marketForecaster.forecastFromPersistedHistory(
      'WHEAT',
      'NORTH_INDIA',
      rich.marketContext.currentPrices,
      14
    );
    expect(mf1.dataSource).toBe('PERSISTED_PRICE_HISTORY');
    expect(mf1.priceForecasts.map((p) => p.predictedPrice)).toEqual(
      mf2.priceForecasts.map((p) => p.predictedPrice)
    );
  });

  it('explicitly discloses missing inputs instead of fabricating lab, sensor, weather, yield, or mandi data', async () => {
    const sparse = makeSparseFarmContext();

    // 1. Fertilizer strictLabData=true without soil lab records
    const fertPlan = await fertilizerOptimizer.optimizeFertilization(sparse, 120, {
      strictLabData: true,
    });
    expect(fertPlan.soilAnalysisResults.soilDataSource).toBe('NO_LAB_DATA');
    expect(fertPlan.soilAnalysisResults.laboratoryResults).toHaveLength(0);
    expect(fertPlan.missingInputs).toEqual(
      expect.arrayContaining(['ph', 'nitrogen_ppm', 'phosphorus_ppm', 'potassium_ppm'])
    );
    expect(fertPlan.confidence).toBeLessThanOrEqual(0.45);

    // 2. SmartIrrigation without sensors or weather
    const irrPlan = await irrigationOptimizer.optimizeIrrigation(sparse, 7);
    expect(irrPlan.missingInputs).toEqual(
      expect.arrayContaining(['soil_moisture_sensor', 'weather_forecast'])
    );
    expect(irrPlan.sensorDataQuality).toBe(0);

    // 3. YieldPredictor discloses missing telemetry/history rather than inventing history
    const yForecast = await yieldPredictor.predictYield({
      farmContext: sparse,
      cropId: 'unit_crop_wheat',
      predictionHorizon: 30,
      includeScenarios: false,
      includeRecommendations: false,
    });
    expect(yForecast.explainability?.missingData).toEqual(
      expect.arrayContaining([
        'weather_or_temperature_observations',
        'soil_moisture_sensors',
        'soil_lab_results',
        'historical_yield_records',
      ])
    );
    const strictHist = await yieldPredictor.getHistoricalYieldTrends(
      'unit_farm_01',
      'WHEAT',
      3,
      []
    );
    expect(strictHist).toEqual([]);

    // 4. MarketForecaster and MarketRiskAssessor refuse to invent mandi prices
    const mktForecast = await marketForecaster.forecastFromPersistedHistory(
      'WHEAT',
      'NORTH_INDIA',
      [],
      30
    );
    expect(mktForecast.dataSource).toBe('UNAVAILABLE');
    expect(mktForecast.priceForecasts).toHaveLength(0);
    expect(mktForecast.confidence).toBe(0);

    const mktRisk = await marketRiskAssessor.assessMarketRisks(sparse, true, {
      strictMarketDataOnly: true,
    });
    expect(mktRisk.dataSource).toBe('UNAVAILABLE');
    expect(mktRisk.overallMarketRisk).toBe(0);
    expect(mktRisk.confidence).toBe(0);

    // 5. WeatherRiskService returns explicit UNAVAILABLE_MISSING_DATA when no weather/sensors exist
    const weatherRisk = await weatherRiskService.analyzeWeatherRisks(sparse, 72);
    expect(weatherRisk.riskLevel).toBe('UNAVAILABLE');
    expect(weatherRisk.status.status).toBe('UNAVAILABLE_MISSING_DATA');
  });

  it('triggers weather threats and cautious microclimate screening from real measurements while keeping pest/disease NOT_CONFIGURED', async () => {
    const rich = makeRichFarmContext();

    const weatherRisk = await weatherRiskService.analyzeWeatherRisks(rich, 72);
    expect(weatherRisk.riskLevel).not.toBe('UNAVAILABLE');
    expect(weatherRisk.threats.some((t) => t.threatType === 'WEATHER_HEAT_WAVE')).toBe(true);
    expect(weatherRisk.threats.some((t) => t.threatType === 'WEATHER_DROUGHT')).toBe(true);

    // Warm/moderate + high humidity window (26°C, 86% RH) triggers cautious fungal precondition alert
    const humidContext = makeRichFarmContext('unit_farm_humid');
    humidContext.environmentalData.weather = {
      ...humidContext.environmentalData.weather,
      temperatureC: 26,
      humidityPct: 86,
    };
    humidContext.iotSensorData = [
      {
        ...humidContext.iotSensorData[0],
        readings: { ...humidContext.iotSensorData[0].readings, temperature: 25.5, humidity: 87 },
      },
    ];

    const pestScreening = pestDiseaseAdapter.evaluateMicroclimatePreconditions(humidContext);
    expect(pestScreening.diseaseStatus.status).toBe('NOT_CONFIGURED');
    expect(pestScreening.pestStatus.status).toBe('NOT_CONFIGURED');
    expect(pestScreening.satelliteStatus.status).toBe('NOT_CONFIGURED');
    expect(pestScreening.microclimatePreconditionRiskScore).toBeGreaterThan(50);
    expect(pestScreening.threats.some((t) => t.threatType === 'DISEASE_MICROCLIMATE_PRECONDITION')).toBe(true);
  });

  it('isolates single-engine failures inside IntelligenceOrchestrator without corrupting remaining results', async () => {
    const failingYield = {
      predictYield: jest.fn().mockRejectedValue(new Error('Simulated yield failure')),
      destroy: jest.fn(),
    } as unknown as YieldPredictor;

    const orchestrator = new IntelligenceOrchestrator({
      mlInfrastructure: ml,
      yieldPredictor: failingYield,
      growthStagePredictor: growthPredictor,
      fertilizerOptimizer,
      smartIrrigationOptimizer: irrigationOptimizer,
      marketForecaster,
      marketRiskAssessor,
      weatherRiskService,
      pestDiseaseAdapter,
    });

    const rich = makeRichFarmContext();
    const res = await orchestrator.generateFarmIntelligence('unit_farm_rich', rich);

    expect(res.yieldPredictions).toEqual([]);
    expect(res.engineStatuses?.yieldPrediction.status).toBe('FAILED');
    expect(res.engineStatuses?.yieldPrediction.error).toContain('Simulated yield failure');
    expect(res.fertilizerPlan).toBeDefined();
    expect(res.irrigationPlan).toBeDefined();
    expect(res.riskAssessment).toBeDefined();
    expect(res.explainability?.limitations.some((l) => l.includes('yieldPrediction'))).toBe(true);

    orchestrator.destroy();
  });
});
