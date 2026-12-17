/**
 * Pest Risk Analyzer Service for Smart Farming Intelligence
 * 
 * This service implements advanced pest risk detection and analysis algorithms
 * to provide farmers with early warning systems for pest activity, environmental
 * condition-based forecasting, and targeted treatment recommendations.
 */

import { EventEmitter } from 'events';
import { FarmContext, CropData } from '../types/intelligence';
import { MLInfrastructureManager, MLPredictionRequest } from '../ml/MLInfrastructure';

// ============================================================================
// PEST RISK ANALYSIS INTERFACES
// ============================================================================

export interface PestRiskAssessment {
  farmId: string;
  assessmentDate: Date;
  cropPestAnalysis: CropPestAnalysis[];
  overallRiskScore: number; // 0-1
  riskLevel: PestRiskLevel;
  immediatePestThreats: PestDetection[];
  preventiveMeasures: PestPreventiveMeasure[];
  treatmentRecommendations: PestTreatmentRecommendation[];
  monitoringPlan: PestMonitoringPlan;
  regionalPestStatus: RegionalPestStatus;
  confidence: number;
  validUntil: Date;
}

export interface CropPestAnalysis {
  cropId: string;
  cropType: string;
  currentGrowthStage: string;
  pestRisks: PestRisk[];
  detectedPests: PestDetection[];
  vulnerabilityFactors: PestVulnerabilityFactor[];
  riskScore: number; // 0-1
  economicThreshold: EconomicThreshold;
  actionThreshold: ActionThreshold;
  recommendedActions: string[];
}

export interface PestDetection {
  detectionId: string;
  pestType: PestType;
  pestName: string;
  pestStage: PestLifeStage;
  severity: PestSeverity;
  confidence: number; // 0-1
  populationDensity: PopulationDensity;
  distributionPattern: DistributionPattern;
  damageAssessment: PestDamageAssessment;
  spreadRisk: PestSpreadRisk;
  urgencyLevel: UrgencyLevel;
  estimatedYieldLoss: number; // percentage
  detectionMethod: DetectionMethod;
}

export interface PestRisk {
  riskId: string;
  pestType: PestType;
  pestName: string;
  riskProbability: number; // 0-1
  riskFactors: PestRiskFactor[];
  environmentalTriggers: PestEnvironmentalTrigger[];
  timeWindow: TimeWindow;
  preventionWindow: number; // hours
  expectedSeverity: PestSeverity;
  lifecycleStage: PestLifeStage;
  hostPlantSuitability: number; // 0-1
}

export interface PestPreventiveMeasure {
  measureId: string;
  measureType: PreventiveMeasureType;
  priority: ActionPriority;
  description: string;
  targetPests: string[];
  implementationSteps: ActionStep[];
  timeToImplement: number; // hours
  costEstimate: number;
  effectivenessRating: number; // 0-1
  requiredResources: string[];
  environmentalImpact: EnvironmentalImpact;
  expectedBenefit: string;
}

export interface PestTreatmentRecommendation {
  recommendationId: string;
  targetPest: string;
  treatmentType: PestTreatmentType;
  priority: TreatmentPriority;
  treatmentPlan: PestTreatmentPlan;
  applicationMethod: PestApplicationMethod;
  dosageInstructions: PestDosageInstruction[];
  safetyPrecautions: string[];
  resistanceManagement: ResistanceManagement;
  expectedOutcome: string;
  monitoringRequirements: string[];
  costBenefit: PestTreatmentCostBenefit;
  environmentalConsiderations: EnvironmentalConsideration[];
}

export interface PestMonitoringPlan {
  planId: string;
  monitoringFrequency: MonitoringFrequency;
  samplingProtocol: SamplingProtocol;
  keyIndicators: PestMonitoringIndicator[];
  trapPlacement: TrapPlacement[];
  scoutingSchedule: ScoutingSchedule;
  alertThresholds: PestAlertThreshold[];
  reportingSchedule: ReportingSchedule;
  escalationProcedure: EscalationProcedure;
}

