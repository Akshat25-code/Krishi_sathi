import { Pool, PoolClient } from 'pg';
import { createHash } from 'crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';

/**
 * Database Migration Runner for Smart Farming Intelligence
 *
 * Handles schema migrations safely with PostgreSQL session advisory locking,
 * normalized SHA-256 checksums, legacy history compatibility, drift detection,
 * and read-only preflight inspection.
 */

const MIGRATION_ADVISORY_LOCK_KEY = 941028371;

const BASELINE_001_TABLES = [
  'farm_profiles',
  'crop_data',
  'yield_forecasts',
  'yield_influencing_factors',
  'yield_optimization_recommendations',
  'risk_assessments',
  'risk_categories',
  'risk_alerts',
  'preventive_actions',
  'optimization_plans',
  'resource_allocations',
  'optimization_recommendations',
  'iot_devices',
  'sensor_readings',
  'community_insights',
  'farmer_testimonials',
  'performance_metrics',
  'prediction_results',
] as const;

const KNOWN_PRE_PHASE2_001_CHECKSUMS = new Set([
  // Pre-Phase-2B legacy 32-bit hashes (CRLF and LF)
  '511c8382',
  '2d9db57e',
  // Pre-Phase-2B SHA-256 hashes (CRLF and LF)
  '04b31c73e7e7f57690089cda547ef219e15a13e1f118e35f5fc49ee267e26c47',
  '7ab9e19a99a1c56f7982b45f765a3ff632250ced9afb27edb7bb4634b43b8acc',
]);

export type DatabaseCompatibilityCategory =
  | 'FRESH'
  | 'EXISTING_WITH_HISTORY'
  | 'MANUAL_MISSING_HISTORY';

export type ChecksumStatus = 'MATCH' | 'LEGACY_COMPATIBLE' | 'DRIFT_DETECTED' | 'MISSING_FILE';

export interface Migration {
  id: string;
  name: string;
  filename: string;
  executed: boolean;
  executedAt?: Date;
  checksum?: string | null;
}

export interface MigrationDriftEntry {
  migrationId: string;
  filename: string;
  recordedChecksum: string | null;
  expectedChecksum: string | null;
  status: ChecksumStatus;
}

export interface CompatibilityReport {
  category: DatabaseCompatibilityCategory;
  hasMigrationsTable: boolean;
  executedMigrations: Migration[];
  existingTables: string[];
  matchedBaselineTables: string[];
  missingBaselineTables: string[];
  pendingMigrations: string[];
  checksumAudit: MigrationDriftEntry[];
  driftDetected: MigrationDriftEntry[];
  requiresOperatorApproval: boolean;
}

export interface MigrationStatusReport {
  executed: Migration[];
  pending: string[];
  total: number;
  category: DatabaseCompatibilityCategory;
  driftDetected: MigrationDriftEntry[];
}

export class MigrationDirectoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationDirectoryError';
  }
}

export class MigrationDriftError extends Error {
  public readonly driftedMigrations: MigrationDriftEntry[];

  constructor(driftedMigrations: MigrationDriftEntry[]) {
    const details = driftedMigrations
      .map(
        (d) =>
          `${d.filename} (recorded=${d.recordedChecksum ?? 'NULL'}, expected=${d.expectedChecksum ?? 'N/A'})`
      )
      .join('; ');
    super(`Migration checksum drift detected: ${details}`);
    this.name = 'MigrationDriftError';
    this.driftedMigrations = driftedMigrations;
  }
}

export class BaselineReconciliationRequiredError extends Error {
  public readonly report: CompatibilityReport;

  constructor(report: CompatibilityReport) {
    super(
      `Existing database has ${report.matchedBaselineTables.length} domain tables without recorded migration 001 history. ` +
        `Explicit operator approval is required before reconciling baseline migration history.`
    );
    this.name = 'BaselineReconciliationRequiredError';
    this.report = report;
  }
}

export class MigrationRunner {
  private pool: Pool;
  private migrationsPath: string;
  private explicitPathProvided: boolean;

