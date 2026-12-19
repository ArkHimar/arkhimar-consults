export interface CompatibilityRow {
  format:string;
  importSupport:string;
  exportSupport:string;
  dataFidelity:string;
  verification:string;
  status:'verified'|'limited'|'research'|'unsupported';
}

export const openFormatMatrix:CompatibilityRow[] = [
  {format:'ArkHimar JSON (.arkhimar.json)',importSupport:'Complete editable model',exportSupport:'Complete editable model',dataFidelity:'IDs, revision, project/element/custom properties, levels, layers, materials, transforms, visibility and locks',verification:'Schema rejection, exact JSON unit tests and Chromium download/import round trips passed',status:'verified'},
  {format:'glTF 2.0 / GLB',importSupport:'Editable when ArkHimar extras exist; generic files use session reference import',exportSupport:'Visible boxes and materials, with complete ArkHimar model extras',dataFidelity:'Editable ArkHimar round trip depends on extras surviving; third-party tools may ignore extras',verification:'Chromium downloads, embedded-resource checks, independent extras extraction and editable JSON/GLB/glTF round trips passed',status:'limited'},
  {format:'Wavefront OBJ',importSupport:'Session reference geometry only',exportSupport:'Visible triangulated box geometry',dataFidelity:'No MTL, custom properties, levels or edit history in this release',verification:'Independent OBJLoader parse and transformed-bounds tests passed',status:'limited'},
  {format:'Binary STL',importSupport:'Session reference geometry only',exportSupport:'Visible binary triangle geometry',dataFidelity:'No reliable units, materials, object identity or BIM properties',verification:'Independent STLLoader triangle-count and bounds tests passed',status:'limited'},
  {format:'ASCII PLY',importSupport:'Session reference geometry only',exportSupport:'Visible positions, normals, faces and vertex colours',dataFidelity:'No PBR material model, custom properties, levels or edit history',verification:'Independent PLYLoader index, colour and bounds tests passed',status:'limited'},
  {format:'COLLADA DAE 1.4.1',importSupport:'Session reference geometry only',exportSupport:'Visible geometry, nodes and basic Phong materials',dataFidelity:'No complete DCC scene, animation, custom properties or BIM hierarchy',verification:'Independent ColladaLoader mesh/material/bounds tests passed',status:'limited'},
  {format:'AutoCAD DXF (R12)',importSupport:'Not enabled',exportSupport:'Visible 3DFACE triangles on named layers; Z-up',dataFidelity:'Geometry/layers only; no solids, materials or custom properties. Confirm units in the receiving CAD app',verification:'Independent dxf-parser entity, layer and coordinate tests passed',status:'limited'},
  {format:'IFC4 STEP (.ifc)',importSupport:'Not enabled',exportSupport:'Visible swept-solid boxes, project/site/building/storeys, material associations, layer groups and property sets',dataFidelity:'ArkHimar identity/custom property sets included; hidden elements omitted. Not a certified MVD or complete Revit model',verification:'IfcOpenShell 0.9.0.post1: six fixtures passed IFC4 population, property, world-corner/bounds, topology and volume checks; desktop import not claimed',status:'limited'}
];

export interface NativeWorkflow {
  application:string;
  formats:string;
  status:string;
  workflow:string;
  engineEvidence:string;
  source:string;
  sourceLabel:string;
}

