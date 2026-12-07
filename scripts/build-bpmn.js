// Generates docs/bpmn/replenish-to-store.bpmn — a BPMN 2.0 collaboration (pools, lanes, message flows)
// with diagram layout, so it opens in bpmn.io / Camunda Modeler and renders in the report.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'bpmn', 'replenish-to-store.bpmn');

// Lanes of the store pool (y ranges)
const LANES = [
  { id: 'Lane_AI', name: 'AI Agent', y: 0, h: 180 },
  { id: 'Lane_Manager', name: 'Store Manager', y: 180, h: 180 },
  { id: 'Lane_System', name: 'Inventory System (in-house)', y: 360, h: 180 },
  { id: 'Lane_Warehouse', name: 'Warehouse Staff', y: 540, h: 180 },
];
const POOL = { x: 0, y: 0, w: 2420, h: 720 };
const SUP_POOL = { x: 940, y: 780, w: 460, h: 150 };
const SIZE = { task: [120, 80], gateway: [50, 50], event: [36, 36] };

// element: [id, type, name, centerX, centerY, lane|'supplier', extra]
const N = [
  ['Start', 'startEvent', 'Hourly check or low-stock sale', 80, 90, 'Lane_AI', 'timer'],
  ['T_Monitor', 'serviceTask', 'Monitor stock and demand', 200, 90, 'Lane_AI'],
  ['G_Need', 'exclusiveGateway', 'Replenishment needed?', 340, 90, 'Lane_AI'],
  ['End_None', 'endEvent', 'No action', 340, 155, 'Lane_AI'],
  ['T_Cart', 'serviceTask', 'Generate replenishment cart (quantities + reasons)', 470, 90, 'Lane_AI'],
  ['T_Review', 'userTask', 'Review and modify cart', 600, 280, 'Lane_Manager'],
  ['G_Approve', 'exclusiveGateway', 'Approve?', 740, 280, 'Lane_Manager'],
  ['End_Reject', 'endEvent', 'Rejected', 740, 335, 'Lane_Manager'],
  ['T_CreatePO', 'serviceTask', 'Create one PO per supplier', 860, 450, 'Lane_System'],
  ['T_Email', 'sendTask', 'Write and send PO email', 1000, 90, 'Lane_AI'],
  ['S_Ship', 'task', 'Process order and ship', 1060, 855, 'supplier'],
  ['S_Msg', 'sendTask', 'Send confirmation / shipping / delay message', 1260, 855, 'supplier'],
  ['T_Interpret', 'receiveTask', 'Interpret supplier message', 1260, 90, 'Lane_AI'],
  ['T_Validate', 'serviceTask', 'Validate and update status, ETA, delay flag', 1400, 450, 'Lane_System'],
  ['G_Delivered', 'exclusiveGateway', 'Delivered?', 1540, 450, 'Lane_System'],
  ['T_Receive', 'userTask', 'Receive items: count and check condition', 1660, 630, 'Lane_Warehouse'],
  ['T_Claim', 'serviceTask', 'Check discrepancies and draft supplier claim', 1800, 90, 'Lane_AI'],
  ['T_Storage', 'serviceTask', 'Recommend storage location', 1950, 90, 'Lane_AI'],
  ['T_Scan', 'userTask', 'Scan barcode and confirm storage', 2080, 630, 'Lane_Warehouse'],
  ['T_Update', 'serviceTask', 'Update inventory and dashboard', 2220, 450, 'Lane_System'],
  ['End_Done', 'endEvent', 'Goods stored', 2360, 450, 'Lane_System'],
];
// sequence flows: [id, from, to, name, waypoints]
const F = [
  ['F1', 'Start', 'T_Monitor', '', [[98, 90], [140, 90]]],
  ['F2', 'T_Monitor', 'G_Need', '', [[260, 90], [315, 90]]],
  ['F3', 'G_Need', 'End_None', 'No', [[340, 115], [340, 137]]],
  ['F4', 'G_Need', 'T_Cart', 'Yes', [[365, 90], [410, 90]]],
  ['F5', 'T_Cart', 'T_Review', '', [[470, 130], [470, 280], [540, 280]]],
  ['F6', 'T_Review', 'G_Approve', '', [[660, 280], [715, 280]]],
  ['F7', 'G_Approve', 'T_Review', 'No, modify', [[740, 255], [740, 215], [600, 215], [600, 240]]],
  ['F8', 'G_Approve', 'End_Reject', 'Reject', [[740, 305], [740, 317]]],
  ['F9', 'G_Approve', 'T_CreatePO', 'Approve', [[765, 280], [860, 280], [860, 410]]],
  ['F10', 'T_CreatePO', 'T_Email', '', [[920, 450], [1000, 450], [1000, 130]]],
  ['F11', 'T_Interpret', 'T_Validate', '', [[1320, 90], [1400, 90], [1400, 410]]],
  ['F12', 'T_Validate', 'G_Delivered', '', [[1460, 450], [1515, 450]]],
  ['F13', 'G_Delivered', 'T_Validate', 'No, await next message', [[1540, 475], [1540, 515], [1400, 515], [1400, 490]]],
  ['F14', 'G_Delivered', 'T_Receive', 'Yes', [[1565, 450], [1660, 450], [1660, 590]]],
  ['F15', 'T_Receive', 'T_Claim', '', [[1720, 630], [1800, 630], [1800, 130]]],
  ['F16', 'T_Claim', 'T_Storage', '', [[1860, 90], [1890, 90]]],
  ['F17', 'T_Storage', 'T_Scan', '', [[2010, 90], [2080, 90], [2080, 590]]],
  ['F18', 'T_Scan', 'T_Update', '', [[2140, 630], [2220, 630], [2220, 490]]],
  ['F19', 'T_Update', 'End_Done', '', [[2280, 450], [2342, 450]]],
];
const SF = [['SF1', 'S_Ship', 'S_Msg', '', [[1120, 855], [1200, 855]]]];
// message flows
const M = [
  ['MF1', 'T_Email', 'S_Ship', 'Purchase order email', [[1060, 90], [1060, 815]]],
  ['MF2', 'S_Msg', 'T_Interpret', 'Supplier message', [[1260, 815], [1260, 130]]],
];

