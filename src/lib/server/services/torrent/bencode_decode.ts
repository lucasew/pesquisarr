// stolen from: https://raw.githubusercontent.com/Chocobo1/bencode_online/master/src/bencode/decode.js
// Refactored to keep decode cursor/state per call (safe under concurrent Workers requests).

const INTEGER_START = 0x69; // 'i'
const STRING_DELIM = 0x3a; // ':'
const DICTIONARY_START = 0x64; // 'd'
const LIST_START = 0x6c; // 'l'
const END_OF_TYPE = 0x65; // 'e'

type ByteBuffer = {
	readonly length: number;
	readonly [index: number]: number;
	slice(start?: number, end?: number): ByteBuffer;
	toString(encoding?: string, start?: number, end?: number): string;
};

type BencodeDict = {
	[key: string]: unknown;
	info?: { name?: string; [key: string]: unknown };
	announce?: unknown;
	'announce-list'?: unknown;
	infohashFrom?: number;
	infohashTo?: number;
};

/**
 * replaces parseInt(buffer.toString('ascii', start, end)).
 * For strings with less then ~30 charachters, this is actually a lot faster.
 *
 * @param data
 * @param start
 * @param end
 * @return calculated number
 */
function getIntFromBuffer(buffer: ByteBuffer, start: number, end: number): number {
	let sum = 0;
	let sign = 1;

	for (let i = start; i < end; i++) {
		const num = buffer[i];

		if (num < 58 && num >= 48) {
			sum = sum * 10 + (num - 48);
			continue;
		}

		if (i === start && num === 43) {
			// +
			continue;
		}

		if (i === start && num === 45) {
			// -
			sign = -1;
			continue;
		}

		if (num === 46) {
			// .
			// its a float. break here.
			break;
		}

		throw new Error('not a number: buffer[' + i + '] = ' + num);
	}

	return sum * sign;
}

/** Per-decode cursor and buffer — not shared across concurrent calls. */
class Decoder {
	position: number;
	encoding: string | null;
	data: ByteBuffer;
	bytes: number;

	constructor(data: ByteBuffer, encoding?: string | null) {
		this.position = 0;
		this.encoding = encoding || null;
		this.data = data;
		this.bytes = data.length;
	}

	next(): unknown {
		switch (this.data[this.position]) {
			case DICTIONARY_START:
				return this.dictionary();
			case LIST_START:
				return this.list();
			case INTEGER_START:
				return this.integer();
			default:
				return String(this.buffer());
		}
	}

	find(chr: number): number {
		let i = this.position;
		const c = this.data.length;
		const d = this.data;

		while (i < c) {
			if (d[i] === chr) return i;
			i++;
		}

		throw new Error(
			'Invalid data: Missing delimiter "' +
				String.fromCharCode(chr) +
				'" [0x' +
				chr.toString(16) +
				']'
		);
	}

	dictionary(): BencodeDict {
		this.position++;

		const dict: BencodeDict = {};

		while (this.data[this.position] !== END_OF_TYPE) {
			const key = String(this.buffer());
			const from = this.position;
			dict[key] = this.next();
			const to = this.position;
			if (key === 'info') {
				dict.infohashFrom = from;
				dict.infohashTo = to;
			}
		}

		this.position++;

		return dict;
	}

	list(): unknown[] {
		this.position++;

		const lst: unknown[] = [];

		while (this.data[this.position] !== END_OF_TYPE) {
			lst.push(this.next());
		}

		this.position++;

		return lst;
	}

	integer(): number {
		const end = this.find(END_OF_TYPE);
		const number = getIntFromBuffer(this.data, this.position + 1, end);

		this.position += end + 1 - this.position;

		return number;
	}

	buffer(): string | ByteBuffer {
		let sep = this.find(STRING_DELIM);
		const length = getIntFromBuffer(this.data, this.position, sep);
		sep++;
		const end = sep + length;

		this.position = end;

		return this.encoding ? this.data.toString(this.encoding, sep, end) : this.data.slice(sep, end);
	}
}

/**
 * Decodes bencoded data.
 *
 * @param data
 * @param start (optional)
 * @param end (optional)
 * @param encoding (optional)
 * @return decoded value
 */
function decode(
	data: ArrayBuffer | ByteBuffer,
	start?: number | string | null,
	end?: number | string | null,
	encoding?: string | null
): BencodeDict | null {
	if (data == null) {
		return null;
	}

	const input = data instanceof Uint8Array ? data : new Uint8Array(data);
	if (input.length === 0) {
		return null;
	}

	const resolvedEncoding =
		encoding ?? (typeof start === 'string' ? start : typeof end === 'string' ? end : null);
	const startOffset = typeof start === 'number' ? start : undefined;
	const endOffset = typeof end === 'number' ? end : undefined;

	const buf = !Buffer.isBuffer(data)
		? Buffer.from(data as ArrayBuffer)
		: (data as ByteBuffer).slice(startOffset, endOffset);

	return new Decoder(buf as ByteBuffer, resolvedEncoding).next() as BencodeDict;
}

export default decode;
