import "./Home.css";
import { useCallback, useEffect, useState } from "react";
import { getEvents } from "../posts/postsApi.js";
import PostCard from "../posts/PostCard.jsx";
import PostComposer from "../posts/PostComposer.jsx";
import "../posts/Posts.css";
import { getTokenClaims } from "../auth/token.js";
import { useNavigate } from "react-router-dom";
import { useAppLayoutActions } from "./AppLayoutContext.jsx";

export default function Home() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const navigate = useNavigate();
  const openCreate = useCallback(() => setCreateOpen(true), []);
  const addSubject = useCallback(() => navigate("/subjects/new"), [navigate]);
  useAppLayoutActions(openCreate, addSubject);

  useEffect(() => { getEvents().then(setEvents).catch((requestError) => setError(requestError.message)); }, []);

  return <>
    <section className="home-content" aria-label="Campus feed">
      <div className="home-feed" aria-label="Campus feed">
        {error && <p className="event-feed-message" role="alert">{error}</p>}
        {events.map((event) => <PostCard key={event.id} event={event} onDelete={(deletedId) => setEvents((current) => current.filter((item) => item.id !== deletedId))} onUpdate={(updated) => setEvents((current) => current.map((item) => item.id === updated.id ? updated : item))} />)}
      </div>
    </section>
    {createOpen && <PostComposer canCreate={["STUDENT", "ADMIN", "TEACHER"].includes(getTokenClaims()?.role?.toUpperCase())} onClose={() => setCreateOpen(false)} onPublished={(event) => { setEvents((current) => [event, ...current]); setCreateOpen(false); }} />}
  </>;
}
