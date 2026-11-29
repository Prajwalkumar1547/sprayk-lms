/**
 * SPRAYK LMS - Application Controller & Interactive Logic
 * Handles views, video uploads, IndexedDB caching, curriculum organizing,
 * progress tracking, and materials preview.
 */

class SpraykApp {
  constructor() {
    this.currentView = 'login'; // starts at login screen matching screenshot 1
    this.data = null;
    this.currentCourseId = 'ccna-adv';
    this.activeLessonId = 'les-1';
    this.courseFilter = 'all';
    this.searchQuery = '';
    this.uploadedVideoFile = null;
    this.uploadedMaterialFile = null;
    this.currentPreviewDoc = null;
    this.isDarkMode = false;
    this.isAdmin = false;
    this.adminToken = localStorage.getItem('sprayk_admin_token') || '';
    this.serverAvailable = false;
    this.serverDataVersion = 0;
    this.ytAutoSaveTimer = null;
  }

  async init() {
    // 1. Try loading shared course data from SQLite Server DB first
    try {
      const resp = await fetch('/api/data');
      if (resp.ok) {
        this.serverAvailable = true;
        const json = await resp.json();
        this.serverDataVersion = json.version || 0;
        if (json.initialized && json.data && json.data.courses) {
          this.data = json.data;
        } else {
          // Seed SQLite server DB with default curriculum
          this.data = JSON.parse(JSON.stringify(window.SPRAYK_DEFAULT_DATA));
          await fetch('/api/seed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.data)
          });
        }
      }
    } catch (err) {
      console.warn('Server API unreachable, falling back to IndexedDB:', err);
    }

    // 2. Fallback to IndexedDB if not loaded from server
    if (!this.data) {
      try {
        const savedData = await window.spraykDB.getAppState('sprayk_course_data');
        if (savedData && savedData.courses && savedData.version === window.SPRAYK_DATA_VERSION) {
          this.data = savedData;
        } else {
          this.data = JSON.parse(JSON.stringify(window.SPRAYK_DEFAULT_DATA));
          await window.spraykDB.saveAppState('sprayk_course_data', this.data);
        }
      } catch (err) {
        this.data = JSON.parse(JSON.stringify(window.SPRAYK_DEFAULT_DATA));
      }
    }

    // 3. Verify existing Admin session token if present
    if (this.adminToken && this.serverAvailable) {
      try {
        const vResp = await fetch('/api/verify-admin', {
          headers: { 'X-Admin-Token': this.adminToken }
        });
        const vJson = await vResp.json();
        this.isAdmin = Boolean(vJson.isAdmin);
        if (!this.isAdmin) {
          this.adminToken = '';
          localStorage.removeItem('sprayk_admin_token');
        }
      } catch (e) {
        this.isAdmin = false;
      }
    } else if (localStorage.getItem('sprayk_local_admin') === 'true' && !this.serverAvailable) {
      this.isAdmin = true;
    }

    // 4. Setup Drag and drop handlers
    this.setupDropzone();

    // 5. Render initial views
    this.recalculateAllStats();
    this.applyRoleUI();
    this.renderDashboard();
    this.renderMyCourses();

    // 6. Restore session if already logged in
    const savedRole = localStorage.getItem('sprayk_user_role');
    if (savedRole === 'admin' && this.isAdmin) {
      this.navigate('dashboard');
    } else if (savedRole === 'student') {
      this.navigate('dashboard');
    }

    // 7. Check if theme preference exists
    if (localStorage.getItem('sprayk_theme') === 'dark') {
      this.toggleTheme(true);
    }

