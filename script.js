/* =========================================
   DIGITAL BULLETIN BOARD
   HTML + CSS + vanilla JavaScript + LocalStorage

   Contents
    1. State and data storage (per user)
    2. User login and switching users
    3. General menu functions
    4. Create menu
    5. Board creation
    6. Board switching and tabs
    7. Note form
    8. Save or edit a note
    9. Tutorial note for new users
   10. Font size slider
   11. Render sticky notes
   12. Drag notes (Move mode)
   13. Favourite sorting
   14. Customize notes
   15. Move mode
   16. Exit interaction modes
   17. Remove mode
   18. Recycle notes
   19. Recycle boards
   20. Recycling bin (display, restore, delete, empty)
   21. Toolbar event listeners
   22. Initialize the board
========================================= */


/* =========================================
   1. STATE AND DATA STORAGE (PER USER)

   Each username has its own data in LocalStorage:
     bulletin:<username>:boards
     bulletin:<username>:recycling
     bulletin:<username>:currentBoardID
   Shared keys: currentUser, knownUsers
========================================= */

let currentUser = localStorage.getItem("currentUser") || "";

let boards = makeDefaultBoards();
let recycling = [];
let currentBoardID = boards[0].id;

let selectedNoteID = null;

let removalMode = false;
let customizationMode = false;
let moveMode = false;
let favouritesMode = false;

// Notes keep a fixed size. Text that does not fit scrolls inside the note.
const DEFAULT_NOTE_WIDTH = 220;
const DEFAULT_NOTE_HEIGHT = 170;

function makeDefaultBoards() {
    return [
        {
            id: Date.now(),
            name: "Default",
            notes: []
        }
    ];
}

function loadData(key, fallback) {
    try {
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : fallback;
    } catch (error) {
        console.error("Could not load " + key, error);
        return fallback;
    }
}

// Usernames are not case-sensitive: "Sam" and "sam" share one set of boards.
function storagePrefix(username) {
    return "bulletin:" + username.trim().toLowerCase() + ":";
}

// Before per-user storage existed, everything was saved under shared keys.
// The first previously-known user to log in receives that old data once.
function migrateLegacyData(username) {

    if (localStorage.getItem("legacyDataMigrated")) return;

    const legacyBoards = localStorage.getItem("bulletinBoards");

    if (legacyBoards === null) {
        localStorage.setItem("legacyDataMigrated", "true");
        return;
    }

    const knownUsers = loadData("knownUsers", []);

    if (!knownUsers.includes(username.trim().toLowerCase())) return;

    const prefix = storagePrefix(username);

    if (localStorage.getItem(prefix + "boards") === null) {
        localStorage.setItem(prefix + "boards", legacyBoards);

        const legacyRecycling = localStorage.getItem("bulletinRecycling");
        const legacyBoardID = localStorage.getItem("currentBoardID");

        if (legacyRecycling !== null) {
            localStorage.setItem(prefix + "recycling", legacyRecycling);
        }

        if (legacyBoardID !== null) {
            localStorage.setItem(prefix + "currentBoardID", legacyBoardID);
        }
    }

    localStorage.setItem("legacyDataMigrated", "true");
}

function loadUserData(username) {

    migrateLegacyData(username);

    const prefix = storagePrefix(username);

    boards = loadData(prefix + "boards", null);
    recycling = loadData(prefix + "recycling", []);

    if (!Array.isArray(boards) || boards.length === 0) {
        boards = makeDefaultBoards();
    }

    if (!Array.isArray(recycling)) {
        recycling = [];
    }

    // Make sure older saved notes have the properties
    // required by the newer functionality.

    boards.forEach(function (board) {
        if (!Array.isArray(board.notes)) {
            board.notes = [];
        }

        board.notes.forEach(function (note, index) {
            note.createdAt = note.createdAt || note.id || Date.now() + index;
            note.x = Number.isFinite(note.x) ? note.x : 20 + index * 15;
            note.y = Number.isFinite(note.y) ? note.y : 20 + index * 15;
            note.zIndex = Number.isFinite(note.zIndex) ? note.zIndex : index + 1;
            note.favourite = Boolean(note.favourite);
            note.width = Number.isFinite(note.width) ? note.width : DEFAULT_NOTE_WIDTH;
            note.height = Number.isFinite(note.height) ? note.height : DEFAULT_NOTE_HEIGHT;
        });
    });

    currentBoardID = loadData(prefix + "currentBoardID", boards[0].id);

    if (!boards.some(function (board) {
        return board.id === currentBoardID;
    })) {
        currentBoardID = boards[0].id;
    }
}

