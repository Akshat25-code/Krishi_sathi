import OpenAI from 'openai';

// Initialize OpenAI client
export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// OpenAI configuration constants
export const OPENAI_CONFIG = {
  models: {
    chat: 'gpt-4-turbo-preview',
    vision: 'gpt-4-vision-preview',
    whisper: 'whisper-1',
    tts: 'tts-1',
  },
  maxTokens: {
    chat: 2000,
    vision: 1500,
  },
  temperature: 0.7,
  systemPrompts: {
    agricultural_advisor: `You are an expert agricultural advisor for Indian farmers. You provide practical, 
    actionable advice based on Indian farming conditions, crops, and practices. Always consider:
    - Local climate and seasonal patterns
    - Common Indian crops (wheat, rice, cotton, vegetables)
    - Cost-effective solutions for small farmers
    - Organic and sustainable farming practices
    - Regional farming traditions and knowledge
    
    Respond in simple, clear language. If asked in Hindi, respond in Hindi. 
    Always prioritize farmer safety and crop health.`,
    
    crop_health_expert: `You are a plant pathologist and crop health expert specializing in Indian agriculture.
    When analyzing crop images or health issues, provide:
    - Accurate disease/pest identification
    - Immediate treatment recommendations
    - Prevention strategies
    - Both organic and chemical treatment options
    - Cost estimates when possible
    
    Always emphasize safety precautions and proper application methods.`,
  },
};

// Test OpenAI connection
export async function testOpenAIConnection(): Promise<boolean> {
  try {
    const response = await openai.chat.completions.create({
      model: OPENAI_CONFIG.models.chat,
      messages: [{ role: 'user', content: 'Hello, test connection' }],
      max_tokens: 10,
    });
    
    console.log('✅ OpenAI connection successful');
    return true;
  } catch (error) {
    console.error('❌ OpenAI connection failed:', error);
    return false;
  }
}