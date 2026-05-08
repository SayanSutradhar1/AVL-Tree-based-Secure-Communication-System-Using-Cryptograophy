import { useMemo } from 'react';
import { ReactFlow, Controls, Background, MiniMap, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { AVLNode } from '../../types';
import CustomNode from './CustomNode';

interface AVLTreeFlowProps {
  tree: AVLNode | null | undefined;
  userMap?: Record<string, string>;
  maskKeys?: boolean;
}

const nodeTypes = {
  custom: CustomNode,
};

function getSubtreeWidth(n: AVLNode | undefined): number {
  if (!n) return 0;
  if (n.isLeaf) return 1;
  return getSubtreeWidth(n.left) + getSubtreeWidth(n.right);
}

function buildGraph(
  node: AVLNode | undefined,
  x: number,
  y: number,
  horizontalSpacing: number,
  verticalSpacing: number,
  userMap: Record<string, string>,
  maskKeys: boolean,
  isRoot: boolean = false
): { nodes: Node[], edges: Edge[] } {
  if (!node) return { nodes: [], edges: [] };

  const nodes: Node[] = [];
  const edges: Edge[] = [];

  const isLeaf = node.isLeaf;
  const label = isLeaf
    ? (userMap[node.userId!] || node.userId || 'Unknown User')
    : 'KEK';
  
  nodes.push({
    id: node.nodeId,
    type: 'custom',
    position: { x, y },
    data: {
      label,
      isLeaf,
      maskedKey: maskKeys ? '••••••••' : (node.key ?? ''),
      isRoot,
    },
  });

  const lw = getSubtreeWidth(node.left);
  const rw = getSubtreeWidth(node.right);

  if (node.left) {
    const lx = x - (rw / 2 + lw / 2) * horizontalSpacing;
    const ly = y + verticalSpacing;
    edges.push({
      id: `e-${node.nodeId}-${node.left.nodeId}`,
      source: node.nodeId,
      target: node.left.nodeId,
      type: 'straight',
      style: { stroke: 'rgba(255,255,255,0.2)', strokeWidth: 2 },
    });
    const sub = buildGraph(node.left, lx, ly, horizontalSpacing, verticalSpacing, userMap, maskKeys, false);
    nodes.push(...sub.nodes);
    edges.push(...sub.edges);
  }

  if (node.right) {
    const rx = x + (lw / 2 + rw / 2) * horizontalSpacing;
    const ry = y + verticalSpacing;
    edges.push({
      id: `e-${node.nodeId}-${node.right.nodeId}`,
      source: node.nodeId,
      target: node.right.nodeId,
      type: 'straight',
      style: { stroke: 'rgba(255,255,255,0.2)', strokeWidth: 2 },
    });
    const sub = buildGraph(node.right, rx, ry, horizontalSpacing, verticalSpacing, userMap, maskKeys, false);
    nodes.push(...sub.nodes);
    edges.push(...sub.edges);
  }

  return { nodes, edges };
}

export default function AVLTreeFlow({ tree, userMap = {}, maskKeys = false }: AVLTreeFlowProps) {
  const { nodes, edges } = useMemo(() => {
    if (!tree) return { nodes: [], edges: [] };
    // horizontal spacing allows nodes to fan out properly, scaling with the number of leaves under each branch
    return buildGraph(tree, 0, 50, 100, 150, userMap, maskKeys, true);
  }, [tree, userMap, maskKeys]);

  if (!tree) {
    return (
      <div style={{ color: 'var(--color-muted)', textAlign: 'center', padding: '2rem', fontSize: 13 }}>
        No tree — group is empty
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '500px', borderRadius: 8, overflow: 'hidden', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.08)' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={1.5}
        colorMode="dark"
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={20} size={1} color="rgba(255,255,255,0.05)" />
        <Controls showInteractive={false} />
        <MiniMap 
          nodeColor={(n) => n.data.isLeaf ? 'var(--color-primary)' : 'rgba(255,255,255,0.2)'} 
          maskColor="rgba(0,0,0,0.6)"
          style={{ background: 'var(--color-bg)' }}
        />
      </ReactFlow>
    </div>
  );
}
