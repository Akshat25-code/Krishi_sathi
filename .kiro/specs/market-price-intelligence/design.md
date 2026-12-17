# Design Document - Market Price Intelligence

## Overview

The Market Price Intelligence system is designed as a comprehensive market data aggregation and analysis service that provides farmers with real-time crop prices, market trends, and intelligent selling recommendations. The system integrates multiple data sources including government mandi prices, private market rates, and agricultural commodity exchanges to deliver accurate, actionable market intelligence.

The architecture emphasizes real-time data processing, predictive analytics, and intelligent recommendation generation while maintaining offline capabilities for farmers in areas with limited connectivity. The system provides both current market snapshots and forward-looking insights to help farmers optimize their selling strategies.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        A[Mobile App - Flutter]
        B[Price Dashboard UI]
        C[Alert Notification System]
        D[Sales Tracking Interface]
    end
    
    subgraph "API Gateway"
        E[API Gateway/Load Balancer]
    end
    
    subgraph "Core Market Services"
        F[Market Data Service]
        G[Price Alert Service]
        H[Market Analytics Service]
        I[Recommendation Engine]
    end
    
    subgraph "Data Processing Layer"
        J[Data Aggregation Service]
        K[Price Validation Service]
        L[Trend Analysis Engine]
        M[Demand Forecasting Service]
    end
    
    subgraph "External Market APIs"
        N[Government Mandi APIs]
        O[Agri-Market Data Providers]
        P[Commodity Exchange APIs]
        Q[Private Market Networks]
    end
    
    subgraph "Data Storage"
        R[Market Price Database]
        S[Historical Data Store]
        T[Cache Layer Redis]
        U[Alert Configuration DB]
    end
    
    subgraph "Integration Services"
        V[SMS Alert Service]
        W[Push Notification Service]
        X[Farmer Profile Service]
        Y[Location Service]
    end
    
    A --> E
    B --> F
    C --> G
    D --> H
    
    E --> F
    E --> G
    E --> H
    E --> I
    
    F --> J
    G --> J
    H --> L
    I --> M
    
    J --> N
    J --> O
    J --> P
    J --> Q
    J --> K
    
    F --> R
    G --> U
    H --> S
    L --> T
    
    G --> V
    G --> W
    I --> X
    F --> Y
```

### Service Architecture Details

**Market Data Service**
- Manages real-time price data retrieval and caching
- Provides current market prices and availability information
- Handles data source prioritization and quality validation
- Implements location-based market queries

**Price Alert Service**
- Monitors price changes and triggers farmer notifications
- Manages alert subscriptions and delivery preferences
- Handles multi-channel alert delivery (push, SMS, email)
- Implements intelligent alert timing and frequency control

**Market Analytics Service**
- Processes historical price data for trend analysis
- Generates market insights and seasonal pattern recognition
- Provides comparative analysis across markets and time periods
- Supports predictive modeling for price forecasting

**Recommendation Engine**
- Analyzes market conditions to generate selling recommendations
- Considers farmer context, crop quality, and storage capabilities
- Provides optimal timing and market selection advice
- Integrates multiple factors for comprehensive decision support

## Components and Interfaces

### Core Components

#### 1. Market Data Manager
```typescript
interface MarketDataManager {
  getCurrentPrices(crop: string, location: Location, radius: number): Promise<MarketPrice[]>
  getHistoricalPrices(crop: string, market: string, period: TimePeriod): Promise<HistoricalPrice[]>
  getPriceTrends(crop: string, location: Location, period: TimePeriod): Promise<PriceTrend>
  refreshMarketData(markets: string[]): Promise<void>
}

interface MarketPrice {
  marketId: string
  marketName: string
  marketType: MarketType
  location: Location
  distance: number
  crop: string
  variety?: string
  price: number
  unit: string
  quality: QualityGrade
  quantity: number
  lastUpdated: Date
  dataSource: string
  reliability: number
}

interface PriceTrend {
  crop: string
  currentPrice: number
  trend: TrendDirection
  changePercent: number
  periodHigh: number
  periodLow: number
  seasonalAverage: number
  priceHistory: PricePoint[]
  forecast: PriceForecast
}

enum MarketType {
  GOVERNMENT_MANDI = 'government_mandi',
  PRIVATE_MARKET = 'private_market',
  ONLINE_PLATFORM = 'online_platform',
  COMMODITY_EXCHANGE = 'commodity_exchange'
}
```

#### 2. Price Alert Manager
```typescript
interface PriceAlertManager {
  createAlert(farmerId: string, alertConfig: AlertConfiguration): Promise<string>
  updateAlert(alertId: string, updates: Partial<AlertConfiguration>): Promise<void>
  deleteAlert(alertId: string): Promise<void>
  processAlerts(): Promise<void>
  getActiveAlerts(farmerId: string): Promise<PriceAlert[]>
}

