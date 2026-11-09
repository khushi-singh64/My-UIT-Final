import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PostComposer from "./PostComposer.jsx";
import { getTokenClaims } from "../auth/token.js";
import { getEvents } from "./postsApi.js";
import PostCard from "./PostCard.jsx";
import "./Posts.css";
import { useAppLayoutActions } from "../home/AppLayoutContext.jsx";

export default function CategoryFeed({ title, category = title }) {
  const [searchParams] = useSearchParams();
  const announcementId = category === "Announcement" ? searchParams.get("announcementId") : null;
  const announcementRef = useRef(null);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const role = getTokenClaims()?.role?.toUpperCase();
  const canCreate = category === "Announcement"
    ? ["ADMIN", "TEACHER"].includes(role)
    : ["STUDENT", "TEACHER"].includes(role);
  const openCreate = useCallback(() => setCreateOpen(true), []);
  useAppLayoutActions(canCreate ? openCreate : undefined);
  useEffect(() => {
    getEvents({ category })
      .then((loadedPosts) => { setPosts(loadedPosts); setError(""); })
      .catch((requestError) => { setPosts([]); setError(requestError.message); });
  }, [category]);
  useEffect(() => {
    if (!announcementId || !posts.length) return;
    announcementRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [announcementId, posts]);
  return <>
      <section className="home-content community-placeholder" aria-label={title}>
        {error && <p className="event-feed-message" role="alert">{error}</p>}
        {!posts.length && !error && <p className="events-empty">No {title} posts yet.</p>}
        <div className="events-list">{posts.map((post) => <div key={post.id} ref={post.id === announcementId ? announcementRef : undefined} className={post.id === announcementId ? "notification-target-post" : undefined}><PostCard event={post} onDelete={(deletedId) => setPosts((current) => current.filter((item) => item.id !== deletedId))} onUpdate={(updated) => setPosts((current) => current.map((item) => item.id === updated.id ? updated : item))} /></div>)}</div>
      </section>
    {createOpen && <PostComposer
      canCreate={canCreate}
      initialCategory={category}
      onClose={() => setCreateOpen(false)}
      onPublished={(createdPost) => {
        if (createdPost.category === category || createdPost.type === category) {
          setPosts((current) => [createdPost, ...current]);
        }
        setCreateOpen(false);
      }}
    />}
  </>;
}
