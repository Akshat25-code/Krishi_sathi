import { Pool, PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { withTransaction } from '../config/database';
import {
  FarmProfile,
  CropData,
  YieldForecast,
  YieldOptimizationRecommendation,
  SensorReading,
  SensorType,
  PerformanceMetrics,
  BenchmarkComparison,
} from '../types/intelligence';

export interface IoTDeviceRegistration {
  deviceId: string;
  farmId: string;
  deviceType: string;
  deviceName?: string;
  location: {
    latitude: number;
    longitude: number;
  };
  installationDate?: Date | string;
  batteryLevel?: number;
  status?: string;
}

export interface SaveSensorReadingsOptions {
  farmId?: string;
}

/**
 * Intelligence Repository - Data Access Layer for Smart Farming Intelligence
 *
 * Provides transactional PostgreSQL data access operations for farms,
 * crops, yield forecasts, IoT devices/sensor readings, and performance metrics.
 */
export class IntelligenceRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  // ============================================================================
  // FARM PROFILE OPERATIONS
  // ============================================================================

  async createFarmProfile(farmProfile: FarmProfile): Promise<FarmProfile> {
    const query = `
      INSERT INTO farm_profiles (
        farm_id, farmer_id, farm_name, location_latitude, location_longitude,
        location_altitude, farm_size_acres, soil_type, irrigation_type,
        technology_level, preferred_language
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb, $11)
      RETURNING *
    `;

    const farmName = (farmProfile as FarmProfile & { farmName?: string }).farmName ?? farmProfile.farmId;
    const values = [
      farmProfile.farmId,
      farmProfile.farmerId,
      farmName,
      farmProfile.location.latitude,
      farmProfile.location.longitude,
      farmProfile.location.altitude ?? null,
      farmProfile.farmSize,
      JSON.stringify(farmProfile.soilType ?? {}),
      JSON.stringify(farmProfile.irrigationType ?? {}),
      JSON.stringify(farmProfile.technologyLevel ?? {}),
      farmProfile.preferredLanguage || 'hi',
    ];

    try {
      const result = await this.pool.query(query, values);
      return this.mapRowToFarmProfile(result.rows[0]);
    } catch (error) {
      console.error('Error creating farm profile:', error);
      throw new Error(`Failed to create farm profile: ${this.getErrorMessage(error)}`);
    }
  }

  async getFarmProfile(farmId: string): Promise<FarmProfile | null> {
    const query = 'SELECT * FROM farm_profiles WHERE farm_id = $1';

    try {
      const result = await this.pool.query(query, [farmId]);
      return result.rows.length > 0 ? this.mapRowToFarmProfile(result.rows[0]) : null;
    } catch (error) {
      console.error('Error getting farm profile:', error);
      throw new Error(`Failed to get farm profile: ${this.getErrorMessage(error)}`);
    }
  }

  async updateFarmProfile(
    farmId: string,
    updates: Partial<FarmProfile> & { farmName?: string }
  ): Promise<FarmProfile | null> {
    const setClause: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.farmName !== undefined) {
      setClause.push(`farm_name = $${paramIndex++}`);
      values.push(updates.farmName);
    }

    if (updates.location) {
      setClause.push(`location_latitude = $${paramIndex++}`);
      values.push(updates.location.latitude);
      setClause.push(`location_longitude = $${paramIndex++}`);
      values.push(updates.location.longitude);

      if (updates.location.altitude !== undefined) {
        setClause.push(`location_altitude = $${paramIndex++}`);
        values.push(updates.location.altitude);
      }
    }

    if (updates.farmSize !== undefined) {
      setClause.push(`farm_size_acres = $${paramIndex++}`);
      values.push(updates.farmSize);
    }

    if (updates.soilType !== undefined) {
      setClause.push(`soil_type = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(updates.soilType));
    }

    if (updates.irrigationType !== undefined) {
      setClause.push(`irrigation_type = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(updates.irrigationType));
    }

    if (updates.technologyLevel !== undefined) {
      setClause.push(`technology_level = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(updates.technologyLevel));
    }

    if (updates.preferredLanguage !== undefined) {
      setClause.push(`preferred_language = $${paramIndex++}`);
      values.push(updates.preferredLanguage);
    }

    if (setClause.length === 0) {
      return await this.getFarmProfile(farmId);
    }

    setClause.push('updated_at = CURRENT_TIMESTAMP');
    values.push(farmId);

    const query = `
      UPDATE farm_profiles
      SET ${setClause.join(', ')}
      WHERE farm_id = $${paramIndex}
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, values);
      return result.rows.length > 0 ? this.mapRowToFarmProfile(result.rows[0]) : null;
    } catch (error) {
      console.error('Error updating farm profile:', error);
      throw new Error(`Failed to update farm profile: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // CROP DATA OPERATIONS
  // ============================================================================

  async createCropData(cropData: CropData, farmId?: string): Promise<CropData> {
    const resolvedFarmId = (farmId ?? cropData.farmId ?? '').trim();
    if (!resolvedFarmId) {
      throw new Error('Explicit farmId is required to create crop data');
    }

    const plantingDate = this.normalizeDate(cropData.plantingDate, 'cropData.plantingDate');
    const expectedHarvestDate = cropData.expectedHarvestDate
      ? this.normalizeDate(cropData.expectedHarvestDate, 'cropData.expectedHarvestDate')
      : null;

    const healthScore =
      (cropData.currentHealth as { score?: number } | undefined)?.score ?? null;

    const query = `
      INSERT INTO crop_data (
        crop_id, farm_id, crop_type, variety, planting_date,
        expected_harvest_date, current_growth_stage, area_planted_acres,
        target_yield_kg, current_health_score
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const values = [
      cropData.cropId,
      resolvedFarmId,
      cropData.cropType,
      cropData.variety ?? null,
      plantingDate,
      expectedHarvestDate,
      cropData.currentGrowthStage ?? null,
      cropData.areaPlanted,
      cropData.targetYield ?? null,
      healthScore,
    ];

    try {
      const result = await this.pool.query(query, values);
      return this.mapRowToCropData(result.rows[0]);
    } catch (error) {
      console.error('Error creating crop data:', error);
      throw new Error(`Failed to create crop data: ${this.getErrorMessage(error)}`);
    }
  }

  async getCropsByFarmId(farmId: string): Promise<CropData[]> {
    const query = 'SELECT * FROM crop_data WHERE farm_id = $1 ORDER BY planting_date DESC';

    try {
      const result = await this.pool.query(query, [farmId]);
      return result.rows.map((row) => this.mapRowToCropData(row));
    } catch (error) {
      console.error('Error getting crops by farm ID:', error);
      throw new Error(`Failed to get crops: ${this.getErrorMessage(error)}`);
    }
  }

  async updateCropGrowthStage(cropId: string, growthStage: string): Promise<CropData | null> {
    const query = `
      UPDATE crop_data
      SET current_growth_stage = $1, updated_at = CURRENT_TIMESTAMP
      WHERE crop_id = $2
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, [growthStage, cropId]);
      return result.rows.length > 0 ? this.mapRowToCropData(result.rows[0]) : null;
    } catch (error) {
      console.error('Error updating crop growth stage:', error);
      throw new Error(`Failed to update crop growth stage: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // YIELD FORECAST OPERATIONS
  // ============================================================================

  async saveYieldForecast(forecast: YieldForecast): Promise<YieldForecast> {
    const forecastDate = this.normalizeDate(forecast.forecastDate, 'forecast.forecastDate');

    try {
      return await withTransaction(async (client) => {
        const forecastId = `forecast_${randomUUID()}`;
        const validUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);

        const forecastQuery = `
          INSERT INTO yield_forecasts (
            forecast_id, crop_id, forecast_date, predicted_yield_kg,
            confidence_level, model_version, scenario_type, valid_until
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING *
        `;

        await client.query(forecastQuery, [
          forecastId,
          forecast.cropId,
          forecastDate,
          forecast.predictedYield,
          forecast.confidenceLevel,
          '1.0.0',
          'MOST_LIKELY',
          validUntil,
        ]);

        if (forecast.influencingFactors && forecast.influencingFactors.length > 0) {
          const factorQuery = `
            INSERT INTO yield_influencing_factors (
              forecast_id, factor_name, impact_score, description, is_actionable
            ) VALUES ($1, $2, $3, $4, $5)
          `;

          for (const factor of forecast.influencingFactors) {
            await client.query(factorQuery, [
              forecastId,
              factor.factor,
              factor.impact,
              factor.description,
              factor.actionable,
            ]);
          }
        }

        if (forecast.recommendations && forecast.recommendations.length > 0) {
          const recQuery = `
            INSERT INTO yield_optimization_recommendations (
              recommendation_id, forecast_id, action_description,
              expected_impact_kg, estimated_cost, expected_benefit,
              roi_percentage, urgency_level, implementation_time_hours
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          `;

          for (const recommendation of forecast.recommendations) {
            const recId = `rec_${randomUUID()}`;
            const implementationHours = this.computeImplementationHours(recommendation);

            await client.query(recQuery, [
              recId,
              forecastId,
              recommendation.action,
              recommendation.expectedImpact,
              recommendation.costBenefit?.totalCost ?? null,
              recommendation.costBenefit?.expectedBenefit ?? null,
              recommendation.costBenefit?.roi ?? null,
              recommendation.urgency,
              implementationHours,
            ]);
          }
        }

        return {
          ...forecast,
          forecastDate,
        };
      }, this.pool);
    } catch (error) {
      console.error('Error saving yield forecast:', error);
      throw new Error(`Failed to save yield forecast: ${this.getErrorMessage(error)}`);
    }
  }

  async getYieldForecastsByCropId(cropId: string, limit: number = 10): Promise<YieldForecast[]> {
    const forecastQuery = `
      SELECT yf.*,
             COALESCE(
               jsonb_agg(
                 jsonb_build_object(
                   'factor', yif.factor_name,
                   'impact', yif.impact_score,
                   'description', yif.description,
                   'actionable', yif.is_actionable
                 )
               ) FILTER (WHERE yif.id IS NOT NULL),
               '[]'::jsonb
             ) AS influencing_factors
      FROM yield_forecasts yf
      LEFT JOIN yield_influencing_factors yif ON yf.forecast_id = yif.forecast_id
      WHERE yf.crop_id = $1
        AND (yf.valid_until IS NULL OR yf.valid_until > CURRENT_TIMESTAMP)
      GROUP BY yf.id
      ORDER BY yf.forecast_date DESC, yf.created_at DESC
      LIMIT $2
    `;

    try {
      const forecastResult = await this.pool.query(forecastQuery, [cropId, limit]);
      if (forecastResult.rows.length === 0) {
        return [];
      }

      const forecastIds = forecastResult.rows.map((row) => row.forecast_id);
      const recsResult = await this.pool.query(
        `SELECT *
         FROM yield_optimization_recommendations
         WHERE forecast_id = ANY($1::varchar[])
         ORDER BY created_at ASC`,
        [forecastIds]
      );

      const recsByForecastId = new Map<string, YieldOptimizationRecommendation[]>();
      for (const recRow of recsResult.rows) {
        const list = recsByForecastId.get(recRow.forecast_id) ?? [];
        const totalCost = this.parseOptionalNumeric(recRow.estimated_cost) ?? 0;
        const expectedBenefit = this.parseOptionalNumeric(recRow.expected_benefit) ?? 0;
        const roi = this.parseOptionalNumeric(recRow.roi_percentage) ?? 0;
        const estimatedHours = this.parseOptionalNumeric(recRow.implementation_time_hours) ?? 0;

        list.push({
          action: recRow.action_description,
          expectedImpact: this.parseNumeric(recRow.expected_impact_kg, 0),
          costBenefit: {
            totalCost,
            expectedBenefit,
            roi,
            paybackPeriod: 0,
            riskLevel: 'LOW',
          },
          urgency: recRow.urgency_level,
          implementationSteps:
            estimatedHours > 0
              ? [
                  {
                    stepNumber: 1,
                    description: recRow.action_description,
                    estimatedTime: Math.round(estimatedHours * 60),
                    requiredResources: [],
                  },
                ]
              : [],
        });
        recsByForecastId.set(recRow.forecast_id, list);
      }

      return forecastResult.rows.map((row) =>
        this.mapRowToYieldForecast(row, recsByForecastId.get(row.forecast_id) ?? [])
      );
    } catch (error) {
      console.error('Error getting yield forecasts:', error);
      throw new Error(`Failed to get yield forecasts: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // IOT DEVICE & SENSOR DATA OPERATIONS
  // ============================================================================

  async registerIoTDevice(device: IoTDeviceRegistration): Promise<void> {
    const farmId = (device.farmId ?? '').trim();
    if (!farmId) {
      throw new Error('Explicit farmId is required to register an IoT device');
    }

    const installationDate = device.installationDate
      ? this.normalizeDate(device.installationDate, 'device.installationDate')
      : new Date();

    const query = `
      INSERT INTO iot_devices (
        device_id, farm_id, device_type, device_name,
        location_latitude, location_longitude, installation_date,
        last_communication, battery_level, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, $9)
      ON CONFLICT (device_id) DO UPDATE SET
        farm_id = EXCLUDED.farm_id,
        device_type = EXCLUDED.device_type,
        device_name = COALESCE(EXCLUDED.device_name, iot_devices.device_name),
        location_latitude = EXCLUDED.location_latitude,
        location_longitude = EXCLUDED.location_longitude,
        battery_level = COALESCE(EXCLUDED.battery_level, iot_devices.battery_level),
        status = EXCLUDED.status,
        updated_at = CURRENT_TIMESTAMP
    `;

    try {
      await this.pool.query(query, [
        device.deviceId,
        farmId,
        device.deviceType,
        device.deviceName ?? `${device.deviceType} Sensor`,
        device.location.latitude,
        device.location.longitude,
        installationDate,
        device.batteryLevel ?? null,
        device.status ?? 'ACTIVE',
      ]);
    } catch (error) {
      console.error('Error registering IoT device:', error);
      throw new Error(`Failed to register IoT device: ${this.getErrorMessage(error)}`);
    }
  }

  async saveSensorReadings(
    readings: SensorReading[],
    options: SaveSensorReadingsOptions = {}
  ): Promise<number> {
    if (readings.length === 0) return 0;

    try {
      return await withTransaction(async (client) => {
        let savedCount = 0;

        for (const reading of readings) {
          const normalizedTimestamp = this.normalizeDate(
            reading.timestamp,
            'reading.timestamp'
          );

          await this.ensureIoTDeviceExists(
            client,
            reading,
            normalizedTimestamp,
            options.farmId
          );

          const readingId = `reading_${reading.sensorId}_${normalizedTimestamp.getTime()}`;
          const calibrationStatus = this.serializeCalibrationStatus(
            reading.calibrationStatus
          );

          const insertReadingQuery = `
            INSERT INTO sensor_readings (
              reading_id, device_id, timestamp, temperature, humidity,
              soil_moisture, soil_ph, light_intensity, wind_speed,
              rainfall, quality_score, calibration_status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            ON CONFLICT (reading_id, timestamp) DO NOTHING
          `;

          const values = [
            readingId,
            reading.sensorId,
            normalizedTimestamp,
            reading.readings.temperature ?? null,
            reading.readings.humidity ?? null,
            reading.readings.soilMoisture ?? null,
            reading.readings.soilPH ?? null,
            reading.readings.lightIntensity ?? null,
            reading.readings.windSpeed ?? null,
            reading.readings.rainfall ?? null,
            reading.qualityScore,
            calibrationStatus,
          ];

          const result = await client.query(insertReadingQuery, values);
          if (result.rowCount && result.rowCount > 0) {
            savedCount++;
          }
        }

        return savedCount;
      }, this.pool);
    } catch (error) {
      console.error('Error saving sensor readings:', error);
      throw new Error(`Failed to save sensor readings: ${this.getErrorMessage(error)}`);
    }
  }

  async getSensorReadings(
    deviceId: string,
    startTime: Date | string,
    endTime: Date | string,
    limit: number = 1000
  ): Promise<SensorReading[]> {
    const normalizedStart = this.normalizeDate(startTime, 'startTime');
    const normalizedEnd = this.normalizeDate(endTime, 'endTime');

    const query = `
      SELECT
        sr.*,
        d.device_type,
        d.location_latitude,
        d.location_longitude
      FROM sensor_readings sr
      INNER JOIN iot_devices d ON sr.device_id = d.device_id
      WHERE sr.device_id = $1
        AND sr.timestamp BETWEEN $2 AND $3
      ORDER BY sr.timestamp DESC
      LIMIT $4
    `;

    try {
      const result = await this.pool.query(query, [
        deviceId,
        normalizedStart,
        normalizedEnd,
        limit,
      ]);
      return result.rows.map((row) => this.mapRowToSensorReading(row));
    } catch (error) {
      console.error('Error getting sensor readings:', error);
      throw new Error(`Failed to get sensor readings: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // PERFORMANCE METRICS OPERATIONS
  // ============================================================================

  async savePerformanceMetrics(metrics: PerformanceMetrics): Promise<PerformanceMetrics> {
    const periodStart = this.normalizeDate(
      metrics.period.startDate,
      'metrics.period.startDate'
    );
    const periodEnd = this.normalizeDate(
      metrics.period.endDate,
      'metrics.period.endDate'
    );

    const query = `
      INSERT INTO performance_metrics (
        metric_id, farm_id, period_start, period_end, yield_efficiency,
        cost_efficiency, resource_utilization, sustainability_score,
        total_yield_kg, total_cost, total_revenue, benchmark_comparison
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
      ON CONFLICT (farm_id, period_start, period_end) DO UPDATE SET
        yield_efficiency = EXCLUDED.yield_efficiency,
        cost_efficiency = EXCLUDED.cost_efficiency,
        resource_utilization = EXCLUDED.resource_utilization,
        sustainability_score = EXCLUDED.sustainability_score,
        total_yield_kg = COALESCE(EXCLUDED.total_yield_kg, performance_metrics.total_yield_kg),
        total_cost = COALESCE(EXCLUDED.total_cost, performance_metrics.total_cost),
        total_revenue = COALESCE(EXCLUDED.total_revenue, performance_metrics.total_revenue),
        benchmark_comparison = EXCLUDED.benchmark_comparison,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;

    const metricId = `metrics_${metrics.farmId}_${periodStart.getTime()}_${periodEnd.getTime()}`;
    const values = [
      metricId,
      metrics.farmId,
      periodStart,
      periodEnd,
      metrics.yieldEfficiency,
      metrics.costEfficiency,
      metrics.resourceUtilization,
      metrics.sustainabilityScore,
      metrics.totalYieldKg ?? null,
      metrics.totalCost ?? null,
      metrics.totalRevenue ?? null,
      JSON.stringify(metrics.benchmarkComparison ?? {}),
    ];

    try {
      const result = await this.pool.query(query, values);
      return this.mapRowToPerformanceMetrics(result.rows[0]);
    } catch (error) {
      console.error('Error saving performance metrics:', error);
      throw new Error(`Failed to save performance metrics: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  private async ensureIoTDeviceExists(
    client: PoolClient,
    reading: SensorReading,
    normalizedTimestamp: Date,
    fallbackFarmId?: string
  ): Promise<void> {
    const checkQuery = 'SELECT device_id FROM iot_devices WHERE device_id = $1';
    const checkResult = await client.query(checkQuery, [reading.sensorId]);

    if (checkResult.rows.length === 0) {
      const explicitFarmId = (reading.farmId ?? fallbackFarmId ?? '').trim();
      if (!explicitFarmId) {
        throw new Error(
          `IoT device "${reading.sensorId}" is not registered and no explicit farmId was provided`
        );
      }

      const insertQuery = `
        INSERT INTO iot_devices (
          device_id, farm_id, device_type, device_name,
          location_latitude, location_longitude, installation_date,
          last_communication, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `;

      await client.query(insertQuery, [
        reading.sensorId,
        explicitFarmId,
        reading.sensorType,
        `${reading.sensorType} Sensor`,
        reading.location.latitude,
        reading.location.longitude,
        normalizedTimestamp,
        normalizedTimestamp,
        'ACTIVE',
      ]);
    } else {
      const updateQuery = `
        UPDATE iot_devices
        SET last_communication = CASE
              WHEN last_communication IS NULL OR $1 > last_communication THEN $1
              ELSE last_communication
            END,
            updated_at = CURRENT_TIMESTAMP
        WHERE device_id = $2
      `;
      await client.query(updateQuery, [normalizedTimestamp, reading.sensorId]);
    }
  }

  private normalizeDate(value: Date | string, fieldName: string): Date {
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        throw new Error(`Invalid Date value for ${fieldName}`);
      }
      return value;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        throw new Error(`Empty date string for ${fieldName}`);
      }
      const parsed = new Date(trimmed);
      if (Number.isNaN(parsed.getTime())) {
        throw new Error(`Invalid ISO date string for ${fieldName}`);
      }
      return parsed;
    }

    throw new Error(`Unsupported date input for ${fieldName}`);
  }

  private computeImplementationHours(recommendation: YieldOptimizationRecommendation): number {
    const steps = recommendation.implementationSteps ?? [];
    const totalMinutes = steps.reduce((total, step) => {
      const mins = Number(step.estimatedTime);
      return Number.isFinite(mins) && mins > 0 ? total + mins : total;
    }, 0);

    if (totalMinutes <= 0) {
      return 0;
    }
    return Math.ceil(totalMinutes / 60);
  }

  private serializeCalibrationStatus(calibrationStatus: unknown): string {
    if (typeof calibrationStatus === 'string' && calibrationStatus.trim()) {
      return calibrationStatus.trim().slice(0, 20);
    }
    if (
      calibrationStatus &&
      typeof calibrationStatus === 'object' &&
      'status' in calibrationStatus &&
      typeof (calibrationStatus as { status?: unknown }).status === 'string'
    ) {
      return (calibrationStatus as { status: string }).status.trim().slice(0, 20) || 'CALIBRATED';
    }
    return 'CALIBRATED';
  }

  private parseJsonField<T = Record<string, unknown>>(raw: unknown, fallback: T): T {
    if (raw === null || raw === undefined) {
      return fallback;
    }
    if (typeof raw === 'object') {
      return raw as T;
    }
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) {
        return fallback;
      }
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          return JSON.parse(trimmed) as T;
        } catch {
          return trimmed as unknown as T;
        }
      }
      return trimmed as unknown as T;
    }
    return raw as T;
  }

  private parseNumeric(raw: unknown, fallback: number = 0): number {
    if (raw === null || raw === undefined) {
      return fallback;
    }
    const parsed = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  private parseOptionalNumeric(raw: unknown): number | undefined {
    if (raw === null || raw === undefined) {
      return undefined;
    }
    const parsed = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }

  private mapRowToFarmProfile(row: any): FarmProfile {
    return {
      farmId: row.farm_id,
      farmerId: row.farmer_id,
      location: {
        latitude: this.parseNumeric(row.location_latitude),
        longitude: this.parseNumeric(row.location_longitude),
        altitude: this.parseOptionalNumeric(row.location_altitude),
      },
      farmSize: this.parseNumeric(row.farm_size_acres),
      soilType: this.parseJsonField(row.soil_type, {}),
      irrigationType: this.parseJsonField(row.irrigation_type, {}),
      technologyLevel: this.parseJsonField(row.technology_level, {}),
      preferredLanguage: row.preferred_language,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private mapRowToCropData(row: any): CropData {
    return {
      cropId: row.crop_id,
      farmId: row.farm_id,
      cropType: row.crop_type,
      variety: row.variety,
      plantingDate: new Date(row.planting_date),
      expectedHarvestDate: row.expected_harvest_date
        ? new Date(row.expected_harvest_date)
        : new Date(row.planting_date),
      currentGrowthStage: row.current_growth_stage,
      areaPlanted: this.parseNumeric(row.area_planted_acres),
      targetYield: this.parseNumeric(row.target_yield_kg),
      currentHealth: {
        score: this.parseOptionalNumeric(row.current_health_score),
      },
    };
  }

  private mapRowToYieldForecast(
    row: any,
    recommendations: YieldOptimizationRecommendation[] = []
  ): YieldForecast {
    const rawFactors = Array.isArray(row.influencing_factors) ? row.influencing_factors : [];
    const influencingFactors = rawFactors.map((factor: any) => ({
      factor: factor.factor,
      impact: this.parseNumeric(factor.impact),
      description: factor.description ?? '',
      actionable: Boolean(factor.actionable),
    }));

    return {
      cropId: row.crop_id,
      forecastDate: new Date(row.forecast_date),
      predictedYield: this.parseNumeric(row.predicted_yield_kg),
      confidenceLevel: this.parseNumeric(row.confidence_level),
      influencingFactors,
      scenarioAnalysis: [],
      recommendations,
    };
  }

  private mapRowToSensorReading(row: any): SensorReading {
    const readings: SensorReading['readings'] = {};
    const temperature = this.parseOptionalNumeric(row.temperature);
    const humidity = this.parseOptionalNumeric(row.humidity);
    const soilMoisture = this.parseOptionalNumeric(row.soil_moisture);
    const soilPH = this.parseOptionalNumeric(row.soil_ph);
    const lightIntensity = this.parseOptionalNumeric(row.light_intensity);
    const windSpeed = this.parseOptionalNumeric(row.wind_speed);
    const rainfall = this.parseOptionalNumeric(row.rainfall);

    if (temperature !== undefined) readings.temperature = temperature;
    if (humidity !== undefined) readings.humidity = humidity;
    if (soilMoisture !== undefined) readings.soilMoisture = soilMoisture;
    if (soilPH !== undefined) readings.soilPH = soilPH;
    if (lightIntensity !== undefined) readings.lightIntensity = lightIntensity;
    if (windSpeed !== undefined) readings.windSpeed = windSpeed;
    if (rainfall !== undefined) readings.rainfall = rainfall;

    return {
      sensorId: row.device_id,
      sensorType: row.device_type as SensorType,
      location: {
        latitude: this.parseNumeric(row.location_latitude),
        longitude: this.parseNumeric(row.location_longitude),
      },
      timestamp: new Date(row.timestamp),
      readings,
      qualityScore: this.parseNumeric(row.quality_score),
      calibrationStatus: row.calibration_status
        ? ({ status: row.calibration_status } as SensorReading['calibrationStatus'])
        : {},
    };
  }

  private mapRowToPerformanceMetrics(row: any): PerformanceMetrics {
    const result: PerformanceMetrics = {
      farmId: row.farm_id,
      period: {
        startDate: new Date(row.period_start),
        endDate: new Date(row.period_end),
      },
      yieldEfficiency: this.parseNumeric(row.yield_efficiency),
      costEfficiency: this.parseNumeric(row.cost_efficiency),
      resourceUtilization: this.parseNumeric(row.resource_utilization),
      sustainabilityScore: this.parseNumeric(row.sustainability_score),
      benchmarkComparison: this.parseJsonField<BenchmarkComparison>(
        row.benchmark_comparison,
        {}
      ),
    };

    const totalYieldKg = this.parseOptionalNumeric(row.total_yield_kg);
    const totalCost = this.parseOptionalNumeric(row.total_cost);
    const totalRevenue = this.parseOptionalNumeric(row.total_revenue);

    if (totalYieldKg !== undefined) result.totalYieldKg = totalYieldKg;
    if (totalCost !== undefined) result.totalCost = totalCost;
    if (totalRevenue !== undefined) result.totalRevenue = totalRevenue;

    return result;
  }
}
