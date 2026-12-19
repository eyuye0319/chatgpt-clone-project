import {
  Code2,
  Database,
  Regex,
  GitCommitHorizontal,
  UserCheck,
  FileText,
  Sparkles,
} from 'lucide-react';
import styles from './AppsPage.module.css';

// The backend names an icon for each app; this turns the name into the icon
const APP_ICONS = {
  code: Code2,
  database: Database,
  regex: Regex,
  'git-commit': GitCommitHorizontal,
  'user-check': UserCheck,
  'file-text': FileText,
};

// "Apps" page from the sidebar: ready-made helpers.
// Clicking one starts a new chat where the AI acts as that helper.
// apps: null while loading. The list comes from the backend (GET /api/chat/apps).
export default function AppsPage({ apps, hasError, onStartApp }) {
  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1 className={styles.heading}>Apps</h1>
        <p className={styles.intro}>
          Ready-made helpers for common developer tasks. Pick one to start a chat
          with it.
        </p>

        {hasError && (
          <p className={styles.note}>
            Could not load the apps. Make sure the backend is running.
          </p>
        )}

        {!hasError && apps === null && <p className={styles.note}>Loading...</p>}

        {apps?.length > 0 && (
          <div className={styles.grid}>
            {apps.map(app => {
              const Icon = APP_ICONS[app.icon] || Sparkles;
              return (
                <button
                  key={app.id}
                  type='button'
                  className={styles.card}
                  onClick={() => onStartApp(app.id)}
                >
                  <span className={styles.icon}>
                    <Icon size={22} />
                  </span>
                  <span className={styles.text}>
                    <span className={styles.name}>{app.name}</span>
                    <span className={styles.description}>{app.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
