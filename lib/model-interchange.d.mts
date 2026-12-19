import type {BoxModel} from './model-data.mjs';
export declare function boxModelObj(model:BoxModel):string;
export declare function boxModelStl(model:BoxModel):Uint8Array;
export declare function boxModelPly(model:BoxModel):string;
export declare function boxModelDae(model:BoxModel):string;
export declare function boxModelDxf(model:BoxModel):string;
export declare function interchangeSummary(model:BoxModel):{elements:number;triangles:number;hidden:number};