export interface RegionalPestStatus {
  regionId: string;
  regionName: string;
  activePestOutbreaks: PestOutbreak[];
  pestPressureMap: PestPressureMap;
  migrationPatterns: PestMigrationPattern[];
  seasonalTrends: SeasonalPestTrend[];
  earlyWarningAlerts: EarlyWarningAlert[];
}

// Supporting Types and Enums
export type PestType = 
  | 'INSECT'
  | 'MITE'
  | 'NEMATODE'
  | 'RODENT'
  | 'BIRD'
  | 'MOLLUSK'
  | 'ARTHROPOD';

export type PestLifeStage = 'EGG' | 'LARVA' | 'PUPA' | 'ADULT' | 'NYMPH' | 'JUVENILE';
export type PestSeverity = 'TRACE' | 'LIGHT' | 'MODERATE' | 'HEAVY' | 'SEVERE';
export type PestRiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'EXTREME';
export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'IMMEDIATE';
export type PreventiveMeasureType = 'CULTURAL' | 'BIOLOGICAL' | 'CHEMICAL' | 'MECHANICAL' | 'INTEGRATED';
export type ActionPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type PestTreatmentType = 'INSECTICIDE' | 'MITICIDE' | 'NEMATICIDE' | 'BIOLOGICAL' | 'PHEROMONE' | 'CULTURAL';
export type TreatmentPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type PestApplicationMethod = 'FOLIAR_SPRAY' | 'SOIL_APPLICATION' | 'SEED_TREATMENT' | 'BAIT' | 'TRAP' | 'FUMIGATION';
export type MonitoringFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
export type DetectionMethod = 'VISUAL_SCOUTING' | 'TRAP_MONITORING' | 'IMAGE_ANALYSIS' | 'PHEROMONE_TRAP' | 'SENSOR_DETECTION';

// Detailed Interface Definitions
export interface PopulationDensity {
  density: number; // pests per unit area
  unit: string;
  samplingMethod: string;
  confidenceInterval: [number, number];
  trend: PopulationTrend;
}

export interface DistributionPattern {
  patternType: DistributionPatternType;
  hotspots: Hotspot[];
  spreadDirection: SpreadDirection;
  uniformityIndex: number; // 0-1
  clusteringFactor: number;
}

export interface PestDamageAssessment {
  damageType: PestDamageType[];
  severityLevel: PestSeverity;
  affectedPercentage: number; // 0-100
  yieldLossEstimate: number; // percentage
  qualityImpact: QualityImpact;
  economicLoss: number;
  damageProgression: DamageProgression;
}

export interface PestSpreadRisk {
  spreadProbability: number; // 0-1
  spreadRate: SpreadRate;
  affectedRadius: number; // meters
  dispersalMechanism: DispersalMechanism[];
  environmentalFactors: string[];
  barrierEffectiveness: number; // 0-1
}

export interface PestVulnerabilityFactor {
  factorType: VulnerabilityFactorType;
  factorName: string;
  impact: number; // 0-1
  description: string;
  mitigation: string;
  seasonalVariation: SeasonalVariation;
}

export interface EconomicThreshold {
  thresholdValue: number;
  unit: string;
  calculationMethod: string;
  marketPrice: number;
  controlCost: number;
  yieldLossRate: number; // percentage per pest unit
}

export interface ActionThreshold {
  thresholdValue: number;
  unit: string;
  actionRequired: string;
  timeToAction: number; // hours
  treatmentOptions: string[];
}

export interface PestRiskFactor {
  factorName: string;
  weight: number; // 0-1
  currentValue: number;
  thresholdValue: number;
  impact: string;
  seasonalPattern: SeasonalPattern;
}

export interface PestEnvironmentalTrigger {
  triggerType: EnvironmentalTriggerType;
  condition: string;
  threshold: number;
  currentValue: number;
  riskContribution: number; // 0-1
  lifecycleImpact: LifecycleImpact;
}

export interface TimeWindow {
  startTime: Date;
  endTime: Date;
  peakRiskTime?: Date;
  uncertaintyRange: number; // hours
}

