# XLS → XLSX Konverter

Flask-app som konverterer `.xls`, `.doc`, og `.docx`-filer (inkl. Word-tabeller med feil filtype) til `.xlsx`.

## Kjør lokalt

```bash
pip install -r requirements.txt
python app.py
# Åpne http://localhost:5000
```

## Deploy til Render.com (gratis)

1. Push dette repoet til GitHub
2. Gå til [render.com](https://render.com) og logg inn
3. Klikk **New → Web Service**
4. Koble til GitHub-repoet ditt
5. Render oppdager `render.yaml` automatisk — klikk **Deploy**
6. Vent ~5 min (Docker-bygg med LibreOffice tar litt tid første gang)
7. Appen er live på `https://xls-konverter.onrender.com` (eller lignende)

## Merk om gratis tier

- Appen "sover" etter 15 min inaktivitet
- Første request etter søvn tar ~30 sek (cold start)
- 750 timer/mnd gratis — mer enn nok til intern bruk

## Stack

- **Backend**: Python / Flask + LibreOffice + openpyxl + pandas
- **Frontend**: Vanilla HTML/CSS/JS (serveres fra Flask)
- **Deploy**: Docker på Render.com
