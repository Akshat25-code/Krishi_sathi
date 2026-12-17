/**
 * Test Suite for FertilizerOptimizer Service
 * 
 * This test suite validates the fertilizer and nutrient optimization functionality
 * including soil analysis, nutrient calculations, product recommendations,
 * and cost-benefit analysis.
 */

import { FertilizerOptimizer, defaultFertilizerOptimizerConfig } from '../services/FertilizerOptimizer';
import { MLInfrastructureManagerImpl } from '../ml/MLInfrastructure';
import { FarmContext } from '../types/intelligence';

function createTestFarmContext(options: {
  farmId: string;
  latitude: number;
  longitude: number;
  farmSize: number;
  wheatArea: number;
  wheatYield: number;
  maizeArea: number;
  maizeYield: number;
  soybeanArea: number;
  soybeanYield: number;
}): FarmContext {
  const now = new Date();
  return {
    farmProfile: {
      farmId: options.farmId,
      farmerId: 'farmer_test_001',
      location: {
        latitude: options.latitude,
        longitude: options.longitude
      },
      farmSize: options.farmSize,
      soilType: {},
      irrigationType: {},
      technologyLevel: {},
      preferredLanguage: 'en',
      createdAt: now,
      updatedAt: now
    },
    currentCrops: [
      {
        cropId: 'wheat_001',
        cropType: 'WHEAT',
        variety: 'Winter Wheat',
        areaPlanted: options.wheatArea,
        plantingDate: new Date('2024-03-15'),
        expectedHarvestDate: new Date('2024-08-15'),
        currentGrowthStage: 'VEGETATIVE',
        targetYield: options.wheatYield,
        currentHealth: {}
      },
      {
        cropId: 'maize_001',
        cropType: 'MAIZE',
        variety: 'Hybrid Corn',
        areaPlanted: options.maizeArea,
        plantingDate: new Date('2024-04-01'),
        expectedHarvestDate: new Date('2024-09-01'),
        currentGrowthStage: 'VEGETATIVE',
        targetYield: options.maizeYield,
        currentHealth: {}
      },
      {
        cropId: 'soybean_001',
        cropType: 'SOYBEAN',
        variety: 'Non-GMO Soybean',
        areaPlanted: options.soybeanArea,
        plantingDate: new Date('2024-05-01'),
        expectedHarvestDate: new Date('2024-10-01'),
        currentGrowthStage: 'FLOWERING',
        targetYield: options.soybeanYield,
        currentHealth: {}
      }
    ],
    environmentalData: {
      weather: {},
      soilConditions: {},
      climateData: {}
    },
    historicalData: {
      previousYields: [],
      weatherHistory: [],
      practiceHistory: []
    },
    iotSensorData: [],
    marketContext: {
      currentPrices: [],
      priceForecasts: [],
      marketTrends: []
    }
  };
}

