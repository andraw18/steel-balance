import tempfile
import unittest
from pathlib import Path

from build import CacheReferences
from check_site import check


class SiteChecks(unittest.TestCase):
    def test_links_and_anchor(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "index.html").write_text('<a href="detail.html#video">Video</a>')
            (root / "detail.html").write_text('<video id="video" src="demo.mp4"></video>')
            (root / "demo.mp4").write_bytes(b"video")
            check(root)
            (root / "demo.mp4").unlink()
            with self.assertRaisesRegex(ValueError, "missing file"):
                check(root)

    def test_duplicate_ids(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "index.html").write_text('<p id="same"></p><p id="same"></p>')
            with self.assertRaisesRegex(ValueError, "Duplicate id"):
                check(root)

    def test_cache_version_only_local_code(self):
        parser = CacheReferences("release-123")
        parser.feed('<link href="./styles.css?v=47"><script src="./script.js?v=15"></script>'
                    '<script src="https://example.com/script.js"></script><img src="./photo.jpg">')
        self.assertEqual(parser.replacements, {
            "./styles.css?v=47": "./styles.css?v=release-123",
            "./script.js?v=15": "./script.js?v=release-123",
        })


if __name__ == "__main__":
    unittest.main()