function saveData() {

    // Nothing is saved while nobody is logged in.
    if (!currentUser) return;

    const prefix = storagePrefix(currentUser);

    localStorage.setItem(prefix + "boards", JSON.stringify(boards));
    localStorage.setItem(prefix + "recycling", JSON.stringify(recycling));
    localStorage.setItem(prefix + "currentBoardID", JSON.stringify(currentBoardID));
}

function getCurrentBoard() {
    return boards.find(function (board) {
        return board.id === currentBoardID;
    });
}

function getHighestLayer(board) {
    if (!board || board.notes.length === 0) {
        return 0;
    }

    return Math.max(...board.notes.map(function (note) {
        return Number(note.zIndex) || 1;
    }));
}


/* =========================================
   2. USER LOGIN AND SWITCHING USERS
========================================= */

const loginOverlay = document.getElementById("loginOverlay");
const usernameInput = document.getElementById("username");
const loginButton = document.getElementById("login");

function updateLogin() {
    loginOverlay.hidden = Boolean(currentUser);

    const userDisplay = document.getElementById("currentUser");
    const userLabel = document.getElementById("userLabel");

    if (userDisplay) {
        userDisplay.textContent = currentUser
            ? "Logged in as " + currentUser
            : "";
    }

    if (userLabel) {
        userLabel.textContent = currentUser
            ? "Logged in as " + currentUser
            : "";
    }
}

function loginUser(username) {

    const normalizedName = username.toLowerCase();

    const knownUsers = loadData("knownUsers", []);
    const isNewUser = !knownUsers.includes(normalizedName);

    currentUser = username;
    localStorage.setItem("currentUser", currentUser);

    // Load this user's own boards and recycling bin.
    loadUserData(currentUser);

    if (isNewUser) {
        knownUsers.push(normalizedName);

        localStorage.setItem(
            "knownUsers",
            JSON.stringify(knownUsers)
        );

        createTutorialNote();
    }

    saveData();

    updateLogin();
    renderBoards();
    renderNotes();
}

function logoutUser() {

    exitModes();

    // Favourite mode is a per-session view, so reset it.
    favouritesMode = false;
    document.getElementById("favourite").classList.remove("selected");

    closeMenu("new");
    closeMenu("noteCreation");
    closeMenu("boardCreation");
    closeMenu("recyclingMenu");

    currentUser = "";
    localStorage.removeItem("currentUser");

    // Clear the previous user's data from memory.
    boards = makeDefaultBoards();
    recycling = [];
    currentBoardID = boards[0].id;
    selectedNoteID = null;

    usernameInput.value = "";

    updateLogin();
    renderBoards();
    renderNotes();

    usernameInput.focus();
}

loginButton.addEventListener("click", function () {

    const username = usernameInput.value.trim();

    if (!username) {
        usernameInput.focus();
        usernameInput.setCustomValidity("Please enter a username.");
        usernameInput.reportValidity();
        return;
    }

    usernameInput.setCustomValidity("");

    loginUser(username);
});

usernameInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        loginButton.click();
    }
});

document.getElementById("switchUser").addEventListener("click", logoutUser);


/* =========================================
   3. GENERAL MENU FUNCTIONS
========================================= */

function openMenu(menuID) {
    const menu = document.getElementById(menuID);

    if (menu) {
        menu.hidden = false;
    }
}

function closeMenu(menuID) {
    const menu = document.getElementById(menuID);

    if (menu) {
        menu.hidden = true;
    }
}

function showBoardMessage(message) {

    const messageArea = document.getElementById("boardMessage");

    messageArea.textContent = message;
}


/* =========================================
   4. CREATE MENU
========================================= */

document.getElementById("newThang").addEventListener("click", function () {
    exitModes();
    openMenu("new");
});

document.getElementById("createNothing").addEventListener("click", function () {
    closeMenu("new");
});

