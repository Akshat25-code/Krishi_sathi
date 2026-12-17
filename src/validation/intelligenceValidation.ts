import Joi from 'joi';
import { 
  FarmProfile, 
  CropData, 
  SensorReading, 
  YieldForecast, 
  RiskAssessment, 
  OptimizationPlan,
  FarmContext,
  ResourceConstraints
} from '../types/intelligence';

/**
 * Smart Farming Intelligence Data Validation
 * 
 * This module provides comprehensive validation and sanitization for all
 * intelligence data models to ensure data integrity and security.
 */

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

// Geographic location validation
const locationSchema = Joi.object({
  latitude: Joi.number().min(-90).max(90).required(),
  longitude: Joi.number().min(-180).max(180).required(),
  altitude: Joi.number().min(-500).max(10000).optional(),
  accuracy: Joi.number().min(0).optional()
});

// Date range validation
const dateRangeSchema = Joi.object({
  startDate: Joi.date().required(),
  endDate: Joi.date().greater(Joi.ref('startDate')).required()
});

const IDENTIFIER_PATTERN = /^[a-zA-Z0-9_-]{3,255}$/;

// Farm profile validation schema
export const farmProfileSchema = Joi.object({
  farmId: Joi.string().pattern(IDENTIFIER_PATTERN).required(),
  farmerId: Joi.string().pattern(IDENTIFIER_PATTERN).required(),
  farmName: Joi.string().max(255).optional(),
  location: locationSchema.required(),
  farmSize: Joi.number().min(0.1).max(10000).required(), // 0.1 to 10,000 acres
  soilType: Joi.alternatives()
    .try(Joi.object(), Joi.array(), Joi.string().allow(''), Joi.number(), Joi.boolean())
    .allow(null)
    .optional(),
  irrigationType: Joi.alternatives()
    .try(Joi.object(), Joi.array(), Joi.string().allow(''), Joi.number(), Joi.boolean())
    .allow(null)
    .optional(),
  technologyLevel: Joi.alternatives()
    .try(Joi.object(), Joi.array(), Joi.string().allow(''), Joi.number(), Joi.boolean())
    .allow(null)
    .optional(),
  preferredLanguage: Joi.string().valid('hi', 'en', 'ta', 'te', 'mr', 'bn', 'kn', 'gu', 'pa').default('hi'),
  createdAt: Joi.date().optional(),
  updatedAt: Joi.date().optional()
});

// Crop data validation schema
export const cropDataSchema = Joi.object({
  cropId: Joi.string().pattern(IDENTIFIER_PATTERN).required(),
  farmId: Joi.string().pattern(IDENTIFIER_PATTERN).optional(),
  cropType: Joi.string().valid(
    'WHEAT', 'RICE', 'COTTON', 'SUGARCANE', 'MAIZE', 'SOYBEAN', 
    'TOMATO', 'POTATO', 'ONION', 'MUSTARD', 'GROUNDNUT', 'SUNFLOWER'
  ).required(),
  variety: Joi.string().max(255).required(),
  plantingDate: Joi.date().required(),
  expectedHarvestDate: Joi.date().greater(Joi.ref('plantingDate')).required(),
  currentGrowthStage: Joi.string().valid(
    'GERMINATION', 'SEEDLING', 'VEGETATIVE', 'FLOWERING', 'FRUITING', 'MATURITY', 'HARVEST_READY'
  ).required(),
  areaPlanted: Joi.number().min(0.01).max(1000).required(), // 0.01 to 1000 acres
  targetYield: Joi.number().min(1).max(1000000).required(),
  currentHealth: Joi.object({
    score: Joi.number().min(0).max(1).optional()
  }).unknown(true).optional()
});

