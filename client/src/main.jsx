import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Navigate,Route,Routes,useLocation} from 'react-router-dom';
import {AuthProvider,useAuth} from './context/AuthContext.jsx';
import {LanguageToggle,LocaleProvider,LocalizedTree,useLocale} from './context/LocaleContext.jsx';
import Layout from './components/Layout.jsx';
import {AuthPage} from './pages/AuthPages.jsx';
import Wizard from './pages/Wizard.jsx';
import {MarketOverview,Competitors,Insights} from './pages/MarketPages.jsx';
import CustomerAnalytics from './pages/CustomerAnalytics.jsx';
import {Dashboard,Projects,ProjectDetail} from './pages/Dashboard.jsx';
import {Tasks,Financial,Resources} from './pages/Management.jsx';
import RetailOperations from './pages/RetailOperations.jsx';
import Sales from './pages/Sales.jsx';
import OperationalDashboard from './pages/OperationalDashboard.jsx';
import {Assistant,Notifications,Settings,Billing,Pricing,Landing} from './pages/UtilityPages.jsx';
import {Loading,PremiumLock} from './components/UI.jsx';
import './index.css';
function Protect({children}){const {user,loading}=useAuth();const loc=useLocation();if(loading)return <Loading/>;return user?children:<Navigate to="/login" state={{from:loc.pathname}} replace/>;}
function PremiumOnly({children}){const {user,loading}=useAuth();if(loading)return <Loading/>;return user?.plan==='premium'?children:<div className="p-4 md:p-7"><PremiumLock title="Premium feature" subtitle="Upgrade to Premium to access Retail Operations and Sales & Revenue."/></div>;}
function NotFound(){return <LocalizedTree><div className="p-16 text-center"><h1 className="text-5xl font-black mb-4">404</h1><p className="text-muted">Page not found</p><a href="/" className="btn btn-primary mt-6">Back Home</a></div></LocalizedTree>}
function App(){const location=useLocation();useLocale();return <AuthProvider>{!location.pathname.startsWith('/app')&&<LanguageToggle className="fixed top-4 left-1/2 -translate-x-1/2 z-[90]"/>}<Routes>
<Route path="/" element={<Landing/>}/><Route path="/pricing" element={<Pricing/>}/><Route path="/billing" element={<Protect><Billing/></Protect>}/>
<Route path="/login" element={<AuthPage/>}/><Route path="/register" element={<AuthPage mode="register"/>}/>
<Route path="/app" element={<Protect><Layout/></Protect>}>
<Route index element={<Navigate to="dashboard" replace/>}/>
<Route path="dashboard" element={<Dashboard/>}/><Route path="new" element={<Wizard/>}/>
<Route path="projects" element={<Projects/>}/><Route path="projects/:id" element={<ProjectDetail/>}/>
<Route path="market/:id" element={<MarketOverview/>}/><Route path="market/:id/competitors" element={<Competitors/>}/><Route path="market/:id/insights" element={<Insights/>}/><Route path="market/:id/customers" element={<CustomerAnalytics/>}/>
<Route path="tasks" element={<Tasks/>}/><Route path="finance" element={<Financial/>}/><Route path="resources" element={<Resources/>}/><Route path="operations" element={<PremiumOnly><RetailOperations/></PremiumOnly>}/><Route path="sales" element={<PremiumOnly><Sales/></PremiumOnly>}/><Route path="analytics" element={<OperationalDashboard/>}/>
<Route path="assistant" element={<Assistant/>}/><Route path="notifications" element={<Notifications/>}/><Route path="settings" element={<Settings/>}/>
</Route><Route path="*" element={<NotFound/>}/>
</Routes></AuthProvider>}
createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><LocaleProvider><App/></LocaleProvider></BrowserRouter></React.StrictMode>);
