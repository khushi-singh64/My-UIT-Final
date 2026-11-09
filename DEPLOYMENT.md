# My-UIT deployment checklist

## Vercel frontend

- Set the project root to `frontend` and build with `npm run build`.
- Set `VITE_API_URL` to the Render API origin ending in `/api`, for example `https://my-uit-api.onrender.com/api`.
- Vercel serves the React application for direct route refreshes through `frontend/vercel.json`.

## Render API and MongoDB Atlas

- Deploy `render.yaml` as a Render Blueprint. Provide `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` in Render; `CLIENT_URL` may contain comma-separated Vercel origins.
- Keep the MongoDB Atlas network access rule limited to the Render outbound IPs where available, or use Atlas's documented Render connectivity setup.
- The Render service mounts a persistent disk at `/var/data`; uploaded media is stored under `/var/data/uploads`. Existing files in `backend/uploads` must be copied to that disk before cutover if they need to remain accessible.
- MongoDB stores account, profile, post, message, notification, and study-material metadata. Media files use the persistent Render disk and are served from `/uploads`.
- Set a strong, unique JWT secret. Account deletion increments each user's token version; deletion and restoration invalidate all earlier tokens.

## Operational checks

- Verify the Render `/api/health` endpoint and confirm a Vercel deployment can authenticate against the API.
- Confirm MongoDB Atlas connectivity and that the Render disk is attached before accepting uploads.
- Keep an Atlas backup and a copy of the persistent disk before production data migrations or platform changes.
