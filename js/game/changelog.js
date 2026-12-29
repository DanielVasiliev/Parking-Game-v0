// "Changelog" on the start screen: what is new in each version, read from CHANGELOG.md.

const SHOWN_AT_FIRST = 15; // versions

const VERSION_TITLE = /^## (\d+) · (.+)$/;
const TABLE_ROW = /^\| (\d+) \|[^|]*\| (.+) \|$/; // the oldest versions have only a title

/** The versions in the text, newest first: { number, title, notes }. */
function readVersions(text) {
  const versions = [];
  let current = null;
  for (const line of text.split('\n')) {
    const [, number, title] = VERSION_TITLE.exec(line) ?? TABLE_ROW.exec(line) ?? [];
    if (number) {
      current = { number: Number(number), title, notes: [] };
      versions.push(current);
    } else if (line.startsWith('#')) {
      current = null; // a heading about something else
    } else if (current && line.trim() && !line.startsWith('|')) {
      current.notes.push(line.replace(/^- /, ''));
    }
  }

  return versions;
}

/** Without the signs that make letters bold or turn words into links. */
const plain = (text) => text.replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

function element(tag, text = '', className = '') {
  return Object.assign(document.createElement(tag), { textContent: plain(text), className });
}

function versionElement({ number, title, notes }) {
  const made = element('section');
  const heading = element('h2', title);
  heading.prepend(element('span', String(number)));
  made.append(heading);
  if (notes.length) {
    const list = element('ul');
    list.append(...notes.map((note) => element('li', note)));
    made.append(list);
  }

  return made;
}

async function loadText() {
  const answer = await fetch(window.fresh('CHANGELOG.md'));
  if (!answer.ok) {
    throw new Error(`CHANGELOG.md: ${answer.status}`);
  }

  return answer.text();
}

/** Puts the newest versions into "place", with a button for the older ones. */
async function showChangelog(place) {
  place.replaceChildren(element('p', 'Loading…'));
  try {
    const versions = readVersions(await loadText());
    const older = element('button', 'Show older versions');
    older.addEventListener('click', (event) => {
      event.stopPropagation(); // the card would take it as Drive
      older.replaceWith(...versions.slice(SHOWN_AT_FIRST).map(versionElement));
    });
    place.replaceChildren(...versions.slice(0, SHOWN_AT_FIRST).map(versionElement));
    if (versions.length > SHOWN_AT_FIRST) {
      place.append(older);
    }
  } catch (error) {
    console.warn('Changelog not loaded:', error);
    place.replaceChildren(element('p', 'The changelog cannot be loaded right now.'));
  }
}

export { showChangelog };
