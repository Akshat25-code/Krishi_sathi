/**
 * Weather Risk Analyzer Service for Smart Farming Intelligence
 * 
 * This service implements advanced weather risk detection and analysis algorithms
 * to provide farmers with 48-72 hour advance warnings for weather threats,
 * crop-specific impact assessments, and protective action recommendations.
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import {
  FarmContext,
  CropData,
  ImmediateThreat,
  PreventiveAction,
  MonitoringRecommendation,
  EngineExecutionStatus,
  ExplainabilityMetadata
} from '../types/intelligence';
import { MLInfrastructureManager } from '../ml/MLInfrastructure';

// ============================================================================
// WEATHER RISK ANALYSIS INTERFACES
// ============================================================================

export interface WeatherRiskAssessment {
  farmId: string;
  assessmentDate: Date;
  forecastPeriod: ForecastPeriod;
  weatherThreats: WeatherThreat[];
  cropImpactAnalysis: CropWeatherImpact[];
  overallRiskScore: number; // 0-1
  riskLevel: WeatherRiskLevel;
  protectiveActions: ProtectiveAction[];
  emergencyProcedures: EmergencyProcedure[];
  monitoringRecommendations: WeatherMonitoringPlan;
  confidence: number;
  validUntil: Date;
}

export interface WeatherThreat {
  threatId: string;
  threatType: WeatherThreatType;
  severity: WeatherSeverity;
  probability: number; // 0-1
  timeWindow: TimeWindow;
  peakIntensity: Date;
  duration: number; // hours
  affectedArea: GeographicArea;
  weatherParameters: WeatherParameter[];
  impactRadius: number; // kilometers
  urgencyLevel: UrgencyLevel;
  historicalComparison: HistoricalWeatherComparison;
}

export interface CropWeatherImpact {
  cropId: string;
  cropType: string;
  currentGrowthStage: string;
  vulnerabilityScore: number; // 0-1
  expectedDamage: DamageAssessment;
  criticalThresholds: CriticalThreshold[];
  protectionOptions: CropProtectionOption[];
  recoveryPotential: RecoveryAssessment;
  economicImpact: EconomicImpact;
}

export interface ProtectiveAction {
  actionId: string;
  actionType: ProtectiveActionType;
  priority: ActionPriority;
  description: string;
  targetThreats: string[];
  implementationSteps: ActionStep[];
  timeToImplement: number; // hours
  costEstimate: number;
  effectivenessRating: number; // 0-1
  requiredResources: string[];
  safetyConsiderations: string[];
  expectedBenefit: string;
}

export interface EmergencyProcedure {
  procedureId: string;
  triggerConditions: string[];
  urgencyLevel: UrgencyLevel;
  immediateActions: ImmediateAction[];
  evacuationPlan?: EvacuationPlan;
  emergencyContacts: EmergencyContact[];
  resourceRequirements: EmergencyResource[];
  communicationProtocol: CommunicationProtocol;
}

export interface WeatherMonitoringPlan {
  planId: string;
  monitoringFrequency: MonitoringFrequency;
  keyParameters: WeatherParameter[];
  alertThresholds: WeatherAlertThreshold[];
  dataSourcePriority: DataSourcePriority[];
  reportingSchedule: ReportingSchedule;
  escalationProcedure: EscalationProcedure;
}

// Supporting Types and Enums
export type WeatherThreatType = 
  | 'DROUGHT'
  | 'FLOOD'
  | 'HAIL'
  | 'FROST'
  | 'HEAT_WAVE'
  | 'STRONG_WINDS'
  | 'TORNADO'
  | 'LIGHTNING'
  | 'HEAVY_RAIN'
  | 'SNOW'
  | 'ICE_STORM';

export type WeatherSeverity = 'MINOR' | 'MODERATE' | 'SEVERE' | 'EXTREME' | 'CATASTROPHIC';
export type WeatherRiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'EXTREME';
export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'IMMEDIATE';
export type ProtectiveActionType = 'PREVENTIVE' | 'PROTECTIVE' | 'EMERGENCY' | 'RECOVERY';
export type ActionPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type MonitoringFrequency = 'CONTINUOUS' | 'HOURLY' | 'EVERY_3_HOURS' | 'EVERY_6_HOURS' | 'DAILY';

// Detailed Interface Definitions
export interface ForecastPeriod {
  startTime: Date;
  endTime: Date;
  forecastHorizon: number; // hours
  updateFrequency: number; // minutes
  dataQuality: DataQuality;
}

export interface TimeWindow {
  startTime: Date;
  endTime: Date;
  peakTime?: Date;
  uncertaintyRange: number; // hours
}

export interface GeographicArea {
  centerLatitude: number;
  centerLongitude: number;
  radiusKm: number;
  affectedRegions: string[];
  elevationRange: [number, number];
}

export interface WeatherParameter {
  parameterName: string;
  currentValue: number;
  forecastValue: number;
  unit: string;
  confidence: number; // 0-1
  trend: WeatherTrend;
  criticalThreshold?: number;
}

export interface HistoricalWeatherComparison {
  similarEvents: HistoricalEvent[];
  frequencyAnalysis: FrequencyAnalysis;
  intensityComparison: IntensityComparison;
  seasonalContext: SeasonalContext;
}

export interface DamageAssessment {
  damageType: DamageType[];
  severityLevel: WeatherSeverity;
  affectedPercentage: number; // 0-100
  yieldLossEstimate: number; // percentage
  qualityImpact: QualityImpact;
  recoveryTimeEstimate: number; // days
}

export interface CriticalThreshold {
  parameterName: string;
  thresholdValue: number;
  unit: string;
  exceedanceProbability: number; // 0-1
  impactDescription: string;
  protectionRequired: boolean;
}

export interface CropProtectionOption {
  optionId: string;
  protectionMethod: ProtectionMethod;
  effectiveness: number; // 0-1
  implementationTime: number; // hours
  cost: number;
  applicableThreats: WeatherThreatType[];
  requirements: string[];
}

export interface RecoveryAssessment {
  recoveryProbability: number; // 0-1
  recoveryTimeframe: number; // days
  recoveryActions: RecoveryAction[];
  supportRequired: string[];
  alternativeOptions: string[];
}

export interface EconomicImpact {
  directLoss: number;
  indirectLoss: number;
  insuranceCoverage: number;
  netLoss: number;
  impactOnCashFlow: CashFlowImpact;
}

export interface ActionStep {
  stepNumber: number;
  description: string;
  estimatedTime: number; // minutes
  requiredResources: string[];
  safetyNotes: string[];
  qualityChecks: string[];
  dependencies: string[];
}

export interface ImmediateAction {
  actionDescription: string;
  timeframe: number; // minutes
  priority: ActionPriority;
  requiredPersonnel: number;
  equipment: string[];
  safetyProtocol: string[];
}

export interface EvacuationPlan {
  evacuationZones: EvacuationZone[];
  evacuationRoutes: EvacuationRoute[];
  shelterLocations: ShelterLocation[];
  transportationPlan: TransportationPlan;
  communicationPlan: CommunicationPlan;
}

export interface EmergencyContact {
  contactType: ContactType;
  name: string;
  phone: string;
  email: string;
  role: string;
  availability: string;
  backupContact?: EmergencyContact;
}

export interface EmergencyResource {
  resourceType: ResourceType;
  resourceName: string;
  quantity: number;
  location: string;
  accessInstructions: string[];
  contactPerson: string;
}

export interface CommunicationProtocol {
  primaryChannel: CommunicationChannel;
  backupChannels: CommunicationChannel[];
  messageTemplates: MessageTemplate[];
  escalationMatrix: EscalationMatrix;
  updateFrequency: number; // minutes
}

export interface WeatherAlertThreshold {
  parameterName: string;
  warningLevel: number;
  alertLevel: number;
  criticalLevel: number;
  actionRequired: string;
  notificationMethod: NotificationMethod[];
}

export interface DataSourcePriority {
  sourceName: string;
  priority: number; // 1-10
  reliability: number; // 0-1
  updateFrequency: number; // minutes
  dataTypes: string[];
  backupSources: string[];
}

// Additional Supporting Types
export type WeatherTrend = 'IMPROVING' | 'STABLE' | 'WORSENING' | 'FLUCTUATING';
export type DataQuality = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'UNRELIABLE';
export type DamageType = 'PHYSICAL' | 'PHYSIOLOGICAL' | 'QUALITY' | 'YIELD' | 'STRUCTURAL';
export type ProtectionMethod = 'COVERING' | 'IRRIGATION' | 'DRAINAGE' | 'WINDBREAK' | 'HEATING' | 'COOLING';
export type ContactType = 'EMERGENCY_SERVICES' | 'AGRICULTURAL_EXTENSION' | 'INSURANCE' | 'VETERINARY' | 'EQUIPMENT_SUPPLIER';
export type ResourceType = 'EQUIPMENT' | 'MATERIALS' | 'PERSONNEL' | 'TRANSPORTATION' | 'COMMUNICATION';
export type CommunicationChannel = 'PHONE' | 'SMS' | 'EMAIL' | 'RADIO' | 'MOBILE_APP' | 'SOCIAL_MEDIA';
export type NotificationMethod = 'PUSH_NOTIFICATION' | 'SMS' | 'EMAIL' | 'PHONE_CALL' | 'SIREN';

export interface HistoricalEvent {
  eventDate: Date;
  eventType: WeatherThreatType;
  severity: WeatherSeverity;
  duration: number; // hours
  impactDescription: string;
  damageAssessment: string;
}

export interface FrequencyAnalysis {
  returnPeriod: number; // years
  probabilityOfOccurrence: number; // 0-1
  seasonalFrequency: SeasonalFrequency[];
  trendAnalysis: TrendAnalysis;
}

export interface IntensityComparison {
  currentIntensity: number;
  historicalAverage: number;
  maximumRecorded: number;
  percentileRanking: number; // 0-100
}

export interface SeasonalContext {
  typicalSeason: string;
  seasonalVariability: number;
  climateAnomalies: string[];
  longTermTrends: string[];
}

export interface QualityImpact {
  gradeReduction: number; // percentage
  marketValueImpact: number; // percentage
  storageLifeReduction: number; // days
  processingQualityImpact: string;
}

export interface RecoveryAction {
  actionName: string;
  timeframe: number; // days
  cost: number;
  effectiveness: number; // 0-1
  requirements: string[];
}

export interface CashFlowImpact {
  immediateImpact: number;
  shortTermImpact: number; // 3 months
  longTermImpact: number; // 1 year
  recoveryTimeframe: number; // months
}

export interface EvacuationZone {
  zoneId: string;
  zoneName: string;
  riskLevel: WeatherRiskLevel;
  population: number;
  evacuationTriggers: string[];
  estimatedEvacuationTime: number; // minutes
}

export interface EvacuationRoute {
  routeId: string;
  startPoint: string;
  endPoint: string;
  distance: number; // kilometers
  estimatedTime: number; // minutes
  capacity: number; // people
  alternativeRoutes: string[];
}

export interface ShelterLocation {
  shelterId: string;
  name: string;
  address: string;
  capacity: number;
  facilities: string[];
  contactInfo: string;
  accessRequirements: string[];
}

export interface TransportationPlan {
  vehicleTypes: VehicleType[];
  routeAssignments: RouteAssignment[];
  coordinationCenter: string;
  communicationProtocol: string;
}

export interface CommunicationPlan {
  primaryChannels: CommunicationChannel[];
  messageTemplates: MessageTemplate[];
  updateSchedule: UpdateSchedule;
  languageSupport: string[];
}

export interface MessageTemplate {
  templateId: string;
  messageType: MessageType;
  template: string;
  urgencyLevel: UrgencyLevel;
  channels: CommunicationChannel[];
}

export interface EscalationMatrix {
  levels: EscalationLevel[];
  triggers: EscalationTrigger[];
  authorities: AuthorityContact[];
  timeframes: number[]; // minutes for each level
}

export interface SeasonalFrequency {
  season: string;
  frequency: number; // events per season
  averageIntensity: number;
  typicalTiming: string;
}

export interface TrendAnalysis {
  trendDirection: 'INCREASING' | 'DECREASING' | 'STABLE' | 'CYCLICAL';
  trendMagnitude: number;
  confidenceLevel: number; // 0-1
  projectedChange: number; // percentage over next decade
}

export interface VehicleType {
  vehicleType: string;
  capacity: number;
  availability: number;
  specialRequirements: string[];
}

export interface RouteAssignment {
  routeId: string;
  vehicleType: string;
  assignedVehicles: number;
  estimatedTrips: number;
}

export interface UpdateSchedule {
  regularUpdates: number; // minutes
  emergencyUpdates: number; // minutes
  situationReports: number; // hours
}

export interface MessageType {
  type: 'WARNING' | 'ALERT' | 'UPDATE' | 'ALL_CLEAR' | 'INSTRUCTION';
}

export interface EscalationLevel {
  level: number;
  description: string;
  authority: string;
  actions: string[];
}

export interface EscalationTrigger {
  condition: string;
  threshold: number;
  timeframe: number; // minutes
  escalationLevel: number;
}

export interface AuthorityContact {
  authority: string;
  contactPerson: string;
  phone: string;
  email: string;
  jurisdiction: string;
}

export interface ReportingSchedule {
  frequency: 'HOURLY' | 'DAILY' | 'WEEKLY' | 'EVENT_DRIVEN';
  recipients: string[];
  channels: string[];
  format: 'SUMMARY' | 'DETAILED' | 'ALERT';
}

export interface EscalationProcedure {
  levels: EscalationLevel[];
  triggers: EscalationTrigger[];
  contacts: AuthorityContact[];
  maxResponseTimeMinutes: number;
}

export interface WeatherRiskAnalyzerConfig {
  forecastHorizonHours: number;
  assessmentIntervalMs: number;
  riskThreshold: number;
  alertSensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
  enableRealTimeMonitoring: boolean;
  enableEmergencyAlerts: boolean;
  confidenceThreshold: number;
  historicalDataYears: number;
}

export const defaultWeatherRiskAnalyzerConfig: WeatherRiskAnalyzerConfig = {
  forecastHorizonHours: 72,
  assessmentIntervalMs: 1800000, // 30 minutes
  riskThreshold: 0.6,
  alertSensitivity: 'MEDIUM',
  enableRealTimeMonitoring: true,
  enableEmergencyAlerts: true,
  confidenceThreshold: 0.7,
  historicalDataYears: 10
};

export interface WeatherRiskServiceResult {
  farmId: string;
  assessmentDate: Date;
  overallRiskScore: number; // 0-100
  riskLevel: WeatherRiskLevel | 'UNAVAILABLE';
  probability: number; // 0-1
  threats: ImmediateThreat[];
  preventiveActions: PreventiveAction[];
  monitoringRecommendations: MonitoringRecommendation[];
  status: EngineExecutionStatus;
  explainability: ExplainabilityMetadata;
}

/**
 * Deterministic rule-based Weather Risk Analyzer Service.
 * Evaluates agronomic weather hazard thresholds strictly from persisted
 * weather_observations and IoT sensor telemetry — returns explicit
 * UNAVAILABLE_MISSING_DATA when no observations exist rather than inventing weather.
 */