interface AlertConfiguration {
  farmerId: string
  crop: string
  targetPrice: number
  condition: AlertCondition
  markets: string[]
  notificationChannels: NotificationChannel[]
  isActive: boolean
  expiryDate?: Date
}

interface PriceAlert {
  id: string
  farmerId: string
  crop: string
  currentPrice: number
  targetPrice: number
  priceChange: number
  marketName: string
  triggeredAt: Date
  urgency: AlertUrgency
  recommendation: string
}

enum AlertCondition {
  PRICE_ABOVE = 'price_above',
  PRICE_BELOW = 'price_below',
  PRICE_CHANGE = 'price_change',
  TREND_REVERSAL = 'trend_reversal'
}
```

#### 3. Market Analytics Engine
```typescript
interface MarketAnalyticsEngine {
  analyzePriceTrends(crop: string, location: Location, period: TimePeriod): Promise<TrendAnalysis>
  generateMarketInsights(crop: string, region: string): Promise<MarketInsight[]>
  forecastPrices(crop: string, location: Location, horizon: number): Promise<PriceForecast>
  compareMarkets(crop: string, markets: string[], date: Date): Promise<MarketComparison>
}

interface TrendAnalysis {
  crop: string
  period: TimePeriod
  overallTrend: TrendDirection
  volatility: number
  seasonalPatterns: SeasonalPattern[]
  priceDrivers: PriceDriver[]
  keyInsights: string[]
}

interface MarketInsight {
  type: InsightType
  title: string
  description: string
  impact: ImpactLevel
  timeframe: string
  actionable: boolean
  recommendations: string[]
}

interface PriceForecast {
  crop: string
  location: Location
  forecastPeriod: TimePeriod
  predictedPrices: ForecastPoint[]
  confidence: number
  factors: ForecastFactor[]
  scenarios: ForecastScenario[]
}
```

#### 4. Selling Recommendation Engine
```typescript
interface SellingRecommendationEngine {
  getSellingRecommendation(request: SellingRequest): Promise<SellingRecommendation>
  getOptimalTiming(crop: string, location: Location, quantity: number): Promise<TimingRecommendation>
  compareSellingOptions(crop: string, location: Location, options: SellingOption[]): Promise<OptionComparison>
  calculateNetReturns(saleDetails: SaleDetails, costs: CostBreakdown): Promise<NetReturnAnalysis>
}

interface SellingRequest {
  farmerId: string
  crop: string
  variety?: string
  quantity: number
  quality: QualityGrade
  location: Location
  urgency: SellingUrgency
  storageCapability: StorageInfo
}

interface SellingRecommendation {
  recommendation: RecommendationType
  reasoning: string
  optimalMarkets: MarketOption[]
  timingAdvice: TimingAdvice
  expectedReturns: ReturnEstimate
  riskFactors: RiskFactor[]
  alternatives: AlternativeOption[]
}

interface MarketOption {
  marketId: string
  marketName: string
  marketType: MarketType
  currentPrice: number
  estimatedNetPrice: number
  distance: number
  paymentTerms: PaymentTerms
  qualityRequirements: QualityRequirement[]
  reliability: number
  recommendation: string
}
```

### Data Integration Interfaces

#### Market Data Sources
```typescript
interface MarketDataSource {
  name: string
  type: MarketType
  priority: number
  coverage: GeographicalCoverage
  updateFrequency: number
  getCurrentPrices(crop: string, location: Location): Promise<RawPriceData[]>
  getHistoricalData(crop: string, market: string, period: TimePeriod): Promise<RawHistoricalData[]>
  isAvailable(): Promise<boolean>
}

// Specific implementations
class GovernmentMandiSource implements MarketDataSource {
  // Integration with government mandi APIs
}

class PrivateMarketSource implements MarketDataSource {
  // Integration with private market networks
}

class CommodityExchangeSource implements MarketDataSource {
  // Integration with commodity exchange APIs
}
```

## Data Models

### Core Market Data Models

```typescript
// Market and Location Data
interface Market {
  id: string
  name: string
  localName: string
  type: MarketType
  location: Location
  operatingHours: OperatingHours
  contactInfo: ContactInfo
  facilities: MarketFacility[]
  averageCommission: number
  paymentTerms: PaymentTerms
  qualityStandards: QualityStandard[]
}

interface Location {
  latitude: number
  longitude: number
  district: string
  state: string
  pincode: string
  nearestTown: string
}

// Price and Transaction Data
interface HistoricalPrice {
  date: Date
  marketId: string
  crop: string
  variety?: string
  price: number
  volume: number
  quality: QualityGrade
  dataSource: string
}

