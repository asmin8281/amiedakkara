// Gallery Video & Picture Media Management System
(function () {
    const OLD_DB_NAME = 'MadrasaGalleryVideosDB';
    const DB_NAME = 'MadrasaGalleryMediaDB';
    const DB_VERSION = 1;
    const STORE_VIDEOS = 'videos';
    const STORE_PICTURES = 'pictures';

    const DEFAULT_VIDEOS = [
        {
            id: 'vid-default-1',
            title: 'Al Madrasathul Islamiya - Annual Function Highlights',
            url: 'https://www.youtube.com/watch?v=dMCz8dvIpTQ',
            videoId: 'dMCz8dvIpTQ',
            category: 'Events & Celebrations',
            duration: '04:15',
            description: 'Glimpses of student performances, speeches, and celebrations at Al Madrasathul Islamiya Edakkara.',
            sourceType: 'url',
            isCustom: false
        },
        {
            id: 'vid-default-2',
            title: 'Quran Recitation & Tajweed Session',
            url: 'https://www.youtube.com/watch?v=hoP_TxM0vQA',
            videoId: 'hoP_TxM0vQA',
            category: 'Classes & Learning',
            duration: '06:30',
            description: 'Students demonstrating beautiful Quranic recitation and learning proper Tajweed rules.',
            sourceType: 'url',
            isCustom: false
        },
        {
            id: 'vid-default-3',
            title: 'Sports Day & Football Selection',
            url: 'https://www.youtube.com/watch?v=BcYoAnRK2No',
            videoId: 'BcYoAnRK2No',
            category: 'Sports & Activities',
            duration: '03:45',
            description: 'Highlights from our annual athletic competitions and football tournament matches.',
            sourceType: 'url',
            isCustom: false
        }
    ];

    // ─── IndexedDB ───────────────────────────────────────────────────────────────
    function openDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_VIDEOS))
                    db.createObjectStore(STORE_VIDEOS, { keyPath: 'id' });
                if (!db.objectStoreNames.contains(STORE_PICTURES))
                    db.createObjectStore(STORE_PICTURES, { keyPath: 'id' });
            };
            req.onsuccess = async () => { await migrateOldDB(req.result); resolve(req.result); };
            req.onerror = () => reject(req.error);
        });
    }

    async function migrateOldDB(newDb) {
        try {
            const old = indexedDB.open(OLD_DB_NAME, 1);
            old.onsuccess = () => {
                const odb = old.result;
                if (odb.objectStoreNames.contains('videos')) {
                    const tx = odb.transaction('videos', 'readonly');
                    tx.objectStore('videos').getAll().onsuccess = (e) => {
                        const rows = e.target.result || [];
                        if (rows.length) {
                            const ntx = newDb.transaction(STORE_VIDEOS, 'readwrite');
                            const st = ntx.objectStore(STORE_VIDEOS);
                            rows.forEach(v => st.put(v));
                        }
                    };
                }
            };
        } catch (e) { /* skip */ }
    }

    function dbWrite(store, obj) {
        return openDB().then(db => new Promise((res, rej) => {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).put(obj);
            tx.oncomplete = res; tx.onerror = () => rej(tx.error);
        }));
    }

    function dbReadAll(store) {
        return openDB().then(db => new Promise((res, rej) => {
            const tx = db.transaction(store, 'readonly');
            const req = tx.objectStore(store).getAll();
            req.onsuccess = () => res(req.result || []);
            req.onerror = () => rej(req.error);
        })).catch(() => []);
    }

    function dbDelete(store, id) {
        return openDB().then(db => new Promise((res, rej) => {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).delete(id);
            tx.oncomplete = res; tx.onerror = () => rej(tx.error);
        }));
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────────
    function parseYouTubeId(url) {
        if (!url) return null;
        const m = url.match(/^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*).*/);
        return (m && m[2].length === 11) ? m[2] : null;
    }

    function fileToDataURL(file) {
        return new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = e => res(e.target.result);
            r.onerror = rej;
            r.readAsDataURL(file);
        });
    }

    function generateThumbnail(file) {
        return new Promise(resolve => {
            const v = document.createElement('video');
            v.preload = 'metadata'; v.muted = true; v.playsInline = true;
            v.src = URL.createObjectURL(file);
            v.onloadeddata = () => { v.currentTime = Math.min(1, v.duration / 2 || 1); };
            v.onseeked = () => {
                try {
                    const c = document.createElement('canvas');
                    c.width = v.videoWidth || 640; c.height = v.videoHeight || 360;
                    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
                    URL.revokeObjectURL(v.src);
                    resolve(c.toDataURL('image/jpeg', 0.85));
                } catch { URL.revokeObjectURL(v.src); resolve('images/sky-texture.png'); }
            };
            v.onerror = () => { URL.revokeObjectURL(v.src); resolve('images/sky-texture.png'); };
        });
    }

    function fmtSecs(s) {
        if (!s || isNaN(s)) return '';
        return `${Math.floor(s / 60).toString().padStart(2, '0')}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
    }

    function fmtBytes(b) {
        if (!b) return '';
        const u = ['B', 'KB', 'MB', 'GB'], i = Math.floor(Math.log(b) / Math.log(1024));
        return `${(b / Math.pow(1024, i)).toFixed(1)} ${u[i]}`;
    }

    function showToast(msg, color = '#4f46e5') {
        const old = document.querySelector('.gallery-toast');
        if (old) old.remove();
        const t = document.createElement('div');
        t.className = 'gallery-toast';
        t.style.background = color;
        t.innerHTML = `<i class="fas fa-check-circle"></i> <span>${msg}</span>`;
        document.body.appendChild(t);
        setTimeout(() => {
            t.style.cssText += 'opacity:0;transform:translateY(20px);transition:all 0.3s ease';
            setTimeout(() => t.remove(), 300);
        }, 3000);
    }

    // ─── Delete Confirm Modal ─────────────────────────────────────────────────────
    let _pendingDeleteId = null, _pendingDeleteType = null;

    function askDelete(id, type) {
        _pendingDeleteId = id; _pendingDeleteType = type;
        const m = document.getElementById('delete-confirm-modal');
        const title = document.getElementById('delete-modal-title');
        const msg = document.getElementById('delete-modal-msg');
        if (title) title.textContent = type === 'video' ? 'Delete Video?' : 'Delete Picture?';
        if (msg) msg.textContent = `Are you sure you want to remove this ${type} from the gallery? This action cannot be undone.`;
        if (m) { m.classList.add('active', 'show'); document.body.style.overflow = 'hidden'; }
    }

    function closeDeleteModal() {
        const m = document.getElementById('delete-confirm-modal');
        if (m) { m.classList.remove('active', 'show'); document.body.style.overflow = ''; }
        _pendingDeleteId = null; _pendingDeleteType = null;
    }

    // ─── Render Video Grid ────────────────────────────────────────────────────────
    async function renderVideoGrid() {
        const grid = document.getElementById('video-gallery-grid');
        if (!grid) return;

        const customVideos = await dbReadAll(STORE_VIDEOS);
        const all = [...DEFAULT_VIDEOS, ...customVideos];
        grid.innerHTML = '';

        if (!all.length) {
            grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:3rem;background:var(--light-bg);border-radius:16px;">
                <i class="fas fa-video-slash" style="font-size:3rem;color:var(--secondary-text-color);margin-bottom:1rem;"></i>
                <h4>No Videos Available</h4>
                <p style="color:var(--secondary-text-color);">Click "Add Video" to add video files or YouTube links!</p>
            </div>`;
            return;
        }

        all.forEach(video => {
            const card = document.createElement('div');
            card.className = 'gallery-item gallery-video-item';
            let thumb = video.thumbnail || (video.videoId ? `https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg` : 'images/sky-texture.png');
            card.innerHTML = `
                <div class="gallery-video-thumb" data-id="${video.id}">
                    <img src="${thumb}" alt="${video.title}" onerror="this.src='images/sky-texture.png'">
                    <div class="play-btn-overlay"><i class="fas fa-play"></i></div>
                    <span class="video-cat-badge">${video.category || 'Video'}</span>
                    ${video.duration ? `<span class="video-duration-badge">${video.duration}</span>` : ''}
                </div>
                <div class="video-item-footer">
                    <h4>${video.title}</h4>
                    <p>${video.description || 'Watch video content in gallery.'}</p>
                    <div class="video-card-actions">
                        <button class="watch-btn" data-id="${video.id}"><i class="fas fa-play-circle"></i> Watch Video</button>
                        ${video.isCustom ? `<button class="delete-video-btn" data-id="${video.id}"><i class="fas fa-trash-alt"></i> Delete</button>` : ''}
                    </div>
                </div>`;
            grid.appendChild(card);
        });

        grid.querySelectorAll('.gallery-video-thumb, .watch-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                e.stopPropagation();
                const v = all.find(v => v.id === btn.getAttribute('data-id'));
                if (v) openPlayerModal(v);
            });
        });
        grid.querySelectorAll('.delete-video-btn').forEach(btn => {
            btn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); askDelete(btn.getAttribute('data-id'), 'video'); });
        });
    }

    // ─── Render Picture Grid ──────────────────────────────────────────────────────
    async function renderPictureGrid() {
        const grid = document.getElementById('picture-gallery-grid');
        if (!grid) return;

        const pics = await dbReadAll(STORE_PICTURES);
        grid.innerHTML = '';

        if (!pics.length) { grid.style.display = 'none'; return; }
        grid.style.display = 'grid';

        pics.forEach(pic => {
            const card = document.createElement('div');
            card.className = 'gallery-item gallery-picture-item custom-picture-item';
            const imgSrc = pic.imageData || pic.url || 'images/sky-texture.png';
            card.innerHTML = `
                <div class="custom-gallery-image" data-id="${pic.id}">
                    <img src="${imgSrc}" alt="${pic.title}" onerror="this.src='images/sky-texture.png'">
                    <div class="picture-overlay"><i class="fas fa-search-plus"></i></div>
                    <span class="picture-cat-badge">${pic.category || 'Photo'}</span>
                </div>
                <div class="picture-item-footer">
                    <h4>${pic.title}</h4>
                    <p>${pic.description || 'Madrasa Photo Gallery'}</p>
                    <div class="picture-card-actions">
                        <button class="view-picture-btn" data-id="${pic.id}"><i class="fas fa-expand"></i> View</button>
                        <button class="delete-picture-btn" data-id="${pic.id}"><i class="fas fa-trash-alt"></i> Delete</button>
                    </div>
                </div>`;
            grid.appendChild(card);
        });

        grid.querySelectorAll('.custom-gallery-image, .view-picture-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                e.stopPropagation();
                const p = pics.find(p => p.id === btn.getAttribute('data-id'));
                if (p) openPictureLightbox({ src: p.imageData || p.url, title: p.title, category: p.category, description: p.description });
            });
        });
        grid.querySelectorAll('.delete-picture-btn').forEach(btn => {
            btn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); askDelete(btn.getAttribute('data-id'), 'picture'); });
        });
    }

    // ─── Static Photo Lightbox ────────────────────────────────────────────────────
    function initStaticPhotosLightbox() {
        document.querySelectorAll('.gallery-category:not(#video-gallery-category) .gallery-item').forEach(item => {
            item.style.cursor = 'pointer';
            item.addEventListener('click', e => {
                if (e.target.closest('button')) return;
                const img = item.querySelector('img');
                if (img) openPictureLightbox({ src: img.src, title: item.querySelector('h4')?.textContent || 'Gallery Photo', category: 'Madrasa Activity', description: item.querySelector('p')?.textContent || '' });
            });
        });
    }

    // ─── Source Toggle Helper ─────────────────────────────────────────────────────
    function initSourceToggle(fileBtnId, urlBtnId, fileContainerId, urlContainerId) {
        const fileBtn = document.getElementById(fileBtnId);
        const urlBtn = document.getElementById(urlBtnId);
        const fileCon = document.getElementById(fileContainerId);
        const urlCon = document.getElementById(urlContainerId);
        let mode = 'file';

        if (fileBtn && urlBtn) {
            fileBtn.addEventListener('click', () => {
                mode = 'file';
                fileBtn.classList.add('active'); urlBtn.classList.remove('active');
                if (fileCon) fileCon.style.display = 'block';
                if (urlCon) urlCon.style.display = 'none';
            });
            urlBtn.addEventListener('click', () => {
                mode = 'url';
                urlBtn.classList.add('active'); fileBtn.classList.remove('active');
                if (urlCon) urlCon.style.display = 'block';
                if (fileCon) fileCon.style.display = 'none';
            });
        }

        return { getMode: () => mode };
    }

    // ─── Init Events ──────────────────────────────────────────────────────────────
    function initEvents() {
        const addVideoModal    = document.getElementById('add-video-modal');
        const addPictureModal  = document.getElementById('add-picture-modal');
        const playerModal      = document.getElementById('video-player-modal');
        const lightboxModal    = document.getElementById('picture-lightbox-modal');
        const deleteModal      = document.getElementById('delete-confirm-modal');

        // ── Video modal source toggle
        const vidSource = initSourceToggle('vid-mode-file-btn', 'vid-mode-url-btn', 'vid-file-container', 'vid-url-container');

        // ── Video file change
        const videoFileInput = document.getElementById('video-file');
        if (videoFileInput) {
            videoFileInput.addEventListener('change', async e => {
                const file = e.target.files[0];
                const badge = document.getElementById('vid-file-selected-info');
                const nameEl = document.getElementById('vid-file-name-display');
                const sizeEl = document.getElementById('vid-file-size-display');
                const titleInput = document.getElementById('video-title');
                const durInput = document.getElementById('video-duration');
                if (file) {
                    if (nameEl) nameEl.textContent = file.name;
                    if (sizeEl) sizeEl.textContent = fmtBytes(file.size);
                    if (badge) badge.style.display = 'flex';
                    if (titleInput && !titleInput.value.trim()) {
                        const n = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
                        titleInput.value = n.charAt(0).toUpperCase() + n.slice(1);
                    }
                    const tmp = document.createElement('video');
                    tmp.preload = 'metadata';
                    tmp.src = URL.createObjectURL(file);
                    tmp.onloadedmetadata = () => {
                        if (durInput && !durInput.value) durInput.value = fmtSecs(tmp.duration);
                        URL.revokeObjectURL(tmp.src);
                    };
                } else {
                    if (badge) badge.style.display = 'none';
                }
            });
        }

        // ── Picture modal source toggle
        const picSource = initSourceToggle('pic-mode-file-btn', 'pic-mode-url-btn', 'pic-file-container', 'pic-url-container');

        // ── Picture file change with preview
        const pictureFileInput = document.getElementById('picture-file');
        if (pictureFileInput) {
            pictureFileInput.addEventListener('change', async e => {
                const file = e.target.files[0];
                const badge = document.getElementById('pic-file-selected-info');
                const nameEl = document.getElementById('pic-file-name-display');
                const sizeEl = document.getElementById('pic-file-size-display');
                const titleInput = document.getElementById('picture-title');
                const preview = document.getElementById('pic-image-preview-container');
                const previewImg = document.getElementById('pic-image-preview-element');
                if (file) {
                    if (nameEl) nameEl.textContent = file.name;
                    if (sizeEl) sizeEl.textContent = fmtBytes(file.size);
                    if (badge) badge.style.display = 'flex';
                    if (titleInput && !titleInput.value.trim()) {
                        const n = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
                        titleInput.value = n.charAt(0).toUpperCase() + n.slice(1);
                    }
                    try {
                        const dataUrl = await fileToDataURL(file);
                        if (previewImg && preview) { previewImg.src = dataUrl; preview.style.display = 'block'; }
                    } catch (err) { console.error('Preview error:', err); }
                } else {
                    if (badge) badge.style.display = 'none';
                    if (preview) preview.style.display = 'none';
                }
            });
        }

        // ── Open Add Video modal
        document.body.addEventListener('click', e => {
            const btn = e.target.closest('.open-media-modal-btn, #open-add-video-btn, .open-video-modal-btn');
            if (!btn) return;
            e.preventDefault();
            const type = btn.getAttribute('data-media-type') || btn.getAttribute('data-type') || 'video';
            if (type === 'picture') {
                openPictureModal();
            } else {
                openVideoModal();
            }
        });

        // ── Close Video modal
        document.getElementById('close-add-video-modal')?.addEventListener('click', closeVideoModal);
        document.getElementById('cancel-add-video')?.addEventListener('click', closeVideoModal);

        // ── Close Picture modal
        document.getElementById('close-add-picture-modal')?.addEventListener('click', closePictureModal);
        document.getElementById('cancel-add-picture')?.addEventListener('click', closePictureModal);

        // ── Close Player modal
        document.getElementById('close-video-player-modal')?.addEventListener('click', closePlayerModal);

        // ── Close Lightbox
        document.getElementById('close-picture-lightbox')?.addEventListener('click', closePictureLightbox);

        // ── Backdrop clicks
        window.addEventListener('click', e => {
            if (e.target === addVideoModal)   closeVideoModal();
            if (e.target === addPictureModal) closePictureModal();
            if (e.target === playerModal)     closePlayerModal();
            if (e.target === lightboxModal)   closePictureLightbox();
            if (e.target === deleteModal)     closeDeleteModal();
        });

        // ── Escape key
        document.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            closeVideoModal(); closePictureModal(); closePlayerModal(); closePictureLightbox(); closeDeleteModal();
        });

        // ── Video form submit
        document.getElementById('add-video-form')?.addEventListener('submit', async e => {
            e.preventDefault();
            const title    = document.getElementById('video-title').value.trim();
            const category = document.getElementById('video-category').value;
            const duration = document.getElementById('video-duration').value.trim();
            const desc     = document.getElementById('video-description').value.trim();
            if (!title) { alert('Please enter a title.'); return; }

            const mode = vidSource.getMode();
            let newVideo = { id: 'vid-custom-' + Date.now(), title, category: category || 'General', duration, description: desc || 'Selected video in Gallery.', isCustom: true };

            if (mode === 'file') {
                const file = videoFileInput?.files[0];
                if (!file) { alert('Please select a video file.'); return; }
                newVideo.sourceType = 'file';
                newVideo.fileName = file.name;
                newVideo.fileBlob = file;
                newVideo.thumbnail = await generateThumbnail(file);
                newVideo.url = null;
            } else {
                const url = document.getElementById('video-url').value.trim();
                if (!url) { alert('Please enter a video URL.'); return; }
                newVideo.sourceType = 'url';
                newVideo.url = url;
                newVideo.videoId = parseYouTubeId(url);
            }

            await dbWrite(STORE_VIDEOS, newVideo);
            await renderVideoGrid();
            showToast('Video added to gallery successfully!');
            document.getElementById('add-video-form').reset();
            document.getElementById('vid-file-selected-info').style.display = 'none';
            closeVideoModal();
        });

        // ── Picture form submit
        document.getElementById('add-picture-form')?.addEventListener('submit', async e => {
            e.preventDefault();
            const title    = document.getElementById('picture-title').value.trim();
            const category = document.getElementById('picture-category').value;
            const desc     = document.getElementById('picture-description').value.trim();
            if (!title) { alert('Please enter a title.'); return; }

            const mode = picSource.getMode();
            let newPic = { id: 'pic-custom-' + Date.now(), title, category: category || 'Photos', description: desc || 'Selected picture in Gallery.', dateAdded: Date.now(), isCustom: true };

            if (mode === 'file') {
                const file = pictureFileInput?.files[0];
                if (!file) { alert('Please select an image file.'); return; }
                newPic.sourceType = 'file';
                newPic.fileName = file.name;
                newPic.imageData = await fileToDataURL(file);
            } else {
                const url = document.getElementById('picture-url').value.trim();
                if (!url) { alert('Please enter an image URL.'); return; }
                newPic.sourceType = 'url';
                newPic.url = url;
                newPic.imageData = url;
            }

            await dbWrite(STORE_PICTURES, newPic);
            await renderPictureGrid();
            showToast('Picture added to gallery successfully!', '#059669');
            document.getElementById('add-picture-form').reset();
            document.getElementById('pic-file-selected-info').style.display = 'none';
            document.getElementById('pic-image-preview-container').style.display = 'none';
            closePictureModal();
        });

        // ── Delete confirm button
        document.getElementById('cancel-delete-btn')?.addEventListener('click', closeDeleteModal);
        document.getElementById('confirm-delete-btn')?.addEventListener('click', async () => {
            const id = _pendingDeleteId, type = _pendingDeleteType;
            closeDeleteModal();
            if (!id) return;
            if (type === 'video') {
                await dbDelete(STORE_VIDEOS, id);
                await renderVideoGrid();
                showToast('Video removed successfully');
            } else if (type === 'picture') {
                await dbDelete(STORE_PICTURES, id);
                await renderPictureGrid();
                showToast('Picture removed successfully', '#059669');
            }
        });
    }

    // ─── Modal Open / Close ───────────────────────────────────────────────────────
    function openVideoModal() {
        const m = document.getElementById('add-video-modal');
        if (m) { m.classList.add('active', 'show'); document.body.style.overflow = 'hidden'; }
    }
    function closeVideoModal() {
        const m = document.getElementById('add-video-modal');
        if (m) { m.classList.remove('active', 'show'); document.body.style.overflow = ''; }
    }
    function openPictureModal() {
        const m = document.getElementById('add-picture-modal');
        if (m) { m.classList.add('active', 'show'); document.body.style.overflow = 'hidden'; }
    }
    function closePictureModal() {
        const m = document.getElementById('add-picture-modal');
        if (m) { m.classList.remove('active', 'show'); document.body.style.overflow = ''; }
    }

    let activeObjectUrls = {};

    function openPlayerModal(video) {
        const modal    = document.getElementById('video-player-modal');
        const iframe   = document.getElementById('video-player-iframe');
        const html5    = document.getElementById('video-player-html5');
        const titleEl  = document.getElementById('player-modal-title');
        const descEl   = document.getElementById('player-modal-desc');
        if (!modal) return;

        if (titleEl) titleEl.innerHTML = `<i class="fas fa-play-circle"></i> ${video.title}`;
        if (descEl) descEl.textContent = video.description || '';

    if (video.sourceType === 'file' && video.fileBlob) {
        if (iframe) {
        iframe.style.display = 'none';
        iframe.src = '';
    }

    if (html5) {
        html5.style.display = 'block';

        // Create a fresh URL from the stored video file
        const objectUrl = URL.createObjectURL(video.fileBlob);

        activeObjectUrls[video.id] = objectUrl;

        html5.src = objectUrl;
        html5.load();

        html5.play().catch((error) => {
            console.log('Autoplay prevented:', error);
        });
    }
} else {
            const ytId = video.videoId || parseYouTubeId(video.url);
            if (ytId) {
                if (iframe) { iframe.style.display = 'block'; iframe.src = `https://www.youtube.com/embed/${ytId}?autoplay=1`; }
                if (html5) { html5.style.display = 'none'; html5.pause(); }
            } else {
                // Fallback for direct video URLs
                if (iframe) { iframe.style.display = 'none'; iframe.src = ''; }
                if (html5) { html5.style.display = 'block'; html5.src = video.url; html5.play().catch(() => {}); }
            }
        }
        modal.classList.add('active', 'show');
        document.body.style.overflow = 'hidden';
    }

    function closePlayerModal() {
        const modal = document.getElementById('video-player-modal');
        const iframe = document.getElementById('video-player-iframe');
        const html5  = document.getElementById('video-player-html5');
        if (iframe) iframe.src = '';
        if (html5)  { html5.pause(); html5.src = ''; }
        // Revoke any active object URLs to free memory
        Object.values(activeObjectUrls).forEach(url => URL.revokeObjectURL(url));
        activeObjectUrls = {};
        if (modal)  { modal.classList.remove('active', 'show'); document.body.style.overflow = ''; }
    }

    function openPictureLightbox(data) {
        const modal    = document.getElementById('picture-lightbox-modal');
        const img      = document.getElementById('lightbox-img');
        const titleEl  = document.getElementById('lightbox-title');
        const catEl    = document.getElementById('lightbox-category');
        const descEl   = document.getElementById('lightbox-desc');
        if (!modal) return;
        if (img) img.src = data.src;
        if (titleEl) titleEl.textContent = data.title || 'Gallery Picture';
        if (catEl) catEl.textContent = data.category || 'Photo';
        if (descEl) descEl.textContent = data.description || '';
        modal.classList.add('active', 'show');
        document.body.style.overflow = 'hidden';
    }

    function closePictureLightbox() {
        const modal = document.getElementById('picture-lightbox-modal');
        const img   = document.getElementById('lightbox-img');
        if (modal) { modal.classList.remove('active', 'show'); document.body.style.overflow = ''; }
        if (img) img.src = '';
    }

    // ─── Boot ─────────────────────────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', () => {
        renderVideoGrid();
        renderPictureGrid();
        initStaticPhotosLightbox();
        initEvents();
    });
})();