document.getElementById("createNote").addEventListener("click", function () {
    closeMenu("new");
    resetNoteForm();
    openMenu("noteCreation");
});

document.getElementById("createBoard").addEventListener("click", function () {
    closeMenu("new");
    openMenu("boardCreation");
});


/* =========================================
   5. BOARD CREATION
========================================= */

function makeBoard() {
    const nameInput = document.getElementById("boardName");

    let boardName = nameInput.value.trim();

    if (!boardName) {
        boardName = "New board";
    }

    const newBoard = {
        id: Date.now(),
        name: boardName,
        notes: []
    };

    boards.push(newBoard);

    currentBoardID = newBoard.id;

    nameInput.value = "";

    saveData();
    renderBoards();
    renderNotes();

    closeMenu("boardCreation");
}

document.getElementById("saveBoard").addEventListener("click", makeBoard);

document.getElementById("cancelBoard").addEventListener("click", function () {
    closeMenu("boardCreation");
});


/* =========================================
   6. BOARD SWITCHING AND TABS
========================================= */

function switchBoard(boardID) {
    currentBoardID = boardID;
    selectedNoteID = null;

    saveData();
    renderBoards();
    renderNotes();
}

function renderBoards() {
    const boardTabs = document.getElementById("boardTabs");

    boardTabs.replaceChildren();

    boards.forEach(function (board) {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = board.name;
        button.className = "tab";

        if (board.id === currentBoardID) {
            button.classList.add("active");
        }

        button.addEventListener("click", function () {

            if (removalMode) {
                recycleBoard(board.id);
                return;
            }

            switchBoard(board.id);
        });

        boardTabs.appendChild(button);
    });
}


/* =========================================
   7. NOTE FORM
========================================= */

const favToggle = document.getElementById("favToggle");
const favStar = favToggle.querySelector("img");

let isFav = false;
let editingNoteID = null;

function updateFavouriteToggle() {
    favStar.src = isFav
        ? "images/starFull.png"
        : "images/starEmpty.png";

    favToggle.setAttribute(
        "aria-label",
        isFav ? "Remove favourite" : "Mark as favourite"
    );

    favToggle.setAttribute("aria-pressed", String(isFav));
}

function resetNoteForm() {
    editingNoteID = null;
    isFav = false;

    document.getElementById("noteTitle").value = "";
    document.getElementById("noteContent").value = "";
    document.getElementById("noteColor").value = "#F8E69B";
    document.getElementById("fontFamily").selectedIndex = 0;
    document.getElementById("fontSize").value = 18;
    document.getElementById("fontSizeValue").textContent = "18px";
    document.getElementById("noteWidth").value = DEFAULT_NOTE_WIDTH;
    document.getElementById("noteWidthValue").textContent = DEFAULT_NOTE_WIDTH + "px";
    document.getElementById("noteHeight").value = DEFAULT_NOTE_HEIGHT;
    document.getElementById("noteHeightValue").textContent = DEFAULT_NOTE_HEIGHT + "px";

    updateFavouriteToggle();

    document.querySelector("#noteCreation h2").textContent = "New note";
    document.getElementById("saveNote").textContent = "Save note";
}

// One listener only: flip the value, then refresh the star.
favToggle.addEventListener("click", function () {
    isFav = !isFav;
    updateFavouriteToggle();
});


/* =========================================
   8. SAVE OR EDIT A NOTE
========================================= */

