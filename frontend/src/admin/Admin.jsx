import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { getAdminPosts, getAdminUsers, removeAdminPost, updateAdminUser, getAdminCommunities, removeAdminCommunity } from "./adminApi.js";
import { getTokenClaims } from "../auth/token.js";
import { getCurrentUser } from "../auth/login/loginApi.js";
import "./admin.css";
import "./admin-content.css";

export function AdminRoute() {
  const [allowed, setAllowed] = useState(null);
  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => { if (active) setAllowed(user.role?.toLowerCase() === "admin"); })
      .catch(() => { if (active) setAllowed(false); });
    return () => { active = false; };
  }, []);
  if (allowed === null) return null;
  if (!allowed) return <Navigate to={localStorage.getItem("token") ? "/home" : "/login"} replace />;
  return <Admin />;
}

export default function Admin() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("users");
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [communities, setCommunities] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState("all");
  const currentId = getTokenClaims()?.userId;
  const filteredUsers = users.filter((user) =>
    (userStatusFilter === "all" || user.status === userStatusFilter) &&
    `${user.name} ${user.email} ${user.collegeId || ""} ${user.role}`.toLowerCase().includes(userSearch.trim().toLowerCase()),
  );

  async function refresh() {
    try {
      const [loadedUsers, loadedPosts, loadedCommunities] = await Promise.all([
        getAdminUsers(), getAdminPosts(), getAdminCommunities(),
      ]);
      setUsers(loadedUsers);
      setPosts(loadedPosts);
      setCommunities(loadedCommunities);
      setError("");
    } catch (requestError) {
      setUsers([]);
      setPosts([]);
      setCommunities([]);
      setError(requestError.message);
      localStorage.removeItem("token");
      navigate("/login", { replace: true });
    }
  }

  useEffect(() => { refresh(); }, []);

  async function changeUser(user, action) {
    if (action === "delete" && !window.confirm(`Delete ${user.name}'s account? Their profile, posts, messages, and uploads will be preserved and can be restored.`)) return;
    try {
      await updateAdminUser(user.id, action);
      setNotice(action === "delete" ? "Account deleted." : action === "restore" ? "Account restored." : "User updated.");
      await refresh();
    } catch (requestError) { setError(requestError.message); }
  }

  async function deletePost(post) {
    if (!window.confirm(`Delete "${post.title}"?`)) return;
    try {
      await removeAdminPost(post.id);
      setPosts((current) => current.filter((item) => item.id !== post.id));
      setNotice("Post deleted.");
    } catch (requestError) { setError(requestError.message); }
  }

  async function deleteCommunity(community) {
    if (!window.confirm("Are you sure you want to delete this community? This action cannot be undone.")) return;
    try {
      await removeAdminCommunity(community.id);
      setCommunities((current) => current.filter((item) => item.id !== community.id));
      setNotice("Community deleted.");
    } catch (requestError) { setError(requestError.message); }
  }

  const tabs = [["users", "Users"], ["deleted", "Deleted Accounts"], ["posts", "Posts & media"], ["communities", "Communities"]];
  const heading = ({ users: "User management", deleted: "Deleted accounts", posts: "Posts & media", communities: "Community moderation" })[tab];

  return <main className="admin-page">
    <header className="admin-header">
      <Link to="/home">My-UIT <strong>Admin</strong></Link>
      <div><span>Administration</span><button onClick={() => { localStorage.removeItem("token"); navigate("/login"); }}>Sign out</button></div>
    </header>
    <div className="admin-body">
      <aside>
        <p className="admin-eyebrow">MANAGEMENT</p>
        {tabs.map(([id, label]) => <button className={tab === id ? "selected" : ""} key={id} onClick={() => {
          setTab(id);
          if (id === "deleted") setUserStatusFilter("deleted");
          else if (id === "users" && userStatusFilter === "deleted") setUserStatusFilter("all");
        }}>{label}</button>)}
        <Link to="/home">Return to website</Link>
      </aside>
      <section className="admin-content">
        <p className="admin-eyebrow">MY-UIT CONTROL PANEL</p>
        <h1>{heading}</h1>
        <p className="admin-subtitle">Manage My-UIT accounts and content.</p>
        {error && <p className="admin-error" role="alert">{error} <button onClick={refresh}>Try again</button></p>}
        {notice && <p className="admin-notice">{notice}</p>}

        {(tab === "users" || tab === "deleted") && <>
          <div className="admin-user-filters">
            <label className="admin-search">Search users<input type="search" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Name, email, College ID or role" /></label>
            <label className="admin-status-filter">Account status<select value={userStatusFilter} onChange={(event) => setUserStatusFilter(event.target.value)}>
              <option value="all">All accounts</option><option value="active">Active</option><option value="deleted">Deleted</option><option value="suspended">Suspended</option>
            </select></label>
          </div>
          <div className="admin-table-wrap"><table><thead><tr><th>User</th><th>Account</th><th>Access</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {filteredUsers.map((user) => <tr key={user.id}>
              <td><div className="admin-user-identity">{user.photoUrl ? <img src={user.photoUrl} alt="" /> : <span>{user.name?.slice(0, 1) || "?"}</span>}<div><strong>{user.name}</strong><small>{user.email}</small></div></div></td>
              <td>{user.collegeId ? "Student" : "Public"}</td>
              <td>{user.role?.toLowerCase() === "admin" ? <strong>Admin</strong> : user.role}</td>
              <td><strong>{user.status === "deleted" ? "Deleted" : user.status === "suspended" ? "Suspended" : "Active"}</strong>{user.status === "deleted" && user.deletedAt && <small>Deleted {new Date(user.deletedAt).toLocaleString()}</small>}</td>
              <td className="admin-row-actions">{user.id !== currentId && <>
                {user.role?.toLowerCase() === "admin" && user.status === "active" && <button onClick={() => changeUser(user, "demote")}>Remove Admin</button>}
                {user.status !== "deleted" && user.role?.toLowerCase() !== "admin" && <button onClick={() => changeUser(user, "promote")}>Promote to Admin</button>}
                {user.status === "active" && <button onClick={() => changeUser(user, "suspend")}>Suspend</button>}
                {user.status !== "deleted" ? <button className="danger" onClick={() => changeUser(user, "delete")}>Delete Account</button> : <button onClick={() => changeUser(user, "restore")}>Restore Account</button>}
                {user.status === "suspended" && <button onClick={() => changeUser(user, "restore")}>Restore Access</button>}
              </>}</td>
            </tr>)}
          </tbody></table></div>
        </>}

        {tab === "posts" && <div className="admin-table-wrap"><table><thead><tr><th>Post</th><th>Category</th><th>Creator</th><th>Photos / videos</th><th>Action</th></tr></thead><tbody>
          {posts.map((post) => <tr key={post.id}><td><strong>{post.title}</strong><small>{post.description}</small></td><td>{post.category}</td><td>{post.creator}</td><td><div className="admin-media-previews">{post.media.map((item, index) => item.type === "video" ? <video key={`${item.url}-${index}`} controls preload="metadata" poster={item.thumbnailUrl || undefined} src={item.url} aria-label={`Video for ${post.title}`} /> : <a key={`${item.url}-${index}`} href={item.url} target="_blank" rel="noreferrer"><img src={item.url} alt={`Photo for ${post.title}`} /></a>)}</div>{post.media.length === 0 ? "None" : `${post.media.length} item${post.media.length === 1 ? "" : "s"}`}</td><td><button className="danger" onClick={() => deletePost(post)}>Delete post</button></td></tr>)}
        </tbody></table></div>}

        {tab === "communities" && <div className="admin-table-wrap"><table><thead><tr><th>Community</th><th>Owner</th><th>Members</th><th>Created</th><th>Action</th></tr></thead><tbody>
          {communities.map((community) => <tr key={community.id}><td><strong>{community.name}</strong><small>{community.description}</small></td><td>{community.owner}</td><td>{community.memberCount}</td><td>{new Date(community.createdAt).toLocaleDateString()}</td><td><button className="danger" onClick={() => deleteCommunity(community)}>Delete community</button></td></tr>)}
        </tbody></table></div>}
      </section>
    </div>
  </main>;
}