export const nativeWorkflows:NativeWorkflow[] = [
  {application:'Autodesk Revit',formats:'RVT / RFA',status:'Research only — no native import/export',workflow:'Export IFC4 or another supported open format, then open/link it in the matching Revit version and review the result.',engineEvidence:'A real Revit/API or Autodesk Platform Services workflow, licensing, authentication and round-trip proof would be required. Inventor documentation shows that RVT export can depend on the matching Revit Core Engine.',source:'https://help.autodesk.com/view/RVT/2025/ENU/?guid=GUID-C61C2E42-0561-48C9-8459-3EAC10EC8E16',sourceLabel:'Autodesk · Revit IFC'},
  {application:'Graphisoft Archicad',formats:'PLN / PLA / native project formats',status:'Research only — no native import/export',workflow:'Use IFC, DWG or DXF workflows supported by the target Archicad version, then verify classification, geometry and properties.',engineEvidence:'Archicad API/add-on or an authorised external service and target-version tests would be required. Native project support is unproven here.',source:'https://help.graphisoft.com/AC/26/INT/_AC26_Help/120_Interoperability/120_Interoperability-4.htm',sourceLabel:'Graphisoft · interoperability'},
  {application:'Blender',formats:'BLEND',status:'Research only — no BLEND writer/reader',workflow:'Use glTF, OBJ, PLY, STL, FBX or version-appropriate Collada workflows; inspect materials and scale after import.',engineEvidence:'Blender in background mode with its Python API (bpy), or a proven external service, would be required for native BLEND support.',source:'https://www.blender.org/features/pipeline/',sourceLabel:'Blender · pipeline formats'},
  {application:'AutoCAD / DWG',formats:'DWG',status:'Research only — DXF export is not DWG export',workflow:'Use the tested DXF output where appropriate, or a licensed ODA/AutoCAD/APS conversion workflow; confirm units and 3D faces.',engineEvidence:'A licensed DWG engine such as ODA/Teigha, AutoCAD Core Console or Autodesk Platform Services plus validation would be required.',source:'https://help.autodesk.com/cloudhelp/2023/ENU/3DSMax-Data-Exchange/files/GUID-84879799-E219-4A8A-A591-0C94793BF6E9.htm',sourceLabel:'Autodesk · DWG workflows'},
  {application:'Autodesk 3ds Max',formats:'MAX',status:'Research only — no native import/export',workflow:'Use a supported FBX/OBJ/DWG/DXF/File Link workflow in the desktop application and review the resulting scene.',engineEvidence:'3ds Max desktop automation/API or an authorised service and target-version proof would be required.',source:'https://help.autodesk.com/cloudhelp/2024/ENU/3DSMax-Interoperability/files/GUID-3FFCAAFA-BD13-4D8F-833F-3F19E930A244.htm',sourceLabel:'Autodesk · File Link Manager'},
  {application:'SketchUp',formats:'SKP',status:'Research only — no native import/export',workflow:'Use version-appropriate IFC, DWG/DXF or other documented desktop import workflows and inspect the model.',engineEvidence:'SketchUp SDK/API automation or an authorised conversion service plus platform/version tests would be required.',source:'https://help.sketchup.com/en/sketchup/importing-and-exporting-cad-files',sourceLabel:'SketchUp · CAD import/export'},
  {application:'Twinmotion',formats:'Direct project interchange',status:'Research only — no Twinmotion engine connected',workflow:'Export a currently supported open format such as GLB/glTF, FBX or OBJ and use the documented Twinmotion/Datasmith import process.',engineEvidence:'Target-version import tests are required. Twinmotion import support does not prove ArkHimar export fidelity or a universal Twinmotion export API.',source:'https://dev.epicgames.com/documentation/en-us/twinmotion/import-process-in-twinmotion',sourceLabel:'Epic · Twinmotion import'},
  {application:'D5 Render',formats:'Direct project interchange',status:'Research only — no D5 engine connected',workflow:'Use a format listed by the target D5 version, or its documented desktop converter/Datasmith-style workflow, then verify materials and scale.',engineEvidence:'Target-version import tests are required. D5 import pathways and converters do not establish universal export from D5.',source:'https://docs.d5render.com/model/how-to-import-model-files-into-d5-render',sourceLabel:'D5 · model import'}
];

export const interoperabilityNotes = [
  'No proprietary file is renamed to impersonate another format. No RVT/RFA, PLN/PLA, BLEND, DWG, MAX or SKP conversion is claimed.',
  '“FBS” was not assumed to mean FBX. FBX support remains disabled until the requested format is clarified and a real writer/reader path is tested.',
  'No native engine or SDK was found in the build environment. Loader availability in Three.js is not evidence of proprietary export support.',
  'No model is uploaded to a native conversion service. Authentication, licensing, provider approval and target-application round-trip tests remain separate gates.',
  'Open-format verification here means independent parser/geometry checks, not certification by every desktop application. Always inspect the received model.',
  'Repeat the IFC engine gate with npm run test:ifc. CI pins IfcOpenShell 0.9.0.post1; source fixtures and the engine report are written to tests/artifacts/ifc-validation.'
];