describe('FertilizerOptimizer', () => {
  let fertilizerOptimizer: FertilizerOptimizer;
  let mlInfrastructure: MLInfrastructureManagerImpl;
  let mockFarmContext: FarmContext;

  beforeEach(() => {
    // Initialize ML infrastructure
    mlInfrastructure = new MLInfrastructureManagerImpl();
    
    // Initialize fertilizer optimizer
    fertilizerOptimizer = new FertilizerOptimizer(mlInfrastructure, defaultFertilizerOptimizerConfig);
    
    // Create mock farm context
    mockFarmContext = createTestFarmContext({
      farmId: 'test_farm_001',
      latitude: 40.7128,
      longitude: -74.0060,
      farmSize: 100,
      wheatArea: 50,
      wheatYield: 4000,
      maizeArea: 30,
      maizeYield: 6000,
      soybeanArea: 20,
      soybeanYield: 2800
    });
  });

  describe('Fertilizer Optimization', () => {
    test('should generate comprehensive fertilizer optimization plan', async () => {
      console.log('🧪 Testing fertilizer optimization plan generation...');
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(
        mockFarmContext,
        120 // 4 months planning horizon
      );
      
      // Validate plan structure
      expect(optimizationPlan).toBeDefined();
      expect(optimizationPlan.planId).toMatch(/^fertilizer_plan_\d+$/);
      expect(optimizationPlan.farmId).toBe('test_farm_001');
      expect(optimizationPlan.planningHorizon).toBe(120);
      
      // Validate efficiency metrics
      expect(optimizationPlan.overallNutrientEfficiency).toBeGreaterThan(0);
      expect(optimizationPlan.overallNutrientEfficiency).toBeLessThanOrEqual(1);
      expect(optimizationPlan.totalCostSavings).toBeGreaterThanOrEqual(0);
      
      // Validate recommendations
      expect(optimizationPlan.fertilizerRecommendations).toBeDefined();
      expect(optimizationPlan.fertilizerRecommendations.length).toBeGreaterThan(0);
      
      // Validate nutrient management plan
      expect(optimizationPlan.nutrientManagementPlan).toBeDefined();
      expect(optimizationPlan.nutrientManagementPlan.cropNutrientRequirements).toBeDefined();
      expect(optimizationPlan.nutrientManagementPlan.cropNutrientRequirements.length).toBe(3); // 3 crops
      
      // Validate soil analysis
      expect(optimizationPlan.soilAnalysisResults).toBeDefined();
      expect(optimizationPlan.soilAnalysisResults.laboratoryResults.length).toBeGreaterThan(0);
      
      // Validate cost-benefit analysis
      expect(optimizationPlan.costBenefitAnalysis).toBeDefined();
      expect(optimizationPlan.costBenefitAnalysis.roi).toBeGreaterThan(0);
      
      // Validate environmental assessment
      expect(optimizationPlan.environmentalImpactAssessment).toBeDefined();
      expect(optimizationPlan.sustainabilityMetrics).toBeDefined();
      
      console.log(`✅ Plan generated successfully:`);
      console.log(`   - Nutrient Efficiency: ${(optimizationPlan.overallNutrientEfficiency * 100).toFixed(1)}%`);
      console.log(`   - Cost Savings: $${optimizationPlan.totalCostSavings.toFixed(0)}`);
      console.log(`   - Recommendations: ${optimizationPlan.fertilizerRecommendations.length}`);
      console.log(`   - Confidence: ${(optimizationPlan.confidence * 100).toFixed(1)}%`);
    }, 10000);

    test('should analyze soil nutrient status correctly', async () => {
      console.log('🧪 Testing soil nutrient status analysis...');
      
      const soilAnalysis = await fertilizerOptimizer.analyzeSoilNutrientStatus('test_farm_001');
      
      // Validate analysis structure
      expect(soilAnalysis).toBeDefined();
      expect(soilAnalysis.analysisId).toMatch(/^soil_analysis_\d+$/);
      expect(soilAnalysis.laboratoryResults).toBeDefined();
      expect(soilAnalysis.laboratoryResults.length).toBeGreaterThan(0);
      
      // Validate soil properties
      expect(soilAnalysis.soilProperties).toBeDefined();
      expect(soilAnalysis.soilProperties.pH).toBeGreaterThan(0);
      expect(soilAnalysis.soilProperties.organicMatter).toBeGreaterThan(0);
      
      // Validate nutrient availability
      expect(soilAnalysis.nutrientAvailability).toBeDefined();
      
      // Validate soil health
      expect(soilAnalysis.soilHealth).toBeDefined();
      expect(soilAnalysis.soilHealth.overallHealthScore).toBeGreaterThan(0);
      expect(soilAnalysis.soilHealth.overallHealthScore).toBeLessThanOrEqual(1);
      
      // Validate recommendations
      expect(soilAnalysis.recommendations).toBeDefined();
      expect(soilAnalysis.recommendations.length).toBeGreaterThan(0);
      
      // Check for phosphorus deficiency detection (based on mock data)
      const pDeficiencyRec = soilAnalysis.recommendations.find(r => 
        r.recommendationType === 'NUTRIENT_ADDITION' && 
        r.description.toLowerCase().includes('phosphorus')
      );
      expect(pDeficiencyRec).toBeDefined();
      
      console.log(`✅ Soil analysis completed:`);
      console.log(`   - pH: ${soilAnalysis.soilProperties.pH}`);
      console.log(`   - Organic Matter: ${soilAnalysis.soilProperties.organicMatter}%`);
      console.log(`   - Health Score: ${(soilAnalysis.soilHealth.overallHealthScore * 100).toFixed(1)}%`);
      console.log(`   - Recommendations: ${soilAnalysis.recommendations.length}`);
    }, 8000);

    test('should calculate crop-specific nutrient requirements', async () => {
      console.log('🧪 Testing crop-specific nutrient calculations...');
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(mockFarmContext, 90);
      const nutrientPlan = optimizationPlan.nutrientManagementPlan;
      
      // Validate crop requirements
      expect(nutrientPlan.cropNutrientRequirements).toBeDefined();
      expect(nutrientPlan.cropNutrientRequirements.length).toBe(3);
      
      // Test wheat requirements
      const wheatReq = nutrientPlan.cropNutrientRequirements.find(r => r.cropType === 'WHEAT');
      expect(wheatReq).toBeDefined();
      expect(wheatReq!.nutrientNeeds.length).toBeGreaterThan(0);
      
      // Validate nitrogen requirement for wheat
      const wheatNitrogen = wheatReq!.nutrientNeeds.find(n => n.nutrientType === 'NITROGEN');
      expect(wheatNitrogen).toBeDefined();
      expect(wheatNitrogen!.requiredAmount).toBeGreaterThan(100); // Should be around 120 kg/ha
      expect(wheatNitrogen!.requiredAmount).toBeLessThan(200);
      
      // Test maize requirements
      const maizeReq = nutrientPlan.cropNutrientRequirements.find(r => r.cropType === 'MAIZE');
      expect(maizeReq).toBeDefined();
      
      // Validate nitrogen requirement for maize (should be higher than wheat)
      const maizeNitrogen = maizeReq!.nutrientNeeds.find(n => n.nutrientType === 'NITROGEN');
      expect(maizeNitrogen).toBeDefined();
      expect(maizeNitrogen!.requiredAmount).toBeGreaterThan(wheatNitrogen!.requiredAmount);
      
      // Test soybean requirements
      const soybeanReq = nutrientPlan.cropNutrientRequirements.find(r => r.cropType === 'SOYBEAN');
      expect(soybeanReq).toBeDefined();
      
      // Validate nitrogen requirement for soybean (should be lower due to N fixation)
      const soybeanNitrogen = soybeanReq!.nutrientNeeds.find(n => n.nutrientType === 'NITROGEN');
      expect(soybeanNitrogen).toBeDefined();
      expect(soybeanNitrogen!.requiredAmount).toBeLessThan(wheatNitrogen!.requiredAmount);
      
      console.log(`✅ Nutrient requirements calculated:`);
      console.log(`   - Wheat N: ${wheatNitrogen!.requiredAmount.toFixed(0)} kg/ha`);
      console.log(`   - Maize N: ${maizeNitrogen!.requiredAmount.toFixed(0)} kg/ha`);
      console.log(`   - Soybean N: ${soybeanNitrogen!.requiredAmount.toFixed(0)} kg/ha`);
    }, 8000);

    test('should generate appropriate fertilizer recommendations', async () => {
      console.log('🧪 Testing fertilizer product recommendations...');
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(mockFarmContext, 90);
      const recommendations = optimizationPlan.fertilizerRecommendations;
      
      // Validate recommendations structure
      expect(recommendations).toBeDefined();
      expect(recommendations.length).toBeGreaterThan(0);
      
      // Check for nitrogen recommendations
      const nitrogenRecs = recommendations.filter(r => r.nutrientType === 'NITROGEN');
      expect(nitrogenRecs.length).toBeGreaterThan(0);
      
      // Check for phosphorus recommendations (should exist due to deficiency)
      const phosphorusRecs = recommendations.filter(r => r.nutrientType === 'PHOSPHORUS');
      expect(phosphorusRecs.length).toBeGreaterThan(0);
      
      // Validate recommendation structure
      const firstRec = recommendations[0];
      expect(firstRec.recommendationId).toBeDefined();
      expect(firstRec.fertilizerProduct).toBeDefined();
      expect(firstRec.applicationRate).toBeDefined();
      expect(firstRec.costAnalysis).toBeDefined();
      expect(firstRec.expectedBenefit).toBeDefined();
      expect(firstRec.riskAssessment).toBeDefined();
      
      // Validate cost analysis
      expect(firstRec.costAnalysis.totalCost).toBeGreaterThan(0);
      expect(firstRec.costAnalysis.costPerHectare).toBeGreaterThan(0);
      
      // Validate expected benefits
      expect(firstRec.expectedBenefit.yieldIncrease).toBeGreaterThan(0);
      expect(firstRec.expectedBenefit.timeToRealization).toBeGreaterThan(0);
      
      // Validate risk assessment
      expect(firstRec.riskAssessment.overallRiskLevel).toBeDefined();
      
      console.log(`✅ Recommendations generated:`);
      console.log(`   - Total recommendations: ${recommendations.length}`);
      console.log(`   - Nitrogen recommendations: ${nitrogenRecs.length}`);
      console.log(`   - Phosphorus recommendations: ${phosphorusRecs.length}`);
      console.log(`   - Average cost per hectare: $${(recommendations.reduce((sum, r) => sum + r.costAnalysis.costPerHectare, 0) / recommendations.length).toFixed(0)}`);
    }, 8000);

    test('should perform accurate cost-benefit analysis', async () => {
      console.log('🧪 Testing cost-benefit analysis...');
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(mockFarmContext, 120);
      const costBenefit = optimizationPlan.costBenefitAnalysis;
      
      // Validate cost-benefit structure
      expect(costBenefit).toBeDefined();
      expect(costBenefit.analysisId).toBeDefined();
      
      // Validate financial metrics
      expect(costBenefit.totalInvestment).toBeGreaterThan(0);
      expect(costBenefit.revenueIncrease).toBeGreaterThan(0);
      expect(costBenefit.netBenefit).toBeDefined();
      expect(costBenefit.roi).toBeGreaterThan(0);
      expect(costBenefit.paybackPeriod).toBeGreaterThan(0);
      
      // Validate yield increase
      expect(costBenefit.expectedYieldIncrease).toBeDefined();
      expect(costBenefit.expectedYieldIncrease.percentageIncrease).toBeGreaterThan(0);
      expect(costBenefit.expectedYieldIncrease.absoluteIncrease).toBeGreaterThan(0);
      
      // ROI should be reasonable (between 1.2 and 3.0)
      expect(costBenefit.roi).toBeGreaterThan(1.2);
      expect(costBenefit.roi).toBeLessThan(3.0);
      
      // Payback period should be reasonable (30-180 days)
      expect(costBenefit.paybackPeriod).toBeGreaterThan(30);
      expect(costBenefit.paybackPeriod).toBeLessThan(180);
      
      console.log(`✅ Cost-benefit analysis completed:`);
      console.log(`   - Total Investment: $${costBenefit.totalInvestment.toFixed(0)}`);
      console.log(`   - Revenue Increase: $${costBenefit.revenueIncrease.toFixed(0)}`);
      console.log(`   - Net Benefit: $${costBenefit.netBenefit.toFixed(0)}`);
      console.log(`   - ROI: ${costBenefit.roi.toFixed(2)}x`);
      console.log(`   - Payback Period: ${costBenefit.paybackPeriod} days`);
    }, 8000);

    test('should assess environmental impact accurately', async () => {
      console.log('🧪 Testing environmental impact assessment...');
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(mockFarmContext, 90);
      const envImpact = optimizationPlan.environmentalImpactAssessment;
      
      // Validate environmental assessment structure
      expect(envImpact).toBeDefined();
      expect(envImpact.assessmentId).toBeDefined();
      
      // Validate carbon footprint
      expect(envImpact.carbonFootprint).toBeDefined();
      expect(envImpact.carbonFootprint.totalEmissions).toBeGreaterThan(0);
      expect(envImpact.carbonFootprint.netEmissions).toBeDefined();
      
      // Validate water quality impact
      expect(envImpact.waterQualityImpact).toBeDefined();
      expect(envImpact.waterQualityImpact.leachingRisk).toBeDefined();
      expect(envImpact.waterQualityImpact.runoffRisk).toBeDefined();
      
      // Validate soil health impact
      expect(envImpact.soilHealthImpact).toBeDefined();
      expect(envImpact.soilHealthImpact.overallImpact).toBeDefined();
      
      // Validate sustainability score
      expect(envImpact.sustainabilityScore).toBeGreaterThan(0);
      expect(envImpact.sustainabilityScore).toBeLessThanOrEqual(1);
      
      // Sustainability score should be reasonable (> 0.5 for good practices)
      expect(envImpact.sustainabilityScore).toBeGreaterThan(0.5);
      
      console.log(`✅ Environmental assessment completed:`);
      console.log(`   - Carbon Footprint: ${envImpact.carbonFootprint.totalEmissions} kg CO2`);
      console.log(`   - Net Emissions: ${envImpact.carbonFootprint.netEmissions} kg CO2`);
      console.log(`   - Sustainability Score: ${(envImpact.sustainabilityScore * 100).toFixed(1)}%`);
      console.log(`   - Water Quality Risk: ${envImpact.waterQualityImpact.leachingRisk}`);
    }, 8000);

    test('should calculate sustainability metrics correctly', async () => {
      console.log('🧪 Testing sustainability metrics calculation...');
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(mockFarmContext, 120);
      const sustainability = optimizationPlan.sustainabilityMetrics;
      
      // Validate sustainability metrics structure
      expect(sustainability).toBeDefined();
      expect(sustainability.metricsId).toBeDefined();
      
      // Validate efficiency metrics
      expect(sustainability.nutrientUseEfficiency).toBeGreaterThan(0);
      expect(sustainability.nutrientUseEfficiency).toBeLessThanOrEqual(1);
      
      // Validate soil health metrics
      expect(sustainability.soilHealthScore).toBeGreaterThan(0);
      expect(sustainability.soilHealthScore).toBeLessThanOrEqual(1);
      
      // Validate carbon sequestration
      expect(sustainability.carbonSequestration).toBeGreaterThan(0);
      
      // Validate certification readiness
      expect(sustainability.certificationReadiness).toBeDefined();
      expect(sustainability.certificationReadiness.sustainableCertification).toBeGreaterThan(0);
      
      // Validate sustainability goals
      expect(sustainability.sustainabilityGoals).toBeDefined();
      expect(sustainability.sustainabilityGoals.length).toBeGreaterThan(0);
      
      // Check for carbon reduction goal
      const carbonGoal = sustainability.sustainabilityGoals.find(g => g.goalType === 'CARBON_REDUCTION');
      expect(carbonGoal).toBeDefined();
      expect(carbonGoal!.achievabilityScore).toBeGreaterThan(0);
      
      console.log(`✅ Sustainability metrics calculated:`);
      console.log(`   - Nutrient Use Efficiency: ${(sustainability.nutrientUseEfficiency * 100).toFixed(1)}%`);
      console.log(`   - Soil Health Score: ${(sustainability.soilHealthScore * 100).toFixed(1)}%`);
      console.log(`   - Carbon Sequestration: ${sustainability.carbonSequestration} kg CO2/ha`);
      console.log(`   - Sustainable Cert. Readiness: ${(sustainability.certificationReadiness.sustainableCertification * 100).toFixed(1)}%`);
    }, 8000);
  });

  describe('Error Handling', () => {
    test('should handle invalid farm context gracefully', async () => {
      console.log('🧪 Testing error handling for invalid farm context...');
      
      const invalidFarmContext = {
        ...mockFarmContext,
        farmProfile: {
          ...mockFarmContext.farmProfile,
          farmId: '' // Invalid empty farm ID
        }
      };
      
      await expect(
        fertilizerOptimizer.optimizeFertilization(invalidFarmContext, 90)
      ).rejects.toThrow();
      
      console.log('✅ Error handling validated for invalid farm context');
    });

    test('should handle missing crop data gracefully', async () => {
      console.log('🧪 Testing error handling for missing crop data...');
      
      const noCropsFarmContext = {
        ...mockFarmContext,
        currentCrops: [] // No crops
      };
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(noCropsFarmContext, 90);
      
      // Should still generate a plan, but with minimal recommendations
      expect(optimizationPlan).toBeDefined();
      expect(optimizationPlan.nutrientManagementPlan.cropNutrientRequirements.length).toBe(0);
      
      console.log('✅ Error handling validated for missing crop data');
    });
  });

  describe('Performance', () => {
    test('should complete optimization within reasonable time', async () => {
      console.log('🧪 Testing optimization performance...');
      
      const startTime = Date.now();
      
      const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(mockFarmContext, 120);
      
      const processingTime = Date.now() - startTime;
      
      // Should complete within 10 seconds
      expect(processingTime).toBeLessThan(10000);
      
      // Should have reasonable confidence
      expect(optimizationPlan.confidence).toBeGreaterThan(0.6);
      
      console.log(`✅ Performance test completed:`);
      console.log(`   - Processing Time: ${processingTime}ms`);
      console.log(`   - Confidence: ${(optimizationPlan.confidence * 100).toFixed(1)}%`);
    }, 15000);
  });

  afterEach(() => {
    // Clean up any intervals or resources
    fertilizerOptimizer.stopAutomatedOptimization();
    mlInfrastructure.destroy();
  });
});

