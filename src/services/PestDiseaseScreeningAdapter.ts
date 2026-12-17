import { randomUUID } from 'crypto';
import {
  FarmContext,
  EngineExecutionStatus,
  ExplainabilityMetadata,
  ImmediateThreat,
  PreventiveAction,
  MonitoringRecommendation
} from '../types/intelligence';

export interface PestDiseaseScreeningResult {
  farmId: string;
  checkedAt: Date;
  diseaseStatus: EngineExecutionStatus;
  pestStatus: EngineExecutionStatus;
  satelliteStatus: EngineExecutionStatus;
  microclimatePreconditionRiskScore: number | null;
  threats: ImmediateThreat[];
  preventiveActions: PreventiveAction[];
  monitoringRecommendations: MonitoringRecommendation[];
  explainability: ExplainabilityMetadata;
}

/**
 * Explicit adapter for incomplete pest, disease, and satellite modules.
 *
 * Per Phase 1 / Phase 3 engineering rules:
 * - DiseaseRiskDetector.ts, PestRiskAnalyzer.ts, IntegratedPestDiseaseDetector.ts,
 *   IntegratedPestDiseaseDetectorImpl.ts, and SatelliteImageryService.js remain
 *   explicitly unconfigured (`NOT_CONFIGURED`) until trained models/APIs exist.
 * - When measured temperature & humidity exist, this adapter reports only cautious
 *   RULE_BASED environmental precondition screening (fungal humidity preconditions)
 *   and never fabricates biological outbreak predictions.
 */
export class PestDiseaseScreeningAdapter {
  getIncompleteModuleStatuses(): Array<{
    moduleName: string;
    status: 'NOT_CONFIGURED' | 'INTERFACE_ONLY';
    reason: string;
  }> {
    return [
      {
        moduleName: 'DiseaseRiskDetector',
        status: 'INTERFACE_ONLY',
        reason: 'Defines TypeScript contracts only; no epidemiological disease model implemented.'
      },
      {
        moduleName: 'PestRiskAnalyzer',
        status: 'INTERFACE_ONLY',
        reason: 'Defines TypeScript contracts only; no insect/pest population dynamics engine implemented.'
      },
      {
        moduleName: 'IntegratedPestDiseaseDetectorImpl',
        status: 'NOT_CONFIGURED',
        reason: 'Requires missing CropDiseasePredictor and runtime PestRiskAnalyzer dependencies.'
      },
      {
        moduleName: 'SatelliteImageryService',
        status: 'NOT_CONFIGURED',
        reason: 'Stub JavaScript class without satellite imagery provider integration.'
      }
    ];
  }

