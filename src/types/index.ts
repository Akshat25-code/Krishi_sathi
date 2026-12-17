// Core AI-Powered Advisory Types

export interface ConversationManager {
  startConversation(farmerId: string, language: string): ConversationSession;
  sendMessage(sessionId: string, message: Message): Promise<Response>;
  getHistory(farmerId: string, limit?: number): ConversationHistory[];
  endConversation(sessionId: string): void;
}

export interface Message {
  id: string;
  type: 'text' | 'voice' | 'image';
  content: string | Buffer;
  timestamp: Date;
  language: string;
}

export interface Response {
  id: string;
  content: string;
  type: 'text' | 'voice' | 'both';
  confidence: number;
  sources?: string[];
  followUpSuggestions?: string[];
}

export interface ConversationSession {
  id: string;
  farmerId: string;
  startTime: Date;
  endTime?: Date;
  language: string;
  messageCount: number;
  status: 'active' | 'ended' | 'paused';
}

export interface AIProcessor {
  processQuery(query: string, context: FarmerContext): Promise<AIResponse>;
  enhanceWithDomainKnowledge(query: string): Promise<string>;
  generateResponse(processedQuery: string, context: FarmerContext): Promise<string>;
  validateResponse(response: string, context: FarmerContext): boolean;
}

export interface Activity {
  id?: string;
  type: string;
  description?: string;
  date?: Date;
  status?: string;
}

export interface FarmerContext {
  farmerId: string;
  location: Location;
  crops: Crop[];
  farmSize: number;
  currentSeason: string;
  recentActivities: Activity[];
  preferences: UserPreferences;
  conversationHistory: ConversationSummary;
}

export interface Location {
  latitude: number;
  longitude: number;
  district: string;
  state: string;
  country: string;
  timezone: string;
}

export interface Crop {
  id: string;
  type: string;
  variety: string;
  plantingDate: Date;
  expectedHarvestDate: Date;
  area: number;
  currentStage: string;
}

export interface UserPreferences {
  language: 'hindi' | 'english';
  voiceEnabled: boolean;
  notificationSettings: NotificationSettings;
  advisoryStyle: 'detailed' | 'concise';
}

export interface NotificationSettings {
  pushEnabled: boolean;
  smsEnabled: boolean;
  emailEnabled: boolean;
  quietHours: {
    start: string;
    end: string;
  };
}

export interface AIResponse {
  response: string;
  confidence: number;
  sources: string[];
  actionItems: ActionItem[];
  followUpQuestions: string[];
}

export interface ActionItem {
  id: string;
  action: string;
  priority: 'low' | 'medium' | 'high';
  timeframe: string;
  resources?: string[];
}

export interface ConversationHistory {
  sessionId: string;
  messages: Message[];
  startTime: Date;
  endTime?: Date;
  summary: string;
}

export interface ConversationSummary {
  recentTopics: string[];
  commonQuestions: string[];
  farmerExpertise: string;
  preferredAdviceStyle: string;
}

// Re-export Smart Farming Intelligence types
export * from './intelligence';