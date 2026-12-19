import { useEffect, useRef, useState } from 'react';

// Older way to copy, for browsers or pages where navigator.clipboard is blocked
const copyWithTextarea = text => {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
};

// Copy text to the clipboard; `copied` is true for 2 seconds afterwards
export default function useCopy() {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const copy = async text => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (!copyWithTextarea(text)) {
        console.error('Could not copy to the clipboard');
        return;
      }
    }
    setCopied(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  return [copied, copy];
}
