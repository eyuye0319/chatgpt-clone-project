import { useState, useEffect, useRef } from 'react';
import {
  createProject,
  deleteChat,
  deleteProject,
  getApps,
  getChats,
  getConversations,
  getModels,
  getProjects,
  importGuestChat,
  moveChatToProject,
  regenerateAnswer,
  switchVersion,
  renameChat,
  renameProject,
  setChatArchived,
  streamGuestQuestion,
  streamQuestion,
} from './api/chatApi';
import Sidebar from './components/Sidebar/Sidebar';
import ChatHeader from './components/ChatHeader/ChatHeader';
import MessageList from './components/MessageList/MessageList';
import ChatInput from './components/ChatInput/ChatInput';
import ImageGallery from './components/ImageGallery/ImageGallery';
import ProjectView from './components/ProjectView/ProjectView';
import AppsPage from './components/AppsPage/AppsPage';
import CodexPage from './components/CodexPage/CodexPage';
import ShareDialog from './components/ShareDialog/ShareDialog';
import SettingsDialog from './components/SettingsDialog/SettingsDialog';
import { applyTheme, getThemeChoice } from './theme';
import { loadGuestChat, saveGuestChat, takeGuestChat } from './utils/guestChat';
import './App.css';

// Shown (and saved by the backend) when Stop is pressed before any text arrived
const STOPPED_NOTE = '*Stopped before an answer was written.*';

// Phones and narrow windows: the sidebar opens over the chat (see App.css)
const SMALL_SCREEN = '(max-width: 768px)';
const isSmallScreen = () => window.matchMedia(SMALL_SCREEN).matches;

// Earlier messages a guest chat sends along with each question (the backend
// keeps the last ones; nothing is saved for guests)
const GUEST_HISTORY_LIMIT = 40;

