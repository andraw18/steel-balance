#!/usr/bin/env python3
"""Prepare media and page payloads separately for assets-first deployment."""

import argparse
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from check_site import ROOT, check


class CacheReferences(HTMLParser):
    def __init__(self, version):
        super().__init__(convert_charrefs=True)
        self.version = version
        self.replacements = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        value = attrs.get("src") if tag == "script" else attrs.get("href") if tag == "link" else None
        if not value:
            return
        url = urlsplit(value)
        if not url.scheme and url.path in ("./styles.css", "./script.js"):
            self.replacements[value] = urlunsplit(("", "", url.path, "v=" + self.version, url.fragment))


def build(version):
    if not re.fullmatch(r"[a-zA-Z0-9._-]{1,64}", version):
        raise ValueError("Invalid release version")
    check()
    output = ROOT / "dist"
    if output.exists():
        shutil.rmtree(output)
    pages = output / "root"
    pages.mkdir(parents=True)
    shutil.copytree(ROOT / "assets", output / "assets", ignore=shutil.ignore_patterns(".DS_Store", "Thumbs.db"))
    for path in sorted(ROOT.glob("*.html")):
        source = path.read_text(encoding="utf-8")
        references = CacheReferences(version)
        references.feed(source)
        for old, new in references.replacements.items():
            source = source.replace(old, new)
        (pages / path.name).write_text(source, encoding="utf-8")
    for name in ("styles.css", "script.js"):
        shutil.copy2(ROOT / name, pages / name)
    (pages / "deploy-version.txt").write_text(version + "\n", encoding="ascii")
    print("Release prepared in dist/assets and dist/root")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", required=True)
    build(parser.parse_args().version)
