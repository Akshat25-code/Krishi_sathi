/**
 * Integrated Pest and Disease Detection Service for Smart Farming Intelligence
 * 
 * This service combines advanced pest risk analysis with disease detection to provide
 * comprehensive crop protection intelligence, early warning systems, and integrated
 * management recommendations for farmers.
 */

import { EventEmitter } from 'events';
import { FarmContext, CropData } from '../types/intelligence';
import { MLInfrastructureManager, MLPredictionRequest } from '../ml/MLInfrastructure';
import { CropDiseasePredictor, DiseaseRiskAssessment } from './DiseaseRiskDetector';
import { PestRiskAnalyzer, PestRiskAssessment } from './PestRiskAnalyzer';

// ============================================================================
// INTEGRATED PEST AND DISEASE DETECTION INTERFACES
// ============================================================================

export interface IntegratedRiskAssessment {
  farmId: string;
  assessmentDate: Date;
  overallRiskScore: number; // 0-1
  riskLevel: IntegratedRiskLevel;
  diseaseAssessment: DiseaseRiskAssessment;
  pestAssessment: PestRiskAssessment;
  crossInteractions: CrossInteraction[];
  prioritizedThreats: PrioritizedThreat[];
  integratedRecommendations: IntegratedRecommendation[];
  resourceOptimization: ResourceOptimization;
  monitoringStrategy: IntegratedMonitoringStrategy;
  earlyWarningAlerts: EarlyWarningAlert[];
  confidence: number;
  validUntil: Date;
}

export interface CrossInteraction {
  interactionId: string;
  interactionType: InteractionType;
  primaryThreat: ThreatIdentifier;
  secondaryThreat: ThreatIdentifier;
  interactionEffect: InteractionEffect;
  synergisticRisk: number; // 0-1
  managementComplexity: ManagementComplexity;
  recommendedApproach: string;
}

export interface PrioritizedThreat {
  threatId: string;
  threatType: ThreatType;
  threatName: string;
  priorityScore: number; // 0-1
  urgencyLevel: UrgencyLevel;
  economicImpact: number;
  yieldLossRisk: number; // percentage
  treatmentWindow: number; // hours
  actionRequired: string[];
  dependencies: string[];
}

export interface IntegratedRecommendation {
  recommendationId: string;
  recommendationType: IntegratedRecommendationType;
  priority: ActionPriority;
  description: string;
  targetThreats: string[];
  implementationPlan: IntegratedImplementationPlan;
  resourceRequirements: IntegratedResourceRequirement[];
  costBenefitAnalysis: IntegratedCostBenefit;
  riskMitigation: RiskMitigation;
  sustainabilityImpact: SustainabilityImpact;
  expectedOutcome: ExpectedOutcome;
}

export interface ResourceOptimization {
  optimizationId: string;
  optimizationStrategy: OptimizationStrategy;
  sharedResources: SharedResource[];
  costSavings: CostSavings;
  efficiencyGains: EfficiencyGain[];
  timingOptimization: TimingOptimization;
  applicationSynergies: ApplicationSynergy[];
}

export interface IntegratedMonitoringStrategy {
  strategyId: string;
  monitoringApproach: MonitoringApproach;
  unifiedProtocols: UnifiedProtocol[];
  dataIntegration: DataIntegration;
  alertCoordination: AlertCoordination;
  reportingFramework: ReportingFramework;
  qualityAssurance: QualityAssurance;
}

export interface EarlyWarningAlert {
  alertId: string;
  alertType: AlertType;
  severity: AlertSeverity;
  threatCombination: ThreatCombination;
  timeframe: TimeWindow;
  affectedAreas: AffectedArea[];
  recommendedActions: string[];
  escalationProcedure: EscalationProcedure;
  confidence: number; // 0-1
}

