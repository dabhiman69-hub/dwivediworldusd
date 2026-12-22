# Dwivedi's Drive — Complete Online Multiplayer Package (Render Ready)

## Included Files
- `package.json` — Node.js dependencies (`express`, `cors`, `socket.io`) and `npm start` script
- `server.js` — Node.js + Socket.io multiplayer server (also serves `public/index.html` on the same URL)
- `public/index.html` — Full 3D game (`v13`) with built-in Socket.io multiplayer, player names, live online counter, and map dots
- `render.yaml` — Render Web Service auto-config
- `.gitignore` — Keeps `node_modules/` out of GitHub
- `README.md` — This setup guide

---

## Why Render Shows "Cannot find package.json" (IMPORTANT!)
Render looks for `package.json` directly in the **root (top level)** of your GitHub repository.
This error happens if:
1. You uploaded the `.zip` file itself to GitHub instead of extracting it first, OR
2. You dragged the extracted outer folder (e.g. `dwivedi_drive_complete_render/`) onto GitHub so `package.json` ended up inside a subfolder instead of the root.

---

## Step-by-Step Deployment (100% Free on GitHub + Render)

### Step 1: Extract the ZIP
1. Right-click `dwivedi_drive_complete_render.zip` -> **Extract All**.
2. Open the extracted folder. Inside, you MUST see:
   - `package.json`
   - `server.js`
   - `render.yaml`
   - `README.md`
   - `.gitignore`
   - `public` (folder containing `index.html`)

### Step 2: Upload the INSIDE Files to GitHub (NOT the .zip!)
1. Go to https://github.com -> **New repository** (e.g. `dwivedi-drive-online`) -> **Create repository**.
2. Click **uploading an existing file** (or **Add file -> Upload files**).
3. Open your extracted folder, press **Ctrl + A** to select ALL 5 files + the `public` folder inside it, and drag them into GitHub.
   - **Check:** On your GitHub repo page, `package.json` and `server.js` must appear directly in the main file list (NOT inside another folder!).
4. Click **Commit changes**.

### Step 3: Deploy on Render
1. Go to https://render.com -> **New + -> Web Service** -> select your GitHub repo.
2. Verify settings:
   - **Language / Runtime:** `Node`
   - **Root Directory:** leave **BLANK** (unless `package.json` is inside a subfolder, in which case type that exact folder name)
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
3. Click **Deploy Web Service**.
4. Wait ~2 minutes until status turns **Live**. Open your Render link (e.g. `https://dwivedi-drive-online.onrender.com`) and share it with friends — everyone joins the same live 3D city automatically!

### Local Testing (Optional, if Node.js is installed on PC)
```bash
npm install
npm start
```
Then open `http://localhost:3000` in two browser tabs to test multiplayer locally.
