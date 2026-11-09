import { useEffect, useRef, useState } from "react";
import { getMessages, sendMessage } from "./messageApi.js";

export default function ProfileChat({ recipient, onClose }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    getMessages(recipient.userId).then(setMessages).catch((requestError) => setError(requestError.message));
  }, [recipient.userId]);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), [messages]);

  async function submit(event) {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const created = await sendMessage(recipient.userId, text);
      setMessages((current) => [...current, created]);
      setText("");
    } catch (requestError) { setError(requestError.message); }
    finally { setSending(false); }
  }

  return <div className="profile-chat-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="profile-chat" role="dialog" aria-modal="true" aria-label={`Chat with ${recipient.name}`}>
      <header className="profile-chat-header"><div><span>Message</span><h2>{recipient.name}</h2></div><button type="button" aria-label="Close chat" onClick={onClose}>×</button></header>
      <div className="profile-chat-messages">
        {!messages.length && !error && <p className="profile-chat-empty">No messages yet. Start the conversation.</p>}
        {messages.map((message) => <article className={`profile-chat-bubble${message.isMine ? " mine" : ""}`} key={message.id}>
          {message.sharedPost && <div className="shared-post-preview"><strong>{message.sharedPost.category || "Post"}: {message.sharedPost.title}</strong><p>{message.sharedPost.description}</p>{message.sharedPost.media?.[0]?.type === "image" && <img src={message.sharedPost.media[0].url} alt="Shared post" />}</div>}
          {message.text !== "Shared a post with you" && <p>{message.text}</p>}
        </article>)}
        <div ref={bottomRef} />
      </div>
      {error && <p className="profile-message" role="alert">{error}</p>}
      <form className="profile-chat-form" onSubmit={submit}>
        <input aria-label="Message" maxLength="2000" value={text} onChange={(event) => setText(event.target.value)} placeholder={`Message ${recipient.name}`} />
        <button type="submit" disabled={!text.trim() || sending}>{sending ? "Sending..." : "Send"}</button>
      </form>
    </section>
  </div>;
}