export interface ActionStep {
  stepNumber: number;
  description: string;
  estimatedTime: number; // minutes
  requiredResources: string[];
  safetyNotes: string[];
  qualityChecks: string[];
  environmentalPrecautions: string[];
}

export interface EnvironmentalImpact {
  impactLevel: EnvironmentalImpactLevel;
  affectedOrganisms: string[];
  persistenceTime: number; // days
  bioaccumulation: boolean;
  soilImpact: SoilImpact;
  waterImpact: WaterImpact;
  airImpact: AirImpact;
}

export interface PestTreatmentPlan {
  planId: string;
  treatmentName: string;
  activeIngredients: PestActiveIngredient[];
  applicationSchedule: PestApplicationSchedule[];
  retreatmentCriteria: string[];
  resistanceManagement: ResistanceManagement;
  integratedApproach: IntegratedApproach;
}

export interface PestDosageInstruction {
  applicationRate: string;
  concentrationPercentage: number;
  volumePerArea: string;
  mixingInstructions: string[];
  applicationTiming: string;
  weatherConditions: WeatherCondition[];
}

export interface ResistanceManagement {
  resistanceRisk: ResistanceRisk;
  rotationStrategy: RotationStrategy;
  mixingStrategy: MixingStrategy;
  refugeRequirements: RefugeRequirement[];
  monitoringProtocol: ResistanceMonitoringProtocol;
}

export interface PestTreatmentCostBenefit {
  treatmentCost: number;
  expectedYieldSavings: number;
  qualityImprovement: number;
  netBenefit: number;
  roi: number;
  paybackPeriod: number; // days
  riskReduction: number; // percentage
}

export interface EnvironmentalConsideration {
  considerationType: EnvironmentalConsiderationType;
  description: string;
  mitigationMeasures: string[];
  monitoringRequirements: string[];
  complianceRequirements: string[];
}

export interface SamplingProtocol {
  protocolId: string;
  samplingMethod: SamplingMethod;
  sampleSize: number;
  samplingFrequency: MonitoringFrequency;
  samplingLocations: SamplingLocation[];
  qualityControl: QualityControl;
}

export interface PestMonitoringIndicator {
  indicatorName: string;
  measurementMethod: string;
  normalRange: [number, number];
  alertThreshold: number;
  criticalThreshold: number;
  trendAnalysis: TrendAnalysis;
}

export interface TrapPlacement {
  trapId: string;
  trapType: TrapType;
  location: TrapLocation;
  targetPests: string[];
  checkingFrequency: MonitoringFrequency;
  attractant: Attractant;
  maintenanceSchedule: MaintenanceSchedule;
}

export interface ScoutingSchedule {
  scheduleId: string;
  scoutingFrequency: MonitoringFrequency;
  scoutingRoutes: ScoutingRoute[];
  keyObservations: string[];
  dataCollection: DataCollection;
  reportingProtocol: ReportingProtocol;
}

export interface PestAlertThreshold {
  parameter: string;
  warningLevel: number;
  alertLevel: number;
  criticalLevel: number;
  actionRequired: string;
  notificationMethod: NotificationMethod[];
}

export interface PestOutbreak {
  outbreakId: string;
  pestName: string;
  location: GeographicLocation;
  severity: PestSeverity;
  startDate: Date;
  peakDate?: Date;
  affectedArea: number; // hectares
  controlMeasures: ControlMeasure[];
  status: OutbreakStatus;
}

export interface PestPressureMap {
  mapId: string;
  generatedDate: Date;
  pressureZones: PressureZone[];
  riskGradient: RiskGradient;
  migrationCorridors: MigrationCorridor[];
  hotspotAnalysis: HotspotAnalysis;
}

export interface PestMigrationPattern {
  patternId: string;
  pestName: string;
  sourceRegion: string;
  destinationRegion: string;
  migrationTiming: MigrationTiming;
  migrationTriggers: MigrationTrigger[];
  expectedArrival: Date;
  confidence: number; // 0-1
}

export interface SeasonalPestTrend {
  trendId: string;
  pestName: string;
  season: string;
  typicalEmergence: Date;
  peakActivity: Date;
  populationDynamics: PopulationDynamics;
  historicalData: HistoricalPestData;
}

