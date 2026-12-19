import { User, Bot, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm'; // tables, ~~strikethrough~~, task lists
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { attachmentUrl } from '../../api/chatApi';
import styles from './ChatMessage.module.css';

// Tells ReactMarkdown how to draw code: fenced blocks with a language
// (```javascript) get syntax colors, everything else stays plain inline code
const markdownComponents = {
  code({ className, children }) {
    const match = /language-(\w+)/.exec(className || '');

    if (match) {
      return (
        <SyntaxHighlighter
          style={vscDarkPlus}
          language={match[1]}
          PreTag='div'
          // The surrounding <pre> already draws the dark box,
          // so the highlighter must not draw a second one inside it
          customStyle={{ margin: 0, padding: 0, background: 'transparent' }}
        >
          {String(children).replace(/\n$/, '')}
        </SyntaxHighlighter>
      );
    }

    return <code className={className}>{children}</code>;
  },
};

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

export default function ChatMessage({ role, content, attachments = [] }) {
  return (
    <div className={`${styles.message} ${styles[role]}`}>
      <div className={`${styles.avatar} ${styles[role]}`}>
        {role === 'user' ? (
          <User size={18} color='white' />
        ) : (
          <Bot size={18} color='white' />
        )}
      </div>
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
    </div>
  );
}
