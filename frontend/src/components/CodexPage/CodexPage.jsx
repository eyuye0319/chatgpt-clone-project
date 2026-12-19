import { useState } from 'react';
import { BookOpen, Bug, Wand2, FlaskConical } from 'lucide-react';
import styles from './CodexPage.module.css';

// The backend accepts questions up to 10,000 characters; the rest is the request text
const MAX_CODE_LENGTH = 9000;

const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'jsx', label: 'React (JSX)' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
  { value: 'c', label: 'C' },
  { value: 'csharp', label: 'C#' },
  { value: 'php', label: 'PHP' },
  { value: 'sql', label: 'SQL' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'bash', label: 'Bash' },
];

// What each button asks the AI to do with the code
const ACTIONS = [
  { label: 'Explain', icon: BookOpen, request: 'Explain what this code does, step by step.' },
  { label: 'Find bugs', icon: Bug, request: 'Find bugs and security problems in this code and show the fixed version.' },
  { label: 'Improve', icon: Wand2, request: 'Improve this code (readability, performance, best practices) and show the improved version.' },
  { label: 'Write tests', icon: FlaskConical, request: 'Write unit tests for this code, with a short note on how to run them.' },
];

// "Codex" page from the sidebar: paste code, pick a language, choose an action.
// The request starts a new chat with the "codex" app (a code-review helper).
// The code is only read by the AI, never run.
export default function CodexPage({ onRun, isLoading }) {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [note, setNote] = useState('');

  const hasCode = code.trim() !== '';

  const run = request => {
    if (!hasCode || isLoading) return;
    const extra = note.trim() ? `\n\nExtra instructions: ${note.trim()}` : '';
    onRun(`${request}${extra}\n\n\`\`\`${language}\n${code.trimEnd()}\n\`\`\``);
  };

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1 className={styles.heading}>Codex</h1>
        <p className={styles.intro}>
          Paste your code, pick the language, and choose what to do. The AI reads
          the code and answers in a new chat. Nothing is run.
        </p>

        <div className={styles.editor}>
          <div className={styles.toolbar}>
            <select
              className={styles.select}
              value={language}
              aria-label='Language'
              onChange={e => setLanguage(e.target.value)}
            >
              {LANGUAGES.map(lang => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
            <span className={styles.counter}>
              {code.length.toLocaleString()} / {MAX_CODE_LENGTH.toLocaleString()}
            </span>
          </div>

          <textarea
            className={styles.code}
            value={code}
            maxLength={MAX_CODE_LENGTH}
            placeholder='Paste your code here...'
            spellCheck={false}
            aria-label='Code'
            onChange={e => setCode(e.target.value)}
          />
        </div>

        <input
          className={styles.note}
          type='text'
          value={note}
          maxLength={300}
          placeholder='Extra instructions (optional), e.g. "use async/await"'
          onChange={e => setNote(e.target.value)}
        />

        <div className={styles.actions}>
          {ACTIONS.map(action => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type='button'
                className={styles.action}
                disabled={!hasCode || isLoading}
                onClick={() => run(action.request)}
              >
                <Icon size={16} />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
