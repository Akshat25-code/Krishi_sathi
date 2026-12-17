/**
 * Disease Risk Detector Service for Smart Farming Intelligence
 *
 * INCOMPLETE MODULE (Phase 1 audit):
 * The original file was truncated at line 41 (no runtime class implementation exists,
 * and no Git history is available to reconstruct it).
 * Only the TypeScript interface contracts preserved from the partial file and
 * required by IntegratedPestDiseaseDetectorImpl are defined here.
 *
 * This service is intended to implement epidemiological models for disease outbreak
 * prediction and provide early warning systems to help farmers prevent crop diseases
 * through intelligent monitoring and targeted treatment recommendations.
 */

import { FarmContext } from '../types/intelligence';

// ============================================================================
// DISEASE RISK DETECTION INTERFACES
// ============================================================================

export type DiseaseRiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'EXTREME';
export type DiseaseType = 'FUNGAL' | 'BACTERIAL' | 'VIRAL' | 'OOMYCETE' | 'NEMATODE' | 'PHYSIOLOGICAL';
export type DiseaseSeverity = 'TRACE' | 'LIGHT' | 'MODERATE' | 'HEAVY' | 'SEVERE';
export type SpreadRate = 'SLOW' | 'MODERATE' | 'FAST' | 'RAPID';
export type DetectionMethod = 'VISUAL_SCOUTING' | 'IMAGE_ANALYSIS' | 'SENSOR_DETECTION' | 'WEATHER_MODEL';
export type DiseaseUrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'IMMEDIATE';

export interface DiseaseSymptom {
  symptomName: string;
  affectedPart: string;
  description: string;
}

export interface EnvironmentalTrigger {
  parameter: string;
  threshold: number;
  currentValue: number;
}

export interface GeographicSpread {
  affectedRadiusKm: number;
  spreadDirection: string;
}

export interface DiseaseRiskFactor {
  factorName: string;
  weight: number;
  description: string;
}

export interface DiseasePreventiveAction {
  actionId: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export interface DiseaseTreatmentRecommendation {
  recommendationId: string;
  targetDisease: string;
  treatmentName: string;
  applicationMethod: string;
}

export interface DiseaseMonitoringSchedule {
  frequency: 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
  nextCheckDate: Date;
}

export interface DiseaseDetection {
  detectionId: string;
  diseaseId: string;
  diseaseName: string;
  diseaseType: DiseaseType;
  affectedCrops: string[];
  riskProbability: number; // 0-1
  confidence: number; // 0-1
  estimatedYieldLoss: number; // percentage
  urgencyLevel: DiseaseUrgencyLevel;
  severity: DiseaseSeverity;
  spreadRate: SpreadRate;
  detectionMethod: DetectionMethod;
  symptoms: DiseaseSymptom[];
  environmentalTriggers: EnvironmentalTrigger[];
  geographicSpread: GeographicSpread;
}

export interface DiseaseRiskAssessment {
  farmId: string;
  assessmentDate: Date;
  overallRiskScore: number; // 0-1
  riskLevel: DiseaseRiskLevel;
  detectedDiseases: DiseaseDetection[];
  immediateThreats: DiseaseDetection[];
  riskFactors: DiseaseRiskFactor[];
  preventiveActions: DiseasePreventiveAction[];
  treatmentRecommendations: DiseaseTreatmentRecommendation[];
  monitoringSchedule: DiseaseMonitoringSchedule;
  confidence: number;
}

/**
 * Interface contract for disease risk detection.
 * `CropDiseasePredictor` is preserved as an alias for compatibility with
 * IntegratedPestDiseaseDetectorImpl until the full DiseaseRiskDetector
 * service implementation is added in a subsequent phase.
 */
export interface DiseaseRiskDetector {
  analyzeDiseaseRisks(farmContext: FarmContext): Promise<DiseaseRiskAssessment>;
}

export type CropDiseasePredictor = DiseaseRiskDetector;
