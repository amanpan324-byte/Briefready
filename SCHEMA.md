# BriefReady database schema (MongoDB)

MongoDB is schemaless, so there are no SQL migration files. The schema is defined by:

- **Data models:** `backend/models/project.py` (Pydantic v2)
- **Indexes ("migrations"):** `backend/lib/db.py` -> `INDEXES`. They are created automatically every time the backend starts (`ensure_indexes()`), so an empty database is set up on first run.

Every document uses a string `id` (UUID). Mongo's own `_id` is never returned by the API.

## Collections

### `projects`
| Field | Type | Notes |
|---|---|---|
| id | string (UUID) | unique |
| user_id | string | Clerk user ID of the owner; every query is scoped to it |
| title, description, category | string | |
| objective, target_audience, content_responsibilities | string | |
| required_pages, important_features | string[] | |
| deadline, budget | string or null | |
| status | "draft" / "review" / "approved" | |
| progress | int (0-100) | set to 100 on approval |
| brief | object | overview, objectives[], scope_of_work, deliverables[], pages_and_features[], content_responsibilities, timeline_and_milestones[{name,date,status}], acceptance_criteria[], assumptions[], open_questions[] |
| share_token | string or null | random token for the public `/share/:token` page |
| created_at, updated_at | datetime (UTC) | |

Indexes: `project_id` (id, unique), `user_updated` (user_id + updated_at desc), `share_token_str` (unique, partial: only when share_token is a string).

### `activity`
`id, project_id, user_id, label, detail, timestamp, kind` (created / updated / review / approved / shared).
Index: `project_activity` (project_id + timestamp desc).

### `chat_messages`
`id, project_id (or null for general studio), user_id, role (user/assistant), content, created_at, cleared_at`.
`cleared_at` is set (instead of deleting) when the user clicks **Clear conversation**; cleared messages are hidden from AI Studio. A user message is only saved together with a successful AI reply.
Index: `chat_history` (user_id + project_id + created_at).

### `status_checks`
Unused leftover from the starter template (0 documents).

Templates are not stored in the database; they are defined in `backend/routers/templates.py`.

## Backup included in this ZIP
`database/backup/` holds a read-only snapshot of the Emergent preview database taken at export time:

- `briefready-db.archive.gz`: full `mongodump` archive (all collections + indexes)
- `json/*.json`: the same data as readable JSON arrays (`mongoexport`)

It contains project content and Clerk user IDs. It holds **no passwords or API keys**, but treat it as private data.

Note: 20 of the 22 projects belong to an automated **test account** created during development (titles like `tscheck-...` and `Smoke project`). The other two, **elephant** and **LOGIN PAGE**, belong to two real sign-in accounts. Everything is included unchanged; you can delete the test projects after restoring.

## Restore the backup (Windows)
Install the MongoDB Database Tools (https://www.mongodb.com/try/download/database-tools), then from the project folder run:

```powershell
# into the database named in backend/.env (DB_NAME), e.g. "briefready"
mongorestore --uri="mongodb://localhost:27017" --gzip --archive=database\backup\briefready-db.archive.gz --nsFrom="app.*" --nsTo="briefready.*"
```
The original database was named `app`; `--nsFrom/--nsTo` renames it to match your `DB_NAME`. Or run `scripts\restore-database.ps1`.

## Export / back up your database yourself
```powershell
mongodump --uri="mongodb://localhost:27017" --db=briefready --gzip --archive=briefready-backup.archive.gz
mongoexport --uri="mongodb://localhost:27017" --db=briefready --collection=projects --jsonArray --out=projects.json
```

## Important: projects are linked to Clerk user IDs
`user_id` values are IDs from the Clerk application that Emergent created for this app. If you use **your own** Clerk application, you get new user IDs, and restored projects won't show up under your new login until their `user_id` is updated, e.g. in `mongosh`:
```js
use briefready
db.projects.updateMany({ user_id: "OLD_ID" }, { $set: { user_id: "NEW_ID" } })
db.activity.updateMany({ user_id: "OLD_ID" }, { $set: { user_id: "NEW_ID" } })
db.chat_messages.updateMany({ user_id: "OLD_ID" }, { $set: { user_id: "NEW_ID" } })
```
Your new ID appears in the Clerk dashboard -> Users (it starts with `user_`).
