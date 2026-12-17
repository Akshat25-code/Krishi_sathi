import dotenv from 'dotenv';
import { join, resolve } from 'path';
import { Pool } from 'pg';
import { createDatabasePool } from '../config/database';
import { MigrationRunner } from '../database/migrationRunner';
import { IntelligenceRepository } from '../repositories/IntelligenceRepository';
import { IntelligenceOrchestrator } from '../services/IntelligenceOrchestrator';
import { CropData, FarmProfile, SensorReading } from '../types/intelligence';

jest.setTimeout(30000);

const PROJECT_ROOT = resolve(__dirname, '../..');
if (!process.env.TEST_DATABASE_URL) {
  dotenv.config({ path: join(PROJECT_ROOT, '.env.test') });
}

function getSafeTestDatabaseUrl(): string {
  const url = (process.env.TEST_DATABASE_URL ?? '').trim();
  if (!url) {
    throw new Error('TEST_DATABASE_URL must be set for Phase 3 PostgreSQL integration tests');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.includes('test')) {
    throw new Error(`Refusing schema reset on non-test database "${dbName}"`);
  }
  return url;
}

const TEST_DB_URL = getSafeTestDatabaseUrl();

async function resetPublicSchema(pool: Pool): Promise<void> {
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE');
  await pool.query('CREATE SCHEMA public');
  await pool.query('GRANT ALL ON SCHEMA public TO CURRENT_USER');
}

