const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const imageInput = document.getElementById('imageInput');
const pieceSelect = document.getElementById('pieceSelect');
const customInput = document.getElementById('customCount');
const scrambleBtn = document.getElementById('scrambleBtn');
const edgeBtn = document.getElementById('edgeBtn');
const refBtn = document.getElementById('refBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resumeBtn = document.getElementById('resumeBtn');
const pauseOverlay = document.getElementById('pauseOverlay');
const emptyState = document.getElementById('emptyState');
const refPanel = document.getElementById('refPanel');
const refImg = document.getElementById('refImg');
const timerBox = document.getElementById('timerBox');
const progressText = document.getElementById('progressText');

let img = null;
let pieces = [];
let cols = 8;
let rows = 6;
let pieceW = 0;
let pieceH = 0;
let boardX = 0;
let boardY = 0;
let boardW = 0;
let boardH = 0;

let draggingGroup = null;
let lastPointerX = 0;
let lastPointerY = 0;

let edgesOnly = false;
let showRef = false;
let isPaused = false;
let isSolved = false;
let secondsElapsed = 0;
let timerInterval = null;

function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    draw();
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

pieceSelect.addEventListener('change', () => {
    if (pieceSelect.value === 'custom') {
        customInput.hidden = false;
        customInput.focus();
    } else {
        customInput.hidden = true;
        if (img) initPuzzle();
    }
});

customInput.addEventListener('change', () => {
    if (img) initPuzzle();
});

imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        const loaded = new Image();
        loaded.onload = () => {
            img = loaded;
            refImg.src = ev.target.result;
            emptyState.style.display = 'none';
            initPuzzle();
        };
        loaded.src = ev.target.result;
    };
    reader.readAsDataURL(file);
});

scrambleBtn.addEventListener('click', () => {
    if (img) initPuzzle();
});

edgeBtn.addEventListener('click', () => {
    edgesOnly = !edgesOnly;
    edgeBtn.classList.toggle('active', edgesOnly);
    draw();
});

refBtn.addEventListener('click', () => {
    showRef = !showRef;
    refBtn.classList.toggle('active', showRef);
    refPanel.hidden = !showRef;
});

pauseBtn.addEventListener('click', togglePause);
resumeBtn.addEventListener('click', togglePause);

function togglePause() {
    if (!img || isSolved) return;
    isPaused = !isPaused;
    pauseOverlay.style.display = isPaused ? 'flex' : 'none';
    pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
}

function getTargetCount() {
    if (pieceSelect.value === 'custom') {
        return Math.max(4, Math.min(1000, parseInt(customInput.value) || 48));
    }
    return parseInt(pieceSelect.value);
}

function initPuzzle() {
    isPaused = false;
    isSolved = false;
    pauseOverlay.style.display = 'none';
    pauseBtn.textContent = 'Pause';

    const target = getTargetCount();
    const aspect = img.width / img.height;

    const maxW = canvas.width * 0.62;
    const maxH = canvas.height * 0.70;
    if (maxW / maxH > aspect) {
        boardH = maxH;
        boardW = boardH * aspect;
    } else {
        boardW = maxW;
        boardH = boardW / aspect;
    }

    boardX = (canvas.width - boardW) / 2;
    boardY = (canvas.height - boardH) / 2;

    rows = Math.max(2, Math.round(Math.sqrt(target / aspect)));
    cols = Math.max(2, Math.round(target / rows));
    pieceW = boardW / cols;
    pieceH = boardH / rows;

    const hTabs = Array.from({ length: rows + 1 }, () => Array(cols).fill(0));
    const vTabs = Array.from({ length: rows }, () => Array(cols + 1).fill(0));

    for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            hTabs[r][c] = Math.random() > 0.5 ? 1 : -1;
        }
    }
    for (let r = 0; r < rows; r++) {
        for (let c = 1; c < cols; c++) {
            vTabs[r][c] = Math.random() > 0.5 ? 1 : -1;
        }
    }

    pieces = [];
    let idCounter = 0;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const isEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
            const targetX = boardX + c * pieceW;
            const targetY = boardY + r * pieceH;

            let startX, startY;
            if (Math.random() > 0.5) {
                startX = Math.random() > 0.5
                    ? Math.random() * Math.max(20, boardX - pieceW - 10)
                    : boardX + boardW + 10 + Math.random() * Math.max(20, canvas.width - (boardX + boardW) - pieceW - 20);
                startY = 10 + Math.random() * (canvas.height - pieceH - 20);
            } else {
                startX = 10 + Math.random() * (canvas.width - pieceW - 20);
                startY = Math.random() > 0.5
                    ? Math.random() * Math.max(15, boardY - pieceH - 10)
                    : boardY + boardH + 10 + Math.random() * Math.max(15, canvas.height - (boardY + boardH) - pieceH - 20);
            }

            pieces.push({
                id: idCounter,
                group: idCounter,
                r, c,
                isEdge,
                top: -hTabs[r][c],
                bottom: hTabs[r + 1][c],
                left: -vTabs[r][c],
                right: vTabs[r][c + 1],
                targetX,
                targetY,
                x: Math.max(10, Math.min(canvas.width - pieceW - 10, startX)),
                y: Math.max(10, Math.min(canvas.height - pieceH - 10, startY)),
                locked: false
            });
            idCounter++;
        }
    }

    pieces.sort(() => Math.random() - 0.5);

    resetTimer();
    updateProgress();
    draw();
}

