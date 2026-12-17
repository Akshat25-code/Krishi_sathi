import { Router, Request, Response } from 'express';
import Joi from 'joi';
import { getIntelligenceOrchestrator, getIntelligenceRepository } from '../config/intelligence';
import { IntelligenceError } from '../services/IntelligenceOrchestrator';
import {
  FarmContext,
  AnalysisType,
  ResourceConstraints,
  SensorReading,
} from '../types/intelligence';
import {
  validateFarmProfile,
  validateCropData,
  validateSensorReadings,
  validateResourceConstraints,
  farmIdParamSchema,
  soilTestInputSchema,
  yieldHistoryInputSchema,
  weatherObservationInputSchema,
  marketPriceRecordSchema,
} from '../validation/intelligenceValidation';

const router = Router();

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

function handleRouteError(res: Response, error: unknown, fallbackMessage: string) {
  if (error instanceof IntelligenceError) {
    return res.status(error.statusCode).json({
      success: false,
      error: fallbackMessage,
      message: error.message,
    });
  }
  console.error(`${fallbackMessage}:`, error);
  return res.status(500).json({
    success: false,
    error: fallbackMessage,
    message: getErrorMessage(error),
  });
}

function validateFarmIdParam(farmId: string | undefined, res: Response): string | null {
  const { error, value } = farmIdParamSchema.validate(farmId);
  if (error) {
    res.status(400).json({
      success: false,
      error: 'Invalid farmId parameter',
      details: error.details.map((d) => d.message),
    });
    return null;
  }
  return value as string;
}

// ============================================================================
// PERSISTED FARM & DOMAIN DATA ENDPOINTS
// ============================================================================

/**
 * Create a persisted farm profile
 * POST /api/intelligence/farms
 */
router.post('/farms', async (req: Request, res: Response) => {
  try {
    const validation = validateFarmProfile(req.body);
    if (!validation.isValid || !validation.sanitized) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed for farm profile',
        details: validation.errors,
      });
    }

    const repo = getIntelligenceRepository();
    const created = await repo.createFarmProfile(validation.sanitized);

    return res.status(201).json({
      success: true,
      data: created,
      message: 'Farm profile created successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to create farm profile');
  }
});

/**
 * Get farm profile and crops
 * GET /api/intelligence/farms/:farmId
 */
router.get('/farms/:farmId', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const repo = getIntelligenceRepository();
    const farm = await repo.getFarmProfile(farmId);
    if (!farm) {
      return res.status(404).json({
        success: false,
        error: 'Farm not found',
        message: `Farm "${farmId}" does not exist`,
      });
    }

    const crops = await repo.getCropsByFarmId(farmId);
    return res.json({
      success: true,
      data: { farmProfile: farm, crops },
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to retrieve farm profile');
  }
});

/**
 * Add crop strictly bound to farmId
 * POST /api/intelligence/farms/:farmId/crops
 */
router.post('/farms/:farmId/crops', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    if (req.body?.farmId && req.body.farmId !== farmId) {
      return res.status(403).json({
        success: false,
        error: 'Cross-farm access denied',
        message: 'Body farmId does not match route farmId parameter',
      });
    }

    const validation = validateCropData({ ...req.body, farmId });
    if (!validation.isValid || !validation.sanitized) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed for crop data',
        details: validation.errors,
      });
    }

    const repo = getIntelligenceRepository();
    const farm = await repo.getFarmProfile(farmId);
    if (!farm) {
      return res.status(404).json({
        success: false,
        error: 'Farm not found',
        message: `Farm "${farmId}" does not exist`,
      });
    }

    const crop = await repo.createCropData(validation.sanitized, farmId);
    return res.status(201).json({
      success: true,
      data: crop,
      message: 'Crop created successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to create crop data');
  }
});

/**
 * Record laboratory soil test results for a farm
 * POST /api/intelligence/farms/:farmId/soil-tests
 */