describe('Phase 3 Intelligence Integration (PostgreSQL 17 TEST_DATABASE_URL)', () => {
  let pool: Pool;
  let repo: IntelligenceRepository;
  let orchestrator: IntelligenceOrchestrator;

  beforeAll(async () => {
    pool = createDatabasePool(TEST_DB_URL);
    await resetPublicSchema(pool);
    const runner = new MigrationRunner(pool);
    await runner.runMigrations();
    // Verify migration repeatability with 003 applied
    await runner.runMigrations();
    const status = await runner.getMigrationStatus();
    expect(status.executed.map((m) => m.id)).toEqual([
      '001_create_intelligence_tables',
      '002_phase2_reliability_repairs',
      '003_intelligence_engine_integration',
    ]);

    repo = new IntelligenceRepository(pool);
    orchestrator = new IntelligenceOrchestrator({ repository: repo });
  });

  afterAll(async () => {
    orchestrator?.destroy();
    if (pool && !pool.ended) {
      await pool.end();
    }
  });

  it('persists and loads domain tables (soil lab, yield history, weather, market prices, community insights) with strict farm scoping', async () => {
    const farmA: FarmProfile = {
      farmId: 'farm_p3_alpha',
      farmerId: 'farmer_alpha',
      location: { latitude: 30.901, longitude: 75.8573, altitude: 244 },
      farmSize: 8,
      soilType: { texture: 'LOAM', region: 'PUNJAB' },
      irrigationType: { system: 'DRIP' },
      technologyLevel: { tier: 'HIGH' },
      preferredLanguage: 'hi',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const farmB: FarmProfile = {
      ...farmA,
      farmId: 'farm_p3_beta',
      farmerId: 'farmer_beta',
    };

    await repo.createFarmProfile(farmA);
    await repo.createFarmProfile(farmB);

    const cropA: CropData = {
      cropId: 'crop_p3_wheat_a',
      farmId: 'farm_p3_alpha',
      cropType: 'WHEAT',
      variety: 'HD-3086',
      plantingDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      expectedHarvestDate: new Date(Date.now() + 75 * 24 * 60 * 60 * 1000),
      currentGrowthStage: 'VEGETATIVE',
      areaPlanted: 5,
      targetYield: 9500,
      currentHealth: { score: 0.88 },
    };
    await repo.createCropData(cropA, 'farm_p3_alpha');

    // Cross-farm crop ownership check on yield history
    await expect(
      repo.saveCropYieldHistory({
        historyId: 'bad_cross_farm',
        farmId: 'farm_p3_beta',
        cropId: 'crop_p3_wheat_a',
        cropType: 'WHEAT',
        harvestYear: 2025,
        actualYieldKg: 4000,
      })
    ).rejects.toThrow(/does not belong to farm/);

    await repo.saveSoilTestResult({
      sampleId: 'soil_p3_a1',
      farmId: 'farm_p3_alpha',
      sampleDate: new Date(),
      ph: 5.7,
      organicMatterPct: 2.2,
      nitrogenPpm: 35,
      phosphorusPpm: 18,
      potassiumPpm: 160,
      laboratoryName: 'Ludhiana Soil Lab',
    });

    await repo.saveCropYieldHistory({
      historyId: 'hist_p3_a1',
      farmId: 'farm_p3_alpha',
      cropId: 'crop_p3_wheat_a',
      cropType: 'WHEAT',
      harvestYear: 2025,
      actualYieldKg: 9000,
      areaPlantedAcres: 5,
    });

    await repo.saveWeatherObservation({
      observationId: 'wobs_p3_a1',
      farmId: 'farm_p3_alpha',
      observedAt: new Date(),
      source: 'LOCAL_STATION',
      isForecast: false,
      temperatureC: 41.5,
      tempMinC: 26,
      tempMaxC: 42,
      humidityPct: 83,
      rainfallMm: 0,
      windSpeedKmh: 18,
    });

    const priceDate1 = new Date('2026-03-01');
    const priceDate2 = new Date('2026-03-02');
    await repo.saveMarketPriceBatch([
      {
        cropType: 'WHEAT',
        region: 'PUNJAB',
        mandiName: 'Khanna Mandi',
        recordedDate: priceDate1,
        pricePerQuintal: 2425,
        volumeQuintals: 1200,
      },
      {
        cropType: 'WHEAT',
        region: 'PUNJAB',
        mandiName: 'Khanna Mandi',
        recordedDate: priceDate2,
        pricePerQuintal: 2480,
        volumeQuintals: 1400,
      },
    ]);
    // Upsert duplicate entry updates cleanly instead of failing
    await repo.saveMarketPriceBatch([
      {
        cropType: 'WHEAT',
        region: 'PUNJAB',
        mandiName: 'Khanna Mandi',
        recordedDate: priceDate2,
        pricePerQuintal: 2510,
        volumeQuintals: 1500,
      },
    ]);

    const readings: SensorReading[] = [
      {
        sensorId: 'sensor_p3_a1',
        farmId: 'farm_p3_alpha',
        sensorType: 'SOIL_MOISTURE',
        location: { latitude: 30.901, longitude: 75.8573 },
        timestamp: new Date(),
        readings: { soilMoisture: 19, temperature: 41.2, humidity: 83, soilPH: 5.7 },
        qualityScore: 0.95,
        calibrationStatus: { status: 'CALIBRATED' },
      },
    ];
    await orchestrator.processRealTimeData(readings, 'farm_p3_alpha');

    await repo.saveCommunityInsight({
      insightId: 'insight_p3_punjab_wheat',
      practiceType: 'IRRIGATION',
      successRate: 0.87,
      averageImprovement: 14.5,
      applicableConditions: [],
      farmerTestimonials: [],
      implementationGuide: { summary: 'Evening drip split during heat spikes' },
      region: 'PUNJAB',
      cropType: 'WHEAT',
    });

    const ctxA = await repo.loadFarmIntelligenceContext('farm_p3_alpha');
    expect(ctxA).not.toBeNull();
    expect(ctxA!.currentCrops).toHaveLength(1);
    expect(ctxA!.environmentalData.soilConditions.phosphorusPpm).toBe(18);
    expect(ctxA!.historicalData.previousYields).toHaveLength(1);
    expect(ctxA!.environmentalData.weather.temperatureC).toBe(41.5);
    expect(ctxA!.marketContext.currentPrices).toHaveLength(2);
    expect(ctxA!.marketContext.currentPrices[1].price).toBe(2510);
    expect(ctxA!.iotSensorData).toHaveLength(1);

    const ctxB = await repo.loadFarmIntelligenceContext('farm_p3_beta');
    expect(ctxB!.currentCrops).toHaveLength(0);
    expect(ctxB!.iotSensorData).toHaveLength(0);
    expect(ctxB!.historicalData.previousYields).toHaveLength(0);
    expect(ctxB!.environmentalData.soilConditions.samples).toHaveLength(0);
  });

  it('executes full orchestrator intelligence from PostgreSQL data, persists results, honors idempotency, and isolates farms', async () => {
    const first = await orchestrator.generateFarmIntelligence('farm_p3_alpha', undefined, {
      idempotencyKey: 'p3-run-001',
    });

    expect(first.farmId).toBe('farm_p3_alpha');
    expect(first.yieldPredictions).toHaveLength(1);
    expect(first.yieldPredictions[0].cropId).toBe('crop_p3_wheat_a');
    expect(first.yieldPredictions[0].predictedYield).toBeGreaterThan(0);
    expect(first.yieldPredictions[0].explainability?.missingData).toEqual([]);
    expect(first.fertilizerPlan.soilAnalysisResults.soilDataSource).toBe('LABORATORY_RESULTS');
    expect(first.riskAssessment?.immediateThreats.some((t) => t.threatType?.includes('HEAT'))).toBe(
      true
    );
    expect(first.engineStatuses?.diseaseRiskDetector.status).toBe('NOT_CONFIGURED');
    expect(first.collaborativeInsights).toHaveLength(1);

    // Repeat with same idempotency key returns identical persisted run without duplicate insert
    const second = await orchestrator.generateFarmIntelligence('farm_p3_alpha', undefined, {
      idempotencyKey: 'p3-run-001',
    });
    expect(second.runId).toBe(first.runId);

    const historyA = await orchestrator.getFarmIntelligenceHistory('farm_p3_alpha');
    expect(historyA.runs).toHaveLength(1);
    expect(historyA.yieldForecasts.length).toBeGreaterThanOrEqual(1);
    expect(historyA.riskAssessments.length).toBeGreaterThanOrEqual(1);
    expect(historyA.optimizationPlans.length).toBeGreaterThanOrEqual(1);

    // Farm B has completely isolated history and missing-data readiness status
    const historyB = await orchestrator.getFarmIntelligenceHistory('farm_p3_beta');
    expect(historyB.runs).toHaveLength(0);
    expect(historyB.yieldForecasts).toHaveLength(0);
    expect(historyB.riskAssessments).toHaveLength(0);
    expect(historyB.optimizationPlans).toHaveLength(0);

    const statusB = await orchestrator.getFarmIntelligenceStatus('farm_p3_beta');
    expect(statusB.farmExists).toBe(true);
    expect(statusB.missingInputs).toEqual(
      expect.arrayContaining(['current_crops', 'soil_test_results', 'weather_observations'])
    );
    expect(statusB.incompleteModules.some((m) => m.moduleName === 'DiseaseRiskDetector')).toBe(true);

    // Cross-farm context injection rejected
    await expect(
      orchestrator.generateFarmIntelligence('farm_p3_alpha', {
        farmProfile: {
          farmId: 'farm_p3_beta',
          farmerId: 'x',
          location: { latitude: 0, longitude: 0 },
          farmSize: 1,
          soilType: 'LOAM',
          irrigationType: 'DRIP',
          technologyLevel: 'LOW',
          preferredLanguage: 'hi',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        currentCrops: [],
        environmentalData: { weather: {}, soilConditions: {}, climateData: {} },
        historicalData: { previousYields: [], weatherHistory: [], practiceHistory: [] },
        iotSensorData: [],
        marketContext: { currentPrices: [], priceForecasts: [], marketTrends: [] },
      })
    ).rejects.toThrow(/Cross-farm access denied/);

    // Missing farm 404
    await expect(orchestrator.generateFarmIntelligence('nonexistent_farm_999')).rejects.toThrow(
      /not found/
    );
  });
});
