import { draggedShapeBounds, zoomFromBoardWheel } from "../lib/sketchboard.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyBoard,
  newShape,
  validateBoard,
  duplicateSelection,
} from "../lib/sketchboard.ts";

test("board restores geometry, text, styles, viewport and connection ends", () => {
  const a = newShape("rounded", -320, 40),
    b = newShape("ellipse", 230, 95);
  a.data.text = "Studium\nPrüfungen";
  a.data.bold = true;
  a.zIndex = 3;
  const board = {
    ...emptyBoard(),
    nodes: [a, b],
    viewport: { x: 120, y: -100, zoom: 0.7 },
    edges: [
      {
        id: "connection",
        source: a.id,
        target: b.id,
        sourceHandle: "right",
        targetHandle: "left",
        type: "default",
        style: { stroke: "#888888", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed" as const },
      },
    ],
  };
  const restored = validateBoard(JSON.parse(JSON.stringify(board)));
  assert.equal(restored.nodes[0].data.text, a.data.text);
  assert.equal(restored.nodes[0].zIndex, 3);
  assert.deepEqual(restored.viewport, board.viewport);
  assert.equal(restored.edges[0].target, b.id);
});
test("selection and transient renderer fields are not persisted", () => {
  const n = { ...newShape("sticky", 0, 0), selected: true, dragging: true };
  const clean = validateBoard({ ...emptyBoard(), nodes: [n] }).nodes[0];
  assert.equal(clean.selected, undefined);
  assert.equal(clean.dragging, undefined);
});
test("copy group remaps internal edges and excludes connections to other groups", () => {
  const a = newShape("rectangle", 0, 0),
    b = newShape("text", 200, 30),
    c = newShape("diamond", 800, 40);
  const edges = [
    { id: "a", source: a.id, target: b.id },
    { id: "b", source: b.id, target: c.id },
  ];
  const copied = duplicateSelection([a, b], edges);
  assert.equal(copied.edges.length, 1);
  assert.equal(copied.edges[0].source, copied.nodes[0].id);
  assert.equal(copied.edges[0].target, copied.nodes[1].id);
  assert.notEqual(copied.nodes[0].id, a.id);
  assert.equal(copied.nodes[0].position.x, 30);
});
test("rejects corrupt geometry, dangling edges, duplicate ids and unsafe style content", () => {
  const a = newShape("rounded", 0, 0);
  assert.throws(() => validateBoard({ ...emptyBoard(), nodes: [a, a] }));
  assert.throws(() =>
    validateBoard({ ...emptyBoard(), nodes: [{ ...a, width: NaN }] }),
  );
  assert.throws(() =>
    validateBoard({
      ...emptyBoard(),
      nodes: [{ ...a, data: { ...a.data, fill: "url(https://example.com)" } }],
    }),
  );
  assert.throws(() =>
    validateBoard({
      ...emptyBoard(),
      nodes: [a],
      edges: [{ id: "bad", source: a.id, target: "missing" }],
    }),
  );
});
test("line endpoints and caption formatting survive persistence", () => {
  const first = newShape("rectangle", 10, 10);
  const second = newShape("rectangle", 220, 10);
  const base = {
    source: first.id,
    target: second.id,
    sourceHandle: "right",
    targetHandle: "left",
    style: { stroke: "#888888", strokeWidth: 2 },
  };
  const primary = { ...base, id: "main-line" };
  const branch = {
    ...base,
    id: "branch",
    target: "line:main-line",
    data: {
      targetOffset: 0.82,
      caption: { text: "Bezug", angle: 90, background: "#ffeecc" },
    },
  };
  const third = {
    ...base,
    id: "line-link",
    source: "line:branch",
    target: "line:main-line",
  };
  const restored = validateBoard({
    ...emptyBoard(),
    nodes: [first, second],
    edges: [primary, branch, third],
  });
  assert.equal(restored.edges[2].source, "line:branch");
  assert.equal(restored.edges[1].data?.targetOffset, 0.82);
  assert.equal(
    (restored.edges[1].data?.caption as { angle: number }).angle,
    90,
  );
  assert.equal(
    (restored.edges[1].data?.caption as { background: string }).background,
    "#ffeecc",
  );
  assert.throws(() => validateBoard({ ...restored, edges: [branch, third] }));
});

test("curved shapes and folders survive a round trip", () => {
  const board = emptyBoard();
  const polygon = newShape("polygon", 0, 0);
  polygon.data.points = [
    [0, 0],
    [100, 0],
    [100, 100],
  ];
  polygon.data.curved = true;
  const folder = newShape("folder", 0, 0);
  folder.data.text = "Reise";
  const saved = validateBoard({ ...board, nodes: [polygon, folder] });
  assert.equal(saved.nodes[0].data.curved, true);
  assert.equal(saved.nodes[1].data.kind, "folder");
  assert.equal(saved.nodes[1].data.text, "Reise");
});

test("group representations and jump destinations survive saving", () => {
  const node = newShape("rectangle", 0, 0);
  node.data.representGroup = "group-1";
  node.data.jumps = [
    {
      id: "jump-1",
      label: "Weiter",
      tab: "main",
      point: { x: 25, y: 72 },
      sourceGroup: "group-2",
    },
  ];
  const restored = validateBoard({ ...emptyBoard(), nodes: [node] });
  assert.equal(restored.nodes[0].data.representGroup, "group-1");
  assert.deepEqual(restored.nodes[0].data.jumps, node.data.jumps);
});

test("border patterns survive persistence without rejecting older zoom levels", () => {
  const node = newShape("rounded", 0, 0);
  node.data.borderStyle = "wavy";
  const board = emptyBoard();
  const stored = validateBoard({
    ...board,
    nodes: [node],
    viewport: { ...board.viewport, zoom: 0.000001 },
  });
  assert.equal(stored.nodes[0].data.borderStyle, "wavy");
  assert.equal(stored.viewport.zoom, 0.000001);
});

test("a jump button on empty canvas retains its exact source position", () => {
  const source = newShape("jump-anchor", 42, 61, "transparent", 24, 24);
  source.data.jumps = [
    {
      id: "jump",
      label: "Ziel",
      tab: "main",
      point: { x: 20, y: 30 },
      sourceOffset: { x: 0, y: 0 },
    },
  ];
  const restored = validateBoard({ ...emptyBoard(), nodes: [source] });
  assert.deepEqual(restored.nodes[0].position, { x: 42, y: 61 });
  assert.deepEqual(restored.nodes[0].data.jumps, source.data.jumps);
});

test("connections to empty canvas retain their endpoints and formatting", () => {
  const origin = newShape("rectangle", 20, 20);
  origin.data.rotation = 45;
  const point = newShape("connection-anchor", 160, 210, "transparent", 10, 10);
  const link = newShape("media", 0, 0);
  link.data.media = { kind: "link", url: "https://", name: "Webadresse" };
  const saved = validateBoard({
    ...emptyBoard(),
    nodes: [origin, point, link],
    edges: [
      {
        id: "edge",
        source: origin.id,
        target: point.id,
        sourceHandle: "bottom",
        targetHandle: "left",
        type: "straight",
        data: { sourceOffset: 0.4 },
        style: { stroke: "#aa3311", strokeWidth: 8, strokeDasharray: "7 5" },
      },
    ],
  });
  assert.equal(saved.nodes[0].data.rotation, 45);
  assert.equal(saved.nodes[1].data.kind, "connection-anchor");
  assert.deepEqual(saved.nodes[2].data.media, link.data.media);
  assert.equal(saved.edges[0].data?.sourceOffset, 0.4);
  assert.equal(saved.edges[0].style?.strokeDasharray, "7 5");
});

test("wheel notches zoom while precision trackpad scrolling pans", () => {
  const wheel = {ctrlKey:false,deltaMode:0,deltaX:0,deltaY:100};
  assert.equal(zoomFromBoardWheel(wheel),true);
  assert.equal(zoomFromBoardWheel({...wheel,deltaY:-120}),true);
  assert.equal(zoomFromBoardWheel({...wheel,deltaMode:1,deltaY:-3}),true);
  assert.equal(zoomFromBoardWheel({...wheel,deltaY:25.75}),false);
  assert.equal(zoomFromBoardWheel({...wheel,deltaX:20}),false);
  assert.equal(zoomFromBoardWheel({...wheel,ctrlKey:true,deltaY:5}),true);
});

test("object comments survive board validation without changing element text", () => {
  const board=emptyBoard();
  const node=newShape("rectangle",0,0,"#ffffff");
  const comment={id:crypto.randomUUID(),text:"  Eine zweite Idee  ",createdAt:"2026-11-27T20:00:00.000Z"};
  node.data.text="Element";
  node.data.comments=[comment,{...comment,id:crypto.randomUUID(),text:" "}];
  board.nodes=[node];
  const valid=validateBoard(board);
  assert.equal(valid.nodes[0].data.text,"Element");
  assert.deepEqual(valid.nodes[0].data.comments,[{...comment,text:"Eine zweite Idee"}]);
});

test("the same bounds describe the preview and saved shape in either drag direction",()=>{
  assert.deepEqual(draggedShapeBounds({x:100,y:100},{x:70,y:85},"rectangle",1),
    {x:70,y:85,width:30,height:15});
  assert.deepEqual(draggedShapeBounds({x:100,y:100},{x:110,y:60},"circle",1),
    {x:100,y:60,width:40,height:40});
  assert.deepEqual(draggedShapeBounds({x:100,y:100},{x:125,y:88},"symbol",4),
    {x:100,y:60,width:40,height:40});
});