// Supporting Types and Enums
export type IntegratedRiskLevel = 'MINIMAL' | 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'CRITICAL';
export type InteractionType = 'SYNERGISTIC' | 'ANTAGONISTIC' | 'ADDITIVE' | 'INDEPENDENT' | 'COMPLEX';
export type ThreatType = 'DISEASE' | 'PEST' | 'COMBINED' | 'SECONDARY';
export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'IMMEDIATE';
export type IntegratedRecommendationType = 'PREVENTIVE' | 'CURATIVE' | 'INTEGRATED_MANAGEMENT' | 'EMERGENCY_RESPONSE';
export type ActionPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type OptimizationStrategy = 'COST_MINIMIZATION' | 'EFFICACY_MAXIMIZATION' | 'SUSTAINABILITY_FOCUS' | 'BALANCED';
export type MonitoringApproach = 'UNIFIED' | 'PARALLEL' | 'SEQUENTIAL' | 'ADAPTIVE';
export type AlertType = 'SINGLE_THREAT' | 'MULTIPLE_THREATS' | 'INTERACTION_ALERT' | 'SYSTEM_ALERT';
export type AlertSeverity = 'INFO' | 'WARNING' | 'ALERT' | 'CRITICAL' | 'EMERGENCY';

// Detailed Interface Definitions
export interface ThreatIdentifier {
  threatType: ThreatType;
  threatName: string;
  threatId: string;
  severity: string;
  confidence: number; // 0-1
}

export interface InteractionEffect {
  effectType: EffectType;
  magnitude: number; // 0-1
  direction: EffectDirection;
  mechanismDescription: string;
  evidenceLevel: EvidenceLevel;
  temporalPattern: TemporalPattern;
}

export interface ManagementComplexity {
  complexityLevel: ComplexityLevel;
  challengingFactors: string[];
  requiredExpertise: ExpertiseLevel[];
  coordinationNeeds: CoordinationNeed[];
  resourceIntensity: ResourceIntensity;
}

export interface IntegratedImplementationPlan {
  planId: string;
  phaseStructure: ImplementationPhase[];
  timeline: Timeline;
  resourceSchedule: ResourceSchedule;
  qualityCheckpoints: QualityCheckpoint[];
  contingencyPlans: ContingencyPlan[];
  successMetrics: SuccessMetric[];
}

export interface IntegratedResourceRequirement {
  resourceType: ResourceType;
  resourceName: string;
  quantity: number;
  unit: string;
  availability: Availability;
  cost: number;
  alternatives: Alternative[];
  sharedUsage: SharedUsage;
}

export interface IntegratedCostBenefit {
  totalCost: number;
  directBenefits: DirectBenefit[];
  indirectBenefits: IndirectBenefit[];
  netBenefit: number;
  roi: number;
  paybackPeriod: number; // days
  riskAdjustedReturn: number;
  sensitivityAnalysis: SensitivityAnalysis;
}

export interface RiskMitigation {
  mitigationStrategy: MitigationStrategy;
  riskReduction: number; // percentage
  residualRisk: number; // 0-1
  mitigationMeasures: MitigationMeasure[];
  monitoringRequirements: string[];
  contingencyTriggers: ContingencyTrigger[];
}

export interface SustainabilityImpact {
  environmentalImpact: EnvironmentalImpact;
  socialImpact: SocialImpact;
  economicSustainability: EconomicSustainability;
  sustainabilityScore: number; // 0-1
  certificationCompliance: CertificationCompliance[];
}

export interface ExpectedOutcome {
  primaryOutcomes: PrimaryOutcome[];
  secondaryOutcomes: SecondaryOutcome[];
  timeToResults: number; // days
  successProbability: number; // 0-1
  variabilityRange: VariabilityRange;
  monitoringIndicators: MonitoringIndicator[];
}

export interface SharedResource {
  resourceId: string;
  resourceType: ResourceType;
  sharedApplications: SharedApplication[];
  costAllocation: CostAllocation;
  efficiencyGain: number; // percentage
  coordinationRequirements: string[];
}

export interface CostSavings {
  totalSavings: number;
  savingsBreakdown: SavingsBreakdown[];
  savingsPercentage: number;
  savingsSource: SavingsSource[];
  realizationTimeframe: number; // days
}

export interface EfficiencyGain {
  gainType: EfficiencyGainType;
  gainMagnitude: number; // percentage
  gainSource: string;
  measurementMethod: string;
  sustainabilityFactor: number; // 0-1
}

export interface TimingOptimization {
  optimizationId: string;
  synchronizedActivities: SynchronizedActivity[];
  timeWindows: OptimalTimeWindow[];
  sequencingStrategy: SequencingStrategy;
  weatherDependencies: WeatherDependency[];
}