// Sensor reading validation schema
export const sensorReadingSchema = Joi.object({
  sensorId: Joi.string().pattern(IDENTIFIER_PATTERN).required(),
  farmId: Joi.string().pattern(IDENTIFIER_PATTERN).optional(),
  sensorType: Joi.string().valid(
    'SOIL_MOISTURE', 'TEMPERATURE', 'HUMIDITY', 'PH_SENSOR', 'LIGHT_SENSOR', 'WEATHER_STATION',
    'SOIL_MOISTURE_SENSOR', 'TEMPERATURE_SENSOR', 'HUMIDITY_SENSOR', 'NUTRIENT_SENSOR',
    'CAMERA', 'IRRIGATION_CONTROLLER', 'PEST_TRAP', 'WATER_LEVEL_SENSOR', 'FLOW_RATE',
    'PH', 'NITROGEN', 'PHOSPHORUS', 'POTASSIUM', 'LIGHT', 'PRESSURE', 'WIND_SPEED', 'RAINFALL'
  ).required(),
  location: locationSchema.required(),
  timestamp: Joi.date().required(),
  readings: Joi.object({
    temperature: Joi.number().min(-50).max(70).optional(), // -50°C to 70°C
    humidity: Joi.number().min(0).max(100).optional(), // 0% to 100%
    soilMoisture: Joi.number().min(0).max(100).optional(), // 0% to 100%
    soilPH: Joi.number().min(0).max(14).optional(), // pH 0 to 14
    lightIntensity: Joi.number().min(0).max(200000).optional(), // 0 to 200,000 lux
    windSpeed: Joi.number().min(0).max(200).optional(), // 0 to 200 km/h
    rainfall: Joi.number().min(0).max(1000).optional() // 0 to 1000 mm
  }).min(1).required(), // At least one reading required
  qualityScore: Joi.number().min(0).max(1).required(),
  calibrationStatus: Joi.object().optional()
});

// Farm context validation schema
export const farmContextSchema = Joi.object({
  farmProfile: farmProfileSchema.required(),
  currentCrops: Joi.array().items(cropDataSchema).min(1).required(),
  environmentalData: Joi.object().optional(),
  historicalData: Joi.object().optional(),
  iotSensorData: Joi.array().items(sensorReadingSchema).optional(),
  marketContext: Joi.object().optional()
});

// Yield forecast validation schema
export const yieldForecastSchema = Joi.object({
  cropId: Joi.string().pattern(IDENTIFIER_PATTERN).required(),
  forecastDate: Joi.date().required(),
  predictedYield: Joi.number().min(0).max(1000000).required(),
  confidenceLevel: Joi.number().min(0).max(1).required(),
  influencingFactors: Joi.array().items(Joi.object({
    factor: Joi.string().max(255).required(),
    impact: Joi.number().min(-1).max(1).required(),
    description: Joi.string().max(1000).required(),
    actionable: Joi.boolean().required()
  })).optional(),
  scenarioAnalysis: Joi.array().optional(),
  recommendations: Joi.array().optional()
});

// Risk assessment validation schema
export const riskAssessmentSchema = Joi.object({
  farmId: Joi.string().pattern(IDENTIFIER_PATTERN).required(),
  assessmentDate: Joi.date().required(),
  overallRiskScore: Joi.number().integer().min(0).max(100).required(),
  riskCategories: Joi.array().items(Joi.object({
    category: Joi.string().valid('WEATHER', 'DISEASE', 'PEST', 'MARKET', 'OPERATIONAL').required(),
    riskLevel: Joi.string().required(),
    probability: Joi.number().min(0).max(1).required(),
    potentialImpact: Joi.object().optional(),
    mitigationStrategies: Joi.array().optional()
  })).optional(),
  immediateThreats: Joi.array().optional(),
  preventiveActions: Joi.array().optional(),
  monitoringRecommendations: Joi.array().optional()
});

// Resource constraints validation schema
export const resourceConstraintsSchema = Joi.object({
  budget: Joi.number().min(0).max(10000000).required(), // Up to 1 crore rupees
  timeframe: dateRangeSchema.required(),
  availableResources: Joi.array().optional(),
  restrictions: Joi.array().items(Joi.string().max(255)).optional()
});

// Optimization plan validation schema
export const optimizationPlanSchema = Joi.object({
  farmId: Joi.string().pattern(IDENTIFIER_PATTERN).required(),
  planDate: Joi.date().required(),
  optimizationGoals: Joi.array().optional(),
  resourceAllocations: Joi.array().optional(),
  timingRecommendations: Joi.array().optional(),
  expectedOutcomes: Joi.array().optional(),
  implementationSchedule: Joi.object().optional()
});

