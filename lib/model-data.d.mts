export type ModelPropertyValue = string | number | boolean;
export type ModelProperties = Record<string, ModelPropertyValue>;
export interface ModelVector3 { x: number; y: number; z: number }
export interface ModelLevel { id: string; name: string; elevation: number; height: number }
export interface ModelLayer { id: string; name: string; color: string; visible: boolean; locked: boolean }
export interface ModelMaterial { id: string; name: string; description: string; color: string; roughness: number; metalness: number; opacity: number }
export interface ModelElement {
  id: string;
  name: string;
  kind: 'box';
  category: string;
  typeName: string;
  ifcClass: string;
  description: string;
  levelId: string;
  layerId: string;
  materialId: string;
  /** Centre-point position in metres. */
  position: ModelVector3;
  /** Euler rotation in degrees. */
  rotation: ModelVector3;
  /** Unscaled box dimensions in metres. */
  dimensions: ModelVector3;
  /** Non-destructive multipliers applied to dimensions. */
  scale: ModelVector3;
  visible: boolean;
  locked: boolean;
  properties: ModelProperties;
  createdAt: string;
  updatedAt: string;
}
export interface BoxModel {
  schema: 'arkhimar.box-model';
  version: 1;
  id: string;
  revision: number;
  name: string;
  description: string;
  author: string;
  units: 'm';
  gridSize: number;
  snapEnabled: boolean;
  properties: ModelProperties;
  levels: ModelLevel[];
  layers: ModelLayer[];
  materials: ModelMaterial[];
  elements: ModelElement[];
  createdAt: string;
  updatedAt: string;
}
export interface BoxModelEnvelope { product: string; schema: 'arkhimar.box-model'; version: 1; notice: string; model: BoxModel }
export function modelId(prefix?: string): string;
export function createBoxModel(name?: string, starter?: boolean): BoxModel;
export function createBoxElement(model: BoxModel, patch?: Partial<ModelElement>): ModelElement;
export function normaliseBoxModel(input: unknown): BoxModel;
export function touchBoxModel(model: BoxModel): BoxModel;
export function actualDimensions(element: ModelElement): ModelVector3;
export function serializeBoxModel(model: BoxModel): string;
export function parseBoxModel(text: string): BoxModel;
export function boxModelScheduleCsv(model: BoxModel): string;
