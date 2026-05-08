interface SpinnerProps {
  size?: number;
}

export default function Spinner({ size = 20 }: SpinnerProps) {
  return (
    <div
      className="animate-spin"
      style={{
        width: size, height: size,
        border: `2px solid rgba(255,255,255,0.12)`,
        borderTopColor: 'var(--color-primary)',
        borderRadius: '50%',
        display: 'inline-block',
      }}
    />
  );
}
