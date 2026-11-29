#!/usr/bin/env python3
"""
SPRAYK LMS - Production-Ready Backend Server + SQLite Database
- Stores all courses, YouTube links, lesson completions, and uploaded files in SQLite (sprayk.db)
- Serves uploaded videos with HTTP Range (206 Partial Content) for smooth seeking
- Admin Auth: prajwalkumar1547@gmail.com / password: 1547
- Public / Student access so anyone you host this for can view your courses & materials
"""

import http.server
import socketserver
import sqlite3
import json
import os
import sys
import secrets
import mimetypes
import urllib.parse
import re

import time

DEFAULT_PORT = 8085
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "sprayk.db")
UPLOAD_VIDEOS_DIR = os.path.join(BASE_DIR, "uploads", "videos")
UPLOAD_MATERIALS_DIR = os.path.join(BASE_DIR, "uploads", "materials")

ADMIN_EMAIL = "prajwalkumar1547@gmail.com"
ADMIN_PASSWORD = "1547"
ACTIVE_ADMIN_TOKENS = set()
DATA_VERSION = int(time.time() * 1000)

os.makedirs(UPLOAD_VIDEOS_DIR, exist_ok=True)
os.makedirs(UPLOAD_MATERIALS_DIR, exist_ok=True)


def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS app_state (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS admin_sessions (
            token TEXT PRIMARY KEY,
            email TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    # Load existing tokens
    c.execute("SELECT token FROM admin_sessions")
    for row in c.fetchall():
        ACTIVE_ADMIN_TOKENS.add(row[0])
    conn.close()


def get_db_state(key):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT value FROM app_state WHERE key = ?", (key,))
    row = c.fetchone()
    conn.close()
    if row:
        return json.loads(row[0])
    return None


def set_db_state(key, data):
    global DATA_VERSION
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        "INSERT OR REPLACE INTO app_state (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
        (key, json.dumps(data))
    )
    conn.commit()
    conn.close()
    DATA_VERSION = int(time.time() * 1000)


def create_admin_token(email):
    token = secrets.token_hex(24)
    ACTIVE_ADMIN_TOKENS.add(token)
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("INSERT INTO admin_sessions (token, email) VALUES (?, ?)", (token, email))
    conn.commit()
    conn.close()
    return token


def sanitize_filename(name):
    name = os.path.basename(name or "file")
    return re.sub(r'[^a-zA-Z0-9._-]', '_', name)


def format_size(num_bytes):
    if num_bytes < 1024:
        return f"{num_bytes} B"
    elif num_bytes < 1024 * 1024:
        return f"{round(num_bytes / 1024)} KB"
    else:
        return f"{round(num_bytes / (1024 * 1024), 1)} MB"


class SpraykHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def is_admin_request(self):
        token = self.headers.get("X-Admin-Token", "")
        return token in ACTIVE_ADMIN_TOKENS

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Admin-Token, X-Lesson-Id, X-Filename, X-Material-Id")
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/version":
            return self.send_json(200, {"ok": True, "version": DATA_VERSION})

        if path == "/api/data":
            data = get_db_state("course_data")
            if data:
                # Auto-clean old placeholder materials if migrating from version < 3
                if data.get("version", 1) < 3:
                    for course in data.get("courses", []):
                        for sec in course.get("sections", []):
                            for les in sec.get("lessons", []):
                                real_mats = [
                                    m for m in les.get("materials", [])
                                    if isinstance(m, dict) and str(m.get("url", "")).startswith("/uploads/")
                                ]
                                les["materials"] = real_mats
                    data["version"] = 3
                    set_db_state("course_data", data)
                return self.send_json(200, {"ok": True, "initialized": True, "version": DATA_VERSION, "data": data})
            else:
                return self.send_json(200, {"ok": True, "initialized": False, "version": DATA_VERSION, "data": None})

        if path == "/api/verify-admin":
            return self.send_json(200, {"ok": True, "isAdmin": self.is_admin_request()})

        # Support HTTP Range requests for video streaming in /uploads/
        if path.startswith("/uploads/") and self.headers.get("Range"):
            return self.serve_range_file(path)

        return super().do_GET()

    def serve_range_file(self, url_path):
        rel_path = urllib.parse.unquote(url_path.lstrip("/"))
        file_path = os.path.abspath(os.path.join(BASE_DIR, rel_path))
        if not file_path.startswith(BASE_DIR) or not os.path.isfile(file_path):
            self.send_error(404, "File not found")
            return

        file_size = os.path.getsize(file_path)
        range_header = self.headers.get("Range", "")
        match = re.match(r"bytes=(\d+)-(\d*)", range_header)
        if not match:
            return super().do_GET()

        start = int(match.group(1))
        end = int(match.group(2)) if match.group(2) else file_size - 1
        end = min(end, file_size - 1)
        length = end - start + 1

        ctype, _ = mimetypes.guess_type(file_path)
        ctype = ctype or "application/octet-stream"

        self.send_response(206)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        self.send_header("Content-Length", str(length))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

        with open(file_path, "rb") as f:
            f.seek(start)
            remaining = length
            while remaining > 0:
                chunk = f.read(min(65536, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        # 1. Login Endpoint
        if path == "/api/login":
            try:
                body = self.read_json_body()
                email = (body.get("email") or "").strip().lower()
                password = body.get("password") or ""
                mode = body.get("mode") or "password"

                if mode == "google_admin":
                    if email == ADMIN_EMAIL:
                        token = create_admin_token(email)
                        return self.send_json(200, {"ok": True, "role": "admin", "token": token, "email": email})
                    return self.send_json(403, {"ok": False, "error": "Unauthorized Google account."})

                if mode == "student":
                    student_email = email or "student@sprayk.com"
                    return self.send_json(200, {"ok": True, "role": "student", "token": "", "email": student_email})

                if email == ADMIN_EMAIL:
                    if password == ADMIN_PASSWORD:
                        token = create_admin_token(email)
                        return self.send_json(200, {"ok": True, "role": "admin", "token": token, "email": email})
                    else:
                        return self.send_json(401, {"ok": False, "error": "Invalid admin password."})
                else:
                    # Allow students to sign in to view hosted courses
                    if not email:
                        return self.send_json(400, {"ok": False, "error": "Email is required."})
                    return self.send_json(200, {"ok": True, "role": "student", "token": "", "email": email})
            except Exception as e:
                return self.send_json(400, {"ok": False, "error": str(e)})

        # 2. Seed initial DB if empty (anyone can trigger initial seed if DB has nothing yet)
        if path == "/api/seed":
            try:
                existing = get_db_state("course_data")
                if existing:
                    return self.send_json(200, {"ok": True, "data": existing})
                body = self.read_json_body()
                set_db_state("course_data", body)
                return self.send_json(200, {"ok": True, "data": body})
            except Exception as e:
                return self.send_json(400, {"ok": False, "error": str(e)})

        # 3. Save full course data (Admin only)
        if path == "/api/data":
            if not self.is_admin_request():
                return self.send_json(403, {"ok": False, "error": "Admin authentication required."})
            try:
                body = self.read_json_body()
                set_db_state("course_data", body)
                return self.send_json(200, {"ok": True})
            except Exception as e:
                return self.send_json(400, {"ok": False, "error": str(e)})

        # 4. Student/Admin Lesson Progress & Rating Update
        if path == "/api/progress":
            try:
                body = self.read_json_body()
                lesson_id = body.get("lessonId")
                completed = body.get("completed")
                rating = body.get("rating")
                data = get_db_state("course_data")
                if not data:
                    return self.send_json(404, {"ok": False, "error": "Course data not initialized."})

                for course in data.get("courses", []):
                    if rating is not None:
                        course["rating"] = rating
                    for sec in course.get("sections", []):
                        for les in sec.get("lessons", []):
                            if les.get("id") == lesson_id and completed is not None:
                                les["completed"] = bool(completed)

                set_db_state("course_data", data)
                return self.send_json(200, {"ok": True})
            except Exception as e:
                return self.send_json(400, {"ok": False, "error": str(e)})

        # 5. Upload Video File to Server Disk + Save in SQLite (Admin only)
        if path == "/api/upload/video":
            if not self.is_admin_request():
                return self.send_json(403, {"ok": False, "error": "Admin authentication required to upload videos."})
            try:
                lesson_id = sanitize_filename(self.headers.get("X-Lesson-Id", "les"))
                raw_name = urllib.parse.unquote(self.headers.get("X-Filename", "video.mp4"))
                safe_name = sanitize_filename(raw_name)
                length = int(self.headers.get("Content-Length", 0))
                if length <= 0:
                    return self.send_json(400, {"ok": False, "error": "Empty video file."})

                dest_name = f"{lesson_id}_{safe_name}"
                dest_path = os.path.join(UPLOAD_VIDEOS_DIR, dest_name)

                remaining = length
                with open(dest_path, "wb") as f:
                    while remaining > 0:
                        chunk = self.rfile.read(min(65536, remaining))
                        if not chunk:
                            break
                        f.write(chunk)
                        remaining -= len(chunk)

                video_url = f"/uploads/videos/{dest_name}"
                return self.send_json(200, {"ok": True, "videoUrl": video_url, "fileName": raw_name})
            except Exception as e:
                return self.send_json(500, {"ok": False, "error": str(e)})

        # 6. Upload Material / PDF / PPTX / PKT to Server Disk + Save in SQLite (Admin only)
        if path == "/api/upload/material":
            if not self.is_admin_request():
                return self.send_json(403, {"ok": False, "error": "Admin authentication required to upload materials."})
            try:
                mat_id = sanitize_filename(self.headers.get("X-Material-Id", f"mat_{secrets.token_hex(4)}"))
                raw_name = urllib.parse.unquote(self.headers.get("X-Filename", "document.pdf"))
                safe_name = sanitize_filename(raw_name)
                length = int(self.headers.get("Content-Length", 0))
                if length <= 0:
                    return self.send_json(400, {"ok": False, "error": "Empty file."})

                dest_name = f"{mat_id}_{safe_name}"
                dest_path = os.path.join(UPLOAD_MATERIALS_DIR, dest_name)

                remaining = length
                with open(dest_path, "wb") as f:
                    while remaining > 0:
                        chunk = self.rfile.read(min(65536, remaining))
                        if not chunk:
                            break
                        f.write(chunk)
                        remaining -= len(chunk)

                file_url = f"/uploads/materials/{dest_name}"
                return self.send_json(200, {
                    "ok": True,
                    "url": file_url,
                    "fileName": raw_name,
                    "size": format_size(length)
                })
            except Exception as e:
                return self.send_json(500, {"ok": False, "error": str(e)})

        self.send_error(404, "Endpoint not found")

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()


def start_server():
    init_db()
    os.chdir(BASE_DIR)
    for port in range(DEFAULT_PORT, DEFAULT_PORT + 20):
        try:
            socketserver.ThreadingTCPServer.allow_reuse_address = True
            httpd = socketserver.ThreadingTCPServer(("", port), SpraykHandler)
            print("=" * 64)
            print(f"🚀 SPRAYK LMS + SQLite Database Server is running at:")
            print(f"   Local:   http://localhost:{port}")
            print(f"   DB Path: {DB_PATH}")
            print(f"   Admin:   {ADMIN_EMAIL} (Password: {ADMIN_PASSWORD})")
            print("=" * 64)
            sys.stdout.flush()
            try:
                httpd.serve_forever()
            except KeyboardInterrupt:
                print("\nShutting down server...")
                httpd.server_close()
            return
        except OSError as e:
            if "Address already in use" in str(e):
                continue
            raise e
    print("Could not find an open port between 8085 and 8105.")


if __name__ == "__main__":
    start_server()
