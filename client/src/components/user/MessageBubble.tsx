import { Lock, Unlock, Loader, Info } from 'lucide-react';
import type { ChatMessage } from '../../types';

interface MessageBubbleProps {
  msg: ChatMessage;
  isMine: boolean;
  userMap?: Record<string, string>;
  onDecrypt: (msg: ChatMessage) => void;
}

export default function MessageBubble({ msg, isMine, userMap = {}, onDecrypt }: MessageBubbleProps) {
  const { sender, plaintext, isDecrypting, time, keyEpoch } = msg;

  if (sender === "System") {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', margin: '1rem 0' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '4px 12px', borderRadius: 20,
          background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
          color: 'var(--color-muted)', fontSize: 11
        }}>
          <Info size={12} />
          {plaintext}
        </div>
      </div>
    );
  }

  return (
    <div
      className="animate-fade"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isMine ? 'flex-end' : 'flex-start',
        marginBottom: '0.75rem',
      }}
    >
      {/* Meta */}
      <div style={{ fontSize: 11, color: 'var(--color-muted)', marginBottom: 4, display: 'flex', gap: 8, alignItems: 'center' }}>
        <span style={{ fontWeight: 600, color: isMine ? 'hsl(258,80%,75%)' : 'rgba(255,255,255,0.7)' }}>
          {isMine ? 'You' : (userMap[sender] || sender)}
        </span>
        <span>{time}</span>
        <span style={{ fontFamily: 'monospace', fontSize: 10, color: 'rgba(255,255,255,0.3)' }}>
          epoch #{keyEpoch}
        </span>
      </div>

      {/* Bubble */}
      <div
        style={{
          maxWidth: '72%',
          padding: '0.6rem 1rem',
          borderRadius: isMine ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
          background: isMine
            ? 'linear-gradient(135deg, hsl(258,70%,45%), hsl(280,65%,42%))'
            : 'rgba(255,255,255,0.06)',
          border: '1px solid',
          borderColor: isMine ? 'hsla(258,80%,70%,0.3)' : 'rgba(255,255,255,0.08)',
        }}
      >
        {plaintext ? (
          <p style={{ fontSize: 14, lineHeight: 1.5, wordBreak: 'break-word' }}>{plaintext}</p>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lock size={13} style={{ color: 'rgba(255,255,255,0.4)', flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace', letterSpacing: '0.1em' }}>
              ENCRYPTED
            </span>
            <button
              onClick={() => onDecrypt(msg)}
              disabled={isDecrypting}
              style={{
                marginLeft: 'auto',
                display: 'flex', alignItems: 'center', gap: 4,
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 6, padding: '2px 8px',
                color: 'rgba(255,255,255,0.7)', fontSize: 11,
                cursor: isDecrypting ? 'wait' : 'pointer',
                transition: 'background .15s',
              }}
            >
              {isDecrypting
                ? <Loader size={11} className="animate-spin" />
                : <Unlock size={11} />
              }
              {isDecrypting ? 'Decrypting…' : 'Decrypt'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
