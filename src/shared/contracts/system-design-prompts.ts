/** Classic system design interview prompts (docs/PHASE-4-PLAN.md M4). */
export interface SystemDesignPrompt {
  id: string;
  title: string;
  prompt: string;
}

export const SYSTEM_DESIGN_PROMPTS: readonly SystemDesignPrompt[] = [
  {
    id: 'url-shortener',
    title: 'URL shortener',
    prompt: 'Design a URL shortener (like bit.ly) that supports shortening and redirecting.',
  },
  {
    id: 'chat-app',
    title: 'Chat app',
    prompt: 'Design a real-time chat app like Slack or WhatsApp.',
  },
  {
    id: 'feed',
    title: 'Social media feed',
    prompt: 'Design a scalable social media feed, like Instagram or Twitter.',
  },
  {
    id: 'rate-limiter',
    title: 'Rate limiter',
    prompt: 'Design a rate limiter (like Amazon’s) with high availability.',
  },
  {
    id: 'task-queue',
    title: 'Distributed task queue',
    prompt: 'Design a distributed task queue, like Celery or Resque.',
  },
  {
    id: 'kv-store',
    title: 'Distributed key-value store',
    prompt: 'Design a distributed key-value store, like DynamoDB.',
  },
  {
    id: 'file-sharing',
    title: 'File sharing',
    prompt: 'Design a scalable file sharing service, like Google Drive.',
  },
  {
    id: 'message-queue',
    title: 'Message queue',
    prompt: 'Design a durable message queue, like Kafka or RabbitMQ.',
  },
];
