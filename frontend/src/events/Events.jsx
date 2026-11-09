import { useCallback, useEffect, useState } from "react";
import PostCard from "../posts/PostCard.jsx";
import PostComposer from "../posts/PostComposer.jsx";
import { getEvents } from "../posts/postsApi.js";
import "../posts/Posts.css";
import { getTokenClaims } from "../auth/token.js";
import { useAppLayoutActions } from "../home/AppLayoutContext.jsx";

export default function Events() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const openCreate = useCallback(() => setCreateOpen(true), []);
  const role = getTokenClaims()?.role?.toUpperCase();
  const canCreate = ["STUDENT", "TEACHER"].includes(role);
  useAppLayoutActions(canCreate ? openCreate : undefined);
  useEffect(() => {
    getEvents({ category: "Event" }).then(setEvents).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
  }, []);

  return <>
      <section className="home-content events-content" aria-label="Events">
        {error && <p className="event-feed-message" role="alert">{error}</p>}
        {loading && <p className="events-empty">Loading Events...</p>}
        {!loading && !error && events.length === 0 && <p className="events-empty">No Events have been published yet.</p>}
        <div className="events-list">{events.map((event) => <PostCard key={event.id} event={event} onDelete={(deletedId) => setEvents((current) => current.filter((item) => item.id !== deletedId))} />)}</div>
      </section>
    {createOpen && <PostComposer canCreate={canCreate} initialCategory="Event" onClose={() => setCreateOpen(false)} onPublished={(event) => { if (event.category === "Event") setEvents((current) => [event, ...current]); setCreateOpen(false); }} />}
  </>;
}