function makeNote() {

    const title = document.getElementById("noteTitle").value.trim() || "New note";
    const content = document.getElementById("noteContent").value.trim();

    const color = document.getElementById("noteColor").value;
    const fontFamily = document.getElementById("fontFamily").value;
    const fontSize = document.getElementById("fontSize").value + "px";
    const width = Number(document.getElementById("noteWidth").value) || DEFAULT_NOTE_WIDTH;
    const height = Number(document.getElementById("noteHeight").value) || DEFAULT_NOTE_HEIGHT;

    if (!content) {
        alert("Please enter some content for your note.");
        return;
    }

    const currentBoard = getCurrentBoard();

    if (!currentBoard) return;

    if (editingNoteID !== null) {

        const note = currentBoard.notes.find(function (item) {
            return item.id === editingNoteID;
        });

        if (!note) return;

        note.title = title;
        note.content = content;
        note.color = color;
        note.fontFamily = fontFamily;
        note.fontSize = fontSize;
        note.width = width;
        note.height = height;
        note.favourite = isFav;

        // Editing also brings the note to the front.
        note.zIndex = getHighestLayer(currentBoard) + 1;

    } else {

        const newNote = {
            id: Date.now() + Math.random(),

            title: title,
            content: content,

            color: color,
            fontFamily: fontFamily,
            fontSize: fontSize,

            width: width,
            height: height,

            favourite: isFav,

            createdAt: Date.now(),

            x: 20 + (currentBoard.notes.length % 5) * 24,
            y: 20 + (currentBoard.notes.length % 5) * 20,

            zIndex: getHighestLayer(currentBoard) + 1
        };

        currentBoard.notes.push(newNote);
    }

    if (favouritesMode) {
        applyFavouriteOrder();
    }

    saveData();
    renderNotes();

    resetNoteForm();
    closeMenu("noteCreation");
}

document.getElementById("saveNote").addEventListener("click", makeNote);

document.getElementById("cancelNote").addEventListener("click", function () {
    resetNoteForm();
    closeMenu("noteCreation");
});


/* =========================================
   9. TUTORIAL NOTE FOR NEW USERS
========================================= */

function createTutorialNote() {

    const currentBoard = getCurrentBoard();

    if (!currentBoard) return;

    const tutorialNote = {
        id: Date.now() + Math.random(),

        title: "Welcome to your bulletin board!",

        content:
            `Here is a quick guide to using your board!

+ NEW
Create a new sticky note or a new board.

− REMOVE
Select a sticky note or board tab to send it to the recycling bin.

⚙ CUSTOMIZE
Select a sticky note to change its title, content, colour, font and size.

★ FAVOURITE
Bring your favourite notes to the top of the pile. Click again to turn off the highlight.

↕ MOVE
Activate this button, then drag a note by its heading to reposition it. Click the button again to exit Move mode.

▣ DELETE
Open your recycling bin to restore deleted notes, permanently delete them, or empty the bin.`,

        color: "#F2DFA6",
        fontFamily: "Georgia, serif",
        fontSize: "14px",

        width: 300,
        height: 380,

        favourite: false,

        createdAt: Date.now(),

        x: 20,
        y: 20,

        zIndex: getHighestLayer(currentBoard) + 1
    };

    currentBoard.notes.push(tutorialNote);

    saveData();
    renderNotes();
}


/* =========================================
   10. FONT SIZE SLIDER
========================================= */

const fontSizeSlider = document.getElementById("fontSize");
const fontSizeValue = document.getElementById("fontSizeValue");

fontSizeSlider.addEventListener("input", function () {
    fontSizeValue.textContent = fontSizeSlider.value + "px";
});

// Note size sliders (width and height)

document.getElementById("noteWidth").addEventListener("input", function (event) {
    document.getElementById("noteWidthValue").textContent = event.target.value + "px";
});

document.getElementById("noteHeight").addEventListener("input", function (event) {
    document.getElementById("noteHeightValue").textContent = event.target.value + "px";
});


/* =========================================
   11. RENDER STICKY NOTES
========================================= */