    // 8. Start Real-time Sync with Server Database
    if (this.serverAvailable) {
      this.startRealtimeSync();
    }
  }

  startRealtimeSync() {
    setInterval(async () => {
      try {
        const vResp = await fetch('/api/version');
        if (!vResp.ok) return;
        const vJson = await vResp.json();
        if (vJson.version && vJson.version !== this.serverDataVersion) {
          this.serverDataVersion = vJson.version;
          const dResp = await fetch('/api/data');
          if (!dResp.ok) return;
          const dJson = await dResp.json();
          if (dJson.initialized && dJson.data) {
            const oldLesson = this.findLesson(this.activeLessonId)?.lesson;
            const oldVideoUrl = oldLesson ? oldLesson.videoUrl : null;

            this.data = dJson.data;
            this.recalculateAllStats();
            this.renderDashboard();
            this.renderMyCourses();

            if (this.currentView === 'player') {
              const newLesson = this.findLesson(this.activeLessonId)?.lesson;
              const newVideoUrl = newLesson ? newLesson.videoUrl : null;
              if (oldVideoUrl !== newVideoUrl) {
                await this.renderPlayer();
              } else if (newLesson) {
                // Update progress counters, materials, and accordion without interrupting video playback
                const course = this.getCourse(this.currentCourseId);
                document.getElementById('player-progress-counter').textContent = `${course.completedLessons}/${course.totalLessons} done`;
                document.getElementById('player-progress-fill').style.width = `${course.progressPercentage}%`;
                document.getElementById('player-lesson-title').textContent = newLesson.title;
                this.renderLessonMaterials(newLesson);
                this.renderCourseAccordion(course, newLesson.id);
              }
            }
          }
        }
      } catch (e) {}
    }, 2000);
  }

  applyRoleUI() {
    document.querySelectorAll('[data-admin-only="true"]').forEach(el => {
      if (this.isAdmin) {
        el.style.display = el.id === 'admin-role-badge' ? 'inline-block' : '';
      } else {
        el.style.display = 'none';
      }
    });
    const topInitial = document.getElementById('topbar-user-initial');
    if (topInitial) {
      topInitial.textContent = this.isAdmin ? 'Admin' : 'Student';
    }
  }

  /* ------------------------------------------------------------------------
     NAVIGATION & VIEW ROUTING
     ------------------------------------------------------------------------ */
  navigate(viewName) {
    this.currentView = viewName;

    const loginView = document.getElementById('view-login');
    const appLayout = document.getElementById('app-layout');
    const dashboardView = document.getElementById('view-dashboard');
    const coursesView = document.getElementById('view-courses');
    const playerView = document.getElementById('view-player');

    // Sidebar active pills
    const navDashboard = document.getElementById('nav-dashboard');
    const navCourses = document.getElementById('nav-courses');
    const breadcrumbCurrent = document.getElementById('breadcrumb-current');

    // Reset all views
    loginView.style.display = 'none';
    appLayout.style.display = 'none';
    dashboardView.style.display = 'none';
    coursesView.style.display = 'none';
    playerView.style.display = 'none';

    if (navDashboard) navDashboard.classList.remove('active');
    if (navCourses) navCourses.classList.remove('active');

    if (viewName === 'login') {
      loginView.style.display = 'flex';
      window.scrollTo(0, 0);
      return;
    }

    if (viewName === 'player') {
      playerView.style.display = 'block';
      const helpBtn = document.querySelector('.floating-help-btn');
      if (helpBtn) helpBtn.style.display = 'none';
      this.renderPlayer();
      window.scrollTo(0, 0);
      return;
    }

    const helpBtn = document.querySelector('.floating-help-btn');
    if (helpBtn) helpBtn.style.display = 'flex';

    // Dashboard or Courses (nested inside app-layout)
    appLayout.style.display = 'flex';

    if (viewName === 'dashboard') {
      dashboardView.style.display = 'block';
      if (navDashboard) navDashboard.classList.add('active');
      if (breadcrumbCurrent) breadcrumbCurrent.textContent = 'Dashboard';
      this.renderDashboard();
    } else if (viewName === 'courses') {
      coursesView.style.display = 'block';
      if (navCourses) navCourses.classList.add('active');
      if (breadcrumbCurrent) breadcrumbCurrent.textContent = 'My Courses';
      this.renderMyCourses();
    }

    window.scrollTo(0, 0);
  }

  async handleLogin(event) {
    if (event) event.preventDefault();
    const emailInput = document.getElementById('login-email').value.trim().toLowerCase();
    const passwordInput = document.getElementById('login-password').value;
    const errorBox = document.getElementById('login-error-box');

    if (errorBox) errorBox.style.display = 'none';

    if (!passwordInput || passwordInput.trim() === '') {
      if (errorBox) {
        errorBox.textContent = 'Please enter your password.';
        errorBox.style.display = 'block';
      }
      return;
    }

    if (this.serverAvailable) {
      try {
        const resp = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailInput, password: passwordInput, mode: 'password' })
        });
        const res = await resp.json();
        if (!res.ok) {
          if (errorBox) {
            errorBox.textContent = res.error || 'Login failed.';
            errorBox.style.display = 'block';
          }
          return;
        }

        this.isAdmin = res.role === 'admin';
        this.adminToken = res.token || '';
        localStorage.setItem('sprayk_admin_token', this.adminToken);
        localStorage.setItem('sprayk_user_role', res.role);
        this.data.user.email = res.email;
        this.applyRoleUI();
        this.showToast(this.isAdmin ? 'Admin Login successful! Full controls unlocked.' : 'Logged in as Student.');
        this.navigate('dashboard');
        return;
      } catch (e) {
        console.error('Login request error:', e);
      }
    }

    // Offline / file:// fallback
    if (emailInput === 'prajwalkumar1547@gmail.com') {
      if (passwordInput !== '1547') {
        if (errorBox) {
          errorBox.textContent = 'Invalid admin password.';
          errorBox.style.display = 'block';
        }
        return;
      }
      this.isAdmin = true;
      localStorage.setItem('sprayk_local_admin', 'true');
      localStorage.setItem('sprayk_user_role', 'admin');
    } else {
      this.isAdmin = false;
      localStorage.setItem('sprayk_user_role', 'student');
    }

    this.data.user.email = emailInput;
    this.applyRoleUI();
    this.showToast(this.isAdmin ? 'Admin Login successful!' : 'Logged in as Student.');
    this.navigate('dashboard');
  }

  async handleGoogleLogin() {
    const errorBox = document.getElementById('login-error-box');
    if (errorBox) errorBox.style.display = 'none';

    if (this.serverAvailable) {
      try {
        const resp = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'prajwalkumar1547@gmail.com', mode: 'google_admin' })
        });
        const res = await resp.json();
        if (res.ok) {
          this.isAdmin = true;
          this.adminToken = res.token;
          localStorage.setItem('sprayk_admin_token', this.adminToken);
          localStorage.setItem('sprayk_user_role', 'admin');
          this.data.user.email = 'prajwalkumar1547@gmail.com';
          this.applyRoleUI();
          this.showToast('Signed in with Google Admin (prajwalkumar1547@gmail.com)');
          this.navigate('dashboard');
          return;
        }
      } catch (e) {}
    }

    this.isAdmin = true;
    localStorage.setItem('sprayk_local_admin', 'true');
    localStorage.setItem('sprayk_user_role', 'admin');
    this.data.user.email = 'prajwalkumar1547@gmail.com';
    this.applyRoleUI();
    this.showToast('Signed in with Google Admin (prajwalkumar1547@gmail.com)');
    this.navigate('dashboard');
  }

  async handleStudentLogin() {
    this.isAdmin = false;
    this.adminToken = '';
    localStorage.removeItem('sprayk_admin_token');
    localStorage.removeItem('sprayk_local_admin');
    localStorage.setItem('sprayk_user_role', 'student');
    this.data.user.email = 'student@sprayk.com';
    this.applyRoleUI();
    this.showToast('Viewing SPRAYK as Student');
    this.navigate('dashboard');
  }

  logout() {
    this.isAdmin = false;
    this.adminToken = '';
    localStorage.removeItem('sprayk_admin_token');
    localStorage.removeItem('sprayk_local_admin');
    localStorage.removeItem('sprayk_user_role');
    this.applyRoleUI();
    this.navigate('login');
    this.showToast('Logged out successfully.');
  }

  togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    if (input) {
      input.type = input.type === 'password' ? 'text' : 'password';
    }
  }

  toggleTheme(forceDark = false) {
    const isDark = forceDark ? true : !document.body.classList.contains('dark-mode');
    if (isDark) {
      document.body.classList.add('dark-mode');
      localStorage.setItem('sprayk_theme', 'dark');
    } else {
      document.body.classList.remove('dark-mode');
      localStorage.setItem('sprayk_theme', 'light');
    }
    this.isDarkMode = isDark;
  }

  /* ------------------------------------------------------------------------
     PROGRESS & DATA STATS RECALCULATION
     ------------------------------------------------------------------------ */
  recalculateAllStats() {
    let totalLessonsAcrossAll = 0;
    let completedLessonsAcrossAll = 0;

    this.data.courses.forEach(course => {
      let courseTotal = 0;
      let courseDone = 0;

      course.sections.forEach(sec => {
        let secDone = 0;
        sec.lessons.forEach(les => {
          courseTotal++;
          if (les.completed) {
            secDone++;
            courseDone++;
          }
        });
        // Update summary text e.g. "6/6 lessons · 1 hour, 50 minutes" or "8/10 lessons"
        sec.summary = sec.durationLabel
          ? `${secDone}/${sec.lessons.length} lessons · ${sec.durationLabel}`
          : `${secDone}/${sec.lessons.length} lessons`;
      });

      course.totalLessons = courseTotal;
      course.completedLessons = courseDone;
      course.progressPercentage = courseTotal > 0 ? Math.round((courseDone / courseTotal) * 100) : 0;

      totalLessonsAcrossAll += courseTotal;
      completedLessonsAcrossAll += courseDone;
    });

    this.data.user.lessonsDoneCount = completedLessonsAcrossAll;
  }

  async persistState() {
    this.recalculateAllStats();
    try {
      await window.spraykDB.saveAppState('sprayk_course_data', this.data);
    } catch (e) {}

    if (this.serverAvailable && this.isAdmin && this.adminToken) {
      try {
        await fetch('/api/data', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Token': this.adminToken
          },
          body: JSON.stringify(this.data)
        });
      } catch (err) {
        console.error('Failed to sync state to server DB:', err);
      }
    }
  }

  /* ------------------------------------------------------------------------
     DASHBOARD RENDERING (Screenshot 2)
     ------------------------------------------------------------------------ */
  renderDashboard() {
    const course = this.getCourse(this.currentCourseId);
    if (!course) return;

    // Stat counters
    document.getElementById('stat-courses-count').textContent = this.data.courses.length;
    document.getElementById('stat-lessons-count').textContent = course.completedLessons;
    document.getElementById('stat-purchases-count').textContent = this.data.user.purchasesCount;

    // Hero UP NEXT card
    document.getElementById('hero-course-title').textContent = course.title;
    document.getElementById('hero-progress-text').textContent = `${course.completedLessons} of ${course.totalLessons} lessons complete`;
    document.getElementById('hero-progress-percent').textContent = `${course.progressPercentage}%`;
    document.getElementById('hero-progress-fill').style.width = `${course.progressPercentage}%`;

    // Profile incomplete banner
    const profileBanner = document.getElementById('profile-warning-banner');
    if (profileBanner) {
      profileBanner.style.display = this.data.user.profileComplete ? 'none' : 'flex';
    }
  }

  /* ------------------------------------------------------------------------
     MY COURSES RENDERING (Screenshot 3)
     ------------------------------------------------------------------------ */
  renderMyCourses() {
    const container = document.getElementById('course-cards-container');
    if (!container) return;

    // Filter courses
    let filtered = this.data.courses.filter(course => {
      const matchesSearch = course.title.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
                            course.description.toLowerCase().includes(this.searchQuery.toLowerCase());
      if (!matchesSearch) return false;

      if (this.courseFilter === 'in-progress') return course.progressPercentage > 0 && course.progressPercentage < 100;
      if (this.courseFilter === 'not-started') return course.progressPercentage === 0;
      if (this.courseFilter === 'completed') return course.progressPercentage === 100;
      return true;
    });

    document.getElementById('count-pill-all').textContent = this.data.courses.length;
    document.getElementById('count-pill-prog').textContent = this.data.courses.filter(c => c.progressPercentage > 0 && c.progressPercentage < 100).length;

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; padding: 40px; text-align:center; color: var(--text-muted); background:var(--bg-card); border-radius:12px; border:1px solid var(--border-card);">
          <h3>No courses found</h3>
          <p style="margin-top:6px; font-size:13px;">Try another search term or click "+ Upload / Organize Videos" to create one.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(course => `
      <div class="course-card-item">
        <div class="course-card-thumb" onclick="app.openCoursePlayer('${course.id}')" style="cursor:pointer;">
          <img src="assets/ccna-banner.svg" alt="${this.escapeHtml(course.title)}">
        </div>
        <div class="course-card-body">
          <h3 class="course-card-title">${this.escapeHtml(course.title)}</h3>
          <div class="course-card-meta">${course.duration} • ${course.completedLessons}/${course.totalLessons} lessons</div>

          <div class="course-card-progress-bar">
            <div style="width: ${course.progressPercentage}%; height: 100%; background: #f59e0b; border-radius: 9999px;"></div>
          </div>

          <div class="course-card-footer">
            <button class="card-resume-pill" onclick="app.openCoursePlayer('${course.id}')">
              <span>Resume</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </button>
            <span style="font-size: 13px; font-weight: 700; color: var(--text-main);">${course.progressPercentage}%</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  setCourseFilter(filter) {
    this.courseFilter = filter;
    document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
    const btn = document.getElementById(`filter-${filter}`);
    if (btn) btn.classList.add('active');
    this.renderMyCourses();
  }

  handleSearchCourses(event) {
    this.searchQuery = event.target.value;
    this.renderMyCourses();
  }

  /* ------------------------------------------------------------------------
     COURSE PLAYER RENDERING (Screenshot 4 & 5)
     ------------------------------------------------------------------------ */
  openCoursePlayer(courseId, lessonId) {
    this.currentCourseId = courseId;
    const course = this.getCourse(courseId);
    if (!course) return;

    if (lessonId) {
      this.activeLessonId = lessonId;
    } else {
      // Find the first uncompleted lesson, or the first lesson in the curriculum
      let target = null;
      for (const sec of course.sections) {
        for (const les of sec.lessons) {
          if (!target) target = les.id;
          if (!les.completed) {
            target = les.id;
            break;
          }
        }
        if (target && !course.sections.flatMap(s => s.lessons).find(l => l.id === target)?.completed) break;
      }
      this.activeLessonId = target || 'les-1';
    }

    this.navigate('player');
  }

  async renderPlayer() {
    const course = this.getCourse(this.currentCourseId);
    if (!course) return;

    const { lesson, section } = this.findLesson(this.activeLessonId);
    if (!lesson) return;

    // Header updates
    document.getElementById('player-course-name').textContent = course.title;
    document.getElementById('player-progress-counter').textContent = `${course.completedLessons}/${course.totalLessons} done`;
    document.getElementById('player-progress-fill').style.width = `${course.progressPercentage}%`;

    // Lesson Details
    document.getElementById('player-lesson-title').textContent = lesson.title;
    document.getElementById('player-lesson-phase').textContent = section ? section.title : 'Overview';

    // Completed checkmark button (Screenshot 9: yellow "Mark complete" or outlined "Completed")
    const btnComplete = document.getElementById('btn-toggle-completed');
    const btnText = document.getElementById('btn-toggle-text');
    if (lesson.completed) {
      btnComplete.classList.add('completed');
      btnText.textContent = 'Completed';
    } else {
      btnComplete.classList.remove('completed');
      btnText.textContent = 'Mark complete';
    }

    // Sync YouTube Quick Input
    const ytInput = document.getElementById('youtube-quick-input');
    if (ytInput) {
      ytInput.value = lesson.videoUrl || '';
    }

    // Video Player Loading (Supports IndexedDB uploaded videos or YouTube URLs)
    await this.mountVideoPlayer(lesson);

    // Render Materials List (Screenshot 4 & 9)
    this.renderLessonMaterials(lesson);

    // Render Right Accordion (Screenshot 4 & 5)
    this.renderCourseAccordion(course, lesson.id);

    // Render Previous & Next Lesson hints
    const prevLesson = this.getPrevLesson(lesson.id);
    const prevBox = document.getElementById('prev-lesson-box');
    const prevText = document.getElementById('prev-lesson-title-text');
    if (prevBox && prevText) {
      if (prevLesson) {
        prevText.textContent = prevLesson.title;
        prevBox.style.display = 'block';
      } else {
        prevBox.style.display = 'none';
      }
    }

    const nextLesson = this.getNextLesson(lesson.id);
    const nextBox = document.getElementById('next-lesson-box');
    const nextText = document.getElementById('next-lesson-title-text');
    if (nextBox && nextText) {
      if (nextLesson) {
        nextText.textContent = nextLesson.title;
        nextBox.style.display = 'block';
      } else {
        nextBox.style.display = 'none';
      }
    }

    // Star rating
    this.renderStarRating(course.rating || 0);
  }

  extractYouTubeEmbedUrl(url) {
    if (!url) return '';
    const trimmed = url.trim();
    if (!trimmed) return '';

    try {
      // Handle youtu.be/VIDEO_ID
      if (trimmed.includes('youtu.be/')) {
        const videoId = trimmed.split('youtu.be/')[1].split(/[?&/]/)[0];
        return `https://www.youtube.com/embed/${videoId}?rel=0`;
      }
      // Handle youtube.com/watch?v=VIDEO_ID
      if (trimmed.includes('watch?v=') || trimmed.includes('&v=')) {
        const u = new URL(trimmed);
        const videoId = u.searchParams.get('v');
        const listId = u.searchParams.get('list');
        if (videoId) {
          return listId
            ? `https://www.youtube.com/embed/${videoId}?list=${listId}&rel=0`
            : `https://www.youtube.com/embed/${videoId}?rel=0`;
        }
      }
      // Handle youtube.com/shorts/VIDEO_ID or youtube.com/live/VIDEO_ID
      if (trimmed.includes('/shorts/') || trimmed.includes('/live/')) {
        const parts = trimmed.split(/\/(shorts|live)\//);
        const videoId = parts[2] ? parts[2].split(/[?&/]/)[0] : '';
        if (videoId) return `https://www.youtube.com/embed/${videoId}?rel=0`;
      }
      // Handle youtube.com/playlist?list=LIST_ID
      if (trimmed.includes('playlist?list=')) {
        const u = new URL(trimmed);
        const listId = u.searchParams.get('list');
        if (listId) return `https://www.youtube.com/embed/videoseries?list=${listId}`;
      }
      // Already an embed URL
      if (trimmed.includes('/embed/')) {
        return trimmed;
      }
    } catch (e) {
      console.warn('Could not parse YouTube URL:', e);
    }
    return trimmed;
  }

  handleYouTubeAutoSave(value) {
    if (!this.isAdmin) return;
    const trimmed = (value || '').trim();
    if (!trimmed.includes('youtube.com') && !trimmed.includes('youtu.be')) return;

    clearTimeout(this.ytAutoSaveTimer);
    this.ytAutoSaveTimer = setTimeout(() => {
      this.connectYouTubeQuick(true);
    }, 600);
  }

  async connectYouTubeQuick(isAuto = false) {
    if (!this.isAdmin) {
      this.showToast('Only Admin can modify course videos.');
      return;
    }
    const ytInput = document.getElementById('youtube-quick-input');
    if (!ytInput) return;

    const url = ytInput.value.trim();
    if (!url) {
      if (!isAuto) this.showToast('Please paste a valid YouTube link first.');
      return;
    }

    const { lesson } = this.findLesson(this.activeLessonId);
    if (!lesson) return;

    lesson.videoUrl = url;
    lesson.videoType = 'youtube';
    try { await window.spraykDB.deleteVideo(lesson.id); } catch (e) {}
    await this.persistState();
    await this.mountVideoPlayer(lesson);
    this.showToast(isAuto ? 'YouTube link auto-saved to database! ✓' : 'YouTube video saved to database & playing!');
  }

  async mountVideoPlayer(lesson) {
    const stage = document.getElementById('video-stage');
    if (!stage) return;

    stage.innerHTML = `<div style="color:#f59e0b; display:flex; align-items:center; justify-content:center; height:100%; font-size:14px;">Loading Video...</div>`;

    // 1. Check if a server-hosted video file (/uploads/videos/...) is configured
    if (lesson.videoType === 'server_file' && lesson.videoUrl && lesson.videoUrl.startsWith('/uploads/')) {
      stage.innerHTML = `
        <video controls controlsList="nodownload" style="width:100%; height:100%; object-fit:contain; background:#000;">
          <source src="${lesson.videoUrl}" type="video/mp4">
          Your browser does not support HTML5 video playback.
        </video>
      `;
      return;
    }

    // 2. Check if an uploaded video file exists in IndexedDB for this lesson
    try {
      const storedVideo = await window.spraykDB.getVideo(lesson.id);
      if (storedVideo && storedVideo.blob) {
        const objectUrl = URL.createObjectURL(storedVideo.blob);
        stage.innerHTML = `
          <video controls controlsList="nodownload" style="width:100%; height:100%; object-fit:contain; background:#000;">
            <source src="${objectUrl}" type="${storedVideo.type || 'video/mp4'}">
            Your browser does not support HTML5 video playback.
          </video>
        `;
        return;
      }
    } catch (e) {
      console.error('Error fetching video from IndexedDB:', e);
    }

    // 3. Check if YouTube embed URL is configured
    if (lesson.videoUrl && lesson.videoUrl.trim() !== '') {
      const embedUrl = this.extractYouTubeEmbedUrl(lesson.videoUrl);
      stage.innerHTML = `
        <iframe src="${embedUrl}" 
                title="${this.escapeHtml(lesson.title)}" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                referrerpolicy="strict-origin-when-cross-origin"
                allowfullscreen>
        </iframe>
      `;
      return;
    }

    // 4. Fallback: Admin upload prompt vs Student waiting state
    if (this.isAdmin) {
      stage.innerHTML = `
        <div class="video-empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="1.5">
            <polygon points="23 7 16 12 23 17 23 7"></polygon>
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
          </svg>
          <h3>Connect YouTube Video or Upload File</h3>
          <p>Paste a YouTube link below to auto-save it to your database, or upload an MP4/WebM video for "${this.escapeHtml(lesson.title)}".</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
            <button class="resume-btn" onclick="document.getElementById('youtube-quick-input').focus()">
              <span>Paste YouTube Link</span>
            </button>
            <button class="mat-action-btn" style="background:#1e293b; color:#fff; border-color:#334155; padding:10px 18px;" onclick="app.openStudioModal('${lesson.id}')">
              <span>Upload Video File</span>
            </button>
          </div>
        </div>
      `;
    } else {
      stage.innerHTML = `
        <div class="video-empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="1.5">
            <polygon points="23 7 16 12 23 17 23 7"></polygon>
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
          </svg>
          <h3>Video Coming Soon</h3>
          <p>The instructor hasn't uploaded the video for "${this.escapeHtml(lesson.title)}" yet.</p>
        </div>
      `;
    }
  }

  renderLessonMaterials(lesson) {
    const container = document.getElementById('materials-list-container');
    if (!container) return;

    if (!lesson.materials || lesson.materials.length === 0) {
      container.innerHTML = `
        <div style="font-size:12.5px; color:var(--text-muted); font-style:italic; padding:10px 0;">
          No downloadable materials attached to this lesson yet.
        </div>
      `;
      return;
    }

    container.innerHTML = lesson.materials.map(mat => {
      const badgeLabel = mat.type === 'pdf' ? 'PDF' : 'File';
      const badgeClass = mat.type === 'pdf' ? 'pdf-icon-badge' : 'file-icon-badge';
      return `
      <div class="material-item-card">
        <div class="material-left-info">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--text-muted); flex-shrink:0;">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
          </svg>
          <span class="${badgeClass}">${badgeLabel}</span>
          <span>${this.escapeHtml(mat.name)}</span>
        </div>
        <div class="material-actions">
          <button class="mat-action-btn" onclick="app.previewMaterial('${mat.id}', '${this.escapeHtml(mat.name)}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
            <span>Preview</span>
          </button>
          <button class="mat-action-btn" onclick="app.downloadMaterial('${mat.id}', '${this.escapeHtml(mat.name)}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Download</span>
          </button>
          ${this.isAdmin ? `
            <button class="mat-action-btn" style="color:#ef4444; border-color:#fecaca;" onclick="app.deleteMaterial('${mat.id}')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
              <span>Delete</span>
            </button>
          ` : ''}
        </div>
      </div>
    `;
    }).join('');
  }

  async deleteMaterial(matId) {
    if (!this.isAdmin) return;
    if (!confirm('Remove this file from the lesson?')) return;

    const { lesson } = this.findLesson(this.activeLessonId);
    if (!lesson || !lesson.materials) return;

    lesson.materials = lesson.materials.filter(m => m.id !== matId);
    await this.persistState();
    this.renderLessonMaterials(lesson);
    this.renderCourseAccordion(this.getCourse(this.currentCourseId), lesson.id);
    this.showToast('File removed from lesson.');
  }

  renderCourseAccordion(course, activeId) {
    const container = document.getElementById('player-accordion-list');
    if (!container) return;

    container.innerHTML = course.sections.map((section, sIndex) => {
      const hasActive = section.lessons.some(l => l.id === activeId);
      const isOpen = section.isOpen || hasActive;

      return `
        <div class="accordion-section ${isOpen ? 'open' : ''}" id="accordion-sec-${section.id}">
          <div class="accordion-header" onclick="app.toggleAccordionSection('${section.id}')">
            <div class="accordion-title-block">
              <h4>${this.escapeHtml(section.title)}</h4>
              <div class="accordion-summary">${section.summary || `${section.lessons.length} lessons`}</div>
            </div>
            <svg class="accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </div>

          <div class="accordion-body">
            ${section.lessons.map(lesson => {
              const isActive = lesson.id === activeId;
              const hasMaterials = lesson.materials && lesson.materials.length > 0;
              const typeText = lesson.type === 'materials' ? 'Materials' : 'Video';
              const parts = [typeText];
              if (lesson.duration && lesson.duration.trim() !== '') parts.push(lesson.duration);
              if (hasMaterials) parts.push(`${lesson.materials.length} file${lesson.materials.length > 1 ? 's' : ''}`);
              const subLine = parts.join(' · ');

              let statusIcon = '';
              if (lesson.completed) {
                statusIcon = `
                  <svg class="lesson-check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                  </svg>
                `;
              } else if (lesson.type === 'materials') {
                statusIcon = `
                  <svg class="lesson-pending-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
                  </svg>
                `;
              } else {
                statusIcon = `
                  <svg class="lesson-pending-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polygon points="10 8 16 12 10 16 10 8" fill="currentColor"></polygon>
                  </svg>
                `;
              }

              return `
                <div class="accordion-lesson-item ${isActive ? 'active' : ''}" onclick="app.openCoursePlayer('${course.id}', '${lesson.id}')">
                  ${statusIcon}
                  <div class="lesson-meta-text">
                    <div class="item-title">${this.escapeHtml(lesson.title)}</div>
                    <div class="item-sub">${subLine}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');
  }

  toggleAccordionSection(secId) {
    const el = document.getElementById(`accordion-sec-${secId}`);
    if (el) {
      el.classList.toggle('open');
      const course = this.getCourse(this.currentCourseId);
      const sec = course.sections.find(s => s.id === secId);
      if (sec) sec.isOpen = el.classList.contains('open');
    }
  }

  async toggleLessonCompletion() {
    const { lesson } = this.findLesson(this.activeLessonId);
    if (!lesson) return;

    lesson.completed = !lesson.completed;
    await this.persistState();

    // Also sync progress directly to SQLite server DB for Students & Admins
    if (this.serverAvailable) {
      try {
        await fetch('/api/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lessonId: lesson.id, completed: lesson.completed })
        });
      } catch (e) {}
    }

    this.showToast(lesson.completed ? 'Lesson marked as completed! 🎉' : 'Lesson marked as uncompleted');
    this.renderPlayer();
    this.renderDashboard();
    this.renderMyCourses();
  }

  goToPrevLesson() {
    const prev = this.getPrevLesson(this.activeLessonId);
    if (prev) {
      this.openCoursePlayer(this.currentCourseId, prev.id);
    }
  }

  getPrevLesson(currentId) {
    const course = this.getCourse(this.currentCourseId);
    if (!course) return null;

    let prev = null;
    for (const sec of course.sections) {
      for (const les of sec.lessons) {
        if (les.id === currentId) return prev;
        prev = les;
      }
    }
    return null;
  }

  goToNextLesson() {
    const next = this.getNextLesson(this.activeLessonId);
    if (next) {
      this.openCoursePlayer(this.currentCourseId, next.id);
    }
  }

  getNextLesson(currentId) {
    const course = this.getCourse(this.currentCourseId);
    if (!course) return null;

    let foundCurrent = false;
    for (const sec of course.sections) {
      for (const les of sec.lessons) {
        if (foundCurrent) return les;
        if (les.id === currentId) foundCurrent = true;
      }
    }
    return null;
  }

  async setRating(stars) {
    const course = this.getCourse(this.currentCourseId);
    if (course) {
      course.rating = stars;
      this.renderStarRating(stars);
      await this.persistState();
      if (this.serverAvailable) {
        try {
          await fetch('/api/progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating: stars })
          });
        } catch (e) {}
      }
      this.showToast(`Thank you for rating this course ${stars} stars!`);
    }
  }

  renderStarRating(stars) {
    const box = document.getElementById('star-rating-box');
    if (!box) return;
    const starSpans = box.querySelectorAll('span');
    starSpans.forEach((span, idx) => {
      span.style.color = idx < stars ? '#f59e0b' : '#cbd5e1';
    });
  }

  /* ------------------------------------------------------------------------
     VIDEO UPLOAD & CURRICULUM STUDIO (User's primary request)
     ------------------------------------------------------------------------ */
  openStudioModal(presetLessonId = null) {
    if (!this.isAdmin) {
      this.showToast('Only Admin can upload or organize videos.');
      return;
    }
    const course = this.getCourse(this.currentCourseId);
    if (!course) return;

    const modal = document.getElementById('modal-studio');
    modal.classList.add('active');

    // Populate Section select
    const secSelect = document.getElementById('select-target-section');
    secSelect.innerHTML = course.sections.map(s => `
      <option value="${s.id}">${this.escapeHtml(s.title)}</option>
    `).join('');

    // Preselect lesson if provided or active
    const targetId = presetLessonId || this.activeLessonId;
    const { section, lesson } = this.findLesson(targetId);

    if (section) {
      secSelect.value = section.id;
      this.handleSectionSelectionChange(section.id, targetId);
    } else {
      this.handleSectionSelectionChange(course.sections[0].id);
    }

    this.renderOrganizerCurriculumTree();
    this.switchStudioTab('upload');
  }

  closeStudioModal() {
    document.getElementById('modal-studio').classList.remove('active');
    this.uploadedVideoFile = null;
    document.getElementById('dropzone-label').textContent = 'Click or Drag & Drop Video File Here';
  }

  switchStudioTab(tab) {
    const tabs = ['upload', 'organize', 'new-section'];
    tabs.forEach(t => {
      document.getElementById(`tab-btn-${t}`).classList.toggle('active', t === tab);
      const content = document.getElementById(`studio-tab-content-${t}`);
      if (content) content.style.display = t === tab ? 'block' : 'none';
    });
  }

  handleSectionSelectionChange(secId, presetLessonId = null) {
    const course = this.getCourse(this.currentCourseId);
    const sec = course.sections.find(s => s.id === secId);
    const lesSelect = document.getElementById('select-target-lesson');

    if (!sec || !lesSelect) return;

    lesSelect.innerHTML = `
      <option value="__NEW__">+ Create New Lesson in this Section</option>
      ${sec.lessons.map(l => `
        <option value="${l.id}">${this.escapeHtml(l.title)}</option>
      `).join('')}
    `;

    if (presetLessonId && sec.lessons.some(l => l.id === presetLessonId)) {
      lesSelect.value = presetLessonId;
    } else if (sec.lessons.length > 0) {
      lesSelect.value = sec.lessons[0].id;
    }

    lesSelect.onchange = () => {
      this.syncLessonFormFields(lesSelect.value);
    };

    this.syncLessonFormFields(lesSelect.value);
  }

  syncLessonFormFields(lessonId) {
    if (lessonId === '__NEW__') {
      document.getElementById('input-lesson-title').value = '';
      document.getElementById('input-lesson-duration').value = '25 minutes';
      document.getElementById('input-lesson-desc').value = '';
      document.getElementById('input-video-url').value = '';
      return;
    }

    const { lesson } = this.findLesson(lessonId);
    if (lesson) {
      document.getElementById('input-lesson-title').value = lesson.title || '';
      document.getElementById('input-lesson-duration').value = lesson.duration || '';
      document.getElementById('input-lesson-desc').value = lesson.description || '';
      document.getElementById('input-video-url').value = lesson.videoUrl || '';
    }
  }

  setupDropzone() {
    const dropzone = document.getElementById('video-dropzone');
    if (!dropzone) return;

    ['dragenter', 'dragover'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        this.processVideoFile(files[0]);
      }
    });
  }

  handleVideoFileSelected(event) {
    const file = event.target.files[0];
    if (file) {
      this.processVideoFile(file);
    }
  }

  processVideoFile(file) {
    this.uploadedVideoFile = file;
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    document.getElementById('dropzone-label').innerHTML = `
      <span style="color:#10b981;">✓ Selected: ${this.escapeHtml(file.name)} (${sizeMb} MB)</span>
    `;

    // Auto-fill title if empty
    const titleInput = document.getElementById('input-lesson-title');
    if (!titleInput.value || titleInput.value.trim() === '') {
      titleInput.value = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
    }
  }

  async removeLessonVideo() {
    if (!this.isAdmin) return;
    const lesId = document.getElementById('select-target-lesson').value;
    if (!lesId || lesId === '__NEW__') return;

    const { lesson } = this.findLesson(lesId);
    if (!lesson) return;
    if (!confirm(`Remove the video from "${lesson.title}"?`)) return;

    lesson.videoUrl = '';
    lesson.videoType = 'youtube';
    delete lesson.videoFileName;
    try { await window.spraykDB.deleteVideo(lesson.id); } catch (e) {}

    document.getElementById('input-video-url').value = '';
    this.uploadedVideoFile = null;
    document.getElementById('dropzone-label').textContent = 'Click or Drag & Drop Video File Here';

    await this.persistState();
    if (this.currentView === 'player' && this.activeLessonId === lesson.id) {
      await this.renderPlayer();
    }
    this.showToast('Video removed from lesson.');
  }

  async handleSaveVideoUpload(advanceNext = false) {
    if (!this.isAdmin) return;
    const course = this.getCourse(this.currentCourseId);
    const secId = document.getElementById('select-target-section').value;
    const lesId = document.getElementById('select-target-lesson').value;
    const newTitle = document.getElementById('input-lesson-title').value.trim();
    const duration = document.getElementById('input-lesson-duration').value.trim();
    const desc = document.getElementById('input-lesson-desc').value.trim();
    const videoUrl = document.getElementById('input-video-url').value.trim();

    if (!newTitle) {
      alert('Please enter a lesson title.');
      return;
    }

    const sec = course.sections.find(s => s.id === secId);
    if (!sec) return;

    let targetLesson = null;
    if (lesId === '__NEW__') {
      const newId = 'les-' + Date.now();
      targetLesson = {
        id: newId,
        title: newTitle,
        type: 'video',
        duration: duration,
        completed: false,
        videoType: this.uploadedVideoFile ? 'file' : 'youtube',
        videoUrl: videoUrl,
        materials: [],
        description: desc
      };
      sec.lessons.push(targetLesson);
    } else {
      targetLesson = sec.lessons.find(l => l.id === lesId);
      if (targetLesson) {
        targetLesson.title = newTitle;
        targetLesson.duration = duration;
        targetLesson.description = desc;
        if (videoUrl) targetLesson.videoUrl = videoUrl;
      }
    }

    // If a physical video file was uploaded, upload to Server Disk + SQLite (or IndexedDB fallback)
    if (this.uploadedVideoFile && targetLesson) {
      if (this.serverAvailable && this.isAdmin && this.adminToken) {
        try {
          this.showToast(`Uploading "${this.uploadedVideoFile.name}" to server...`);
          const upResp = await fetch('/api/upload/video', {
            method: 'POST',
            headers: {
              'X-Admin-Token': this.adminToken,
              'X-Lesson-Id': targetLesson.id,
              'X-Filename': encodeURIComponent(this.uploadedVideoFile.name)
            },
            body: this.uploadedVideoFile
          });
          const upJson = await upResp.json();
          if (upJson.ok) {
            targetLesson.videoType = 'server_file';
            targetLesson.videoUrl = upJson.videoUrl;
            targetLesson.videoFileName = upJson.fileName;
          } else {
            alert('Upload error: ' + upJson.error);
          }
        } catch (err) {
          console.error('Server video upload failed:', err);
          alert('Upload error: ' + err.message);
        }
      } else {
        try {
          await window.spraykDB.saveVideo(targetLesson.id, this.uploadedVideoFile, this.uploadedVideoFile.name);
          targetLesson.videoType = 'file';
          targetLesson.videoFileName = this.uploadedVideoFile.name;
        } catch (err) {
          console.error('IndexedDB save failed:', err);
          alert('Storage error: ' + err.message);
        }
      }
    }

    await this.persistState();
    this.uploadedVideoFile = null;
    document.getElementById('dropzone-label').textContent = 'Click or Drag & Drop Video File Here';

    if (advanceNext && targetLesson) {
      const nextLes = this.getNextLesson(targetLesson.id);
      if (nextLes) {
        const foundNext = this.findLesson(nextLes.id);
        if (foundNext && foundNext.section) {
          document.getElementById('select-target-section').value = foundNext.section.id;
          this.handleSectionSelectionChange(foundNext.section.id, nextLes.id);
        }
        if (this.currentView === 'player') {
          this.activeLessonId = nextLes.id;
          this.renderPlayer();
        }
        this.showToast(`Saved! Now editing: ${nextLes.title}`);
        return;
      }
    }

    this.closeStudioModal();
    this.showToast('Lesson & Video saved successfully!');

    // If currently on player, reload player view
    if (this.currentView === 'player' && targetLesson) {
      this.openCoursePlayer(this.currentCourseId, targetLesson.id);
    } else {
      this.renderDashboard();
      this.renderMyCourses();
    }
  }

  /* ------------------------------------------------------------------------
     CURRICULUM ORGANIZER & REORDERING
     ------------------------------------------------------------------------ */
  renderOrganizerCurriculumTree() {
    const container = document.getElementById('organizer-curriculum-tree');
    const course = this.getCourse(this.currentCourseId);
    if (!container || !course) return;

    container.innerHTML = course.sections.map((sec, sIdx) => `
      <div class="organizer-section-block">
        <div class="organizer-sec-header">
          <span>${sIdx + 1}. ${this.escapeHtml(sec.title)} (${sec.lessons.length} lessons)</span>
          <div class="organizer-actions">
            <button class="mini-action-btn" onclick="app.moveSection(${sIdx}, -1)" ${sIdx === 0 ? 'disabled' : ''}>▲ Up</button>
            <button class="mini-action-btn" onclick="app.moveSection(${sIdx}, 1)" ${sIdx === course.sections.length - 1 ? 'disabled' : ''}>▼ Down</button>
          </div>
        </div>

        <div style="background:var(--bg-card);">
          ${sec.lessons.map((les, lIdx) => `
            <div class="organizer-lesson-row">
              <span style="max-width: 65%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${sIdx + 1}.${lIdx + 1} ${this.escapeHtml(les.title)} (${les.duration})
              </span>
              <div class="organizer-actions">
                <button class="mini-action-btn" onclick="app.moveLesson('${sec.id}', ${lIdx}, -1)" ${lIdx === 0 ? 'disabled' : ''}>▲</button>
                <button class="mini-action-btn" onclick="app.moveLesson('${sec.id}', ${lIdx}, 1)" ${lIdx === sec.lessons.length - 1 ? 'disabled' : ''}>▼</button>
                <button class="mini-action-btn delete" onclick="app.deleteLesson('${sec.id}', '${les.id}')">✕</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');
  }

  async moveSection(index, direction) {
    const course = this.getCourse(this.currentCourseId);
    const newIdx = index + direction;
    if (newIdx < 0 || newIdx >= course.sections.length) return;

    const temp = course.sections[index];
    course.sections[index] = course.sections[newIdx];
    course.sections[newIdx] = temp;

    await this.persistState();
    this.renderOrganizerCurriculumTree();
    this.showToast('Section reordered');
  }

  async moveLesson(secId, lessonIndex, direction) {
    const course = this.getCourse(this.currentCourseId);
    const sec = course.sections.find(s => s.id === secId);
    if (!sec) return;

    const newIdx = lessonIndex + direction;
    if (newIdx < 0 || newIdx >= sec.lessons.length) return;

    const temp = sec.lessons[lessonIndex];
    sec.lessons[lessonIndex] = sec.lessons[newIdx];
    sec.lessons[newIdx] = temp;

    await this.persistState();
    this.renderOrganizerCurriculumTree();
    this.showToast('Lesson reordered');
  }

  async deleteLesson(secId, lessonId) {
    if (!confirm('Are you sure you want to delete this lesson?')) return;
    const course = this.getCourse(this.currentCourseId);
    const sec = course.sections.find(s => s.id === secId);
    if (!sec) return;

    sec.lessons = sec.lessons.filter(l => l.id !== lessonId);
    await window.spraykDB.deleteVideo(lessonId);

    await this.persistState();
    this.renderOrganizerCurriculumTree();
    this.showToast('Lesson removed');
  }

  async handleCreateSection() {
    const course = this.getCourse(this.currentCourseId);
    const title = document.getElementById('input-new-section-title').value.trim();
    const firstLessonTitle = document.getElementById('input-new-first-lesson').value.trim();
    const duration = document.getElementById('input-new-lesson-duration').value.trim() || '30 minutes';

    if (!title) {
      alert('Please enter a section/phase title.');
      return;
    }

    const newSec = {
      id: 'sec-' + Date.now(),
      title: title,
      summary: '0/1 lessons',
      isOpen: false,
      lessons: []
    };

    if (firstLessonTitle) {
      newSec.lessons.push({
        id: 'les-' + Date.now(),
        title: firstLessonTitle,
        type: 'video',
        duration: duration,
        completed: false,
        materials: []
      });
    }

    course.sections.push(newSec);
    await this.persistState();

    document.getElementById('input-new-section-title').value = '';
    document.getElementById('input-new-first-lesson').value = '';
    this.closeStudioModal();
    this.showToast(`Phase "${title}" added to course!`);
  }

  /* ------------------------------------------------------------------------
     MATERIALS & PDF PREVIEW / ATTACH
     ------------------------------------------------------------------------ */
  openAttachMaterialModal() {
    if (!this.isAdmin) {
      this.showToast('Only Admin can attach files.');
      return;
    }
    document.getElementById('modal-material').classList.add('active');
  }

  closeMaterialModal() {
    document.getElementById('modal-material').classList.remove('active');
    this.uploadedMaterialFiles = [];
    document.getElementById('material-file-input').value = '';
    document.getElementById('input-material-name').value = '';
    document.getElementById('material-dropzone-label').textContent = 'Select One or Multiple Files to Attach';
  }

  handleMaterialFileSelected(event) {
    const files = Array.from(event.target.files || []);
    if (files.length > 0) {
      this.uploadedMaterialFiles = files;
      if (files.length === 1) {
        document.getElementById('material-dropzone-label').innerHTML = `<span style="color:#10b981;">✓ ${this.escapeHtml(files[0].name)}</span>`;
        document.getElementById('input-material-name').value = files[0].name;
      } else {
        document.getElementById('material-dropzone-label').innerHTML = `<span style="color:#10b981;">✓ ${files.length} files selected</span>`;
        document.getElementById('input-material-name').value = files.map(f => f.name).join(', ');
      }
    }
  }

  async handleSaveMaterial() {
    if (!this.isAdmin) return;
    const { lesson } = this.findLesson(this.activeLessonId);
    if (!lesson) return;
    if (!lesson.materials) lesson.materials = [];

    const files = this.uploadedMaterialFiles && this.uploadedMaterialFiles.length > 0 ? this.uploadedMaterialFiles : [];
    const singleName = document.getElementById('input-material-name').value.trim();

    if (files.length === 0 && !singleName) {
      alert('Please select at least one file.');
      return;
    }

    const filesToProcess = files.length > 0 ? files : [null];
    for (let i = 0; i < filesToProcess.length; i++) {
      const fileObj = filesToProcess[i];
      const docName = fileObj ? (files.length === 1 && singleName ? singleName : fileObj.name) : singleName;
      const matId = 'mat-' + Date.now() + '-' + i;

      const newMat = {
        id: matId,
        name: docName,
        type: docName.toLowerCase().endsWith('.pdf') ? 'pdf' : 'file',
        size: fileObj ? (fileObj.size / 1024).toFixed(0) + ' KB' : '1.5 MB',
        url: ''
      };

      if (fileObj) {
        if (this.serverAvailable && this.isAdmin && this.adminToken) {
          try {
            const upResp = await fetch('/api/upload/material', {
              method: 'POST',
              headers: {
                'X-Admin-Token': this.adminToken,
                'X-Material-Id': matId,
                'X-Filename': encodeURIComponent(fileObj.name)
              },
              body: fileObj
            });
            const upJson = await upResp.json();
            if (upJson.ok) {
              newMat.url = upJson.url;
              newMat.size = upJson.size;
            }
          } catch (err) {
            console.error('Material upload error:', err);
          }
        } else {
          await window.spraykDB.saveMaterial(matId, fileObj, docName, lesson.id);
        }
      }

      lesson.materials.push(newMat);
    }

    await this.persistState();
    this.closeMaterialModal();
    this.renderLessonMaterials(lesson);
    this.renderCourseAccordion(this.getCourse(this.currentCourseId), lesson.id);
    this.showToast(`${filesToProcess.length} file(s) saved to database!`);
  }

  async previewMaterial(matId, matName) {
    this.currentPreviewDoc = { id: matId, name: matName };
    document.getElementById('preview-doc-title').textContent = matName;
    const container = document.getElementById('preview-frame-container');

    // 1. Check if material has a server-hosted URL
    const { lesson } = this.findLesson(this.activeLessonId);
    const matObj = lesson && lesson.materials ? lesson.materials.find(m => m.id === matId) : null;
    if (matObj && matObj.url) {
      container.innerHTML = `<iframe src="${matObj.url}" style="width:100%; height:100%; border:none;"></iframe>`;
      document.getElementById('modal-preview').classList.add('active');
      return;
    }

    // 2. Check if custom uploaded blob exists in IndexedDB
    try {
      const stored = await window.spraykDB.getMaterial(matId);
      if (stored && stored.blob) {
        const url = URL.createObjectURL(stored.blob);
        container.innerHTML = `<iframe src="${url}" style="width:100%; height:100%; border:none;"></iframe>`;
        document.getElementById('modal-preview').classList.add('active');
        return;
      }
    } catch (e) {
      console.warn('Material not in IndexedDB:', e);
    }

    // 3. Default sample PDF viewer
    container.innerHTML = `
      <iframe src="assets/sample-guide.pdf#toolbar=1" style="width:100%; height:100%; border:none;"></iframe>
    `;
    document.getElementById('modal-preview').classList.add('active');
  }

  closePreviewModal() {
    document.getElementById('modal-preview').classList.remove('active');
    document.getElementById('preview-frame-container').innerHTML = '';
  }

  handleDownloadCurrentPreview() {
    if (this.currentPreviewDoc) {
      this.downloadMaterial(this.currentPreviewDoc.id, this.currentPreviewDoc.name);
    }
  }

  async downloadMaterial(matId, matName) {
    // 1. Check if material has a server-hosted URL
    const { lesson } = this.findLesson(this.activeLessonId);
    const matObj = lesson && lesson.materials ? lesson.materials.find(m => m.id === matId) : null;
    if (matObj && matObj.url) {
      const a = document.createElement('a');
      a.href = matObj.url;
      a.download = matName;
      a.click();
      return;
    }

    // 2. Check IndexedDB
    try {
      const stored = await window.spraykDB.getMaterial(matId);
      if (stored && stored.blob) {
        const url = URL.createObjectURL(stored.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = matName;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
    } catch (e) {
      console.warn('Download fallback to sample guide:', e);
    }

    // 3. Sample fallback
    const a = document.createElement('a');
    a.href = 'assets/sample-guide.pdf';
    a.download = matName || 'SPRAYK_Guide.pdf';
    a.click();
  }

  /* ------------------------------------------------------------------------
     USER PROFILE MODAL
     ------------------------------------------------------------------------ */
  openProfileModal() {
    document.getElementById('modal-profile').classList.add('active');
  }

  closeProfileModal() {
    document.getElementById('modal-profile').classList.remove('active');
  }

  async saveProfileDetails() {
    const name = document.getElementById('profile-name-input').value.trim();
    const email = document.getElementById('profile-email-input').value.trim();
    const state = document.getElementById('profile-state-input').value.trim();
    const attend = document.getElementById('profile-attend-input').value;

    if (name) this.data.user.name = name;
    if (email) this.data.user.email = email;
    this.data.user.state = state;
    this.data.user.attendMode = attend;
    this.data.user.profileComplete = true;

    await this.persistState();
    this.closeProfileModal();
    this.renderDashboard();
    this.showToast('Profile details updated successfully!');
  }

  toggleUserMenu() {
    this.openProfileModal();
  }

  /* ------------------------------------------------------------------------
     TOAST NOTIFICATIONS
     ------------------------------------------------------------------------ */
  showToast(message) {
    const toast = document.getElementById('toast-element');
    const msg = document.getElementById('toast-message');
    if (!toast || !msg) return;

    msg.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 3200);
  }

  /* ------------------------------------------------------------------------
     HELPERS
     ------------------------------------------------------------------------ */
  getCourse(courseId) {
    return this.data.courses.find(c => c.id === courseId);
  }

  findLesson(lessonId) {
    for (const course of this.data.courses) {
      for (const section of course.sections) {
        const lesson = section.lessons.find(l => l.id === lessonId);
        if (lesson) return { course, section, lesson };
      }
    }
    return { course: null, section: null, lesson: null };
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

// Global bootstrap
window.app = new SpraykApp();
window.addEventListener('DOMContentLoaded', () => {
  window.app.init();
});
