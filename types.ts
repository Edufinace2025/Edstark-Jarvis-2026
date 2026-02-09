
export interface Transcription {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export enum JarvisState {
  IDLE = 'IDLE',
  LISTENING = 'LISTENING',
  THINKING = 'THINKING',
  SPEAKING = 'SPEAKING',
  OFFLINE = 'OFFLINE'
}
