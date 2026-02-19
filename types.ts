
export enum Sender {
  USER = 'USER',
  AI = 'AI'
}

export interface Message {
  id: string;
  sender: Sender;
  text: string;
  timestamp: Date;
  isLeadSummary?: boolean;
}

export interface ServiceInfo {
  id: string;
  title: string;
  description: string;
  icon: string;
  features: string[];
  details?: string;
}