export interface EarlyWarningAlert {
  alertId: string;
  alertType: AlertType;
  pestName: string;
  riskLevel: PestRiskLevel;
  affectedRegions: string[];
  timeframe: TimeWindow;
  recommendedActions: string[];
  confidence: number; // 0-1
}

// Additional Supporting Types
export type PopulationTrend = 'INCREASING' | 'DECREASING' | 'STABLE' | 'FLUCTUATING';
export type DistributionPatternType = 'UNIFORM' | 'CLUSTERED' | 'RANDOM' | 'EDGE_EFFECT';
export type SpreadDirection = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'RADIAL' | 'LINEAR';
export type PestDamageType = 'FEEDING' | 'BORING' | 'SUCKING' | 'CHEWING' | 'GALLING' | 'VECTORING';
export type SpreadRate = 'SLOW' | 'MODERATE' | 'FAST' | 'RAPID';
export type DispersalMechanism = 'FLIGHT' | 'CRAWLING' | 'WIND' | 'WATER' | 'HUMAN_ASSISTED' | 'VEHICLE';
export type VulnerabilityFactorType = 'ENVIRONMENTAL' | 'GENETIC' | 'CULTURAL' | 'NUTRITIONAL' | 'PHYSIOLOGICAL';
export type EnvironmentalTriggerType = 'TEMPERATURE' | 'HUMIDITY' | 'RAINFALL' | 'WIND' | 'LIGHT' | 'PHOTOPERIOD';
export type EnvironmentalImpactLevel = 'MINIMAL' | 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE';
export type EnvironmentalConsiderationType = 'BENEFICIAL_INSECTS' | 'WATER_QUALITY' | 'SOIL_HEALTH' | 'AIR_QUALITY';
export type SamplingMethod = 'VISUAL_COUNT' | 'SWEEP_NET' | 'PITFALL_TRAP' | 'STICKY_TRAP' | 'PHEROMONE_TRAP';
export type TrapType = 'PHEROMONE' | 'LIGHT' | 'STICKY' | 'PITFALL' | 'FUNNEL' | 'BAIT';
export type NotificationMethod = 'PUSH_NOTIFICATION' | 'SMS' | 'EMAIL' | 'PHONE_CALL' | 'DASHBOARD_ALERT';
export type OutbreakStatus = 'EMERGING' | 'ACTIVE' | 'PEAK' | 'DECLINING' | 'CONTROLLED' | 'ENDED';
export type AlertType = 'EMERGENCE' | 'MIGRATION' | 'OUTBREAK' | 'RESISTANCE' | 'BENEFICIAL_IMPACT';

export interface Hotspot {
  location: GeographicLocation;
  intensity: number; // 0-1
  radius: number; // meters
  pestDensity: number;
  riskFactors: string[];
}

export interface DamageProgression {
  currentStage: DamageStage;
  progressionRate: number; // percentage per day
  projectedPeak: Date;
  interventionWindow: number; // hours
}

export interface SeasonalVariation {
  spring: number; // 0-1
  summer: number; // 0-1
  autumn: number; // 0-1
  winter: number; // 0-1
}

export interface SeasonalPattern {
  peakSeason: string;
  lowSeason: string;
  variabilityIndex: number; // 0-1
  climateDependency: number; // 0-1
}

export interface LifecycleImpact {
  affectedStages: PestLifeStage[];
  developmentRate: number; // multiplier
  survivalRate: number; // 0-1
  reproductionRate: number; // multiplier
}

export interface SoilImpact {
  impactLevel: EnvironmentalImpactLevel;
  persistenceTime: number; // days
  affectedDepth: number; // cm
  soilOrganismImpact: string[];
}

export interface WaterImpact {
  impactLevel: EnvironmentalImpactLevel;
  leachingPotential: number; // 0-1
  runoffRisk: number; // 0-1
  aquaticToxicity: AquaticToxicity;
}

export interface AirImpact {
  impactLevel: EnvironmentalImpactLevel;
  volatility: number; // 0-1
  driftPotential: number; // 0-1
  atmosphericPersistence: number; // days
}

