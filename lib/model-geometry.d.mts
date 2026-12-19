import type * as THREE from 'three';
import type {BoxModel,ModelElement,ModelMaterial} from './model-data.mjs';
export type CoordinateSystem = 'Y_UP'|'Z_UP';
export interface ElementGeometry {element:ModelElement;material:ModelMaterial;geometry:THREE.BoxGeometry}
export interface GeometryArrays {positions:number[];normals:number[];indices:number[]}
export declare function elementMatrix(element:ModelElement,rotationOnly?:boolean):THREE.Matrix4;
export declare function createElementGeometry(element:ModelElement):THREE.BoxGeometry;
export declare function visibleModelGeometry(model:BoxModel):ElementGeometry[];
export declare function geometryArrays(geometry:THREE.BufferGeometry,coordinates?:CoordinateSystem):GeometryArrays;
export declare function convertVector(vector:THREE.Vector3,coordinates?:CoordinateSystem):THREE.Vector3;
export declare function geometryTriangleCount(model:BoxModel):number;
export declare function disposeModelGeometry(items:ElementGeometry[]):void;
export declare function elementBounds(element:ModelElement):{min:[number,number,number];max:[number,number,number]};
export declare function actualFootprint(element:ModelElement):{width:number;depth:number;height:number};
