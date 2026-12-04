#!/usr/bin/env python3
"""Check local HTML links and media without third-party dependencies."""

import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
REFERENCE_ATTRIBUTES = {"src", "href", "poster", "data-src", "data-poster", "data-recording"}


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = set()
        self.references = []
        self.errors = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        identifier = attrs.get("id")
        if identifier:
            if identifier in self.ids:
                self.errors.append("Duplicate id: " + identifier)
            self.ids.add(identifier)
        for name in REFERENCE_ATTRIBUTES:
            value = attrs.get(name)
            if value:
                self.references.append((name, value))


def check(root=ROOT):
    pages = {}
    errors = []
    for path in sorted(root.glob("*.html")):
        page = Page()
        page.feed(path.read_text(encoding="utf-8"))
        pages[path.resolve()] = page
        errors.extend(path.name + ": " + error for error in page.errors)
    if not pages:
        errors.append("No HTML pages found")
    for path, page in pages.items():
        for attr, reference in page.references:
            url = urlsplit(reference)
            if url.scheme or url.netloc:
                continue
            target = (path.parent / unquote(url.path)).resolve() if url.path else path
            if not target.is_relative_to(root.resolve()):
                errors.append(path.name + ": reference leaves site root: " + reference)
            elif not target.is_file():
                errors.append(path.name + ": missing file: " + reference)
            elif attr == "href" and url.fragment and target in pages:
                if unquote(url.fragment) not in pages[target].ids:
                    errors.append(path.name + ": missing anchor: " + reference)
    if errors:
        raise ValueError("\n".join(errors))
    print("Validated {} HTML pages and their local links/media".format(len(pages)))


if __name__ == "__main__":
    try:
        check()
    except ValueError as error:
        print(error, file=sys.stderr)
        sys.exit(1)
