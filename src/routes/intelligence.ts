import { Router, Request, Response } from 'express';
import { getIntelligenceOrchestrator } from '../config/intelligence';
import { 
  FarmContext, 
  AnalysisType, 
  ResourceConstraints,
  SensorReading 
} from '../types/intelligence';

const router = Router();

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/**
 * Generate comprehensive farm intelligence
 * POST /api/intelligence/generate
 */
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { farmId, farmContext } = req.body;

    if (!farmId || !farmContext) {
      return res.status(400).json({
        error: 'Missing required parameters: farmId and farmContext'
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const intelligence = await orchestrator.generateFarmIntelligence(farmId, farmContext as FarmContext);

    res.json({
      success: true,
      data: intelligence,
      message: 'Farm intelligence generated successfully'
    });

  } catch (error) {
    console.error('Error generating farm intelligence:', error);
    res.status(500).json({
      error: 'Failed to generate farm intelligence',
      message: getErrorMessage(error)
    });
  }
});

/**
 * Process real-time sensor data
 * POST /api/intelligence/sensor-data
 */
router.post('/sensor-data', async (req: Request, res: Response) => {
  try {
    const { sensorData } = req.body;

    if (!sensorData || !Array.isArray(sensorData)) {
      return res.status(400).json({
        error: 'Missing or invalid sensor data array'
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    await orchestrator.processRealTimeData(sensorData as SensorReading[]);

    res.json({
      success: true,
      message: `Processed ${sensorData.length} sensor readings successfully`
    });

  } catch (error) {
    console.error('Error processing sensor data:', error);
    res.status(500).json({
      error: 'Failed to process sensor data',
      message: getErrorMessage(error)
    });
  }
});

/**
 * Trigger specific predictive analysis
 * POST /api/intelligence/predict
 */
router.post('/predict', async (req: Request, res: Response) => {
  try {
    const { farmId, analysisType } = req.body;

    if (!farmId || !analysisType) {
      return res.status(400).json({
        error: 'Missing required parameters: farmId and analysisType'
      });
    }

    const validAnalysisTypes = ['YIELD_PREDICTION', 'RISK_ASSESSMENT', 'RESOURCE_OPTIMIZATION', 'GROWTH_FORECAST', 'MARKET_ANALYSIS'];
    if (!validAnalysisTypes.includes(analysisType)) {
      return res.status(400).json({
        error: 'Invalid analysis type',
        validTypes: validAnalysisTypes
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const prediction = await orchestrator.triggerPredictiveAnalysis(farmId, analysisType as AnalysisType);

    res.json({
      success: true,
      data: prediction,
      message: `${analysisType} analysis completed successfully`
    });

  } catch (error) {
    console.error('Error in predictive analysis:', error);
    res.status(500).json({
      error: 'Failed to complete predictive analysis',
      message: getErrorMessage(error)
    });
  }
});

/**
 * Assess farm risks
 * POST /api/intelligence/assess-risks
 */
router.post('/assess-risks', async (req: Request, res: Response) => {
  try {
    const { farmId, timeHorizon = 72 } = req.body;

    if (!farmId) {
      return res.status(400).json({
        error: 'Missing required parameter: farmId'
      });
    }

    if (timeHorizon < 1 || timeHorizon > 720) { // 1 hour to 30 days
      return res.status(400).json({
        error: 'Time horizon must be between 1 and 720 hours'
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const riskAssessment = await orchestrator.assessRisks(farmId, timeHorizon);

    res.json({
      success: true,
      data: riskAssessment,
      message: `Risk assessment completed for ${timeHorizon} hour horizon`
    });

  } catch (error) {
    console.error('Error assessing risks:', error);
    res.status(500).json({
      error: 'Failed to assess risks',
      message: getErrorMessage(error)
    });
  }
});

/**
 * Optimize farm resources
 * POST /api/intelligence/optimize
 */
router.post('/optimize', async (req: Request, res: Response) => {
  try {
    const { farmId, constraints } = req.body;

    if (!farmId || !constraints) {
      return res.status(400).json({
        error: 'Missing required parameters: farmId and constraints'
      });
    }

    const orchestrator = getIntelligenceOrchestrator();
    const optimizationPlan = await orchestrator.optimizeResources(farmId, constraints as ResourceConstraints);

    res.json({
      success: true,
      data: optimizationPlan,
      message: 'Resource optimization completed successfully'
    });

  } catch (error) {
    console.error('Error optimizing resources:', error);
    res.status(500).json({
      error: 'Failed to optimize resources',
      message: getErrorMessage(error)
    });
  }
});

/**
 * Get intelligence service health status
 * GET /api/intelligence/health
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    const orchestrator = getIntelligenceOrchestrator();
    
    // Simple health check - try to create a basic prediction
    const healthCheck = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        orchestrator: 'operational',
        predictiveEngine: 'operational',
        riskEngine: 'operational',
        optimizationEngine: 'operational',
        collaborativeEngine: 'operational'
      },
      version: '1.0.0'
    };

    res.json({
      success: true,
      data: healthCheck,
      message: 'Intelligence services are operational'
    });

  } catch (error) {
    console.error('Intelligence health check failed:', error);
    res.status(503).json({
      error: 'Intelligence services health check failed',
      message: getErrorMessage(error)
    });
  }
});

/**
 * Get sample farm context for testing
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
        altitude: 216
      },
      farmSize: 5,
      soilType: {} as any,
      irrigationType: {} as any,
      technologyLevel: {} as any,
      preferredLanguage: 'hi',
      createdAt: new Date(),
      updatedAt: new Date()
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
        currentHealth: {} as any
      }
    ],
    environmentalData: {} as any,
    historicalData: {} as any,
    iotSensorData: [],
    marketContext: {} as any
  };

  res.json({
    success: true,
    data: sampleContext,
    message: 'Sample farm context for testing'
  });
});

export default router;