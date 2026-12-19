import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { attachmentUrl, getImages } from '../../api/chatApi';
import styles from './ImageGallery.module.css';

// "Images" page from the sidebar: every image attached in any chat, newest first.
// Clicking an image opens the chat it was sent in.
export default function ImageGallery({ onOpenChat }) {
  const [images, setImages] = useState(null); // null = still loading
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let cancelled = false; // React StrictMode runs effects twice in development

    getImages()
      .then(list => {
        if (!cancelled) setImages(list);
      })
      .catch(error => {
        console.error('Error loading images:', error);
        if (!cancelled) setHasError(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1 className={styles.heading}>Images</h1>

        {hasError && (
          <p className={styles.note}>
            Could not load your images. Make sure the backend is running.
          </p>
        )}

        {!hasError && images === null && <p className={styles.note}>Loading...</p>}

        {images?.length === 0 && (
          <div className={styles.empty}>
            <ImageOff size={40} />
            <p>No images yet.</p>
            <p className={styles.note}>
              Attach an image with the <strong>+</strong> button in a chat, and it
              will show up here.
            </p>
          </div>
        )}

        {images?.length > 0 && (
          <div className={styles.grid}>
            {images.map(image => (
              <button
                key={image.id}
                type='button'
                className={styles.card}
                title={`Open chat: ${image.chatTitle}`}
                onClick={() => onOpenChat(image.chatId)}
              >
                <img
                  className={styles.image}
                  src={attachmentUrl(image.id)}
                  alt={image.name}
                  loading='lazy' // only load images that scroll into view
                />
                <span className={styles.caption}>{image.chatTitle}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
