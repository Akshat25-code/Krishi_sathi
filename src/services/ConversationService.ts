import { 
  ConversationManager, 
  ConversationSession, 
  Message, 
  Response, 
  ConversationHistory 
} from '../types';
import { v4 as uuidv4 } from 'uuid';
import { redisClient } from '../config/database';

export class ConversationService implements ConversationManager {
  private activeSessions: Map<string, ConversationSession> = new Map();

  startConversation(farmerId: string, language: string): ConversationSession {
    const session: ConversationSession = {
      id: uuidv4(),
      farmerId,
      startTime: new Date(),
      language,
      messageCount: 0,
      status: 'active',
    };

    this.activeSessions.set(session.id, session);
    
    // Cache session in Redis
    this.cacheSession(session);
    
    console.log(`🗣️ Started conversation ${session.id} for farmer ${farmerId}`);
    return session;
  }

  async sendMessage(sessionId: string, message: Message): Promise<Response> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    // Update session message count
    session.messageCount++;
    this.activeSessions.set(sessionId, session);

    // For now, return a simple response
    // This will be enhanced with AI processing in the next task
    const response: Response = {
      id: uuidv4(),
      content: `Thank you for your message. I'm here to help with your farming questions. (Message received: ${message.content})`,
      type: 'text',
      confidence: 0.8,
      sources: ['AI Krishi Saathi Knowledge Base'],
      followUpSuggestions: [
        'Tell me about your crops',
        'What farming challenges are you facing?',
        'Ask about weather conditions',
      ],
    };

    console.log(`💬 Processed message in session ${sessionId}`);
    return response;
  }

  getHistory(farmerId: string, limit: number = 10): ConversationHistory[] {
    // This will be implemented with database queries
    // For now, return empty array
    console.log(`📚 Retrieving conversation history for farmer ${farmerId}`);
    return [];
  }

  endConversation(sessionId: string): void {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      session.status = 'ended';
      session.endTime = new Date();
      
      // Remove from active sessions
      this.activeSessions.delete(sessionId);
      
      console.log(`🏁 Ended conversation ${sessionId}`);
    }
  }

  private async cacheSession(session: ConversationSession): Promise<void> {
    try {
      await redisClient.setEx(
        `session:${session.id}`,
        3600, // 1 hour TTL
        JSON.stringify(session)
      );
    } catch (error) {
      console.error('Error caching session:', error);
    }
  }

  // Get active session count for monitoring
  getActiveSessionCount(): number {
    return this.activeSessions.size;
  }

  // Get session by ID
  getSession(sessionId: string): ConversationSession | undefined {
    return this.activeSessions.get(sessionId);
  }
}