import { Pool } from 'pg';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Database Migration Runner for Smart Farming Intelligence
 * 
 * This module handles database schema migrations, ensuring the database
 * structure is up-to-date with the latest intelligence features.
 */

export interface Migration {
  id: string;
  name: string;
  filename: string;
  executed: boolean;
  executedAt?: Date;
}

export class MigrationRunner {
  private pool: Pool;
  private migrationsPath: string;

  constructor(pool: Pool, migrationsPath?: string) {
    this.pool = pool;
    this.migrationsPath = migrationsPath || join(__dirname, 'migrations');
  }

  /**
   * Initialize the migrations table if it doesn't exist
   */
  async initializeMigrationsTable(): Promise<void> {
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
      await this.pool.query(query);
      console.log('✅ Migrations table initialized');
    } catch (error) {
      console.error('❌ Failed to initialize migrations table:', error);
      throw error;
    }
  }

  /**
   * Get list of executed migrations
   */
  async getExecutedMigrations(): Promise<Migration[]> {
    try {
      const result = await this.pool.query(`
        SELECT migration_id as id, migration_name as name, filename, executed_at as "executedAt"
        FROM schema_migrations 
        ORDER BY executed_at ASC
      `);

      return result.rows.map(row => ({
        ...row,
        executed: true
      }));
    } catch (error) {
      console.error('❌ Failed to get executed migrations:', error);
      return [];
    }
  }

  /**
   * Execute a single migration
   */
  async executeMigration(migrationFile: string): Promise<void> {
    const migrationPath = join(this.migrationsPath, migrationFile);
    
    try {
      const migrationSQL = readFileSync(migrationPath, 'utf8');
      const migrationId = migrationFile.replace('.sql', '');
      const migrationName = this.extractMigrationName(migrationFile);

      console.log(`🔄 Executing migration: ${migrationFile}`);

      // Start transaction
      const client = await this.pool.connect();
      
      try {
        await client.query('BEGIN');
        
        // Execute migration SQL
        await client.query(migrationSQL);
        
        // Record migration execution
        await client.query(`
          INSERT INTO schema_migrations (migration_id, migration_name, filename, checksum)
          VALUES ($1, $2, $3, $4)
        `, [migrationId, migrationName, migrationFile, this.calculateChecksum(migrationSQL)]);
        
        await client.query('COMMIT');
        console.log(`✅ Migration executed successfully: ${migrationFile}`);
        
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      
    } catch (error) {
      console.error(`❌ Failed to execute migration ${migrationFile}:`, error);
      throw error;
    }
  }

  /**
   * Run all pending migrations
   */
  async runMigrations(): Promise<void> {
    try {
      console.log('🚀 Starting database migrations...');
      
      // Initialize migrations table
      await this.initializeMigrationsTable();
      
      // Get executed migrations
      const executedMigrations = await this.getExecutedMigrations();
      const executedIds = new Set(executedMigrations.map(m => m.id));
      
      // Get all migration files
      const migrationFiles = this.getMigrationFiles();
      
      // Filter pending migrations
      const pendingMigrations = migrationFiles.filter(file => {
        const migrationId = file.replace('.sql', '');
        return !executedIds.has(migrationId);
      });
      
      if (pendingMigrations.length === 0) {
        console.log('✅ No pending migrations');
        return;
      }
      
      console.log(`📋 Found ${pendingMigrations.length} pending migrations`);
      
      // Execute pending migrations in order
      for (const migrationFile of pendingMigrations) {
        await this.executeMigration(migrationFile);
      }
      
      console.log('🎉 All migrations completed successfully');
      
    } catch (error) {
      console.error('❌ Migration failed:', error);
      throw error;
    }
  }

  /**
   * Rollback the last migration (for development use)
   */
  async rollbackLastMigration(): Promise<void> {
    try {
      const result = await this.pool.query(`
        SELECT migration_id, filename 
        FROM schema_migrations 
        ORDER BY executed_at DESC 
        LIMIT 1
      `);

      if (result.rows.length === 0) {
        console.log('No migrations to rollback');
        return;
      }

      const lastMigration = result.rows[0];
      console.log(`⚠️ Rolling back migration: ${lastMigration.filename}`);

      // Note: This is a simplified rollback - in production, you'd want
      // separate rollback SQL files
      await this.pool.query(`
        DELETE FROM schema_migrations 
        WHERE migration_id = $1
      `, [lastMigration.migration_id]);

      console.log('✅ Migration rollback completed');
      console.log('⚠️ Note: You may need to manually revert database changes');

    } catch (error) {
      console.error('❌ Rollback failed:', error);
      throw error;
    }
  }

  /**
   * Get migration status
   */
  async getMigrationStatus(): Promise<{
    executed: Migration[];
    pending: string[];
    total: number;
  }> {
    const executedMigrations = await this.getExecutedMigrations();
    const allMigrationFiles = this.getMigrationFiles();
    const executedIds = new Set(executedMigrations.map(m => m.id));
    
    const pendingMigrations = allMigrationFiles.filter(file => {
      const migrationId = file.replace('.sql', '');
      return !executedIds.has(migrationId);
    });

    return {
      executed: executedMigrations,
      pending: pendingMigrations,
      total: allMigrationFiles.length
    };
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  private getMigrationFiles(): string[] {
    try {
      const fs = require('fs');
      const files = fs.readdirSync(this.migrationsPath);
      
      return files
        .filter((file: string) => file.endsWith('.sql'))
        .sort(); // Ensure migrations run in order
    } catch (error) {
      console.error('❌ Failed to read migration files:', error);
      return [];
    }
  }

  private extractMigrationName(filename: string): string {
    // Extract name from filename like "001_create_intelligence_tables.sql"
    const parts = filename.replace('.sql', '').split('_');
    return parts.slice(1).join(' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  private calculateChecksum(content: string): string {
    // Simple checksum calculation (in production, use crypto.createHash)
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16);
  }
}

/**
 * Convenience function to run migrations
 */
export async function runDatabaseMigrations(pool: Pool): Promise<void> {
  const runner = new MigrationRunner(pool);
  await runner.runMigrations();
}

/**
 * Convenience function to get migration status
 */
export async function getMigrationStatus(pool: Pool): Promise<{
  executed: Migration[];
  pending: string[];
  total: number;
}> {
  const runner = new MigrationRunner(pool);
  return await runner.getMigrationStatus();
}