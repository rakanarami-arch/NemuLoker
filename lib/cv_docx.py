"""Bounded OOXML reader and single-column writer. All CV data travels through pipes."""
import io
import json
import sys
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
from xml.etree import ElementTree as ET

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R = "http://schemas.openxmlformats.org/package/2006/relationships"
C = "http://schemas.openxmlformats.org/package/2006/content-types"
MAIN = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"
OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"
ET.register_namespace("w", W)


def w(name):
    return "{%s}%s" % (W, name)


def parse_xml(blob):
    # Only UTF-8 OOXML; refuse entity definitions before invoking the XML parser.
    text = blob.decode("utf-8-sig")
    if "<!DOCTYPE" in text.upper() or "<!ENTITY" in text.upper():
        raise ValueError()
    return ET.fromstring(text)


def read_doc(blob):
    with ZipFile(io.BytesIO(blob)) as archive:
        files = archive.infolist()
        if len(files) > 160 or sum(x.file_size for x in files) > 12 * 1024 * 1024:
            raise ValueError()
        names = set()
        documents = {}
        complete = True
        for entry in files:
            name = entry.filename
            if (name.lower() in names or name.startswith("/") or ".." in name.split("/")
                    or "\\" in name or ":" in name or entry.flag_bits & 1
                    or entry.compress_type not in (ZIP_DEFLATED, ZIP_STORED)):
                raise ValueError()
            names.add(name.lower())
            if any(s in name.lower() for s in ["vbaproject", "activex", "embeddings/", "customui/"]):
                raise ValueError()
            if name.lower().endswith((".xml", ".rels")):
                root = parse_xml(archive.read(entry))
                documents[name] = root
                for elem in root.iter():
                    if elem.get("TargetMode") == "External":
                        # Passive web links in DOCX are never resolved.
                        if not (elem.get("Type", "").endswith("/hyperlink")
                                and elem.get("Target", "").lower().startswith(("https://", "http://", "mailto:"))):
                            raise ValueError()
                        complete = False
                    if elem.tag in (w("fldSimple"), w("instrText"), w("altChunk"), w("object")):
                        raise ValueError()
            elif name.startswith("word/media/"):
                if not name.lower().endswith((".png", ".jpeg", ".jpg", ".gif")):
                    raise ValueError()
                complete = False
            elif not name.endswith("/"):
                raise ValueError()
            if name.startswith(("word/header", "word/footer", "word/footnotes", "word/endnotes", "word/comments")):
                complete = False
        if not any(e.get("PartName") == "/word/document.xml" and e.get("ContentType") == MAIN
                   for e in documents["[Content_Types].xml"]):
            raise ValueError()
        if not any(e.get("Type") == OFFICE and e.get("Target", "").lstrip("/") == "word/document.xml"
                   for e in documents["_rels/.rels"]):
            raise ValueError()
        root = documents["word/document.xml"]
        body = root.find(w("body"))
        if root.tag != w("document") or body is None:
            raise ValueError()
        blocks = []
        if any(item.tag not in (w("p"), w("sectPr")) for item in body):
            complete = False
        for paragraph in body.iter(w("p")):
            text = "".join(e.text or "" if e.tag == w("t") else " "
                           for e in paragraph.iter() if e.tag in (w("t"), w("tab"), w("br"))).strip()
            if text:
                blocks.append(text)
        if any(e.tag in (w("drawing"), w("del"), w("pict"), w("txbxContent"), w("sym"), w("sdt"))
               for e in root.iter()):
            complete = False
        if len(blocks) > 256 or sum(map(len, blocks)) > 48000 or any(len(s) > 5000 for s in blocks):
            raise ValueError()
        return {"blocks": blocks, "complete": complete}


def write_doc(blocks):
    if not isinstance(blocks, list) or not blocks or len(blocks) > 256:
        raise ValueError()
    document = ET.Element(w("document"))
    body = ET.SubElement(document, w("body"))
    for text in blocks:
        if not isinstance(text, str) or not 0 < len(text) <= 5000:
            raise ValueError()
        paragraph = ET.SubElement(body, w("p"))
        run = ET.SubElement(paragraph, w("r"))
        ET.SubElement(run, w("t")).text = text
    section = ET.SubElement(body, w("sectPr"))
    ET.SubElement(section, w("pgSz"), {w("w"): "11906", w("h"): "16838"})
    ET.SubElement(section, w("cols"), {w("num"): "1"})
    types = ET.Element("Types", xmlns=C)
    ET.SubElement(types, "Default", Extension="rels", ContentType="application/vnd.openxmlformats-package.relationships+xml")
    ET.SubElement(types, "Override", PartName="/word/document.xml", ContentType=MAIN)
    rels = ET.Element("Relationships", xmlns=R)
    ET.SubElement(rels, "Relationship", Id="rId1", Type=OFFICE, Target="word/document.xml")
    output = io.BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for path, elem in [("[Content_Types].xml", types), ("_rels/.rels", rels), ("word/document.xml", document)]:
            archive.writestr(path, ET.tostring(elem, encoding="utf-8", xml_declaration=True))
    return output.getvalue()


if __name__ == "__main__":
    try:
        blob = sys.stdin.buffer.read(5242881)
        if len(blob) > 5242880:
            raise ValueError()
        if sys.argv[1] == "read":
            sys.stdout.buffer.write(json.dumps(read_doc(blob), ensure_ascii=False).encode())
        else:
            sys.stdout.buffer.write(write_doc(json.loads(blob)))
    except Exception:
        sys.exit(1)
