import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Icon from "../home/Icon.jsx";
import { clearConversation, deleteConversation, getInbox, getMessages, sendMessage } from "../profile/messageApi.js";
import "./Messages.css";

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}

function Avatar({ person, size = "" }) {
  return <span className={`messages-avatar${size ? ` ${size}` : ""}`} aria-hidden="true">
    {person.photoUrl ? <img src={person.photoUrl} alt="" /> : initials(person.name)}
  </span>;
}

function formatTime(value, includeDate = false) {
  if (!value) return "";
  const date = new Date(value);
  return new Intl.DateTimeFormat(undefined, includeDate
    ? { dateStyle: "medium", timeStyle: "short" }
    : { hour: "numeric", minute: "2-digit" }).format(date);
}

function mergeMessages(current, incoming) {
  if (current.length === incoming.length && current.every((message, index) => message.id === incoming[index]?.id)) return current;
  const byId = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => byId.set(message.id, message));
  return [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

export default function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedId = searchParams.get("userId") || "";
  const [inbox, setInbox] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [contactMenuId, setContactMenuId] = useState("");
  const [clearingChat, setClearingChat] = useState(false);
  const messageEndRef = useRef(null);
  const messageRequestId = useRef("");

  const refreshInbox = useCallback(async () => {
    try {
      const people = await getInbox();
      setInbox(people);
      if (requestedId && people.some((person) => person.id === requestedId)) setSelectedId(requestedId);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoadingInbox(false);
    }
  }, [requestedId]);

  useEffect(() => {
    refreshInbox();
    const timer = window.setInterval(refreshInbox, 12000);
    return () => window.clearInterval(timer);
  }, [refreshInbox]);

  const selected = inbox.find((person) => person.id === selectedId) || null;

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    let fetching = false;
    setMessages([]);
    setLoadingThread(true);
    const load = async (initial = false) => {
      if (fetching) return;
      fetching = true;
      try {
        const items = await getMessages(selectedId);
        if (!active) return;
        setMessages((current) => mergeMessages(current, items));
        setError("");
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        fetching = false;
        if (active && initial) setLoadingThread(false);
      }
    };
    load(true);
    const timer = window.setInterval(() => load(), 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [selectedId]);

  useEffect(() => { messageRequestId.current = ""; }, [selectedId]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, selectedId]);

  const filteredInbox = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return inbox;
    return inbox.filter((person) => `${person.name} ${person.username}`.toLowerCase().includes(query));
  }, [inbox, search]);

  async function submitMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!selected || !text || sending) return;
    setSending(true);
    setError("");
    try {
      if (!messageRequestId.current) messageRequestId.current = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const created = await sendMessage(selected.id, text, messageRequestId.current);
      setMessages((current) => mergeMessages(current, [created]));
      setDraft("");
      messageRequestId.current = "";
      refreshInbox();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  async function clearSelectedChat() {
    if (!selected || clearingChat) return;
    const confirmed = window.confirm(`Clear your chat with ${selected.name}? This only clears it from your view.`);
    if (!confirmed) return;
    setClearingChat(true);
    setError("");
    try {
      await clearConversation(selected.id);
      setMessages([]);
      setSelectedId("");
      setChatMenuOpen(false);
      setSearchParams({});
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setClearingChat(false);
    }
  }

  async function clearContactChat(person) {
    if (!window.confirm(`Clear your chat with ${person.name}? The person will stay in your chat list.`)) return;
    try {
      await clearConversation(person.id);
      if (selectedId === person.id) setMessages([]);
      setContactMenuId("");
      refreshInbox();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteContactChat(person) {
    if (!window.confirm(`Delete your chat with ${person.name} from your chat list? Their chat history will not be affected.`)) return;
    try {
      await deleteConversation(person.id);
      setInbox((current) => current.filter((item) => item.id !== person.id));
      setContactMenuId("");
      if (selectedId === person.id) {
        setMessages([]);
        setSelectedId("");
        setSearchParams({});
      } else {
        refreshInbox();
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return <section className="home-content messages-content" aria-label="Messages">
    <header className="messages-page-heading">
      <div><p>MY-UIT NETWORK</p><h1>Messages</h1></div>
    </header>
    <div className="messages-workspace">
      <aside className={`messages-inbox${selected ? " has-selection" : ""}`} aria-label="Conversations">
        <div className="messages-inbox-heading"><h2>Chats</h2><span>{inbox.length}</span></div>
        <label className="messages-search"><Icon name="search" size={17} /><input type="search" placeholder="Search people" aria-label="Search people" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        {error && !selected && <p className="messages-error" role="alert">{error}</p>}
        <div className="messages-contact-list">
          {loadingInbox && <p className="messages-empty">Loading conversations…</p>}
          {!loadingInbox && !filteredInbox.length && <p className="messages-empty">{search ? "No matching people." : "Follow people to start a conversation."}</p>}
          {filteredInbox.map((person) => <div className={`messages-contact${selectedId === person.id ? " active" : ""}`} key={person.id}>
            <Link className="messages-contact-profile" to={`/profile/${person.id}`} aria-label={`Open ${person.name}'s profile`}><Avatar person={person} /></Link>
            <button type="button" className="messages-contact-select" onClick={() => { setSelectedId(person.id); setChatMenuOpen(false); setSearchParams({ userId: person.id }); }}>
              <span className="messages-contact-copy"><strong>{person.name}</strong><small>{person.latestMessage ? `${person.latestMessage.isMine ? "You: " : ""}${person.latestMessage.text}` : person.username}</small></span>
              {person.latestMessage && <time>{formatTime(person.latestMessage.createdAt)}</time>}
            </button>
            <div className="messages-contact-menu-wrap"><button type="button" className="messages-contact-menu-button" aria-label={`Options for chat with ${person.name}`} aria-expanded={contactMenuId === person.id} onClick={() => setContactMenuId((current) => current === person.id ? "" : person.id)}><Icon name="more" size={18} /></button>{contactMenuId === person.id && <div className="messages-contact-menu" role="menu"><button type="button" role="menuitem" onClick={() => clearContactChat(person)}>Clear Chat</button><button type="button" role="menuitem" className="delete" onClick={() => deleteContactChat(person)}>Delete Chat</button></div>}</div>
          </div>)}
        </div>
      </aside>

      <section className={`messages-chat${selected ? " open" : ""}`} aria-label={selected ? `Chat with ${selected.name}` : "Chat window"}>
        {selected ? <>
          <header className="messages-chat-header"><button type="button" className="messages-back" aria-label="Back to conversations" onClick={() => { setSelectedId(""); setChatMenuOpen(false); setSearchParams({}); }}><Icon name="back" size={18} /></button><Link className="messages-profile-link" to={`/profile/${selected.id}`} aria-label={`Open ${selected.name}'s profile`}><Avatar person={selected} /><span><strong>{selected.name}</strong><small>{selected.username}</small></span></Link><div className="messages-chat-menu-wrap"><button type="button" className="messages-chat-menu-button" aria-label="Chat options" aria-expanded={chatMenuOpen} onClick={() => setChatMenuOpen((open) => !open)}><Icon name="more" size={20} /></button>{chatMenuOpen && <div className="messages-chat-menu" role="menu"><button type="button" role="menuitem" onClick={clearSelectedChat} disabled={clearingChat}>{clearingChat ? "Clearing…" : "Clear Chat"}</button></div>}</div></header>
          <div className="messages-thread" aria-live="polite">
            {loadingThread && <p className="messages-empty">Loading conversation…</p>}
            {!loadingThread && !messages.length && <div className="messages-start"><Avatar person={selected} size="large" /><h2>{selected.name}</h2><p>{selected.username}</p><span>Start a conversation</span></div>}
            {messages.map((message) => <article className={`messages-bubble${message.isMine ? " mine" : ""}`} key={message.id}>
              {message.sharedPost && <div className="messages-shared-post"><strong>{message.sharedPost.category || "Post"}: {message.sharedPost.title}</strong><p>{message.sharedPost.description}</p></div>}
              {message.text !== "Shared a post with you" && <p>{message.text}</p>}
              <time dateTime={message.createdAt}>{formatTime(message.createdAt, true)}</time>
            </article>)}
            <div ref={messageEndRef} />
          </div>
          {error && <p className="messages-error" role="alert">{error}</p>}
          <form className="messages-composer" onSubmit={submitMessage}>
            <input value={draft} onChange={(event) => { messageRequestId.current = ""; setDraft(event.target.value); }} maxLength={2000} placeholder="Write a message…" aria-label="Write a message" />
            <button type="submit" disabled={!draft.trim() || sending} aria-label="Send message"><Icon name="send" size={18} /></button>
          </form>
        </> : <div className="messages-placeholder"><span className="messages-placeholder-icon"><Icon name="message" size={30} /></span><h2>{requestedId && !loadingInbox ? "Follow to Message" : "Your messages"}</h2><p>{requestedId && !loadingInbox ? "You need to follow this person before starting a new conversation." : "Select a conversation to start chatting."}</p>{requestedId && !loadingInbox && <Link to={`/profile/${requestedId}`}>View profile and follow</Link>}</div>}
      </section>
    </div>
  </section>;
}
