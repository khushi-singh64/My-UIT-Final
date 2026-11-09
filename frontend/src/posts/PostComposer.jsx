import { useRef, useState } from "react";
import { publishEvent, updateAnnouncement } from "./postsApi.js";
import { getTokenClaims } from "../auth/token.js";

const categories = ["Event", "Classroom", "Announcement", "Competition", "Placement", "Campus", "Classrooms & Labs", "Clubs & Societies"];
const maxVideoBytes = 20 * 1024 * 1024;
const maxImageBytes = 10 * 1024 * 1024;

function readMedia(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
      url: reader.result,
      type: file.type.startsWith("video/") ? "video" : "image",
      mimeType: file.type,
      name: file.name,
      size: file.size,
    });
    reader.onerror = () => reject(new Error("Unable to read the selected media."));
    reader.readAsDataURL(file);
  });
}

export default function PostComposer({ onClose, onPublished, canCreate, initialCategory = "", initialPost = null }) {
  const [category, setCategory] = useState(initialCategory);
  const [media, setMedia] = useState(initialPost?.media?.map((item, index) => ({ ...item, name: `Existing media ${index + 1}`, size: 0 })) || []);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const thumbnailInputRefs = useRef({});

  async function selectMedia(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (files.some((file) => !["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif", "video/mp4", "video/webm", "video/ogg"].includes(file.type))) {
      setError("Choose image files or MP4, WebM, or OGG videos.");
      return;
    }
    if (files.some((file) => file.type.startsWith("video/") && file.size > maxVideoBytes)) {
      setError("Video size must be 20 MB or less.");
      return;
    }
    const allFiles = [...media, ...files];
    const imageBytes = allFiles.filter((item) => item.type === "image" || item.type?.startsWith("image/")).reduce((sum, item) => sum + item.size, 0) + media.reduce((sum, item) => sum + (item.thumbnailSize || 0), 0);
    if (imageBytes > maxImageBytes) {
      setError("Image files must total 10 MB or less.");
      return;
    }
    try {
      const selected = await Promise.all(files.map(readMedia));
      setMedia((current) => [...current, ...selected]);
      setError("");
    } catch (fileError) {
      setError(fileError.message);
    }
  }

  function removeMedia(index) {
    delete thumbnailInputRefs.current[index];
    setMedia((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  async function selectThumbnail(index, event) {
    const [file] = event.target.files || [];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"].includes(file.type)) {
      setError("Choose an image for the video thumbnail.");
      return;
    }
    const existingImageBytes = media.reduce((sum, item) => sum + (item.type === "image" ? item.size : 0) + (item.thumbnailSize || 0), 0);
    const previousSize = media[index]?.thumbnailSize || 0;
    if (existingImageBytes - previousSize + file.size > maxImageBytes) {
      setError("Images and video thumbnails must total 10 MB or less.");
      return;
    }
    try {
      const thumbnailUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Unable to read the thumbnail image."));
        reader.readAsDataURL(file);
      });
      setMedia((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, thumbnailUrl, thumbnailName: file.name, thumbnailSize: file.size } : item));
      setError("");
    } catch (fileError) {
      setError(fileError.message);
    }
  }

  function removeThumbnail(index) {
    setMedia((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, thumbnailUrl: "", thumbnailName: "", thumbnailSize: 0 } : item));
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!initialPost && !media.length) {
      setError("Add at least one Event photo or video before publishing.");
      return;
    }
    setSaving(true);
    try {
      const form = new FormData(event.currentTarget);
      const payload = {
        category,
        title: form.get("title")?.trim() || form.get("description").trim().slice(0, 80),
        date: form.get("date"),
        time: form.get("time"),
        venue: form.get("venue"),
        description: form.get("description"),
        media: media.map(({ url, type, thumbnailUrl }) => ({ url, type, thumbnailUrl: thumbnailUrl || "" })),
      };
      const created = initialPost
        ? await updateAnnouncement(initialPost.id, { title: payload.title, description: payload.description })
        : await publishEvent(payload);
      onPublished(created);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="event-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="event-modal" role="dialog" aria-modal="true" aria-labelledby="create-dialog-title">
        <header className="event-modal-heading">
          <div><h2 id="create-dialog-title">{category === "Event" ? "Create an Event" : "Create a post"}</h2></div>
          <button className="event-close-button" type="button" aria-label="Close" onClick={onClose}>×</button>
        </header>

        {!category ? <>
          <p className="event-modal-intro">Choose what you want to share.</p>
          <div className="create-category-list">
            {categories.filter((item) => {
              const role = getTokenClaims()?.role?.toLowerCase();
              if (role === "teacher") return true;
              if (role === "student") return item !== "Announcement";
              return role === "admin" && item === "Announcement";
            }).map((item) => <button key={item} type="button" onClick={() => { setCategory(item); setError(""); }}>
              <span>{item}</span><span aria-hidden="true">›</span>
            </button>)}
          </div>
        </> : !canCreate ? <>
          <p className="event-modal-intro">You do not have permission to publish in this category. You can still browse posts.</p>
          <div className="event-form-actions"><button className="event-secondary-button" type="button" onClick={() => setCategory("")}>Back</button><button className="event-primary-button" type="button" onClick={onClose}>Close</button></div>
        </> : <form className="event-form" onSubmit={submit}>
          {error && <p className="event-error" role="alert">{error}</p>}
          <label>{category === "Event" ? "Event title" : "Title"}<input name="title" defaultValue={initialPost?.title || ""} maxLength="160" placeholder="Optional title" /></label>
          {category === "Event" && <div className="event-form-grid">
            <label>Date<input name="date" type="date" required /></label>
            <label>Time<input name="time" type="time" required /></label>
          </div>}
          {category === "Event" && <label>Venue<input name="venue" required maxLength="200" /></label>}
          <label>{category === "Event" ? "Description" : "Caption"}<textarea name="description" defaultValue={initialPost?.description || ""} required maxLength="5000" rows="4" /></label>
          {!initialPost && <div className="event-image-picker">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg" multiple onChange={selectMedia} hidden />
            <button className="event-upload-button" type="button" onClick={() => fileRef.current?.click()}>Add Event Photos / Videos</button>
            <span className="event-media-count">{media.length} selected · videos up to 20 MB each</span>
          </div>}
          {!initialPost && media.length > 0 && <div className="event-media-preview-grid">
            {media.map((item, index) => <div className="event-media-preview" key={`${item.name}-${index}`}>
              {item.type === "video" ? <>
                <video src={item.url} poster={item.thumbnailUrl || undefined} controls preload="metadata" />
                <input ref={(element) => { thumbnailInputRefs.current[index] = element; }} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(event) => selectThumbnail(index, event)} />
                {item.thumbnailUrl && <img className="event-thumbnail-preview" src={item.thumbnailUrl} alt={`Thumbnail preview for ${item.name}`} />}
                <div className="event-thumbnail-actions">
                  <button type="button" onClick={() => thumbnailInputRefs.current[index]?.click()}>{item.thumbnailUrl ? "Change Video Thumbnail" : "Choose Video Thumbnail"}</button>
                  {item.thumbnailUrl && <button type="button" onClick={() => removeThumbnail(index)}>Remove Thumbnail</button>}
                </div>
              </> : <img src={item.url} alt={item.name} />}
              <button type="button" aria-label={`Remove ${item.name}`} onClick={() => removeMedia(index)}>Remove</button>
            </div>)}
          </div>}
          <div className="event-form-actions">
            <button className="event-secondary-button" type="button" onClick={onClose}>Cancel</button>
            <button className="event-primary-button" disabled={saving || (!initialPost && !media.length)}>{saving ? "Saving..." : initialPost ? "Save changes" : `Publish ${category}`}</button>
          </div>
        </form>}
        {error && category !== "Event" && <p className="event-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
