import dotenv from 'dotenv';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { Pool } from 'pg';
import {
  closeDatabaseConnections,
  createDatabasePool,
  createRedisClient,
  initializeDatabase,
  validatePostgresConfig,
  withTransaction,
} from '../config/database';
import {
  BaselineReconciliationRequiredError,
  MigrationDirectoryError,
  MigrationDriftError,
  MigrationRunner,
  inspectDatabaseCompatibility,
} from '../database/migrationRunner';
import { IntelligenceRepository } from '../repositories/IntelligenceRepository';
import {
  CropData,
  FarmProfile,
  PerformanceMetrics,
  SensorReading,
  YieldForecast,
} from '../types/intelligence';

jest.setTimeout(30000);

const PROJECT_ROOT = resolve(__dirname, '../..');
const MIGRATIONS_DIR = resolve(__dirname, '../database/migrations');

if (!process.env.TEST_DATABASE_URL) {
  dotenv.config({ path: join(PROJECT_ROOT, '.env.test') });
}

function getSafeTestDatabaseUrl(): string {
  const url = (process.env.TEST_DATABASE_URL ?? '').trim();
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL must be set to run PostgreSQL reliability integration tests'
    );
  }
  const parsed = new URL(url);
  const dbName = parsed.pathname.replace(/^\/+/, '');
  if (!dbName.includes('test')) {
    throw new Error(
      `Refusing destructive schema tests on non-test database "${dbName}"`
    );
  }
  return url;
}

const TEST_DB_URL = getSafeTestDatabaseUrl();

async function resetPublicSchema(pool: Pool): Promise<void> {
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE');
  await pool.query('CREATE SCHEMA public');
  await pool.query('GRANT ALL ON SCHEMA public TO CURRENT_USER');
}