// explicit label positions [x, y, w, h] where the default placement would overlap
const LABELS = {
  Start: [52, 112, 60, 28],
  G_Need: [300, 30, 80, 28], End_None: [364, 148, 50, 14], F3: [346, 116, 20, 14],
  G_Approve: [770, 236, 50, 14], End_Reject: [764, 328, 50, 14], F8: [748, 300, 40, 14],
  G_Delivered: [1510, 404, 60, 14],
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const kind = (t) => (t.endsWith('Task') || t === 'task' ? 'task' : t.includes('Gateway') ? 'gateway' : 'event');
const bounds = (n) => { const [w, h] = SIZE[kind(n[1])]; return { x: n[3] - w / 2, y: n[4] - h / 2, w, h }; };
const incoming = (id, flows) => flows.filter((f) => f[2] === id).map((f) => `<bpmn:incoming>${f[0]}</bpmn:incoming>`).join('');
const outgoing = (id, flows) => flows.filter((f) => f[1] === id).map((f) => `<bpmn:outgoing>${f[0]}</bpmn:outgoing>`).join('');
const node = (n, flows) => `<bpmn:${n[1]} id="${n[0]}" name="${esc(n[2])}">${incoming(n[0], flows)}${outgoing(n[0], flows)}${n[6] === 'timer' ? '<bpmn:timerEventDefinition id="Timer_1" />' : ''}</bpmn:${n[1]}>`;
const seq = (f) => `<bpmn:sequenceFlow id="${f[0]}" name="${esc(f[3])}" sourceRef="${f[1]}" targetRef="${f[2]}" />`;
const label = (id) => (LABELS[id] ? `<bpmndi:BPMNLabel><dc:Bounds x="${LABELS[id][0]}" y="${LABELS[id][1]}" width="${LABELS[id][2]}" height="${LABELS[id][3]}" /></bpmndi:BPMNLabel>` : '');
const shape = (id, b, extra = '') => `<bpmndi:BPMNShape id="${id}_di" bpmnElement="${id}"${extra}><dc:Bounds x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" />${label(id)}</bpmndi:BPMNShape>`;
const edge = (f) => `<bpmndi:BPMNEdge id="${f[0]}_di" bpmnElement="${f[0]}">${f[4].map(([x, y]) => `<di:waypoint x="${x}" y="${y}" />`).join('')}${label(f[0])}</bpmndi:BPMNEdge>`;

const storeNodes = N.filter((n) => n[5] !== 'supplier');
const supNodes = N.filter((n) => n[5] === 'supplier');

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  id="Definitions_StockPilot" targetNamespace="http://stockpilot.example/bpmn" exporter="StockPilot build-bpmn.js" exporterVersion="1.0">
  <bpmn:collaboration id="Collaboration_1">
    <bpmn:participant id="P_Store" name="Retail Store — Replenish-to-Store (StockPilot)" processRef="Process_Store" />
    <bpmn:participant id="P_Supplier" name="Supplier" processRef="Process_Supplier" />
    ${M.map((m) => `<bpmn:messageFlow id="${m[0]}" name="${esc(m[3])}" sourceRef="${m[1]}" targetRef="${m[2]}" />`).join('\n    ')}
  </bpmn:collaboration>
  <bpmn:process id="Process_Store" isExecutable="false">
    <bpmn:laneSet id="LaneSet_1">
      ${LANES.map((l) => `<bpmn:lane id="${l.id}" name="${esc(l.name)}">${storeNodes.filter((n) => n[5] === l.id).map((n) => `<bpmn:flowNodeRef>${n[0]}</bpmn:flowNodeRef>`).join('')}</bpmn:lane>`).join('\n      ')}
    </bpmn:laneSet>
    ${storeNodes.map((n) => node(n, F)).join('\n    ')}
    ${F.map(seq).join('\n    ')}
  </bpmn:process>
  <bpmn:process id="Process_Supplier" isExecutable="false">
    ${supNodes.map((n) => node(n, SF)).join('\n    ')}
    ${SF.map(seq).join('\n    ')}
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diagram_1">
    <bpmndi:BPMNPlane id="Plane_1" bpmnElement="Collaboration_1">
      ${shape('P_Store', POOL, ' isHorizontal="true"')}
      ${LANES.map((l) => shape(l.id, { x: POOL.x + 30, y: l.y, w: POOL.w - 30, h: l.h }, ' isHorizontal="true"')).join('\n      ')}
      ${shape('P_Supplier', SUP_POOL, ' isHorizontal="true"')}
      ${N.map((n) => shape(n[0], bounds(n), n[1].includes('Gateway') ? ' isMarkerVisible="true"' : '')).join('\n      ')}
      ${[...F, ...SF, ...M].map(edge).join('\n      ')}
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, xml);
console.log('Wrote docs/bpmn/replenish-to-store.bpmn');
