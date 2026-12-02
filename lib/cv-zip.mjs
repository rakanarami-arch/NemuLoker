import { crc32, inflateRawSync } from "node:zlib";
const MAX_EXPANDED = 12 * 1024 * 1024;
const bad = () => { throw Error("Arsip dokumen tidak valid."); };

export function readZip(input) {
  const bytes = Buffer.from(input);
  if (bytes.length < 22 || bytes.length > 4 * 1024 * 1024) bad();
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (bytes.readUInt32LE(i) === 0x06054b50 && i + 22 + bytes.readUInt16LE(i + 20) === bytes.length) { end = i; break; }
  }
  if (end < 0 || bytes.readUInt16LE(end + 4) || bytes.readUInt16LE(end + 6)) bad();
  const count = bytes.readUInt16LE(end + 10), offset = bytes.readUInt32LE(end + 16), size = bytes.readUInt32LE(end + 12);
  if (!count || count > 160 || count !== bytes.readUInt16LE(end + 8) || offset + size !== end) bad();
  const files = new Map(), names = new Set(), ranges = [];
  let cursor = offset, expanded = 0;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) bad();
    const flags = bytes.readUInt16LE(cursor + 8), method = bytes.readUInt16LE(cursor + 10);
    const checksum = bytes.readUInt32LE(cursor + 16), packed = bytes.readUInt32LE(cursor + 20), unpacked = bytes.readUInt32LE(cursor + 24);
    const nameLength = bytes.readUInt16LE(cursor + 28), extraLength = bytes.readUInt16LE(cursor + 30), commentLength = bytes.readUInt16LE(cursor + 32);
    const local = bytes.readUInt32LE(cursor + 42), next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > end || flags & 0x2041 || ![0, 8].includes(method) || bytes.readUInt16LE(cursor + 34)) bad();
    const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = new TextDecoder("utf-8", { fatal: true }).decode(nameBytes), key = name.normalize("NFC").toLowerCase();
    if (!name || /[\\:\0]/.test(name) || name.startsWith("/") || name.split("/").includes("..") || names.has(key)) bad();
    names.add(key); expanded += unpacked;
    if (expanded > MAX_EXPANDED || unpacked > MAX_EXPANDED || packed > bytes.length || local + 30 > offset) bad();
    if (bytes.readUInt32LE(local) !== 0x04034b50 || bytes.readUInt16LE(local + 6) !== flags || bytes.readUInt16LE(local + 8) !== method) bad();
    const localNameLength = bytes.readUInt16LE(local + 26), localExtra = bytes.readUInt16LE(local + 28);
    if (localNameLength !== nameLength || !bytes.subarray(local + 30, local + 30 + localNameLength).equals(nameBytes)) bad();
    const start = local + 30 + localNameLength + localExtra, stop = start + packed;
    if (start > offset || stop > offset || ranges.some(([a, b]) => local < b && stop > a)) bad();
    ranges.push([local, stop]);
    const compressed = bytes.subarray(start, stop);
    const data = method === 0 ? compressed : inflateRawSync(compressed, { maxOutputLength: unpacked + 1 });
    if (data.length !== unpacked || crc32(data) !== checksum) bad();
    files.set(name, data); cursor = next;
  }
  if (cursor !== end) bad();
  return files;
}

export function writeZip(entries) {
  const local = [], central = [];
  let offset = 0;
  for (const [path, value] of entries) {
    const name = Buffer.from(path), data = Buffer.from(value), checksum = crc32(data), header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x0800, 6); header.writeUInt16LE(0x21, 12);
    header.writeUInt32LE(checksum, 14); header.writeUInt32LE(data.length, 18); header.writeUInt32LE(data.length, 22); header.writeUInt16LE(name.length, 26);
    local.push(header, name, data);
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50); record.writeUInt16LE(20, 4); record.writeUInt16LE(20, 6); record.writeUInt16LE(0x0800, 8); record.writeUInt16LE(0x21, 14);
    record.writeUInt32LE(checksum, 16); record.writeUInt32LE(data.length, 20); record.writeUInt32LE(data.length, 24); record.writeUInt16LE(name.length, 28); record.writeUInt32LE(offset, 42);
    central.push(record, name); offset += header.length + name.length + data.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, directory, end]);
}
