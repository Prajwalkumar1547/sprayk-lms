# SPRAYK Learning & Labs Portal

A modern, high-performance Learning Management System (LMS) and Course Player built for **SPRAYK**. Replicates the exact workflow, dark/amber UI theme, curriculum structure, and video playback experience from the training portal screenshots, with full support for video uploading, curriculum organizing, and materials management.

---

## 🌟 Key Features

1. **Branded SPRAYK Experience**:
   - Custom electric gold & dark obsidian SPRAYK logo and icon badge.
   - Exact color theme matching your screenshots (`#11141a` charcoal dark sidebar, `#f59e0b` amber accents, `#fbf9f4` warm cream backgrounds).

2. **Full Curriculum Pre-Configured (61 Lessons across 11 Phases)**:
   - **LAB Setup** (6/6 lessons complete • 1 hour, 50 minutes)
   - **Phase-1: Networking Fundamentals** (8/10 lessons complete)
   - **Phase-2: Routing Protocols & Switching Technologies** (15 lessons)
   - **Phase-3: Security** (3 lessons)
   - **Phase-4: Monitoring Tools** (4 lessons)
   - **Phase-5: Wireless Networks** (6 lessons)
   - **Sample Fresher Resume Templets.** (6 resume templates)
   - **Interview Questions** (6 master sessions)
   - **Real Time BMS Project** (1 end-to-end project)
   - **CCNA(200-301) Telugu Playlist** (Full revision)
   - **Boot Sessions** (3 live boot sessions)
   - Exact counter: **14 of 61 lessons complete (23%)**.

3. **Video Uploading & Storage**:
   - **Direct Video Upload**: Drag & drop or select `.mp4`, `.webm`, or `.mov` files.
   - **Browser IndexedDB Storage**: Large video files are saved directly into the browser's high-capacity IndexedDB, avoiding memory or storage limit crashes.
   - **YouTube / Stream URL Support**: Supports standard YouTube links and direct MP4 stream URLs.

4. **Curriculum Organizer**:
   - Reorder phases and lessons with Move Up / Move Down buttons.
   - Add new phases and modules anytime.
   - Edit lesson titles, durations, and descriptions.
   - Delete or replace videos and materials.

5. **Screens Included**:
   - **Login Page**: Clean login card with email & password fields, SPRAYK emblem, and navigation.
   - **Dashboard**: Greeting, alert banner, metric counters (Courses: 1, Lessons Done: 14, Purchases: 1), "UP NEXT" CCNA hero card, and weekly timetable strip.
   - **My Courses**: Filterable course cards (All, In Progress, Not Started, Completed) with progress bars and search.
   - **Course Player**: Full-width video stage, lesson title, "✓ Completed" tracker, attached PDF materials with instant Preview & Download, accordion curriculum sidebar, and 5-star course rating.

---

## 🚀 How to Run

### Method 1: Local Server (Recommended)
In your terminal, navigate to the project directory and run the included server:
```bash
cd /Users/srishailampotti/.gemini/antigravity/scratch/sprayk-lms
python3 server.py
```
Then open your web browser at:
```
http://localhost:8085
```

### Method 2: Direct File Open
You can also directly double-click or open `index.html` in any web browser:
```bash
open /Users/srishailampotti/.gemini/antigravity/scratch/sprayk-lms/index.html
```

---

## 📁 Project Structure

```
sprayk-lms/
├── index.html            # Main single-page application shell & views
├── css/
│   └── styles.css        # Complete styling, dark mode, animations & layout
├── js/
│   ├── db.js             # IndexedDB manager for local video & material storage
│   ├── data.js           # Exact curriculum seed data (61 lessons, 11 phases)
│   └── app.js            # Router, player engine, upload studio & organizers
├── assets/
│   ├── logo.svg          # SPRAYK horizontal brand logo
│   ├── logo-icon.svg     # SPRAYK square icon badge
│   ├── ccna-banner.svg   # CCNA course thumbnail banner
│   └── sample-guide.pdf  # Sample PDF for testing Preview & Download
├── server.py             # Python HTTP server with video streaming support
└── README.md
```
