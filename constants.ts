
import { TileType, ZoneType, Node, Edge, HexTile } from './types';

export const HEX_RADIUS = 150; 
export const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS;
export const HEX_HEIGHT = 2 * HEX_RADIUS;

// Tamaño del hexágono en el grid para el editor
export const GRID_HEX_RADIUS = 150; 
export const GRID_WIDTH = Math.sqrt(3) * GRID_HEX_RADIUS;
export const GRID_HEIGHT = 2 * GRID_HEX_RADIUS;

export const pixelToHex = (x: number, y: number) => {
  // Convierte clics de pantalla a coordenadas axiales (q, r)
  const q = (Math.sqrt(3) / 3 * x - 1 / 3 * y) / GRID_HEX_RADIUS;
  const r = (2 / 3 * y) / GRID_HEX_RADIUS;
  
  // Redondeo hexagonal para el efecto "snap"
  let rq = Math.round(q);
  let rr = Math.round(r);
  let rs = Math.round(-q - r);

  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - (-q - r));

  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;

  // Retorna la posición pixel exacta del centro del hexágono más cercano
  return {
    x: GRID_HEX_RADIUS * (Math.sqrt(3) * rq + Math.sqrt(3) / 2 * rr),
    y: GRID_HEX_RADIUS * (3 / 2 * rr),
    q: rq,
    r: rr
  };
};

export const axialToPixel = (q: number, r: number) => {
  const x = HEX_RADIUS * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
  const y = HEX_RADIUS * (3 / 2) * r;
  return { x, y };
};

export const generateHexBoard = (customLayout?: { x: number, y: number, zone: any, q?: number, r?: number }[]) => {
  const hexLayouts = customLayout || [
    { q: 0, r: 0, x: 0, y: 0, zone: 'CORE' },
    { q: 1, r: -1, x: 260, y: -225, zone: ZoneType.CRITICAL_THINKING },
    { q: 1, r: 0, x: 260, y: 225, zone: ZoneType.MEMORY },
    { q: -1, r: 1, x: -260, y: 225, zone: ZoneType.CREATIVITY },
    { q: -1, r: 0, x: -260, y: -225, zone: ZoneType.MOTOR },
  ].map(l => ({
    ...l,
    x: l.x ?? axialToPixel(l.q!, l.r!).x,
    y: l.y ?? axialToPixel(l.q!, l.r!).y
  }));

  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const tiles: HexTile[] = [];
  const nodeMap = new Map<string, Node>();

  hexLayouts.forEach((config, idx) => {
    const center = { x: config.x, y: config.y };
    const tileId = `t_${idx}`;
    const tileNodeIds: string[] = [];
    const cornerNodes: string[] = [];

    const centerId = `center_${idx}`;
    const centerNode: Node = {
      id: centerId,
      x: center.x,
      y: center.y,
      type: TileType.CONQUEST_CENTER,
      zone: config.zone as any,
      hexIds: [tileId],
      isCorner: false,
      isInnerPath: true
    };
    nodeMap.set(centerId, centerNode);
    nodes.push(centerNode);

    for (let side = 0; side < 6; side++) {
      const startAngle = (Math.PI / 180) * (60 * side - 30);
      const endAngle = (Math.PI / 180) * (60 * (side + 1) - 30);

      const startX = center.x + HEX_RADIUS * Math.cos(startAngle);
      const startY = center.y + HEX_RADIUS * Math.sin(startAngle);
      const endX = center.x + HEX_RADIUS * Math.cos(endAngle);
      const endY = center.y + HEX_RADIUS * Math.sin(endAngle);

      for (let segment = 0; segment < 4; segment++) {
        const t = segment / 4;
        const nx = Math.round(startX + (endX - startX) * t);
        const ny = Math.round(startY + (endY - startY) * t);
        const id = `n_${nx}_${ny}`;
        tileNodeIds.push(id);

        if (!nodeMap.has(id)) {
          const typePool = [TileType.SUBJECT, TileType.SUBJECT, TileType.MYSTERY, TileType.BONUS, TileType.EMPTY];
          const type = (idx === 0 && side === 0 && segment === 0) 
            ? TileType.START 
            : typePool[Math.floor(Math.random() * typePool.length)];
          
          const newNode: Node = {
            id, x: nx, y: ny, type,
            zone: config.zone as any,
            hexIds: [tileId],
            isCorner: segment === 0
          };
          nodeMap.set(id, newNode);
          nodes.push(newNode);
        } else {
          const existing = nodeMap.get(id)!;
          if (!existing.hexIds.includes(tileId)) existing.hexIds.push(tileId);
        }
        if (segment === 0) cornerNodes.push(id);
      }
    }

    cornerNodes.forEach((cornerId, cornerIdx) => {
      const corner = nodeMap.get(cornerId)!;
      let lastId = cornerId;
      for (let step = 1; step <= 2; step++) {
        const t = step / 3;
        const ix = Math.round(corner.x + (center.x - corner.x) * t);
        const iy = Math.round(corner.y + (center.y - corner.y) * t);
        const innerId = `inner_${idx}_${cornerIdx}_${step}`;
        if (!nodeMap.has(innerId)) {
          const innerNode: Node = {
            id: innerId, x: ix, y: iy, type: TileType.EMPTY,
            zone: config.zone as any,
            hexIds: [tileId],
            isCorner: false,
            isInnerPath: true
          };
          nodeMap.set(innerId, innerNode);
          nodes.push(innerNode);
        }
        edges.push({ from: lastId, to: innerId });
        lastId = innerId;
      }
      edges.push({ from: lastId, to: centerId });
    });

    tiles.push({
      id: tileId, q: idx, r: idx, // q/r are placeholders when using pixel coords
      zone: config.zone as any,
      center,
      centerNodeId: centerId,
      nodeIds: tileNodeIds
    });

    for (let i = 0; i < tileNodeIds.length; i++) {
      const from = tileNodeIds[i];
      const to = tileNodeIds[(i + 1) % tileNodeIds.length];
      if (!edges.some(e => (e.from === from && e.to === to) || (e.from === to && e.to === from))) {
        edges.push({ from, to });
      }
    }
  });

  return { nodes, edges, tiles };
};

export const SUBJECTS = ['Matemáticas', 'Ciencias', 'Historia', 'Lenguaje', 'Geografía', 'Astronomía'];
export const PLAYER_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'];
export const AVATARS = ['🚀', '🤖', '👾', '🧬', '🧠', '🧙', '🦖', '🌟'];
