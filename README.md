# Stock Dashboard  

A responsive stock dashboard built with **React + TypeScript**, **TailwindCSS**, **shadcn/ui**, and **Recharts**.  
It fetches live quotes and intraday data from [Finnhub](https://finnhub.io/) and provides a simple, elegant interface to track stock performance in real time.  

---

## Features  
- **Auto-refresh** stock quotes every 60 seconds  
- Add/remove stock symbols (persisted in `localStorage`)  
- Interactive **intraday line chart** for selected stock  
- Sortable market overview table (symbol, price, % change, last update)  
- Modern UI using **shadcn/ui + Tailwind**  
- Client-side only, no backend required  

---

## Demo  
Deploy easily on **Vercel**, **Netlify**, or **GitHub Pages**.  
Deployed on: https://challenge-peach-rho.vercel.app/
---

## 🛠️ Tech Stack  
- **React (TypeScript)**  
- **shadcn/ui** (Cards, Tables, Inputs, Selects, Buttons, Badges)  
- **TailwindCSS**  
- **Recharts** (for charts)  
- **Finnhub API** (quotes & intraday prices)  

---

## Installation  

```bash
# Clone repo
git clone https://github.com/your-username/stock-dashboard.git
cd stock-dashboard

# Install dependencies
npm install

# Start dev server
npm run dev
```

---

## API Key Setup  

This app uses [Finnhub](https://finnhub.io/) for market data.  
1. Sign up for a free account on Finnhub  
2. Copy your API token  
3. Replace the token in the code:  

```ts
const FINNHUB_KEY = "your_api_key_here";
```

---

## Usage  

- Enter a comma-separated list of stock symbols (e.g. `AAPL, MSFT, NVDA`)  
- Click any symbol in the table to view its **intraday chart**  
- Use the **Reload** button for manual refresh  
- Sorting is available by clicking table headers  

---

## License  
MIT License. Feel free to use and modify.  


