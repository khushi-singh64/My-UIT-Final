import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "../home/Home.css";
import "./Profile.css";
import Icon from "../home/Icon.jsx";
import { useAppLayoutActions } from "../home/AppLayoutContext.jsx";
import { followProfile, getMyProfile, getProfile, saveMyProfile, unfollowProfile } from "./profileApi.js";
import { getEvents } from "../posts/postsApi.js";
import PostCard from "../posts/PostCard.jsx";
import PostComposer from "../posts/PostComposer.jsx";
import "../posts/Posts.css";
import { getTokenClaims } from "../auth/token.js";

function createDraft(profile) {
  return {
    name: profile.name || "",
    bio: profile.bio || "",
    program: profile.program || "",
    academicDetails: profile.academicDetails || "",
    photoUrl: profile.photoUrl || "",
  };
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read the selected image."));
    reader.readAsDataURL(file);
  });
}

export default function Profile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const [profile, setProfile] = useState(null);
  const [draft, setDraft] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isFollowingRequest, setIsFollowingRequest] = useState(false);
  const [posts, setPosts] = useState([]);
  const [activePostCategory, setActivePostCategory] = useState("Classroom");
  const [createOpen, setCreateOpen] = useState(false);
  const claims = getTokenClaims();
  const authenticatedUserId = claims?.userId;
  const canCreatePost = ["STUDENT", "TEACHER"].includes(claims?.role?.toUpperCase());
  const targetKey = `${userId || authenticatedUserId || "me"}:${authenticatedUserId || "guest"}`;
  const [loadedFor, setLoadedFor] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);
  const openTopbarCreate = useCallback(() => setCreateOpen(true), []);
  useAppLayoutActions(canCreatePost ? openTopbarCreate : undefined);
  const profileMatchesRoute = loadedFor === targetKey;
  const isOwnProfile = Boolean(profile && authenticatedUserId && String(profile.userId) === String(authenticatedUserId));
  const classroomPosts = posts.filter((post) => /^(?:classroom|classrooms?\s*&\s*labs)$/i.test(post.category || post.type || ""));
  const eventPosts = posts.filter((post) => /^event$/i.test(post.category || post.type || ""));
  const competitionPosts = posts.filter((post) => /^competition$/i.test(post.category || post.type || ""));
  const placementPosts = posts.filter((post) => /^placement$/i.test(post.category || post.type || ""));
  const campusPosts = posts.filter((post) => /^campus$/i.test(post.category || post.type || ""));
  const announcementPosts = posts.filter((post) => /^announcement$/i.test(post.category || post.type || ""));
  const clubsSocietiesPosts = posts.filter((post) => /^clubs\s*&\s*societies$/i.test(post.category || post.type || ""));
  const visiblePosts = {
    Classroom: classroomPosts,
    Event: eventPosts,
    Competition: competitionPosts,
    Placement: placementPosts,
    Campus: campusPosts,
    Announcement: announcementPosts,
    "Clubs & Societies": clubsSocietiesPosts,
  }[activePostCategory] || [];

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setIsLoading(true);
      setLoadedFor(null);
      setError("");
      setProfile(null);
      setPosts([]);
      try {
        const data = await (userId ? getProfile(userId) : getMyProfile());
        if (!active) return;
        setProfile(data);
        setLoadedFor(targetKey);
        let loadedPosts = [];
        let postsError = "";
        try {
          loadedPosts = await getEvents({ creatorId: data.userId });
        } catch (requestError) {
          postsError = requestError.message;
        }
        if (!active) return;
        setError(postsError);
        setPosts(Array.isArray(loadedPosts) ? loadedPosts : []);
      } catch {
        if (!active) return;
        setProfile(null);
        setError("Unable to load profile. Please try again.");
        setLoadedFor(targetKey);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadProfile();
    return () => { active = false; };
  }, [targetKey, userId, retryKey]);

  function retryProfile() {
    setLoadedFor(null);
    setIsLoading(true);
    setError("");
    // Changing the key forces the effect to run again without tying requests to render state.
    setRetryKey((key) => key + 1);
  }

  async function toggleFollow() {
    if (!profile || isFollowingRequest) return;

    setIsFollowingRequest(true);
    setError("");
    try {
      const result = profile.isFollowing
        ? await unfollowProfile(profile.userId)
        : await followProfile(profile.userId);
      setProfile((current) => ({
        ...current,
        isFollowing: !current.isFollowing,
        stats: { ...current.stats, followers: result.followers },
      }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsFollowingRequest(false);
    }
  }

  async function messageProfile() {
    if (!profile || isOwnProfile) return;
    if (!profile.isFollowing) return;
    navigate(`/messages?userId=${encodeURIComponent(profile.userId)}`);
  }

  async function followToMessage() {
    if (!profile || isFollowingRequest) return;
    setIsFollowingRequest(true);
    setError("");
    try {
      const result = await followProfile(profile.userId);
      setProfile((current) => ({ ...current, isFollowing: true, stats: { ...current.stats, followers: result.followers } }));
      navigate(`/messages?userId=${encodeURIComponent(profile.userId)}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsFollowingRequest(false);
    }
  }

  function openEditor() {
    if (!profile) return;

    setDraft(createDraft(profile));
    setError("");
    setIsEditing(true);
  }

  function updateDraft(field, value) {
    setDraft((currentDraft) => ({ ...currentDraft, [field]: value }));
  }

  async function selectPhoto(event) {
    const [file] = event.target.files;

    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    try {
      updateDraft("photoUrl", await readImageFile(file));
      setError("");
    } catch (fileError) {
      setError(fileError.message);
    }
  }

  async function saveChanges(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const savedProfile = await saveMyProfile({
        ...draft,
      });
      setProfile(savedProfile);
      setIsEditing(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
        <section className="profile-content" aria-label="User profile">
          {!profileMatchesRoute && isLoading && <p className="profile-loading" role="status">Loading profile...</p>}

          {profileMatchesRoute && error && !profile && !isLoading && (
            <p className="profile-message" role="alert">
              {error}
              <button type="button" className="profile-retry-button" onClick={retryProfile}>Try again</button>
            </p>
          )}

          {profileMatchesRoute && profile && (
            <>
              <section className="profile-overview-card" aria-label="Profile information">
              <header className="profile-header">
                <div className="profile-avatar" aria-label="Profile photo">
                  {profile.photoUrl ? (
                    <img src={profile.photoUrl} alt="Profile" />
                  ) : (
                    <Icon name="user" size={42} />
                  )}
                </div>

                <div className="profile-identity">
                  <h1>{profile.name}</h1>
                  <p>{profile.program || "Academic program not added"}</p>
                  {profile.academicDetails && <p className="profile-college">{profile.academicDetails}</p>}
                </div>

                {isOwnProfile && (
                  <button type="button" className="profile-edit-button" onClick={openEditor}>
                    Edit Profile
                  </button>
                )}
              </header>

              {profile.bio && <p className="profile-bio">{profile.bio}</p>}

              {!isOwnProfile && <div className="profile-social-actions">
                <button type="button" className={`profile-follow-button${profile.isFollowing ? " following" : ""}`} onClick={toggleFollow} disabled={isFollowingRequest}>{profile.isFollowing ? "Following" : "Follow"}</button>
                <button type="button" className="profile-message-button" onClick={profile.isFollowing ? messageProfile : followToMessage} disabled={isFollowingRequest}>{profile.isFollowing ? "Message" : "Follow to Message"}</button>
              </div>}

              <section className="profile-stats" aria-label="Profile statistics">
                <div>
                  <strong>{profile.stats?.posts ?? posts.length}</strong>
                  <span>Posts</span>
                </div>
                <div>
                  <strong>{profile.stats?.followers ?? 0}</strong>
                  <span>Followers</span>
                </div>
                <div>
                  <strong>{profile.stats?.following ?? 0}</strong>
                  <span>Following</span>
                </div>
              </section>
              </section>
              {error && (
                <p className="profile-message profile-inline-message" role="alert">
                  {error}
                </p>
              )}

              <section className="profile-section profile-posts" aria-labelledby="posts-heading">
                <h2 id="posts-heading">Posts</h2>
                <div className="profile-post-tabs" role="tablist" aria-label="Post categories">
                  {[
                    { label: "Classroom", key: "Classroom", id: "classroom" },
                    { label: "Events", key: "Event", id: "events" },
                    { label: "Competitions", key: "Competition", id: "competitions" },
                    { label: "Placement", key: "Placement", id: "placement" },
                    { label: "Campus", key: "Campus", id: "campus" },
                    { label: "Announcements", key: "Announcement", id: "announcements" },
                    { label: "Clubs & Societies", key: "Clubs & Societies", id: "clubs-societies" },
                  ].map(({ label, key, id }) => {
                    return <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`profile-tab-${id}`}
                    aria-selected={activePostCategory === key}
                    aria-controls="profile-category-posts"
                    className={activePostCategory === key ? "active" : ""}
                    onClick={() => setActivePostCategory(key)}
                  >{label}</button>;
                  })}
                </div>
                <div className="profile-post-list" aria-label="Published posts">
                  <div id="profile-category-posts" role="tabpanel" aria-labelledby={`profile-tab-${({ Classroom: "classroom", Event: "events", Competition: "competitions", Placement: "placement", Campus: "campus", Announcement: "announcements", "Clubs & Societies": "clubs-societies" })[activePostCategory] || "events"}`} className="profile-category-posts">
                  {visiblePosts.map((post) => <PostCard key={post.id} event={post} onDelete={isOwnProfile ? (deletedId) => {
                    setPosts((current) => current.filter((item) => item.id !== deletedId));
                    setProfile((current) => ({ ...current, stats: { ...current.stats, posts: Math.max(0, current.stats.posts - 1) } }));
                  } : undefined} />)}
                    {!visiblePosts.length && <p className="profile-no-posts">{activePostCategory === "Classroom" ? "No Classroom & Labs posts yet." : activePostCategory === "Competition" ? "No Competitions posts yet." : activePostCategory === "Placement" ? "No Placement posts yet." : activePostCategory === "Campus" ? "No Campus posts yet." : activePostCategory === "Announcement" ? "No Announcements have been posted yet." : activePostCategory === "Clubs & Societies" ? "No Clubs & Societies posts yet." : "No Events have been posted yet."}</p>}
                  </div>
                </div>
              </section>

              {isOwnProfile && <div className="profile-account-actions">
                <button type="button" className="profile-settings-button">
                  <Icon name="settings" size={18} />
                  Settings
                </button>
                <button type="button" className="profile-logout-button" onClick={() => { localStorage.removeItem("token"); setProfile(null); setPosts([]); navigate("/login", { replace: true }); }}>
                  <Icon name="logout" size={18} />
                  Logout
                </button>
              </div>}
            </>
          )}
        </section>

      {createOpen && <PostComposer
        canCreate={canCreatePost}
        onClose={() => setCreateOpen(false)}
        onPublished={(createdPost) => {
          const createdByProfileUser = String(createdPost.creator?.id) === String(profile?.userId);
          if (createdByProfileUser) {
            setPosts((current) => [createdPost, ...current]);
            if (/^event$/i.test(createdPost.category || createdPost.type || "")) setActivePostCategory("Event");
            if (/^(?:classroom|classrooms?\s*&\s*labs)$/i.test(createdPost.category || createdPost.type || "")) setActivePostCategory("Classroom");
            if (/^competition$/i.test(createdPost.category || createdPost.type || "")) setActivePostCategory("Competition");
            if (/^placement$/i.test(createdPost.category || createdPost.type || "")) setActivePostCategory("Placement");
            if (/^campus$/i.test(createdPost.category || createdPost.type || "")) setActivePostCategory("Campus");
            if (/^announcement$/i.test(createdPost.category || createdPost.type || "")) setActivePostCategory("Announcement");
            if (/^clubs\s*&\s*societies$/i.test(createdPost.category || createdPost.type || "")) setActivePostCategory("Clubs & Societies");
            setProfile((current) => current ? {
              ...current,
              stats: { ...current.stats, posts: (current.stats?.posts || 0) + 1 },
            } : current);
          }
          setCreateOpen(false);
        }}
      />}

      {isEditing && (
        <div className="profile-editor-backdrop">
          <form className="profile-editor" onSubmit={saveChanges}>
            <div className="profile-editor-heading">
              <div>
                <p className="profile-eyebrow">PROFILE SETTINGS</p>
                <h2>Edit Profile</h2>
              </div>
              <button
                type="button"
                className="profile-close-button"
                aria-label="Close edit profile"
                onClick={() => setIsEditing(false)}
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            {error && (
              <p className="profile-message" role="alert">
                {error}
              </p>
            )}

            <div className="profile-editor-photo">
              <div className="profile-avatar" aria-label="Selected profile photo preview">
                {draft.photoUrl ? (
                  <img src={draft.photoUrl} alt="Selected profile preview" />
                ) : (
                  <Icon name="user" size={34} />
                )}
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="profile-file-input"
                onChange={selectPhoto}
              />
              <button
                type="button"
                className="profile-photo-button"
                onClick={() => fileInput.current?.click()}
              >
                Change Profile Photo
              </button>
            </div>

            <label>
              Name
              <input value={draft.name} onChange={(event) => updateDraft("name", event.target.value)} />
            </label>
            <div className="profile-form-grid">
              <label>
                Program / Course
                <input value={draft.program} onChange={(event) => updateDraft("program", event.target.value)} />
              </label>
            </div>
            <label>
              College
              <input
                value={draft.academicDetails}
                onChange={(event) => updateDraft("academicDetails", event.target.value)}
              />
            </label>
            <label>
              Bio
              <textarea value={draft.bio} onChange={(event) => updateDraft("bio", event.target.value)} />
            </label>
            <div className="profile-editor-actions">
              <button type="button" className="profile-cancel-button" onClick={() => setIsEditing(false)}>
                Cancel
              </button>
              <button type="submit" className="profile-save-button" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
