import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getUpcomingEvents } from "../posts/postsApi.js";
import { getTrendingCommunities } from "../club-community/clubCommunityApi.js";
import SuggestedUsers from "./SuggestedUsers.jsx";

function UpcomingEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getUpcomingEvents().then((items) => { if (active) setEvents(items); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <section className="home-rail-panel" aria-label="Upcoming Events">
    <header className="suggested-users-heading"><h2>Upcoming Events</h2></header>
    {loading && <p className="suggested-users-empty">Loading events…</p>}
    {!loading && error && <p className="home-rail-error" role="alert">{error}</p>}
    {!loading && !error && !events.length && <p className="suggested-users-empty">No upcoming events right now.</p>}
    {!loading && !error && events.map((event) => <Link className="home-rail-event" to="/events" key={event.id}>
      <span className="home-rail-event-date"><strong>{event.date.slice(8, 10)}</strong><small>{new Date(`${event.date}T00:00:00`).toLocaleDateString(undefined, { month: "short" })}</small></span>
      <span className="home-rail-event-copy"><strong>{event.title}</strong><small>{event.time}{event.venue ? ` · ${event.venue}` : ""}</small></span>
    </Link>)}
  </section>;
}

function TrendingClubs() {
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getTrendingCommunities().then((items) => { if (active) setClubs(items); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <section className="home-rail-panel" aria-label="Trending Clubs">
    <header className="suggested-users-heading"><h2>Trending Clubs</h2></header>
    {loading && <p className="suggested-users-empty">Loading clubs…</p>}
    {!loading && error && <p className="home-rail-error" role="alert">{error}</p>}
    {!loading && !error && !clubs.length && <p className="suggested-users-empty">No clubs to show yet.</p>}
    {!loading && !error && clubs.map((club) => <article className="home-rail-club" key={club.id}>
      <span className="home-rail-club-mark" aria-hidden="true">{club.name?.trim()?.charAt(0)?.toUpperCase() || "C"}</span>
      <span className="home-rail-event-copy"><strong>{club.name}</strong><small>{club.memberCount} {club.memberCount === 1 ? "member" : "members"}</small></span>
    </article>)}
  </section>;
}

export default function HomeRightSidebar() {
  return <aside className="home-right-sidebar" aria-label="Home sidebar">
    <SuggestedUsers />
    <UpcomingEvents />
    <TrendingClubs />
  </aside>;
}
