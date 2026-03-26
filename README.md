# 📦 Inventory Manager

A clean, fast desktop inventory management app built with Electron.js. Runs on **Windows** and **Linux**.

---

## Features

- **Products** — Add, edit, delete products with SKU, category, unit, cost & sell price
- **Stock Entry** — Add stock, record sales, returns, damages, removals, or manual adjustments
- **History** — Full audit trail of every stock change with filters
- **Dashboard** — At-a-glance stats: total products, total units, low stock alerts, out-of-stock count
- **Low Stock Alerts** — Configurable per-product alert threshold
- **Persistent Storage** — SQLite database stored in your OS user data folder (no cloud, no internet)

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- npm (comes with Node.js)

---

## Setup & Run

```bash
# 1. Go into the project folder
cd inventory-app

# 2. Install dependencies
npm install

# 3. Run the app
npm start
```

---

## Build for Distribution

```bash
# Build for Linux (.AppImage + .deb)
npm run build:linux

# Build for Windows (.exe installer + portable)
npm run build:win

# Build for both
npm run build
```

Built files will appear in the `dist/` folder.

> **Note:** To build Windows `.exe` on Linux, you'll need Wine installed.
> To build Linux on Windows, use WSL.

---

## Data Storage

Your inventory database is stored at:
- **Linux:** `~/.config/inventory-manager/inventory.db`
- **Windows:** `C:\Users\<You>\AppData\Roaming\inventory-manager\inventory.db`

Back up this file to preserve your data.

---

## Project Structure

```
inventory-app/
├── main.js          # Electron main process + SQLite database
├── preload.js       # Secure IPC bridge
├── package.json     # Dependencies + build config
└── src/
    ├── index.html   # App layout
    ├── styles.css   # Dark theme UI
    └── app.js       # Renderer logic
```

---

## Stock Operation Types

| Type    | Description                            |
|---------|----------------------------------------|
| Add     | New stock received / purchased         |
| Sell    | Items sold (deducts from stock)        |
| Return  | Customer return (adds back to stock)   |
| Damage  | Damaged/expired items (deducts)        |
| Remove  | Manual removal (deducts)               |
| Adjust  | Set stock to a specific number         |
