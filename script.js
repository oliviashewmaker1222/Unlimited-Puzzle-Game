const board = document.getElementById('board');
const imageInput = document.getElementById('imageInput');
const pieceSelect = document.getElementById('pieceSelect');
const customInput = document.getElementById('customCount');
const statusText = document.getElementById('status');
const timerBox = document.getElementById('timerBox');
const pauseOverlay = document.getElementById('pauseOverlay');
const pauseBtn = document.getElementById('pauseBtn');
const edgeBtn = document.getElementById('edgeBtn');
const refBtn = document.getElementById('refBtn');
const refPanel = document.getElementById('refPanel');
const refImg = document.getElementById('refImg');

let gridSize = 10;
let currentImage = '';
let tiles = [];
let selectedTile = null;

// Feature states
let edgesOnly = false;
let showRef = false;
let isPaused = false;
let isSolved = false;

// Timer variables
let secondsElapsed = 0;
let timerInterval = null;

// Handle piece dropdown & custom input
pieceSelect.addEventListener('change', () => {
    if (pieceSelect.value === 'custom') {
        customInput.style.display = 'inline-block';
        customInput.focus();
    } else {
        customInput.style.display = 'none';
        if (currentImage) startNewGame();
    }
});

customInput.addEventListener('change', () => {
    if (currentImage) startNewGame();
});

// Load uploaded image and auto-scramble
imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        currentImage = event.target.result;
        refImg.src = currentImage;
        startNewGame();
    };
    reader.readAsDataURL(file);
});

function getGridDimension() {
    let targetPieces = 100;
    if (pieceSelect.value === 'custom') {
        targetPieces = Math.max(4, Math.min(2500, parseInt(customInput.value) || 100));
    } else {
        targetPieces = parseInt(pieceSelect.value);
    }
    return Math.round(Math.sqrt(targetPieces));
}

function startNewGame() {
    if (!currentImage) return;

    gridSize = getGridDimension();
    const actualPieces = gridSize * gridSize;

    isPaused = false;
    isSolved = false;
    selectedTile = null;
    pauseOverlay.style.display = 'none';
    pauseBtn.textContent = 'Pause';
    statusText.textContent = `Playing ${actualPieces} pieces (${gridSize}x${gridSize}). Click two pieces to swap!`;

    board.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;
    board.style.gridTemplateRows = `repeat(${gridSize}, 1fr)`;

    tiles = Array.from({ length: actualPieces }, (_, i) => i);
    for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }

    resetTimer();
    renderBoard();
}

function renderBoard() {
    const fragment = document.createDocumentFragment();
    const boardPixels = 600;
    const tileSize = boardPixels / gridSize;

    tiles.forEach((correctIndex, currentIndex) => {
        const tile = document.createElement('div');
        tile.className = 'tile';
        tile.style.backgroundImage = `url(${currentImage})`;

        const correctRow = Math.floor(correctIndex / gridSize);
        const correctCol = correctIndex % gridSize;
        tile.style.backgroundPosition = `-${correctCol * tileSize}px -${correctRow * tileSize}px`;

        if (selectedTile === currentIndex) {
            tile.classList.add('selected');
        }

        if (edgesOnly) {
            const isEdge = correctRow === 0 || correctRow === gridSize - 1 ||
                correctCol === 0 || correctCol === gridSize - 1;
            if (!isEdge) {
                tile.classList.add('dimmed');
            }
        }

        tile.onclick = () => handleTileClick(currentIndex);
        fragment.appendChild(tile);
    });

    board.innerHTML = '';
    board.appendChild(fragment);
}

function handleTileClick(index) {
    if (isPaused || isSolved) return;

    if (selectedTile === null) {
        selectedTile = index;
        renderBoard();
    } else {
        [tiles[selectedTile], tiles[index]] = [tiles[index], tiles[selectedTile]];
        selectedTile = null;
        renderBoard();
        checkWin();
    }
}

function checkWin() {
    if (tiles.every((val, idx) => val === idx)) {
        isSolved = true;
        clearInterval(timerInterval);
        statusText.textContent = `🎉 Solved in ${timerBox.textContent}! Upload another image or hit Scramble.`;
    }
}

function toggleEdgesOnly() {
    edgesOnly = !edgesOnly;
    edgeBtn.classList.toggle('active', edgesOnly);
    if (currentImage) renderBoard();
}

function toggleReference() {
    showRef = !showRef;
    refBtn.classList.toggle('active', showRef);
    refPanel.style.display = showRef ? 'flex' : 'none';
}

function togglePause() {
    if (!currentImage || isSolved) return;
    isPaused = !isPaused;
    pauseOverlay.style.display = isPaused ? 'flex' : 'none';
    pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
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
    timerBox.textContent = `${mins}:${secs}`;
}