"""Vercel Python Serverless entrypoint routing /api/* through LoveSurpriseHandler."""

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from server import LoveSurpriseHandler  # noqa: E402


class handler(LoveSurpriseHandler):
    pass
