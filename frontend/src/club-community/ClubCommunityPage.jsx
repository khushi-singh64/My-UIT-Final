import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../home/Icon.jsx";
import { getTokenClaims } from "../auth/token.js";
import { useAppLayoutActions } from "../home/AppLayoutContext.jsx";
import { createCommunity, deleteCommunity, getAttachment, getCommunity, getMessages, joinCommunity, listCommunities, removeMember, sendMessage, streamUrl, toggleAdmin, updateCommunity } from "./clubCommunityApi.js";
import "./clubCommunity.css";

function Attachment({ attachment }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let objectUrl;
    let active = true;
    getAttachment(attachment.url).then((blob) => {
      objectUrl = URL.createObjectURL(blob);
      if (active) setUrl(objectUrl);
    }).catch(() => {});
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [attachment.url]);
  if (!url) return <p className="club-attachment-loading">Loading attachment…</p>;
  if (attachment.mimeType.startsWith("image/")) return <a href={url} target="_blank" rel="noreferrer"><img className="club-message-image" src={url} alt={attachment.filename} /></a>;
  if (attachment.mimeType.startsWith("video/")) return <video className="club-message-video" src={url} controls preload="metadata" />;
  return <a className="club-file-link" href={url} download={attachment.filename}><Icon name="document" size={18} />{attachment.filename}</a>;
}

function getCoverLayout(frameWidth, frameHeight, naturalWidth, naturalHeight, zoom = 1) {
  const scale = Math.max(frameWidth / naturalWidth, frameHeight / naturalHeight) * 1.12 * zoom;
  const imageWidth = naturalWidth * scale;
  const imageHeight = naturalHeight * scale;
  return { imageWidth, imageHeight, travelX: imageWidth - frameWidth, travelY: imageHeight - frameHeight };
}

function CommunityPhoto({ src, className = "", position }) {
  const iconSize = className.includes("chat") ? 21 : 34;
  const imageRef = useRef(null);
  const [layout, setLayout] = useState(null);
  const zoom = position?.zoom || 1;
  const measurePhoto = useCallback(() => {
    const image = imageRef.current;
    const frame = image?.parentElement;
    if (!image?.naturalWidth || !frame) return;
    const rect = frame.getBoundingClientRect();
    setLayout(getCoverLayout(rect.width, rect.height, image.naturalWidth, image.naturalHeight, zoom));
  }, [zoom]);
  useEffect(() => {
    if (!src || !imageRef.current?.parentElement) return undefined;
    const frame = imageRef.current.parentElement;
    const observer = new ResizeObserver(measurePhoto);
    observer.observe(frame);
    measurePhoto();
    return () => observer.disconnect();
  }, [src, measurePhoto]);
  const imagePosition = position || { x: 50, y: 50 };
  return <>
    <span className="club-photo-fallback"><Icon name="users" size={iconSize} /></span>
    {src && <img ref={imageRef} key={src} className={className} src={src} alt="" onLoad={measurePhoto} style={layout ? { width: `${layout.imageWidth}px`, height: `${layout.imageHeight}px`, left: `${-(layout.travelX * imagePosition.x / 100)}px`, top: `${-(layout.travelY * imagePosition.y / 100)}px` } : undefined} onError={(event) => event.currentTarget.remove()} />}
  </>;
}