export interface PestActiveIngredient {
  name: string;
  concentration: number;
  modeOfAction: string;
  resistanceGroup: string;
  toxicityClass: ToxicityClass;
  preharvest_interval: number; // days
}

export interface PestApplicationSchedule {
  applicationNumber: number;
  timing: string;
  conditions: string[];
  rate: string;
  method: PestApplicationMethod;
  targetStage: PestLifeStage;
}

export interface IntegratedApproach {
  culturalMethods: string[];
  biologicalMethods: string[];
  chemicalMethods: string[];
  mechanicalMethods: string[];
  coordinationStrategy: string;
}

export interface WeatherCondition {
  parameter: string;
  optimalRange: [number, number];
  avoidConditions: string[];
  timing: string;
}

export interface ResistanceRisk {
  riskLevel: ResistanceRiskLevel;
  riskFactors: string[];
  historicalResistance: boolean;
  crossResistance: string[];
  monitoringRequired: boolean;
}

export interface RotationStrategy {
  rotationPeriod: number; // applications
  alternativeProducts: string[];
  modeOfActionRotation: string[];
  seasonalConsiderations: string[];
}

export interface MixingStrategy {
  tankMixPartners: string[];
  synergisticEffects: boolean;
  resistanceDelayBenefit: number; // 0-1
  applicationConsiderations: string[];
}

export interface RefugeRequirement {
  refugePercentage: number; // 0-100
  refugeType: RefugeType;
  spatialArrangement: SpatialArrangement;
  managementRequirements: string[];
}

export interface ResistanceMonitoringProtocol {
  monitoringFrequency: MonitoringFrequency;
  bioassayMethods: string[];
  resistanceIndicators: string[];
  reportingRequirements: string[];
}

export interface SamplingLocation {
  locationId: string;
  coordinates: GeographicCoordinate;
  habitatType: string;
  accessInstructions: string[];
  safetyConsiderations: string[];
}

export interface QualityControl {
  standardOperatingProcedures: string[];
  calibrationRequirements: string[];
  dataValidation: DataValidation;
  auditSchedule: AuditSchedule;
}

export interface TrapLocation {
  coordinates: GeographicCoordinate;
  habitat: string;
  microclimate: string;
  accessibility: string;
  safetyNotes: string[];
}

export interface Attractant {
  attractantType: AttractantType;
  activeCompound: string;
  concentration: number;
  replacementSchedule: number; // days
  effectiveness: number; // 0-1
}

export interface MaintenanceSchedule {
  inspectionFrequency: MonitoringFrequency;
  cleaningSchedule: number; // days
  replacementSchedule: number; // days
  calibrationRequirements: string[];
}

export interface ScoutingRoute {
  routeId: string;
  startPoint: GeographicCoordinate;
  waypoints: GeographicCoordinate[];
  endPoint: GeographicCoordinate;
  estimatedTime: number; // minutes
  safetyConsiderations: string[];
}

export interface DataCollection {
  dataPoints: DataPoint[];
  collectionMethods: string[];
  qualityAssurance: QualityAssurance;
  dataStorage: DataStorage;
}

export interface ReportingProtocol {
  reportingFrequency: MonitoringFrequency;
  reportFormat: ReportFormat;
  recipients: string[];
  escalationCriteria: string[];
}

export interface GeographicLocation {
  latitude: number;
  longitude: number;
  elevation?: number;
  region: string;
  subregion?: string;
}

export interface ControlMeasure {
  measureType: ControlMeasureType;
  description: string;
  implementationDate: Date;
  effectiveness: number; // 0-1
  cost: number;
  environmentalImpact: EnvironmentalImpactLevel;
}

export interface PressureZone {
  zoneId: string;
  riskLevel: PestRiskLevel;
  area: GeographicArea;
  dominantPests: string[];
  riskFactors: string[];
}

export interface RiskGradient {
  highRiskAreas: GeographicArea[];
  moderateRiskAreas: GeographicArea[];
  lowRiskAreas: GeographicArea[];
  gradientFactors: string[];
}

