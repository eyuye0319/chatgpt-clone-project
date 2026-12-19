import { useState, useEffect, useRef } from 'react';
import {
  deleteChat,
  getChats,
  getConversations,
  renameChat,
  sendQuestion,
} from './api/chatApi';
import Sidebar from './components/Sidebar/Sidebar';
import ChatHeader from './components/ChatHeader/ChatHeader';
import MessageList from './components/MessageList/MessageList';
import ChatInput from './components/ChatInput/ChatInput';
import ImageGallery from './components/ImageGallery/ImageGallery';
import './App.css';

function App() {
  const [chats, setChats] = useState([]); // list shown in the sidebar
  const [activeChatId, setActiveChatId] = useState(null); // null = new chat
  const [conversations, setConversations] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [view, setView] = useState('chat'); // 'chat' or 'images' (the gallery)
  const messagesEndRef = useRef(null);
  // The chat the user opened last. A slow request for an older chat
  // must not overwrite the messages of the chat opened after it.
  const latestChatRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Load the messages of one chat into the message list
  const openChat = async chatId => {
    latestChatRef.current = chatId;
    setActiveChatId(chatId);
    try {
      const messages = await getConversations(chatId);
      if (latestChatRef.current === chatId) {
        setConversations(messages);
      }
    } catch (error) {
      console.error('Error fetching conversations:', error);
    }
  };

  // When the page opens: load the chat list and open the most recent chat
  useEffect(() => {
    let cancelled = false; // React StrictMode runs effects twice in development

    getChats()
      .then(chatList => {
        if (cancelled) return;
        setChats(chatList);
        if (chatList.length > 0) {
          const firstId = chatList[0].id;
          latestChatRef.current = firstId;
          setActiveChatId(firstId);
          return getConversations(firstId).then(messages => {
            if (!cancelled && latestChatRef.current === firstId) {
              setConversations(messages);
            }
          });
        }
      })
      .catch(error => console.error('Error loading chats:', error));

    return () => {
      cancelled = true;
    };
  }, []);

  // While an answer is loading, switching chats is blocked,
  // otherwise the answer would appear in the wrong chat
  const handleSelectChat = chatId => {
    if (isLoading) return;
    setView('chat'); // also when coming back from the Images gallery
    if (chatId === activeChatId) return;
    setConversations([]);
    openChat(chatId);
  };

  // "New chat": empty screen; the backend creates the chat on the first question
  const handleNewChat = () => {
    if (isLoading) return;
    setView('chat');
    latestChatRef.current = null;
    setActiveChatId(null);
    setConversations([]);
  };

  // Sidebar "Images": show the gallery instead of the chat
  const handleOpenImages = () => {
    if (isLoading) return;
    setView('images');
  };

  // "..." menu → Rename: save the new title, then show it in the list
  const handleRenameChat = async (chatId, title) => {
    try {
      const saved = await renameChat(chatId, title);
      setChats(prev =>
        prev.map(chat => (chat.id === chatId ? { ...chat, title: saved.title } : chat)),
      );
    } catch (error) {
      console.error('Error renaming chat:', error);
      alert(error.response?.data?.message || 'Could not rename the chat.');
    }
  };

  // "..." menu → Delete (after "Delete chat?" was confirmed)
  const handleDeleteChat = async chatId => {
    if (isLoading) return; // the answer being written may belong to this chat
    try {
      await deleteChat(chatId);
      setChats(prev => prev.filter(chat => chat.id !== chatId));
      // The open chat was deleted: show an empty new chat instead
      if (chatId === activeChatId) {
        latestChatRef.current = null;
        setActiveChatId(null);
        setConversations([]);
      }
    } catch (error) {
      console.error('Error deleting chat:', error);
      alert(error.response?.data?.message || 'Could not delete the chat.');
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversations, isLoading, view]);

  // options from the "+" menu: { attachments: [{name, mimeType, data, previewUrl}], thinking }
  const handleSendMessage = async (question, { attachments = [], thinking = false } = {}) => {
    // Optimistically add user message (files shown from their local preview links)
    const tempUserMessage = {
      id: Date.now(),
      role: 'user',
      content: question,
      attachments: attachments.map((file, index) => ({
        id: `temp-${index}`,
        name: file.name,
        mimeType: file.mimeType,
        previewUrl: file.previewUrl,
      })),
    };
    setConversations(prev => [...prev, tempUserMessage]);
    setIsLoading(true);

    try {
      // activeChatId null → the backend creates a new chat for this question
      const { chat, userConversation, assistantConversation } =
        await sendQuestion(question, activeChatId, {
          // only what the backend needs (not the local preview link)
          attachments: attachments.map(({ name, mimeType, data }) => ({
            name,
            mimeType,
            data,
          })),
          thinking,
        });
      // Replace temp message with real ones
      setConversations(prev => {
        const filtered = prev.filter(msg => msg.id !== tempUserMessage.id);
        return [...filtered, userConversation, assistantConversation];
      });
      // The saved files are now loaded from the server: free the local previews
      attachments.forEach(file => URL.revokeObjectURL(file.previewUrl));
      // A new chat now has an id; keep it open for the next question
      latestChatRef.current = chat.id;
      setActiveChatId(chat.id);
      // Refresh Recents: shows the new chat / moves this chat to the top.
      // Not awaited: if this fails, the answer is still shown normally.
      getChats()
        .then(setChats)
        .catch(error => console.error('Error refreshing chats:', error));
    } catch (error) {
      console.error('Error posting conversation:', error);

      // Extract error message from backend response or use a realistic fallback
      const errorMessage =
        error.response?.data?.message ||
        'There was an error generating a response.';

      // Add error message to chat
      const errorConversation = {
        id: Date.now() + 1,
        role: 'assistant',
        content: errorMessage,
      };

      setConversations(prev => [...prev, errorConversation]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className='app'>
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
        activeView={view}
        onOpenImages={handleOpenImages}
        isBusy={isLoading}
      />

      <main className='chat'>
        <ChatHeader />

        {view === 'images' ? (
          // Clicking an image opens the chat it was sent in
          <ImageGallery onOpenChat={handleSelectChat} />
        ) : (
          <>
            <MessageList
              conversations={conversations}
              isLoading={isLoading}
              messagesEndRef={messagesEndRef}
            />

            <ChatInput
              handleSendMessage={handleSendMessage}
              isLoading={isLoading}
            />
          </>
        )}
      </main>
    </div>
  );
}

export default App;
