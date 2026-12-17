import { Pool } from 'pg';
import { createClient } from 'redis';
import { runDatabaseMigrations, getMigrationStatus } from '../database/migrationRunner';

// PostgreSQL connection
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// Redis connection
export const redisClient = createClient({
  url: process.env.REDIS_URL,
});

// Initialize database connections
export async function initializeDatabase() {
  try {
    // Test PostgreSQL connection
    const client = await pool.connect();
    console.log('✅ PostgreSQL connected successfully');
    client.release();

    // Connect to Redis
    await redisClient.connect();
    console.log('✅ Redis connected successfully');

    // Run database migrations
    try {
      await runDatabaseMigrations(pool);
      console.log('✅ Database migrations completed');
    } catch (migrationError) {
      console.warn('⚠️ Database migrations failed:', migrationError);
      // Don't fail initialization if migrations fail - allow app to start
    }

    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
}

// Get database migration status
export async function getDatabaseMigrationStatus() {
  try {
    return await getMigrationStatus(pool);
  } catch (error) {
    console.error('❌ Failed to get migration status:', error);
    return null;
  }
}

// Graceful shutdown
export async function closeDatabaseConnections() {
  try {
    await pool.end();
    await redisClient.quit();
    console.log('✅ Database connections closed');
  } catch (error) {
    console.error('❌ Error closing database connections:', error);
  }
}