function renderNotes() {

    const list = document.getElementById("notesList");
    const boardTitle = document.getElementById("boardTitle");

    list.replaceChildren();

    const currentBoard = getCurrentBoard();

    if (!currentBoard) return;

    boardTitle.textContent = currentBoard.name;

    currentBoard.notes.forEach(function (note) {

        const card = document.createElement("div");

        card.className = "stickyNote";

        if (favouritesMode && note.favourite) {
            card.classList.add("favouriteGlow");
        }

        if (note.id === selectedNoteID) {
            card.classList.add("selected");
        }

        card.style.backgroundColor = note.color;
        card.style.fontFamily = note.fontFamily;
        card.style.fontSize = note.fontSize;

        card.style.left = note.x + "px";
        card.style.top = note.y + "px";
        card.style.zIndex = note.zIndex || 1;
        card.style.width = (note.width || DEFAULT_NOTE_WIDTH) + "px";
        card.style.height = (note.height || DEFAULT_NOTE_HEIGHT) + "px";

        // Note heading acts as the dragging handle.

        const heading = document.createElement("h3");
        heading.textContent = note.title;

        heading.style.touchAction = "none";
        heading.style.userSelect = "none";

        const message = document.createElement("p");
        message.textContent = note.content;

        // The text sits in its own scrolling area, so the star button
        // stays in place while long notes scroll.
        const noteBody = document.createElement("div");
        noteBody.className = "noteBody";

        noteBody.appendChild(heading);
        noteBody.appendChild(message);

        card.appendChild(noteBody);

        // Favourite star button

        const starButton = document.createElement("button");

        starButton.type = "button";
        starButton.className = "noteStarButton";

        starButton.setAttribute(
            "aria-label",
            note.favourite ? "Remove favourite" : "Mark as favourite"
        );

        starButton.setAttribute("aria-pressed", String(note.favourite));

        const star = document.createElement("img");

        star.src = note.favourite
            ? "./images/starFull.png"
            : "./images/starEmpty.png";

        star.alt = note.favourite ? "Favourite" : "Not favourite";
        star.className = "noteStar";

        starButton.appendChild(star);

        starButton.addEventListener("click", function (event) {

            event.stopPropagation();

            note.favourite = !note.favourite;

            if (favouritesMode) {
                applyFavouriteOrder();
            }

            saveData();
            renderNotes();
        });

        card.appendChild(starButton);

        // Clicking a note only does something in Remove or Customize mode.
        // It never brings the note to the front.

        card.addEventListener("click", function (event) {

            if (event.target.closest(".noteStarButton")) {
                return;
            }

            if (removalMode) {
                recycleNote(note.id);
                return;
            }

            if (customizationMode) {
                editNote(note.id);
                return;
            }
        });

        if (moveMode) {
            card.style.cursor = "grab";
            card.style.userSelect = "none";
            card.style.webkitUserSelect = "none";
            card.style.touchAction = "none";

            card.addEventListener("pointerdown", function (event) {

                // Don't start dragging when clicking the favourite button.
                if (event.target.closest(".noteStarButton")) {
                    return;
                }

                dragNote(event, note, card);
            });

        } else {

            card.style.cursor = "default";
            card.style.userSelect = "text";
            card.style.webkitUserSelect = "text";
            card.style.touchAction = "auto";
        }

        list.appendChild(card);
    });
}


/* =========================================
   12. DRAG NOTES (MOVE MODE)
========================================= */

function dragNote(event, note, card) {

    if (!moveMode) return;

    event.preventDefault();

    const currentBoard = getCurrentBoard();

    if (!currentBoard) return;

    // Bring the dragged note to the top.
    note.zIndex = getHighestLayer(currentBoard) + 1;
    card.style.zIndex = note.zIndex;

    const startX = event.clientX;
    const startY = event.clientY;

    const originalX = note.x || 0;
    const originalY = note.y || 0;

    card.setPointerCapture(event.pointerId);

    card.style.cursor = "grabbing";

    function drag(moveEvent) {

        const changeX = moveEvent.clientX - startX;
        const changeY = moveEvent.clientY - startY;

        note.x = Math.max(0, originalX + changeX);
        note.y = Math.max(0, originalY + changeY);

        card.style.left = note.x + "px";
        card.style.top = note.y + "px";
    }

    function stopDragging() {

        card.removeEventListener("pointermove", drag);
        card.removeEventListener("pointerup", stopDragging);
        card.removeEventListener("pointercancel", stopDragging);

        card.style.cursor = "grab";

        saveData();
    }

    card.addEventListener("pointermove", drag);
    card.addEventListener("pointerup", stopDragging);
    card.addEventListener("pointercancel", stopDragging);
}


/* =========================================
   13. FAVOURITE SORTING
========================================= */

function applyFavouriteOrder() {

    const currentBoard = getCurrentBoard();

    if (!currentBoard) return;

    // Favourites first, then newest first within each group.
    currentBoard.notes.sort(function (a, b) {

        if (a.favourite !== b.favourite) {
            return Number(b.favourite) - Number(a.favourite);
        }

        return Number(b.createdAt) - Number(a.createdAt);
    });

    // Highest zIndex = front, so the first note in the
    // sorted list gets the highest value.
    const total = currentBoard.notes.length;

    currentBoard.notes.forEach(function (note, index) {
        note.zIndex = total - index;
    });
}