  constructor(pool: Pool, migrationsPath?: string) {
    this.pool = pool;
    this.explicitPathProvided = Boolean(migrationsPath);
    this.migrationsPath = migrationsPath
      ? resolve(migrationsPath)
      : join(__dirname, 'migrations');
  }

  /**
   * Resolve and verify the migrations directory without silent fallback on missing paths.
   */
  public resolveMigrationsDirectory(): string {
    if (existsSync(this.migrationsPath)) {
      const stat = statSync(this.migrationsPath);
      if (!stat.isDirectory()) {
        throw new MigrationDirectoryError(
          `Migrations path is not a directory: ${this.migrationsPath}`
        );
      }
      return this.migrationsPath;
    }

    if (this.explicitPathProvided) {
      throw new MigrationDirectoryError(
        `Configured migrations directory does not exist: ${this.migrationsPath}`
      );
    }

    throw new MigrationDirectoryError(
      `Migrations directory not found at ${this.migrationsPath}. Run the build script to copy SQL migrations.`
    );
  }

  async initializeMigrationsTable(executor: Pool | PoolClient = this.pool): Promise<void> {
    const query = `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        migration_id VARCHAR(255) UNIQUE NOT NULL,
        migration_name VARCHAR(255) NOT NULL,
        filename VARCHAR(255) NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        checksum VARCHAR(64)
      );
    `;

    try {
      await executor.query(query);
      console.log('✅ Migrations table initialized');
    } catch (error) {
      console.error('❌ Failed to initialize migrations table:', error);
      throw error;
    }
  }

  async hasMigrationsTable(executor: Pool | PoolClient = this.pool): Promise<boolean> {
    const result = await executor.query<{ exists: boolean }>(
      `SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists`
    );
    return Boolean(result.rows[0]?.exists);
  }

  /**
   * Get list of executed migrations.
   * Returns [] ONLY when schema_migrations does not exist; rethrows real database errors.
   */
  async getExecutedMigrations(executor: Pool | PoolClient = this.pool): Promise<Migration[]> {
    const tableExists = await this.hasMigrationsTable(executor);
    if (!tableExists) {
      return [];
    }

    try {
      const result = await executor.query(`
        SELECT migration_id AS id,
               migration_name AS name,
               filename,
               executed_at AS "executedAt",
               checksum
        FROM schema_migrations
        ORDER BY id ASC, executed_at ASC
      `);

      return result.rows.map((row) => ({
        ...row,
        executed: true,
      }));
    } catch (error: unknown) {
      const pgCode = (error as { code?: string })?.code;
      if (pgCode === '42P01') {
        return [];
      }
      console.error('❌ Failed to get executed migrations:', error);
      throw error;
    }
  }

