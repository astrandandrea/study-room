# StudyRoom

StudyRoom is a real-time study app where students can work together from anywhere. Create a room, invite friends, chat, watch YouTube videos in sync, and run a shared Pomodoro timer.

## Features

- **Google sign-in** for accounts
- **Public and private rooms.** Private rooms require the owner to accept or deny join requests in real time.
- **Room customization.** Choose a preset or uploaded background, pick a light or dark theme, and add tags.
- **Browse and search** rooms by name or tag
- **Real-time chat** powered by Supabase Realtime
- **Synced YouTube player.** Play, pause, and seek are shared with everyone in the room.
- **Shared Pomodoro timer** with 25-minute focus sessions and 5-minute breaks
- **Live online count** using Supabase presence
- **Room owners** can close a room, which removes it for everyone

## Tech stack

- React 18 and React Router
- Vite
- Supabase (Postgres, Realtime, and Storage)
- Google OAuth via `@react-oauth/google`
- YouTube IFrame API

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+ (required by Vite 8)
- A [Supabase](https://supabase.com) project
- A Google OAuth client ID

### 1. Install

```bash
git clone https://github.com/astrandandrea/StudyRoom.git
cd StudyRoom
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root, using your Supabase project's URL and anon key:

```
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Never commit `.env`. It is listed in `.gitignore`.

### 3. Set up Google sign-in

The Google client ID is set in [src/main.jsx](src/main.jsx). Replace it with your own OAuth client ID.

### 4. Set up Supabase

The app uses these tables, with columns read from the code in [src/pages](src/pages):

- `rooms`
- `room_requests`
- `messages`
- `pomodoro`
- `video_state`

It also needs a public Storage bucket named `room-backgrounds` for custom backgrounds. Enable Realtime for the tables above.

### 5. Run

```bash
npm run dev
```

Open the URL Vite prints in the terminal.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

## Project structure

```
src/
├── pages/        # Routes: login, browse, create/join, create room, main room
├── components/   # Pomodoro timer and synced YouTube player
├── utils/        # Supabase client and auth helpers
└── assets/       # Background images
```