interface PricePoint {
  timestamp: Date
  price: number
  volume?: number
  source: string
}

// Market Analysis Data
interface SeasonalPattern {
  season: string
  months: number[]
  averagePrice: number
  priceRange: PriceRange
  demandLevel: DemandLevel
  supplyLevel: SupplyLevel
}

interface PriceDriver {
  factor: string
  impact: ImpactLevel
  description: string
  timeframe: string
  predictability: number
}

// Farmer Sales Data
interface SaleRecord {
  id: string
  farmerId: string
  crop: string
  variety?: string
  quantity: number
  quality: QualityGrade
  salePrice: number
  marketPrice: number
  marketId: string
  saleDate: Date
  paymentReceived: boolean
  paymentDate?: Date
  costs: CostBreakdown
  netReturn: number
  satisfaction: number
}

interface CostBreakdown {
  transportation: number
  commission: number
  taxes: number
  packaging: number
  storage: number
  other: number
  total: number
}

// Farmer Preferences and Context
interface FarmerMarketProfile {
  farmerId: string
  preferredMarkets: string[]
  sellingHistory: SaleRecord[]
  riskTolerance: RiskTolerance
  storageCapacity: StorageCapacity
  transportationOptions: TransportationOption[]
  qualityCapabilities: QualityCapability[]
  marketingExperience: ExperienceLevel
}

interface StorageCapacity {
  totalCapacity: number
  currentUtilization: number
  storageType: StorageType
  maxStorageDuration: number
  storageCostPerDay: number
}
```

## Error Handling

### Error Categories and Responses

#### 1. Market Data Source Failures
- **Primary API Unavailable**: Automatically failover to secondary market data sources
- **Data Quality Issues**: Validate prices against multiple sources, flag inconsistencies
- **Stale Data**: Clearly indicate data age and implement refresh mechanisms

#### 2. Price Alert System Failures
- **Notification Delivery Failures**: Retry with different channels (push → SMS → email)
- **Alert Processing Delays**: Implement priority queuing for critical price alerts
- **False Alert Prevention**: Use confidence thresholds and multi-source validation

#### 3. Analytics and Forecasting Errors
- **Insufficient Historical Data**: Use available data with appropriate disclaimers
- **Model Prediction Failures**: Provide confidence intervals and alternative scenarios
- **Market Volatility**: Adjust recommendations based on uncertainty levels

### Error Response Strategy
```typescript
interface MarketErrorResponse {
  error: {
    code: string
    message: string
    userMessage: string
    severity: 'low' | 'medium' | 'high'
  }
  fallbackData?: MarketData
  alternativeActions: string[]
  dataQualityIndicators: DataQualityInfo
}
```

## Testing Strategy

### Unit Testing
- **Price Data Processing**: Test data parsing, validation, and normalization
- **Alert Logic**: Test alert trigger conditions and notification delivery
- **Analytics Algorithms**: Test trend analysis and forecasting accuracy
- **Recommendation Engine**: Test selling advice generation and optimization

### Integration Testing
- **Multi-Source Data Aggregation**: Test failover between market data APIs
- **Real-time Alert Delivery**: Test push notifications and SMS integration
- **Historical Data Analysis**: Test trend calculation and pattern recognition
- **Cross-Feature Integration**: Test integration with AI Advisory and other features

### Performance Testing
- **API Response Times**: Target <3 seconds for current prices, <5 seconds for analytics
- **Concurrent User Load**: Test system under multiple simultaneous price requests
- **Data Refresh Cycles**: Optimize automatic market data update frequencies
- **Cache Performance**: Test cache hit rates and data freshness

### Accuracy Testing
- **Price Data Validation**: Compare prices across multiple sources for consistency
- **Forecast Accuracy**: Track prediction accuracy over time and adjust models
- **Alert Effectiveness**: Measure alert timing accuracy and farmer response rates
- **Recommendation Quality**: Monitor farmer satisfaction with selling advice

### Quality Assurance Framework
```typescript
interface MarketQualityMetrics {
  dataAccuracy: number // % of accurate price data validated against sources
  alertTimeliness: number // average minutes between price change and alert
  forecastAccuracy: number // % accuracy of price predictions
  userSatisfaction: number // farmer rating of market intelligence usefulness
  dataFreshness: number // average age of market data in minutes
  recommendationEffectiveness: number // % of recommendations that improved farmer returns
}
```

### Continuous Monitoring and Improvement
1. **Price Accuracy Tracking**: Compare system prices with actual market transactions
2. **Alert Effectiveness Analysis**: Monitor farmer response to price alerts
3. **Forecast Model Calibration**: Continuously improve prediction models with new data
4. **User Feedback Integration**: Collect farmer feedback on market intelligence quality
5. **Market Coverage Expansion**: Identify and integrate new market data sources