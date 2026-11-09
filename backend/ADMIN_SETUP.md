# Initial Admin seed

The initial Admin is created in the same `User` model and `users` collection used by the existing login API. Set these values in `backend/.env` or the deployment environment:

- `INITIAL_ADMIN_COLLEGE_ID`
- `INITIAL_ADMIN_EMAIL`
- `INITIAL_ADMIN_PASSWORD` (at least 8 characters)

Run the seed from the `backend` directory:

```powershell
npm run seed:admin
```

The seed finds an existing account by College ID and updates it in place, including its bcrypt password hash and `admin` role. If the email is already attached to a different account, it stops instead of overwriting that account. After saving, it reads the account back through the login system's `User` model and verifies the College ID lookup, email, role, enabled status, and bcrypt password comparison. It never prints the password.

The existing login page accepts this Admin through College ID login and redirects the `admin` role to `/admin`.