describe('PostgreSQL Reliability Integration (PostgreSQL 17 TEST_DATABASE_URL)', () => {
  const activePools: Pool[] = [];
  const tempDirs: string[] = [];

  function trackPool(pool: Pool): Pool {
    activePools.push(pool);
    return pool;
  }

  function makeTempDir(prefix: string): string {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  afterAll(async () => {
    for (const p of activePools) {
      if (!p.ended) {
        await p.end();
      }
    }
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    await closeDatabaseConnections();
  });

  describe('1. Config Validation, Lifecycle Separation & Missing Directory Guards', () => {
    it('validates PostgreSQL connection configuration strictly', () => {
      expect(() => validatePostgresConfig('')).toThrow('DATABASE_URL is required');
      expect(() => validatePostgresConfig('not-a-url')).toThrow('not a valid URL');
      expect(() => validatePostgresConfig('mysql://user:pass@localhost:3306/db')).toThrow(
        'postgresql:// or postgres://'
      );
      expect(() => validatePostgresConfig('postgresql://user:pass@localhost:55432')).toThrow(
        'must specify a database name'
      );

      expect(() =>
        validatePostgresConfig(TEST_DB_URL, { PG_POOL_MAX: '0' } as NodeJS.ProcessEnv)
      ).toThrow('PG_POOL_MAX');

      const settings = validatePostgresConfig(TEST_DB_URL, {
        NODE_ENV: 'test',
        PG_POOL_MAX: '12',
        PG_IDLE_TIMEOUT_MS: '15000',
        PG_CONNECTION_TIMEOUT_MS: '4000',
      } as NodeJS.ProcessEnv);

      expect(settings.max).toBe(12);
      expect(settings.idleTimeoutMillis).toBe(15000);
      expect(settings.connectionTimeoutMillis).toBe(4000);
      expect(settings.ssl).toBe(false);
    });

    it('distinguishes PostgreSQL readiness from optional Redis failures cleanly', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 5 }));
      const unreachableRedis = createRedisClient('redis://127.0.0.1:63999');
      await resetPublicSchema(testPool);

      const originalRedisUrl = process.env.REDIS_URL;
      process.env.REDIS_URL = 'redis://127.0.0.1:63999';

      try {
        const result = await initializeDatabase({
          targetPool: testPool,
          targetRedis: unreachableRedis,
          runMigrations: true,
          connectRedis: true,
          migrationsPath: MIGRATIONS_DIR,
        });

        expect(result.postgresReady).toBe(true);
        expect(result.readiness.postgres.connected).toBe(true);
        expect(result.readiness.postgres.migrated).toBe(true);
        expect(result.redisReady).toBe(false);
        expect(result.readiness.redis.connected).toBe(false);
        expect(result.readiness.status).toBe('DEGRADED');
      } finally {
        process.env.REDIS_URL = originalRedisUrl;
        await closeDatabaseConnections(testPool, unreachableRedis);
      }
    });

    it('throws MigrationDirectoryError when migrations directory is missing', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 2 }));
      const runner = new MigrationRunner(
        testPool,
        join(MIGRATIONS_DIR, '__non_existent_folder__')
      );

      await expect(runner.runMigrations()).rejects.toThrow(MigrationDirectoryError);
      await testPool.end();
    });

    it('rethrows genuine PostgreSQL errors in getExecutedMigrations instead of returning empty array', async () => {
      const unreachablePool = trackPool(
        new Pool({
          connectionString: 'postgresql://invalid:invalid@127.0.0.1:1/nonexistent',
          connectionTimeoutMillis: 1000,
        })
      );
      const runner = new MigrationRunner(unreachablePool, MIGRATIONS_DIR);

      await expect(runner.getExecutedMigrations()).rejects.toThrow();
      await unreachablePool.end();
    });
  });

  describe('2. Fresh Installation, Repeatability, Concurrency & Drift Detection', () => {
    it('classifies a clean DB as FRESH without mutating it, applies 001 and 002, and stays idempotent', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 5 }));
      await resetPublicSchema(testPool);

      const runner = new MigrationRunner(testPool, MIGRATIONS_DIR);

      const preflightBefore = await inspectDatabaseCompatibility(testPool, MIGRATIONS_DIR);
      expect(preflightBefore.category).toBe('FRESH');
      expect(preflightBefore.hasMigrationsTable).toBe(false);
      expect(preflightBefore.existingTables).toEqual([]);

      // Ensure read-only preflight did not create schema_migrations
      const checkTableRes = await testPool.query(
        `SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists`
      );
      expect(checkTableRes.rows[0].exists).toBe(false);

      // Run migrations (001 + 002)
      await runner.runMigrations();

      const statusAfter = await runner.getMigrationStatus();
      expect(statusAfter.category).toBe('EXISTING_WITH_HISTORY');
      expect(statusAfter.pending).toEqual([]);
      expect(statusAfter.executed.map((m) => m.id)).toEqual([
        '001_create_intelligence_tables',
        '002_phase2_reliability_repairs',
        '003_intelligence_engine_integration',
      ]);

      // Verify normalized SHA-256 checksums stored
      for (const executed of statusAfter.executed) {
        expect(executed.checksum).toMatch(/^[0-9a-f]{64}$/);
      }

      // Repeat execution should succeed cleanly with 0 pending changes
      await runner.runMigrations();
      const postRepeatAudit = await runner.inspectDatabaseCompatibility();
      expect(postRepeatAudit.pendingMigrations).toEqual([]);
      expect(postRepeatAudit.driftDetected).toEqual([]);
      expect(postRepeatAudit.checksumAudit.every((a) => a.status === 'MATCH')).toBe(true);

      // Verify critical repaired schema objects in PostgreSQL catalog
      const farmCols = await testPool.query(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'farm_profiles'
           AND column_name IN ('soil_type', 'irrigation_type', 'technology_level')
         ORDER BY column_name`
      );
      expect(farmCols.rows).toEqual([
        { column_name: 'irrigation_type', data_type: 'jsonb' },
        { column_name: 'soil_type', data_type: 'jsonb' },
        { column_name: 'technology_level', data_type: 'jsonb' },
      ]);

      const perfCols = await testPool.query(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'performance_metrics'
           AND column_name IN ('benchmark_comparison', 'updated_at')
         ORDER BY column_name`
      );
      expect(perfCols.rows.map((r) => r.column_name)).toEqual([
        'benchmark_comparison',
        'updated_at',
      ]);

      const predIndex = await testPool.query(
        `SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_prediction_results_valid'`
      );
      expect(predIndex.rows).toHaveLength(1);
      expect(predIndex.rows[0].indexdef).not.toMatch(/CURRENT_TIMESTAMP/i);

      const sensorPartitions = await testPool.query(
        `SELECT inhrelid::regclass::text AS part_name, pg_get_expr(c.relpartbound, c.oid) AS bound_expr
         FROM pg_inherits i
         JOIN pg_class c ON c.oid = i.inhrelid
         WHERE i.inhparent = 'public.sensor_readings'::regclass`
      );
      expect(sensorPartitions.rows.some((r) => r.bound_expr === 'DEFAULT')).toBe(true);

      await testPool.end();
    });

    it('serializes concurrent migration execution via advisory lock and releases locks cleanly', async () => {
      const poolA = trackPool(createDatabasePool(TEST_DB_URL, { max: 2 }));
      const poolB = trackPool(createDatabasePool(TEST_DB_URL, { max: 2 }));
      await resetPublicSchema(poolA);

      const runnerA = new MigrationRunner(poolA, MIGRATIONS_DIR);
      const runnerB = new MigrationRunner(poolB, MIGRATIONS_DIR);

      await Promise.all([runnerA.runMigrations(), runnerB.runMigrations()]);

      const migrations = await poolA.query(
        `SELECT migration_id FROM schema_migrations ORDER BY id ASC`
      );
      expect(migrations.rows.map((r) => r.migration_id)).toEqual([
        '001_create_intelligence_tables',
        '002_phase2_reliability_repairs',
        '003_intelligence_engine_integration',
      ]);

      const heldLocks = await poolA.query(
        `SELECT COUNT(*)::int AS cnt FROM pg_locks WHERE locktype = 'advisory' AND objid = 941028371`
      );
      expect(heldLocks.rows[0].cnt).toBe(0);

      await poolA.end();
      await poolB.end();
    });

    it('detects migration drift when applied migration content changes on disk', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 2 }));
      await resetPublicSchema(testPool);

      const tempMigDir = makeTempDir('krishi-drift-');
      copyFileSync(
        join(MIGRATIONS_DIR, '001_create_intelligence_tables.sql'),
        join(tempMigDir, '001_create_intelligence_tables.sql')
      );
      copyFileSync(
        join(MIGRATIONS_DIR, '002_phase2_reliability_repairs.sql'),
        join(tempMigDir, '002_phase2_reliability_repairs.sql')
      );

      const runner = new MigrationRunner(testPool, tempMigDir);
      await runner.runMigrations();

      // Simulate post-apply modification to 002 on disk
      const original002 = readFileSync(
        join(tempMigDir, '002_phase2_reliability_repairs.sql'),
        'utf8'
      );
      writeFileSync(
        join(tempMigDir, '002_phase2_reliability_repairs.sql'),
        `${original002}\n-- tampered comment\n`,
        'utf8'
      );

      const report = await runner.inspectDatabaseCompatibility();
      expect(report.driftDetected).toHaveLength(1);
      expect(report.driftDetected[0].filename).toBe('002_phase2_reliability_repairs.sql');

      await expect(runner.runMigrations()).rejects.toThrow(MigrationDriftError);
      await testPool.end();
    });

    it('discovers compiled SQL migrations inside dist/database/migrations cleanly', async () => {
      const distRunnerPath = join(PROJECT_ROOT, 'dist', 'database', 'migrationRunner.js');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const distModule = require(distRunnerPath) as typeof import('../database/migrationRunner');

      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 2 }));
      const distRunner = new distModule.MigrationRunner(testPool);
      const files = distRunner.getMigrationFiles();

      expect(files).toEqual([
        '001_create_intelligence_tables.sql',
        '002_phase2_reliability_repairs.sql',
        '003_intelligence_engine_integration.sql',
      ]);
      await testPool.end();
    });
  });

  describe('3. Existing Database Upgrade Simulation & Category C Reconciliation Safety', () => {
    it('upgrades Category B pre-Phase-2B DB cleanly, preserving legacy history checksum and plain-string farm values', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 4 }));
      await resetPublicSchema(testPool);

      // Reconstruct pre-Phase-2B schema (001 without line 361 invalid predicate) + legacy tracking row
      const baseSql = readFileSync(
        join(MIGRATIONS_DIR, '001_create_intelligence_tables.sql'),
        'utf8'
      );
      await testPool.query(baseSql);
      await testPool.query('DROP INDEX IF EXISTS idx_prediction_results_valid');

      const runner = new MigrationRunner(testPool, MIGRATIONS_DIR);
      await runner.initializeMigrationsTable();

      const legacyExecutedAt = new Date('2025-11-01T10:00:00.000Z');
      await testPool.query(
        `INSERT INTO schema_migrations (migration_id, migration_name, filename, executed_at, checksum)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          '001_create_intelligence_tables',
          'Create Intelligence Tables',
          '001_create_intelligence_tables.sql',
          legacyExecutedAt,
          '511c8382',
        ]
      );

      // Insert pre-existing user records covering plain strings, numeric/boolean-looking strings,
      // serialized JSON objects/arrays, empty strings, literal JSON null, and SQL NULL
      await testPool.query(
        `INSERT INTO farm_profiles (
           farm_id, farmer_id, farm_name, location_latitude, location_longitude,
           farm_size_acres, soil_type, irrigation_type, technology_level, preferred_language
         ) VALUES
         ('legacy_farm_plain', 'farmer_1', 'Legacy Plain Farm', 29.9, 76.8, 4.5, 'LOAMY_CLAY', 'DRIP', 'BASIC', 'hi'),
         ('legacy_farm_json', 'farmer_2', 'Legacy JSON Farm', 30.1, 75.9, 8.0, '{"type":"BLACK_SOIL"}', '["DRIP","SPRINKLER"]', '{"tier":"HIGH"}', 'pa'),
         ('legacy_farm_scalars', 'farmer_3', 'Legacy Scalar Strings', 30.2, 76.0, 5.0, '123', 'true', '   ', 'en'),
         ('legacy_farm_nulls', 'farmer_4', 'Legacy Nulls', 30.3, 76.1, 6.0, 'null', '', NULL, 'hi')`
      );

      // Preflight must classify as EXISTING_WITH_HISTORY with legacy-compatible 001 checksum
      const preflight = await runner.inspectDatabaseCompatibility();
      expect(preflight.category).toBe('EXISTING_WITH_HISTORY');
      expect(preflight.pendingMigrations).toEqual([
        '002_phase2_reliability_repairs.sql',
        '003_intelligence_engine_integration.sql',
      ]);
      expect(preflight.checksumAudit[0].status).toBe('LEGACY_COMPATIBLE');
      expect(preflight.driftDetected).toEqual([]);

      // Run upgrade migration 002 + 003
      await runner.runMigrations();

      // Verify migration 001 record & legacy checksum were NOT overwritten
      const historyRows = await testPool.query(
        `SELECT migration_id, executed_at, checksum FROM schema_migrations ORDER BY id ASC`
      );
      expect(historyRows.rows).toHaveLength(3);
      expect(historyRows.rows[0].migration_id).toBe('001_create_intelligence_tables');
      expect(historyRows.rows[0].checksum).toBe('511c8382');
      expect(new Date(historyRows.rows[0].executed_at).toISOString()).toBe(
        legacyExecutedAt.toISOString()
      );
      expect(historyRows.rows[1].migration_id).toBe('002_phase2_reliability_repairs');
      expect(historyRows.rows[2].migration_id).toBe('003_intelligence_engine_integration');

      // Verify preserved legacy plain strings, arrays, objects, numeric/boolean strings, and nulls
      const repo = new IntelligenceRepository(testPool);
      const plainFarm = await repo.getFarmProfile('legacy_farm_plain');
      const jsonFarm = await repo.getFarmProfile('legacy_farm_json');
      const scalarFarm = await repo.getFarmProfile('legacy_farm_scalars');
      const nullFarm = await repo.getFarmProfile('legacy_farm_nulls');

      expect(plainFarm).not.toBeNull();
      expect(plainFarm!.soilType).toBe('LOAMY_CLAY');
      expect(plainFarm!.irrigationType).toBe('DRIP');
      expect(plainFarm!.technologyLevel).toBe('BASIC');

      expect(jsonFarm).not.toBeNull();
      expect(jsonFarm!.soilType).toEqual({ type: 'BLACK_SOIL' });
      expect(jsonFarm!.irrigationType).toEqual(['DRIP', 'SPRINKLER']);
      expect(jsonFarm!.technologyLevel).toEqual({ tier: 'HIGH' });

      expect(scalarFarm).not.toBeNull();
      expect(scalarFarm!.soilType).toBe('123');
      expect(scalarFarm!.irrigationType).toBe('true');
      expect(scalarFarm!.technologyLevel).toEqual({});

      expect(nullFarm).not.toBeNull();
      expect(nullFarm!.soilType).toEqual({});
      expect(nullFarm!.irrigationType).toEqual({});
      expect(nullFarm!.technologyLevel).toEqual({});

      // Also verify direct runtime JSONB numbers and booleans roundtrip cleanly
      const jsonPrimitiveFarm = await repo.createFarmProfile({
        farmId: 'farm_json_primitives',
        farmerId: 'farmer_5',
        location: { latitude: 28.7, longitude: 77.1 },
        farmSize: 3.5,
        soilType: 42,
        irrigationType: true,
        technologyLevel: ['SENSORS', 'DRIP'],
        preferredLanguage: 'en',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      expect(jsonPrimitiveFarm.soilType).toBe(42);
      expect(jsonPrimitiveFarm.irrigationType).toBe(true);
      expect(jsonPrimitiveFarm.technologyLevel).toEqual(['SENSORS', 'DRIP']);

      await testPool.end();
    });

    it('halts cleanly without deleting conflicting duplicate sensor_readings or performance_metrics', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 3 }));
      await resetPublicSchema(testPool);

      const baseSql = readFileSync(
        join(MIGRATIONS_DIR, '001_create_intelligence_tables.sql'),
        'utf8'
      );
      await testPool.query(baseSql);

      const runner = new MigrationRunner(testPool, MIGRATIONS_DIR);
      await runner.initializeMigrationsTable();
      await testPool.query(
        `INSERT INTO schema_migrations (migration_id, migration_name, filename, checksum)
         VALUES ('001_create_intelligence_tables', 'Create Intelligence Tables', '001_create_intelligence_tables.sql', '511c8382')`
      );

      await testPool.query(
        `INSERT INTO farm_profiles (farm_id, farmer_id, farm_name, location_latitude, location_longitude, farm_size_acres)
         VALUES ('conflict_farm_01', 'farmer_c', 'Conflict Farm', 29.5, 76.5, 5.0);
         INSERT INTO iot_devices (device_id, farm_id, device_type, device_name)
         VALUES ('conflict_dev_01', 'conflict_farm_01', 'SOIL_MOISTURE', 'Conflict Device');`
      );

      // 1) Insert conflicting sensor readings sharing (reading_id, timestamp) with differing measurements
      const dupTs = new Date();
      await testPool.query(
        `INSERT INTO sensor_readings (reading_id, device_id, timestamp, soil_moisture, quality_score)
         VALUES
           ('conflict_reading_01', 'conflict_dev_01', $1, 31.50, 0.90),
           ('conflict_reading_01', 'conflict_dev_01', $1, 49.75, 0.95)`,
        [dupTs]
      );

      await expect(runner.runMigrations()).rejects.toThrow(/conflicting duplicate/i);

      // Both conflicting sensor rows must remain preserved (zero silent deletion)
      const sensorRows = await testPool.query(
        `SELECT soil_moisture FROM sensor_readings WHERE reading_id = 'conflict_reading_01' ORDER BY soil_moisture ASC`
      );
      expect(sensorRows.rows.map((r) => Number(r.soil_moisture))).toEqual([31.5, 49.75]);

      // Remove conflicting sensor row, then test conflicting performance_metrics rows
      await testPool.query(
        `DELETE FROM sensor_readings WHERE reading_id = 'conflict_reading_01' AND soil_moisture = 49.75`
      );
      await testPool.query(
        `INSERT INTO performance_metrics (metric_id, farm_id, period_start, period_end, yield_efficiency)
         VALUES
           ('m_c_1', 'conflict_farm_01', '2026-01-01', '2026-03-31', 0.72),
           ('m_c_2', 'conflict_farm_01', '2026-01-01', '2026-03-31', 0.88)`
      );

      await expect(runner.runMigrations()).rejects.toThrow(/conflicting duplicate/i);

      const metricRows = await testPool.query(
        `SELECT yield_efficiency FROM performance_metrics WHERE farm_id = 'conflict_farm_01' ORDER BY yield_efficiency ASC`
      );
      expect(metricRows.rows.map((r) => Number(r.yield_efficiency))).toEqual([0.72, 0.88]);

      // Reconcile performance metrics to exact duplicate, then verify exact duplicates collapse safely
      await testPool.query(
        `UPDATE performance_metrics SET yield_efficiency = 0.72 WHERE metric_id = 'm_c_2'`
      );
      await runner.runMigrations();

      const finalMetrics = await testPool.query(
        `SELECT COUNT(*)::int AS cnt FROM performance_metrics WHERE farm_id = 'conflict_farm_01'`
      );
      expect(finalMetrics.rows[0].cnt).toBe(1);

      await testPool.end();
    });

    it('safely splits rows out of sensor_readings_default when creating future monthly partitions', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 3 }));
      await resetPublicSchema(testPool);
      const runner = new MigrationRunner(testPool, MIGRATIONS_DIR);
      await runner.runMigrations();

      const repo = new IntelligenceRepository(testPool);
      await repo.createFarmProfile({
        farmId: 'part_farm_01',
        farmerId: 'farmer_p',
        location: { latitude: 30.0, longitude: 75.0 },
        farmSize: 10,
        soilType: {},
        irrigationType: {},
        technologyLevel: {},
        preferredLanguage: 'en',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await repo.registerIoTDevice({
        deviceId: 'part_dev_01',
        farmId: 'part_farm_01',
        deviceType: 'TEMPERATURE_SENSOR',
        location: { latitude: 30.0, longitude: 75.0 },
      });

      // Pick a future month well past +12 months so it routes to sensor_readings_default
      const futureDate = new Date();
      futureDate.setUTCMonth(futureDate.getUTCMonth() + 18, 15);
      futureDate.setUTCHours(10, 0, 0, 0);

      await repo.saveSensorReadings([
        {
          sensorId: 'part_dev_01',
          sensorType: 'TEMPERATURE',
          location: { latitude: 30.0, longitude: 75.0 },
          timestamp: futureDate,
          readings: { temperature: 33.25 },
          qualityScore: 0.99,
          calibrationStatus: { status: 'CALIBRATED' },
        },
      ]);

      const beforeSplitPart = await testPool.query(
        `SELECT tableoid::regclass::text AS part_name FROM sensor_readings WHERE device_id = 'part_dev_01'`
      );
      expect(beforeSplitPart.rows[0].part_name).toBe('sensor_readings_default');

      // Calling with move_default_rows=false must raise cleanly instead of silently failing
      await expect(
        testPool.query(`SELECT * FROM public.maintain_sensor_readings_partition($1, false)`, [
          futureDate,
        ])
      ).rejects.toThrow(/existing row\(s\) in default partition/i);

      // Calling with move_default_rows=true safely moves row into new monthly partition
      const splitRes = await testPool.query(
        `SELECT * FROM public.maintain_sensor_readings_partition($1, true)`,
        [futureDate]
      );
      expect(splitRes.rows[0].action).toBe('CREATED_AND_MIGRATED_DEFAULT_ROWS');
      expect(splitRes.rows[0].moved_rows).toBe(1);

      const afterSplitPart = await testPool.query(
        `SELECT tableoid::regclass::text AS part_name, temperature FROM sensor_readings WHERE device_id = 'part_dev_01'`
      );
      expect(afterSplitPart.rows).toHaveLength(1);
      expect(afterSplitPart.rows[0].part_name).toBe(splitRes.rows[0].partition_name);
      expect(Number(afterSplitPart.rows[0].temperature)).toBe(33.25);

      // Re-running is idempotent
      const repeatRes = await testPool.query(
        `SELECT * FROM public.maintain_sensor_readings_partition($1, true)`,
        [futureDate]
      );
      expect(repeatRes.rows[0].action).toBe('SKIPPED_OVERLAP');

      await testPool.end();
    });

    it('blocks Category C manually provisioned DB until operator approves baseline reconciliation and all tables match', async () => {
      const testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 3 }));
      await resetPublicSchema(testPool);

      // Manually create only 2 domain tables without schema_migrations
      await testPool.query(`
        CREATE TABLE farm_profiles (
          id UUID PRIMARY KEY,
          farm_id VARCHAR(255) UNIQUE NOT NULL
        );
        CREATE TABLE crop_data (
          id UUID PRIMARY KEY,
          crop_id VARCHAR(255) UNIQUE NOT NULL
        );
      `);

      const runner = new MigrationRunner(testPool, MIGRATIONS_DIR);
      const report = await runner.inspectDatabaseCompatibility();

      expect(report.category).toBe('MANUAL_MISSING_HISTORY');
      expect(report.requiresOperatorApproval).toBe(true);
      expect(report.matchedBaselineTables).toEqual(['farm_profiles', 'crop_data']);
      expect(report.missingBaselineTables).toHaveLength(16);

      // Must refuse automatic migration or unapproved/partial reconciliation
      await expect(runner.runMigrations()).rejects.toThrow(
        BaselineReconciliationRequiredError
      );
      await expect(
        runner.reconcileBaselineMigration({ approvedByOperator: false })
      ).rejects.toThrow('Operator approval is required');
      await expect(
        runner.reconcileBaselineMigration({ approvedByOperator: true })
      ).rejects.toThrow('missing expected baseline tables');

      // Now install complete manual 001 tables without schema_migrations, then reconcile explicitly
      await resetPublicSchema(testPool);
      const baseSql = readFileSync(
        join(MIGRATIONS_DIR, '001_create_intelligence_tables.sql'),
        'utf8'
      );
      await testPool.query(baseSql);
      await testPool.query('DROP INDEX IF EXISTS idx_prediction_results_valid');

      await runner.reconcileBaselineMigration({ approvedByOperator: true });
      await runner.runMigrations();

      const status = await runner.getMigrationStatus();
      expect(status.category).toBe('EXISTING_WITH_HISTORY');
      expect(status.executed.map((m) => m.id)).toEqual([
        '001_create_intelligence_tables',
        '002_phase2_reliability_repairs',
        '003_intelligence_engine_integration',
      ]);

      await testPool.end();
    });
  });

  describe('4. IntelligenceRepository End-to-End Persistence, Transactions & Rollback', () => {
    let testPool: Pool;
    let repo: IntelligenceRepository;

    beforeAll(async () => {
      testPool = trackPool(createDatabasePool(TEST_DB_URL, { max: 5 }));
      await resetPublicSchema(testPool);
      const runner = new MigrationRunner(testPool, MIGRATIONS_DIR);
      await runner.runMigrations();
      repo = new IntelligenceRepository(testPool);
    });

    it('supports FarmProfile CRUD, rich JSONB parsing, and partial JSON updates', async () => {
      const farmProfile: FarmProfile = {
        farmId: 'farm_pb_ludhiana_001',
        farmerId: 'farmer_pb_001',
        location: { latitude: 30.900965, longitude: 75.857276, altitude: 247.5 },
        farmSize: 12.5,
        soilType: { primary: 'Alluvial Loam', ph: 7.2, organicCarbon: 0.65 } as any,
        irrigationType: { method: 'DRIP', source: 'TUBEWELL', automated: true } as any,
        technologyLevel: { tier: 'ADVANCED', sensors: ['SOIL_MOISTURE_SENSOR'] } as any,
        preferredLanguage: 'pa',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const created = await repo.createFarmProfile(farmProfile);
      expect(created.farmId).toBe('farm_pb_ludhiana_001');
      expect(typeof created.location.latitude).toBe('number');
      expect(created.location.altitude).toBe(247.5);
      expect(created.farmSize).toBe(12.5);
      expect(created.soilType).toEqual({
        primary: 'Alluvial Loam',
        ph: 7.2,
        organicCarbon: 0.65,
      });

      const updated = await repo.updateFarmProfile('farm_pb_ludhiana_001', {
        farmSize: 14.25,
        soilType: { primary: 'Sandy Loam', ph: 7.0 } as any,
        irrigationType: { method: 'SPRINKLER', automated: false } as any,
        technologyLevel: { tier: 'PRECISION' } as any,
        preferredLanguage: 'hi',
      });

      expect(updated).not.toBeNull();
      expect(updated!.farmSize).toBe(14.25);
      expect(updated!.preferredLanguage).toBe('hi');
      expect(updated!.soilType).toEqual({ primary: 'Sandy Loam', ph: 7.0 });
      expect(updated!.irrigationType).toEqual({ method: 'SPRINKLER', automated: false });
      expect(updated!.technologyLevel).toEqual({ tier: 'PRECISION' });
    });

    it('creates crops strictly with explicit farmId (supporting compound IDs and rejecting implicit guesses)', async () => {
      const cropWithoutFarm: CropData = {
        cropId: 'crop_wheat_rabi_001',
        cropType: 'WHEAT',
        variety: 'PBW-826',
        plantingDate: new Date('2025-11-10T00:00:00.000Z'),
        expectedHarvestDate: new Date('2026-04-12T00:00:00.000Z'),
        currentGrowthStage: 'VEGETATIVE',
        areaPlanted: 6.5,
        targetYield: 13500,
        currentHealth: { score: 0.91 } as any,
      };

      await expect(repo.createCropData(cropWithoutFarm)).rejects.toThrow(
        'Explicit farmId is required'
      );

      const savedCrop = await repo.createCropData(
        { ...cropWithoutFarm, farmId: 'farm_pb_ludhiana_001' }
      );
      expect(savedCrop.cropId).toBe('crop_wheat_rabi_001');
      expect(savedCrop.farmId).toBe('farm_pb_ludhiana_001');
      expect(typeof savedCrop.areaPlanted).toBe('number');
      expect(typeof (savedCrop.currentHealth as { score: number }).score).toBe('number');
      expect((savedCrop.currentHealth as { score: number }).score).toBe(0.91);

      const crops = await repo.getCropsByFarmId('farm_pb_ludhiana_001');
      expect(crops).toHaveLength(1);
      expect(crops[0].cropId).toBe('crop_wheat_rabi_001');
    });

    it('persists yield forecasts with UUIDs, normalized ISO dates, integer rounded implementation hours, and high ROI', async () => {
      const forecastInput: YieldForecast = {
        cropId: 'crop_wheat_rabi_001',
        forecastDate: '2026-12-18T06:00:00.000Z' as unknown as Date,
        predictedYield: 14250.75,
        confidenceLevel: 0.875,
        influencingFactors: [
          {
            factor: 'Soil Nitrogen',
            impact: 0.42,
            description: 'Adequate top-dressing nitrogen',
            actionable: true,
          },
        ],
        scenarioAnalysis: [],
        recommendations: [
          {
            action: 'Apply balanced foliar zinc spray',
            expectedImpact: 450,
            costBenefit: {
              totalCost: 1200,
              expectedBenefit: 19200,
              roi: 1500.5, // > 999.99 (tests widened precision)
              paybackPeriod: 30,
              riskLevel: 'LOW',
            },
            urgency: 'HIGH',
            implementationSteps: [
              {
                stepNumber: 1,
                description: 'Prepare zinc sulfate solution',
                estimatedTime: 45,
                requiredResources: ['Zinc Sulfate'],
              },
              {
                stepNumber: 2,
                description: 'Spray during early morning',
                estimatedTime: 45, // 90 mins total -> 2 hours integer
                requiredResources: ['Knapsack Sprayer'],
              },
            ],
          },
        ],
      };

      await repo.saveYieldForecast(forecastInput);

      const forecastRows = await testPool.query(
        `SELECT forecast_id, confidence_level FROM yield_forecasts WHERE crop_id = $1`,
        ['crop_wheat_rabi_001']
      );
      expect(forecastRows.rows[0].forecast_id).toMatch(/^forecast_[0-9a-f-]{36}$/);
      expect(Number(forecastRows.rows[0].confidence_level)).toBe(0.875);

      const recRows = await testPool.query(
        `SELECT recommendation_id, implementation_time_hours, roi_percentage
         FROM yield_optimization_recommendations
         WHERE forecast_id = $1`,
        [forecastRows.rows[0].forecast_id]
      );
      expect(recRows.rows[0].recommendation_id).toMatch(/^rec_[0-9a-f-]{36}$/);
      expect(recRows.rows[0].implementation_time_hours).toBe(2);
      expect(Number(recRows.rows[0].roi_percentage)).toBe(1500.5);

      const loadedForecasts = await repo.getYieldForecastsByCropId('crop_wheat_rabi_001');
      expect(loadedForecasts).toHaveLength(1);
      expect(loadedForecasts[0].predictedYield).toBe(14250.75);
      expect(loadedForecasts[0].confidenceLevel).toBe(0.875);
      expect(loadedForecasts[0].influencingFactors).toHaveLength(1);
      expect(loadedForecasts[0].recommendations).toHaveLength(1);
      expect(loadedForecasts[0].recommendations[0].costBenefit.roi).toBe(1500.5);
    });

    it('saves, deduplicates, and retrieves sensor readings across historical, current, and future timestamps with real device JOIN metadata', async () => {
      const unregisteredReading: SensorReading = {
        sensorId: 'sensor_unregistered_01',
        sensorType: 'SOIL_MOISTURE',
        location: { latitude: 30.9, longitude: 75.8 },
        timestamp: new Date(),
        readings: { soilMoisture: 42.5 },
        qualityScore: 0.95,
        calibrationStatus: {},
      };

      await expect(repo.saveSensorReadings([unregisteredReading])).rejects.toThrow(
        'no explicit farmId was provided'
      );

      // Register real IoT device using IoTDeviceManager enum type + ONLINE status
      await repo.registerIoTDevice({
        deviceId: 'sensor_field_north_01',
        farmId: 'farm_pb_ludhiana_001',
        deviceType: 'SOIL_MOISTURE_SENSOR',
        deviceName: 'North Plot Moisture Probe',
        location: { latitude: 30.9055, longitude: 75.8611 },
        status: 'ONLINE',
      });

      const historicalTs = '2022-05-10T08:30:00.000Z';
      const currentTs = new Date();
      const futureTs = new Date(Date.now() + 450 * 24 * 60 * 60 * 1000);

      const batch: SensorReading[] = [
        {
          sensorId: 'sensor_field_north_01',
          sensorType: 'SOIL_MOISTURE',
          location: { latitude: 30.9055, longitude: 75.8611 },
          timestamp: historicalTs as unknown as Date,
          readings: { soilMoisture: 38.4, temperature: 29.2 },
          qualityScore: 0.92,
          calibrationStatus: { status: 'CALIBRATED' } as any,
        },
        {
          sensorId: 'sensor_field_north_01',
          sensorType: 'SOIL_MOISTURE',
          location: { latitude: 30.9055, longitude: 75.8611 },
          timestamp: currentTs,
          readings: { soilMoisture: 44.1, humidity: 61.5, soilPH: 6.8 },
          qualityScore: 0.985,
          calibrationStatus: { status: 'CALIBRATED' } as any,
        },
        {
          sensorId: 'sensor_field_north_01',
          sensorType: 'SOIL_MOISTURE',
          location: { latitude: 30.9055, longitude: 75.8611 },
          timestamp: futureTs,
          readings: { soilMoisture: 41.0, lightIntensity: 120500.25 },
          qualityScore: 0.96,
          calibrationStatus: { status: 'CALIBRATED' } as any,
        },
      ];

      const insertedFirst = await repo.saveSensorReadings(batch);
      expect(insertedFirst).toBe(3);

      // Re-saving duplicate readings should deduplicate via ON CONFLICT (reading_id, timestamp)
      const insertedDuplicate = await repo.saveSensorReadings(batch);
      expect(insertedDuplicate).toBe(0);

      const retrieved = await repo.getSensorReadings(
        'sensor_field_north_01',
        '2020-01-01T00:00:00.000Z',
        new Date(Date.now() + 500 * 24 * 60 * 60 * 1000)
      );

      expect(retrieved).toHaveLength(3);
      for (const item of retrieved) {
        expect(item.sensorType).toBe('SOIL_MOISTURE_SENSOR');
        expect(item.location).toEqual({ latitude: 30.9055, longitude: 75.8611 });
        expect(typeof item.qualityScore).toBe('number');
        if (item.readings.soilMoisture !== undefined) {
          expect(typeof item.readings.soilMoisture).toBe('number');
        }
      }
    });

    it('upserts performance metrics without hardcoding 0 financial totals', async () => {
      const initialMetrics: PerformanceMetrics = {
        farmId: 'farm_pb_ludhiana_001',
        period: {
          startDate: '2026-01-01T00:00:00.000Z' as unknown as Date,
          endDate: '2026-06-30T00:00:00.000Z' as unknown as Date,
        },
        yieldEfficiency: 0.885,
        costEfficiency: 0.8125,
        resourceUtilization: 0.79,
        sustainabilityScore: 0.91,
        totalYieldKg: 14500.75,
        totalCost: 32000.5,
        totalRevenue: 87500.25,
        benchmarkComparison: { regionalPercentile: 84, peerMedianYieldKg: 12100 } as any,
      };

      const saved = await repo.savePerformanceMetrics(initialMetrics);
      expect(saved.totalYieldKg).toBe(14500.75);
      expect(saved.totalCost).toBe(32000.5);
      expect(saved.totalRevenue).toBe(87500.25);
      expect(saved.yieldEfficiency).toBe(0.885);
      expect(saved.benchmarkComparison).toEqual({
        regionalPercentile: 84,
        peerMedianYieldKg: 12100,
      });

      // Upsert same period with updated efficiency and omitted financials: COALESCE preserves stored financials
      const updated = await repo.savePerformanceMetrics({
        farmId: 'farm_pb_ludhiana_001',
        period: {
          startDate: new Date('2026-01-01T00:00:00.000Z'),
          endDate: new Date('2026-06-30T00:00:00.000Z'),
        },
        yieldEfficiency: 0.92,
        costEfficiency: 0.84,
        resourceUtilization: 0.82,
        sustainabilityScore: 0.93,
        benchmarkComparison: { regionalPercentile: 90 } as any,
      });

      expect(updated.yieldEfficiency).toBe(0.92);
      expect(updated.totalYieldKg).toBe(14500.75);
      expect(updated.totalCost).toBe(32000.5);
      expect(updated.totalRevenue).toBe(87500.25);

      const countRes = await testPool.query(
        `SELECT COUNT(*)::int AS cnt FROM performance_metrics WHERE farm_id = $1`,
        ['farm_pb_ludhiana_001']
      );
      expect(countRes.rows[0].cnt).toBe(1);
    });

    it('rolls back withTransaction and saveYieldForecast failures atomically without leaking connections', async () => {
      await expect(
        withTransaction(async (client) => {
          await client.query(
            `INSERT INTO farm_profiles (farm_id, farmer_id, farm_name, location_latitude, location_longitude, farm_size_acres)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            ['rolled_back_farm_01', 'farmer_rb', 'Rollback Farm', 28.5, 77.2, 3.0]
          );
          throw new Error('Forced mid-transaction failure');
        }, testPool)
      ).rejects.toThrow('Forced mid-transaction failure');

      const rolledBackFarm = await repo.getFarmProfile('rolled_back_farm_01');
      expect(rolledBackFarm).toBeNull();

      const beforeForecastCountRes = await testPool.query(
        `SELECT COUNT(*)::int AS cnt FROM yield_forecasts WHERE crop_id = 'crop_wheat_rabi_001'`
      );

      const failingForecast: YieldForecast = {
        cropId: 'crop_wheat_rabi_001',
        forecastDate: new Date(),
        predictedYield: 9999,
        confidenceLevel: 0.75,
        influencingFactors: [],
        scenarioAnalysis: [],
        recommendations: [
          {
            action: 'Broken urgency recommendation',
            expectedImpact: 100,
            costBenefit: {
              totalCost: 100,
              expectedBenefit: 200,
              roi: 100,
              paybackPeriod: 10,
              riskLevel: 'LOW',
            },
            urgency: 'INVALID_CHECK_VALUE' as any,
            implementationSteps: [],
          },
        ],
      };

      await expect(repo.saveYieldForecast(failingForecast)).rejects.toThrow(
        'Failed to save yield forecast'
      );

      const afterForecastCountRes = await testPool.query(
        `SELECT COUNT(*)::int AS cnt FROM yield_forecasts WHERE crop_id = 'crop_wheat_rabi_001'`
      );
      expect(afterForecastCountRes.rows[0].cnt).toBe(beforeForecastCountRes.rows[0].cnt);
    });
  });
});