export interface ApplicationSynergy {
  synergyId: string;
  combinedApplications: CombinedApplication[];
  synergyBenefit: SynergyBenefit;
  implementationRequirements: string[];
  riskConsiderations: string[];
}

export interface UnifiedProtocol {
  protocolId: string;
  protocolName: string;
  integratedProcedures: IntegratedProcedure[];
  dataCollection: UnifiedDataCollection;
  qualityStandards: QualityStandard[];
  trainingRequirements: TrainingRequirement[];
}

export interface DataIntegration {
  integrationStrategy: IntegrationStrategy;
  dataFlows: DataFlow[];
  dataStandardization: DataStandardization;
  realTimeProcessing: RealTimeProcessing;
  dataQuality: DataQualityFramework;
}

export interface AlertCoordination {
  coordinationProtocol: CoordinationProtocol;
  alertPrioritization: AlertPrioritization;
  responseCoordination: ResponseCoordination;
  communicationMatrix: CommunicationMatrix;
  escalationPathways: EscalationPathway[];
}

export interface ReportingFramework {
  frameworkId: string;
  reportTypes: IntegratedReportType[];
  reportingSchedule: IntegratedReportingSchedule;
  stakeholderMatrix: StakeholderMatrix;
  deliveryMethods: DeliveryMethod[];
}

export interface ThreatCombination {
  combinationId: string;
  primaryThreats: ThreatIdentifier[];
  interactionType: InteractionType;
  combinedSeverity: string;
  emergentRisks: EmergentRisk[];
}

export interface AffectedArea {
  areaId: string;
  geographicBounds: GeographicBounds;
  cropTypes: string[];
  riskLevel: IntegratedRiskLevel;
  populationAtRisk: number;
  economicValue: number;
}

// Additional Supporting Types
export type EffectType = 'MULTIPLICATIVE' | 'ADDITIVE' | 'INHIBITORY' | 'CATALYTIC' | 'NEUTRAL';
export type EffectDirection = 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' | 'VARIABLE';
export type EvidenceLevel = 'THEORETICAL' | 'LABORATORY' | 'FIELD_TRIAL' | 'COMMERCIAL' | 'ESTABLISHED';
export type ComplexityLevel = 'SIMPLE' | 'MODERATE' | 'COMPLEX' | 'HIGHLY_COMPLEX';
export type ResourceType = 'LABOR' | 'EQUIPMENT' | 'MATERIALS' | 'EXPERTISE' | 'TIME' | 'FINANCIAL';
export type ResourceIntensity = 'LOW' | 'MODERATE' | 'HIGH' | 'VERY_HIGH';
export type MitigationStrategy = 'AVOIDANCE' | 'REDUCTION' | 'TRANSFER' | 'ACCEPTANCE' | 'MONITORING';
export type EfficiencyGainType = 'TIME' | 'COST' | 'RESOURCE' | 'QUALITY' | 'ENVIRONMENTAL';
export type IntegratedReportType = 'SUMMARY' | 'DETAILED' | 'ALERT' | 'TREND' | 'FORECAST';

export interface TemporalPattern {
  patternType: TemporalPatternType;
  duration: number; // hours
  peakTime: Date;
  variability: number; // 0-1
}

export interface ExpertiseLevel {
  expertiseArea: string;
  requiredLevel: ExpertiseLevelType;
  trainingAvailable: boolean;
  certificationRequired: boolean;
}

export interface CoordinationNeed {
  coordinationType: CoordinationType;
  stakeholders: string[];
  communicationFrequency: CommunicationFrequency;
  decisionAuthority: string;
}

export interface ImplementationPhase {
  phaseNumber: number;
  phaseName: string;
  duration: number; // hours
  activities: PhaseActivity[];
  dependencies: string[];
  deliverables: string[];
}

export interface Timeline {
  startDate: Date;
  endDate: Date;
  milestones: Milestone[];
  criticalPath: CriticalPathItem[];
  bufferTime: number; // hours
}

export interface ResourceSchedule {
  scheduleId: string;
  resourceAllocations: ResourceAllocation[];
  peakUsagePeriods: PeakUsagePeriod[];
  bottlenecks: Bottleneck[];
}

