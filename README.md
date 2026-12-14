
# Digital Bulletin Board

A web-based bulletin board for pinning stray thoughts, ideas and tasks as sticky notes. Built with plain HTML, CSS and vanilla JavaScript, with LocalStorage for saving data. There is no server, framework or build step.

**Live demo:** https://fear745.github.io/Digital-bulletin-project/
**Video demo:** https://youtu.be/-FuoofM_kdE

## Who it is for

People who lose track of small thoughts, such as errands, calls to make and ideas to revisit. The board gives them a quick, visual place to pin those things and keep them in sight. It was designed around the idea of jotting something down in a few seconds, then finding it again later.

## Features

- **Usernames with separate boards.** Each username gets its own boards, notes and recycling bin. Usernames are not case-sensitive. Use **Switch user** to change accounts.
- **Multiple boards.** Create as many boards as you like and switch between them with the tabs along the top.
- **Customizable sticky notes.** Choose the title, text, colour, font and font size.
- **Fixed-size notes that scroll.** Each note keeps the size you choose, set with width and height sliders in the note form. Long text scrolls inside the note instead of stretching it, and you can resize a note later with Customize.
- **Favourites.** Star a note, or use the toolbar Favourite button to bring favourite notes to the front (newest first) and make them glow.
- **Move mode.** Turn on Move, then drag notes anywhere on the board. Notes can only be dragged while Move mode is on, and text selection is switched off in that mode so dragging never highlights text.
- **Customize mode.** Select a note to reopen the note form with its saved details.
- **Recycling bin.** Removed notes and boards are kept in a bin. You can restore them, delete them permanently, or empty the whole bin. Every destructive action asks for confirmation.
- **Tutorial note.** New users get a note explaining the toolbar, so no pop-up instructions are needed.
- **Saves automatically.** Everything is stored in your browser's LocalStorage and is still there after a refresh.
- **Responsive layout.** The toolbar moves to the bottom of the screen on phones.

## How to use it

| Toolbar button | What it does |
| --- | --- |
| Create | Make a new note or a new board |
| Remove | Click a note or a board tab to send it to the recycling bin |
| Customize | Click a note to edit it |
| Favourite | Sort favourite notes to the front and highlight them (click again to turn off the glow) |
| Move | Turn dragging on or off |
| Delete | Open the recycling bin |

The last remaining board cannot be removed.

## Run it locally

1. Download or clone this repository.
2. Open `index.html` in a web browser.

No installation is needed.

## Project structure

```
.
├── index.html     Page structure, menus and forms
├── style.css      Colour palette, layout, notes, menus and responsive rules
├── script.js      All behaviour: login, boards, notes, saving, recycling
├── images/        Toolbar icons and favourite stars
│   ├── newIcon.png, removeIcon.png, customizeIcon.png
│   ├── favIcon.png, moveIcon.png, deleteIcon.png
│   └── starEmpty.png, starFull.png
└── README.md
```

## How the data is stored

Data lives in the browser's LocalStorage, under one set of keys per username:

```
bulletin:<username>:boards
bulletin:<username>:recycling
bulletin:<username>:currentBoardID
```

`currentUser` and `knownUsers` are shared keys that remember who is logged in and who has used the site before.

## Technologies

- **HTML5** for structure, semantic elements and accessible labels
- **CSS3** for the palette, layout (flexbox and grid), animation and media queries
- **JavaScript (ES6)** for the DOM, pointer events and LocalStorage

## Known limitations

- Data is stored only in the browser that created it. It does not sync between devices, and clearing site data removes it.
- A username is a label, not an account. There are no passwords, so it is not secure storage for private information.
- Features from the original proposal that are not included: expiring notes, password locking, viewing other users' boards, and repositionable toolbars.

## Credits

Created by Fel Fear as the final project for Web Development 1040, Fall 2026.
Used Claude to organize/format code and assist with troubleshooting
