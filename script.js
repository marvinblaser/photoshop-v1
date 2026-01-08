// --- DOM Elements ---
const fileInput = document.getElementById('file-input');
const previewImg = document.getElementById('preview');
const imageWrapper = document.getElementById('image-wrapper');
const textLayer = document.getElementById('text-layer');
const emptyState = document.getElementById('empty-state');
const modal = document.getElementById('text-modal');
const modalInput = document.getElementById('modal-text-input');
const modalSize = document.getElementById('modal-text-size');

// --- State ---
let cropper = null;
let currentEditingId = null;
let historyStack = []; // Pile d'historique : { type: 'text'|'image', data: ... }
let currentStyle = { bg: '#000000', color: '#ffffff', size: 24 };

// --- 1. Importation ---
fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (evt) => {
            loadImage(evt.target.result);
        };
        reader.readAsDataURL(file);
    }
});

function loadImage(src) {
    previewImg.src = src;
    previewImg.onload = () => {
        emptyState.style.display = 'none';
        imageWrapper.style.display = 'block';
        resetWorkspace(src);
    }
}

function resetWorkspace(initialSrc) {
    textLayer.innerHTML = '';
    // On initialise l'historique avec l'image de base
    historyStack = [{ type: 'image', data: initialSrc }];
    
    if (cropper) { cropper.destroy(); cropper = null; }
    
    // Reset bouton crop
    const btn = document.getElementById('btn-crop');
    btn.className = 'tool-btn';
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"></path><path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"></path></svg><span>Rogner</span>`;
}

// --- 2. Système d'Historique (Undo) ---
function pushToHistory(type, data) {
    historyStack.push({ type: type, data: data });
}

function undo() {
    // Si on est en mode "Validation Crop", on annule juste le mode crop
    if (cropper) {
        cropper.destroy();
        cropper = null;
        resetCropButtonUI();
        document.getElementById('btn-text').disabled = false;
        document.getElementById('btn-text').style.opacity = "1";
        return;
    }

    // On ne peut pas annuler l'image originale (index 0)
    if (historyStack.length <= 1) return;

    // 1. On retire la dernière action de la pile
    const lastAction = historyStack.pop();

    if (lastAction.type === 'text') {
        // Si c'était un texte, on le supprime du DOM
        const el = document.getElementById(lastAction.data);
        if (el) el.remove();
    } 
    else if (lastAction.type === 'image') {
        // Si c'était une image (crop), on doit retrouver l'image PRÉCÉDENTE
        // On parcourt la pile à l'envers pour trouver la dernière entrée de type 'image'
        const previousImage = historyStack.slice().reverse().find(item => item.type === 'image');
        
        if (previousImage) {
            previewImg.src = previousImage.data;
        }
    }
}

// --- 3. Rognage (Crop) ---
function toggleCrop() {
    if (!previewImg.src) return;
    const btn = document.getElementById('btn-crop');

    if (cropper) {
        // --- ACTION : VALIDER ---
        const canvas = cropper.getCroppedCanvas();
        const newSrc = canvas.toDataURL();
        
        cropper.destroy();
        cropper = null;
        
        // Mise à jour de l'image + Ajout Historique
        previewImg.src = newSrc;
        pushToHistory('image', newSrc);

        resetCropButtonUI();
        
        // Réactiver bouton texte
        document.getElementById('btn-text').disabled = false;
        document.getElementById('btn-text').style.opacity = "1";

    } else {
        // --- ACTION : ACTIVER CROPPER ---
        cropper = new Cropper(previewImg, {
            viewMode: 1,
            dragMode: 'move',
            autoCropArea: 0.8,
            background: false
        });

        // UI : Bouton Valider Vert
        btn.className = 'tool-btn confirm-action';
        btn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span>Valider</span>
        `;
        
        // Désactiver bouton texte
        document.getElementById('btn-text').disabled = true;
        document.getElementById('btn-text').style.opacity = "0.3";
    }
}