export interface QualityCheckpoint {
  checkpointId: string;
  checkpointName: string;
  criteria: QualityCriteria[];
  inspectionMethod: string;
  passThreshold: number;
}

export interface ContingencyPlan {
  planId: string;
  triggerConditions: string[];
  alternativeActions: AlternativeAction[];
  resourceReallocation: ResourceReallocation;
  communicationPlan: CommunicationPlan;
}

export interface SuccessMetric {
  metricName: string;
  targetValue: number;
  measurementMethod: string;
  reportingFrequency: ReportingFrequency;
  threshold: SuccessThreshold;
}

export interface Availability {
  availabilityStatus: AvailabilityStatus;
  leadTime: number; // hours
  seasonalVariation: SeasonalAvailability;
  supplierReliability: number; // 0-1
}

export interface Alternative {
  alternativeId: string;
  alternativeName: string;
  effectiveness: number; // 0-1
  cost: number;
  availability: Availability;
}

export interface SharedUsage {
  usageType: SharedUsageType;
  allocationPercentage: number;
  usageSchedule: UsageSchedule;
  coordinationRequirements: string[];
}

export interface DirectBenefit {
  benefitType: BenefitType;
  benefitValue: number;
  realizationTime: number; // days
  certaintyLevel: number; // 0-1
}

export interface IndirectBenefit {
  benefitType: BenefitType;
  benefitValue: number;
  realizationTime: number; // days
  certaintyLevel: number; // 0-1
  dependentFactors: string[];
}

export interface SensitivityAnalysis {
  keyVariables: SensitivityVariable[];
  scenarioAnalysis: ScenarioAnalysis[];
  riskFactors: RiskFactor[];
  confidenceInterval: ConfidenceInterval;
}

export interface MitigationMeasure {
  measureId: string;
  measureType: MitigationMeasureType;
  implementation: MeasureImplementation;
  effectiveness: number; // 0-1
  cost: number;
}

export interface ContingencyTrigger {
  triggerCondition: string;
  threshold: number;
  monitoringFrequency: MonitoringFrequency;
  responseTime: number; // hours
}

export interface EnvironmentalImpactCategoryItem {
  category: EnvironmentalImpactCategory;
  impactLevel: string;
  description: string;
  mitigationMeasures: string[];
}

export interface EnvironmentalImpact {
  impactCategories: EnvironmentalImpactCategoryItem[];
  overallImpactScore: number; // 0-1
  mitigationMeasures: EnvironmentalMitigation[];
  complianceStatus: ComplianceStatus;
}

export interface SocialImpactAreaItem {
  area: SocialImpactArea;
  impactLevel: string;
  description: string;
  beneficiaries: string[];
}

export interface SocialImpact {
  impactAreas: SocialImpactAreaItem[];
  stakeholderEffects: StakeholderEffect[];
  communityBenefits: CommunityBenefit[];
  socialRiskMitigation: SocialRiskMitigation[];
}

export interface EconomicSustainability {
  profitabilityProjection: ProfitabilityProjection;
  marketStability: MarketStability;
  longTermViability: LongTermViability;
  economicResilience: EconomicResilience;
}

export interface CertificationCompliance {
  certificationType: CertificationType;
  complianceLevel: ComplianceLevel;
  requirements: ComplianceRequirement[];
  auditSchedule: AuditSchedule;
}

export interface PrimaryOutcome {
  outcomeType: OutcomeType;
  expectedValue: number;
  unit: string;
  confidence: number; // 0-1
  variability: number; // 0-1
}

export interface SecondaryOutcome {
  outcomeType: OutcomeType;
  expectedValue: number;
  unit: string;
  confidence: number; // 0-1
  dependentFactors: string[];
}

export interface VariabilityRange {
  lowerBound: number;
  upperBound: number;
  mostLikely: number;
  distributionType: DistributionType;
}

export interface MonitoringIndicator {
  indicatorName: string;
  measurementMethod: string;
  frequency: MonitoringFrequency;
  threshold: IndicatorThreshold;
  trendAnalysis: boolean;
}