function favour() {

    favouritesMode = !favouritesMode;

    document.getElementById("favourite")
        .classList.toggle("selected", favouritesMode);

    if (favouritesMode) {
        applyFavouriteOrder();
    }

    saveData();
    renderNotes();
}


/* =========================================
   14. CUSTOMIZE NOTES
========================================= */

function editNote(noteID) {

    const currentBoard = getCurrentBoard();

    if (!currentBoard) return;

    const note = currentBoard.notes.find(function (item) {
        return item.id === noteID;
    });

    if (!note) return;

    editingNoteID = note.id;

    document.getElementById("noteTitle").value = note.title;
    document.getElementById("noteContent").value = note.content;

    document.getElementById("noteColor").value = note.color;
    document.getElementById("fontFamily").value = note.fontFamily;

    const fontSize = parseInt(note.fontSize, 10) || 18;

    document.getElementById("fontSize").value = fontSize;
    document.getElementById("fontSizeValue").textContent = fontSize + "px";

    const width = note.width || DEFAULT_NOTE_WIDTH;
    const height = note.height || DEFAULT_NOTE_HEIGHT;

    document.getElementById("noteWidth").value = width;
    document.getElementById("noteWidthValue").textContent = width + "px";
    document.getElementById("noteHeight").value = height;
    document.getElementById("noteHeightValue").textContent = height + "px";

    isFav = note.favourite;

    updateFavouriteToggle();

    document.querySelector("#noteCreation h2").textContent = "Edit note";
    document.getElementById("saveNote").textContent = "Save changes";

    exitModes();

    openMenu("noteCreation");
}

function customize() {

    exitModes();

    customizationMode = true;

    document.getElementById("customize").classList.add("selected");

    showBoardMessage(
        "Customize mode: Select a sticky note to edit its appearance and content."
    );
}


/* =========================================
   15. MOVE MODE
========================================= */

function move() {

    moveMode = !moveMode;

    document.getElementById("move")
        .classList.toggle("selected", moveMode);

    const notesList = document.getElementById("notesList");

    notesList.classList.toggle("moving", moveMode);

    renderNotes();
}


/* =========================================
   16. EXIT INTERACTION MODES
========================================= */

function exitModes() {

    removalMode = false;
    customizationMode = false;
    moveMode = false;

    document.getElementById("remove").classList.remove("selected");
    document.getElementById("customize").classList.remove("selected");
    document.getElementById("move").classList.remove("selected");

    document.getElementById("notesList").classList.remove("moving");

    document.body.classList.remove("removalMode");

    showBoardMessage("");

    renderNotes();
}


/* =========================================
   17. REMOVE MODE
========================================= */

function remove() {

    exitModes();

    removalMode = true;

    document.getElementById("remove").classList.add("selected");

    document.body.classList.add("removalMode");

    showBoardMessage(
        "Remove mode: Select a note or board tab to recycle it. Click Remove again to exit."
    );
}


/* =========================================
   18. RECYCLE NOTES
========================================= */

function recycleNote(noteID) {

    const currentBoard = getCurrentBoard();

    if (!currentBoard) return;

    const noteIndex = currentBoard.notes.findIndex(function (note) {
        return note.id === noteID;
    });

    if (noteIndex === -1) return;

    const note = currentBoard.notes[noteIndex];

    if (!confirm('Move "' + note.title + '" to the recycling bin?')) {
        return;
    }

    recycling.push({
        id: Date.now() + Math.random(),
        type: "note",
        item: note,
        boardID: currentBoardID,
        deletedAt: Date.now()
    });

    currentBoard.notes.splice(noteIndex, 1);

    selectedNoteID = null;

    saveData();

    exitModes();
}


/* =========================================
   19. RECYCLE BOARDS
========================================= */

function recycleBoard(boardID) {

    if (boards.length <= 1) {
        alert("You cannot remove your last remaining board.");
        return;
    }

    const boardIndex = boards.findIndex(function (board) {
        return board.id === boardID;
    });

    if (boardIndex === -1) return;

    const board = boards[boardIndex];

    if (!confirm('Move the board "' + board.name + '" to the recycling bin?')) {
        return;
    }

    recycling.push({
        id: Date.now() + Math.random(),
        type: "board",
        item: board,
        deletedAt: Date.now()
    });

    boards.splice(boardIndex, 1);

    if (currentBoardID === boardID) {
        currentBoardID = boards[0].id;
    }

    selectedNoteID = null;

    saveData();

    exitModes();

    renderBoards();
}


