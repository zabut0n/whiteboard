export interface Point {
  x: number;
  y: number;
}

export type PaperStyle = 'blank' | 'grid' | 'dots';

export type ToolType =
  | 'select'
  | 'pan'
  | 'pen'
  | 'marker'
  | 'eraser'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'card'
  | 'text';

export interface StrokeElement {
  id: string;
  type: 'stroke';
  points: Point[];
  color: string;
  width: number;
  opacity: number;
  isLine: boolean;
}

export interface ShapeElement {
  id: string;
  type: 'shape';
  shapeKind: 'rect' | 'ellipse' | 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
}

export interface CardElement {
  id: string;
  type: 'card';
  variant: 'sticky' | 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  bgColor: string;
  textColor: string;
  fontSize: number;
}

export type BoardElement = StrokeElement | ShapeElement | CardElement;

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
}

export interface Board {
  id: string;
  title: string;
  folderId: string | null;
  paperStyle: PaperStyle;
  elements: BoardElement[];
  createdAt: number;
  updatedAt: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface WorkspaceData {
  folders: Folder[];
  boards: Board[];
  activeBoardId: string;
}
