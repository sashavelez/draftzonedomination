
export enum TileType {
  SUBJECT = 'SUBJECT',
  BONUS = 'BONUS',
  EMPTY = 'EMPTY',
  MYSTERY = 'MYSTERY',
  START = 'START',
  CONQUEST_CENTER = 'CONQUEST_CENTER'
}

export enum ZoneType {
  CRITICAL_THINKING = 'Critical Thinking',
  MEMORY = 'Memory',
  CREATIVITY = 'Creativity',
  MOTOR = 'Motor',
}

export interface Node {
  id: string;
  x: number;
  y: number;
  type: TileType;
  zone: ZoneType | 'CORE' | 'NEUTRAL';
  hexIds: string[]; 
  isCorner: boolean;
  isInnerPath?: boolean; 
}

export interface Edge {
  from: string;
  to: string;
}

export interface HexTile {
  id: string;
  q: number;
  r: number;
  zone: ZoneType | 'CORE' | 'NEUTRAL';
  center: { x: number; y: number };
  centerNodeId: string;
  nodeIds: string[];
}

export interface Player {
  id: number;
  name: string;
  avatar: string;
  color: string;
  currentNodeId: string;
  previousNodeId: string | null;
  zonePoints: number;
  conqueredZones: ZoneType[];
  inventory: string[];
}

export interface Question {
  subject: string;
  difficulty: number;
  question: string;
  answer: string;
}

export interface MysteryEvent {
  title: string;
  description: string;
  effectType: 'POINTS' | 'MOVE' | 'NONE' | 'POWERUP';
  value: number;
}

export type GamePhase = 'START' | 'SETUP' | 'MAP_EDITOR' | 'MAP_CUSTOMIZATION' | 'BOARD' | 'DICE_ROLLING' | 'QUESTION' | 'MYSTERY_EVENT' | 'ZONE_CONQUEST' | 'WIN_SCREEN';

export const ZONE_COSTS: Record<ZoneType, number> = {
  [ZoneType.CRITICAL_THINKING]: 5,
  [ZoneType.MEMORY]: 5,
  [ZoneType.CREATIVITY]: 5,
  [ZoneType.MOTOR]: 8,
};