export default function ClubCommunityPage() {
  const navigate = useNavigate();
  const claims = getTokenClaims();
  const role = claims?.role?.toLowerCase();
  const canAccessCommunities = ["student", "teacher", "admin", "public"].includes(role);
  const canCreateCommunity = ["student", "teacher"].includes(role);
  const isPlatformAdmin = role === "admin";
  const [communities, setCommunities] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const openCreateCommunity = useCallback(() => setCreateOpen(true), []);
  useAppLayoutActions(canCreateCommunity ? openCreateCommunity : undefined, undefined, "Create Community");
  const [createName, setCreateName] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [communityPhoto, setCommunityPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [coverPosition, setCoverPosition] = useState({ x: 50, y: 50, zoom: 1 });
  const [photoDragging, setPhotoDragging] = useState(false);
  const [previewGeometry, setPreviewGeometry] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [joiningId, setJoiningId] = useState(null);
  const fileInput = useRef(null);
  const photoPreviewUrl = useRef("");
  const photoDrag = useRef(null);
  const previewFrame = useRef(null);
  const previewSizer = useRef(null);
  const messageListRef = useRef(null);
  const followMessagesRef = useRef(true);
  const selectedId = useRef(null);
  const leavingCommunityRef = useRef(null);

  useEffect(() => { selectedId.current = selected?.id || null; }, [selected?.id]);
  useEffect(() => () => { if (photoPreviewUrl.current) URL.revokeObjectURL(photoPreviewUrl.current); }, []);

  function chooseCommunityPhoto(nextFile) {
    if (photoPreviewUrl.current) URL.revokeObjectURL(photoPreviewUrl.current);
    photoPreviewUrl.current = "";
    setCommunityPhoto(nextFile || null);
    setCoverPosition({ x: 50, y: 50, zoom: 1 });
    setPreviewGeometry(null);
    if (nextFile) {
      photoPreviewUrl.current = URL.createObjectURL(nextFile);
      setPhotoPreview(photoPreviewUrl.current);
    } else setPhotoPreview("");
  }

  const measurePreview = useCallback(() => {
    const frame = previewFrame.current;
    const image = previewSizer.current;
    if (!frame || !image?.naturalWidth || !image?.naturalHeight) return;
    const rect = frame.getBoundingClientRect();
    setPreviewGeometry({ frameWidth: rect.width, frameHeight: rect.height, ...getCoverLayout(rect.width, rect.height, image.naturalWidth, image.naturalHeight, coverPosition.zoom) });
  }, [coverPosition.zoom]);

  useEffect(() => {
    if (!createOpen || !photoPreview || !previewFrame.current) return undefined;
    const observer = new ResizeObserver(measurePreview);
    observer.observe(previewFrame.current);
    measurePreview();
    return () => observer.disconnect();
  }, [createOpen, photoPreview, measurePreview]);

  function startPhotoDrag(event) {
    if (event.button !== 0 || !communityPhoto) return;
    const frame = previewFrame.current?.getBoundingClientRect();
    const image = previewSizer.current;
    if (!frame || !image?.naturalWidth || !image?.naturalHeight) return;
    const geometry = { frameWidth: frame.width, frameHeight: frame.height, ...getCoverLayout(frame.width, frame.height, image.naturalWidth, image.naturalHeight, coverPosition.zoom) };
    setPreviewGeometry(geometry);
    photoDrag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startPosition: coverPosition, travelX: geometry.travelX, travelY: geometry.travelY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setPhotoDragging(true);
  }

  function movePhotoDrag(event) {
    const drag = photoDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setCoverPosition((current) => ({
      ...current,
      x: drag.travelX > 0 ? Math.max(0, Math.min(100, drag.startPosition.x - (event.clientX - drag.startX) / drag.travelX * 100)) : drag.startPosition.x,
      y: drag.travelY > 0 ? Math.max(0, Math.min(100, drag.startPosition.y - (event.clientY - drag.startY) / drag.travelY * 100)) : drag.startPosition.y,
    }));
  }

  function stopPhotoDrag() { photoDrag.current = null; setPhotoDragging(false); }

  const refresh = useCallback(async () => {
    const items = await listCommunities();
    setCommunities(items);
    const current = items.find((item) => item.id === selectedId.current && item.joined);
    if (!current) setSelected(null);
    else setSelected(await getCommunity(current.id));
  }, []);

  useEffect(() => {
    if (!canAccessCommunities) { navigate("/login", { replace: true }); return; }
    refresh().catch((requestError) => setError(requestError.message));
  }, [canAccessCommunities, navigate, refresh]);

  useEffect(() => {
    if (!selected?.id) { setMessages([]); return undefined; }
    let active = true;
    followMessagesRef.current = true;
    getCommunity(selected.id).then((full) => { if (active) setSelected(full); }).catch((requestError) => { if (active) { setError(requestError.message); setSelected(null); } });
    getMessages(selected.id).then((items) => { if (active) setMessages(items); }).catch((requestError) => { if (active) setError(requestError.message); });
    const events = new EventSource(streamUrl(selected.id));
    events.addEventListener("message", (event) => {
      const { message } = JSON.parse(event.data);
      if (active) setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
    });
    events.addEventListener("settings", (event) => {
      const { community } = JSON.parse(event.data);
      if (active) setSelected((current) => current?.id === selected.id ? { ...current, ...community } : current);
      refresh().catch(() => {});
    });
    events.addEventListener("members", () => refresh().catch(() => {}));
    events.addEventListener("revoked", () => {
      if (active) {
        const leavingHere = leavingCommunityRef.current === selected.id;
        setSelected(null);
        setMessages([]);
        if (!leavingHere) setError("You no longer have access to this community.");
        refresh().catch(() => {});
      }
      events.close();
    });
    events.addEventListener("deleted", () => {
      if (active) { setSelected(null); setMessages([]); setError("This community has been deleted."); refresh().catch(() => {}); }
      events.close();
    });
    events.onerror = () => { if (active && events.readyState === EventSource.CLOSED) setError("Live chat connection closed. Reopen the community to reconnect."); };
    return () => { active = false; events.close(); };
  }, [selected?.id, refresh]);

  useEffect(() => {
    const list = messageListRef.current;
    if (list && followMessagesRef.current) list.scrollTop = list.scrollHeight;
  }, [messages.length, selected?.id]);

  async function handleCreate(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let cover;
      if (communityPhoto) cover = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ name: communityPhoto.name, type: communityPhoto.type, data: reader.result });
        reader.onerror = () => reject(new Error("Unable to read the selected community photo."));
        reader.readAsDataURL(communityPhoto);
      });
      const item = await createCommunity({ name: createName, description: createDescription, ...(cover ? { cover, coverPosition } : {}) });
      setCommunities((current) => [item, ...current]);
      setSelected(item);
      setCreateOpen(false);
      setCreateName("");
      setCreateDescription("");
      chooseCommunityPhoto(null);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function handleDeleteCommunity(community = selected) {
    if (!community || (!community.isOwner && !isPlatformAdmin) || !window.confirm("Are you sure you want to delete this community? This action cannot be undone.")) return;
    setBusy(true);
    setError("");
    try {
      await deleteCommunity(community.id);
      setCommunities((current) => current.filter((item) => item.id !== community.id));
      if (selected?.id === community.id) { setSelected(null); setMessages([]); setDraft(""); setFile(null); }
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function joinSelectedCommunity(item) {
    setError("");
    if (item.joined || busy || joiningId) return;
    setJoiningId(item.id);
    try {
      const joined = await joinCommunity(item.id);
      if (!joined?.joined) throw new Error("The server did not confirm your membership. Please try again.");
      setCommunities((current) => current.map((community) => community.id === item.id ? joined : community));
    } catch (requestError) { setError(requestError.message); }
    finally { setJoiningId(null); }
  }

  async function openCommunity(item) {
    if (!item.joined) { setError("Join this community before opening its chat."); return; }
    setError("");
    leavingCommunityRef.current = null;
    try { setSelected(await getCommunity(item.id)); }
    catch (requestError) { setError(requestError.message); }
  }

  async function leaveSelectedCommunity() {
    if (!selected || selected.isOwner) { setError("The community Owner cannot leave. Transfer ownership first."); return; }
    if (!window.confirm("Are you sure you want to leave this community?")) return;
    const communityId = selected.id;
    leavingCommunityRef.current = communityId;
    setBusy(true);
    setError("");
    try {
      const result = await removeMember(communityId, "me");
      setCommunities((items) => items.map((item) => item.id === communityId ? { ...item, joined: false, memberCount: result.memberCount } : item));
      setSelected(null);
      setMessages([]);
      setCommunities(await listCommunities());
    } catch (requestError) {
      leavingCommunityRef.current = null;
      setError(requestError.message);
    } finally { setBusy(false); }
  }

  async function submitMessage(event) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      let attachment;
      if (file) attachment = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ filename: file.name, mimeType: file.type || "application/octet-stream", data: reader.result });
        reader.onerror = () => reject(new Error("Unable to read the selected file."));
        reader.readAsDataURL(file);
      });
      const message = await sendMessage(selected.id, { text: draft, ...(attachment ? { attachment } : {}) });
      setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      setDraft("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function manage(promise) {
    setError("");
    try {
      await promise;
      await refresh();
      if (selected) setSelected(await getCommunity(selected.id));
    } catch (requestError) { setError(requestError.message); }
  }

  const canPost = selected && (selected.chatMode !== "announcement" || selected.isOwner || selected.isAdmin);
  return <>
    <section className="home-content club-community-content">
      {!canAccessCommunities ? <div className="club-empty"><h1>Club Community</h1><p>Sign in with a Student, Teacher, or Public account to join and create communities.</p><button type="button" onClick={() => navigate("/login")}>Sign in</button></div> : <>
        <header className="club-page-heading">
          <div><p className="club-eyebrow">MY-UIT COMMUNITY</p><h1>Club Community</h1><p>Find your people, share updates, and stay connected.</p></div>
          {selected && <div className="club-heading-actions"><button type="button" className="club-heading-back" onClick={() => setSelected(null)}>← Back</button></div>}
          {!selected && canCreateCommunity && <button type="button" className="club-primary" onClick={openCreateCommunity}><Icon name="plus" size={18} /> Create community</button>}
        </header>
        {error && <p className="club-error" role="alert">{error}<button type="button" onClick={() => setError("")}>×</button></p>}
        <div className={`club-workspace${selected ? " chat-open" : ""}`}>
          {selected ? <section className="club-chat-panel">
            <header className="club-chat-header"><div className="club-chat-title"><span className="club-chat-avatar"><CommunityPhoto src={selected.coverUrl || selected.coverPhoto} className="club-chat-avatar-image" position={selected.coverPosition} /></span><div><h2>{selected.name}</h2><p>{selected.memberCount} members · {selected.chatMode === "announcement" ? "Announcement Mode" : "Group Chat Mode"}</p></div></div><div className="club-controls">
              {(selected.isOwner || selected.isAdmin) && <><label className="club-mode-control">Chat mode<select value={selected.chatMode} onChange={(event) => manage(updateCommunity(selected.id, { chatMode: event.target.value }))}><option value="group">Group Chat</option><option value="announcement">Announcement</option></select></label><button type="button" className="club-secondary" onClick={() => { const name = window.prompt("Community name", selected.name); if (name?.trim()) manage(updateCommunity(selected.id, { name: name.trim() })); }}>Edit name</button><button type="button" className="club-secondary" onClick={() => { const description = window.prompt("Community description", selected.description || ""); if (description !== null) manage(updateCommunity(selected.id, { description })); }}>Edit description</button></>}
              {(selected.isOwner || isPlatformAdmin) && <button type="button" className="club-danger" onClick={() => handleDeleteCommunity()} disabled={busy}>Delete community</button>}
              {!selected.isOwner && <button type="button" className="club-secondary" onClick={leaveSelectedCommunity} disabled={busy}>Leave</button>}
            </div></header>
            {(selected.isOwner || selected.isAdmin) && <details className="club-members"><summary>Manage members ({selected.members?.length || selected.memberCount})</summary><div>{(selected.members || []).map((member) => <div className="club-member-row" key={member.id}><span>{member.name}{member.id === selected.owner?.id ? " · Owner" : ""}</span><span>{selected.isOwner && member.id !== selected.owner?.id && <button type="button" className="club-secondary" onClick={() => manage(toggleAdmin(selected.id, member.id))}>{selected.admins?.some((admin) => admin.id === member.id) ? "Remove Admin" : "Make Admin"}</button>}{member.id !== selected.owner?.id && <button type="button" className="club-danger" onClick={() => manage(removeMember(selected.id, member.id))}>Remove</button>}</span></div>)}</div></details>}
            <div ref={messageListRef} className="club-message-list" aria-live="polite" onScroll={(event) => { const list = event.currentTarget; followMessagesRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48; }}>
              {messages.map((message) => <article className={`club-message${message.isMine ? " mine" : ""}`} key={message.id}><div className="club-message-meta"><strong>{message.isMine ? "You" : message.sender.name}</strong><time>{new Date(message.createdAt).toLocaleString()}</time></div>{message.text && <p>{message.text}</p>}{message.attachment && <Attachment attachment={message.attachment} />}</article>)}
              {!messages.length && <p className="club-muted club-chat-empty">No messages yet. Start the conversation.</p>}
            </div>
            {canPost ? <form className="club-composer" onSubmit={submitMessage}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" maxLength={2000} aria-label="Message"/><div className="club-composer-actions"><input ref={fileInput} type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} /><span>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : "Files up to 8 MB"}</span><button disabled={busy || (!draft.trim() && !file)}><Icon name="send" size={17}/>{busy ? "Sending…" : "Send"}</button></div></form> : <p className="club-announce-note">Only the Owner and Admins can post in Announcement Mode.</p>}
          </section> : <section className="club-community-grid" aria-label="Communities">{communities.map((item) => <article key={item.id} className={`club-community-card-wrap${item.joined ? " is-joined" : ""}`}>
            <button type="button" className="club-community-card" onClick={() => item.joined && openCommunity(item)} disabled={!item.joined} aria-label={item.joined ? `Open ${item.name}` : `${item.name} community`}>
              <span className="club-card-cover" aria-hidden="true"><CommunityPhoto src={item.coverUrl || item.coverPhoto} className="club-card-photo" position={item.coverPosition} /></span>
              <span className="club-card-copy"><strong>{item.name}</strong><span>{item.description || "A place for members to connect and share."}</span><small>{item.memberCount} {item.memberCount === 1 ? "member" : "members"}</small></span>
            </button>
            <div className="club-card-actions">
              {item.joined ? <><span className="club-joined-status" aria-label="You are a member">Joined</span><button type="button" className="club-open-chat" onClick={() => openCommunity(item)}>Open Chat</button></> : <button type="button" className="club-join-button" onClick={() => joinSelectedCommunity(item)} disabled={Boolean(joiningId) || busy}>{joiningId === item.id ? "Joining…" : "Join"}</button>}
              {(item.isOwner || isPlatformAdmin) && <button type="button" className="club-card-delete" onClick={() => handleDeleteCommunity(item)} disabled={busy}>Delete</button>}
            </div>
          </article>)}{!communities.length && <p className="club-muted">No communities yet. Create one to get started.</p>}</section>}
        </div>
      </>}
    </section>
    {createOpen && <div className="club-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false); }}><form className="club-create-modal" onSubmit={handleCreate}>
      <button type="button" className="club-modal-close" onClick={() => setCreateOpen(false)} aria-label="Close"><Icon name="close"/></button>
      <p className="club-eyebrow">START A COMMUNITY</p><h2>Create a community</h2>
      <label>Community name<input required maxLength={80} value={createName} onChange={(event) => setCreateName(event.target.value)} placeholder="e.g. Robotics Club"/></label>
      <label>Description<textarea maxLength={500} value={createDescription} onChange={(event) => setCreateDescription(event.target.value)} placeholder="What is this community about?"/></label>
      <label>Upload Community Photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
        const nextFile = event.target.files?.[0] || null;
        if (nextFile && nextFile.size > 5 * 1024 * 1024) { setError("Community photos must be 5 MB or smaller."); event.target.value = ""; chooseCommunityPhoto(null); }
        else { setError(""); chooseCommunityPhoto(nextFile); }
      }}/></label>
      {photoPreview && <>
        <div ref={previewFrame} className={`club-photo-preview-frame${photoDragging ? " dragging" : ""}`} onPointerDown={startPhotoDrag} onPointerMove={movePhotoDrag} onPointerUp={stopPhotoDrag} onPointerCancel={stopPhotoDrag}>
          <img ref={previewSizer} className="club-photo-preview-sizer" src={photoPreview} alt="" draggable="false" onLoad={measurePreview}/>
          <img className="club-photo-preview" src={photoPreview} alt="Community photo preview" draggable="false" style={previewGeometry ? { width: `${previewGeometry.imageWidth}px`, height: `${previewGeometry.imageHeight}px`, left: `${-(previewGeometry.travelX * coverPosition.x / 100)}px`, top: `${-(previewGeometry.travelY * coverPosition.y / 100)}px` } : undefined}/>
        </div>
        <div className="club-cover-editor">
          <label>Zoom<input type="range" min="1" max="2.5" step="0.05" value={coverPosition.zoom} onChange={(event) => setCoverPosition((current) => ({ ...current, zoom: Number(event.target.value) }))}/></label>
          <label>Horizontal position<input type="range" min="0" max="100" value={coverPosition.x} onChange={(event) => setCoverPosition((current) => ({ ...current, x: Number(event.target.value) }))}/></label>
          <label>Vertical position<input type="range" min="0" max="100" value={coverPosition.y} onChange={(event) => setCoverPosition((current) => ({ ...current, y: Number(event.target.value) }))}/></label>
        </div>
      </>}
      <button className="club-primary" disabled={busy}>{busy ? "Creating…" : "Create community"}</button>
    </form></div>}
  </>;
}