function buildPiecePath(ctx, p, x, y, w, h) {
    const tabSize = Math.min(w, h) * 0.22;
    ctx.beginPath();
    ctx.moveTo(x, y);

    if (p.top === 0) {
        ctx.lineTo(x + w, y);
    } else {
        const dir = p.top;
        ctx.lineTo(x + w * 0.35, y);
        ctx.bezierCurveTo(x + w * 0.35, y - dir * tabSize, x + w * 0.65, y - dir * tabSize, x + w * 0.65, y);
        ctx.lineTo(x + w, y);
    }

    if (p.right === 0) {
        ctx.lineTo(x + w, y + h);
    } else {
        const dir = p.right;
        ctx.lineTo(x + w, y + h * 0.35);
        ctx.bezierCurveTo(x + w + dir * tabSize, y + h * 0.35, x + w + dir * tabSize, y + h * 0.65, x + w, y + h * 0.65);
        ctx.lineTo(x + w, y + h);
    }

    if (p.bottom === 0) {
        ctx.lineTo(x, y + h);
    } else {
        const dir = p.bottom;
        ctx.lineTo(x + w * 0.65, y + h);
        ctx.bezierCurveTo(x + w * 0.65, y + h + dir * tabSize, x + w * 0.35, y + h + dir * tabSize, x + w * 0.35, y + h);
        ctx.lineTo(x, y + h);
    }

    if (p.left === 0) {
        ctx.closePath();
    } else {
        const dir = p.left;
        ctx.lineTo(x, y + h * 0.65);
        ctx.bezierCurveTo(x - dir * tabSize, y + h * 0.65, x - dir * tabSize, y + h * 0.35, x, y + h * 0.35);
        ctx.closePath();
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!img) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(boardX, boardY, boardW, boardH);
    ctx.strokeRect(boardX, boardY, boardW, boardH);
    ctx.restore();

    const scaleX = img.width / boardW;
    const scaleY = img.height / boardH;
    const pad = Math.min(pieceW, pieceH) * 0.3;

    const ordered = [
        ...pieces.filter(p => p.locked),
        ...pieces.filter(p => !p.locked)
    ];

    for (const p of ordered) {
        if (edgesOnly && !p.isEdge && !p.locked) continue;

        ctx.save();
        buildPiecePath(ctx, p, p.x, p.y, pieceW, pieceH);
        ctx.clip();

        const sx = (p.c * pieceW - pad) * scaleX;
        const sy = (p.r * pieceH - pad) * scaleY;
        const sw = (pieceW + pad * 2) * scaleX;
        const sh = (pieceH + pad * 2) * scaleY;

        ctx.drawImage(img, sx, sy, sw, sh, p.x - pad, p.y - pad, pieceW + pad * 2, pieceH + pad * 2);
        ctx.restore();

        ctx.save();
        buildPiecePath(ctx, p, p.x, p.y, pieceW, pieceH);
        ctx.strokeStyle = p.locked ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = p.locked ? 0.8 : 1.3;
        ctx.stroke();
        ctx.restore();
    }
}

function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
}