function resetCropButtonUI() {
    const btn = document.getElementById('btn-crop');
    btn.className = 'tool-btn';
    btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"></path>
            <path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"></path>
        </svg>
        <span>Rogner</span>
    `;
}

// --- 4. Gestion du Texte ---
function promptNewText() {
    if(!previewImg.src || cropper) return;
    currentEditingId = null;
    modalInput.value = "";
    updateModalPreview();
    openModal();
}

function openModal() { modal.style.display = 'flex'; modalInput.focus(); }
function closeModal() { modal.style.display = 'none'; }

function setStyle(bg, fg) {
    currentStyle.bg = bg;
    currentStyle.color = fg;
    updateModalPreview();
}

modalSize.addEventListener('input', (e) => {
    currentStyle.size = e.target.value;
    updateModalPreview();
});

function updateModalPreview() {
    modalInput.style.backgroundColor = currentStyle.bg;
    modalInput.style.color = currentStyle.color;
    modalInput.style.fontSize = Math.max(14, currentStyle.size / 2) + 'px'; 
}

function saveTextFromModal() {
    const text = modalInput.value.trim();
    if (!text) { closeModal(); return; }

    if (currentEditingId) {
        const el = document.getElementById(currentEditingId);
        updateElementStyle(el, text);
    } else {
        createLabel(text);
    }
    closeModal();
}

function updateElementStyle(el, text) {
    el.innerText = text;
    el.style.backgroundColor = currentStyle.bg;
    el.style.color = currentStyle.color;
    el.style.fontSize = currentStyle.size + 'px';
}

function createLabel(text) {
    const div = document.createElement('div');
    const id = 'txt-' + Date.now();
    div.id = id;
    div.className = 'text-label';
    div.style.left = '50%';
    div.style.top = '50%';
    
    updateElementStyle(div, text);
    addDragLogic(div);
    
    div.addEventListener('dblclick', () => editLabel(id, div));
    let pressTimer;
    div.addEventListener('touchstart', () => {
        pressTimer = setTimeout(() => editLabel(id, div), 600);
    }, {passive:true});
    div.addEventListener('touchend', () => clearTimeout(pressTimer));

    textLayer.appendChild(div);
    pushToHistory('text', id);
}

function editLabel(id, el) {
    currentEditingId = id;
    modalInput.value = el.innerText;
    currentStyle.bg = el.style.backgroundColor;
    currentStyle.color = el.style.color;
    currentStyle.size = parseInt(el.style.fontSize);
    modalSize.value = currentStyle.size;
    updateModalPreview();
    openModal();
}

function deleteCurrentText() {
    if (currentEditingId) {
        const el = document.getElementById(currentEditingId);
        if(el) el.remove();
        // On ne gère pas le retrait complexe de l'historique ici pour garder simple
    }
    closeModal();
}

// --- 5. Drag & Drop Logic ---
function addDragLogic(el) {
    let isDragging = false;
    let startX, startY, startLeft, startTop;

    const start = (e) => {
        if(cropper) return;
        isDragging = true;
        const pt = e.touches ? e.touches[0] : e;
        startX = pt.clientX;
        startY = pt.clientY;
        startLeft = el.offsetLeft;
        startTop = el.offsetTop;
        el.style.cursor = 'grabbing';
    };

    const move = (e) => {
        if (!isDragging) return;
        e.preventDefault();
        const pt = e.touches ? e.touches[0] : e;
        const dx = pt.clientX - startX;
        const dy = pt.clientY - startY;
        el.style.left = (startLeft + dx) + 'px';
        el.style.top = (startTop + dy) + 'px';
    };

    const end = () => { isDragging = false; el.style.cursor = 'move'; };

    el.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);

    el.addEventListener('touchstart', start, {passive: false});
    window.addEventListener('touchmove', move, {passive: false});
    window.addEventListener('touchend', end);
}

// --- 6. Export ---
function downloadImage() {
    if (!previewImg.src) return;
    if (cropper) toggleCrop();

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    const natW = previewImg.naturalWidth;
    const natH = previewImg.naturalHeight;
    canvas.width = natW;
    canvas.height = natH;

    ctx.drawImage(previewImg, 0, 0, natW, natH);

    const rect = previewImg.getBoundingClientRect();
    const scaleX = natW / rect.width;
    const scaleY = natH / rect.height;

    const labels = document.querySelectorAll('.text-label');
    labels.forEach(lbl => {
        const style = window.getComputedStyle(lbl);
        const lblRect = lbl.getBoundingClientRect();

        const x = (lblRect.left - rect.left) * scaleX;
        const y = (lblRect.top - rect.top) * scaleY;
        const w = lblRect.width * scaleX;
        const h = lblRect.height * scaleY;

        ctx.fillStyle = style.backgroundColor;
        roundRect(ctx, x, y, w, h, 6 * scaleX);
        ctx.fill();

        ctx.fillStyle = style.color;
        const fontSize = parseFloat(style.fontSize) * scaleX;
        ctx.font = `600 ${fontSize}px Inter, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        
        ctx.fillText(lbl.innerText, x + (w/2), y + (h/2) + (fontSize*0.05));
    });

    const link = document.createElement('a');
    link.download = `report-${Date.now()}.jpg`;
    link.href = canvas.toDataURL('image/jpeg', 0.9);
    link.click();
}

function roundRect(ctx, x, y, w, h, r) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}