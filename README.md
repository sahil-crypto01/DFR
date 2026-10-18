# Digital Forensic Readiness Framework

A full-stack Digital Forensic Readiness Framework with a FastAPI backend and React (Vite) frontend.

---

## Project Structure

```
forensic_project/
├── backend/
│   ├── app/                    # FastAPI application & collectors
│   │   ├── api/                # API route controllers
│   │   ├── collector/          # Forensic data collectors
│   │   ├── database/           # MongoDB configuration
│   │   └── security/           # Hashing and encryption
│   ├── requirements.txt        # Python dependencies
│   ├── Procfile                # Web process definition
│   ├── .env.example            # Backend environment template
│   ├── create_admin.py         # Seed admin user
│   └── reset_admin.py          # Reset admin credentials
├── frontend/
│   ├── src/                    # React frontend components & pages
│   ├── package.json            # Frontend dependencies & scripts
│   ├── vercel.json             # Vercel SPA routing rewrite config
│   ├── vite.config.js          # Vite bundler configuration
│   └── .env.example            # Frontend environment template
├── render.yaml                 # Render Blueprint specification
└── README.md
```

---

## 1. Deploying Backend to Render

1. Create a new **Web Service** on [Render](https://render.com).
2. Connect your GitHub repository.
3. Configure the service settings:
   - **Root Directory**: `backend`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.api.main:app --host 0.0.0.0 --port $PORT`
4. Set the Environment Variables under **Environment**:
   - `MONGODB_URI`: `<Your MongoDB Atlas connection string>`
   - `ALLOWED_ORIGINS`: `https://<your-frontend-project>.vercel.app` (or leave empty / `*` to allow all)
   - `PYTHON_VERSION`: `3.12.0`
5. Click **Deploy Web Service**. Copy the backend URL (e.g. `https://forensic-backend.onrender.com`).

*(Optional)* You can also deploy via Render Blueprints using the included [`render.yaml`](render.yaml).

---

## 2. Deploying Frontend to Vercel

1. Import your repository in [Vercel](https://vercel.com).
2. Configure project settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable:
   - `VITE_API_BASE_URL`: `https://<your-render-backend-url>.onrender.com`
4. Click **Deploy**.

---

## Local Development

### Backend
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # configure MONGODB_URI
python create_admin.py # optional: create default admin
uvicorn app.api.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env   # defaults to http://127.0.0.1:8000
npm run dev
```