router.post('/farms/:farmId/soil-tests', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const { error, value } = soilTestInputSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed for soil test result',
        details: error.details.map((d) => d.message),
      });
    }

    const repo = getIntelligenceRepository();
    const farm = await repo.getFarmProfile(farmId);
    if (!farm) {
      return res.status(404).json({
        success: false,
        error: 'Farm not found',
        message: `Farm "${farmId}" does not exist`,
      });
    }

    const saved = await repo.saveSoilTestResult({
      ...value,
      farmId,
      sampleId: value.sampleId ?? '',
    });

    return res.status(201).json({
      success: true,
      data: saved,
      message: 'Soil test result saved successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to save soil test result');
  }
});

/**
 * Record historical crop harvest yield for a farm
 * POST /api/intelligence/farms/:farmId/yield-history
 */
router.post('/farms/:farmId/yield-history', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const { error, value } = yieldHistoryInputSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed for yield history record',
        details: error.details.map((d) => d.message),
      });
    }

    const repo = getIntelligenceRepository();
    const farm = await repo.getFarmProfile(farmId);
    if (!farm) {
      return res.status(404).json({
        success: false,
        error: 'Farm not found',
        message: `Farm "${farmId}" does not exist`,
      });
    }

    const saved = await repo.saveCropYieldHistory({
      ...value,
      farmId,
      historyId: value.historyId ?? '',
    });

    return res.status(201).json({
      success: true,
      data: saved,
      message: 'Yield history record saved successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to save yield history record');
  }
});

/**
 * Record farm weather observation or forecast entry
 * POST /api/intelligence/farms/:farmId/weather-observations
 */
router.post('/farms/:farmId/weather-observations', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const { error, value } = weatherObservationInputSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed for weather observation',
        details: error.details.map((d) => d.message),
      });
    }

    const repo = getIntelligenceRepository();
    const farm = await repo.getFarmProfile(farmId);
    if (!farm) {
      return res.status(404).json({
        success: false,
        error: 'Farm not found',
        message: `Farm "${farmId}" does not exist`,
      });
    }

    const saved = await repo.saveWeatherObservation({
      ...value,
      farmId,
      observationId: value.observationId ?? '',
    });

    return res.status(201).json({
      success: true,
      data: saved,
      message: 'Weather observation saved successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to save weather observation');
  }
});

/**
 * Ingest mandi market price records (single item or batch)
 * POST /api/intelligence/market-prices
 */
router.post('/market-prices', async (req: Request, res: Response) => {
  try {
    const items = Array.isArray(req.body) ? req.body : req.body?.records ?? [req.body];
    const batchSchema = Joi.array().items(marketPriceRecordSchema).min(1).max(500);

    const { error, value } = batchSchema.validate(items, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed for market prices',
        details: error.details.map((d) => d.message),
      });
    }

    const repo = getIntelligenceRepository();
    const upsertedCount = await repo.saveMarketPriceBatch(value);

    return res.status(201).json({
      success: true,
      data: { upsertedCount },
      message: `Saved ${upsertedCount} market price record(s) successfully`,
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to save market prices');
  }
});

// ============================================================================
// CORE INTELLIGENCE GENERATION & SENSOR INGESTION
// ============================================================================

/**
 * Generate comprehensive farm intelligence (loads persisted DB context by farmId)
 * POST /api/intelligence/generate
 */
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { farmId, farmContext } = req.body ?? {};
    const validFarmId = validateFarmIdParam(farmId, res);
    if (!validFarmId) return;

    const idempotencyKey =
      (req.headers['idempotency-key'] as string | undefined) ??
      (typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined);

    const orchestrator = getIntelligenceOrchestrator();
    const intelligence = await orchestrator.generateFarmIntelligence(
      validFarmId,
      farmContext as FarmContext | undefined,
      { idempotencyKey }
    );

    return res.json({
      success: true,
      data: intelligence,
      message: 'Farm intelligence generated successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to generate farm intelligence');
  }
});

/**
 * Farm-scoped generate alias
 * POST /api/intelligence/farms/:farmId/generate
 */
