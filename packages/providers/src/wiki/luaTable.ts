/**
 * Parser for the literal Lua data tables used by OSRS Wiki data modules, e.g.
 * `return { { name = 'Logs', level = 1, xp = 25, members = 'No' }, ... }`.
 *
 * Deliberately strict: only `return` followed by a table of strings, numbers, booleans, nil and
 * nested tables, with `--` comments. Number literals may be combined with + - * / and brackets
 * (e.g. Runecraft's `quantity = (2/16 / 45)`). Anything else (variables, function calls,
 * concatenation) throws, so a module that starts computing values is reported as a format
 * change rather than being half-understood. No code is ever evaluated.
 */
export type LuaValue = string | number | boolean | null | LuaValue[] | LuaRecord;

export interface LuaRecord {
  [key: string]: LuaValue;
}

export class LuaParseError extends Error {
  constructor(message: string, position: number) {
    super(`${message} at offset ${position}`);
    this.name = 'LuaParseError';
  }
}

// Sticky (y) patterns match at the current position without copying the rest of the source.
const WHITESPACE = /\s+/y;
const IDENTIFIER = /[A-Za-z_][A-Za-z0-9_]*/y;
const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const ESCAPES: Record<string, string> = { n: '\n', t: '\t', '\\': '\\', "'": "'", '"': '"' };

class Parser {
  private position = 0;

  constructor(private readonly source: string) {}

  parseModule(): LuaValue {
    this.skipSpace();
    if (!this.consumeWord('return')) this.fail('Expected "return"');
    const value = this.parseValue();
    this.skipSpace();
    if (this.position < this.source.length) this.fail('Unexpected content after the table');
    return value;
  }

  private fail(message: string): never {
    throw new LuaParseError(message, this.position);
  }

  private skipSpace(): void {
    for (;;) {
      if (this.match(WHITESPACE) !== null) continue;
      if (this.source.startsWith('--[[', this.position)) {
        const end = this.source.indexOf(']]', this.position + 4);
        if (end === -1) this.fail('Unterminated block comment');
        this.position = end + 2;
        continue;
      }
      if (this.source.startsWith('--', this.position)) {
        const end = this.source.indexOf('\n', this.position);
        this.position = end === -1 ? this.source.length : end + 1;
        continue;
      }
      return;
    }
  }

  private peek(): string {
    return this.source[this.position] ?? '';
  }

  private match(pattern: RegExp): string | null {
    pattern.lastIndex = this.position;
    const result = pattern.exec(this.source);
    if (!result) return null;
    this.position += result[0].length;
    return result[0];
  }

  private consumeWord(word: string): boolean {
    const start = this.position;
    if (this.match(IDENTIFIER) === word) return true;
    this.position = start;
    return false;
  }

  private parseValue(): LuaValue {
    this.skipSpace();
    const next = this.peek();
    if (next === '{') return this.parseTable();
    if (next === "'" || next === '"') return this.parseString(next);
    if (/[\d.(-]/.test(next)) return this.parseSum();
    const start = this.position;
    const word = this.match(IDENTIFIER);
    if (word === 'true') return true;
    if (word === 'false') return false;
    if (word === 'nil') return null;
    this.position = start;
    return this.fail('Unsupported value');
  }

  // Arithmetic on number literals only: sum := product (('+' | '-') product)*
  private parseSum(): number {
    let value = this.parseProduct();
    for (;;) {
      this.skipSpace();
      const operator = this.peek();
      if (operator !== '+' && operator !== '-') return value;
      this.position += 1;
      const operand = this.parseProduct();
      value = operator === '+' ? value + operand : value - operand;
    }
  }

  private parseProduct(): number {
    let value = this.parseFactor();
    for (;;) {
      this.skipSpace();
      const operator = this.peek();
      if (operator !== '*' && operator !== '/') return value;
      this.position += 1;
      const operand = this.parseFactor();
      if (operator === '/' && operand === 0) this.fail('Division by zero');
      value = operator === '*' ? value * operand : value / operand;
    }
  }

  private parseFactor(): number {
    this.skipSpace();
    if (this.peek() === '-') {
      this.position += 1;
      return -this.parseFactor();
    }
    if (this.peek() === '(') {
      this.position += 1;
      const value = this.parseSum();
      this.skipSpace();
      if (this.peek() !== ')') this.fail('Expected ")"');
      this.position += 1;
      return value;
    }
    const number = this.match(NUMBER);
    if (number === null) this.fail('Expected a number');
    return Number(number);
  }

  private parseString(quote: string): string {
    this.position += 1;
    let result = '';
    for (;;) {
      const char = this.source[this.position];
      if (char === undefined || char === '\n') this.fail('Unterminated string');
      this.position += 1;
      if (char === quote) return result;
      if (char === '\\') {
        const escaped = this.source[this.position];
        const replacement = escaped === undefined ? undefined : ESCAPES[escaped];
        if (replacement === undefined) this.fail('Unsupported escape');
        result += replacement;
        this.position += 1;
      } else {
        result += char;
      }
    }
  }

  private parseTable(): LuaValue[] | LuaRecord {
    this.position += 1; // {
    const list: LuaValue[] = [];
    const record: LuaRecord = {};
    let named = 0;
    for (;;) {
      this.skipSpace();
      if (this.peek() === '}') {
        this.position += 1;
        break;
      }
      const start = this.position;
      const key = this.match(IDENTIFIER);
      this.skipSpace();
      if (key !== null && this.peek() === '=' && this.source[this.position + 1] !== '=') {
        this.position += 1;
        if (Object.hasOwn(record, key)) this.fail(`Duplicate key "${key}"`);
        record[key] = this.parseValue();
        named += 1;
      } else {
        this.position = start;
        list.push(this.parseValue());
      }
      this.skipSpace();
      const separator = this.peek();
      if (separator === ',' || separator === ';') {
        this.position += 1;
      } else if (separator !== '}') {
        this.fail('Expected "," or "}"');
      }
    }
    if (named > 0 && list.length > 0) this.fail('Mixed list and named entries are not supported');
    return named > 0 ? record : list;
  }
}

export function parseLuaDataModule(source: string): LuaValue {
  return new Parser(source).parseModule();
}
