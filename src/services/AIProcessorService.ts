import { AIProcessor, FarmerContext, AIResponse } from '../types';
import { openai, OPENAI_CONFIG } from '../config/openai';

export class AIProcessorService implements AIProcessor {
  
  async processQuery(query: string, context: FarmerContext): Promise<AIResponse> {
    try {
      // Enhance query with domain knowledge
      const enhancedQuery = await this.enhanceWithDomainKnowledge(query);
      
      // Generate response using OpenAI
      const response = await this.generateResponse(enhancedQuery, context);
      
      // Validate response
      const isValid = this.validateResponse(response, context);
      
      if (!isValid) {
        throw new Error('Generated response failed validation');
      }

      return {
        response,
        confidence: 0.85,
        sources: ['OpenAI GPT-4', 'Agricultural Knowledge Base'],
        actionItems: this.extractActionItems(response),
        followUpQuestions: this.generateFollowUpQuestions(query, context),
      };
    } catch (error) {
      console.error('Error processing query:', error);
      throw new Error('Failed to process agricultural query');
    }
  }

  async enhanceWithDomainKnowledge(query: string): Promise<string> {
    // Add agricultural context to the query
    const enhancedQuery = `
    Agricultural Context: This query is from an Indian farmer seeking farming advice.
    Consider Indian climate, crops (wheat, rice, cotton, vegetables), and farming practices.
    
    Farmer Query: ${query}
    
    Please provide practical, actionable advice suitable for Indian farming conditions.
    `;
    
    return enhancedQuery;
  }

  async generateResponse(processedQuery: string, context: FarmerContext): Promise<string> {
    try {
      const systemPrompt = this.buildSystemPrompt(context);
      
      const completion = await openai.chat.completions.create({
        model: OPENAI_CONFIG.models.chat,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: processedQuery }
        ],
        max_tokens: OPENAI_CONFIG.maxTokens.chat,
        temperature: OPENAI_CONFIG.temperature,
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('No response generated from OpenAI');
      }

      return response;
    } catch (error) {
      console.error('Error generating AI response:', error);
      throw error;
    }
  }

  validateResponse(response: string, context: FarmerContext): boolean {
    // Basic validation checks
    if (!response || response.length < 10) {
      return false;
    }

    // Check for harmful content (basic check)
    const harmfulKeywords = ['poison', 'dangerous', 'illegal'];
    const lowerResponse = response.toLowerCase();
    
    for (const keyword of harmfulKeywords) {
      if (lowerResponse.includes(keyword)) {
        console.warn(`Response contains potentially harmful keyword: ${keyword}`);
        return false;
      }
    }

    return true;
  }

  private buildSystemPrompt(context: FarmerContext): string {
    let prompt = OPENAI_CONFIG.systemPrompts.agricultural_advisor;
    
    // Add farmer-specific context
    prompt += `\n\nFarmer Context:
    - Location: ${context.location.district}, ${context.location.state}
    - Farm Size: ${context.farmSize} acres
    - Current Season: ${context.currentSeason}
    - Language Preference: ${context.preferences.language}
    - Crops: ${context.crops.map(c => `${c.type} (${c.variety})`).join(', ')}
    `;

    return prompt;
  }

  private extractActionItems(response: string): any[] {
    // Simple action item extraction (can be enhanced with NLP)
    const actionKeywords = ['apply', 'spray', 'plant', 'harvest', 'water', 'fertilize'];
    const sentences = response.split(/[.!?]+/);
    
    const actionItems = sentences
      .filter(sentence => 
        actionKeywords.some(keyword => 
          sentence.toLowerCase().includes(keyword)
        )
      )
      .slice(0, 3) // Limit to 3 action items
      .map((action, index) => ({
        id: `action_${index + 1}`,
        action: action.trim(),
        priority: 'medium' as const,
        timeframe: 'within 1 week',
      }));

    return actionItems;
  }

  private generateFollowUpQuestions(query: string, context: FarmerContext): string[] {
    // Generate contextual follow-up questions
    const followUps = [
      'Would you like specific timing recommendations for this activity?',
      'Do you need information about organic alternatives?',
      'Should I explain the cost implications?',
      'Would you like weather-based timing advice?',
    ];

    // Return 2-3 relevant follow-ups
    return followUps.slice(0, 3);
  }
}