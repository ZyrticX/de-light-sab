# Fresh Market App - מערכת ניהול שוק טרי

מערכת ניהול מלאה לעסקי פירות וירקות, כולל ניהול לקוחות, הזמנות, מוצרים, נהגים ומסלולי משלוח.

## 🚀 התקנה

### 1. התקנת Dependencies

```bash
npm install
```

### 2. הגדרת משתני סביבה

צור קובץ `.env` בתיקייה הראשית:

```env
VITE_SUPABASE_URL=https://mtntxvnfzmvflwfstnxk.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. הרצה

```bash
npm run dev
```

## 📦 טבלאות ב-Supabase

המערכת משתמשת בטבלאות הבאות:

| טבלה | תיאור |
|------|-------|
| `customers` | לקוחות ורשתות |
| `products` | מוצרים (פירות וירקות) |
| `orders` | הזמנות |
| `drivers` | נהגים |
| `routes` | מסלולי משלוח |
| `purchases` | רכישות מספקים |
| `wastage` | דיווחי פחת |
| `loading_points` | נקודות העמסה |
| `price_closings` | סגירות מחיר |
| `driver_payments` | תשלומי נהגים |
| `driver_work_logs` | יומן עבודה נהגים |
| `route_map_data` | נתוני מפה למסלולים |

## 🔧 Scripts

```bash
npm run dev       # הרצה בסביבת פיתוח
npm run build     # בנייה לפרודקשן
npm run preview   # תצוגה מקדימה של הבנייה
npm run lint      # בדיקת קוד
npm run lint:fix  # תיקון אוטומטי של בעיות
```

## 🏗️ טכנולוגיות

- **React 18** - ספריית UI
- **Vite** - Build tool
- **Supabase** - Backend & Database
- **TailwindCSS** - Styling
- **Radix UI** - UI Components
- **React Query** - Data fetching
- **React Router** - Routing
- **Recharts** - Charts
- **Leaflet** - Maps

## 📱 תכונות עיקריות

- ✅ ניהול לקוחות וסניפים
- ✅ ניהול הזמנות
- ✅ ניהול מוצרים ומחירים
- ✅ ניהול נהגים ומסלולים
- ✅ מעקב רכישות וספקים
- ✅ דיווח פחת
- ✅ תשלומי נהגים
- ✅ דוחות וסטטיסטיקות
- ✅ מפות ומסלולי נסיעה

## 🚀 העלאה ל-Lovable

1. צור פרויקט חדש ב-Lovable
2. חבר את מאגר ה-Supabase שלך
3. הגדר את משתני הסביבה
4. העלה את הקוד

## 📄 רישיון

MIT
