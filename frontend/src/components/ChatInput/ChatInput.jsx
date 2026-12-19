import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Mic,
  MicOff,
  Square,
  ArrowUp,
  Brain,
  Microscope,
  LayoutGrid,
  X,
  FileText,
} from 'lucide-react';
import PlusMenu from '../PlusMenu/PlusMenu';
import styles from './ChatInput.module.css';

// Same rules as the backend (backend/utils/attachments.js)
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

// Voice typing uses the browser's speech recognition (Chrome and Edge have it)
const SpeechRecognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : undefined;

const MAX_INPUT_HEIGHT = 200; // px; after that the box scrolls

// Read a file from the computer as base64 text (what the backend expects)
const readAsBase64 = file =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    // result looks like "data:image/png;base64,iVBOR..." → keep the part after ","
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

// deepResearch is kept in App, because the sidebar's "Deep research" turns it on too.
// placeholder: optional text for the empty box (e.g. "New chat in My project")
// appName: the app the next new chat starts with (pill; onClearApp removes it)
export default function ChatInput({
  handleSendMessage,
  isLoading,
  deepResearch,
  onDeepResearchChange,
  placeholder = 'Ask anything',
  appName,
  onClearApp,
  onStop, // while an answer is being written: the Stop button cancels it
}) {
  const [input, setInput] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [files, setFiles] = useState([]); // [{ name, mimeType, data, previewUrl }]
  const [thinking, setThinking] = useState(false);
  const [notice, setNotice] = useState(''); // file or microphone problems
  const [isListening, setIsListening] = useState(false);
  const fileInputRef = useRef(null);
  const plusButtonRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);

  // The box grows with the text (Shift+Enter adds lines), up to MAX_INPUT_HEIGHT
  useEffect(() => {
    const box = textareaRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, MAX_INPUT_HEIGHT)}px`;
  }, [input]);

  // Stop the microphone if the input disappears (e.g. another page opens)
  useEffect(() => () => recognitionRef.current?.abort(), []);

  // Microphone button: speak and the words appear in the box
  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = true; // show words while still speaking
    recognition.continuous = true;

    const textBefore = input.trim() ? `${input.trimEnd()} ` : '';
    recognition.onresult = event => {
      const spoken = Array.from(event.results)
        .map(result => result[0].transcript)
        .join('');
      setInput(textBefore + spoken);
    };
    recognition.onerror = event => {
      setNotice(
        event.error === 'not-allowed'
          ? 'Microphone access is blocked. Allow it in the browser address bar.'
          : `Voice typing stopped (${event.error}).`,
      );
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setNotice('');
    setIsListening(true);
    recognition.start();
  };

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const handleSubmit = e => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    recognitionRef.current?.stop();

    // The preview URLs now belong to the sent message (App frees them later)
    handleSendMessage(input.trim(), { attachments: files, thinking });
    setInput('');
    setFiles([]);
    setNotice('');
  };

  const handleFilesChosen = async e => {
    const chosen = Array.from(e.target.files);
    e.target.value = ''; // allow choosing the same file again later
    setNotice('');

    if (files.length + chosen.length > MAX_FILES) {
      setNotice(`You can attach up to ${MAX_FILES} files.`);
      return;
    }

    const added = [];
    for (const file of chosen) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setNotice(`${file.name}: only PNG, JPEG, WebP images and PDF files.`);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setNotice(`${file.name}: file is larger than 5 MB.`);
        return;
      }
      added.push({
        name: file.name,
        mimeType: file.type,
        data: await readAsBase64(file),
        previewUrl: URL.createObjectURL(file), // local link to show the file
      });
    }
    setFiles(prev => [...prev, ...added]);
  };

  const removeFile = index => {
    URL.revokeObjectURL(files[index].previewUrl); // free the browser memory
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className={styles.container}>
      <form className={styles.form} onSubmit={handleSubmit}>
        {files.length > 0 && (
          <div className={styles.attachments}>
            {files.map((file, index) => (
              <div key={file.previewUrl} className={styles.attachment}>
                {file.mimeType.startsWith('image/') ? (
                  <img src={file.previewUrl} alt={file.name} className={styles.thumb} />
                ) : (
                  <div className={styles.fileChip}>
                    <FileText size={18} />
                    <span>{file.name}</span>
                  </div>
                )}
                <button
                  type='button'
                  className={styles.removeBtn}
                  title='Remove file'
                  onClick={() => removeFile(index)}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className={styles.row}>
          <div className={styles.plusWrapper}>
            <button
              type='button'
              ref={plusButtonRef}
              className={`${styles.icon} ${menuOpen ? styles.iconActive : ''}`}
              title='Add files and more'
              onClick={() => setMenuOpen(open => !open)}
              disabled={isLoading}
            >
              <Plus size={20} />
            </button>

            {menuOpen && (
              <PlusMenu
                thinking={thinking}
                toggleButtonRef={plusButtonRef}
                onClose={closeMenu}
                onAddFiles={() => {
                  closeMenu();
                  fileInputRef.current.click(); // open the computer's file picker
                }}
                onToggleThinking={() => {
                  setThinking(on => !on);
                  closeMenu();
                }}
                deepResearch={deepResearch}
                onToggleDeepResearch={() => {
                  onDeepResearchChange(!deepResearch);
                  closeMenu();
                }}
              />
            )}
          </div>

          {/* Hidden: opened by "Add photos & files" */}
          <input
            ref={fileInputRef}
            type='file'
            accept={ALLOWED_TYPES.join(',')}
            multiple
            hidden
            onChange={handleFilesChosen}
          />

          {appName && (
            <button
              type='button'
              className={styles.modeChip}
              title='Stop using this app'
              onClick={onClearApp}
            >
              <LayoutGrid size={16} />
              <span>{appName}</span>
              <X size={14} />
            </button>
          )}

          {deepResearch && (
            <button
              type='button'
              className={styles.modeChip}
              title='Turn off Deep research'
              onClick={() => onDeepResearchChange(false)}
            >
              <Microscope size={16} />
              <span>Deep research</span>
              <X size={14} />
            </button>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            className={styles.input}
            placeholder={
              deepResearch
                ? 'What should I research?'
                : files.length > 0
                  ? 'Ask about your files'
                  : placeholder
            }
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              // Enter sends, Shift+Enter makes a new line (not while typing
              // accented letters with an input method)
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                handleSubmit(e);
              }
            }}
            disabled={isLoading}
          />

          {/* "Think", like ChatGPT: a longer, more careful answer.
              Hidden with Deep research, which always thinks. */}
          {!deepResearch && (
            <button
              type='button'
              className={`${styles.thinkBtn} ${thinking ? styles.thinkOn : ''}`}
              title={thinking ? 'Turn off Think' : 'Think longer for a better answer'}
              aria-pressed={thinking}
              onClick={() => setThinking(on => !on)}
              disabled={isLoading}
            >
              <Brain size={18} />
              <span>Think</span>
            </button>
          )}

          <button
            type='button'
            className={`${styles.icon} ${isListening ? styles.listening : ''}`}
            title={
              !SpeechRecognition
                ? 'Voice typing needs Chrome or Edge'
                : isListening
                  ? 'Stop voice typing'
                  : 'Voice typing'
            }
            onClick={toggleListening}
            disabled={!SpeechRecognition || isLoading}
          >
            {isListening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          {isLoading && onStop ? (
            <button
              type='button'
              className={styles.submitBtn}
              title='Stop'
              onClick={onStop}
            >
              <Square size={12} fill='currentColor' />
            </button>
          ) : (
            input.trim() && (
              <button type='submit' className={styles.submitBtn} title='Send'>
                <ArrowUp size={18} />
              </button>
            )
          )}
        </div>
      </form>

      {notice && <p className={styles.notice}>{notice}</p>}
    </div>
  );
}
