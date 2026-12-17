import { Pool } from 'pg';
import { 
  FarmProfile, 
  CropData, 
  YieldForecast, 
  RiskAssessment, 
  OptimizationPlan,
  SensorReading,
  PerformanceMetrics,
  CommunityInsight
} from '../types/intelligence';

/**
 * Intelligence Repository - Data Access Layer for Smart Farming Intelligence
 * 
 * This repository provides database operations for all intelligence-related data,
 * including farms, crops, predictions, risks, and optimizations.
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
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;

    const values = [
      farmProfile.farmId,
      farmProfile.farmerId,
      farmProfile.farmId, // Using farmId as name for now
      farmProfile.location.latitude,
      farmProfile.location.longitude,
      farmProfile.location.altitude,
      farmProfile.farmSize,
      JSON.stringify(farmProfile.soilType),
      JSON.stringify(farmProfile.irrigationType),
      JSON.stringify(farmProfile.technologyLevel),
      farmProfile.preferredLanguage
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

  async updateFarmProfile(farmId: string, updates: Partial<FarmProfile>): Promise<FarmProfile | null> {
    const setClause = [];
    const values = [];
    let paramIndex = 1;

    if (updates.location) {
      setClause.push(`location_latitude = $${paramIndex++}`);
      setClause.push(`location_longitude = $${paramIndex++}`);
      values.push(updates.location.latitude, updates.location.longitude);
      
      if (updates.location.altitude !== undefined) {
        setClause.push(`location_altitude = $${paramIndex++}`);
        values.push(updates.location.altitude);
      }
    }

    if (updates.farmSize !== undefined) {
      setClause.push(`farm_size_acres = $${paramIndex++}`);
      values.push(updates.farmSize);
    }

    if (updates.preferredLanguage) {
      setClause.push(`preferred_language = $${paramIndex++}`);
      values.push(updates.preferredLanguage);
    }

    if (setClause.length === 0) {
      return await this.getFarmProfile(farmId);
    }

    setClause.push(`updated_at = CURRENT_TIMESTAMP`);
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

  async createCropData(cropData: CropData): Promise<CropData> {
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
      cropData.cropId.split('_')[0], // Extract farm_id from crop_id
      cropData.cropType,
      cropData.variety,
      cropData.plantingDate,
      cropData.expectedHarvestDate,
      cropData.currentGrowthStage,
      cropData.areaPlanted,
      cropData.targetYield,
      0.8 // Default health score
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
      return result.rows.map(row => this.mapRowToCropData(row));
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
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');

      // Insert yield forecast
      const forecastQuery = `
        INSERT INTO yield_forecasts (
          forecast_id, crop_id, forecast_date, predicted_yield_kg, 
          confidence_level, model_version, scenario_type, valid_until
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;

      const forecastId = `forecast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const forecastValues = [
        forecastId,
        forecast.cropId,
        forecast.forecastDate,
        forecast.predictedYield,
        forecast.confidenceLevel,
        '1.0.0', // Model version
        'MOST_LIKELY',
        new Date(Date.now() + 24 * 60 * 60 * 1000) // Valid for 24 hours
      ];

      const forecastResult = await client.query(forecastQuery, forecastValues);

      // Insert influencing factors
      if (forecast.influencingFactors && forecast.influencingFactors.length > 0) {
        for (const factor of forecast.influencingFactors) {
          const factorQuery = `
            INSERT INTO yield_influencing_factors (
              forecast_id, factor_name, impact_score, description, is_actionable
            ) VALUES ($1, $2, $3, $4, $5)
          `;

          await client.query(factorQuery, [
            forecastId,
            factor.factor,
            factor.impact,
            factor.description,
            factor.actionable
          ]);
        }
      }

      // Insert recommendations
      if (forecast.recommendations && forecast.recommendations.length > 0) {
        for (const recommendation of forecast.recommendations) {
          const recQuery = `
            INSERT INTO yield_optimization_recommendations (
              recommendation_id, forecast_id, action_description, 
              expected_impact_kg, estimated_cost, expected_benefit, 
              roi_percentage, urgency_level, implementation_time_hours
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          `;

          const recId = `rec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          await client.query(recQuery, [
            recId,
            forecastId,
            recommendation.action,
            recommendation.expectedImpact,
            recommendation.costBenefit.totalCost,
            recommendation.costBenefit.expectedBenefit,
            recommendation.costBenefit.roi,
            recommendation.urgency,
            recommendation.implementationSteps.reduce((total, step) => total + step.estimatedTime, 0) / 60 // Convert to hours
          ]);
        }
      }

      await client.query('COMMIT');
      return { ...forecast, cropId: forecast.cropId };

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error saving yield forecast:', error);
      throw new Error(`Failed to save yield forecast: ${this.getErrorMessage(error)}`);
    } finally {
      client.release();
    }
  }

  async getYieldForecastsByCropId(cropId: string, limit: number = 10): Promise<YieldForecast[]> {
    const query = `
      SELECT yf.*, 
             array_agg(DISTINCT jsonb_build_object(
               'factor', yif.factor_name,
               'impact', yif.impact_score,
               'description', yif.description,
               'actionable', yif.is_actionable
             )) FILTER (WHERE yif.factor_name IS NOT NULL) as influencing_factors
      FROM yield_forecasts yf
      LEFT JOIN yield_influencing_factors yif ON yf.forecast_id = yif.forecast_id
      WHERE yf.crop_id = $1 AND (yf.valid_until IS NULL OR yf.valid_until > CURRENT_TIMESTAMP)
      GROUP BY yf.id, yf.forecast_id, yf.crop_id, yf.forecast_date, yf.predicted_yield_kg, yf.confidence_level
      ORDER BY yf.forecast_date DESC
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [cropId, limit]);
      return result.rows.map(row => this.mapRowToYieldForecast(row));
    } catch (error) {
      console.error('Error getting yield forecasts:', error);
      throw new Error(`Failed to get yield forecasts: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // SENSOR DATA OPERATIONS
  // ============================================================================

  async saveSensorReadings(readings: SensorReading[]): Promise<number> {
    if (readings.length === 0) return 0;

    const client = await this.pool.connect();
    let savedCount = 0;

    try {
      await client.query('BEGIN');

      for (const reading of readings) {
        // First, ensure the device exists
        await this.ensureIoTDeviceExists(client, reading);

        // Insert sensor reading
        const query = `
          INSERT INTO sensor_readings (
            reading_id, device_id, timestamp, temperature, humidity, 
            soil_moisture, soil_ph, light_intensity, wind_speed, 
            rainfall, quality_score, calibration_status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (reading_id, timestamp) DO NOTHING
        `;

        const readingId = `reading_${reading.sensorId}_${reading.timestamp.getTime()}`;
        const values = [
          readingId,
          reading.sensorId,
          reading.timestamp,
          reading.readings.temperature,
          reading.readings.humidity,
          reading.readings.soilMoisture,
          reading.readings.soilPH,
          reading.readings.lightIntensity,
          reading.readings.windSpeed,
          reading.readings.rainfall,
          reading.qualityScore,
          'CALIBRATED'
        ];

        const result = await client.query(query, values);
        if (result.rowCount && result.rowCount > 0) {
          savedCount++;
        }
      }

      await client.query('COMMIT');
      return savedCount;

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error saving sensor readings:', error);
      throw new Error(`Failed to save sensor readings: ${this.getErrorMessage(error)}`);
    } finally {
      client.release();
    }
  }

  async getSensorReadings(
    deviceId: string, 
    startTime: Date, 
    endTime: Date, 
    limit: number = 1000
  ): Promise<SensorReading[]> {
    const query = `
      SELECT * FROM sensor_readings 
      WHERE device_id = $1 AND timestamp BETWEEN $2 AND $3 
      ORDER BY timestamp DESC 
      LIMIT $4
    `;

    try {
      const result = await this.pool.query(query, [deviceId, startTime, endTime, limit]);
      return result.rows.map(row => this.mapRowToSensorReading(row));
    } catch (error) {
      console.error('Error getting sensor readings:', error);
      throw new Error(`Failed to get sensor readings: ${this.getErrorMessage(error)}`);
    }
  }

  // ============================================================================
  // PERFORMANCE METRICS OPERATIONS
  // ============================================================================

  async savePerformanceMetrics(metrics: PerformanceMetrics): Promise<PerformanceMetrics> {
    const query = `
      INSERT INTO performance_metrics (
        metric_id, farm_id, period_start, period_end, yield_efficiency, 
        cost_efficiency, resource_utilization, sustainability_score, 
        total_yield_kg, total_cost, total_revenue
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (metric_id) DO UPDATE SET
        yield_efficiency = EXCLUDED.yield_efficiency,
        cost_efficiency = EXCLUDED.cost_efficiency,
        resource_utilization = EXCLUDED.resource_utilization,
        sustainability_score = EXCLUDED.sustainability_score,
        total_yield_kg = EXCLUDED.total_yield_kg,
        total_cost = EXCLUDED.total_cost,
        total_revenue = EXCLUDED.total_revenue
      RETURNING *
    `;

    const metricId = `metrics_${metrics.farmId}_${metrics.period.startDate.getTime()}`;
    const values = [
      metricId,
      metrics.farmId,
      metrics.period.startDate,
      metrics.period.endDate,
      metrics.yieldEfficiency,
      metrics.costEfficiency,
      metrics.resourceUtilization,
      metrics.sustainabilityScore,
      0, // total_yield_kg - placeholder
      0, // total_cost - placeholder
      0  // total_revenue - placeholder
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

  private async ensureIoTDeviceExists(client: any, reading: SensorReading): Promise<void> {
    const checkQuery = 'SELECT device_id FROM iot_devices WHERE device_id = $1';
    const checkResult = await client.query(checkQuery, [reading.sensorId]);

    if (checkResult.rows.length === 0) {
      const insertQuery = `
        INSERT INTO iot_devices (
          device_id, farm_id, device_type, device_name, 
          location_latitude, location_longitude, installation_date, 
          last_communication, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `;

      await client.query(insertQuery, [
        reading.sensorId,
        'unknown_farm', // Will be updated when farm association is established
        reading.sensorType,
        `${reading.sensorType} Sensor`,
        reading.location.latitude,
        reading.location.longitude,
        new Date(),
        reading.timestamp,
        'ACTIVE'
      ]);
    } else {
      // Update last communication
      const updateQuery = `
        UPDATE iot_devices 
        SET last_communication = $1 
        WHERE device_id = $2
      `;
      await client.query(updateQuery, [reading.timestamp, reading.sensorId]);
    }
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }

  private mapRowToFarmProfile(row: any): FarmProfile {
    return {
      farmId: row.farm_id,
      farmerId: row.farmer_id,
      location: {
        latitude: parseFloat(row.location_latitude),
        longitude: parseFloat(row.location_longitude),
        altitude: row.location_altitude ? parseFloat(row.location_altitude) : undefined
      },
      farmSize: parseFloat(row.farm_size_acres),
      soilType: row.soil_type ? JSON.parse(row.soil_type) : {},
      irrigationType: row.irrigation_type ? JSON.parse(row.irrigation_type) : {},
      technologyLevel: row.technology_level ? JSON.parse(row.technology_level) : {},
      preferredLanguage: row.preferred_language,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  private mapRowToCropData(row: any): CropData {
    return {
      cropId: row.crop_id,
      cropType: row.crop_type,
      variety: row.variety,
      plantingDate: row.planting_date,
      expectedHarvestDate: row.expected_harvest_date,
      currentGrowthStage: row.current_growth_stage,
      areaPlanted: parseFloat(row.area_planted_acres),
      targetYield: parseFloat(row.target_yield_kg),
      currentHealth: { score: row.current_health_score }
    };
  }

  private mapRowToYieldForecast(row: any): YieldForecast {
    return {
      cropId: row.crop_id,
      forecastDate: row.forecast_date,
      predictedYield: parseFloat(row.predicted_yield_kg),
      confidenceLevel: parseFloat(row.confidence_level),
      influencingFactors: row.influencing_factors || [],
      scenarioAnalysis: [],
      recommendations: []
    };
  }

  private mapRowToSensorReading(row: any): SensorReading {
    return {
      sensorId: row.device_id,
      sensorType: 'SOIL_MOISTURE', // Default, should be from iot_devices table
      location: { latitude: 0, longitude: 0 }, // Should be from iot_devices table
      timestamp: row.timestamp,
      readings: {
        temperature: row.temperature,
        humidity: row.humidity,
        soilMoisture: row.soil_moisture,
        soilPH: row.soil_ph,
        lightIntensity: row.light_intensity,
        windSpeed: row.wind_speed,
        rainfall: row.rainfall
      },
      qualityScore: parseFloat(row.quality_score),
      calibrationStatus: {}
    };
  }

  private mapRowToPerformanceMetrics(row: any): PerformanceMetrics {
    return {
      farmId: row.farm_id,
      period: {
        startDate: row.period_start,
        endDate: row.period_end
      },
      yieldEfficiency: parseFloat(row.yield_efficiency),
      costEfficiency: parseFloat(row.cost_efficiency),
      resourceUtilization: parseFloat(row.resource_utilization),
      sustainabilityScore: parseFloat(row.sustainability_score),
      benchmarkComparison: {}
    };
  }
}