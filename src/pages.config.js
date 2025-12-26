import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Customers from './pages/Customers';
import Orders from './pages/Orders';
import Drivers from './pages/Drivers';
import Purchases from './pages/Purchases';
import Wastage from './pages/Wastage';
import Reports from './pages/Reports';
import RoutePlanning from './pages/RoutePlanning';
import DriverApp from './pages/DriverApp';
import LoadingPoints from './pages/LoadingPoints';
import DriverPayments from './pages/DriverPayments';
import OrderSubmission from './pages/OrderSubmission';
import PriceClosings from './pages/PriceClosings';
import AdminSettings from './pages/AdminSettings';
import Auth from './pages/Auth';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "Products": Products,
    "Customers": Customers,
    "Orders": Orders,
    "Drivers": Drivers,
    "Purchases": Purchases,
    "Wastage": Wastage,
    "Reports": Reports,
    "RoutePlanning": RoutePlanning,
    "DriverApp": DriverApp,
    "LoadingPoints": LoadingPoints,
    "DriverPayments": DriverPayments,
    "OrderSubmission": OrderSubmission,
    "PriceClosings": PriceClosings,
    "AdminSettings": AdminSettings,
    "Auth": Auth,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};