export class WeatherRiskService extends EventEmitter {
  private mlInfrastructure: MLInfrastructureManager;
  private config: WeatherRiskAnalyzerConfig;

  constructor(
    mlInfrastructure: MLInfrastructureManager,
    config: WeatherRiskAnalyzerConfig = defaultWeatherRiskAnalyzerConfig
  ) {
    super();
    this.mlInfrastructure = mlInfrastructure;
    this.config = config;
  }

  async analyzeWeatherRisks(
    farmContext: FarmContext,
    timeHorizonHours: number = this.config.forecastHorizonHours
  ): Promise<WeatherRiskServiceResult> {
    const farmId = farmContext.farmProfile.farmId;
    const weather = farmContext.environmentalData?.weather;
    const forecastDays = weather?.forecastDays ?? [];
    const sensors = farmContext.iotSensorData ?? [];

    const temps: number[] = [];
    const minTemps: number[] = [];
    const maxTemps: number[] = [];
    const humidities: number[] = [];
    const rainfalls: number[] = [];
    const winds: number[] = [];

    if (weather?.temperatureC !== undefined) temps.push(weather.temperatureC);
    if (weather?.tempMinC !== undefined) minTemps.push(weather.tempMinC);
    if (weather?.tempMaxC !== undefined) maxTemps.push(weather.tempMaxC);
    if (weather?.humidityPct !== undefined) humidities.push(weather.humidityPct);
    if (weather?.rainfallMm !== undefined) rainfalls.push(weather.rainfallMm);
    if (weather?.windSpeedKmh !== undefined) winds.push(weather.windSpeedKmh);

    for (const day of forecastDays) {
      if (day.tempMinC !== undefined) minTemps.push(day.tempMinC);
      if (day.tempMaxC !== undefined) maxTemps.push(day.tempMaxC);
      if (day.humidityPct !== undefined) humidities.push(day.humidityPct);
      if (day.rainfallMm !== undefined) rainfalls.push(day.rainfallMm);
      if (day.windSpeedKmh !== undefined) winds.push(day.windSpeedKmh);
    }

    for (const r of sensors) {
      if (r.readings.temperature !== undefined) temps.push(r.readings.temperature);
      if (r.readings.humidity !== undefined) humidities.push(r.readings.humidity);
      if (r.readings.rainfall !== undefined) rainfalls.push(r.readings.rainfall);
      if (r.readings.windSpeed !== undefined) winds.push(r.readings.windSpeed);
    }

    const soilMoistures = sensors
      .map(r => r.readings.soilMoisture)
      .filter((v): v is number => v !== undefined);

    const hasAnyWeatherInput =
      temps.length > 0 ||
      minTemps.length > 0 ||
      maxTemps.length > 0 ||
      humidities.length > 0 ||
      rainfalls.length > 0 ||
      winds.length > 0 ||
      soilMoistures.length > 0;

    if (!hasAnyWeatherInput) {
      const missingInputs = ['weather_observations', 'iot_weather_or_moisture_sensors'];
      const explainability: ExplainabilityMetadata = {
        calculationMethod: 'UNAVAILABLE',
        inputsUsed: { farmId, timeHorizonHours },
        influencingFactors: [],
        explanation:
          'Weather risk assessment unavailable because no persisted weather observations or IoT telemetry exist for this farm.',
        limitations: ['Live meteorological feed belongs to Phase 5; relies on supplied/persisted observations.'],
        missingData: missingInputs,
        evidence: { confidence: 0, sampleCount: 0 },
        generatedAt: new Date()
      };

      return {
        farmId,
        assessmentDate: new Date(),
        overallRiskScore: 0,
        riskLevel: 'UNAVAILABLE',
        probability: 0,
        threats: [],
        preventiveActions: [],
        monitoringRecommendations: [
          {
            parameter: 'Weather Observations / Local Weather Station',
            frequency: 'DAILY',
            threshold: 'Record min/max temperature, humidity, rainfall, wind speed',
            reason: 'Required to evaluate heat stress, frost, heavy rain, and drought risk.'
          }
        ],
        status: {
          status: 'UNAVAILABLE_MISSING_DATA',
          calculationMethod: 'UNAVAILABLE',
          missingInputs,
          limitations: explainability.limitations
        },
        explainability
      };
    }

    const peakTemp = maxTemps.length > 0 ? Math.max(...maxTemps, ...temps) : temps.length > 0 ? Math.max(...temps) : undefined;
    const lowTemp = minTemps.length > 0 ? Math.min(...minTemps, ...temps) : temps.length > 0 ? Math.min(...temps) : undefined;
    const totalRain = rainfalls.reduce((s, r) => s + r, 0);
    const maxDailyRain = rainfalls.length > 0 ? Math.max(...rainfalls) : undefined;
    const maxWind = winds.length > 0 ? Math.max(...winds) : undefined;
    const avgSoilMoisture =
      soilMoistures.length > 0
        ? soilMoistures.reduce((s, m) => s + m, 0) / soilMoistures.length
        : undefined;

    const threats: ImmediateThreat[] = [];
    const preventiveActions: PreventiveAction[] = [];
    const influencingFactors: ExplainabilityMetadata['influencingFactors'] = [];
    let riskScore = 10;

    if (peakTemp !== undefined && peakTemp >= 40) {
      const severity = peakTemp >= 44 ? 'CRITICAL' : 'HIGH';
      riskScore += peakTemp >= 44 ? 35 : 25;
      threats.push({
        threatId: `weather_heat_${randomUUID()}`,
        threatType: 'WEATHER_HEAT_WAVE',
        severity,
        description: `Extreme high temperature observed/forecast (${peakTemp.toFixed(1)}°C)`,
        probability: peakTemp >= 44 ? 0.9 : 0.78,
        timeToImpactHours: Math.min(24, timeHorizonHours)
      });
      preventiveActions.push({
        actionId: `act_heat_${randomUUID()}`,
        description: 'Apply light mist/drip irrigation in early morning or late evening to reduce canopy thermal stress',
        priority: 8,
        timeToCompleteHours: 4,
        requiredResources: ['irrigation_water']
      });
      influencingFactors.push({
        factor: 'Peak Temperature',
        impact: Number(Math.min(1, (peakTemp - 35) / 15).toFixed(2)),
        description: `Peak observed/forecast temperature ${peakTemp.toFixed(1)}°C`,
        actionable: true
      });
    } else if (lowTemp !== undefined && lowTemp <= 4) {
      const severity = lowTemp <= 1 ? 'CRITICAL' : 'HIGH';
      riskScore += lowTemp <= 1 ? 35 : 25;
      threats.push({
        threatId: `weather_frost_${randomUUID()}`,
        threatType: 'WEATHER_FROST',
        severity,
        description: `Frost / cold injury temperature observed (${lowTemp.toFixed(1)}°C)`,
        probability: lowTemp <= 1 ? 0.88 : 0.72,
        timeToImpactHours: Math.min(18, timeHorizonHours)
      });
      preventiveActions.push({
        actionId: `act_frost_${randomUUID()}`,
        description: 'Apply protective light evening irrigation or row covers to mitigate nocturnal frost',
        priority: 9,
        timeToCompleteHours: 4,
        requiredResources: ['row_cover', 'irrigation_water']
      });
      influencingFactors.push({
        factor: 'Minimum Temperature',
        impact: Number(Math.min(1, (10 - lowTemp) / 15).toFixed(2)),
        description: `Minimum temperature ${lowTemp.toFixed(1)}°C poses frost risk`,
        actionable: true
      });
    }

    if (maxDailyRain !== undefined && maxDailyRain >= 65) {
      const severity = maxDailyRain >= 115 ? 'CRITICAL' : 'HIGH';
      riskScore += maxDailyRain >= 115 ? 32 : 22;
      threats.push({
        threatId: `weather_rain_${randomUUID()}`,
        threatType: 'WEATHER_HEAVY_RAIN',
        severity,
        description: `Heavy rainfall / waterlogging risk (${maxDailyRain.toFixed(1)} mm)`,
        probability: 0.82,
        timeToImpactHours: Math.min(36, timeHorizonHours)
      });
      preventiveActions.push({
        actionId: `act_drain_${randomUUID()}`,
        description: 'Clear field drainage bunds and delay fertilizer/pesticide spraying',
        priority: 8,
        timeToCompleteHours: 6,
        requiredResources: ['drainage_tools']
      });
      influencingFactors.push({
        factor: 'Peak Rainfall',
        impact: Number(Math.min(1, maxDailyRain / 150).toFixed(2)),
        description: `Peak rainfall ${maxDailyRain.toFixed(1)} mm`,
        actionable: true
      });
    }

    if (avgSoilMoisture !== undefined && avgSoilMoisture < 22 && totalRain < 2) {
      const severity = avgSoilMoisture < 15 ? 'HIGH' : 'MEDIUM';
      riskScore += avgSoilMoisture < 15 ? 25 : 15;
      threats.push({
        threatId: `weather_drought_${randomUUID()}`,
        threatType: 'WEATHER_DROUGHT',
        severity,
        description: `Soil moisture deficit (${avgSoilMoisture.toFixed(1)}%) with negligible rainfall (${totalRain.toFixed(1)} mm)`,
        probability: 0.76,
        timeToImpactHours: Math.min(48, timeHorizonHours)
      });
      preventiveActions.push({
        actionId: `act_irrigate_${randomUUID()}`,
        description: 'Prioritize scheduled deficit irrigation to restore root-zone moisture',
        priority: 7,
        timeToCompleteHours: 6,
        requiredResources: ['irrigation_system']
      });
      influencingFactors.push({
        factor: 'Soil Moisture + Dry Spell',
        impact: 0.65,
        description: `Moisture ${avgSoilMoisture.toFixed(1)}% with ${totalRain.toFixed(1)} mm rainfall`,
        actionable: true
      });
    }

    if (maxWind !== undefined && maxWind >= 40) {
      riskScore += 18;
      threats.push({
        threatId: `weather_wind_${randomUUID()}`,
        threatType: 'WEATHER_STRONG_WINDS',
        severity: maxWind >= 65 ? 'HIGH' : 'MEDIUM',
        description: `High wind speed detected (${maxWind.toFixed(1)} km/h) posing lodging/spray-drift risk`,
        probability: 0.75,
        timeToImpactHours: Math.min(24, timeHorizonHours)
      });
      preventiveActions.push({
        actionId: `act_wind_${randomUUID()}`,
        description: 'Suspend foliar spraying and inspect crop staking/supports',
        priority: 6,
        timeToCompleteHours: 3,
        requiredResources: ['farm_labor']
      });
    }

    const boundedScore = Math.max(0, Math.min(100, riskScore));
    const riskLevel: WeatherRiskLevel =
      boundedScore >= 75
        ? 'EXTREME'
        : boundedScore >= 55
          ? 'HIGH'
          : boundedScore >= 30
            ? 'MODERATE'
            : 'LOW';

    const missingInputs: string[] = [];
    if (peakTemp === undefined && lowTemp === undefined) missingInputs.push('temperature_observations');
    if (humidities.length === 0) missingInputs.push('humidity_observations');
    if (winds.length === 0) missingInputs.push('wind_speed_observations');
    if (forecastDays.length === 0) missingInputs.push('multi_day_weather_forecast');

    const limitations =
      missingInputs.length > 0
        ? [`Partial weather hazard coverage; missing inputs: ${missingInputs.join(', ')}.`]
        : [];

    const confidence = Number(
      Math.max(0.4, Math.min(0.92, 0.88 - missingInputs.length * 0.1)).toFixed(2)
    );

    const explainability: ExplainabilityMetadata = {
      calculationMethod: 'RULE_BASED',
      inputsUsed: {
        farmId,
        timeHorizonHours,
        temperatureSampleCount: temps.length + minTemps.length + maxTemps.length,
        rainfallSampleCount: rainfalls.length,
        windSampleCount: winds.length,
        soilMoistureSampleCount: soilMoistures.length,
        forecastDaysCount: forecastDays.length
      },
      influencingFactors,
      explanation:
        threats.length > 0
          ? `Identified ${threats.length} weather risk(s) with score ${boundedScore}/100 (${riskLevel}) using threshold analysis over persisted telemetry.`
          : `Observed weather conditions within safe agronomic thresholds (score ${boundedScore}/100, ${riskLevel}).`,
      limitations,
      missingData: missingInputs,
      evidence: {
        confidence,
        confidenceBasis: 'Agronomic threshold evaluation over supplied weather & sensor observations',
        sampleCount: temps.length + rainfalls.length + soilMoistures.length
      },
      generatedAt: new Date()
    };

    return {
      farmId,
      assessmentDate: new Date(),
      overallRiskScore: boundedScore,
      riskLevel,
      probability: Number((boundedScore / 100).toFixed(2)),
      threats,
      preventiveActions,
      monitoringRecommendations: [
        {
          parameter: 'Field Weather & Soil Moisture',
          frequency: boundedScore >= 55 ? 'EVERY_6_HOURS' : 'DAILY',
          threshold: 'Temp >40°C / <4°C, Rain >=65mm, Wind >=40km/h',
          reason: 'Early threshold alerting protects crops during extreme weather windows.'
        }
      ],
      status: {
        status: missingInputs.length === 0 ? 'COMPLETED' : 'PARTIAL',
        calculationMethod: 'RULE_BASED',
        missingInputs,
        limitations
      },
      explainability
    };
  }
}