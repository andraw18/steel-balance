#!/usr/bin/env python3
"""Refuse to deploy unless the scoped FTPS root contains the existing site."""

import ftplib
import os
import ssl
from io import BytesIO


def check_host():
    with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=60) as ftp:
        ftp.connect(os.environ["FTP_SERVER"], 21)
        ftp.login(os.environ["FTP_USERNAME"], os.environ["FTP_PASSWORD"])
        ftp.prot_p()
        ftp.cwd(os.environ["FTP_SERVER_DIR"])
        names = {name.rstrip("/").split("/")[-1] for name in ftp.nlst()}
        if not {"index.html", "styles.css", "assets"}.issubset(names):
            raise RuntimeError("The FTP directory is not the existing Steel Balance site")
        source = BytesIO()
        ftp.retrbinary("RETR index.html", source.write)
        if not any(marker in source.getvalue().lower() for marker in (b"steel balance", b"hang forge")):
            raise RuntimeError("The FTP index does not identify the expected site")
    print("FTPS certificate, scoped login and existing site verified")


if __name__ == "__main__":
    check_host()
