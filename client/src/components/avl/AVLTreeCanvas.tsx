import { useMemo } from 'react';
import type { AVLNode } from '../../types';

// ── Layout helpers ─────────────────────────────────────────────────────────────

interface LayoutNode extends AVLNode {
  cx: number;
  cy: number;
}

interface Edge {
  x1: number; y1: number;
  x2: number; y2: number;
}

interface Layout {
  nodes: LayoutNode[];
  edges: Edge[];
}

function treeWidth(node: AVLNode | undefined): number {
  if (!node) return 0;
  if (node.isLeaf) return 1;
  return treeWidth(node.left) + treeWidth(node.right);
}

function buildLayout(node: AVLNode | undefined, cx: number, cy: number, cellW: number, cellH: number): Layout {
  if (!node) return { nodes: [], edges: [] };

  const lw = treeWidth(node.left);
  const rw = treeWidth(node.right);

  const nodes: LayoutNode[] = [{ ...node, cx, cy }];
  const edges: Edge[] = [];

  if (node.left) {
    const lx = cx - (rw / 2 + lw / 2) * cellW;
    const ly = cy + cellH;
    edges.push({ x1: cx, y1: cy, x2: lx, y2: ly });
    const sub = buildLayout(node.left, lx, ly, cellW, cellH);
    nodes.push(...sub.nodes);
    edges.push(...sub.edges);
  }

  if (node.right) {
    const rx = cx + (lw / 2 + rw / 2) * cellW;
    const ry = cy + cellH;
    edges.push({ x1: cx, y1: cy, x2: rx, y2: ry });
    const sub = buildLayout(node.right, rx, ry, cellW, cellH);
    nodes.push(...sub.nodes);
    edges.push(...sub.edges);
  }

  return { nodes, edges };
}

// ── Component ─────────────────────────────────────────────────────────────────

interface AVLTreeCanvasProps {
  tree: AVLNode | null | undefined;
  /** If true, show "••••••••" instead of key preview. */
  maskKeys?: boolean;
  /** If true, show masked userId for admin view. */
  maskUsers?: boolean;
}

/**
 * SVG-based AVL tree renderer.
 */
export default function AVLTreeCanvas({ tree, maskKeys = false, maskUsers = false }: AVLTreeCanvasProps) {
  const { nodes, edges, svgW, svgH } = useMemo(() => {
    if (!tree) return { nodes: [], edges: [], svgW: 200, svgH: 80 };

    const cellW  = 100;
    const cellH  = 90;
    const leaves = Math.max(treeWidth(tree), 1);
    const depth  = Math.ceil(Math.log2(leaves + 1)) + 1;

    const svgW = Math.max(leaves * cellW * 1.5, 300);
    const svgH = depth * cellH + 40;

    const { nodes, edges } = buildLayout(tree, svgW / 2, 50, cellW, cellH);
    return { nodes, edges, svgW, svgH };
  }, [tree]);

  if (!tree) {
    return (
      <div style={{ color: 'var(--color-muted)', textAlign: 'center', padding: '2rem', fontSize: 13 }}>
        No tree — group is empty
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto', overflowY: 'auto' }}>
      <svg width={svgW} height={svgH} style={{ display: 'block', minWidth: '100%' }}>
        {/* Edges */}
        {edges.map((e, i) => (
          <line
            key={i}
            x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2}
            stroke="rgba(255,255,255,0.12)" strokeWidth={1.5}
          />
        ))}

        {/* Nodes */}
        {nodes.map((n) => {
          const isLeaf    = n.isLeaf;
          const fill      = isLeaf ? 'hsla(258,80%,65%,0.85)' : 'rgba(255,255,255,0.08)';
          const stroke    = isLeaf ? 'hsl(258,80%,80%)' : 'rgba(255,255,255,0.2)';
          const textColor = isLeaf ? '#fff' : 'rgba(255,255,255,0.7)';
          const R         = 30;

          const label = isLeaf
            ? maskUsers
              ? ((n.userId?.slice(0, 4) ?? '') + '…' + (n.userId?.slice(-2) ?? ''))
              : ((n.userId?.slice(0, 6) ?? '') + '…')
            : 'KEK';

          const keyStr = maskKeys ? '••••••••' : (n.key ?? '');

          return (
            <g key={n.nodeId}>
              <circle
                cx={n.cx} cy={n.cy} r={R}
                fill={fill} stroke={stroke} strokeWidth={1.5}
              />
              {/* Badge: LEAF / INT */}
              <text
                x={n.cx} y={n.cy - 36}
                textAnchor="middle"
                fill={isLeaf ? 'hsl(258,80%,75%)' : 'rgba(255,255,255,0.4)'}
                fontSize={9} fontWeight={600} letterSpacing={1}
              >
                {isLeaf ? 'LEAF' : 'INT'}
              </text>
              {/* Main label */}
              <text
                x={n.cx} y={n.cy + 4}
                textAnchor="middle" fill={textColor}
                fontSize={10} fontWeight={600}
              >
                {label}
              </text>
              {/* Key preview */}
              <text
                x={n.cx} y={n.cy + 50}
                textAnchor="middle"
                fill="rgba(255,255,255,0.35)"
                fontSize={9} fontFamily="monospace"
              >
                {keyStr}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