  /**
   * Read-only preflight inspection and Category A / B / C classification.
   * Never creates tables or mutates migration history.
   */
  async inspectDatabaseCompatibility(
    executor?: PoolClient
  ): Promise<CompatibilityReport> {
    const ownClient = !executor;
    const client = executor ?? (await this.pool.connect());

    try {
      const hasMigrationsTable = await this.hasMigrationsTable(client);
      const executedMigrations = hasMigrationsTable
        ? await this.getExecutedMigrations(client)
        : [];

      const tablesResult = await client.query<{ tablename: string }>(
        `SELECT tablename
         FROM pg_tables
         WHERE schemaname = 'public'
         ORDER BY tablename ASC`
      );
      const existingTables = tablesResult.rows.map((r) => r.tablename);
      const existingTableSet = new Set(existingTables);

      const matchedBaselineTables = BASELINE_001_TABLES.filter((t) =>
        existingTableSet.has(t)
      );
      const missingBaselineTables = BASELINE_001_TABLES.filter(
        (t) => !existingTableSet.has(t)
      );

      const migrationFiles = this.getMigrationFiles();
      const fileMap = new Map<string, string>();
      for (const file of migrationFiles) {
        fileMap.set(file.replace('.sql', ''), file);
      }

      const executedIds = new Set(executedMigrations.map((m) => m.id));
      const pendingMigrations = migrationFiles.filter(
        (file) => !executedIds.has(file.replace('.sql', ''))
      );

      const checksumAudit: MigrationDriftEntry[] = [];
      for (const executed of executedMigrations) {
        const diskFile = fileMap.get(executed.id) ?? executed.filename;
        const fullPath = join(this.migrationsPath, diskFile);

        if (!existsSync(fullPath)) {
          checksumAudit.push({
            migrationId: executed.id,
            filename: executed.filename,
            recordedChecksum: executed.checksum ?? null,
            expectedChecksum: null,
            status: 'MISSING_FILE',
          });
          continue;
        }

        const diskContent = readFileSync(fullPath, 'utf8');
        const expectedSha256 = this.calculateChecksum(diskContent);
        const status = this.classifyChecksum(
          executed.id,
          executed.checksum ?? null,
          diskContent,
          expectedSha256
        );

        checksumAudit.push({
          migrationId: executed.id,
          filename: executed.filename,
          recordedChecksum: executed.checksum ?? null,
          expectedChecksum: expectedSha256,
          status,
        });
      }

      const driftDetected = checksumAudit.filter(
        (entry) => entry.status === 'DRIFT_DETECTED' || entry.status === 'MISSING_FILE'
      );

      let category: DatabaseCompatibilityCategory;
      if (executedIds.has('001_create_intelligence_tables')) {
        category = 'EXISTING_WITH_HISTORY';
      } else if (matchedBaselineTables.length > 0) {
        category = 'MANUAL_MISSING_HISTORY';
      } else {
        category = 'FRESH';
      }

      return {
        category,
        hasMigrationsTable,
        executedMigrations,
        existingTables,
        matchedBaselineTables,
        missingBaselineTables,
        pendingMigrations,
        checksumAudit,
        driftDetected,
        requiresOperatorApproval: category === 'MANUAL_MISSING_HISTORY',
      };
    } finally {
      if (ownClient) {
        client.release();
      }
    }
  }