// Final Supporting Types and Enums
export type TemporalPatternType = 'IMMEDIATE' | 'SHORT_TERM' | 'MEDIUM_TERM' | 'LONG_TERM' | 'CYCLICAL';
export type ExpertiseLevelType = 'BASIC' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
export type CoordinationType = 'OPERATIONAL' | 'TACTICAL' | 'STRATEGIC' | 'EMERGENCY';
export type CommunicationFrequency = 'CONTINUOUS' | 'HOURLY' | 'DAILY' | 'WEEKLY' | 'AS_NEEDED';
export type AvailabilityStatus = 'AVAILABLE' | 'LIMITED' | 'SEASONAL' | 'UNAVAILABLE';
export type SharedUsageType = 'SEQUENTIAL' | 'SIMULTANEOUS' | 'ALTERNATING' | 'COORDINATED';
export type BenefitType = 'YIELD_INCREASE' | 'COST_REDUCTION' | 'QUALITY_IMPROVEMENT' | 'RISK_REDUCTION';
export type MitigationMeasureType = 'PREVENTIVE' | 'CORRECTIVE' | 'DETECTIVE' | 'COMPENSATING';
export type EnvironmentalImpactCategory = 'AIR_QUALITY' | 'WATER_QUALITY' | 'SOIL_HEALTH' | 'BIODIVERSITY';
export type SocialImpactArea = 'COMMUNITY_HEALTH' | 'EMPLOYMENT' | 'EDUCATION' | 'CULTURAL_PRESERVATION';
export type CertificationType = 'ORGANIC' | 'SUSTAINABLE' | 'FAIR_TRADE' | 'CARBON_NEUTRAL';
export type ComplianceLevel = 'FULL' | 'PARTIAL' | 'NON_COMPLIANT' | 'PENDING';
export type OutcomeType = 'YIELD' | 'QUALITY' | 'COST' | 'ENVIRONMENTAL' | 'SOCIAL';
export type DistributionType = 'NORMAL' | 'UNIFORM' | 'TRIANGULAR' | 'BETA' | 'EXPONENTIAL';
export type MonitoringFrequency = 'CONTINUOUS' | 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type ReportingFrequency = 'CONTINUOUS' | 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'AS_NEEDED';

export interface QualityStandard {
  standardId: string;
  standardName: string;
  criteria: string;
  minimumThreshold: number;
}

export interface AuditSchedule {
  auditFrequency: MonitoringFrequency;
  auditScope: string[];
  auditCriteria: string[];
  reportingRequirements: string[];
}

export interface QualityAssurance {
  qaFrameworkId: string;
  qualityStandards: QualityStandard[];
  auditSchedule: AuditSchedule;
  continuousImprovement: {
    improvementId: string;
    feedbackMechanisms: string[];
    performanceMetrics: string[];
    improvementActions: string[];
  };
}

export interface TimeWindow {
  startTime: Date;
  endTime: Date;
  uncertaintyRange: number;
}

export interface EscalationProcedure {
  triggerConditions: string[];
  escalationLevels: string[];
  contactInformation: string[];
  emergencyProtocols: string[];
}

export interface SharedApplication {
  applicationId: string;
  applicationType: string;
  targetThreats: string[];
  scheduledDate: Date;
  sharedPercentage: number;
}

export interface CostAllocation {
  totalCost: number;
  diseaseAllocation: number;
  pestAllocation: number;
  sharedOverhead: number;
}

export interface SavingsBreakdown {
  category: string;
  amount: number;
  percentage: number;
  description: string;
}

export interface SavingsSource {
  sourceName: string;
  savingsAmount: number;
  realizationMethod: string;
}

export interface OptimalTimeWindow {
  startDate: Date;
  endDate: Date;
  optimalConditions: string[];
  suitabilityScore: number;
}

export interface SynchronizedActivity {
  activityId: string;
  activityName: string;
  targetThreats: string[];
  scheduledWindow: OptimalTimeWindow;
  priority: ActionPriority;
}

export interface SequencingStrategy {
  strategyId: string;
  sequenceType: string;
  sequenceRules: string[];
  dependencies: string[];
}

export interface WeatherDependency {
  parameter: string;
  requiredCondition: string;
  acceptableRange: [number, number];
  impactLevel: string;
}

export interface CombinedApplication {
  applicationId: string;
  products: string[];
  compatibilityScore: number;
  applicationMethod: string;
}

export interface SynergyBenefit {
  benefitType: BenefitType;
  expectedGain: number;
  efficacyBoost: number;
  costReduction: number;
}