  evaluateMicroclimatePreconditions(farmContext: FarmContext): PestDiseaseScreeningResult {
    const farmId = farmContext.farmProfile.farmId;
    const sensors = farmContext.iotSensorData ?? [];
    const weather = farmContext.environmentalData?.weather;

    const humidities = sensors
      .map(r => r.readings.humidity)
      .filter((v): v is number => v !== undefined);
    if (weather?.humidityPct !== undefined) {
      humidities.push(weather.humidityPct);
    }

    const temps = sensors
      .map(r => r.readings.temperature)
      .filter((v): v is number => v !== undefined);
    if (weather?.temperatureC !== undefined) {
      temps.push(weather.temperatureC);
    }

    const diseaseStatus: EngineExecutionStatus = {
      status: 'NOT_CONFIGURED',
      calculationMethod: 'UNAVAILABLE',
      missingInputs: ['trained_crop_disease_model', 'leaf_wetness_and_pathology_images'],
      limitations: [
        'DiseaseRiskDetector is interface-only; biological pathogen forecasting is NOT_CONFIGURED.'
      ]
    };

    const pestStatus: EngineExecutionStatus = {
      status: 'NOT_CONFIGURED',
      calculationMethod: 'UNAVAILABLE',
      missingInputs: ['pest_trap_counts', 'regional_pest_surveillance_data'],
      limitations: [
        'PestRiskAnalyzer is interface-only; insect outbreak forecasting is NOT_CONFIGURED.'
      ]
    };

    const satelliteStatus: EngineExecutionStatus = {
      status: 'NOT_CONFIGURED',
      calculationMethod: 'UNAVAILABLE',
      missingInputs: ['satellite_ndvi_imagery'],
      limitations: ['SatelliteImageryService is not integrated with an Earth-observation provider.']
    };

    const threats: ImmediateThreat[] = [];
    const preventiveActions: PreventiveAction[] = [];
    const monitoringRecommendations: MonitoringRecommendation[] = [];
    let microclimateScore: number | null = null;

    if (humidities.length > 0 && temps.length > 0) {
      const avgHumidity = humidities.reduce((s, h) => s + h, 0) / humidities.length;
      const avgTemp = temps.reduce((s, t) => s + t, 0) / temps.length;

      let precondition = 15;
      if (avgHumidity >= 82 && avgTemp >= 18 && avgTemp <= 32) {
        precondition = 68;
        threats.push({
          threatId: `microclimate_fungal_${randomUUID()}`,
          threatType: 'DISEASE_MICROCLIMATE_PRECONDITION',
          severity: 'MEDIUM',
          description: `Warm humid microclimate precondition detected (temp ${avgTemp.toFixed(1)}°C, humidity ${avgHumidity.toFixed(1)}%). Rule-based scouting recommended; biological pathology model is NOT_CONFIGURED.`,
          probability: 0.65,
          timeToImpactHours: 48
        });
        preventiveActions.push({
          actionId: `act_scout_${randomUUID()}`,
          description: 'Perform visual crop foliage inspection due to sustained high humidity (>80%)',
          priority: 6,
          timeToCompleteHours: 2,
          requiredResources: ['visual_scouting']
        });
      }
      microclimateScore = precondition;
    }

    monitoringRecommendations.push({
      parameter: 'Visual Pest & Disease Field Scouting',
      frequency: 'WEEKLY',
      threshold: 'Humidity > 80% or visible lesions/insects',
      reason: 'Automated pest and disease prediction engines are currently NOT_CONFIGURED.'
    });

    const explainability: ExplainabilityMetadata = {
      calculationMethod: microclimateScore !== null ? 'RULE_BASED' : 'UNAVAILABLE',
      inputsUsed: {
        farmId,
        humidityMeasurements: humidities.length,
        temperatureMeasurements: temps.length
      },
      influencingFactors: [],
      explanation:
        microclimateScore !== null
          ? 'Disease/Pest ML prediction models are NOT_CONFIGURED; performed rule-based humidity/temperature microclimate precondition check only.'
          : 'Disease, Pest, and Satellite intelligence modules are NOT_CONFIGURED and no humidity/temperature observations were available for precondition screening.',
      limitations: [
        'DiseaseRiskDetector, PestRiskAnalyzer, IntegratedPestDiseaseDetectorImpl, and SatelliteImageryService are not configured for production outbreak forecasting.'
      ],
      missingData: [
        ...(humidities.length === 0 ? ['humidity_observations'] : []),
        ...(temps.length === 0 ? ['temperature_observations'] : []),
        'pest_trap_observations',
        'disease_pathology_model',
        'satellite_ndvi_feed'
      ],
      evidence: {
        confidence: microclimateScore !== null ? 0.5 : 0,
        confidenceBasis:
          microclimateScore !== null
            ? 'Microclimate precondition screening only (pathogen model unconfigured)'
            : 'Modules unconfigured',
        sampleCount: humidities.length + temps.length
      },
      generatedAt: new Date()
    };

    return {
      farmId,
      checkedAt: new Date(),
      diseaseStatus,
      pestStatus,
      satelliteStatus,
      microclimatePreconditionRiskScore: microclimateScore,
      threats,
      preventiveActions,
      monitoringRecommendations,
      explainability
    };
  }
}
