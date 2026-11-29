/**
 * SPRAYK LMS - IndexedDB Video & Material Storage Layer
 * Enables storing large video files, course materials, and organized curriculum locally in browser.
 */

const DB_NAME = 'SpraykLMS_Database';
const DB_VERSION = 1;

class SpraykDB {
  constructor() {
    this.db = null;
    this.initPromise = this.init();
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        // Videos store for storing uploaded MP4 / WebM / MKV Blobs
        if (!db.objectStoreNames.contains('videos')) {
          db.createObjectStore('videos', { keyPath: 'lessonId' });
        }
        // Materials store for PDFs, guides, code files
        if (!db.objectStoreNames.contains('materials')) {
          db.createObjectStore('materials', { keyPath: 'id' });
        }
        // Course state store for customized titles, reordered phases, progress
        if (!db.objectStoreNames.contains('app_state')) {
          db.createObjectStore('app_state', { keyPath: 'key' });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onerror = (event) => {
        console.error('IndexedDB error:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  async ready() {
    if (!this.db) {
      await this.initPromise;
    }
    return this.db;
  }

  async saveVideo(lessonId, fileBlob, fileName) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('videos', 'readwrite');
      const store = tx.objectStore('videos');
      const record = {
        lessonId: String(lessonId),
        blob: fileBlob,
        name: fileName || fileBlob.name || 'Uploaded Video',
        type: fileBlob.type || 'video/mp4',
        size: fileBlob.size,
        updatedAt: Date.now()
      };
      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async getVideo(lessonId) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('videos', 'readonly');
      const store = tx.objectStore('videos');
      const req = store.get(String(lessonId));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async deleteVideo(lessonId) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('videos', 'readwrite');
      const store = tx.objectStore('videos');
      const req = store.delete(String(lessonId));
      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async saveMaterial(materialId, fileBlob, fileName, lessonId) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('materials', 'readwrite');
      const store = tx.objectStore('materials');
      const record = {
        id: String(materialId),
        lessonId: String(lessonId),
        blob: fileBlob,
        name: fileName || fileBlob.name || 'Material Document',
        type: fileBlob.type || 'application/pdf',
        size: fileBlob.size,
        updatedAt: Date.now()
      };
      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async getMaterial(materialId) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('materials', 'readonly');
      const store = tx.objectStore('materials');
      const req = store.get(String(materialId));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async saveAppState(key, data) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('app_state', 'readwrite');
      const store = tx.objectStore('app_state');
      const req = store.put({ key, data, updatedAt: Date.now() });
      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async getAppState(key) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('app_state', 'readonly');
      const store = tx.objectStore('app_state');
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? req.result.data : null);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async clearAll() {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['videos', 'materials', 'app_state'], 'readwrite');
      tx.objectStore('videos').clear();
      tx.objectStore('materials').clear();
      tx.objectStore('app_state').clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = (e) => reject(e.target.error);
    });
  }
}

window.spraykDB = new SpraykDB();