router.post('/farms/:farmId/generate', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const idempotencyKey =
      (req.headers['idempotency-key'] as string | undefined) ??
      (typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined);

    const orchestrator = getIntelligenceOrchestrator();
    const intelligence = await orchestrator.generateFarmIntelligence(
      farmId,
      req.body?.farmContext as FarmContext | undefined,
      { idempotencyKey }
    );

    return res.json({
      success: true,
      data: intelligence,
      message: 'Farm intelligence generated successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to generate farm intelligence');
  }
});

/**
 * Process and persist real-time sensor data
 * POST /api/intelligence/sensor-data
 */
router.post('/sensor-data', async (req: Request, res: Response) => {
  try {
    const { sensorData, farmId } = req.body ?? {};

    if (!sensorData || !Array.isArray(sensorData)) {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid sensorData array',
      });
    }

    if (farmId !== undefined) {
      const validFarmId = validateFarmIdParam(farmId, res);
      if (!validFarmId) return;
    }

    const validation = validateSensorReadings(sensorData);
    if (!validation.isValid || !validation.sanitized) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed for sensor readings',
        details: validation.errors,
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    await orchestrator.processRealTimeData(validation.sanitized as SensorReading[], farmId);

    return res.json({
      success: true,
      data: { processedCount: validation.sanitized.length },
      message: `Processed ${validation.sanitized.length} sensor readings successfully`,
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to process sensor data');
  }
});

/**
 * Trigger specific predictive analysis
 * POST /api/intelligence/predict
 */
router.post('/predict', async (req: Request, res: Response) => {
  try {
    const { farmId, analysisType } = req.body ?? {};

    if (!farmId || !analysisType) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters: farmId and analysisType',
      });
    }

    const validFarmId = validateFarmIdParam(farmId, res);
    if (!validFarmId) return;

    const validAnalysisTypes: AnalysisType[] = [
      'YIELD_PREDICTION',
      'RISK_ASSESSMENT',
      'RESOURCE_OPTIMIZATION',
      'GROWTH_FORECAST',
      'MARKET_ANALYSIS',
    ];
    if (!validAnalysisTypes.includes(analysisType)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid analysis type',
        validTypes: validAnalysisTypes,
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const prediction = await orchestrator.triggerPredictiveAnalysis(
      validFarmId,
      analysisType as AnalysisType
    );

    return res.json({
      success: true,
      data: prediction,
      message: `${analysisType} analysis completed successfully`,
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to complete predictive analysis');
  }
});

/**
 * Assess farm risks
 * POST /api/intelligence/assess-risks
 */
