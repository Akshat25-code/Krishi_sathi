import { Pool, PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { withTransaction } from '../config/database';
import {
  FarmProfile,
  FarmContext,
  CropData,
  CropType,
  YieldForecast,
  YieldOptimizationRecommendation,
  RiskAssessment,
  RiskAlert,
  RiskCategory,
  PreventiveAction,
  OptimizationPlan,
  OptimizationRecommendation,
  ResourceAllocation,
  ResourceType,
  PredictionResult,
  AnalysisType,
  ExplainabilityMetadata,
  SensorReading,
  SensorType,
  PerformanceMetrics,
  BenchmarkComparison,
  SoilTestRecord,
  WeatherObservationRecord,
  CropYieldHistoryRecord,
  MarketPriceRecord,
  IntelligenceRunRecord,
  CommunityInsight,
  PracticeType,
  PriceData,
  YieldRecord,
  WeatherRecord,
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

  async getCropById(cropId: string, farmId?: string): Promise<CropData | null> {
    const query = farmId
      ? 'SELECT * FROM crop_data WHERE crop_id = $1 AND farm_id = $2'
      : 'SELECT * FROM crop_data WHERE crop_id = $1';
    const values = farmId ? [cropId, farmId] : [cropId];

    try {
      const result = await this.pool.query(query, values);
      return result.rows.length > 0 ? this.mapRowToCropData(result.rows[0]) : null;
    } catch (error) {
      console.error('Error getting crop by ID:', error);
      throw new Error(`Failed to get crop: ${this.getErrorMessage(error)}`);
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
        const clampedConfidence = this.clampNumber(forecast.confidenceLevel, 0, 1, 3);

        const forecastQuery = `
          INSERT INTO yield_forecasts (
            forecast_id, crop_id, forecast_date, predicted_yield_kg,
            confidence_level, model_version, scenario_type, valid_until,
            explanation, explainability, model_used
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
          RETURNING *
        `;

        await client.query(forecastQuery, [
          forecastId,
          forecast.cropId,
          forecastDate,
          Math.max(0, Number(forecast.predictedYield.toFixed(2))),
          clampedConfidence,
          forecast.explainability?.evidence?.modelVersion ?? '1.0.0',
          'MOST_LIKELY',
          validUntil,
          forecast.explainability?.explanation ?? null,
          JSON.stringify(forecast.explainability ?? {}),
          forecast.modelUsed ?? null,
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
              this.clampNumber(factor.impact, -1, 1, 2),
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
            const rawRoi = recommendation.costBenefit?.roi;
            const safeRoi =
              typeof rawRoi === 'number' && Number.isFinite(rawRoi)
                ? Number(rawRoi.toFixed(2))
                : null;

            await client.query(recQuery, [
              recId,
              forecastId,
              recommendation.action,
              recommendation.expectedImpact,
              recommendation.costBenefit?.totalCost ?? null,
              recommendation.costBenefit?.expectedBenefit ?? null,
              safeRoi,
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

  async getYieldForecastsByFarmId(farmId: string, limit: number = 20): Promise<YieldForecast[]> {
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
      INNER JOIN crop_data cd ON yf.crop_id = cd.crop_id
      LEFT JOIN yield_influencing_factors yif ON yf.forecast_id = yif.forecast_id
      WHERE cd.farm_id = $1
        AND (yf.valid_until IS NULL OR yf.valid_until > CURRENT_TIMESTAMP)
      GROUP BY yf.id
      ORDER BY yf.forecast_date DESC, yf.created_at DESC
      LIMIT $2
    `;

    try {
      const forecastResult = await this.pool.query(forecastQuery, [farmId, limit]);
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
      console.error('Error getting yield forecasts by farm ID:', error);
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

  async getIoTDevicesByFarmId(farmId: string): Promise<IoTDeviceRegistration[]> {
    const query = `
      SELECT device_id, farm_id, device_type, device_name,
             location_latitude, location_longitude, installation_date,
             battery_level, status
      FROM iot_devices
      WHERE farm_id = $1
      ORDER BY created_at DESC
    `;

    try {
      const result = await this.pool.query(query, [farmId]);
      return result.rows.map((row) => ({
        deviceId: row.device_id,
        farmId: row.farm_id,
        deviceType: row.device_type,
        deviceName: row.device_name ?? undefined,
        location: {
          latitude: this.parseNumeric(row.location_latitude),
          longitude: this.parseNumeric(row.location_longitude),
        },
        installationDate: row.installation_date ? new Date(row.installation_date) : undefined,
        batteryLevel: this.parseOptionalNumeric(row.battery_level),
        status: row.status,
      }));
    } catch (error) {
      console.error('Error getting IoT devices by farm ID:', error);
      throw new Error(`Failed to get IoT devices: ${this.getErrorMessage(error)}`);
    }
  }

  async getLatestSensorReadingsByFarm(farmId: string, limit: number = 100): Promise<SensorReading[]> {
    const query = `
      SELECT
        sr.*,
        d.farm_id,
        d.device_type,
        d.location_latitude,
        d.location_longitude
      FROM sensor_readings sr
      INNER JOIN iot_devices d ON sr.device_id = d.device_id
      WHERE d.farm_id = $1
      ORDER BY sr.timestamp DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [farmId, limit]);
      return result.rows.map((row) => this.mapRowToSensorReading(row));
    } catch (error) {
      console.error('Error getting latest sensor readings by farm:', error);
      throw new Error(`Failed to get sensor readings for farm: ${this.getErrorMessage(error)}`);
    }
  }

  async getPerformanceMetricsByFarm(farmId: string, limit: number = 10): Promise<PerformanceMetrics[]> {
    const query = `
      SELECT *
      FROM performance_metrics
      WHERE farm_id = $1
      ORDER BY period_end DESC, created_at DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [farmId, limit]);
      return result.rows.map((row) => this.mapRowToPerformanceMetrics(row));
    } catch (error) {
      console.error('Error getting performance metrics by farm:', error);
      throw new Error(`Failed to get performance metrics: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // RISK ASSESSMENT & ALERT OPERATIONS
  // ============================================================================

  async saveRiskAssessment(
    assessment: RiskAssessment,
    timeHorizonHours: number = 72
  ): Promise<RiskAssessment> {
    const assessmentDate = this.normalizeDate(
      assessment.assessmentDate,
      'assessment.assessmentDate'
    );
    const horizon = Math.max(1, Math.round(timeHorizonHours));

    try {
      return await withTransaction(async (client) => {
        const assessmentId = `risk_${randomUUID()}`;
        const expiresAt = new Date(assessmentDate.getTime() + horizon * 60 * 60 * 1000);
        const clampedScore = Math.max(0, Math.min(100, Math.round(assessment.overallRiskScore)));

        await client.query(
          `INSERT INTO risk_assessments (
             assessment_id, farm_id, assessment_date, time_horizon_hours,
             overall_risk_score, expires_at, explainability, engine_statuses, raw_details
           ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)`,
          [
            assessmentId,
            assessment.farmId,
            assessmentDate,
            horizon,
            clampedScore,
            expiresAt,
            JSON.stringify(assessment.explainability ?? {}),
            JSON.stringify(assessment.engineStatuses ?? {}),
            JSON.stringify({
              immediateThreats: assessment.immediateThreats ?? [],
              preventiveActions: assessment.preventiveActions ?? [],
              monitoringRecommendations: assessment.monitoringRecommendations ?? [],
            }),
          ]
        );

        for (const cat of assessment.riskCategories ?? []) {
          const riskLevel =
            typeof cat.riskLevel === 'string'
              ? cat.riskLevel.slice(0, 50)
              : JSON.stringify(cat.riskLevel ?? 'UNKNOWN').slice(0, 50);
          const description =
            typeof cat.potentialImpact === 'string'
              ? cat.potentialImpact
              : JSON.stringify(cat.potentialImpact ?? {});

          await client.query(
            `INSERT INTO risk_categories (
               assessment_id, category, risk_level, probability, potential_impact_description
             ) VALUES ($1, $2, $3, $4, $5)`,
            [
              assessmentId,
              cat.category,
              riskLevel,
              this.clampNumber(cat.probability, 0, 1, 2),
              description,
            ]
          );
        }

        const alertsToPersist: RiskAlert[] = (assessment.immediateThreats ?? [])
          .filter((threat) => threat.severity === 'HIGH' || threat.severity === 'CRITICAL')
          .map((threat) => ({
            alertId: threat.threatId ?? `alert_${randomUUID()}`,
            riskType: this.mapThreatToRiskType(threat.threatType),
            severity: threat.severity ?? 'MEDIUM',
            probability: this.clampNumber(threat.probability ?? 0.6, 0, 1, 2),
            timeToImpact: Math.max(1, Math.round(threat.timeToImpactHours ?? horizon)),
            preventiveActions: assessment.preventiveActions ?? [],
            estimatedImpact: {
              description: threat.description ?? 'Elevated risk detected',
            },
            createdAt: assessmentDate,
          }));

        if (alertsToPersist.length > 0) {
          await this.insertRiskAlertsWithClient(client, assessment.farmId, alertsToPersist);
        }

        return {
          ...assessment,
          assessmentDate,
          overallRiskScore: clampedScore,
        };
      }, this.pool);
    } catch (error) {
      console.error('Error saving risk assessment:', error);
      throw new Error(`Failed to save risk assessment: ${this.getErrorMessage(error)}`);
    }
  }

  async getRiskAssessmentsByFarmId(farmId: string, limit: number = 10): Promise<RiskAssessment[]> {
    const query = `
      SELECT ra.*,
             COALESCE(
               jsonb_agg(
                 jsonb_build_object(
                   'category', rc.category,
                   'riskLevel', rc.risk_level,
                   'probability', rc.probability,
                   'potentialImpactDescription', rc.potential_impact_description
                 )
               ) FILTER (WHERE rc.id IS NOT NULL),
               '[]'::jsonb
             ) AS risk_categories
      FROM risk_assessments ra
      LEFT JOIN risk_categories rc ON ra.assessment_id = rc.assessment_id
      WHERE ra.farm_id = $1
      GROUP BY ra.id
      ORDER BY ra.assessment_date DESC, ra.created_at DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [farmId, limit]);
      return result.rows.map((row) => this.mapRowToRiskAssessment(row));
    } catch (error) {
      console.error('Error getting risk assessments by farm ID:', error);
      throw new Error(`Failed to get risk assessments: ${this.getErrorMessage(error)}`);
    }
  }

  async saveRiskAlerts(farmId: string, alerts: RiskAlert[]): Promise<RiskAlert[]> {
    if (alerts.length === 0) return [];

    try {
      return await withTransaction(async (client) => {
        return await this.insertRiskAlertsWithClient(client, farmId, alerts);
      }, this.pool);
    } catch (error) {
      console.error('Error saving risk alerts:', error);
      throw new Error(`Failed to save risk alerts: ${this.getErrorMessage(error)}`);
    }
  }

  async getActiveRiskAlertsByFarmId(farmId: string, limit: number = 20): Promise<RiskAlert[]> {
    const query = `
      SELECT ra.*,
             COALESCE(
               jsonb_agg(
                 jsonb_build_object(
                   'actionId', pa.action_id,
                   'description', pa.action_description,
                   'priority', pa.priority,
                   'estimatedCost', pa.estimated_cost,
                   'timeToCompleteHours', pa.time_to_complete_hours,
                   'requiredResources', COALESCE(pa.required_resources, ARRAY[]::text[])
                 )
               ) FILTER (WHERE pa.id IS NOT NULL),
               '[]'::jsonb
             ) AS preventive_actions
      FROM risk_alerts ra
      LEFT JOIN preventive_actions pa ON ra.alert_id = pa.alert_id
      WHERE ra.farm_id = $1
        AND ra.is_active = true
      GROUP BY ra.id
      ORDER BY ra.created_at DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [farmId, limit]);
      return result.rows.map((row) => ({
        alertId: row.alert_id,
        riskType: row.risk_type,
        severity: row.severity,
        probability: this.parseNumeric(row.probability),
        timeToImpact: this.parseNumeric(row.time_to_impact_hours),
        preventiveActions: Array.isArray(row.preventive_actions)
          ? row.preventive_actions.map((pa: any) => ({
              actionId: pa.actionId,
              description: pa.description,
              priority: this.parseNumeric(pa.priority),
              estimatedCost: this.parseOptionalNumeric(pa.estimatedCost),
              timeToCompleteHours: this.parseOptionalNumeric(pa.timeToCompleteHours),
              requiredResources: Array.isArray(pa.requiredResources) ? pa.requiredResources : [],
            }))
          : [],
        estimatedImpact: {
          description: row.alert_message,
        },
        createdAt: new Date(row.created_at),
      }));
    } catch (error) {
      console.error('Error getting active risk alerts:', error);
      throw new Error(`Failed to get active risk alerts: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // RESOURCE OPTIMIZATION PLAN OPERATIONS
  // ============================================================================

  async saveOptimizationPlan(
    plan: OptimizationPlan,
    options: {
      cropId?: string;
      optimizationType?: string;
      totalExpectedSavings?: number;
      recommendations?: Array<{
        resourceType: string;
        recommendationText: string;
        expectedSavings?: number;
        implementationDifficulty?: 'EASY' | 'MEDIUM' | 'HARD';
        priority?: 'LOW' | 'MEDIUM' | 'HIGH';
      }>;
    } = {}
  ): Promise<OptimizationPlan> {
    const planDate = this.normalizeDate(plan.planDate, 'plan.planDate');
    const optimizationType = (options.optimizationType ?? 'INTEGRATED_RESOURCE').slice(0, 100);
    const totalExpectedSavings =
      options.totalExpectedSavings ??
      (plan.resourceAllocations ?? []).reduce((sum, alloc) => sum + (alloc.expectedSavings ?? 0), 0);

    try {
      return await withTransaction(async (client) => {
        const planId = `opt_${randomUUID()}`;

        await client.query(
          `INSERT INTO optimization_plans (
             plan_id, farm_id, crop_id, plan_date, optimization_type,
             total_expected_savings, implementation_status,
             optimization_goals, explainability, plan_details
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb)`,
          [
            planId,
            plan.farmId,
            options.cropId ?? null,
            planDate,
            optimizationType,
            Number(totalExpectedSavings.toFixed(2)),
            'PENDING',
            JSON.stringify(plan.optimizationGoals ?? []),
            JSON.stringify(plan.explainability ?? {}),
            JSON.stringify({
              timingRecommendations: plan.timingRecommendations ?? [],
              expectedOutcomes: plan.expectedOutcomes ?? [],
              implementationSchedule: plan.implementationSchedule ?? {},
              details: plan.details ?? {},
            }),
          ]
        );

        for (const alloc of plan.resourceAllocations ?? []) {
          const allocationId = alloc.allocationId ?? `alloc_${randomUUID()}`;
          await client.query(
            `INSERT INTO resource_allocations (
               allocation_id, plan_id, resource_type, current_usage_amount,
               current_usage_unit, optimized_usage_amount, optimized_usage_unit,
               expected_savings, confidence_score
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              allocationId,
              planId,
              this.normalizeResourceType(alloc.resourceType),
              alloc.currentUsageAmount ?? null,
              alloc.currentUsageUnit ? alloc.currentUsageUnit.slice(0, 20) : null,
              alloc.optimizedUsageAmount ?? null,
              alloc.optimizedUsageUnit ? alloc.optimizedUsageUnit.slice(0, 20) : null,
              alloc.expectedSavings ?? null,
              alloc.confidenceScore !== undefined
                ? this.clampNumber(alloc.confidenceScore, 0, 1, 2)
                : null,
            ]
          );
        }

        for (const rec of options.recommendations ?? []) {
          await client.query(
            `INSERT INTO optimization_recommendations (
               recommendation_id, plan_id, resource_type, recommendation_text,
               expected_savings, implementation_difficulty, priority
             ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              `optrec_${randomUUID()}`,
              planId,
              rec.resourceType.slice(0, 50),
              rec.recommendationText,
              rec.expectedSavings ?? null,
              rec.implementationDifficulty ?? 'MEDIUM',
              rec.priority ?? 'MEDIUM',
            ]
          );
        }

        return {
          ...plan,
          planDate,
        };
      }, this.pool);
    } catch (error) {
      console.error('Error saving optimization plan:', error);
      throw new Error(`Failed to save optimization plan: ${this.getErrorMessage(error)}`);
    }
  }

  async getOptimizationPlansByFarmId(
    farmId: string,
    optimizationType?: string,
    limit: number = 20
  ): Promise<OptimizationPlan[]> {
    const query = optimizationType
      ? `
        SELECT op.*,
               COALESCE(
                 jsonb_agg(
                   jsonb_build_object(
                     'allocationId', ra.allocation_id,
                     'resourceType', ra.resource_type,
                     'currentUsageAmount', ra.current_usage_amount,
                     'currentUsageUnit', ra.current_usage_unit,
                     'optimizedUsageAmount', ra.optimized_usage_amount,
                     'optimizedUsageUnit', ra.optimized_usage_unit,
                     'expectedSavings', ra.expected_savings,
                     'confidenceScore', ra.confidence_score
                   )
                 ) FILTER (WHERE ra.id IS NOT NULL),
                 '[]'::jsonb
               ) AS allocations
        FROM optimization_plans op
        LEFT JOIN resource_allocations ra ON op.plan_id = ra.plan_id
        WHERE op.farm_id = $1 AND op.optimization_type = $2
        GROUP BY op.id
        ORDER BY op.plan_date DESC, op.created_at DESC
        LIMIT $3
      `
      : `
        SELECT op.*,
               COALESCE(
                 jsonb_agg(
                   jsonb_build_object(
                     'allocationId', ra.allocation_id,
                     'resourceType', ra.resource_type,
                     'currentUsageAmount', ra.current_usage_amount,
                     'currentUsageUnit', ra.current_usage_unit,
                     'optimizedUsageAmount', ra.optimized_usage_amount,
                     'optimizedUsageUnit', ra.optimized_usage_unit,
                     'expectedSavings', ra.expected_savings,
                     'confidenceScore', ra.confidence_score
                   )
                 ) FILTER (WHERE ra.id IS NOT NULL),
                 '[]'::jsonb
               ) AS allocations
        FROM optimization_plans op
        LEFT JOIN resource_allocations ra ON op.plan_id = ra.plan_id
        WHERE op.farm_id = $1
        GROUP BY op.id
        ORDER BY op.plan_date DESC, op.created_at DESC
        LIMIT $2
      `;
    const values = optimizationType ? [farmId, optimizationType, limit] : [farmId, limit];

    try {
      const result = await this.pool.query(query, values);
      return result.rows.map((row) => this.mapRowToOptimizationPlan(row));
    } catch (error) {
      console.error('Error getting optimization plans:', error);
      throw new Error(`Failed to get optimization plans: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // PREDICTION RESULTS & INTELLIGENCE RUNS (IDEMPOTENCY / AUDIT)
  // ============================================================================

  async savePredictionResult(
    farmId: string,
    prediction: PredictionResult,
    options: {
      cropId?: string;
      idempotencyKey?: string;
      modelVersion?: string;
    } = {}
  ): Promise<PredictionResult> {
    const generatedAt = this.normalizeDate(prediction.generatedAt, 'prediction.generatedAt');
    const validUntil = this.normalizeDate(prediction.validUntil, 'prediction.validUntil');
    const query = `
      INSERT INTO prediction_results (
        prediction_id, farm_id, crop_id, idempotency_key, analysis_type,
        result_data, confidence, model_version, generated_at, valid_until,
        explainability, missing_inputs, limitations, engine_name, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10,
        $11::jsonb, $12::jsonb, $13::jsonb, $14, $15
      )
      ON CONFLICT (prediction_id) DO NOTHING
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, [
        prediction.predictionId,
        farmId,
        options.cropId ?? null,
        options.idempotencyKey ?? null,
        prediction.analysisType,
        JSON.stringify(prediction.result ?? {}),
        this.clampNumber(prediction.confidence, 0, 1, 2),
        options.modelVersion ?? prediction.explainability?.evidence?.modelVersion ?? '1.0.0',
        generatedAt,
        validUntil,
        JSON.stringify(prediction.explainability ?? {}),
        JSON.stringify(prediction.explainability?.missingData ?? []),
        JSON.stringify(prediction.explainability?.limitations ?? []),
        prediction.engineName ?? null,
        prediction.status ?? 'COMPLETED',
      ]);

      if (result.rows.length === 0) {
        return prediction;
      }
      return this.mapRowToPredictionResult(result.rows[0]);
    } catch (error) {
      console.error('Error saving prediction result:', error);
      throw new Error(`Failed to save prediction result: ${this.getErrorMessage(error)}`);
    }
  }

  async getPredictionResultsByFarmId(
    farmId: string,
    analysisType?: AnalysisType,
    limit: number = 20
  ): Promise<PredictionResult[]> {
    const query = analysisType
      ? `SELECT * FROM prediction_results WHERE farm_id = $1 AND analysis_type = $2 ORDER BY generated_at DESC LIMIT $3`
      : `SELECT * FROM prediction_results WHERE farm_id = $1 ORDER BY generated_at DESC LIMIT $2`;
    const values = analysisType ? [farmId, analysisType, limit] : [farmId, limit];

    try {
      const result = await this.pool.query(query, values);
      return result.rows.map((row) => this.mapRowToPredictionResult(row));
    } catch (error) {
      console.error('Error getting prediction results:', error);
      throw new Error(`Failed to get prediction results: ${this.getErrorMessage(error)}`);
    }
  }

  async saveIntelligenceRun(record: IntelligenceRunRecord): Promise<IntelligenceRunRecord> {
    const query = `
      INSERT INTO intelligence_runs (
        run_id, farm_id, idempotency_key, request_type, status,
        engine_statuses, missing_inputs, failed_engines, response_payload
      ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb)
      ON CONFLICT (farm_id, idempotency_key) WHERE idempotency_key IS NOT NULL
      DO NOTHING
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, [
        record.runId,
        record.farmId,
        record.idempotencyKey ?? null,
        record.requestType,
        record.status,
        JSON.stringify(record.engineStatuses ?? {}),
        JSON.stringify(record.missingInputs ?? []),
        JSON.stringify(record.failedEngines ?? []),
        JSON.stringify(record.responsePayload ?? {}),
      ]);

      if (result.rows.length > 0) {
        return this.mapRowToIntelligenceRun(result.rows[0]);
      }

      if (record.idempotencyKey) {
        const existing = await this.findIntelligenceRunByIdempotencyKey(
          record.farmId,
          record.idempotencyKey
        );
        if (existing) {
          return existing;
        }
      }

      return record;
    } catch (error) {
      console.error('Error saving intelligence run:', error);
      throw new Error(`Failed to save intelligence run: ${this.getErrorMessage(error)}`);
    }
  }

  async findIntelligenceRunByIdempotencyKey(
    farmId: string,
    idempotencyKey: string
  ): Promise<IntelligenceRunRecord | null> {
    const query = `
      SELECT * FROM intelligence_runs
      WHERE farm_id = $1 AND idempotency_key = $2
      ORDER BY created_at DESC
      LIMIT 1
    `;

    try {
      const result = await this.pool.query(query, [farmId, idempotencyKey]);
      return result.rows.length > 0 ? this.mapRowToIntelligenceRun(result.rows[0]) : null;
    } catch (error) {
      console.error('Error finding intelligence run by idempotency key:', error);
      throw new Error(`Failed to find intelligence run: ${this.getErrorMessage(error)}`);
    }
  }

  async getIntelligenceRunsByFarmId(
    farmId: string,
    limit: number = 20
  ): Promise<IntelligenceRunRecord[]> {
    const query = `
      SELECT * FROM intelligence_runs
      WHERE farm_id = $1
      ORDER BY created_at DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [farmId, limit]);
      return result.rows.map((row) => this.mapRowToIntelligenceRun(row));
    } catch (error) {
      console.error('Error getting intelligence runs:', error);
      throw new Error(`Failed to get intelligence runs: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // DOMAIN INPUT PERSISTENCE (SOIL LABS, YIELD HISTORY, WEATHER, MARKET, COMMUNITY)
  // ============================================================================

  async saveSoilTestResult(record: SoilTestRecord): Promise<SoilTestRecord> {
    const sampleDate = this.normalizeDate(record.sampleDate, 'record.sampleDate');
    const sampleId = record.sampleId?.trim() || `soil_${randomUUID()}`;

    const query = `
      INSERT INTO soil_test_results (
        sample_id, farm_id, sample_date, ph, organic_matter_pct,
        nitrogen_ppm, phosphorus_ppm, potassium_ppm, electrical_conductivity,
        micronutrients, laboratory_name, raw_results
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12::jsonb)
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, [
        sampleId,
        record.farmId,
        sampleDate,
        record.ph ?? null,
        record.organicMatterPct ?? null,
        record.nitrogenPpm ?? null,
        record.phosphorusPpm ?? null,
        record.potassiumPpm ?? null,
        record.electricalConductivity ?? null,
        JSON.stringify(record.micronutrients ?? {}),
        record.laboratoryName ?? null,
        JSON.stringify(record.rawResults ?? {}),
      ]);
      return this.mapRowToSoilTestRecord(result.rows[0]);
    } catch (error) {
      console.error('Error saving soil test result:', error);
      throw new Error(`Failed to save soil test result: ${this.getErrorMessage(error)}`);
    }
  }

  async getLatestSoilTestResults(farmId: string, limit: number = 10): Promise<SoilTestRecord[]> {
    const query = `
      SELECT * FROM soil_test_results
      WHERE farm_id = $1
      ORDER BY sample_date DESC, created_at DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [farmId, limit]);
      return result.rows.map((row) => this.mapRowToSoilTestRecord(row));
    } catch (error) {
      console.error('Error getting soil test results:', error);
      throw new Error(`Failed to get soil test results: ${this.getErrorMessage(error)}`);
    }
  }

  async saveCropYieldHistory(record: CropYieldHistoryRecord): Promise<CropYieldHistoryRecord> {
    const historyId = record.historyId?.trim() || `yhist_${randomUUID()}`;
    const harvestDate = record.harvestDate
      ? this.normalizeDate(record.harvestDate, 'record.harvestDate')
      : null;

    if (record.cropId) {
      const crop = await this.getCropById(record.cropId, record.farmId);
      if (!crop) {
        throw new Error(
          `Crop "${record.cropId}" does not belong to farm "${record.farmId}" or does not exist`
        );
      }
    }

    const yieldPerAcre =
      record.yieldPerAcre ??
      (record.areaPlantedAcres && record.areaPlantedAcres > 0
        ? Number((record.actualYieldKg / record.areaPlantedAcres).toFixed(2))
        : null);

    const query = `
      INSERT INTO crop_yield_history (
        history_id, farm_id, crop_id, crop_type, harvest_year,
        harvest_date, actual_yield_kg, area_planted_acres, yield_per_acre,
        weather_summary, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, [
        historyId,
        record.farmId,
        record.cropId ?? null,
        record.cropType,
        record.harvestYear,
        harvestDate,
        record.actualYieldKg,
        record.areaPlantedAcres ?? null,
        yieldPerAcre,
        JSON.stringify(record.weatherSummary ?? {}),
        record.notes ?? null,
      ]);
      return this.mapRowToCropYieldHistory(result.rows[0]);
    } catch (error) {
      console.error('Error saving crop yield history:', error);
      throw new Error(`Failed to save crop yield history: ${this.getErrorMessage(error)}`);
    }
  }

  async getHistoricalYieldRecords(
    farmId: string,
    cropType?: string,
    limit: number = 25
  ): Promise<CropYieldHistoryRecord[]> {
    const query = cropType
      ? `SELECT * FROM crop_yield_history WHERE farm_id = $1 AND crop_type = $2 ORDER BY harvest_year DESC, created_at DESC LIMIT $3`
      : `SELECT * FROM crop_yield_history WHERE farm_id = $1 ORDER BY harvest_year DESC, created_at DESC LIMIT $2`;
    const values = cropType ? [farmId, cropType, limit] : [farmId, limit];

    try {
      const result = await this.pool.query(query, values);
      return result.rows.map((row) => this.mapRowToCropYieldHistory(row));
    } catch (error) {
      console.error('Error getting crop yield history:', error);
      throw new Error(`Failed to get crop yield history: ${this.getErrorMessage(error)}`);
    }
  }

  async saveWeatherObservation(record: WeatherObservationRecord): Promise<WeatherObservationRecord> {
    const observedAt = this.normalizeDate(record.observedAt, 'record.observedAt');
    const observationId = record.observationId?.trim() || `wobs_${randomUUID()}`;

    const query = `
      INSERT INTO weather_observations (
        observation_id, farm_id, observed_at, source, is_forecast,
        temperature_c, temp_min_c, temp_max_c, humidity_pct, rainfall_mm,
        wind_speed_kmh, solar_radiation, evapotranspiration_mm, raw_payload
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb)
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, [
        observationId,
        record.farmId,
        observedAt,
        record.source ?? 'SUPPLIED',
        Boolean(record.isForecast),
        record.temperatureC ?? null,
        record.tempMinC ?? null,
        record.tempMaxC ?? null,
        record.humidityPct ?? null,
        record.rainfallMm ?? null,
        record.windSpeedKmh ?? null,
        record.solarRadiation ?? null,
        record.evapotranspirationMm ?? null,
        JSON.stringify(record.rawPayload ?? {}),
      ]);
      return this.mapRowToWeatherObservation(result.rows[0]);
    } catch (error) {
      console.error('Error saving weather observation:', error);
      throw new Error(`Failed to save weather observation: ${this.getErrorMessage(error)}`);
    }
  }

  async getWeatherObservations(
    farmId: string,
    limit: number = 48
  ): Promise<WeatherObservationRecord[]> {
    const query = `
      SELECT * FROM weather_observations
      WHERE farm_id = $1
      ORDER BY observed_at DESC, created_at DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [farmId, limit]);
      return result.rows.map((row) => this.mapRowToWeatherObservation(row));
    } catch (error) {
      console.error('Error getting weather observations:', error);
      throw new Error(`Failed to get weather observations: ${this.getErrorMessage(error)}`);
    }
  }

  async saveMarketPriceBatch(records: Array<MarketPriceRecord | PriceData>): Promise<number> {
    if (records.length === 0) return 0;

    try {
      return await withTransaction(async (client) => {
        let upserted = 0;

        for (const item of records) {
          const isMarketRecord = 'recordedDate' in item;
          const recordedDate = this.normalizeDate(
            isMarketRecord ? item.recordedDate : item.date,
            'recordedDate'
          );
          const pricePerQuintal = isMarketRecord ? item.pricePerQuintal : item.price;
          const volumeQuintals = isMarketRecord ? item.volumeQuintals : item.volume;
          const priceId = (isMarketRecord && item.priceId) || `mprice_${randomUUID()}`;
          const metadata = isMarketRecord ? item.metadata ?? {} : {};

          const query = `
            INSERT INTO market_price_history (
              price_id, crop_type, region, mandi_name, recorded_date,
              price_per_quintal, volume_quintals, market_condition, source, metadata
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
            ON CONFLICT (crop_type, region, COALESCE(mandi_name, ''), recorded_date)
            DO UPDATE SET
              price_per_quintal = EXCLUDED.price_per_quintal,
              volume_quintals = COALESCE(EXCLUDED.volume_quintals, market_price_history.volume_quintals),
              market_condition = COALESCE(EXCLUDED.market_condition, market_price_history.market_condition),
              source = EXCLUDED.source,
              metadata = EXCLUDED.metadata
          `;

          const res = await client.query(query, [
            priceId,
            item.cropType,
            item.region,
            item.mandiName ?? null,
            recordedDate,
            pricePerQuintal,
            volumeQuintals ?? null,
            item.marketCondition ?? null,
            item.source ?? 'SUPPLIED',
            JSON.stringify(metadata),
          ]);
          if (res.rowCount && res.rowCount > 0) {
            upserted++;
          }
        }

        return upserted;
      }, this.pool);
    } catch (error) {
      console.error('Error saving market price batch:', error);
      throw new Error(`Failed to save market prices: ${this.getErrorMessage(error)}`);
    }
  }

  async getMarketPriceHistory(
    cropType: string,
    region?: string,
    limit: number = 90
  ): Promise<MarketPriceRecord[]> {
    const query = region
      ? `
        SELECT * FROM (
          SELECT * FROM market_price_history
          WHERE crop_type = $1 AND LOWER(region) = LOWER($2)
          ORDER BY recorded_date DESC
          LIMIT $3
        ) sub
        ORDER BY recorded_date ASC
      `
      : `
        SELECT * FROM (
          SELECT * FROM market_price_history
          WHERE crop_type = $1
          ORDER BY recorded_date DESC
          LIMIT $2
        ) sub
        ORDER BY recorded_date ASC
      `;
    const values = region ? [cropType, region, limit] : [cropType, limit];

    try {
      const result = await this.pool.query(query, values);
      return result.rows.map((row) => ({
        priceId: row.price_id,
        cropType: row.crop_type,
        region: row.region,
        mandiName: row.mandi_name ?? undefined,
        recordedDate: new Date(row.recorded_date),
        pricePerQuintal: this.parseNumeric(row.price_per_quintal),
        volumeQuintals: this.parseOptionalNumeric(row.volume_quintals),
        marketCondition: row.market_condition ?? undefined,
        source: row.source,
        metadata: this.parseJsonField(row.metadata, {}),
      }));
    } catch (error) {
      console.error('Error getting market price history:', error);
      throw new Error(`Failed to get market price history: ${this.getErrorMessage(error)}`);
    }
  }

  async saveCommunityInsight(insight: CommunityInsight): Promise<CommunityInsight> {
    const insightId = insight.insightId?.trim() || `insight_${randomUUID()}`;
    const sampleSize = Array.isArray(insight.farmerTestimonials)
      ? Math.max(1, insight.farmerTestimonials.length)
      : 1;
    const description =
      typeof insight.implementationGuide === 'object' &&
      insight.implementationGuide !== null &&
      'summary' in (insight.implementationGuide as Record<string, unknown>)
        ? String((insight.implementationGuide as Record<string, unknown>).summary)
        : `${insight.practiceType} insight for ${insight.cropType} in ${insight.region}`;

    const query = `
      INSERT INTO community_insights (
        insight_id, practice_type, crop_type, region, success_rate,
        average_improvement_percentage, sample_size, insight_description,
        applicable_conditions
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
      ON CONFLICT (insight_id) DO UPDATE SET
        success_rate = EXCLUDED.success_rate,
        average_improvement_percentage = EXCLUDED.average_improvement_percentage,
        sample_size = EXCLUDED.sample_size,
        insight_description = EXCLUDED.insight_description,
        applicable_conditions = EXCLUDED.applicable_conditions,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;

    try {
      const result = await this.pool.query(query, [
        insightId,
        insight.practiceType,
        insight.cropType,
        insight.region,
        this.clampNumber(insight.successRate, 0, 1, 2),
        Number(insight.averageImprovement.toFixed(2)),
        sampleSize,
        description,
        JSON.stringify(insight.applicableConditions ?? []),
      ]);
      return this.mapRowToCommunityInsight(result.rows[0]);
    } catch (error) {
      console.error('Error saving community insight:', error);
      throw new Error(`Failed to save community insight: ${this.getErrorMessage(error)}`);
    }
  }

  async getCommunityInsights(
    cropType?: string,
    region?: string,
    limit: number = 10
  ): Promise<CommunityInsight[]> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIdx = 1;

    if (cropType) {
      conditions.push(`crop_type = $${paramIdx++}`);
      values.push(cropType);
    }
    if (region) {
      conditions.push(`LOWER(region) = LOWER($${paramIdx++})`);
      values.push(region);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    values.push(limit);

    const query = `
      SELECT * FROM community_insights
      ${whereClause}
      ORDER BY success_rate DESC NULLS LAST, sample_size DESC, updated_at DESC
      LIMIT $${paramIdx}
    `;

    try {
      const result = await this.pool.query(query, values);
      return result.rows.map((row) => this.mapRowToCommunityInsight(row));
    } catch (error) {
      console.error('Error getting community insights:', error);
      throw new Error(`Failed to get community insights: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // INTEGRATED CONTEXT LOADER & INVENTORY (ZERO INVENTED DATA)
  // ============================================================================

  async loadFarmIntelligenceContext(farmId: string): Promise<FarmContext | null> {
    const farmProfile = await this.getFarmProfile(farmId);
    if (!farmProfile) {
      return null;
    }

    const [currentCrops, iotSensorData, soilTests, weatherObservations, yieldHistory] =
      await Promise.all([
        this.getCropsByFarmId(farmId),
        this.getLatestSensorReadingsByFarm(farmId, 100),
        this.getLatestSoilTestResults(farmId, 20),
        this.getWeatherObservations(farmId, 48),
        this.getHistoricalYieldRecords(farmId, undefined, 25),
      ]);

    const soilObj =
      farmProfile.soilType && typeof farmProfile.soilType === 'object' && !Array.isArray(farmProfile.soilType)
        ? (farmProfile.soilType as Record<string, unknown>)
        : {};
    const explicitRegion =
      typeof soilObj.region === 'string' && soilObj.region.trim()
        ? soilObj.region.trim()
        : undefined;

    const cropTypes = Array.from(new Set(currentCrops.map((crop) => crop.cropType)));
    let currentPrices: PriceData[] = [];
    if (cropTypes.length > 0) {
      const priceBatches = await Promise.all(
        cropTypes.map((ct) => this.getMarketPriceHistory(ct, explicitRegion, 90))
      );
      currentPrices = priceBatches.flat().map((record) => ({
        cropType: record.cropType,
        region: record.region,
        mandiName: record.mandiName,
        date: record.recordedDate,
        price: record.pricePerQuintal,
        volume: record.volumeQuintals,
        marketCondition: record.marketCondition,
        source: record.source,
      }));
    }

    const latestSoil = soilTests[0];
    const sensorPh = iotSensorData.find((r) => r.readings.soilPH !== undefined)?.readings.soilPH;
    const soilConditions = {
      ph: latestSoil?.ph ?? sensorPh,
      organicMatterPct: latestSoil?.organicMatterPct,
      nitrogenPpm: latestSoil?.nitrogenPpm,
      phosphorusPpm: latestSoil?.phosphorusPpm,
      potassiumPpm: latestSoil?.potassiumPpm,
      electricalConductivity: latestSoil?.electricalConductivity,
      latestSampleDate: latestSoil?.sampleDate,
      samples: soilTests,
    };

    const currentWeatherObs = weatherObservations.find((w) => !w.isForecast) ?? weatherObservations[0];
    const forecastObs = weatherObservations.filter((w) => w.isForecast);
    const weather = {
      temperatureC: currentWeatherObs?.temperatureC,
      tempMinC: currentWeatherObs?.tempMinC,
      tempMaxC: currentWeatherObs?.tempMaxC,
      humidityPct: currentWeatherObs?.humidityPct,
      rainfallMm: currentWeatherObs?.rainfallMm,
      windSpeedKmh: currentWeatherObs?.windSpeedKmh,
      solarRadiation: currentWeatherObs?.solarRadiation,
      evapotranspirationMm: currentWeatherObs?.evapotranspirationMm,
      observedAt: currentWeatherObs?.observedAt,
      source: currentWeatherObs?.source,
      forecastDays: forecastObs.map((obs) => ({
        date: obs.observedAt,
        tempMinC: obs.tempMinC,
        tempMaxC: obs.tempMaxC,
        humidityPct: obs.humidityPct,
        rainfallMm: obs.rainfallMm,
        windSpeedKmh: obs.windSpeedKmh,
        solarRadiation: obs.solarRadiation,
        evapotranspirationMm: obs.evapotranspirationMm,
      })),
    };

    const previousYields: YieldRecord[] = yieldHistory.map((row) => ({
      historyId: row.historyId,
      cropId: row.cropId,
      cropType: row.cropType,
      harvestYear: row.harvestYear,
      harvestDate: row.harvestDate,
      actualYieldKg: row.actualYieldKg,
      areaPlantedAcres: row.areaPlantedAcres,
      yieldPerAcre: row.yieldPerAcre,
      weatherSummary: row.weatherSummary,
    }));

    const weatherHistory: WeatherRecord[] = weatherObservations
      .filter((w) => !w.isForecast)
      .map((w) => ({
        observedAt: w.observedAt,
        temperatureC: w.temperatureC,
        humidityPct: w.humidityPct,
        rainfallMm: w.rainfallMm,
        windSpeedKmh: w.windSpeedKmh,
        source: w.source,
      }));

    return {
      farmProfile,
      currentCrops,
      environmentalData: {
        weather,
        soilConditions,
        climateData: {
          region: explicitRegion,
        },
      },
      historicalData: {
        previousYields,
        weatherHistory,
        practiceHistory: [],
      },
      iotSensorData,
      marketContext: {
        currentPrices,
        priceForecasts: [],
        marketTrends: [],
      },
    };
  }

  async getFarmDataInventory(farmId: string): Promise<{
    farmExists: boolean;
    cropsCount: number;
    iotDevicesCount: number;
    sensorReadingsCount: number;
    soilTestsCount: number;
    yieldHistoryCount: number;
    weatherObservationsCount: number;
    marketPriceRecordsCount: number;
    lastRun: { runId: string; status: string; createdAt: Date } | null;
  }> {
    const farm = await this.getFarmProfile(farmId);
    if (!farm) {
      return {
        farmExists: false,
        cropsCount: 0,
        iotDevicesCount: 0,
        sensorReadingsCount: 0,
        soilTestsCount: 0,
        yieldHistoryCount: 0,
        weatherObservationsCount: 0,
        marketPriceRecordsCount: 0,
        lastRun: null,
      };
    }

    const [
      cropsRes,
      devicesRes,
      readingsRes,
      soilRes,
      yieldRes,
      weatherRes,
      marketRes,
      lastRunRes,
    ] = await Promise.all([
      this.pool.query('SELECT COUNT(*)::int AS cnt FROM crop_data WHERE farm_id = $1', [farmId]),
      this.pool.query('SELECT COUNT(*)::int AS cnt FROM iot_devices WHERE farm_id = $1', [farmId]),
      this.pool.query(
        `SELECT COUNT(*)::int AS cnt
         FROM sensor_readings sr
         INNER JOIN iot_devices d ON sr.device_id = d.device_id
         WHERE d.farm_id = $1`,
        [farmId]
      ),
      this.pool.query('SELECT COUNT(*)::int AS cnt FROM soil_test_results WHERE farm_id = $1', [farmId]),
      this.pool.query('SELECT COUNT(*)::int AS cnt FROM crop_yield_history WHERE farm_id = $1', [farmId]),
      this.pool.query('SELECT COUNT(*)::int AS cnt FROM weather_observations WHERE farm_id = $1', [farmId]),
      this.pool.query(
        `SELECT COUNT(*)::int AS cnt
         FROM market_price_history mph
         WHERE mph.crop_type IN (SELECT DISTINCT crop_type FROM crop_data WHERE farm_id = $1)`,
        [farmId]
      ),
      this.pool.query(
        `SELECT run_id, status, created_at
         FROM intelligence_runs
         WHERE farm_id = $1
         ORDER BY created_at DESC
         LIMIT 1`,
        [farmId]
      ),
    ]);

    const lastRow = lastRunRes.rows[0];
    return {
      farmExists: true,
      cropsCount: cropsRes.rows[0]?.cnt ?? 0,
      iotDevicesCount: devicesRes.rows[0]?.cnt ?? 0,
      sensorReadingsCount: readingsRes.rows[0]?.cnt ?? 0,
      soilTestsCount: soilRes.rows[0]?.cnt ?? 0,
      yieldHistoryCount: yieldRes.rows[0]?.cnt ?? 0,
      weatherObservationsCount: weatherRes.rows[0]?.cnt ?? 0,
      marketPriceRecordsCount: marketRes.rows[0]?.cnt ?? 0,
      lastRun: lastRow
        ? {
            runId: lastRow.run_id,
            status: lastRow.status,
            createdAt: new Date(lastRow.created_at),
          }
        : null,
    };
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  private async insertRiskAlertsWithClient(
    client: PoolClient,
    farmId: string,
    alerts: RiskAlert[]
  ): Promise<RiskAlert[]> {
    const saved: RiskAlert[] = [];

    for (const alert of alerts) {
      const alertId = alert.alertId?.trim() || `alert_${randomUUID()}`;
      const createdAt = alert.createdAt
        ? this.normalizeDate(alert.createdAt, 'alert.createdAt')
        : new Date();
      const alertMessage =
        typeof alert.estimatedImpact === 'object' &&
        alert.estimatedImpact !== null &&
        'description' in (alert.estimatedImpact as Record<string, unknown>)
          ? String((alert.estimatedImpact as Record<string, unknown>).description)
          : `${alert.riskType} (${alert.severity})`;

      await client.query(
        `INSERT INTO risk_alerts (
           alert_id, farm_id, risk_type, severity, probability,
           time_to_impact_hours, alert_message, is_active, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8)
         ON CONFLICT (alert_id) DO NOTHING`,
        [
          alertId,
          farmId,
          alert.riskType,
          alert.severity,
          this.clampNumber(alert.probability, 0, 1, 2),
          Math.max(0, Math.round(alert.timeToImpact)),
          alertMessage,
          createdAt,
        ]
      );

      for (const action of alert.preventiveActions ?? []) {
        const actionId = action.actionId?.trim() || `pact_${randomUUID()}`;
        await client.query(
          `INSERT INTO preventive_actions (
             action_id, alert_id, action_description, priority,
             estimated_cost, time_to_complete_hours, required_resources
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (action_id) DO NOTHING`,
          [
            actionId,
            alertId,
            action.description ?? 'Monitor field conditions',
            this.normalizeActionPriority(action.priority),
            action.estimatedCost ?? null,
            action.timeToCompleteHours !== undefined
              ? Math.max(0, Math.round(action.timeToCompleteHours))
              : null,
            action.requiredResources ?? [],
          ]
        );
      }

      saved.push({
        ...alert,
        alertId,
        createdAt,
      });
    }

    return saved;
  }

  private clampNumber(value: number, min: number, max: number, decimals: number): number {
    if (!Number.isFinite(value)) {
      return min;
    }
    const clamped = Math.max(min, Math.min(max, value));
    return Number(clamped.toFixed(decimals));
  }

  private normalizeActionPriority(priority: unknown): number {
    if (typeof priority === 'number' && Number.isFinite(priority)) {
      return Math.max(1, Math.min(10, Math.round(priority)));
    }
    if (typeof priority === 'string') {
      const upper = priority.toUpperCase();
      if (upper === 'CRITICAL') return 10;
      if (upper === 'HIGH') return 8;
      if (upper === 'MEDIUM') return 5;
      if (upper === 'LOW') return 3;
    }
    return 5;
  }

  private mapThreatToRiskType(threatType?: string): RiskAlert['riskType'] {
    const upper = (threatType ?? '').toUpperCase();
    if (upper.includes('WEATHER') || upper.includes('HEAT') || upper.includes('FROST') || upper.includes('DROUGHT') || upper.includes('WIND') || upper.includes('FLOOD')) {
      return 'WEATHER_RISK';
    }
    if (upper.includes('DISEASE')) return 'DISEASE_RISK';
    if (upper.includes('PEST')) return 'PEST_RISK';
    if (upper.includes('MARKET') || upper.includes('PRICE')) return 'MARKET_RISK';
    return 'OPERATIONAL_RISK';
  }

  private normalizeResourceType(resourceType: unknown): ResourceType {
    const upper = typeof resourceType === 'string' ? resourceType.toUpperCase() : '';
    const allowed: ResourceType[] = [
      'WATER',
      'FERTILIZER',
      'PESTICIDE',
      'SEEDS',
      'LABOR',
      'EQUIPMENT',
    ];
    return allowed.includes(upper as ResourceType) ? (upper as ResourceType) : 'WATER';
  }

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

    const forecast: YieldForecast = {
      cropId: row.crop_id,
      forecastDate: new Date(row.forecast_date),
      predictedYield: this.parseNumeric(row.predicted_yield_kg),
      confidenceLevel: this.parseNumeric(row.confidence_level),
      influencingFactors,
      scenarioAnalysis: [],
      recommendations,
    };

    if (row.model_used) {
      forecast.modelUsed = row.model_used;
    }

    const explainability = this.parseJsonField<ExplainabilityMetadata | Record<string, unknown>>(
      row.explainability,
      {}
    );
    if (explainability && typeof explainability === 'object' && 'explanation' in explainability) {
      forecast.explainability = explainability as ExplainabilityMetadata;
    }

    return forecast;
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

    const reading: SensorReading = {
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

    if (row.farm_id) {
      reading.farmId = row.farm_id;
    }

    return reading;
  }

  private mapRowToRiskAssessment(row: any): RiskAssessment {
    const rawDetails = this.parseJsonField<Record<string, unknown>>(row.raw_details, {});
    const rawCategories = Array.isArray(row.risk_categories) ? row.risk_categories : [];
    const riskCategories: RiskCategory[] = rawCategories.map((c: any) => ({
      category: c.category,
      riskLevel: c.riskLevel,
      probability: this.parseNumeric(c.probability),
      potentialImpact: { description: c.potentialImpactDescription ?? '' },
      mitigationStrategies: [],
    }));

    const assessment: RiskAssessment = {
      farmId: row.farm_id,
      assessmentDate: new Date(row.assessment_date),
      overallRiskScore: this.parseNumeric(row.overall_risk_score),
      riskCategories,
      immediateThreats: Array.isArray(rawDetails.immediateThreats)
        ? (rawDetails.immediateThreats as RiskAssessment['immediateThreats'])
        : [],
      preventiveActions: Array.isArray(rawDetails.preventiveActions)
        ? (rawDetails.preventiveActions as PreventiveAction[])
        : [],
      monitoringRecommendations: Array.isArray(rawDetails.monitoringRecommendations)
        ? (rawDetails.monitoringRecommendations as RiskAssessment['monitoringRecommendations'])
        : [],
    };

    const engineStatuses = this.parseJsonField<Record<string, any>>(row.engine_statuses, {});
    if (engineStatuses && Object.keys(engineStatuses).length > 0) {
      assessment.engineStatuses = engineStatuses;
    }

    const explainability = this.parseJsonField<ExplainabilityMetadata | Record<string, unknown>>(
      row.explainability,
      {}
    );
    if (explainability && typeof explainability === 'object' && 'explanation' in explainability) {
      assessment.explainability = explainability as ExplainabilityMetadata;
    }

    return assessment;
  }

  private mapRowToOptimizationPlan(row: any): OptimizationPlan {
    const planDetails = this.parseJsonField<Record<string, unknown>>(row.plan_details, {});
    const rawAllocations = Array.isArray(row.allocations) ? row.allocations : [];
    const resourceAllocations: ResourceAllocation[] = rawAllocations.map((a: any) => ({
      allocationId: a.allocationId,
      resourceType: a.resourceType,
      currentUsageAmount: this.parseOptionalNumeric(a.currentUsageAmount),
      currentUsageUnit: a.currentUsageUnit ?? undefined,
      optimizedUsageAmount: this.parseOptionalNumeric(a.optimizedUsageAmount),
      optimizedUsageUnit: a.optimizedUsageUnit ?? undefined,
      expectedSavings: this.parseOptionalNumeric(a.expectedSavings),
      confidenceScore: this.parseOptionalNumeric(a.confidenceScore),
    }));

    const plan: OptimizationPlan = {
      farmId: row.farm_id,
      planDate: new Date(row.plan_date),
      optimizationGoals: this.parseJsonField(row.optimization_goals, []),
      resourceAllocations,
      timingRecommendations: Array.isArray(planDetails.timingRecommendations)
        ? (planDetails.timingRecommendations as OptimizationPlan['timingRecommendations'])
        : [],
      expectedOutcomes: Array.isArray(planDetails.expectedOutcomes)
        ? (planDetails.expectedOutcomes as OptimizationPlan['expectedOutcomes'])
        : [],
      implementationSchedule:
        (planDetails.implementationSchedule as OptimizationPlan['implementationSchedule']) ?? {},
    };

    if (planDetails.details && typeof planDetails.details === 'object') {
      plan.details = planDetails.details as Record<string, unknown>;
    }

    const explainability = this.parseJsonField<ExplainabilityMetadata | Record<string, unknown>>(
      row.explainability,
      {}
    );
    if (explainability && typeof explainability === 'object' && 'explanation' in explainability) {
      plan.explainability = explainability as ExplainabilityMetadata;
    }

    return plan;
  }

  private mapRowToPredictionResult(row: any): PredictionResult {
    const result: PredictionResult = {
      predictionId: row.prediction_id,
      analysisType: row.analysis_type,
      result: this.parseJsonField(row.result_data, {}),
      confidence: this.parseNumeric(row.confidence),
      generatedAt: new Date(row.generated_at),
      validUntil: row.valid_until ? new Date(row.valid_until) : new Date(row.generated_at),
      engineName: row.engine_name ?? undefined,
      status: row.status ?? 'COMPLETED',
    };

    const explainability = this.parseJsonField<ExplainabilityMetadata | Record<string, unknown>>(
      row.explainability,
      {}
    );
    if (explainability && typeof explainability === 'object' && 'explanation' in explainability) {
      result.explainability = explainability as ExplainabilityMetadata;
    }

    return result;
  }

  private mapRowToIntelligenceRun(row: any): IntelligenceRunRecord {
    return {
      runId: row.run_id,
      farmId: row.farm_id,
      idempotencyKey: row.idempotency_key ?? undefined,
      requestType: row.request_type,
      status: row.status,
      engineStatuses: this.parseJsonField(row.engine_statuses, {}),
      missingInputs: this.parseJsonField(row.missing_inputs, []),
      failedEngines: this.parseJsonField(row.failed_engines, []),
      responsePayload: this.parseJsonField(row.response_payload, {}),
      createdAt: new Date(row.created_at),
    };
  }

  private mapRowToSoilTestRecord(row: any): SoilTestRecord {
    return {
      sampleId: row.sample_id,
      farmId: row.farm_id,
      sampleDate: new Date(row.sample_date),
      ph: this.parseOptionalNumeric(row.ph),
      organicMatterPct: this.parseOptionalNumeric(row.organic_matter_pct),
      nitrogenPpm: this.parseOptionalNumeric(row.nitrogen_ppm),
      phosphorusPpm: this.parseOptionalNumeric(row.phosphorus_ppm),
      potassiumPpm: this.parseOptionalNumeric(row.potassium_ppm),
      electricalConductivity: this.parseOptionalNumeric(row.electrical_conductivity),
      micronutrients: this.parseJsonField(row.micronutrients, {}),
      laboratoryName: row.laboratory_name ?? undefined,
      rawResults: this.parseJsonField(row.raw_results, {}),
    };
  }

  private mapRowToCropYieldHistory(row: any): CropYieldHistoryRecord {
    return {
      historyId: row.history_id,
      farmId: row.farm_id,
      cropId: row.crop_id ?? undefined,
      cropType: row.crop_type,
      harvestYear: Number(row.harvest_year),
      harvestDate: row.harvest_date ? new Date(row.harvest_date) : undefined,
      actualYieldKg: this.parseNumeric(row.actual_yield_kg),
      areaPlantedAcres: this.parseOptionalNumeric(row.area_planted_acres),
      yieldPerAcre: this.parseOptionalNumeric(row.yield_per_acre),
      weatherSummary: this.parseJsonField(row.weather_summary, {}),
      notes: row.notes ?? undefined,
    };
  }

  private mapRowToWeatherObservation(row: any): WeatherObservationRecord {
    return {
      observationId: row.observation_id,
      farmId: row.farm_id,
      observedAt: new Date(row.observed_at),
      source: row.source,
      isForecast: Boolean(row.is_forecast),
      temperatureC: this.parseOptionalNumeric(row.temperature_c),
      tempMinC: this.parseOptionalNumeric(row.temp_min_c),
      tempMaxC: this.parseOptionalNumeric(row.temp_max_c),
      humidityPct: this.parseOptionalNumeric(row.humidity_pct),
      rainfallMm: this.parseOptionalNumeric(row.rainfall_mm),
      windSpeedKmh: this.parseOptionalNumeric(row.wind_speed_kmh),
      solarRadiation: this.parseOptionalNumeric(row.solar_radiation),
      evapotranspirationMm: this.parseOptionalNumeric(row.evapotranspiration_mm),
      rawPayload: this.parseJsonField(row.raw_payload, {}),
    };
  }

  private mapRowToCommunityInsight(row: any): CommunityInsight {
    return {
      insightId: row.insight_id,
      practiceType: row.practice_type as PracticeType,
      successRate: this.parseNumeric(row.success_rate),
      averageImprovement: this.parseNumeric(row.average_improvement_percentage),
      applicableConditions: this.parseJsonField(row.applicable_conditions, []),
      farmerTestimonials: [],
      implementationGuide: {
        summary: row.insight_description,
        sampleSize: Number(row.sample_size),
      },
      region: row.region ?? '',
      cropType: (row.crop_type ?? 'WHEAT') as CropType,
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
