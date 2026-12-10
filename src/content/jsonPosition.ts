class SyntaxStop extends Error {
  readonly offset: number;
  constructor(offset: number) {
    super('JSON syntax error');
    this.offset = offset;
  }
}

const LITERAL = /true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

/**
 * Offset of the first JSON syntax error, or -1. Browsers word (and sometimes omit) positions
 * differently, so the importer finds the spot itself to point families at a line and column.
 */
export function findJsonErrorOffset(text: string): number {
  let index = 0;
  const fail = (): never => {
    throw new SyntaxStop(index);
  };
  const skipSpace = () => {
    while (index < text.length && ' \t\n\r'.includes(text[index])) index += 1;
  };
  const expect = (char: string) => {
    skipSpace();
    if (text[index] !== char) fail();
    index += 1;
  };
  const string = () => {
    index += 1;
    while (index < text.length) {
      const char = text[index];
      if (char === '"') {
        index += 1;
        return;
      }
      if (char < ' ') fail();
      index += char === '\\' ? 2 : 1;
    }
    fail();
  };
  const value = (): void => {
    skipSpace();
    const char = text[index];
    if (char === '{' || char === '[') {
      const close = char === '{' ? '}' : ']';
      index += 1;
      skipSpace();
      if (text[index] === close) {
        index += 1;
        return;
      }
      for (;;) {
        if (close === '}') {
          skipSpace();
          if (text[index] !== '"') fail();
          string();
          expect(':');
        }
        value();
        skipSpace();
        if (text[index] === ',') {
          index += 1;
          continue;
        }
        if (text[index] === close) {
          index += 1;
          return;
        }
        fail();
      }
    }
    if (char === '"') return string();
    LITERAL.lastIndex = index;
    const literal = LITERAL.exec(text);
    if (!literal) fail();
    index += literal![0].length;
  };

  try {
    value();
    skipSpace();
    if (index < text.length) fail();
    return -1;
  } catch (error) {
    if (error instanceof SyntaxStop) return Math.min(error.offset, text.length);
    return -1; // e.g. absurdly deep nesting: no position, the generic message still applies
  }
}

/** 1-based line and column of an offset. */
export function lineAndColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  return {
    line: before.split('\n').length,
    column: before.length - before.lastIndexOf('\n'),
  };
}