// Phase 3 ingestion & API schemas
export const farmIdParamSchema = Joi.string().pattern(IDENTIFIER_PATTERN).required();

export const soilTestInputSchema = Joi.object({
  sampleId: Joi.string().pattern(IDENTIFIER_PATTERN).optional(),
  sampleDate: Joi.date().default(() => new Date()),
  ph: Joi.number().min(0).max(14).optional(),
  organicMatterPct: Joi.number().min(0).max(100).optional(),
  nitrogenPpm: Joi.number().min(0).max(10000).optional(),
  phosphorusPpm: Joi.number().min(0).max(10000).optional(),
  potassiumPpm: Joi.number().min(0).max(10000).optional(),
  electricalConductivity: Joi.number().min(0).max(50).optional(),
  micronutrients: Joi.object().pattern(Joi.string(), Joi.number()).optional(),
  laboratoryName: Joi.string().max(255).optional(),
  rawResults: Joi.object().unknown(true).optional()
});

export const yieldHistoryInputSchema = Joi.object({
  historyId: Joi.string().pattern(IDENTIFIER_PATTERN).optional(),
  cropId: Joi.string().pattern(IDENTIFIER_PATTERN).optional(),
  cropType: Joi.string().valid(
    'WHEAT', 'RICE', 'COTTON', 'SUGARCANE', 'MAIZE', 'SOYBEAN',
    'TOMATO', 'POTATO', 'ONION', 'MUSTARD', 'GROUNDNUT', 'SUNFLOWER'
  ).required(),
  harvestYear: Joi.number().integer().min(1900).max(2100).required(),
  harvestDate: Joi.date().optional(),
  actualYieldKg: Joi.number().min(0).max(10000000).required(),
  areaPlantedAcres: Joi.number().min(0.01).max(10000).optional(),
  yieldPerAcre: Joi.number().min(0).optional(),
  weatherSummary: Joi.object().unknown(true).optional(),
  notes: Joi.string().max(1000).optional()
});

export const weatherObservationInputSchema = Joi.object({
  observationId: Joi.string().pattern(IDENTIFIER_PATTERN).optional(),
  observedAt: Joi.date().default(() => new Date()),
  source: Joi.string().max(100).default('SUPPLIED'),
  isForecast: Joi.boolean().default(false),
  temperatureC: Joi.number().min(-50).max(70).optional(),
  tempMinC: Joi.number().min(-50).max(70).optional(),
  tempMaxC: Joi.number().min(-50).max(70).optional(),
  humidityPct: Joi.number().min(0).max(100).optional(),
  rainfallMm: Joi.number().min(0).max(2000).optional(),
  windSpeedKmh: Joi.number().min(0).max(300).optional(),
  solarRadiation: Joi.number().min(0).max(100).optional(),
  evapotranspirationMm: Joi.number().min(0).max(50).optional(),
  rawPayload: Joi.object().unknown(true).optional()
});

export const marketPriceRecordSchema = Joi.object({
  priceId: Joi.string().pattern(IDENTIFIER_PATTERN).optional(),
  cropType: Joi.string().min(2).max(100).required(),
  region: Joi.string().min(2).max(255).required(),
  mandiName: Joi.string().max(255).optional(),
  recordedDate: Joi.date().required(),
  pricePerQuintal: Joi.number().min(0).max(1000000).required(),
  volumeQuintals: Joi.number().min(0).optional(),
  marketCondition: Joi.string().max(50).optional(),
  source: Joi.string().max(100).default('SUPPLIED'),
  metadata: Joi.object().unknown(true).optional()
});

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate farm profile data
 */
export function validateFarmProfile(data: any): { isValid: boolean; errors?: string[]; sanitized?: FarmProfile } {
  const { error, value } = farmProfileSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as FarmProfile
  };
}

/**
 * Validate crop data
 */
export function validateCropData(data: any): { isValid: boolean; errors?: string[]; sanitized?: CropData } {
  const { error, value } = cropDataSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as CropData
  };
}

