import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "./Icon.jsx";
import uitLogo from "../assets/uit.jpeg";
import { getTokenClaims } from "../auth/token.js";
import { getMyProfile, searchUsers } from "../profile/profileApi.js";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "./notificationsApi.js";

function notificationTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function Topbar({ onCreate, onAddSubject, onAddFaculty, createLabel = "Create post" }) {
  const claims = getTokenClaims();
  const navigate = useNavigate();
  const role = claims?.role?.toUpperCase();
  const canCreate = ["STUDENT", "ADMIN", "TEACHER"].includes(role);
  const canManageFaculty = ["ADMIN", "TEACHER"].includes(role);
  const [profileState, setProfileState] = useState({ userId: null, profile: null });
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchState, setSearchState] = useState({ open: false, loading: false, error: "", users: [] });
  const searchArea = useRef(null);
  const searchOpen = useRef(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const showCreateMenu = createMenuOpen && canManageFaculty;

  useEffect(() => {
    let active = true;
    if (claims?.userId) {
      getMyProfile()
        .then((data) => { if (active) setProfileState({ userId: claims.userId, profile: data }); })
        .catch(() => { if (active) setProfileState({ userId: claims.userId, profile: null }); });
    }
    return () => { active = false; };
  }, [claims?.userId]);

  useEffect(() => {
    if (!searchQuery.trim()) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchUsers(searchQuery, { signal: controller.signal })
        .then((users) => setSearchState((current) => ({ ...current, open: searchOpen.current, loading: false, error: "", users })))
        .catch((requestError) => {
          if (controller.signal.aborted) return;
          setSearchState((current) => ({ ...current, open: searchOpen.current, loading: false, error: requestError.message, users: [] }));
        });
    }, 280);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [searchQuery]);

  useEffect(() => {
    function handleOutside(event) {
      if (!searchArea.current?.contains(event.target)) {
        searchOpen.current = false;
        setSearchState((current) => ({ ...current, open: false }));
      }
    }
    function handleEscape(event) {
      if (event.key === "Escape") {
        searchOpen.current = false;
        setSearchState((current) => ({ ...current, open: false }));
        setNotificationsOpen(false);
        setCreateMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!claims?.userId) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const result = await getNotifications();
        if (active) { setNotifications(result.items || []); setUnreadCount(result.unreadCount || 0); }
      } catch { /* Keep the navbar usable while the API is temporarily unavailable. */ }
    };
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [claims?.userId]);

  const profile = profileState.userId === claims?.userId ? profileState.profile : null;
  const isAdmin = profile?.role?.toLowerCase() === "admin";

  async function openNotification(item) {
    setNotificationsOpen(false);
    if (!item.read) {
      setNotifications((current) => current.map((notification) => notification.id === item.id ? { ...notification, read: true } : notification));
      setUnreadCount((count) => Math.max(0, count - 1));
      try { await markNotificationRead(item.id); } catch { /* Polling will reconcile the state. */ }
    }
    if (item.type === "message" && item.sender?.id) navigate(`/messages?userId=${encodeURIComponent(item.sender.id)}`);
    else navigate(`/announcements?announcementId=${encodeURIComponent(item.sourceId)}`);
  }

  async function markEverythingRead() {
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    setUnreadCount(0);
    try { await markAllNotificationsRead(); } catch { /* Polling will reconcile the state. */ }
  }

  function openFacultyCreate() {
    setCreateMenuOpen(false);
    if (onAddFaculty) onAddFaculty();
    else navigate("/faculty?create=1");
  }

  return <header className="home-topbar">
    <Link className="home-brand" to="/home" aria-label="My-UIT home">
      <img className="home-brand-logo" src={uitLogo} alt="UIT" />
      <span>My-<strong>UIT</strong></span>
    </Link>

    <div className="home-search-area" ref={searchArea}>
      <label className="home-search">
        <Icon name="search" size={19} />
        <input type="search" placeholder="Search by name or User ID" aria-label="Search by name or User ID" value={searchQuery} aria-expanded={searchState.open} aria-controls="navbar-user-search-results" onChange={(event) => {
          const query = event.target.value;
          searchOpen.current = Boolean(query.trim());
          setSearchQuery(query);
          setSearchState({ open: Boolean(query.trim()), loading: Boolean(query.trim()), error: "", users: [] });
        }} onFocus={() => {
          if (searchQuery.trim()) { searchOpen.current = true; setSearchState((current) => ({ ...current, open: true })); }
        }} />
      </label>
      {searchState.open && <div className="home-search-dropdown" id="navbar-user-search-results" role="listbox" aria-label="User search results">
        {searchState.loading && <p className="home-search-message" role="status">Searching…</p>}
        {!searchState.loading && searchState.error && <p className="home-search-message" role="alert">{searchState.error}</p>}
        {!searchState.loading && !searchState.error && searchState.users.length === 0 && <p className="home-search-message" role="status">No users found.</p>}
        {!searchState.loading && !searchState.error && searchState.users.map((user) => <button className="home-search-result" key={user.id} type="button" role="option" onClick={() => {
          searchOpen.current = false;
          setSearchState((current) => ({ ...current, open: false }));
          setSearchQuery("");
          navigate(`/profile/${encodeURIComponent(user.id)}`);
        }}>
          <span className="home-search-avatar">{user.photoUrl ? <img src={user.photoUrl} alt="" /> : <Icon name="user" size={18} />}</span>
          <span className="home-search-copy"><strong>{user.name}</strong><small>{user.userId || "User ID unavailable"}</small></span>
        </button>)}
      </div>}
    </div>

    <div className="home-actions">
      {isAdmin && <Link className="home-icon-button" to="/admin" aria-label="Admin dashboard" title="Admin dashboard">Admin</Link>}
      {canCreate && (onCreate || canManageFaculty) && <div className="subject-create-menu-anchor">
        <button type="button" className="home-icon-button home-create-button" aria-label={createLabel} title={createLabel} aria-haspopup={canManageFaculty ? "menu" : undefined} aria-expanded={canManageFaculty ? showCreateMenu : undefined} onClick={() => {
          if (canManageFaculty) setCreateMenuOpen((open) => !open);
          else onCreate?.();
        }}><Icon name="plus" /></button>
        {showCreateMenu && <div className="subject-create-menu" role="menu">
          {onCreate && <button type="button" role="menuitem" onClick={() => { setCreateMenuOpen(false); onCreate(); }}>{createLabel}</button>}
          {onAddSubject && <button type="button" role="menuitem" onClick={() => { setCreateMenuOpen(false); onAddSubject(); }}>Add Subject</button>}
          {(onAddFaculty || role === "TEACHER" || role === "ADMIN") && <button type="button" role="menuitem" onClick={openFacultyCreate}>Add Faculty</button>}
        </div>}
      </div>}
      {claims?.userId && <div className="notification-menu-anchor">
        <button type="button" className="home-icon-button notification-bell" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}>
          <Icon name="bell" />{unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
        </button>
        {notificationsOpen && <section className="notification-popover" aria-label="Notifications">
          <header><strong>Notifications</strong><button type="button" onClick={markEverythingRead} disabled={!unreadCount}>Mark all as read</button></header>
          <div className="notification-list">
            {!notifications.length && <p className="notification-empty">You’re all caught up.</p>}
            {notifications.map((item) => <button type="button" key={item.id} className={`notification-item${item.read ? "" : " unread"}`} onClick={() => openNotification(item)}>
              {item.type === "message" ? <span className="notification-photo">{item.sender?.photoUrl ? <img src={item.sender.photoUrl} alt="" /> : item.sender?.name?.slice(0, 1) || "?"}</span> : <span className="notification-announcement-icon"><Icon name="announcement" size={18} /></span>}
              <span className="notification-copy"><strong>{item.type === "message" ? item.sender?.name : item.title}</strong><span>{item.preview}</span><time>{notificationTime(item.createdAt)}</time></span>
              {!item.read && <i aria-label="Unread" />}
            </button>)}
          </div>
        </section>}
      </div>}
      {claims?.userId && <Link to="/messages" className="home-icon-button" aria-label="Messages" title="Messages"><Icon name="message" /></Link>}
      {claims?.userId && <Link className="home-profile-button" to="/profile" aria-label="Profile">
        <span className="home-avatar" aria-hidden="true">{profile?.photoUrl ? <img src={profile.photoUrl} alt="" /> : <Icon name="user" size={18} />}</span>
        <Icon name="chevron" size={16} />
      </Link>}
    </div>
  </header>;
}