export interface MigrationCorridor {
  corridorId: string;
  startLocation: GeographicLocation;
  endLocation: GeographicLocation;
  width: number; // kilometers
  migrationPeriod: TimeWindow;
  facilitatingFactors: string[];
}

export interface HotspotAnalysis {
  analysisDate: Date;
  hotspots: Hotspot[];
  clusteringAlgorithm: string;
  statisticalSignificance: number; // 0-1
  temporalStability: number; // 0-1
}

export interface MigrationTiming {
  typicalStartDate: Date;
  peakMigrationDate: Date;
  typicalEndDate: Date;
  variabilityRange: number; // days
}

export interface MigrationTrigger {
  triggerType: MigrationTriggerType;
  threshold: number;
  currentValue: number;
  triggerProbability: number; // 0-1
}

export interface PopulationDynamics {
  generationsPerYear: number;
  peakPopulationTiming: Date[];
  populationGrowthRate: number;
  carryingCapacity: number;
  mortalityFactors: MortalityFactor[];
}

export interface HistoricalPestData {
  dataYears: number;
  averageEmergence: Date;
  emergenceVariability: number; // days
  peakPopulationData: PeakPopulationData[];
  trendAnalysis: TrendAnalysis;
}

// Additional Supporting Types
export type DamageStage = 'INITIAL' | 'DEVELOPING' | 'ESTABLISHED' | 'SEVERE' | 'IRREVERSIBLE';
export type ToxicityClass = 'I' | 'II' | 'III' | 'IV' | 'UNCLASSIFIED';
export type ResistanceRiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'VERY_HIGH';
export type RefugeType = 'STRUCTURED' | 'SEED_MIX' | 'BLOCK' | 'STRIP';
export type SpatialArrangement = 'ADJACENT' | 'INTERSPERSED' | 'SEPARATE_FIELD';
export type AttractantType = 'PHEROMONE' | 'KAIROMONE' | 'FOOD_BAIT' | 'VISUAL' | 'COMBINATION';
export type ControlMeasureType = 'CHEMICAL' | 'BIOLOGICAL' | 'CULTURAL' | 'MECHANICAL' | 'REGULATORY';
export type MigrationTriggerType = 'TEMPERATURE' | 'PHOTOPERIOD' | 'FOOD_AVAILABILITY' | 'POPULATION_PRESSURE';

export interface GeographicCoordinate {
  latitude: number;
  longitude: number;
  elevation?: number;
}

export interface GeographicArea {
  centerLatitude: number;
  centerLongitude: number;
  radiusKm: number;
  boundingBox?: BoundingBox;
}

export interface BoundingBox {
  northEast: GeographicCoordinate;
  southWest: GeographicCoordinate;
}

export interface DataPoint {
  parameter: string;
  value: number;
  unit: string;
  timestamp: Date;
  confidence: number; // 0-1
}

export interface QualityAssurance {
  validationRules: ValidationRule[];
  errorChecking: ErrorChecking;
  dataIntegrity: DataIntegrity;
}

export interface DataStorage {
  storageFormat: string;
  backupFrequency: number; // hours
  retentionPeriod: number; // days
  accessControls: string[];
}

export interface ReportFormat {
  formatType: ReportFormatType;
  templateId: string;
  customFields: CustomField[];
  visualizations: Visualization[];
}

export interface PeakPopulationData {
  year: number;
  peakDate: Date;
  peakDensity: number;
  durationDays: number;
}

export interface MortalityFactor {
  factorType: MortalityFactorType;
  factorName: string;
  impact: number; // 0-1
  seasonalVariation: SeasonalVariation;
}

export interface TrendAnalysis {
  trendDirection: TrendDirection;
  trendMagnitude: number;
  confidenceLevel: number; // 0-1
  projectedChange: number; // percentage
}

export interface DataValidation {
  validationRules: ValidationRule[];
  outlierDetection: OutlierDetection;
  consistencyChecks: ConsistencyCheck[];
}

export interface AuditSchedule {
  auditFrequency: MonitoringFrequency;
  auditScope: string[];
  auditCriteria: string[];
  reportingRequirements: string[];
}

