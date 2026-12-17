import { Pool, PoolClient, PoolConfig } from 'pg';
import { createClient } from 'redis';
import {
  MigrationStatusReport,
  getMigrationStatus,
  runDatabaseMigrations,
} from '../database/migrationRunner';

export interface PostgresPoolSettings {
  connectionString: string;
  max: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
  statement_timeout: number;
  query_timeout: number;
  allowExitOnIdle: boolean;
  ssl: false | { rejectUnauthorized: boolean };
}

export interface DatabaseInitOptions {
  connectionString?: string;
  runMigrations?: boolean;
  connectRedis?: boolean;
  targetPool?: Pool;
  targetRedis?: ReturnType<typeof createClient>;
  migrationsPath?: string;
}

export interface DatabaseReadinessState {
  status: 'NOT_INITIALIZED' | 'READY' | 'DEGRADED' | 'FAILED';
  postgres: {
    configured: boolean;
    connected: boolean;
    migrated: boolean;
    error?: string;
  };
  redis: {
    configured: boolean;
    connected: boolean;
    optional: boolean;
    error?: string;
  };
  lastCheckedAt: string | null;
}

export interface DatabaseInitResult {
  ready: boolean;
  postgresReady: boolean;
  redisReady: boolean;
  readiness: DatabaseReadinessState;
}

