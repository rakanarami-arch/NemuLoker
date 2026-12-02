import { readZip, writeZip } from "./cv-zip.mjs";
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument";
const MAIN = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";
const invalid = () => { throw Error("DOCX tidak dapat diproses."); };
const xml = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

export function writeDocx(blocks) {
  if (!Array.isArray(blocks) || !blocks.length || blocks.length > 256 || blocks.some(text => typeof text !== "string" || !text.length || text.length > 5000 || !text.isWellFormed() || /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/.test(text)) || blocks.reduce((n, text) => n + text.length, 0) > 48000) invalid();
  const document = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${W}"><w:body>${blocks.map(text => `<w:p><w:r><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`).join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:cols w:num="1"/></w:sectPr></w:body></w:document>`;
  const types = `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="${MAIN}"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE}" Target="word/document.xml"/></Relationships>`;
  return writeZip([["[Content_Types].xml", types], ["_rels/.rels", rels], ["word/document.xml", document]]);
}

export async function readDocx(bytes) {
  const { DOMParser } = await import("@xmldom/xmldom");
  const files = readZip(bytes), documents = new Map();
  let complete = true;
  for (const [name, data] of files) {
    if (["vbaproject", "activex", "embeddings/", "customui/"].some(part => name.toLowerCase().includes(part))) invalid();
    if (/\.(xml|rels)$/i.test(name)) {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
      if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(text)) invalid();
      let depth = 0, elements = 0;
      for (const token of text.matchAll(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]*>/g)) {
        if (/^<\//.test(token[0])) depth--;
        else if (!/^<[!?]/.test(token[0])) { elements++; if (!/\/>$/.test(token[0])) depth++; }
        if (depth > 128 || elements > 50000) invalid();
      }
      const doc = new DOMParser({ onError: () => invalid() }).parseFromString(text, "application/xml");
      if (!doc?.documentElement) invalid();
      documents.set(name, doc);
      const nodes = doc.getElementsByTagName("*");
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes.item(i);
        if (node.getAttribute("TargetMode") === "External") {
          if (!node.getAttribute("Type")?.endsWith("/hyperlink") || !/^(https?:|mailto:)/i.test(node.getAttribute("Target") || "")) invalid();
          complete = false;
        }
        if (node.namespaceURI === W && ["fldSimple", "instrText", "altChunk", "object"].includes(node.localName)) invalid();
      }
    } else if (name.startsWith("word/media/")) {
      if (!/\.(png|jpe?g|gif)$/i.test(name)) invalid();
      complete = false;
    } else if (!name.endsWith("/")) invalid();
    if (/^word\/(header|footer|footnotes|endnotes|comments)/.test(name)) complete = false;
  }
  const types = documents.get("[Content_Types].xml"), relationships = documents.get("_rels/.rels"), doc = documents.get("word/document.xml");
  if (!types || !relationships || !doc) invalid();
  const has = (root, predicate) => Array.from(root.getElementsByTagName("*")).some(predicate);
  if (!has(types, node => node.getAttribute("PartName") === "/word/document.xml" && node.getAttribute("ContentType") === MAIN)) invalid();
  if (!has(relationships, node => node.getAttribute("Type") === OFFICE && node.getAttribute("Target")?.replace(/^\//, "") === "word/document.xml")) invalid();
  const root = doc.documentElement, body = doc.getElementsByTagNameNS(W, "body").item(0);
  if (root.namespaceURI !== W || root.localName !== "document" || !body || body.parentNode !== root) invalid();
  for (let child = body.firstChild; child; child = child.nextSibling) if (child.nodeType === 1 && (child.namespaceURI !== W || !["p", "sectPr"].includes(child.localName))) complete = false;
  for (const name of ["drawing", "del", "pict", "txbxContent", "sym", "sdt"]) if (doc.getElementsByTagNameNS(W, name).length) complete = false;
  const blocks = [];
  for (const paragraph of Array.from(body.getElementsByTagNameNS(W, "p"))) {
    let text = "";
    for (const node of Array.from(paragraph.getElementsByTagName("*"))) {
      if (node.namespaceURI !== W) continue;
      if (node.localName === "t") text += node.textContent || "";
      else if (["tab", "br"].includes(node.localName)) text += " ";
    }
    if (text.trim()) blocks.push(text.trim());
  }
  if (blocks.length > 256 || blocks.some(text => text.length > 5000) || blocks.reduce((n, text) => n + text.length, 0) > 48000) invalid();
  return { blocks, complete };
}
