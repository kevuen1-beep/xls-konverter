"""
XLS/DOC → XLSX konverter
Flask backend med LibreOffice + python-docx for robust filkonvertering.
"""

import os
import subprocess
import tempfile
import zipfile
import shutil
from pathlib import Path

from flask import Flask, request, send_file, jsonify
from flask_cors import CORS
import xml.etree.ElementTree as ET
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

app = Flask(__name__, static_folder="static", static_url_path="")
CORS(app)

ALLOWED_EXTENSIONS = {".xls", ".xlsx", ".doc", ".docx"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def get_cell_text(tc: ET.Element) -> str:
    """Hent all tekst fra en Word-tabellcelle."""
    return "".join(t.text or "" for t in tc.findall(f".//{{{W}}}t")).strip()


def is_bold(tc: ET.Element) -> bool:
    """Sjekk om cellen har fet tekst."""
    return tc.find(f".//{{{W}}}rPr/{{{W}}}b") is not None


def get_row_color(tr: ET.Element) -> str | None:
    """Hent eventuell bakgrunnsfarge på en rad."""
    shd = tr.find(f".//{{{W}}}trPr/{{{W}}}shd")
    if shd is not None:
        fill = shd.get(f"{{{W}}}fill") or shd.get("fill")
        if fill and fill != "auto" and fill != "FFFFFF":
            return fill
    return None


def parse_docx_tables(docx_path: str) -> openpyxl.Workbook:
    """Parser tabeller fra et DOCX-dokument til en openpyxl Workbook."""
    with zipfile.ZipFile(docx_path, "r") as z:
        with z.open("word/document.xml") as f:
            tree = ET.parse(f)
            root = tree.getroot()

    body = root.find(f"{{{W}}}body")
    tables = body.findall(f".//{{{W}}}tbl")

    if not tables:
        raise ValueError("Ingen tabeller funnet i dokumentet")

    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    header_fill = PatternFill("solid", fgColor="1F3864")
    header_font = Font(name="Arial", bold=True, color="FFFFFF", size=10)
    bold_font = Font(name="Arial", bold=True, size=10)
    normal_font = Font(name="Arial", size=10)
    center = Alignment(horizontal="center", vertical="center")

    for t_idx, tbl in enumerate(tables):
        rows = tbl.findall(f"{{{W}}}tr")
        sheet_name = f"Tabell {t_idx + 1}" if len(tables) > 1 else "Telefonliste"
        ws = wb.create_sheet(title=sheet_name)

        for r_idx, tr in enumerate(rows, 1):
            cells = tr.findall(f"{{{W}}}tc")
            row_color = get_row_color(tr)

            for c_idx, tc in enumerate(cells, 1):
                text = get_cell_text(tc)
                bold = is_bold(tc)
                cell = ws.cell(row=r_idx, column=c_idx, value=text)

                if r_idx == 1:
                    cell.font = header_font
                    cell.fill = header_fill
                    cell.alignment = center
                elif bold:
                    cell.font = bold_font
                else:
                    cell.font = normal_font

                if row_color and r_idx > 1:
                    try:
                        cell.fill = PatternFill("solid", fgColor=row_color.upper().lstrip("#"))
                    except Exception:
                        pass

        # Auto-kolonnebredde
        for col in ws.columns:
            max_len = max((len(str(c.value or "")) for c in col), default=0)
            ws.column_dimensions[get_column_letter(col[0].column)].width = min(max_len + 4, 45)

    return wb


def convert_with_libreoffice(input_path: str, output_dir: str) -> str:
    """Bruk LibreOffice til å konvertere til DOCX."""
    result = subprocess.run(
        ["libreoffice", "--headless", "--convert-to", "docx", input_path, "--outdir", output_dir],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if result.returncode != 0:
        raise RuntimeError(f"LibreOffice feilet: {result.stderr or result.stdout}")

    stem = Path(input_path).stem
    docx_path = os.path.join(output_dir, stem + ".docx")
    if not os.path.exists(docx_path):
        raise RuntimeError("LibreOffice produserte ingen output-fil")
    return docx_path


@app.route("/")
def index():
    return app.send_static_file("index.html")


@app.route("/convert", methods=["POST"])
def convert():
    if "file" not in request.files:
        return jsonify({"error": "Ingen fil mottatt"}), 400

    file = request.files["file"]
    filename = file.filename or ""
    ext = Path(filename).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        return jsonify({"error": f"Filtype '{ext}' støttes ikke"}), 400

    if request.content_length and request.content_length > MAX_FILE_SIZE:
        return jsonify({"error": "Filen er for stor (maks 10 MB)"}), 413

    with tempfile.TemporaryDirectory() as tmpdir:
        # Lagre opplastet fil med enkel filnavn
        safe_name = "input" + ext
        input_path = os.path.join(tmpdir, safe_name)
        file.save(input_path)

        try:
            # --- XLSX — pass gjennom direkte ---
            if ext == ".xlsx":
                wb = openpyxl.load_workbook(input_path)

            # --- DOCX — parser tabeller direkte ---
            elif ext == ".docx":
                wb = parse_docx_tables(input_path)

            # --- XLS eller DOC (OLE2) — konverter via LibreOffice → docx ---
            else:
                # Prøv først som Excel via openpyxl
                if ext == ".xls":
                    try:
                        import pandas as pd
                        sheets = pd.read_excel(input_path, sheet_name=None, engine="xlrd")
                        wb = openpyxl.Workbook()
                        wb.remove(wb.active)
                        for sname, df in sheets.items():
                            ws = wb.create_sheet(title=sname[:31])
                            for row in [df.columns.tolist()] + df.values.tolist():
                                ws.append([str(v) if v != v else (v if not isinstance(v, float) else v) for v in row])
                    except Exception:
                        # Fallback: LibreOffice → docx → parse tabeller
                        docx_path = convert_with_libreoffice(input_path, tmpdir)
                        wb = parse_docx_tables(docx_path)
                else:
                    # .doc
                    docx_path = convert_with_libreoffice(input_path, tmpdir)
                    wb = parse_docx_tables(docx_path)

            # Telle rader/kolonner for respons-metadata
            total_rows = 0
            total_cols = 0
            for sn in wb.sheetnames:
                ws = wb[sn]
                total_rows += ws.max_row
                total_cols = max(total_cols, ws.max_column)

            # Lagre XLSX
            output_name = Path(filename).stem + ".xlsx"
            output_path = os.path.join(tmpdir, output_name)
            wb.save(output_path)

            return send_file(
                output_path,
                as_attachment=True,
                download_name=output_name,
                mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )

        except Exception as e:
            return jsonify({"error": str(e)}), 500


@app.route("/health")
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