/**
 * Validate sensor reading data
 */
export function validateSensorReading(data: any): { isValid: boolean; errors?: string[]; sanitized?: SensorReading } {
  const { error, value } = sensorReadingSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as SensorReading
  };
}

/**
 * Validate farm context data
 */
export function validateFarmContext(data: any): { isValid: boolean; errors?: string[]; sanitized?: FarmContext } {
  const { error, value } = farmContextSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as FarmContext
  };
}

/**
 * Validate yield forecast data
 */
export function validateYieldForecast(data: any): { isValid: boolean; errors?: string[]; sanitized?: YieldForecast } {
  const { error, value } = yieldForecastSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as YieldForecast
  };
}

/**
 * Validate risk assessment data
 */
export function validateRiskAssessment(data: any): { isValid: boolean; errors?: string[]; sanitized?: RiskAssessment } {
  const { error, value } = riskAssessmentSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as RiskAssessment
  };
}

/**
 * Validate resource constraints data
 */
export function validateResourceConstraints(data: any): { isValid: boolean; errors?: string[]; sanitized?: ResourceConstraints } {
  const { error, value } = resourceConstraintsSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as ResourceConstraints
  };
}

/**
 * Validate optimization plan data
 */
export function validateOptimizationPlan(data: any): { isValid: boolean; errors?: string[]; sanitized?: OptimizationPlan } {
  const { error, value } = optimizationPlanSchema.validate(data, { 
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return {
      isValid: false,
      errors: error.details.map(detail => detail.message)
    };
  }

  return {
    isValid: true,
    sanitized: value as OptimizationPlan
  };
}

/**
 * Validate array of sensor readings
 */
export function validateSensorReadings(data: any[]): { 
  isValid: boolean; 
  errors?: string[]; 
  sanitized?: SensorReading[];
  validCount?: number;
  invalidCount?: number;
} {
  if (!Array.isArray(data)) {
    return {
      isValid: false,
      errors: ['Data must be an array']
    };
  }

  const results = data.map((reading, index) => ({
    index,
    ...validateSensorReading(reading)
  }));

  const validReadings = results.filter(r => r.isValid);
  const invalidReadings = results.filter(r => !r.isValid);

  if (invalidReadings.length > 0) {
    const errors = invalidReadings.map(r => 
      `Reading ${r.index}: ${r.errors?.join(', ')}`
    );

    return {
      isValid: false,
      errors,
      validCount: validReadings.length,
      invalidCount: invalidReadings.length
    };
  }

  return {
    isValid: true,
    sanitized: validReadings.map(r => r.sanitized!),
    validCount: validReadings.length,
    invalidCount: 0
  };
}

// ============================================================================
// DATA SANITIZATION FUNCTIONS
// ============================================================================

/**
 * Sanitize and normalize farm ID
 */
export function sanitizeFarmId(farmId: string): string {
  return farmId.toLowerCase().replace(/[^a-z0-9_]/g, '').substring(0, 255);
}

/**
 * Sanitize and normalize crop type
 */
export function sanitizeCropType(cropType: string): string {
  return cropType.toUpperCase().replace(/[^A-Z]/g, '');
}

/**
 * Sanitize sensor readings by removing outliers
 */
export function sanitizeSensorReadings(readings: SensorReading[]): SensorReading[] {
  return readings.filter(reading => {
    // Remove readings with very low quality scores
    if (reading.qualityScore < 0.3) {
      return false;
    }

    // Remove readings with impossible values
    const { readings: data } = reading;
    
    if (data.temperature !== undefined && (data.temperature < -50 || data.temperature > 70)) {
      return false;
    }
    
    if (data.humidity !== undefined && (data.humidity < 0 || data.humidity > 100)) {
      return false;
    }
    
    if (data.soilMoisture !== undefined && (data.soilMoisture < 0 || data.soilMoisture > 100)) {
      return false;
    }

    return true;
  });
}

/**
 * Sanitize location coordinates
 */
export function sanitizeLocation(location: { latitude: number; longitude: number }): { latitude: number; longitude: number } {
  return {
    latitude: Math.max(-90, Math.min(90, location.latitude)),
    longitude: Math.max(-180, Math.min(180, location.longitude))
  };
}

// ============================================================================
// BUSINESS LOGIC VALIDATION
// ============================================================================

/**
 * Validate business rules for crop data
 */
export function validateCropBusinessRules(cropData: CropData): { isValid: boolean; warnings: string[] } {
  const warnings: string[] = [];

  // Check if planting date is in appropriate season
  const plantingMonth = cropData.plantingDate.getMonth() + 1; // 1-12
  const cropSeasons: Record<string, number[]> = {
    'WHEAT': [10, 11, 12, 1], // Oct-Jan
    'RICE': [6, 7, 8], // Jun-Aug
    'COTTON': [4, 5, 6], // Apr-Jun
    'MAIZE': [6, 7, 8, 9], // Jun-Sep
  };

  if (cropSeasons[cropData.cropType] && !cropSeasons[cropData.cropType].includes(plantingMonth)) {
    warnings.push(`${cropData.cropType} is typically not planted in month ${plantingMonth}`);
  }

  // Check if harvest date is realistic
  const growthPeriodDays = Math.floor(
    (cropData.expectedHarvestDate.getTime() - cropData.plantingDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  const typicalGrowthPeriods: Record<string, { min: number; max: number }> = {
    'WHEAT': { min: 120, max: 150 },
    'RICE': { min: 90, max: 120 },
    'COTTON': { min: 180, max: 210 },
    'MAIZE': { min: 90, max: 120 },
  };

  if (typicalGrowthPeriods[cropData.cropType]) {
    const { min, max } = typicalGrowthPeriods[cropData.cropType];
    if (growthPeriodDays < min || growthPeriodDays > max) {
      warnings.push(`Growth period of ${growthPeriodDays} days is unusual for ${cropData.cropType} (typical: ${min}-${max} days)`);
    }
  }

  // Check if target yield is realistic
  const typicalYieldsPerAcre: Record<string, { min: number; max: number }> = {
    'WHEAT': { min: 800, max: 2000 }, // kg per acre
    'RICE': { min: 1000, max: 2500 },
    'COTTON': { min: 300, max: 800 },
    'MAIZE': { min: 1200, max: 3000 },
  };

  if (typicalYieldsPerAcre[cropData.cropType]) {
    const yieldPerAcre = cropData.targetYield / cropData.areaPlanted;
    const { min, max } = typicalYieldsPerAcre[cropData.cropType];
    
    if (yieldPerAcre < min) {
      warnings.push(`Target yield of ${yieldPerAcre.toFixed(0)} kg/acre is low for ${cropData.cropType} (typical: ${min}-${max} kg/acre)`);
    } else if (yieldPerAcre > max) {
      warnings.push(`Target yield of ${yieldPerAcre.toFixed(0)} kg/acre is very ambitious for ${cropData.cropType} (typical: ${min}-${max} kg/acre)`);
    }
  }

  return {
    isValid: warnings.length === 0,
    warnings
  };
}

/**
 * Validate sensor reading consistency
 */
export function validateSensorConsistency(readings: SensorReading[]): { isValid: boolean; warnings: string[] } {
  const warnings: string[] = [];

  if (readings.length < 2) {
    return { isValid: true, warnings: [] };
  }

  // Check for sudden temperature changes
  const temperatureReadings = readings
    .filter(r => r.readings.temperature !== undefined)
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  for (let i = 1; i < temperatureReadings.length; i++) {
    const prev = temperatureReadings[i - 1];
    const curr = temperatureReadings[i];
    const timeDiffHours = (curr.timestamp.getTime() - prev.timestamp.getTime()) / (1000 * 60 * 60);
    const tempDiff = Math.abs(curr.readings.temperature! - prev.readings.temperature!);

    // Flag sudden temperature changes (>10°C per hour)
    if (timeDiffHours > 0 && tempDiff / timeDiffHours > 10) {
      warnings.push(`Sudden temperature change detected: ${tempDiff.toFixed(1)}°C in ${timeDiffHours.toFixed(1)} hours`);
    }
  }

  return {
    isValid: warnings.length === 0,
    warnings
  };
}