  /**
   * Explicitly reconcile baseline 001 history for Category C manually provisioned databases.
   * Requires explicit operator approval and full baseline table verification.
   */
  async reconcileBaselineMigration(options: {
    approvedByOperator: boolean;
  }): Promise<void> {
    if (!options?.approvedByOperator) {
      throw new Error(
        'Operator approval is required before reconciling baseline migration 001 history'
      );
    }

    const migrationFiles = this.getMigrationFiles();
    const baselineFile = migrationFiles.find((file) =>
      file.startsWith('001_create_intelligence_tables')
    );
    if (!baselineFile) {
      throw new MigrationDirectoryError(
        'Baseline migration file 001_create_intelligence_tables.sql not found'
      );
    }

    await this.withAdvisoryLock(async (client) => {
      const report = await this.inspectDatabaseCompatibility(client);

      if (report.category === 'EXISTING_WITH_HISTORY') {
        throw new Error(
          'Baseline migration 001 is already recorded in schema_migrations; refusing to overwrite history'
        );
      }

      if (report.missingBaselineTables.length > 0) {
        throw new Error(
          `Cannot mark baseline migration 001 as applied: missing expected baseline tables (${report.missingBaselineTables.join(', ')})`
        );
      }

      const baselineSql = readFileSync(join(this.migrationsPath, baselineFile), 'utf8');
      const baselineChecksum = this.calculateChecksum(baselineSql);

      await client.query('BEGIN');
      try {
        await this.initializeMigrationsTable(client);
        await client.query(
          `INSERT INTO schema_migrations (migration_id, migration_name, filename, checksum)
           VALUES ($1, $2, $3, $4)`,
          [
            baselineFile.replace('.sql', ''),
            this.extractMigrationName(baselineFile),
            baselineFile,
            baselineChecksum,
          ]
        );
        await client.query('COMMIT');
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rbErr) {
          console.error('❌ Failed rollback during baseline reconciliation:', rbErr);
        }
        throw error;
      }
    });
  }

  /**
   * Execute a single migration file inside a transaction.
   * Uses the supplied session client when called inside advisory-locked orchestration.
   */
  async executeMigration(migrationFile: string, sessionClient?: PoolClient): Promise<void> {
    const dir = this.resolveMigrationsDirectory();
    const migrationPath = join(dir, migrationFile);

    const migrationSQL = readFileSync(migrationPath, 'utf8');
    const migrationId = migrationFile.replace('.sql', '');
    const migrationName = this.extractMigrationName(migrationFile);
    const checksum = this.calculateChecksum(migrationSQL);

    const ownClient = !sessionClient;
    const client = sessionClient ?? (await this.pool.connect());
    let transactionStarted = false;
    let destroyClient = false;

    try {
      await client.query('BEGIN');
      transactionStarted = true;

      await client.query(migrationSQL);

      await client.query(
        `INSERT INTO schema_migrations (migration_id, migration_name, filename, checksum)
         VALUES ($1, $2, $3, $4)`,
        [migrationId, migrationName, migrationFile, checksum]
      );

      await client.query('COMMIT');
      console.log(`✅ Executed migration: ${migrationFile}`);
    } catch (error) {
      if (transactionStarted) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          destroyClient = true;
          console.error(
            `❌ Failed to rollback migration ${migrationFile}:`,
            rollbackError
          );
        }
      }
      console.error(`❌ Failed to execute migration ${migrationFile}:`, error);
      throw error;
    } finally {
      if (ownClient) {
        client.release(destroyClient);
      }
    }
  }

  /**
   * Run all pending migrations under a PostgreSQL session advisory lock.
   */
  async runMigrations(): Promise<void> {
    console.log('🚀 Starting database migrations...');

    // Fail early if migrations directory or files are missing
    this.getMigrationFiles();

    await this.withAdvisoryLock(async (client) => {
      const report = await this.inspectDatabaseCompatibility(client);

      if (report.category === 'MANUAL_MISSING_HISTORY') {
        throw new BaselineReconciliationRequiredError(report);
      }

      if (report.driftDetected.length > 0) {
        throw new MigrationDriftError(report.driftDetected);
      }

      if (report.pendingMigrations.length === 0) {
        console.log('✅ No pending migrations');
        return;
      }

      await this.initializeMigrationsTable(client);

      console.log(`📋 Found ${report.pendingMigrations.length} pending migrations`);
      for (const migrationFile of report.pendingMigrations) {
        await this.executeMigration(migrationFile, client);
      }

      console.log('🎉 All migrations completed successfully');
    });
  }

  /**
   * Rollback tracking row for the last migration (for development use only).
   */
  async rollbackLastMigration(): Promise<void> {
    await this.withAdvisoryLock(async (client) => {
      const hasTable = await this.hasMigrationsTable(client);
      if (!hasTable) {
        console.log('No migrations table found');
        return;
      }

      const result = await client.query(`
        SELECT migration_id, filename
        FROM schema_migrations
        ORDER BY id DESC, executed_at DESC
        LIMIT 1
      `);

      if (result.rows.length === 0) {
        console.log('No migrations to rollback');
        return;
      }

      const lastMigration = result.rows[0];
      console.log(`⚠️ Rolling back migration record: ${lastMigration.filename}`);

      await client.query(
        `DELETE FROM schema_migrations WHERE migration_id = $1`,
        [lastMigration.migration_id]
      );

      console.log('✅ Migration rollback record removed');
    });
  }

  /**
   * Get migration status without mutating database state.
   */
  async getMigrationStatus(): Promise<MigrationStatusReport> {
    const report = await this.inspectDatabaseCompatibility();
    const allMigrationFiles = this.getMigrationFiles();

    return {
      executed: report.executedMigrations,
      pending: report.pendingMigrations,
      total: allMigrationFiles.length,
      category: report.category,
      driftDetected: report.driftDetected,
    };
  }

  public getMigrationFiles(): string[] {
    const dir = this.resolveMigrationsDirectory();
    const entries = readdirSync(dir);
    const sqlFiles = entries.filter((file) => file.endsWith('.sql'));

    if (sqlFiles.length === 0) {
      throw new MigrationDirectoryError(
        `No .sql migration files found in directory: ${dir}`
      );
    }

    const parsed = sqlFiles.map((file) => {
      const match = /^(\d+)_(.+)\.sql$/.exec(file);
      if (!match) {
        throw new MigrationDirectoryError(
          `Invalid migration filename "${file}": expected <number>_<name>.sql`
        );
      }
      return {
        file,
        version: Number(match[1]),
      };
    });

    parsed.sort((a, b) => {
      if (a.version !== b.version) {
        return a.version - b.version;
      }
      return a.file.localeCompare(b.file);
    });

    for (let i = 1; i < parsed.length; i++) {
      if (parsed[i].version === parsed[i - 1].version) {
        throw new MigrationDirectoryError(
          `Duplicate migration version prefix (${parsed[i].version}) between "${parsed[i - 1].file}" and "${parsed[i].file}"`
        );
      }
    }

    return parsed.map((entry) => entry.file);
  }

  public normalizeSqlContent(content: string): string {
    return content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  public calculateChecksum(content: string): string {
    const normalized = this.normalizeSqlContent(content);
    return createHash('sha256').update(normalized, 'utf8').digest('hex');
  }

  public calculateLegacyChecksum(content: string): string {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }

  private classifyChecksum(
    migrationId: string,
    recordedChecksum: string | null,
    diskContent: string,
    expectedSha256: string
  ): ChecksumStatus {
    if (!recordedChecksum) {
      return migrationId === '001_create_intelligence_tables'
        ? 'LEGACY_COMPATIBLE'
        : 'DRIFT_DETECTED';
    }

    if (recordedChecksum === expectedSha256) {
      return 'MATCH';
    }

    if (
      migrationId === '001_create_intelligence_tables' &&
      KNOWN_PRE_PHASE2_001_CHECKSUMS.has(recordedChecksum)
    ) {
      return 'LEGACY_COMPATIBLE';
    }

    const lfContent = this.normalizeSqlContent(diskContent);
    const crlfContent = lfContent.replace(/\n/g, '\r\n');
    const legacyLf = this.calculateLegacyChecksum(lfContent);
    const legacyCrlf = this.calculateLegacyChecksum(crlfContent);

    if (recordedChecksum === legacyLf || recordedChecksum === legacyCrlf) {
      return 'LEGACY_COMPATIBLE';
    }

    return 'DRIFT_DETECTED';
  }

  private extractMigrationName(filename: string): string {
    const parts = filename.replace('.sql', '').split('_');
    return parts.slice(1).join(' ').replace(/\b\w/g, (l) => l.toUpperCase());
  }

  private async withAdvisoryLock<T>(
    operation: (client: PoolClient) => Promise<T>
  ): Promise<T> {
    const lockClient = await this.pool.connect();
    let lockHeld = false;
    let releaseWithError = false;

    try {
      await lockClient.query('SELECT pg_advisory_lock($1)', [
        MIGRATION_ADVISORY_LOCK_KEY,
      ]);
      lockHeld = true;
      return await operation(lockClient);
    } finally {
      if (lockHeld) {
        try {
          await lockClient.query('SELECT pg_advisory_unlock($1)', [
            MIGRATION_ADVISORY_LOCK_KEY,
          ]);
        } catch (unlockError) {
          releaseWithError = true;
          console.error(
            '❌ Failed to release migration advisory lock:',
            unlockError
          );
        }
      }
      lockClient.release(releaseWithError);
    }
  }
}

/**
 * Convenience function to run migrations.
 */
export async function runDatabaseMigrations(
  pool: Pool,
  migrationsPath?: string
): Promise<void> {
  const runner = new MigrationRunner(pool, migrationsPath);
  await runner.runMigrations();
}

/**
 * Convenience function to inspect database compatibility safely (read-only).
 */
export async function inspectDatabaseCompatibility(
  pool: Pool,
  migrationsPath?: string
): Promise<CompatibilityReport> {
  const runner = new MigrationRunner(pool, migrationsPath);
  return await runner.inspectDatabaseCompatibility();
}

/**
 * Convenience function to get migration status.
 */
export async function getMigrationStatus(
  pool: Pool,
  migrationsPath?: string
): Promise<MigrationStatusReport> {
  const runner = new MigrationRunner(pool, migrationsPath);
  return await runner.getMigrationStatus();
}
