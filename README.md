# 🚀 FuelFlow - Digital Fuel Management System

> Skip the queue, get fuel faster with digital tokens!

A hackathon project for AMU Petrol Pump digital transformation.

![FuelFlow Demo](https://via.placeholder.com/800x400/f97316/ffffff?text=FuelFlow+Demo)

## ✨ Features

### Customer Portal (Public)
- 🎫 Buy fuel tokens online
- 💳 Pay via UPI/Card (mock for demo)
- 📱 Get QR code instantly
- ⏱️ 60-minute token validity

### Operator Portal
- 📷 Scan QR codes with camera
- ✅ Verify and dispense fuel
- 📝 Enter daily readings (dip/totalizer)
- 📊 View recent transactions

### Supervisor Dashboard
- 📈 Real-time stock levels
- 💰 Today's revenue stats
- 🎫 Token statistics
- ⚠️ Low stock alerts

## 🛠️ Tech Stack

- **Frontend**: Next.js 14, React, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: Supabase (PostgreSQL)
- **QR Code**: qrcode, html5-qrcode
- **Deployment**: Vercel

## 📋 Quick Setup (15 minutes)

### Step 1: Clone & Install

```bash
# Clone the repo
git clone https://github.com/your-team/fuelflow.git
cd fuelflow

# Install dependencies
npm install
```

### Step 2: Setup Supabase

1. Go to [supabase.com](https://supabase.com) and create a free account
2. Create a new project (any name, any region)
3. Wait for project to be ready (~2 minutes)
4. Go to **SQL Editor** in sidebar
5. Copy contents of `supabase-schema.sql` and paste
6. Click **Run** to create all tables

### Step 3: Get Supabase Keys

1. Go to **Settings** → **API**
2. Copy these values:
   - `Project URL` → This is your SUPABASE_URL
   - `anon public` key → This is your SUPABASE_ANON_KEY

### Step 4: Configure Environment

```bash
# Create .env.local file
cp .env.example .env.local

# Edit .env.local with your values
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### Step 5: Run the App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) 🎉

## 🎮 Demo Flow

### As Customer:
1. Open homepage → Select fuel → Enter amount
2. Fill name & phone → Click "Pay"
3. See success → View QR code
4. (Show QR to operator)

### As Operator:
1. Go to `/login` → Click "Operator" demo button
2. Click "Tap to Scan QR"
3. Scan customer's QR code
4. Click "Dispense Fuel"

### As Supervisor:
1. Go to `/login` → Click "Supervisor" demo button
2. View dashboard with stats
3. See tank levels & recent tokens

## 📁 Project Structure

```
fuelflow/
├── app/
│   ├── page.tsx           # Customer portal (home)
│   ├── login/page.tsx     # Staff login
│   ├── token/[code]/      # QR display page
│   ├── operator/page.tsx  # QR scanner
│   ├── readings/page.tsx  # Daily entries
│   └── dashboard/page.tsx # Stats dashboard
├── lib/
│   ├── supabase.ts        # Database client
│   └── utils.ts           # Helper functions
├── supabase-schema.sql    # Database setup
└── README.md
```

## 🔑 Demo Credentials

No real login needed for demo! Just use the quick login buttons:

| Role | Button | Access |
|------|--------|--------|
| Operator | Blue button | Scanner + Readings |
| Supervisor | Purple button | Full Dashboard |
| Admin | Gray button | Full Dashboard |

## 📱 Pages

| URL | Description |
|-----|-------------|
| `/` | Customer token purchase |
| `/token/[code]` | QR code display |
| `/login` | Staff login |
| `/operator` | QR scanner |
| `/readings` | Daily dip entry |
| `/dashboard` | Stats & monitoring |

## 🚀 Deploy to Vercel

1. Push code to GitHub
2. Go to [vercel.com](https://vercel.com)
3. Import your repository
4. Add environment variables
5. Deploy!

## 🎯 Hackathon Checklist

- [x] Customer can buy token online
- [x] QR code generation
- [x] Operator can scan QR
- [x] Token verification & dispensing
- [x] Daily readings entry
- [x] Dashboard with stats
- [x] Tank stock levels
- [x] Mobile responsive UI

## 💡 Future Enhancements

- [ ] Real payment gateway (Razorpay)
- [ ] SMS notifications
- [ ] Monthly reports
- [ ] Approval workflows
- [ ] AI fraud detection
- [ ] Mobile app

## 👥 Team

- Your Name - Full Stack Development
- Team Member - UI/UX Design

## 📄 License

MIT License - Feel free to use!

---

Built with ❤️ for AMU Hackathon 2024