// user: the logged-in user { id, name, email }, or null for a guest
// (can chat, nothing is saved). onLogout: log out; onAccountDeleted: the
// account was deleted in Settings; onOpenAuth('login' or
// 'signup'): open the Log in / Sign up window (Root.jsx).
function App({ user, onLogout, onAccountDeleted, onOpenAuth }) {
  const isGuest = !user;
  const [chats, setChats] = useState([]); // list shown in the sidebar
  const [activeChatId, setActiveChatId] = useState(null); // null = new chat
  // A guest's chat from before a page reload is shown again
  const [conversations, setConversations] = useState(() =>
    user ? [] : loadGuestChat()?.messages || [],
  );
  const [isLoading, setIsLoading] = useState(false);
  // What the main area shows: 'chat', 'images' (the gallery), 'project', 'apps' or 'codex'
  const [view, setView] = useState('chat');
  const [apps, setApps] = useState(null); // ready-made helpers; null = loading
  const [appsError, setAppsError] = useState(false);
  // app for the next new chat (a guest's chat keeps the app it was started with)
  const [activeAppId, setActiveAppId] = useState(() =>
    user ? null : loadGuestChat()?.appId || null,
  );
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(null); // for view 'project'
  const [deepResearch, setDeepResearch] = useState(false); // for the next question
  const [loadingText, setLoadingText] = useState(''); // shown while waiting
  // Remembered in the browser (localStorage), like ChatGPT does.
  // On a phone it starts closed and opens over the chat.
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => !isSmallScreen() && localStorage.getItem('sidebarOpen') !== 'false',
  );
  const [models, setModels] = useState(null); // header model picker
  const [modelId, setModelId] = useState(() => localStorage.getItem('model') || 'flash');
  const [shareTarget, setShareTarget] = useState(null); // chat in the Share window
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [theme, setTheme] = useState(getThemeChoice); // 'system' | 'dark' | 'light'
  const messagesEndRef = useRef(null);
  // The chat the user opened last. A slow request for an older chat
  // must not overwrite the messages of the chat opened after it.
  const latestChatRef = useRef(null);
  const stopRef = useRef(null); // AbortController of the answer being written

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

  // When the page opens: load the chat list and open the most recent chat.
  // Just logged in after chatting as a guest: that chat is saved first, so
  // it is the most recent one and opens.
  useEffect(() => {
    if (isGuest) return; // a guest has no saved chats
    let cancelled = false; // React StrictMode runs effects twice in development

    takeGuestChat(({ messages, appId }) =>
      importGuestChat(
        messages.map(({ role, content }) => ({ role, content })),
        appId,
      ).catch(error => console.error('Error saving the guest chat:', error)),
    )
      .then(() => getChats())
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
  }, [isGuest]);

  // Projects are loaded separately: if this fails, chats still work
  useEffect(() => {
    if (isGuest) return;
    let cancelled = false;

    getProjects()
      .then(list => {
        if (!cancelled) setProjects(list);
      })
      .catch(error => console.error('Error loading projects:', error));

    return () => {
      cancelled = true;
    };
  }, [isGuest]);

  // A guest's chat is kept in this tab until they log in (utils/guestChat.js)
  useEffect(() => {
    if (isGuest) saveGuestChat(conversations, activeAppId);
  }, [isGuest, conversations, activeAppId]);

  useEffect(() => {
    // Only the computer's choice is remembered; on a phone it always starts closed
    if (!isSmallScreen()) localStorage.setItem('sidebarOpen', String(isSidebarOpen));
  }, [isSidebarOpen]);

  useEffect(() => {
    localStorage.setItem('model', modelId);
  }, [modelId]);

  // Models for the header picker. A remembered model that no longer
  // exists falls back to the first one.
  useEffect(() => {
    let cancelled = false;

    getModels()
      .then(list => {
        if (cancelled) return;
        setModels(list);
        setModelId(current =>
          list.some(model => model.id === current) ? current : list[0]?.id || 'flash',
        );
      })
      .catch(error => console.error('Error loading models:', error));

    return () => {
      cancelled = true;
    };
  }, []);

  // The Apps list is small and loaded once
  useEffect(() => {
    let cancelled = false;

    getApps()
      .then(list => {
        if (!cancelled) setApps(list);
      })
      .catch(error => {
        console.error('Error loading apps:', error);
        if (!cancelled) setAppsError(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // While an answer is loading, switching chats is blocked,
  // otherwise the answer would appear in the wrong chat
  const handleSelectChat = chatId => {
    if (isLoading) return;
    setView('chat'); // also when coming back from the Images gallery
    setActiveAppId(null); // an app is only chosen for a new chat
    if (chatId === activeChatId) return;
    setConversations([]);
    openChat(chatId);
  };

  // "New chat": empty screen; the backend creates the chat on the first question
  const handleNewChat = () => {
    if (isLoading) return;
    setView('chat');
    setActiveAppId(null);
    setDeepResearch(false);
    latestChatRef.current = null;
    setActiveChatId(null);
    setConversations([]);
  };

  // Sidebar "Images": show the gallery instead of the chat
  const handleOpenImages = () => {
    if (isLoading) return;
    setView('images');
  };

  // Sidebar "Deep research": a new chat whose first question gets a research report
  const handleStartDeepResearch = () => {
    if (isLoading) return;
    handleNewChat();
    setDeepResearch(true);
  };

  // ---- Apps and Codex ----

  const handleOpenApps = () => {
    if (isLoading) return;
    setView('apps');
  };

  // Apps page → a new chat where the AI acts as the chosen helper
  const handleStartApp = appId => {
    if (isLoading) return;
    handleNewChat();
    setActiveAppId(appId);
  };

  // Codex page: whatever was open before, the request starts a new chat
  const handleOpenCodex = () => {
    if (isLoading) return;
    latestChatRef.current = null;
    setActiveChatId(null);
    setConversations([]);
    setActiveAppId(null);
    setView('codex');
  };

  const handleRunCodex = question => {
    handleSendMessage(question, { appId: 'codex' });
  };

  // ---- Projects ----

  // Open a project's page; a question typed there starts a new chat in it
  const handleOpenProject = projectId => {
    if (isLoading) return;
    latestChatRef.current = null;
    setActiveChatId(null);
    setConversations([]);
    setActiveProjectId(projectId);
    setActiveAppId(null);
    setView('project');
  };

  const handleCreateProject = async name => {
    try {
      const project = await createProject(name);
      setProjects(prev => [project, ...prev]);
      handleOpenProject(project.id);
    } catch (error) {
      console.error('Error creating project:', error);
      alert(error.response?.data?.message || 'Could not create the project.');
    }
  };

  const handleRenameProject = async (projectId, name) => {
    try {
      const saved = await renameProject(projectId, name);
      setProjects(prev =>
        prev.map(project =>
          project.id === projectId ? { ...project, name: saved.name } : project,
        ),
      );
    } catch (error) {
      console.error('Error renaming project:', error);
      alert(error.response?.data?.message || 'Could not rename the project.');
    }
  };

  // The project is deleted; its chats are kept and move back to Recents
  const handleDeleteProject = async projectId => {
    if (isLoading) return;
    try {
      await deleteProject(projectId);
      setProjects(prev => prev.filter(project => project.id !== projectId));
      setChats(prev =>
        prev.map(chat =>
          chat.project_id === projectId ? { ...chat, project_id: null } : chat,
        ),
      );
      if (view === 'project' && activeProjectId === projectId) {
        handleNewChat();
      }
    } catch (error) {
      console.error('Error deleting project:', error);
      alert(error.response?.data?.message || 'Could not delete the project.');
    }
  };

  // "..." menu → Move to project (projectId null = remove from its project)
  const handleMoveChat = async (chatId, projectId) => {
    try {
      const saved = await moveChatToProject(chatId, projectId);
      setChats(prev =>
        prev.map(chat =>
          chat.id === chatId ? { ...chat, project_id: saved.project_id } : chat,
        ),
      );
    } catch (error) {
      console.error('Error moving chat:', error);
      alert(error.response?.data?.message || 'Could not move the chat.');
    }
  };

  // ---- Chats ----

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
  // Returns true when the chat was deleted (used by Settings → Archived chats)
  const handleDeleteChat = async chatId => {
    if (isLoading) return false; // the answer being written may belong to this chat
    try {
      await deleteChat(chatId);
      setChats(prev => prev.filter(chat => chat.id !== chatId));
      // The open chat was deleted: show an empty new chat instead
      if (chatId === activeChatId) {
        latestChatRef.current = null;
        setActiveChatId(null);
        setConversations([]);
      }
      return true;
    } catch (error) {
      console.error('Error deleting chat:', error);
      alert(error.response?.data?.message || 'Could not delete the chat.');
      return false;
    }
  };

  // "..." menu → Archive: hide the chat from Recents (Settings lists it)
  const handleArchiveChat = async chatId => {
    if (isLoading) return;
    try {
      await setChatArchived(chatId, true);
      setChats(prev => prev.filter(chat => chat.id !== chatId));
      // The open chat was archived: show an empty new chat instead
      if (chatId === activeChatId) {
        latestChatRef.current = null;
        setActiveChatId(null);
        setConversations([]);
      }
    } catch (error) {
      console.error('Error archiving chat:', error);
      alert(error.response?.data?.message || 'Could not archive the chat.');
    }
  };

  // Settings → Unarchive: back to Recents. Returns true when it worked.
  const handleUnarchiveChat = async chatId => {
    try {
      await setChatArchived(chatId, false);
      setChats(await getChats());
      return true;
    } catch (error) {
      console.error('Error unarchiving chat:', error);
      alert(error.response?.data?.message || 'Could not unarchive the chat.');
      return false;
    }
  };

  // Settings → click an archived chat: open it (it stays archived until
  // you continue it or unarchive it)
  const handleOpenArchivedChat = chatId => {
    setIsSettingsOpen(false);
    handleSelectChat(chatId);
  };

  // Share window created or deleted a link: remember it in the chat list
  const handleShareChange = (chatId, token) => {
    setChats(prev =>
      prev.map(chat => (chat.id === chatId ? { ...chat, share_token: token } : chat)),
    );
  };

  const handleThemeChange = choice => {
    setTheme(choice);
    applyTheme(choice);
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversations, isLoading, view]);

  // options from the "+" menu: { attachments: [{name, mimeType, data, previewUrl}], thinking }
  // editMessageId: "Edit" on a saved question; the new question becomes
  // another version of it (its files are kept by the backend)
  const handleSendMessage = async (
    question,
    {
      attachments = [],
      thinking = false,
      appId: requestedAppId = null,
      editMessageId = null,
    } = {},
  ) => {
    if (isGuest) {
      handleGuestMessage(question, {
        attachments,
        thinking,
        appId: requestedAppId,
      });
      return;
    }
    // An app only applies when a new chat starts; an existing chat keeps its own
    const appId = activeChatId ? null : requestedAppId || activeAppId;
    setActiveAppId(null);
    // Typed on a project's page → the new chat is created inside that project
    const projectId = view === 'project' ? activeProjectId : null;
    // Deep research is used for this one question, then turned off (like ChatGPT).
    // An edit is not a new question, so it leaves the Deep research choice alone.
    const research = editMessageId ? false : deepResearch;
    if (!editMessageId) setDeepResearch(false);
    const editedMessage = editMessageId
      ? conversations.find(msg => msg.id === editMessageId)
      : null;
    setView('chat');
    setLoadingText(research ? 'Researching... a report can take a minute.' : '');

    // Optimistically add user message (files shown from their local preview links)
    const tempUserMessage = {
      id: Date.now(),
      role: 'user',
      content: question,
      isTemp: true, // not saved yet: no Edit button
      // an edited question keeps its saved files
      attachments: editedMessage
        ? editedMessage.attachments || []
        : attachments.map((file, index) => ({
            id: `temp-${index}`,
            name: file.name,
            mimeType: file.mimeType,
            previewUrl: file.previewUrl,
          })),
    };
    // An edit replaces the edited question and everything after it
    setConversations(prev => {
      const editIndex = editMessageId
        ? prev.findIndex(msg => msg.id === editMessageId)
        : -1;
      const kept = editIndex >= 0 ? prev.slice(0, editIndex) : prev;
      return [...kept, tempUserMessage];
    });
    setIsLoading(true);

    // The answer arrives word by word into this placeholder message
    const streamingId = `streaming-${Date.now()}`;
    const controller = new AbortController(); // the Stop button aborts it
    stopRef.current = controller;

    // Refresh Recents (shows a new chat / moves this chat to the top).
    // Not awaited: if this fails, the answer is still shown normally.
    const refreshChats = () =>
      getChats()
        .then(setChats)
        .catch(error => console.error('Error refreshing chats:', error));

    try {
      // activeChatId null → the backend creates a new chat for this question
      const { assistantConversation, conversations: savedChat } = await streamQuestion(
        question,
        activeChatId,
        {
          // only what the backend needs (not the local preview link)
          attachments: attachments.map(({ name, mimeType, data }) => ({
            name,
            mimeType,
            data,
          })),
          thinking,
          deepResearch: research,
          projectId,
          appId,
          model: modelId,
          editMessageId,
        },
        {
          signal: controller.signal,
          // The question is saved: show the saved version and an empty answer
          onStart: ({ chat, userConversation }) => {
            latestChatRef.current = chat.id; // a new chat now has an id
            setActiveChatId(chat.id);
            setConversations(prev => [
              ...prev.filter(msg => msg.id !== tempUserMessage.id),
              userConversation,
              {
                id: streamingId,
                role: 'assistant',
                content: '',
                isStreaming: true,
              },
            ]);
            // The saved files are loaded from the server: free the local previews
            attachments.forEach(file => URL.revokeObjectURL(file.previewUrl));
            refreshChats();
          },
          onText: text => {
            setConversations(prev =>
              prev.map(msg =>
                msg.id === streamingId ? { ...msg, content: msg.content + text } : msg,
              ),
            );
          },
        },
      );

      if (savedChat) {
        // After an edit the whole chat comes back, with the "< 2/2 >" info
        if (latestChatRef.current === activeChatId) setConversations(savedChat);
      } else {
        // Finished: the placeholder becomes the saved answer
        setConversations(prev =>
          prev.map(msg => (msg.id === streamingId ? assistantConversation : msg)),
        );
      }
    } catch (error) {
      if (controller.signal.aborted) {
        // Stopped: keep what was written for now
        setConversations(prev =>
          prev.map(msg =>
            msg.id === streamingId
              ? { ...msg, isStreaming: false, content: msg.content.trim() || STOPPED_NOTE }
              : msg,
          ),
        );
        // Words already on the way when Stop was pressed are saved by the
        // server but never shown here, so load the saved chat a moment later
        // (the screen then matches what a page reload would show).
        const stoppedChatId = latestChatRef.current;
        if (stoppedChatId) {
          setTimeout(() => {
            getConversations(stoppedChatId)
              .then(messages => {
                if (latestChatRef.current === stoppedChatId) {
                  setConversations(messages);
                }
              })
              .catch(error => console.error('Error reloading chat:', error));
          }, 1000);
        }
        return;
      }

      console.error('Error posting conversation:', error);

      // A safe message from the backend, or a general one (e.g. backend stopped)
      const errorMessage =
        error.userMessage || 'There was an error generating a response.';

      // A failed edit leaves the chat as it was: show the saved messages again
      if (editMessageId && activeChatId) {
        const chatId = activeChatId;
        getConversations(chatId)
          .then(messages => {
            if (latestChatRef.current === chatId) setConversations(messages);
          })
          .catch(reloadError => console.error('Error reloading chat:', reloadError));
        alert(error.userMessage || 'Could not edit the message. Please try again.');
        return;
      }

      // The backend undid a new chat, so the screen is a new chat again
      if (error.chatRemoved) {
        latestChatRef.current = null;
        setActiveChatId(null);
        refreshChats();
      }

      setConversations(prev => [
        ...prev.filter(msg => msg.id !== streamingId),
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: errorMessage,
          isError: true, // not saved: no Copy / Regenerate buttons
        },
      ]);
    } finally {
      stopRef.current = null;
      setIsLoading(false);
      refreshChats(); // e.g. the chat moved to the top of Recents
    }
  };

  // A guest's question: answered like any other, but nothing is saved.
  // The chat so far is sent along so the AI knows what was said before.
  const handleGuestMessage = async (
    question,
    { attachments = [], thinking = false, appId: requestedAppId = null } = {},
  ) => {
    // The app chosen for this chat stays for its later questions
    const appId = requestedAppId || activeAppId;
    const research = deepResearch;
    setDeepResearch(false);
    setView('chat');
    setLoadingText(research ? 'Researching... a report can take a minute.' : '');

    const history = conversations
      .filter(msg => !msg.isError && !msg.isStreaming && msg.content)
      .slice(-GUEST_HISTORY_LIMIT)
      .map(({ role, content }) => ({ role, content }));

    const now = Date.now();
    const userMessage = {
      id: `guest-${now}`,
      role: 'user',
      content: question,
      isTemp: true, // no Edit button: guest messages are not saved
      attachments: attachments.map((file, index) => ({
        id: `guest-${now}-${index}`,
        name: file.name,
        mimeType: file.mimeType,
        previewUrl: file.previewUrl, // kept: there is no saved copy to show
      })),
    };
    const streamingId = `streaming-${now}`;
    setConversations(prev => [
      ...prev,
      userMessage,
      { id: streamingId, role: 'assistant', content: '', isStreaming: true },
    ]);
    setIsLoading(true);
    const controller = new AbortController();
    stopRef.current = controller;

    try {
      const { assistantConversation } = await streamGuestQuestion(
        question,
        history,
        {
          attachments: attachments.map(({ name, mimeType, data }) => ({
            name,
            mimeType,
            data,
          })),
          thinking,
          deepResearch: research,
          appId,
          model: modelId,
        },
        {
          signal: controller.signal,
          onText: text => {
            setConversations(prev =>
              prev.map(msg =>
                msg.id === streamingId ? { ...msg, content: msg.content + text } : msg,
              ),
            );
          },
        },
      );
      setConversations(prev =>
        prev.map(msg =>
          msg.id === streamingId ? { id: streamingId, ...assistantConversation } : msg,
        ),
      );
    } catch (error) {
      if (controller.signal.aborted) {
        // Stopped: keep what was written
        setConversations(prev =>
          prev.map(msg =>
            msg.id === streamingId
              ? {
                  ...msg,
                  isStreaming: false,
                  content: msg.content.trim() || STOPPED_NOTE,
                }
              : msg,
          ),
        );
        return;
      }
      console.error('Error posting conversation:', error);
      setConversations(prev => [
        ...prev.filter(msg => msg.id !== streamingId),
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: error.userMessage || 'There was an error generating a response.',
          isError: true,
        },
      ]);
    } finally {
      stopRef.current = null;
      setIsLoading(false);
    }
  };

  // Stop button: cancel the answer that is being written
  const handleStop = () => {
    stopRef.current?.abort();
  };

  // "Edit" on a saved question: send the new text in its place
  const handleEditMessage = (messageId, text) => {
    if (isLoading) return;
    handleSendMessage(text, { editMessageId: messageId });
  };

  // "< 2/3 >" on a message: show another version of it (and what followed it)
  const handleSwitchVersion = async messageId => {
    if (isLoading || !activeChatId) return;
    const chatId = activeChatId;
    try {
      const messages = await switchVersion(chatId, messageId);
      if (latestChatRef.current === chatId) setConversations(messages);
    } catch (error) {
      console.error('Error switching version:', error);
      alert(error.response?.data?.message || 'Could not show that version.');
    }
  };

  // "Regenerate" under the last answer: ask again; the new answer becomes
  // another version of it
  const handleRegenerate = async () => {
    if (isLoading || !activeChatId) return;
    const chatId = activeChatId;
    const previousAnswer = conversations[conversations.length - 1];

    // Hide the old answer while the new one is being written
    setConversations(prev => prev.slice(0, -1));
    setLoadingText('');
    setIsLoading(true);

    try {
      // The chat comes back showing the new answer; the old one is version 1
      const messages = await regenerateAnswer(chatId, modelId);
      if (latestChatRef.current === chatId) {
        setConversations(messages);
      }
    } catch (error) {
      console.error('Error regenerating answer:', error);
      // Keep the old answer and explain what went wrong
      if (latestChatRef.current === chatId) {
        setConversations(prev => [
          ...prev,
          previousAnswer,
          {
            id: Date.now(),
            role: 'assistant',
            content:
              error.response?.data?.message || 'Could not regenerate the answer.',
            isError: true,
          },
        ]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const activeProject = projects.find(project => project.id === activeProjectId);
  const activeChat = chats.find(chat => chat.id === activeChatId); // for Share
  const isEmptyChat = conversations.length === 0 && !isLoading;
  // The app chosen for the new chat that is about to start (shown as a pill)
  const pendingApp =
    activeChatId === null ? apps?.find(app => app.id === activeAppId) : undefined;

  // On a phone, going somewhere from the sidebar also closes it (like ChatGPT)
  const closingOnPhone =
    handler =>
    (...args) => {
      if (isSmallScreen()) setIsSidebarOpen(false);
      return handler(...args);
    };

  return (
    <div className='app'>
      {isSidebarOpen && (
        // Phone only (hidden by CSS on a computer): tap outside to close
        <div className='sidebarBackdrop' onClick={() => setIsSidebarOpen(false)} />
      )}
      {isSidebarOpen && (
        <Sidebar
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={closingOnPhone(handleSelectChat)}
          onNewChat={closingOnPhone(handleNewChat)}
          onRenameChat={handleRenameChat}
          onDeleteChat={handleDeleteChat}
          onMoveChat={handleMoveChat}
          onShareChat={setShareTarget}
          onArchiveChat={handleArchiveChat}
          activeView={view}
          onOpenImages={closingOnPhone(handleOpenImages)}
          onStartDeepResearch={closingOnPhone(handleStartDeepResearch)}
          onOpenApps={closingOnPhone(handleOpenApps)}
          onOpenCodex={closingOnPhone(handleOpenCodex)}
          projects={projects}
          activeProjectId={activeProjectId}
          onOpenProject={closingOnPhone(handleOpenProject)}
          onCreateProject={handleCreateProject}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
          onCloseSidebar={() => setIsSidebarOpen(false)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          user={user}
          onOpenAuth={onOpenAuth}
          isBusy={isLoading}
        />
      )}

      <main className='chat'>
        <ChatHeader
          models={models}
          modelId={modelId}
          onModelChange={setModelId}
          isSidebarOpen={isSidebarOpen}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onNewChat={handleNewChat}
          onShare={
            view === 'chat' && activeChat ? () => setShareTarget(activeChat) : undefined
          }
          // the avatar is in the sidebar's profile row; here only when it is closed
          onOpenSettings={isSidebarOpen ? undefined : () => setIsSettingsOpen(true)}
          user={user}
          onOpenAuth={onOpenAuth}
        />

        {view === 'apps' ? (
          <AppsPage apps={apps} hasError={appsError} onStartApp={handleStartApp} />
        ) : view === 'codex' ? (
          <CodexPage onRun={handleRunCodex} isLoading={isLoading} />
        ) : view === 'images' ? (
          // Clicking an image opens the chat it was sent in
          <ImageGallery onOpenChat={handleSelectChat} />
        ) : view === 'project' && activeProject ? (
          <ProjectView
            project={activeProject}
            chats={chats.filter(chat => chat.project_id === activeProject.id)}
            projects={projects}
            onSelectChat={handleSelectChat}
            onRenameChat={handleRenameChat}
            onMoveChat={handleMoveChat}
            onShareChat={setShareTarget}
            onArchiveChat={handleArchiveChat}
            onDeleteChat={handleDeleteChat}
            isBusy={isLoading}
          >
            <ChatInput
              handleSendMessage={handleSendMessage}
              isLoading={isLoading}
              onStop={handleStop}
              deepResearch={deepResearch}
              onDeepResearchChange={setDeepResearch}
              placeholder={`New chat in ${activeProject.name}`}
            />
          </ProjectView>
        ) : (
          <>
            {/* A new, empty chat shows the greeting with the input right
                under it, in the middle of the page (like ChatGPT) */}
            <div className={`chatBody ${isEmptyChat ? 'chatBodyEmpty' : ''}`}>
              <MessageList
                conversations={conversations}
                isLoading={isLoading}
                messagesEndRef={messagesEndRef}
                loadingText={loadingText}
                emptyTitle={pendingApp?.name}
                emptyText={pendingApp?.description}
                onRegenerate={activeChatId ? handleRegenerate : undefined}
                onEdit={activeChatId ? handleEditMessage : undefined}
                onSwitchVersion={activeChatId ? handleSwitchVersion : undefined}
              />

              <ChatInput
                handleSendMessage={handleSendMessage}
                isLoading={isLoading}
                onStop={handleStop}
                deepResearch={deepResearch}
                onDeepResearchChange={setDeepResearch}
                appName={pendingApp?.name}
                onClearApp={() => setActiveAppId(null)}
                placeholder={pendingApp?.starter}
              />
            </div>
          </>
        )}
      </main>

      {shareTarget && (
        <ShareDialog
          chat={shareTarget}
          onChange={handleShareChange}
          onClose={() => setShareTarget(null)}
        />
      )}

      {isSettingsOpen && (
        <SettingsDialog
          theme={theme}
          onThemeChange={handleThemeChange}
          onOpenChat={handleOpenArchivedChat}
          onUnarchive={handleUnarchiveChat}
          onDeleteChat={handleDeleteChat}
          user={user}
          onLogout={onLogout}
          onAccountDeleted={onAccountDeleted}
          onOpenAuth={mode => {
            setIsSettingsOpen(false);
            onOpenAuth(mode);
          }}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