export interface IntegratedProcedure {
  procedureId: string;
  procedureName: string;
  steps: string[];
  targetThreats: string[];
  safetyRequirements: string[];
}

export interface UnifiedDataCollection {
  collectionId: string;
  parameters: string[];
  frequency: MonitoringFrequency;
  methods: string[];
}

export interface TrainingRequirement {
  requirementId: string;
  topic: string;
  targetAudience: string[];
  durationHours: number;
  certificationRequired: boolean;
}

export interface IntegrationStrategy {
  strategyId: string;
  integrationMethod: string;
  dataFlowDirection: string;
  synchronizationFrequency: string;
}

export interface DataFlow {
  flowId: string;
  source: string;
  destination: string;
  dataTypes: string[];
  frequency: CommunicationFrequency;
}

export interface DataStandardization {
  standardId: string;
  dataFormats: string[];
  qualityStandards: QualityStandard[];
  validationRules: string[];
}

export interface RealTimeProcessing {
  processingId: string;
  processingEngine: string;
  latencyRequirement: number;
  throughputRequirement: number;
  scalabilityOptions: string[];
}

export interface DataQualityFramework {
  qualityFrameworkId: string;
  qualityDimensions: string[];
  qualityMetrics: string[];
  qualityThresholds: number[];
}

export interface CoordinationProtocol {
  protocolId: string;
  coordinationMethod: string;
  communicationChannels: string[];
  responseTimeRequirements: number;
}

export interface AlertPrioritization {
  prioritizationId: string;
  prioritizationCriteria: string[];
  prioritizationAlgorithm: string;
  escalationRules: string[];
}

export interface ResponseCoordination {
  coordinationId: string;
  responseTeams: string[];
  responseProtocols: string[];
  resourceAllocation: string[];
}

export interface CommunicationMatrix {
  matrixId: string;
  stakeholders: string[];
  communicationChannels: string[];
  escalationPaths: string[];
}

export interface EscalationPathway {
  pathwayId: string;
  severityTrigger: AlertSeverity;
  escalationSteps: string[];
  contacts: string[];
  responseTimeMinutes: number;
}

export interface IntegratedReportingSchedule {
  scheduleId: string;
  regularReports: string[];
  adhocReports: string[];
  emergencyReports: string[];
}

export interface StakeholderMatrix {
  matrixId: string;
  stakeholders: string[];
  reportingRequirements: string[];
  deliveryPreferences: string[];
}

export interface DeliveryMethod {
  methodId: string;
  channel: string;
  format: string;
  recipients: string[];
}

export interface EmergentRisk {
  riskId: string;
  riskName: string;
  triggerInteraction: InteractionType;
  probability: number;
  severity: IntegratedRiskLevel;
  mitigationOptions: string[];
}

export interface GeographicBounds {
  northEast: { latitude: number; longitude: number };
  southWest: { latitude: number; longitude: number };
}

export interface PhaseActivity {
  activityId: string;
  activityName: string;
  duration: number;
  resources: string[];
  deliverables: string[];
}

export interface Milestone {
  milestoneId: string;
  milestoneName: string;
  targetDate: Date;
  dependencies: string[];
}

export interface CriticalPathItem {
  itemId: string;
  itemName: string;
  duration: number;
  dependencies: string[];
}

export interface ResourceAllocation {
  allocationId: string;
  resourceType: ResourceType;
  resourceName: string;
  allocatedQuantity: number;
  allocationPeriod: { startTime: Date; endTime: Date };
  utilizationRate: number;
}

export interface PeakUsagePeriod {
  periodId: string;
  startTime: Date;
  endTime: Date;
  resourceType: ResourceType;
  peakDemand: number;
}

export interface Bottleneck {
  bottleneckId: string;
  resourceType: ResourceType;
  description: string;
  impact: string;
  mitigation: string;
}

export interface QualityCriteria {
  criteriaId: string;
  criteriaName: string;
  targetValue: number;
  measurementMethod: string;
  acceptanceThreshold: number;
}

export interface AlternativeAction {
  actionId: string;
  actionName: string;
  priority: ActionPriority;
  resources: string[];
  timeline: number;
}

export interface ResourceReallocation {
  reallocationId: string;
  fromResource: string;
  toResource: string;
  quantity: number;
  justification: string;
}

