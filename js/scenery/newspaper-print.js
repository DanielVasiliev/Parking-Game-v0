// What is printed on the newspapers: a paper that never was. The sheet lies open: the last page and
// the front page on one side, two inner pages on the other.

import { dice } from '../numbers.js';

const T = THREE;
const SIZE = 1024;
const INK = '#2b2824';
const FONT = '"Bodoni 72", "Playfair Display", "Noto Serif", "Times New Roman", serif';
const COLUMN_GAP = 11;

class Printer {
  constructor(context) {
    this.context = context;
    this.random = dice(7);
  }

  /** Yellowed paper with a few stains. */
  paper() {
    const { context, random } = this;
    context.fillStyle = '#d9d0b6';
    context.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 500; i++) {
      context.fillStyle = random() < 0.5 ? '#c9bd9c30' : '#efe8d430';
      context.beginPath();
      context.arc(random() * SIZE, random() * SIZE, 8 + random() * 46, 0, 7);
      context.fill();
    }

    context.textBaseline = 'alphabetic';
  }

  /** A headline, squeezed when it is wider than "width". */
  say(text, x, y, width, size, { align = 'left', style = '700' } = {}) {
    const { context } = this;
    context.fillStyle = INK;
    context.font = `${style} ${size}px ${FONT}`;
    context.textAlign = align;
    context.fillText(text, x, y, width);
  }

  /** Lines of small print: too small to read, so only the words' shapes. */
  smallPrint(x, y, width, height) {
    const { context, random } = this;
    for (let line = y; line < y + height; line += 6.5) {
      const isLast = random() < 0.12; // of a paragraph
      const end = x + (isLast ? width * (0.3 + random() * 0.5) : width);
      context.fillStyle = '#2b2824a8';
      for (let word = x; word < end;) {
        const length = Math.min(end - word, 3 + random() * 13);
        context.fillRect(word, line, length, 2.6);
        word += length + 2.4;
      }
    }
  }

  columns(x, y, height, count, width = 103) {
    for (let i = 0; i < count; i++) {
      this.smallPrint(x + i * (width + COLUMN_GAP), y, width, height);
    }
  }

  /** A row of people in front of something grey. */
  photo(x, y, width, height) {
    const { context, random } = this;
    const sky = context.createLinearGradient(x, y, x, y + height);
    sky.addColorStop(0, '#a59c88');
    sky.addColorStop(0.6, '#7b7365');
    sky.addColorStop(1, '#4b453c');
    context.fillStyle = sky;
    context.fillRect(x, y, width, height);
    context.fillStyle = '#39342d';
    for (let i = 0; i < 7; i++) {
      const left = x + width * (0.08 + i * 0.13);
      const tall = height * (0.35 + random() * 0.2);
      const top = y + height - tall;
      context.fillRect(left, top, width * 0.075, tall);
      context.beginPath();
      context.arc(left + width * 0.037, top - width * 0.02, width * 0.032, 0, 7);
      context.fill();
    }
  }

  rule(x, y, width, height = 1.5) {
    this.context.fillStyle = INK;
    this.context.fillRect(x, y, width, height);
  }

  advertisement(x, name, words) {
    const { context } = this;
    context.strokeStyle = INK;
    context.lineWidth = 2;
    context.strokeRect(x, 434, 222, 64);
    this.say(name, x + 111, 464, 200, 24, { align: 'center' });
    this.say(words, x + 111, 486, 200, 15, { style: 'italic 400', align: 'center' });
  }

  folds() {
    const { context } = this;
    for (const [x, color] of [
      [512, '#00000038'],
      [506, '#0000001a'],
      [518, '#ffffff30'],
    ]) {
      context.fillStyle = color;
      context.fillRect(x - 2, 0, 4, SIZE);
    }

    for (const y of [256, 768]) {
      context.fillStyle = '#00000022';
      context.fillRect(0, y - 1, SIZE, 3);
    }
  }
}

/** Sport and small advertisements. */
function printLastPage(printer) {
  printer.say('CRONACHE SPORTIVE', 28, 40, 300, 22);
  printer.rule(28, 50, 456);
  printer.say('Volata a tre sul viale', 28, 94, 456, 42);
  printer.columns(28, 112, 150, 4);
  printer.photo(28, 280, 216, 140);
  printer.columns(256, 280, 140, 2);
  printer.advertisement(28, 'Vermut Aldina', 'il gusto della sera');
  printer.advertisement(262, 'Macchine da cucire', 'Fratelli Sarti');
}

function printFrontPage(printer) {
  const subtitle = 'Il Comune promette nuovi binari entro la primavera';
  printer.say('LA VOCE DEL RIONE', 768, 58, 460, 50, { align: 'center' });
  printer.rule(540, 70, 456, 3);
  printer.say('Quotidiano del mattino', 540, 88, 200, 14, { style: 'italic 400' });
  printer.say('Una copia L. 50', 996, 88, 160, 14, { style: '400', align: 'right' });
  printer.rule(540, 95, 456);
  printer.say('Tram fermi fino a sera', 540, 146, 456, 48);
  printer.say(subtitle, 540, 172, 456, 19, { style: 'italic 400' });
  printer.photo(540, 188, 332, 170);
  printer.columns(882, 188, 170, 1, 112);
  printer.columns(540, 372, 126, 4);
}

function printInnerPages(printer) {
  printer.say('CRONACA CITTADINA', 28, 552, 300, 22);
  printer.rule(28, 562, 456);
  printer.say('La fontana torna a zampillare', 28, 604, 456, 34);
  printer.columns(28, 620, 180, 4);
  printer.say('Smarrito gatto grigio', 28, 834, 220, 22);
  printer.columns(28, 846, 160, 2);
  printer.photo(256, 818, 228, 188);
  printer.say('SPETTACOLI', 540, 552, 300, 22);
  printer.rule(540, 562, 456);
  printer.columns(540, 578, 170, 4);
  printer.say('Il tempo: sereno, vento debole', 540, 790, 456, 26);
  printer.columns(540, 806, 200, 4);
}

let print = null;

/** The upper half is the outside of the sheet, the lower half the inside. */
function newspaperPrint() {
  if (!print) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const printer = new Printer(canvas.getContext('2d'));
    printer.paper();
    printLastPage(printer);
    printFrontPage(printer);
    printInnerPages(printer);
    printer.folds();
    print = new T.CanvasTexture(canvas);
    print.colorSpace = T.SRGBColorSpace;
    print.anisotropy = 4;
  }

  return print;
}

export { newspaperPrint };
