import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { followProfile, getSuggestedUsers } from "../profile/profileApi.js";
import { getTokenClaims } from "../auth/token.js";
import Icon from "./Icon.jsx";

function UserCard({ user, busy, onFollow }) {
  const detail = [user.program, user.semester, user.academicDetails].filter(Boolean).join(" · ") || user.role?.toLowerCase() || "My-UIT member";
  return <article className="suggested-user-card">
    <Link className="suggested-user-identity" to={`/profile/${user.id}`} aria-label={`View ${user.name}'s profile`}>
      <span className="suggested-user-avatar">{user.photoUrl ? <img src={user.photoUrl} alt="" /> : <span aria-hidden="true">{user.name?.trim()?.charAt(0)?.toUpperCase() || <Icon name="user" size={17} />}</span>}</span>
      <span className="suggested-user-copy"><strong>{user.name}</strong><small>{detail}</small></span>
    </Link>
    <button type="button" className="suggested-follow-button" onClick={() => onFollow(user)} disabled={busy}><Icon name="plus" size={14} />{busy ? "Following…" : "Follow"}</button>
  </article>;
}

export default function SuggestedUsers() {
  const [users, setUsers] = useState([]);
  const [nextSkip, setNextSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyIds, setBusyIds] = useState([]);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const signedIn = Boolean(getTokenClaims()?.userId);

  useEffect(() => {
    let active = true;
    if (!signedIn) { setLoading(false); return undefined; }
    getSuggestedUsers({ limit: 6 }).then((page) => {
      if (!active) return;
      setUsers(page.users || []); setNextSkip(page.nextSkip || 0); setHasMore(Boolean(page.hasMore));
    }).catch((requestError) => { if (active) setError(requestError.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [signedIn]);

  async function follow(user) {
    if (busyIds.includes(user.id)) return;
    setBusyIds((current) => [...current, user.id]); setError("");
    try {
      await followProfile(user.id);
      setUsers((current) => current.filter((item) => item.id !== user.id));
      const refreshed = await getSuggestedUsers({ limit: 6 });
      setUsers(refreshed.users || []); setNextSkip(refreshed.nextSkip || 0); setHasMore(Boolean(refreshed.hasMore));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyIds((current) => current.filter((id) => id !== user.id));
    }
  }

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true); setError("");
    try {
      const page = await getSuggestedUsers({ limit: 12, skip: nextSkip });
      setUsers((current) => {
        const seen = new Set(current.map((user) => user.id));
        return [...current, ...(page.users || []).filter((user) => !seen.has(user.id))];
      });
      setNextSkip(page.nextSkip || nextSkip); setHasMore(Boolean(page.hasMore));
    } catch (requestError) { setError(requestError.message); }
    finally { setLoadingMore(false); }
  }

  return <>
      <section className="home-rail-panel suggested-users-panel" aria-label="Suggested Users">
        <header className="suggested-users-heading"><h2>Suggested Users</h2></header>
        {!signedIn && <p className="suggested-users-empty">Sign in to discover My-UIT users.</p>}
        {signedIn && loading && <p className="suggested-users-empty">Finding people to follow…</p>}
        {signedIn && !loading && !users.length && <p className="suggested-users-empty">{error || "No more users to suggest right now."}</p>}
        {signedIn && users.slice(0, 5).map((user) => <UserCard key={user.id} user={user} busy={busyIds.includes(user.id)} onFollow={follow} />)}
        {error && users.length > 0 && <p className="suggested-users-error" role="alert">{error}</p>}
        {hasMore && <button className="suggested-users-see-all" type="button" onClick={() => setShowAll(true)}>See All <Icon name="chevron" size={15} /></button>}
      </section>
      {showAll && <div className="suggested-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowAll(false); }}>
      <section className="suggested-modal" role="dialog" aria-modal="true" aria-labelledby="suggested-modal-title">
        <header><div><p>MY-UIT NETWORK</p><h2 id="suggested-modal-title">Suggested Users</h2></div><button type="button" aria-label="Close suggestions" onClick={() => setShowAll(false)}>×</button></header>
        <div className="suggested-modal-list">{users.map((user) => <UserCard key={user.id} user={user} busy={busyIds.includes(user.id)} onFollow={follow} />)}{!users.length && <p className="suggested-users-empty">No more users to suggest right now.</p>}</div>
        {error && <p className="suggested-users-error" role="alert">{error}</p>}
        {hasMore && <button className="suggested-load-more" type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading…" : "Load more users"}</button>}
      </section>
      </div>}
  </>;
}