export interface CommunicationPlan {
  planId: string;
  stakeholders: string[];
  communicationMethod: string;
  updateFrequency: string;
}

export interface SuccessThreshold {
  thresholdId: string;
  minimumValue: number;
  targetValue: number;
  excellentValue: number;
}

export interface SeasonalAvailability {
  spring: number;
  summer: number;
  autumn: number;
  winter: number;
}

export interface UsageSchedule {
  scheduleId: string;
  timeSlots: Array<{
    slotId: string;
    startTime: Date;
    endTime: Date;
    allocatedQuantity: number;
    priority: ActionPriority;
  }>;
  conflictResolution: string;
}

export interface SensitivityVariable {
  variableName: string;
  baseValue: number;
  sensitivityRange: [number, number];
  impactOnROI: number;
}

export interface ScenarioAnalysis {
  scenarioName: string;
  probability: number;
  expectedROI: number;
  keyAssumptions: string[];
}

export interface RiskFactor {
  factorName: string;
  probability: number;
  impact: string;
  mitigation: string;
}

export interface ConfidenceInterval {
  lowerBound: number;
  upperBound: number;
  confidenceLevel: number;
}

export interface MeasureImplementation {
  implementationId: string;
  implementationSteps: string[];
  timeline: number;
  resources: string[];
  qualityAssurance: string[];
}

export interface EnvironmentalMitigation {
  measureId: string;
  measureType: string;
  effectiveness: number;
  implementation: string;
}

export interface ComplianceStatus {
  status: string;
  certifications: string[];
  auditDate: Date;
  nextAuditDate: Date;
}

export interface StakeholderEffect {
  stakeholder: string;
  effectType: string;
  description: string;
  magnitude: number;
}

export interface CommunityBenefit {
  benefitType: string;
  beneficiaries: string;
  quantification: string;
  timeframe: number;
}

export interface SocialRiskMitigation {
  riskType: string;
  mitigationMeasure: string;
  effectiveness: number;
}

export interface ProfitabilityProjection {
  shortTerm: number;
  mediumTerm: number;
  longTerm: number;
  assumptions: string[];
}

export interface MarketStability {
  stabilityIndex: number;
  volatilityFactors: string[];
  riskMitigation: string;
}

export interface LongTermViability {
  viabilityScore: number;
  sustainabilityFactors: string[];
  threats: string[];
}

export interface EconomicResilience {
  resilienceScore: number;
  adaptabilityFactors: string[];
  recoveryCapacity: string;
}

export interface ComplianceRequirement {
  requirementId: string;
  requirementName: string;
  complianceStatus: string;
  evidence: string;
}

export interface IndicatorThreshold {
  thresholdId: string;
  warningLevel: number;
  alertLevel: number;
  criticalLevel: number;
}

export interface IntegratedPestDiseaseDetectorConfig {
  assessmentIntervalMs: number;
  integratedRiskThreshold: number;
  crossInteractionAnalysis: boolean;
  resourceOptimizationEnabled: boolean;
  realTimeIntegration: boolean;
  alertCoordinationEnabled: boolean;
  confidenceThreshold: number;
  sustainabilityWeighting: number; // 0-1
}

export const defaultIntegratedPestDiseaseDetectorConfig: IntegratedPestDiseaseDetectorConfig = {
  assessmentIntervalMs: 1800000, // 30 minutes
  integratedRiskThreshold: 0.6,
  crossInteractionAnalysis: true,
  resourceOptimizationEnabled: true,
  realTimeIntegration: true,
  alertCoordinationEnabled: true,
  confidenceThreshold: 0.75,
  sustainabilityWeighting: 0.3
};

/**
 * NOTE (Phase 1 audit):
 * Lines 529-1096 previously contained a truncated duplicate `IntegratedPestDiseaseDetector`
 * class definition cut off mid-string at line 1096. The complete runtime class lives in
 * `./IntegratedPestDiseaseDetectorImpl.ts`. Exported here as a type alias to prevent
 * circular runtime initialization while preserving the `IntegratedPestDiseaseDetector` symbol.
 */
export type { IntegratedPestDiseaseDetectorImpl as IntegratedPestDiseaseDetector } from './IntegratedPestDiseaseDetectorImpl';