function parsePositiveIntEnv(
  raw: string | undefined,
  name: string,
  defaultValue: number,
  min: number,
  max: number
): number {
  if (raw === undefined || raw.trim() === '') {
    return defaultValue;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid ${name}: expected an integer between ${min} and ${max}`);
  }
  return parsed;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/**
 * Validate PostgreSQL connection string and pool timeout configuration.
 * Never returns or logs raw credentials on failure.
 */
export function validatePostgresConfig(
  connectionStringOverride?: string,
  env: NodeJS.ProcessEnv = process.env
): PostgresPoolSettings {
  const connectionString = (connectionStringOverride ?? env.DATABASE_URL ?? '').trim();
  if (!connectionString) {
    throw new Error('PostgreSQL configuration error: DATABASE_URL is required');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(connectionString);
  } catch {
    throw new Error('PostgreSQL configuration error: DATABASE_URL is not a valid URL');
  }

  if (parsedUrl.protocol !== 'postgresql:' && parsedUrl.protocol !== 'postgres:') {
    throw new Error('PostgreSQL configuration error: DATABASE_URL must use postgresql:// or postgres:// scheme');
  }

  if (!parsedUrl.hostname) {
    throw new Error('PostgreSQL configuration error: DATABASE_URL must specify a host');
  }

  const databaseName = parsedUrl.pathname.replace(/^\/+/, '');
  if (!databaseName) {
    throw new Error('PostgreSQL configuration error: DATABASE_URL must specify a database name');
  }

  const max = parsePositiveIntEnv(env.PG_POOL_MAX, 'PG_POOL_MAX', 10, 1, 100);
  const idleTimeoutMillis = parsePositiveIntEnv(
    env.PG_IDLE_TIMEOUT_MS,
    'PG_IDLE_TIMEOUT_MS',
    30000,
    1000,
    600000
  );
  const connectionTimeoutMillis = parsePositiveIntEnv(
    env.PG_CONNECTION_TIMEOUT_MS,
    'PG_CONNECTION_TIMEOUT_MS',
    5000,
    500,
    60000
  );
  const statementTimeoutMillis = parsePositiveIntEnv(
    env.PG_STATEMENT_TIMEOUT_MS,
    'PG_STATEMENT_TIMEOUT_MS',
    15000,
    1000,
    300000
  );
  const queryTimeoutMillis = parsePositiveIntEnv(
    env.PG_QUERY_TIMEOUT_MS,
    'PG_QUERY_TIMEOUT_MS',
    15000,
    1000,
    300000
  );

  const useSsl =
    env.DATABASE_SSL === 'true' ||
    (env.NODE_ENV === 'production' && env.DATABASE_SSL !== 'false');

  const ssl: false | { rejectUnauthorized: boolean } = useSsl
    ? { rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' }
    : false;

  return {
    connectionString,
    max,
    idleTimeoutMillis,
    connectionTimeoutMillis,
    statement_timeout: statementTimeoutMillis,
    query_timeout: queryTimeoutMillis,
    allowExitOnIdle: env.NODE_ENV === 'test',
    ssl,
  };
}

function attachPoolErrorListener(targetPool: Pool): Pool {
  targetPool.on('error', (error: Error) => {
    console.error('❌ Unexpected PostgreSQL pool client error:', getErrorMessage(error));
  });
  return targetPool;
}

/**
 * Create a validated PostgreSQL connection pool with explicit limits, timeouts, and error handling.
 */
export function createDatabasePool(
  connectionStringOverride?: string,
  overrides: Partial<PoolConfig> = {}
): Pool {
  const settings = validatePostgresConfig(connectionStringOverride);
  const newPool = new Pool({
    ...settings,
    ...overrides,
  });
  return attachPoolErrorListener(newPool);
}

function buildInitialPool(): Pool {
  const rawUrl = (process.env.DATABASE_URL ?? '').trim();
  if (rawUrl) {
    try {
      return createDatabasePool(rawUrl);
    } catch (error) {
      console.warn(`⚠️ Initial PostgreSQL config validation deferred: ${getErrorMessage(error)}`);
    }
  }

  return attachPoolErrorListener(
    new Pool({
      connectionString: rawUrl || undefined,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      statement_timeout: 15000,
      query_timeout: 15000,
      allowExitOnIdle: process.env.NODE_ENV === 'test',
      ssl: false,
    })
  );
}

function attachRedisErrorListener<T extends ReturnType<typeof createClient>>(client: T): T {
  client.on('error', (error: Error) => {
    console.error('❌ Redis client error:', getErrorMessage(error));
  });
  return client;
}

export function createRedisClient(redisUrl?: string): ReturnType<typeof createClient> {
  const resolvedUrl = (redisUrl ?? process.env.REDIS_URL ?? '').trim();
  const client = createClient({
    ...(resolvedUrl ? { url: resolvedUrl } : {}),
    socket: {
      connectTimeout: 5000,
      reconnectStrategy: (retries: number) => {
        if (retries >= 2) {
          return new Error('Redis connection retries exhausted');
        }
        return Math.min((retries + 1) * 200, 1000);
      },
    },
  });
  return attachRedisErrorListener(client);
}

// Default application PostgreSQL & Redis clients (constructed after dotenv runs in entry point)
export const pool: Pool = buildInitialPool();
export const redisClient = createRedisClient();

let readinessState: DatabaseReadinessState = {
  status: 'NOT_INITIALIZED',
  postgres: {
    configured: Boolean((process.env.DATABASE_URL ?? '').trim()),
    connected: false,
    migrated: false,
  },
  redis: {
    configured: Boolean((process.env.REDIS_URL ?? '').trim()),
    connected: false,
    optional: true,
  },
  lastCheckedAt: null,
};

export function getDatabaseReadiness(): DatabaseReadinessState {
  return {
    ...readinessState,
    postgres: { ...readinessState.postgres },
    redis: { ...readinessState.redis },
  };
}

/**
 * Execute database work inside a transaction with guaranteed rollback and client release.
 */
export async function withTransaction<T>(
  operation: (client: PoolClient) => Promise<T>,
  targetPool: Pool = pool
): Promise<T> {
  const client = await targetPool.connect();
  let transactionStarted = false;
  let destroyClient = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        destroyClient = true;
        console.error('❌ Transaction rollback failed:', getErrorMessage(rollbackError));
      }
    }
    throw error;
  } finally {
    client.release(destroyClient);
  }
}

/**
 * Initialize PostgreSQL (with explicit config, readiness ping, and migrations)
 * independently from Redis cache connectivity.
 */
export async function initializeDatabase(
  options: DatabaseInitOptions = {}
): Promise<DatabaseInitResult> {
  const activePool = options.targetPool ?? pool;
  const activeRedis = options.targetRedis ?? redisClient;
  const shouldRunMigrations = options.runMigrations ?? true;
  const shouldConnectRedis = options.connectRedis ?? true;

  const nextState: DatabaseReadinessState = {
    status: 'FAILED',
    postgres: {
      configured: false,
      connected: false,
      migrated: false,
    },
    redis: {
      configured: Boolean((process.env.REDIS_URL ?? '').trim()),
      connected: false,
      optional: true,
    },
    lastCheckedAt: new Date().toISOString(),
  };

  // 1. PostgreSQL configuration validation, ping, and migrations
  try {
    if (!options.targetPool) {
      validatePostgresConfig(options.connectionString);
    }
    nextState.postgres.configured = true;

    const client = await activePool.connect();
    try {
      await client.query('SELECT 1');
      nextState.postgres.connected = true;
      console.log('✅ PostgreSQL connected successfully');
    } finally {
      client.release();
    }

    if (shouldRunMigrations) {
      await runDatabaseMigrations(activePool, options.migrationsPath);
      nextState.postgres.migrated = true;
      console.log('✅ Database migrations completed');
    } else {
      nextState.postgres.migrated = true;
    }
  } catch (pgError) {
    nextState.postgres.error = getErrorMessage(pgError);
    console.error('❌ PostgreSQL initialization failed:', nextState.postgres.error);
  }

  // 2. Redis connection check (never masks or alters PostgreSQL readiness)
  if (shouldConnectRedis) {
    if (!nextState.redis.configured && !options.targetRedis) {
      nextState.redis.error = 'REDIS_URL not configured';
    } else {
      try {
        if (!activeRedis.isOpen) {
          await activeRedis.connect();
        }
        nextState.redis.connected = true;
        console.log('✅ Redis connected successfully');
      } catch (redisError) {
        nextState.redis.error = getErrorMessage(redisError);
        console.warn('⚠️ Redis connection failed (PostgreSQL unaffected):', nextState.redis.error);
      }
    }
  } else {
    nextState.redis.connected = activeRedis.isOpen;
  }

  const postgresReady = nextState.postgres.connected && nextState.postgres.migrated;
  if (postgresReady && (!shouldConnectRedis || nextState.redis.connected)) {
    nextState.status = 'READY';
  } else if (postgresReady) {
    nextState.status = 'DEGRADED';
  } else {
    nextState.status = 'FAILED';
  }

  readinessState = nextState;

  return {
    ready: postgresReady,
    postgresReady,
    redisReady: nextState.redis.connected,
    readiness: getDatabaseReadiness(),
  };
}

/**
 * Get read-only database migration status.
 */
export async function getDatabaseMigrationStatus(
  targetPool: Pool = pool,
  migrationsPath?: string
): Promise<MigrationStatusReport | null> {
  try {
    return await getMigrationStatus(targetPool, migrationsPath);
  } catch (error) {
    console.error('❌ Failed to get migration status:', getErrorMessage(error));
    return null;
  }
}

/**
 * Gracefully close PostgreSQL pool and Redis connection independently.
 */
export async function closeDatabaseConnections(
  targetPool: Pool = pool,
  targetRedis: ReturnType<typeof createClient> = redisClient
): Promise<void> {
  try {
    if (targetRedis.isOpen) {
      await targetRedis.quit();
      console.log('✅ Redis connection closed');
    }
  } catch (redisCloseError) {
    console.error('❌ Error closing Redis cleanly, forcing disconnect:', getErrorMessage(redisCloseError));
    try {
      await targetRedis.disconnect();
    } catch {
      // ignore disconnect fallback failure during shutdown
    }
  }

  try {
    if (!targetPool.ended) {
      await targetPool.end();
      console.log('✅ PostgreSQL pool closed');
    }
  } catch (poolCloseError) {
    console.error('❌ Error closing PostgreSQL pool:', getErrorMessage(poolCloseError));
  }

  readinessState = {
    ...readinessState,
    status: 'NOT_INITIALIZED',
    postgres: { ...readinessState.postgres, connected: false },
    redis: { ...readinessState.redis, connected: false },
  };
}