function onPointerDown(e) {
    if (!img || isPaused || isSolved) return;
    const pos = getPointerPos(e);

    for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        if (p.locked) continue;
        if (edgesOnly && !p.isEdge) continue;

        if (pos.x >= p.x && pos.x <= p.x + pieceW && pos.y >= p.y && pos.y <= p.y + pieceH) {
            draggingGroup = p.group;
            lastPointerX = pos.x;
            lastPointerY = pos.y;

            // Bring entire connected cluster to top layer
            const groupMembers = pieces.filter(item => item.group === draggingGroup);
            const others = pieces.filter(item => item.group !== draggingGroup);
            pieces = [...others, ...groupMembers];

            draw();
            break;
        }
    }
}

function onPointerMove(e) {
    if (draggingGroup === null) return;
    e.preventDefault();
    const pos = getPointerPos(e);
    const dx = pos.x - lastPointerX;
    const dy = pos.y - lastPointerY;

    for (const p of pieces) {
        if (p.group === draggingGroup) {
            p.x += dx;
            p.y += dy;
        }
    }

    lastPointerX = pos.x;
    lastPointerY = pos.y;
    draw();
}

function onPointerUp() {
    if (draggingGroup === null) return;

    const snapThreshold = Math.max(18, Math.min(pieceW, pieceH) * 0.35);
    let activeMembers = pieces.filter(p => p.group === draggingGroup);

    // 1. Check if any piece in this dragged cluster matches a neighboring piece anywhere on the table
    let merged = true;
    while (merged) {
        merged = false;
        activeMembers = pieces.filter(p => p.group === draggingGroup);

        for (const p of activeMembers) {
            for (const other of pieces) {
                if (other.group === draggingGroup) continue;
                if (edgesOnly && !other.isEdge && !other.locked) continue;
                const isNeighbor = Math.abs(p.r - other.r) + Math.abs(p.c - other.c) === 1;
                if (!isNeighbor) continue;
                // Expected offset between p and other
                const expectedDx = (other.c - p.c) * pieceW;
                const expectedDy = (other.r - p.r) * pieceH;
                const actualDx = other.x - p.x;
                const actualDy = other.y - p.y;
                if (Math.hypot(actualDx - expectedDx, actualDy - expectedDy) <= snapThreshold) {
                    const shiftX = (other.x - expectedDx) - p.x;
                    const shiftY = (other.y - expectedDy) - p.y;
                    const targetGroup = other.group;
                    const shouldLock = other.locked;
                    for (const member of activeMembers) {
                        member.x += shiftX;
                        member.y += shiftY;
                        member.group = targetGroup;
                        if (shouldLock) member.locked = true;
                    }
                    draggingGroup = targetGroup;
                    merged = true;
                    break;
                }
            }
            if (merged) break;
        }
    }
    // 2. Check if the cluster is close to its true spot on the main board
    activeMembers = pieces.filter(p => p.group === draggingGroup);
    const lead = activeMembers[0];
    if (lead && !lead.locked) {
        const boardDist = Math.hypot(lead.x - lead.targetX, lead.y - lead.targetY);
        if (boardDist <= snapThreshold) {
            const snapDx = lead.targetX - lead.x;
            const snapDy = lead.targetY - lead.y;
            for (const member of activeMembers) {
                member.x += snapDx;
                member.y += snapDy;
                member.locked = true;
            }
        }
    }
    draggingGroup = null;
    updateProgress();
    draw();
}
canvas.addEventListener('mousedown', onPointerDown);
window.addEventListener('mousemove', onPointerMove);
window.addEventListener('mouseup', onPointerUp);
canvas.addEventListener('touchstart', onPointerDown, { passive: false });
window.addEventListener('touchmove', onPointerMove, { passive: false });
window.addEventListener('touchend', onPointerUp);
function updateProgress() {
    const lockedCount = pieces.filter(p => p.locked).length;
    const pct = Math.round((lockedCount / pieces.length) * 100);
    progressText.textContent = pct + '%';
    if (lockedCount === pieces.length && pieces.length > 0) {
        isSolved = true;
        clearInterval(timerInterval);
        progressText.textContent = '100% 🎉';
    }
}
function resetTimer() {
    clearInterval(timerInterval);
    secondsElapsed = 0;
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        if (!isPaused && !isSolved) {
            secondsElapsed++;
            updateTimerDisplay();
        }
    }, 1000);
}
function updateTimerDisplay() {
    const mins = String(Math.floor(secondsElapsed / 60)).padStart(2, '0');
    const secs = String(secondsElapsed % 60).padStart(2, '0');
    timerBox.textContent = mins + ':' + secs;
}