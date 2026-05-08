import { Handle, Position } from '@xyflow/react';

export default function CustomNode({ data }: any) {
  const { label, isLeaf, maskedKey, isRoot } = data;
  
  const fill = isLeaf ? 'var(--color-primary)' : 'rgba(255,255,255,0.08)';
  const stroke = isLeaf ? 'hsl(258,80%,80%)' : 'rgba(255,255,255,0.2)';
  const textColor = isLeaf ? '#fff' : 'rgba(255,255,255,0.7)';

  return (
    <div
      style={{
        background: fill,
        border: `1px solid ${stroke}`,
        borderRadius: '12px',
        width: 140,
        minHeight: 80,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        color: textColor,
        boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
        position: 'relative',
        padding: '12px 8px'
      }}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      
      <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1, color: isLeaf ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.4)', position: 'absolute', top: -16 }}>
        {isRoot ? 'ROOT' : (isLeaf ? 'LEAF' : 'INT')}
      </span>
      
      <span style={{ fontSize: 11, fontWeight: 700, textAlign: 'center', wordBreak: 'break-all', padding: '0 4px', marginBottom: '8px' }}>
        {label}
      </span>
      
      <span style={{ fontSize: 9, fontFamily: 'monospace', color: 'rgba(255,255,255,0.5)', wordBreak: 'break-all', textAlign: 'center', lineHeight: 1.2 }}>
        {maskedKey}
      </span>
      
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </div>
  );
}