export interface ValidationRule {
  ruleId: string;
  parameter: string;
  validRange: [number, number];
  validationMethod: string;
  errorAction: string;
}

export interface ErrorChecking {
  automaticChecks: string[];
  manualReview: string[];
  errorThresholds: ErrorThreshold[];
}

export interface DataIntegrity {
  checksumValidation: boolean;
  duplicateDetection: boolean;
  timestampValidation: boolean;
  sourceVerification: boolean;
}

export interface CustomField {
  fieldName: string;
  fieldType: string;
  required: boolean;
  defaultValue?: any;
}

export interface Visualization {
  chartType: ChartType;
  dataSource: string;
  parameters: string[];
  updateFrequency: number; // minutes
}

export interface OutlierDetection {
  method: OutlierDetectionMethod;
  threshold: number;
  action: OutlierAction;
}

export interface ConsistencyCheck {
  checkType: ConsistencyCheckType;
  parameters: string[];
  tolerance: number;
  action: string;
}

export interface ErrorThreshold {
  errorType: string;
  threshold: number;
  action: string;
  escalation: boolean;
}

export interface ReportingSchedule {
  frequency: MonitoringFrequency;
  recipients: string[];
  format: ReportFormatType;
  includeTrends: boolean;
}

export interface EscalationProcedure {
  triggerConditions: string[];
  escalationLevels: string[];
  contacts: string[];
  responseTimeHours: number;
}

export interface QualityImpact {
  gradeReduction: number; // percentage
  marketValueReduction: number; // percentage
  contaminationRisk: boolean;
  affectedQualityAttributes: string[];
}

export interface AquaticToxicity {
  toxicityLevel: EnvironmentalImpactLevel;
  affectedSpecies: string[];
  lc50Value?: number;
  bufferZoneMeters: number;
}

// Final Supporting Types
export type ReportFormatType = 'PDF' | 'EXCEL' | 'CSV' | 'JSON' | 'HTML';
export type MortalityFactorType = 'PREDATION' | 'PARASITISM' | 'DISEASE' | 'WEATHER' | 'STARVATION';
export type TrendDirection = 'INCREASING' | 'DECREASING' | 'STABLE' | 'CYCLICAL';
export type ChartType = 'LINE' | 'BAR' | 'PIE' | 'SCATTER' | 'HEATMAP' | 'MAP';
export type OutlierDetectionMethod = 'STATISTICAL' | 'MACHINE_LEARNING' | 'RULE_BASED';
export type OutlierAction = 'FLAG' | 'REMOVE' | 'INVESTIGATE' | 'CORRECT';
export type ConsistencyCheckType = 'TEMPORAL' | 'SPATIAL' | 'LOGICAL' | 'CROSS_REFERENCE';

export interface PestRiskAnalyzerConfig {
  assessmentIntervalMs: number;
  pestDetectionThreshold: number;
  riskCalculationMethod: 'WEIGHTED' | 'PROBABILISTIC' | 'FUZZY' | 'MACHINE_LEARNING';
  enableRealTimeMonitoring: boolean;
  enableRegionalAnalysis: boolean;
  confidenceThreshold: number;
  alertSensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
  treatmentRecommendationLevel: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';
  historicalDataYears: number;
}

export const defaultPestRiskAnalyzerConfig: PestRiskAnalyzerConfig = {
  assessmentIntervalMs: 3600000, // 1 hour
  pestDetectionThreshold: 0.7,
  riskCalculationMethod: 'MACHINE_LEARNING',
  enableRealTimeMonitoring: true,
  enableRegionalAnalysis: true,
  confidenceThreshold: 0.75,
  alertSensitivity: 'MEDIUM',
  treatmentRecommendationLevel: 'ADVANCED',
  historicalDataYears: 10
};

/**
 * INCOMPLETE MODULE (Phase 1 audit):
 * Service class implementation is not yet present in this file;
 * this interface preserves the contract expected by IntegratedPestDiseaseDetectorImpl.
 */
export interface PestRiskAnalyzer {
  analyzePestRisks(farmContext: FarmContext): Promise<PestRiskAssessment>;
}