/* =========================================
   20. RECYCLING BIN
   (display, restore, delete, empty)
========================================= */

function deleted() {

    exitModes();

    renderRecycling();

    openMenu("recyclingMenu");
}

function renderRecycling() {

    const list = document.getElementById("recycleList");
    const emptyButton = document.getElementById("emptyRecycling");

    if (!list) {
        console.error("recycleList was not found in the HTML.");
        return;
    }

    // The Empty bin button only works when there is something to empty.
    if (emptyButton) {
        emptyButton.disabled = recycling.length === 0;
    }

    list.replaceChildren();

    if (recycling.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.textContent = "Your recycling bin is empty.";

        list.appendChild(emptyMessage);
        return;
    }

    recycling.forEach(function (entry) {

        const item = document.createElement("div");
        item.className = "recycleItem";

        const title = document.createElement("strong");

        title.textContent = entry.type === "note"
            ? entry.item.title
            : entry.item.name;

        const restoreButton = document.createElement("button");
        restoreButton.type = "button";
        restoreButton.textContent = "Restore";

        restoreButton.addEventListener("click", function () {
            restoreItem(entry.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "permanentDelete";
        deleteButton.textContent = "Delete permanently";

        deleteButton.addEventListener("click", function () {
            permanentlyDelete(entry.id);
        });

        item.appendChild(title);
        item.appendChild(restoreButton);
        item.appendChild(deleteButton);

        list.appendChild(item);
    });
}

function restoreItem(recycleID) {

    const index = recycling.findIndex(function (entry) {
        return entry.id === recycleID;
    });

    if (index === -1) return;

    const entry = recycling[index];

    if (entry.type === "board") {

        boards.push(entry.item);

    } else if (entry.type === "note") {

        let destinationBoard = boards.find(function (board) {
            return board.id === entry.boardID;
        });

        // If the original board no longer exists,
        // restore the note to the current board.

        if (!destinationBoard) {
            destinationBoard = getCurrentBoard();
        }

        if (!destinationBoard) return;

        entry.item.zIndex = getHighestLayer(destinationBoard) + 1;

        destinationBoard.notes.push(entry.item);
    }

    recycling.splice(index, 1);

    saveData();

    renderBoards();
    renderNotes();
    renderRecycling();
}

function permanentlyDelete(recycleID) {

    const index = recycling.findIndex(function (entry) {
        return entry.id === recycleID;
    });

    if (index === -1) return;

    const entry = recycling[index];

    const name = entry.type === "note"
        ? entry.item.title
        : entry.item.name;

    if (!confirm('Permanently delete "' + name + '"? This cannot be undone.')) {
        return;
    }

    recycling.splice(index, 1);

    saveData();
    renderRecycling();
}

function emptyRecycling() {

    if (recycling.length === 0) return;

    const count = recycling.length;

    const message = "Permanently delete all " + count +
        (count === 1 ? " item" : " items") +
        " in the recycling bin? This cannot be undone.";

    if (!confirm(message)) {
        return;
    }

    recycling = [];

    saveData();
    renderRecycling();
}

document.getElementById("emptyRecycling").addEventListener("click", emptyRecycling);

document.getElementById("closeRecycling").addEventListener("click", function () {
    closeMenu("recyclingMenu");
});


/* =========================================
   21. TOOLBAR EVENT LISTENERS
   (one listener per button)
========================================= */

document.getElementById("favourite").addEventListener("click", function () {
    exitModes();
    favour();
});

document.getElementById("remove").addEventListener("click", remove);

document.getElementById("move").addEventListener("click", move);

document.getElementById("customize").addEventListener("click", customize);

document.getElementById("deleted").addEventListener("click", deleted);


/* =========================================
   22. INITIALIZE THE BOARD
========================================= */

// If someone is already logged in, load their boards first.
if (currentUser) {
    loadUserData(currentUser);
}

updateLogin();
updateFavouriteToggle();

renderBoards();
renderNotes();

saveData();