router.post('/assess-risks', async (req: Request, res: Response) => {
  try {
    const { farmId, timeHorizon = 72 } = req.body ?? {};

    const validFarmId = validateFarmIdParam(farmId, res);
    if (!validFarmId) return;

    if (typeof timeHorizon !== 'number' || timeHorizon < 1 || timeHorizon > 720) {
      return res.status(400).json({
        success: false,
        error: 'Time horizon must be between 1 and 720 hours',
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const riskAssessment = await orchestrator.assessRisks(validFarmId, timeHorizon);

    return res.json({
      success: true,
      data: riskAssessment,
      message: `Risk assessment completed for ${timeHorizon} hour horizon`,
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to assess risks');
  }
});

/**
 * Optimize farm resources
 * POST /api/intelligence/optimize
 */
router.post('/optimize', async (req: Request, res: Response) => {
  try {
    const { farmId, constraints } = req.body ?? {};

    const validFarmId = validateFarmIdParam(farmId, res);
    if (!validFarmId) return;

    if (!constraints) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameter: constraints',
      });
    }

    const validation = validateResourceConstraints(constraints);
    if (!validation.isValid || !validation.sanitized) {
      return res.status(400).json({
        success: false,
        error: 'Invalid resource constraints',
        details: validation.errors,
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const optimizationPlan = await orchestrator.optimizeResources(
      validFarmId,
      validation.sanitized as ResourceConstraints
    );

    return res.json({
      success: true,
      data: optimizationPlan,
      message: 'Resource optimization completed successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to optimize resources');
  }
});

// ============================================================================
// DOMAIN INTELLIGENCE & FARM HISTORY ENDPOINTS (PHASE 3 B5)
// ============================================================================

/**
 * Get persisted intelligence history for a farm
 * GET /api/intelligence/farms/:farmId/history
 */
router.get('/farms/:farmId/history', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const orchestrator = getIntelligenceOrchestrator();
    const history = await orchestrator.getFarmIntelligenceHistory(farmId);

    return res.json({
      success: true,
      data: history,
      message: 'Farm intelligence history retrieved successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to retrieve farm intelligence history');
  }
});

/**
 * Get / compute yield predictions for a farm
 * GET /api/intelligence/farms/:farmId/yield-predictions
 */
router.get('/farms/:farmId/yield-predictions', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const orchestrator = getIntelligenceOrchestrator();
    const result = await orchestrator.getYieldIntelligence(farmId);

    return res.json({
      success: true,
      data: result,
      message: 'Yield intelligence generated successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to generate yield predictions');
  }
});

/**
 * Get / compute fertilizer recommendations for a farm
 * GET /api/intelligence/farms/:farmId/fertilizer-recommendations
 */
router.get('/farms/:farmId/fertilizer-recommendations', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const horizonDays = req.query.horizonDays ? Number(req.query.horizonDays) : 120;
    if (!Number.isFinite(horizonDays) || horizonDays < 1 || horizonDays > 365) {
      return res.status(400).json({
        success: false,
        error: 'horizonDays must be between 1 and 365',
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const result = await orchestrator.getFertilizerIntelligence(farmId, horizonDays);

    return res.json({
      success: true,
      data: result,
      message: 'Fertilizer intelligence generated successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to generate fertilizer recommendations');
  }
});

/**
 * Get / compute irrigation recommendations for a farm
 * GET /api/intelligence/farms/:farmId/irrigation-recommendations
 */
router.get('/farms/:farmId/irrigation-recommendations', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const horizonDays = req.query.horizonDays ? Number(req.query.horizonDays) : 7;
    if (!Number.isFinite(horizonDays) || horizonDays < 1 || horizonDays > 90) {
      return res.status(400).json({
        success: false,
        error: 'horizonDays must be between 1 and 90',
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const result = await orchestrator.getIrrigationIntelligence(farmId, horizonDays);

    return res.json({
      success: true,
      data: result,
      message: 'Irrigation intelligence generated successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to generate irrigation recommendations');
  }
});

/**
 * Get / compute risk assessments for a farm
 * GET /api/intelligence/farms/:farmId/risk-assessments
 */
router.get('/farms/:farmId/risk-assessments', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const timeHorizon = req.query.timeHorizon ? Number(req.query.timeHorizon) : 72;
    if (!Number.isFinite(timeHorizon) || timeHorizon < 1 || timeHorizon > 720) {
      return res.status(400).json({
        success: false,
        error: 'timeHorizon must be between 1 and 720 hours',
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const assessment = await orchestrator.assessRisks(farmId, timeHorizon);
    const repo = getIntelligenceRepository();
    const history = await repo.getRiskAssessmentsByFarmId(farmId, 10);

    return res.json({
      success: true,
      data: {
        latestAssessment: assessment,
        history,
      },
      message: 'Risk assessments generated successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to retrieve risk assessments');
  }
});

/**
 * Get market intelligence for a farm's crops
 * GET /api/intelligence/farms/:farmId/market-intelligence
 */
router.get('/farms/:farmId/market-intelligence', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const horizonDays = req.query.horizonDays ? Number(req.query.horizonDays) : 30;
    if (!Number.isFinite(horizonDays) || horizonDays < 1 || horizonDays > 180) {
      return res.status(400).json({
        success: false,
        error: 'horizonDays must be between 1 and 180',
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const market = await orchestrator.getMarketIntelligence(farmId, horizonDays);

    return res.json({
      success: true,
      data: market,
      message: 'Market intelligence retrieved successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to retrieve market intelligence');
  }
});

/**
 * Get data completeness & engine readiness status for a specific farm
 * GET /api/intelligence/farms/:farmId/status
 */
router.get('/farms/:farmId/status', async (req: Request, res: Response) => {
  try {
    const farmId = validateFarmIdParam(req.params.farmId, res);
    if (!farmId) return;

    const orchestrator = getIntelligenceOrchestrator();
    const statusReport = await orchestrator.getFarmIntelligenceStatus(farmId);

    if (!statusReport.farmExists) {
      return res.status(404).json({
        success: false,
        error: 'Farm not found',
        data: statusReport,
        message: `Farm "${farmId}" does not exist`,
      });
    }

    return res.json({
      success: true,
      data: statusReport,
      message: 'Farm intelligence status retrieved successfully',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to retrieve farm intelligence status');
  }
});

/**
 * Get system-wide intelligence module status and incomplete module disclosure
 * GET /api/intelligence/status
 */
router.get('/status', (req: Request, res: Response) => {
  try {
    const orchestrator = getIntelligenceOrchestrator();
    return res.json({
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        postgresqlConnectedRepository: Boolean(orchestrator.getRepository()),
        operationalEngines: [
          'YieldPredictor',
          'GrowthStagePredictor',
          'FertilizerOptimizer',
          'SmartIrrigationOptimizer',
          'InputCostOptimizer',
          'MarketForecaster',
          'MarketRiskAssessor',
          'WeatherRiskService',
        ],
        incompleteModules: orchestrator.getIncompleteModules(),
      },
      message: 'Intelligence engine readiness status retrieved',
    });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to retrieve intelligence status');
  }
});

/**
 * Get intelligence service health status
 * GET /api/intelligence/health
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    const orchestrator = getIntelligenceOrchestrator();
    const healthCheck = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        orchestrator: 'operational',
        postgresqlRepository: orchestrator.getRepository() ? 'operational' : 'not_configured',
        yieldPredictor: 'operational',
        growthStagePredictor: 'operational',
        fertilizerOptimizer: 'operational',
        smartIrrigationOptimizer: 'operational',
        marketForecaster: 'operational',
        weatherRiskService: 'operational',
        pestAndDiseaseScreening: 'not_configured_interface_only',
      },
      version: '1.0.0',
    };

    return res.json({
      success: true,
      data: healthCheck,
      message: 'Intelligence services are operational',
    });
  } catch (error) {
    console.error('Intelligence health check failed:', error);
    return res.status(503).json({
      success: false,
      error: 'Intelligence services health check failed',
      message: getErrorMessage(error),
    });
  }
});

/**
 * Get sample farm context template for API payload testing
 * GET /api/intelligence/sample-context
 */
router.get('/sample-context', (req: Request, res: Response) => {
  const sampleContext: FarmContext = {
    farmProfile: {
      farmId: 'sample_farm_001',
      farmerId: 'farmer_123',
      location: {
        latitude: 28.6139,
        longitude: 77.2090,
        altitude: 216,
      },
      farmSize: 5,
      soilType: { texture: 'LOAM', region: 'NORTH_INDIA' },
      irrigationType: { system: 'DRIP' },
      technologyLevel: { tier: 'MEDIUM' },
      preferredLanguage: 'hi',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    currentCrops: [
      {
        cropId: 'crop_wheat_001',
        cropType: 'WHEAT',
        variety: 'HD-2967',
        plantingDate: new Date('2024-01-15'),
        expectedHarvestDate: new Date('2024-05-15'),
        currentGrowthStage: 'VEGETATIVE',
        areaPlanted: 3,
        targetYield: 1500,
        currentHealth: { score: 0.8 },
      },
    ],
    environmentalData: {} as any,
    historicalData: {} as any,
    iotSensorData: [],
    marketContext: {} as any,
  };

  res.json({
    success: true,
    data: sampleContext,
    message: 'Sample farm context template (not persisted in database)',
  });
});

export default router;
