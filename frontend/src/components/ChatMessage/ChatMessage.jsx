import { useEffect, useRef, useState } from 'react';
import {
  User,
  Bot,
  FileText,
  Copy,
  Check,
  Volume2,
  VolumeX,
  RefreshCw,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm'; // tables, ~~strikethrough~~, task lists
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { attachmentUrl } from '../../api/chatApi';
import styles from './ChatMessage.module.css';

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
function useCopy() {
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

// A fenced code block with a bar on top: the language and a "Copy" button
function CodeBlock({ language, code }) {
  const [copied, copy] = useCopy();

  return (
    <div className={styles.codeBlock}>
      <div className={styles.codeBar}>
        <span>{language}</span>
        <button type='button' className={styles.codeCopy} onClick={() => copy(code)}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <SyntaxHighlighter
        style={vscDarkPlus}
        language={language}
        PreTag='div'
        // The code box is drawn by .codeBlock, not by the highlighter
        customStyle={{ margin: 0, padding: '16px', background: 'transparent' }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

// Tells ReactMarkdown how to draw code: fenced blocks with a language
// (```javascript) become a CodeBlock with syntax colors and a Copy button,
// everything else stays plain inline code
const markdownComponents = {
  // ReactMarkdown wraps every code block in <pre>; the code() below draws the box
  pre({ children }) {
    return <>{children}</>;
  },
  code({ className, children }) {
    const match = /language-(\w+)/.exec(className || '');
    const text = String(children);

    if (match) {
      return <CodeBlock language={match[1]} code={text.replace(/\n$/, '')} />;
    }

    // A fenced block without a language: plain dark box, no colors
    if (text.includes('\n')) {
      return (
        <pre className={styles.plainBlock}>
          <code>{text.replace(/\n$/, '')}</code>
        </pre>
      );
    }

    return <code className={className}>{children}</code>;
  },
};

// Text for "Read aloud": Markdown symbols and code are left out
const toSpeech = markdown =>
  markdown
    .replace(/```[\s\S]*?```/g, ' (code example) ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>|~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Files sent with a message: images as thumbnails, PDFs as a named chip.
// Before the server answers, files are shown from their local preview link.
function Attachments({ files }) {
  return (
    <div className={styles.attachments}>
      {files.map(file => {
        const url = file.previewUrl || attachmentUrl(file.id);
        return (
          <a
            key={file.id}
            href={url}
            target='_blank'
            rel='noreferrer'
            title={file.name}
          >
            {file.mimeType.startsWith('image/') ? (
              <img src={url} alt={file.name} className={styles.thumb} />
            ) : (
              <span className={styles.fileChip}>
                <FileText size={18} />
                <span className={styles.fileName}>{file.name}</span>
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

// Buttons under a message: Copy, and for answers Read aloud and Regenerate
function MessageActions({ role, content, onRegenerate }) {
  const [copied, copy] = useCopy();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speakingRef = useRef(false);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Stop reading when the message leaves the screen (e.g. another chat opens)
  useEffect(
    () => () => {
      if (speakingRef.current) window.speechSynthesis.cancel();
    },
    [],
  );

  const toggleSpeech = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel(); // onend below resets the button
      return;
    }
    window.speechSynthesis.cancel(); // stop any other message being read
    const utterance = new SpeechSynthesisUtterance(toSpeech(content));
    utterance.onend = () => {
      speakingRef.current = false;
      setIsSpeaking(false);
    };
    utterance.onerror = utterance.onend;
    speakingRef.current = true;
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className={`${styles.actions} ${styles[`${role}Actions`]}`}>
      <button
        type='button'
        className={styles.actionBtn}
        title={copied ? 'Copied' : 'Copy'}
        onClick={() => copy(content)}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>

      {role === 'assistant' && canSpeak && (
        <button
          type='button'
          className={styles.actionBtn}
          title={isSpeaking ? 'Stop reading' : 'Read aloud'}
          onClick={toggleSpeech}
        >
          {isSpeaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      )}

      {role === 'assistant' && onRegenerate && (
        <button
          type='button'
          className={styles.actionBtn}
          title='Regenerate'
          onClick={onRegenerate}
        >
          <RefreshCw size={16} />
        </button>
      )}
    </div>
  );
}

// onRegenerate: only passed for the last answer of a saved chat
// showActions: false for messages that are not saved (e.g. error notes)
export default function ChatMessage({
  role,
  content,
  attachments = [],
  onRegenerate,
  showActions = true,
  isStreaming = false, // the answer is still being written: show a cursor
}) {
  return (
    <div
      className={`${styles.message} ${styles[role]} ${isStreaming ? styles.streaming : ''}`}
    >
      <div className={`${styles.avatar} ${styles[role]}`}>
        {role === 'user' ? (
          <User size={18} color='white' />
        ) : (
          <Bot size={18} color='white' />
        )}
      </div>
      <div className={styles.body}>
        <div className={styles.content}>
          {role === 'user' ? (
            <>
              {attachments.length > 0 && <Attachments files={attachments} />}
              {content}
            </>
          ) : (
            <div className={styles.markdownBody}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {content}
              </ReactMarkdown>
            </div>
          )}
        </div>
        {showActions && (
          <MessageActions role={role} content={content} onRegenerate={onRegenerate} />
        )}
      </div>
    </div>
  );
}
