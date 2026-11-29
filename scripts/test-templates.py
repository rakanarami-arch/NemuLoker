"""Verify both shipped assets and round-trip an edit in memory (Python 3)."""
from io import BytesIO
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile

TEMPLATES = Path(__file__).resolve().parents[1] / "public" / "templates"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


class TemplateTests(unittest.TestCase):
    def check_variant(self, slug, required):
        with ZipFile(TEMPLATES / (slug + ".docx")) as archive:
            self.assertIsNone(archive.testzip())
            types = ET.fromstring(archive.read("[Content_Types].xml"))
            self.assertIn("wordprocessingml.document.main+xml", str([x.attrib for x in types]))
            relationships = ET.fromstring(archive.read("_rels/.rels"))
            part = next(r.attrib["Target"] for r in relationships
                        if r.attrib["Type"].endswith("/officeDocument"))
            root = ET.fromstring(archive.read(part))
            body = root.find(W + "body")
            paragraphs = body.findall(W + "p")
            texts = ["".join(p.itertext()) for p in paragraphs]
            for phrase in required:
                self.assertIn(phrase, "\n".join(texts))
            self.assertEqual(body.find(".//" + W + "pgSz").get(W + "h"), "16838")
            self.assertEqual(body.find(".//" + W + "cols").get(W + "num"), "1")
            self.assertFalse(body.findall(".//" + W + "tbl"))
            name = root.find(".//" + W + "t")
            self.assertEqual(name.text, "[Nama lengkap]")
            name.text = "Pelamar Demo"
            optional = next(i for i, text in enumerate(texts) if "(opsional)" in text)
            for line in paragraphs[optional:optional + 2]:
                body.remove(line)
            edited = BytesIO()
            with ZipFile(edited, "w", ZIP_DEFLATED) as saved:
                for entry in archive.namelist():
                    saved.writestr(entry, ET.tostring(root) if entry == part else archive.read(entry))
        with ZipFile(edited) as reopened:
            self.assertIsNone(reopened.testzip())
            text = "".join(ET.fromstring(reopened.read(part)).itertext())
            self.assertIn("Pelamar Demo", text)
            self.assertNotIn("[Nama lengkap]", text)
            self.assertNotIn("(opsional)", text)

    def test_active_student(self):
        self.check_variant("siswa-aktif", ["Kelas", "Perkiraan lulus", "Kegiatan dan proyek sekolah", "Ketersediaan"])

    def test_graduate(self):
        self.check_variant("lulusan-baru", ["Tahun lulus", "Pengalaman dan proyek", "Pelatihan atau sertifikat"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
