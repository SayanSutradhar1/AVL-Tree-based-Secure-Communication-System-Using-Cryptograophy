import { useState } from 'react';
import { Send } from 'lucide-react';

interface MessageInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export default function MessageInput({ onSend, disabled }: MessageInputProps) {
  const [text, setText] = useState('');

  const handleSend = () => {
    if (!text.trim() || disabled) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <div style={{
      display: 'flex', gap: '0.5rem',
      padding: '0.75rem 1rem',
      borderTop: '1px solid var(--color-border)',
      background: 'rgba(0,0,0,0.3)',
    }}>
      <input
        className="input"
        placeholder={disabled ? 'Connecting…' : 'Type a message…'}
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
        disabled={disabled}
        style={{ flex: 1 }}
      />
      <button
        className="btn-primary"
        onClick={handleSend}
        disabled={disabled ?? !text.trim()}
        style={{ padding: '0.6rem 1rem', display: 'flex', alignItems: 'center', gap: 6 }}
      >
        <Send size={15} /> Send
      </button>
    </div>
  );
}
