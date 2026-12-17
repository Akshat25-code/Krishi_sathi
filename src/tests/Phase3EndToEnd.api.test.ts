import dotenv from 'dotenv';
import http from 'http';
import { AddressInfo } from 'net';
import { join, resolve } from 'path';
import { Pool } from 'pg';

jest.setTimeout(30000);

const PROJECT_ROOT = resolve(__dirname, '../..');
if (!process.env.TEST_DATABASE_URL) {
  dotenv.config({ path: join(PROJECT_ROOT, '.env.test') });
}

function getSafeTestDatabaseUrl(): string {
  const url = (process.env.TEST_DATABASE_URL ?? '').trim();
  if (!url) {
    throw new Error('TEST_DATABASE_URL must be set for Phase 3 E2E API tests');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.includes('test')) {
    throw new Error(`Refusing E2E test execution against non-test database "${dbName}"`);
  }
  return url;
}

function httpJsonRequest(
  baseUrl: string,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {}
): Promise<{ status: number; body: any }> {
  return new Promise((resolvePromise, reject) => {
    const url = new URL(path, baseUrl);
    const payload = body !== undefined ? JSON.stringify(body) : undefined;
    const req = http.request(
      url,
      {
        method,
        agent: false,
        headers: {
          Connection: 'close',
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }
            : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          try {
            resolvePromise({
              status: res.statusCode ?? 0,
              body: text ? JSON.parse(text) : null,
            });
          } catch (err) {
            reject(new Error(`Invalid JSON response (${res.statusCode}): ${text}`));
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

describe('Phase 3 End-to-End Intelligence API (Express + PostgreSQL 17)', () => {
  const testDbUrl = getSafeTestDatabaseUrl();
  let server: http.Server;
  let baseUrl: string;
  let closeDatabaseConnectionsFn: () => Promise<void>;
  let destroyIntelligenceServicesFn: () => void;

  beforeAll(async () => {
    // Bind DATABASE_URL strictly to isolated disposable test DB before importing server/pool modules
    process.env.DATABASE_URL = testDbUrl;
    if (!process.env.OPENAI_API_KEY) {
      process.env.OPENAI_API_KEY = 'test-key-not-used-in-phase3';
    }

    const { createDatabasePool, closeDatabaseConnections } = require('../config/database');
    const { MigrationRunner } = require('../database/migrationRunner');
    closeDatabaseConnectionsFn = closeDatabaseConnections;

    const setupPool: Pool = createDatabasePool(testDbUrl);
    try {
      await setupPool.query('DROP SCHEMA IF EXISTS public CASCADE');
      await setupPool.query('CREATE SCHEMA public');
      await setupPool.query('GRANT ALL ON SCHEMA public TO CURRENT_USER');
      const runner = new MigrationRunner(setupPool);
      await runner.runMigrations();
    } finally {
      await setupPool.end();
    }

    const { app } = require('../index');
    const {
      initializeIntelligenceServices,
      destroyIntelligenceServices,
    } = require('../config/intelligence');
    destroyIntelligenceServicesFn = destroyIntelligenceServices;

    initializeIntelligenceServices();
    server = http.createServer(app);
    await new Promise<void>((resolvePromise) => {
      server.listen(0, '127.0.0.1', () => resolvePromise());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
    if (destroyIntelligenceServicesFn) {
      destroyIntelligenceServicesFn();
    }
    if (closeDatabaseConnectionsFn) {
      await closeDatabaseConnectionsFn();
    }
  });

  it('runs complete farm lifecycle over HTTP, persists outputs in PostgreSQL, and enforces cross-farm isolation', async () => {
    // 1. Check /api/intelligence/status
    const sysStatus = await httpJsonRequest(baseUrl, 'GET', '/api/intelligence/status');
    expect(sysStatus.status).toBe(200);
    expect(sysStatus.body.data.postgresqlConnectedRepository).toBe(true);
    expect(Array.isArray(sysStatus.body.data.incompleteModules)).toBe(true);

    // 2. Create Farm Alpha and Farm Beta
    const createAlpha = await httpJsonRequest(baseUrl, 'POST', '/api/intelligence/farms', {
      farmId: 'farm_alpha_e2e',
      farmerId: 'farmer_alpha_e2e',
      location: { latitude: 29.0588, longitude: 76.0856, altitude: 220 },
      farmSize: 10,
      soilType: { texture: 'LOAM', region: 'HARYANA' },
      irrigationType: { system: 'DRIP' },
      technologyLevel: { tier: 'HIGH' },
      preferredLanguage: 'hi',
    });
    expect(createAlpha.status).toBe(201);

    const createBeta = await httpJsonRequest(baseUrl, 'POST', '/api/intelligence/farms', {
      farmId: 'farm_beta_e2e',
      farmerId: 'farmer_beta_e2e',
      location: { latitude: 19.7515, longitude: 75.7139, altitude: 400 },
      farmSize: 4,
      soilType: { texture: 'CLAY', region: 'MAHARASHTRA' },
      irrigationType: { system: 'SPRINKLER' },
      technologyLevel: { tier: 'LOW' },
      preferredLanguage: 'mr',
    });
    expect(createBeta.status).toBe(201);

    // 3. Reject cross-farm crop payload
    const badCrop = await httpJsonRequest(
      baseUrl,
      'POST',
      '/api/intelligence/farms/farm_alpha_e2e/crops',
      {
        cropId: 'crop_bad_e2e',
        farmId: 'farm_beta_e2e',
        cropType: 'WHEAT',
        variety: 'HD-2967',
        plantingDate: '2026-01-10',
        expectedHarvestDate: '2026-05-10',
        currentGrowthStage: 'VEGETATIVE',
        areaPlanted: 4,
        targetYield: 7000,
      }
    );
    expect(badCrop.status).toBe(403);

    // 4. Add crop and full telemetry for Farm Alpha
    const addCrop = await httpJsonRequest(
      baseUrl,
      'POST',
      '/api/intelligence/farms/farm_alpha_e2e/crops',
      {
        cropId: 'crop_alpha_wheat',
        cropType: 'WHEAT',
        variety: 'HD-2967',
        plantingDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
        expectedHarvestDate: new Date(Date.now() + 80 * 24 * 60 * 60 * 1000).toISOString(),
        currentGrowthStage: 'VEGETATIVE',
        areaPlanted: 6,
        targetYield: 10800,
      }
    );
    expect(addCrop.status).toBe(201);

    const addSoil = await httpJsonRequest(
      baseUrl,
      'POST',
      '/api/intelligence/farms/farm_alpha_e2e/soil-tests',
      {
        ph: 6.4,
        organicMatterPct: 2.5,
        nitrogenPpm: 42,
        phosphorusPpm: 20,
        potassiumPpm: 185,
        laboratoryName: 'Karnal Soil Testing Center',
      }
    );
    expect(addSoil.status).toBe(201);

    const addYieldHist = await httpJsonRequest(
      baseUrl,
      'POST',
      '/api/intelligence/farms/farm_alpha_e2e/yield-history',
      {
        cropId: 'crop_alpha_wheat',
        cropType: 'WHEAT',
        harvestYear: 2025,
        actualYieldKg: 10200,
        areaPlantedAcres: 6,
      }
    );
    expect(addYieldHist.status).toBe(201);

    const addWeather = await httpJsonRequest(
      baseUrl,
      'POST',
      '/api/intelligence/farms/farm_alpha_e2e/weather-observations',
      {
        temperatureC: 26.5,
        tempMinC: 18,
        tempMaxC: 31,
        humidityPct: 58,
        rainfallMm: 2,
        windSpeedKmh: 10,
      }
    );
    expect(addWeather.status).toBe(201);

    const addSensors = await httpJsonRequest(baseUrl, 'POST', '/api/intelligence/sensor-data', {
      farmId: 'farm_alpha_e2e',
      sensorData: [
        {
          sensorId: 'e2e_sensor_alpha_1',
          sensorType: 'SOIL_MOISTURE',
          location: { latitude: 29.0588, longitude: 76.0856 },
          timestamp: new Date().toISOString(),
          readings: { soilMoisture: 24, soilPH: 6.4, temperature: 27, humidity: 60 },
          qualityScore: 0.92,
          calibrationStatus: { status: 'CALIBRATED' },
        },
      ],
    });
    expect(addSensors.status).toBe(200);

    const addMarket = await httpJsonRequest(baseUrl, 'POST', '/api/intelligence/market-prices', [
      {
        cropType: 'WHEAT',
        region: 'HARYANA',
        mandiName: 'Karnal',
        recordedDate: '2026-03-01',
        pricePerQuintal: 2380,
        volumeQuintals: 900,
      },
      {
        cropType: 'WHEAT',
        region: 'HARYANA',
        mandiName: 'Karnal',
        recordedDate: '2026-03-02',
        pricePerQuintal: 2430,
        volumeQuintals: 950,
      },
      {
        cropType: 'WHEAT',
        region: 'HARYANA',
        mandiName: 'Karnal',
        recordedDate: '2026-03-03',
        pricePerQuintal: 2465,
        volumeQuintals: 1050,
      },
    ]);
    expect(addMarket.status).toBe(201);

    // 5. Generate intelligence strictly from persisted PostgreSQL records
    const genRes = await httpJsonRequest(
      baseUrl,
      'POST',
      '/api/intelligence/generate',
      { farmId: 'farm_alpha_e2e', idempotencyKey: 'e2e-alpha-1' }
    );
    expect(genRes.status).toBe(200);
    expect(genRes.body.data.farmId).toBe('farm_alpha_e2e');
    expect(genRes.body.data.yieldPredictions[0].cropId).toBe('crop_alpha_wheat');
    expect(genRes.body.data.yieldPredictions[0].predictedYield).toBeGreaterThan(0);
    expect(genRes.body.data.fertilizerPlan.soilAnalysisResults.soilDataSource).toBe(
      'LABORATORY_RESULTS'
    );
    expect(genRes.body.data.marketIntelligence.dataSource).toBe('PERSISTED_PRICE_HISTORY');
    expect(genRes.body.data.explainability.explanation).toBeTruthy();

    // 6. Query every dedicated domain endpoint for Farm Alpha
    const [
      historyRes,
      yieldRes,
      fertRes,
      irrRes,
      riskRes,
      mktRes,
      statusRes,
      predictRes,
    ] = await Promise.all([
      httpJsonRequest(baseUrl, 'GET', '/api/intelligence/farms/farm_alpha_e2e/history'),
      httpJsonRequest(baseUrl, 'GET', '/api/intelligence/farms/farm_alpha_e2e/yield-predictions'),
      httpJsonRequest(
        baseUrl,
        'GET',
        '/api/intelligence/farms/farm_alpha_e2e/fertilizer-recommendations'
      ),
      httpJsonRequest(
        baseUrl,
        'GET',
        '/api/intelligence/farms/farm_alpha_e2e/irrigation-recommendations'
      ),
      httpJsonRequest(baseUrl, 'GET', '/api/intelligence/farms/farm_alpha_e2e/risk-assessments'),
      httpJsonRequest(
        baseUrl,
        'GET',
        '/api/intelligence/farms/farm_alpha_e2e/market-intelligence'
      ),
      httpJsonRequest(baseUrl, 'GET', '/api/intelligence/farms/farm_alpha_e2e/status'),
      httpJsonRequest(baseUrl, 'POST', '/api/intelligence/predict', {
        farmId: 'farm_alpha_e2e',
        analysisType: 'YIELD_PREDICTION',
      }),
    ]);

    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.runs.length).toBeGreaterThanOrEqual(1);
    expect(historyRes.body.data.yieldForecasts.length).toBeGreaterThanOrEqual(1);

    expect(yieldRes.status).toBe(200);
    expect(yieldRes.body.data.persistedHistory).toHaveLength(1);
    expect(yieldRes.body.data.forecasts[0].cropId).toBe('crop_alpha_wheat');

    expect(fertRes.status).toBe(200);
    expect(fertRes.body.data.persistedSoilTests).toBe(1);

    expect(irrRes.status).toBe(200);
    expect(irrRes.body.data.sensorReadingsCount).toBe(1);

    expect(riskRes.status).toBe(200);
    expect(riskRes.body.data.latestAssessment.engineStatuses.pestRiskAnalyzer.status).toBe(
      'NOT_CONFIGURED'
    );

    expect(mktRes.status).toBe(200);
    expect(mktRes.body.data.forecasts[0].dataSource).toBe('PERSISTED_PRICE_HISTORY');

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.dataInventory.cropsCount).toBe(1);
    expect(statusRes.body.data.dataInventory.soilTestsCount).toBe(1);

    expect(predictRes.status).toBe(200);
    expect(predictRes.body.data.analysisType).toBe('YIELD_PREDICTION');

    // 7. Cross-farm isolation: Farm Beta receives zero Farm Alpha data; nonexistent farm returns 404
    const betaHistory = await httpJsonRequest(
      baseUrl,
      'GET',
      '/api/intelligence/farms/farm_beta_e2e/history'
    );
    expect(betaHistory.status).toBe(200);
    expect(betaHistory.body.data.runs).toHaveLength(0);
    expect(betaHistory.body.data.yieldForecasts).toHaveLength(0);

    const betaYield = await httpJsonRequest(
      baseUrl,
      'GET',
      '/api/intelligence/farms/farm_beta_e2e/yield-predictions'
    );
    expect(betaYield.status).toBe(200);
    expect(betaYield.body.data.forecasts).toHaveLength(0);
    expect(betaYield.body.data.explainability.missingData).toContain('current_crops');

    const missingFarm = await httpJsonRequest(
      baseUrl,
      'GET',
      '/api/intelligence/farms/does_not_exist_404/status'
    );
    expect(missingFarm.status).toBe(404);
  });
});
