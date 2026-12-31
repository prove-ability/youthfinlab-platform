/** Teacher-led OX travels on the class's existing private room. */
export type LiveOxAction = "status" | "prepare" | "start" | "end";
export type LiveOxPhase = "idle" | "lobby" | "playing" | "result";
export type LiveOxPad = "O" | "X";
export interface LiveOxQuestion {
  id: string;
  prompt: string;
  answer: LiveOxPad;
  explanation: string;
  rewardAmount: number;
}
export interface LiveOxRequest {
  action: LiveOxAction;
  version?: string;
  mapTheme?: "campus" | "yeouido";
  questions?: LiveOxQuestion[];
}
export interface LiveOxState {
  phase: LiveOxPhase;
  version: string;
  serverNow: number;
  startsAt: number;
  endsAt: number;
  number: number;
  quizId: string;
  prompt: string;
}
export interface TeacherOxState extends LiveOxState {
  connected: number;
  participants: number;
  answered: number;
  result: null | {
    O: number; X: number; missed: number; correct: number;
    answer: LiveOxPad; explanation: string;
  };
}
export type TeacherOxResponse =
  | { success: true; state: TeacherOxState }
  | { success: false; message: string };
export interface StudentOxState extends LiveOxState {
  resume?: { x: number; y: number };
  result: null | {
    answer: LiveOxPad;
    explanation: string;
    pad: LiveOxPad | null;
    receipt: null | {
      id: string;
      readyAt: number;
      signature: string;
      livePad: LiveOxPad | null;
      liveAnswer: LiveOxPad;
      baseReward: number;
      liveExplanation: string;
    };
  };
}