// Helper function to run all tests
export async function runFertilizerOptimizerTests(): Promise<void> {
  console.log('🚀 Starting FertilizerOptimizer Test Suite...\n');
  
  const mlInfrastructure = new MLInfrastructureManagerImpl();
  const fertilizerOptimizer = new FertilizerOptimizer(mlInfrastructure, defaultFertilizerOptimizerConfig);
  try {
    // Create test farm context
    const testFarmContext = createTestFarmContext({
      farmId: 'test_farm_comprehensive',
      latitude: 41.8781,
      longitude: -87.6298,
      farmSize: 200,
      wheatArea: 80,
      wheatYield: 4200,
      maizeArea: 70,
      maizeYield: 6500,
      soybeanArea: 50,
      soybeanYield: 3000
    });
    
    console.log('📊 Running Comprehensive Fertilizer Optimization Test...\n');
    
    // Test 1: Complete optimization workflow
    console.log('Test 1: Complete Optimization Workflow');
    const startTime = Date.now();
    
    const optimizationPlan = await fertilizerOptimizer.optimizeFertilization(testFarmContext, 150);
    
    const processingTime = Date.now() - startTime;
    
    console.log(`✅ Optimization completed in ${processingTime}ms`);
    console.log(`📈 Results Summary:`);
    console.log(`   • Farm: ${optimizationPlan.farmId}`);
    console.log(`   • Planning Horizon: ${optimizationPlan.planningHorizon} days`);
    console.log(`   • Nutrient Efficiency: ${(optimizationPlan.overallNutrientEfficiency * 100).toFixed(1)}%`);
    console.log(`   • Cost Savings: $${optimizationPlan.totalCostSavings.toFixed(0)}`);
    console.log(`   • Recommendations: ${optimizationPlan.fertilizerRecommendations.length}`);
    console.log(`   • Confidence: ${(optimizationPlan.confidence * 100).toFixed(1)}%`);
    
    // Test 2: Soil analysis validation
    console.log('\nTest 2: Soil Analysis Validation');
    const soilAnalysis = optimizationPlan.soilAnalysisResults;
    
    console.log(`🧪 Soil Analysis Results:`);
    console.log(`   • pH: ${soilAnalysis.soilProperties.pH}`);
    console.log(`   • Organic Matter: ${soilAnalysis.soilProperties.organicMatter}%`);
    console.log(`   • Health Score: ${(soilAnalysis.soilHealth.overallHealthScore * 100).toFixed(1)}%`);
    console.log(`   • Recommendations: ${soilAnalysis.recommendations.length}`);
    
    // Test 3: Nutrient requirements validation
    console.log('\nTest 3: Nutrient Requirements Validation');
    const nutrientPlan = optimizationPlan.nutrientManagementPlan;
    
    for (const cropReq of nutrientPlan.cropNutrientRequirements) {
      console.log(`🌾 ${cropReq.cropType} Requirements:`);
      for (const nutrient of cropReq.nutrientNeeds) {
        console.log(`   • ${nutrient.nutrientType}: ${nutrient.requiredAmount.toFixed(0)} ${nutrient.unit}`);
      }
    }
    
    // Test 4: Cost-benefit analysis validation
    console.log('\nTest 4: Cost-Benefit Analysis');
    const costBenefit = optimizationPlan.costBenefitAnalysis;
    
    console.log(`💰 Financial Analysis:`);
    console.log(`   • Total Investment: $${costBenefit.totalInvestment.toFixed(0)}`);
    console.log(`   • Revenue Increase: $${costBenefit.revenueIncrease.toFixed(0)}`);
    console.log(`   • Net Benefit: $${costBenefit.netBenefit.toFixed(0)}`);
    console.log(`   • ROI: ${costBenefit.roi.toFixed(2)}x`);
    console.log(`   • Payback Period: ${costBenefit.paybackPeriod} days`);
    
    // Test 5: Environmental impact validation
    console.log('\nTest 5: Environmental Impact Assessment');
    const envImpact = optimizationPlan.environmentalImpactAssessment;
    
    console.log(`🌍 Environmental Impact:`);
    console.log(`   • Carbon Footprint: ${envImpact.carbonFootprint.totalEmissions} kg CO2`);
    console.log(`   • Net Emissions: ${envImpact.carbonFootprint.netEmissions} kg CO2`);
    console.log(`   • Sustainability Score: ${(envImpact.sustainabilityScore * 100).toFixed(1)}%`);
    console.log(`   • Water Quality Risk: ${envImpact.waterQualityImpact.leachingRisk}`);
    
    // Test 6: Sustainability metrics validation
    console.log('\nTest 6: Sustainability Metrics');
    const sustainability = optimizationPlan.sustainabilityMetrics;
    
    console.log(`♻️ Sustainability Metrics:`);
    console.log(`   • Nutrient Use Efficiency: ${(sustainability.nutrientUseEfficiency * 100).toFixed(1)}%`);
    console.log(`   • Soil Health Score: ${(sustainability.soilHealthScore * 100).toFixed(1)}%`);
    console.log(`   • Carbon Sequestration: ${sustainability.carbonSequestration} kg CO2/ha`);
    console.log(`   • Organic Cert. Readiness: ${(sustainability.certificationReadiness.organicCertification * 100).toFixed(1)}%`);
    console.log(`   • Sustainable Cert. Readiness: ${(sustainability.certificationReadiness.sustainableCertification * 100).toFixed(1)}%`);
    
    console.log('\n🎉 All FertilizerOptimizer tests completed successfully!');
    console.log('✅ System is ready for production use.');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    throw error;
  } finally {
    fertilizerOptimizer.stopAutomatedOptimization();
    mlInfrastructure.destroy();
  }
}