export type ColorId = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange' | 'cyan' | 'pink';
export type Side = 'top' | 'bottom' | 'left' | 'right';
export type Axis = 'h' | 'v';
export type Cell = [number, number];
export type Feature = 'walls' | 'arrows' | 'ice' | 'lock' | 'layer' | 'shutter' | 'link' | 'bomb';

export interface Block {
  id: string;
  color: ColorId;
  /** Offsets from (x, y); the minimum offset on each axis is 0. */
  cells: Cell[];
  x: number;
  y: number;
  /** If set, the block only slides along this axis. */
  axis?: Axis;
  /** Frozen until this many other blocks have left the board. */
  ice: number;
  /** Carries the key that opens every locked block. */
  key?: boolean;
  locked?: boolean;
  /** Second layer: the colour revealed after the first exit. */
  inner?: ColorId;
  /** Id of the block this one is chained to; they slide together. */
  link?: string;
  /** Moves left before it explodes. */
  bomb?: number;
}

export interface Gate {
  side: Side; at: number; len: number; color: ColorId;
  /** Grid line of the door; left out when it sits on the outer edge of the rectangle. */
  line?: number;
  /** Opens and closes every this many moves. */
  shutter?: number;
}

export interface BoardState {
  w: number;
  h: number;
  walls: Set<number>;
  /** Cells outside the board outline. */
  holes?: Set<number>;
  blocks: Block[];
  gates: Gate[];
  /** Completed moves; drives shutter gates. */
  moves: number;
}

export interface LevelData {
  id: number;
  time: number;
  w: number;
  h: number;
  walls: number[];
  holes?: number[];
  blocks: Block[];
  gates: Gate[];
}
