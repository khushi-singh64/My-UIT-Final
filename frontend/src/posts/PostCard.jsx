import { useState } from "react";
import { Link } from "react-router-dom";
import { getTokenClaims } from "../auth/token.js";
import Icon from "../home/Icon.jsx";
import { followProfile, getFollowing, unfollowProfile } from "../profile/profileApi.js";
import { sharePostMessage } from "../profile/messageApi.js";
import { addEventComment, deleteEvent, getEventComments, toggleEventLike } from "./postsApi.js";
import PostComposer from "./PostComposer.jsx";

const previewLength = 180;

export default function PostCard({ event, onDelete, onUpdate }) {
  const [liked, setLiked] = useState(Boolean(event.isLiked));
  const [likes, setLikes] = useState(event.likes || 0);
  const [following, setFollowing] = useState(Boolean(event.isFollowingCreator));
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentCount, setCommentCount] = useState(event.comments || 0);
  const [comment, setComment] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [viewingImage, setViewingImage] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [recipients, setRecipients] = useState([]);
  const [error, setError] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const claims = getTokenClaims();
  const userId = claims?.userId || claims?.id;
  const isOwner = String(event.creator?.id) === String(userId);
  const canDiscoverCreator = ["STUDENT", "TEACHER", "PUBLIC"].includes(event.creator?.role?.toUpperCase());
  const isAnnouncement = /^announcement$/i.test(event.category || event.type || "");
  const canManageAnnouncement = isAnnouncement && ["ADMIN", "TEACHER"].includes(claims?.role?.toUpperCase());
  const longCaption = (event.description || "").length > previewLength;
  const shownCaption = expanded || !longCaption ? event.description : `${event.description.slice(0, previewLength).trimEnd()}…`;

  async function toggleLike() {
    try { const result = await toggleEventLike(event.id); setLiked(result.isLiked); setLikes(result.likes); setError(""); }
    catch (e) { setError(e.message); }
  }
  async function toggleComments() {
    const opening = !commentsOpen; setCommentsOpen(opening);
    if (opening) try { setComments(await getEventComments(event.id)); } catch (e) { setError(e.message); }
  }
  async function submitComment(e) {
    e.preventDefault(); if (!comment.trim()) return;
    try { const created = await addEventComment(event.id, comment); setComments((items) => [...items, created]); setCommentCount(created.count); setComment(""); setError(""); }
    catch (err) { setError(err.message); }
  }
  async function toggleFollow() {
    try {
      if (following) await unfollowProfile(event.creator.id); else await followProfile(event.creator.id);
      setFollowing(!following); setError("");
    } catch (e) { setError(e.message); }
  }
  async function openShare() {
    try { setRecipients(await getFollowing()); setShareOpen(true); setError(""); }
    catch (e) { setError(e.message); }
  }
  async function shareWith(id) {
    try { await sharePostMessage(id, event.id); setShareOpen(false); setError(""); }
    catch (e) { setError(e.message); }
  }
  async function removePost() {
    if (!window.confirm("Delete this post? This cannot be undone.")) return;
    try { await deleteEvent(event.id); onDelete?.(event.id); } catch (e) { setError(e.message); }
  }

  return <article className="event-card">
    <header className="post-header">
      {canDiscoverCreator ? <Link className="post-author" to={`/profile/${event.creator?.id}`} aria-label={`Open ${event.creator?.name}'s profile`}>
        <span className="post-avatar">{event.creator?.photoUrl ? <img src={event.creator.photoUrl} alt="" /> : <Icon name="user" size={21} />}</span>
        <span><strong>{event.creator?.name || "My-UIT member"}</strong><small>{event.category || "Post"}</small></span>
      </Link> : <div className="post-author">
        <span className="post-avatar">{event.creator?.photoUrl ? <img src={event.creator.photoUrl} alt="" /> : <Icon name="user" size={21} />}</span>
        <span><strong>{event.creator?.name || "My-UIT member"}</strong><small>{event.category || "Post"}</small></span>
      </div>}
      {event.category === "Event" && <span className={`event-status ${event.status === "Completed" ? "completed" : "upcoming"}`}>{event.status}</span>}
    </header>
    <div className="event-media-gallery">
      {(event.media || []).map((item, index) => item.type === "video"
        ? <video className="post-media" key={`${event.id}-${index}`} src={item.url} poster={item.thumbnailUrl || undefined} controls preload="metadata" playsInline />
        : <button className="post-image-preview" type="button" key={`${event.id}-${index}`} onClick={() => setViewingImage(item)} aria-label="View full image">
            <img className="post-media" src={item.url} alt={`${event.title || event.category} ${index + 1}`} />
          </button>)}
    </div>
    <div className="event-card-content">
      {event.title && <h2>{event.title}</h2>}
      {event.category === "Event" && <p className="event-meta">{event.date && new Date(`${event.date}T${event.time}`).toLocaleDateString()} {event.time && `· ${event.time}`} {event.venue && `· ${event.venue}`}</p>}
      <p className={`event-description${expanded || !longCaption ? " expanded" : ""}`}>{shownCaption}</p>
      {longCaption && <button type="button" className="event-text-button" onClick={() => setExpanded((value) => !value)}>{expanded ? "See less" : "See more"}</button>}
      <div className="event-social-actions">
        {!isAnnouncement && <>
          <button type="button" className={`post-action${liked ? " is-liked" : ""}`} onClick={toggleLike} aria-label={liked ? "Unlike post" : "Like post"}><Icon name="heart" size={19} /><span>Like</span><span className="post-action-count">{likes}</span></button>
          <button type="button" className="post-action" onClick={toggleComments} aria-label="Comments"><Icon name="message" size={19} /><span>Comment</span><span className="post-action-count">{commentCount}</span></button>
          <button type="button" className="post-action" onClick={openShare} aria-label="Send post"><Icon name="send" size={19} /><span>Send</span></button>
          {!isOwner && canDiscoverCreator && <button type="button" className={`post-follow${following ? " following" : ""}`} onClick={toggleFollow}>{following ? "Following" : "Follow"}</button>}
        </>}
        {canManageAnnouncement && <button type="button" className="event-delete-button" onClick={() => setEditOpen(true)}>Edit</button>}
        {(isAnnouncement ? canManageAnnouncement : isOwner) && onDelete && <button type="button" className="event-delete-button" onClick={removePost}>Delete</button>}
      </div>
      {error && <p className="event-error" role="alert">{error}</p>}
      {commentsOpen && <section className="event-comments" aria-label={`Comments on ${event.title || "post"}`}>
        <div className="event-comment-list">{comments.map((item) => <article key={item.id} className="event-comment"><strong>{item.author}</strong><p>{item.text}</p></article>)}{!comments.length && <p className="event-no-comments">No comments yet.</p>}</div>
        <form className="event-comment-form" onSubmit={submitComment}><input aria-label="Write a comment" maxLength="1000" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment..." /><button type="submit" disabled={!comment.trim()}>Post</button></form>
      </section>}
    </div>
    {shareOpen && <div className="share-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setShareOpen(false)}><section className="share-dialog" role="dialog" aria-modal="true"><header><strong>Send post</strong><button type="button" onClick={() => setShareOpen(false)} aria-label="Close">×</button></header>{recipients.length ? recipients.map((person) => <button className="share-recipient" type="button" key={person.id} onClick={() => shareWith(person.id)}>{person.name}<span>Send</span></button>) : <p>You’re not following anyone yet.</p>}</section></div>}
    {viewingImage && <div className="event-lightbox" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setViewingImage(null)}>
      <button type="button" className="event-lightbox-close" aria-label="Close image viewer" onClick={() => setViewingImage(null)}>×</button>
      <img src={viewingImage.url} alt={`${event.title || event.category} full size`} />
    </div>}
    {editOpen && <PostComposer canCreate initialCategory="Announcement" initialPost={event} onClose={() => setEditOpen(false)} onPublished={(updated) => { onUpdate?.(updated); setEditOpen(false); }} />}
  </article>;
}
