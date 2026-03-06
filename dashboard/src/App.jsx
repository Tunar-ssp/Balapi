import React, { useEffect } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { usePoolStore } from './store/usePoolStore';
import Overview from './pages/Overview';
import KeysPage from './pages/Keys';
import CachePage from './pages/Cache';
import ChatPage from './pages/Chat';
import SettingsPage from './pages/Settings';
import { Server, Key, Database, Settings, MessageSquare, LayoutDashboard, X, Menu } from 'lucide-react';
import classNames from 'classnames';
import { motion, AnimatePresence } from 'framer-motion';

const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
};

function AnimatedPage({ children }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="h-full"
    >
      {children}
    </motion.div>
  );
}

const NAV_ITEMS = [
  { path: '/', label: 'Insights', icon: LayoutDashboard },
  { path: '/keys', label: 'Key Management', icon: Key },
  { path: '/cache', label: 'Token Cache', icon: Database },
];

const ADVANCED_NAV_ITEMS = [
  { path: '/chat', label: 'Prompt Lab', icon: MessageSquare },
  { path: '/settings', label: 'Configuration', icon: Settings },
];

function App() {
  const { connect, disconnect, isConnected, snapshot } = usePoolStore();
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  const keys = snapshot?.pool?.keys || [];
  const totalRpm = keys.reduce((sum, k) => sum + (k.rpmLimit || 15), 0);

  return (
    <div className="min-h-screen bg-dark-950 flex text-slate-200 overflow-hidden font-sans">

      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-gemini-500/5 blur-[120px] animate-pulse-slow"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-accent-indigo/5 blur-[120px] animate-pulse-slow" style={{ animationDelay: '2s' }}></div>
      </div>

      <aside className={classNames(
        "fixed lg:static inset-y-0 left-0 z-50 w-72 transform transition-all duration-500 ease-in-out border-r border-white/5 bg-dark-950/80 backdrop-blur-2xl flex flex-col",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full lg:w-20"
      )}>
        <div className="p-8 pb-10 flex items-center justify-between border-b border-white/5">
          <div className={classNames("flex items-center gap-3 transition-opacity duration-300", !isSidebarOpen && "lg:opacity-0")}>
            <div className="relative group">
              <div className="absolute inset-0 bg-gemini-500 rounded-xl blur-lg opacity-20 group-hover:opacity-40 transition-opacity"></div>
              <div className="relative p-2.5 bg-gradient-to-br from-gemini-500 to-accent-indigo rounded-xl shadow-lg">
                <Server className="w-6 h-6 text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Gemini<span className="text-gemini-400">Pool</span></h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className={classNames("w-1.5 h-1.5 rounded-full", isConnected ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]")} />
                <span className="text-[10px] uppercase tracking-widest font-bold text-slate-500">{isConnected ? 'Live Engine' : 'Offline'}</span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 hover:bg-white/5 rounded-xl transition-colors text-slate-400 lg:flex hidden"
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <nav className="flex-1 px-4 py-8 space-y-2">
          {NAV_ITEMS.map(item => (
            <NavItem
              key={item.path}
              active={location.pathname === item.path}
              onClick={() => navigate(item.path)}
              icon={item.icon}
              collapsed={!isSidebarOpen}
            >
              {item.label}
            </NavItem>
          ))}
          <div className="pt-6 pb-2 px-4">
            <span className={classNames("text-[10px] font-bold uppercase tracking-widest text-slate-600 transition-opacity", !isSidebarOpen && "lg:opacity-0")}>
              Advanced
            </span>
          </div>
          {ADVANCED_NAV_ITEMS.map(item => (
            <NavItem
              key={item.path}
              active={location.pathname === item.path}
              onClick={() => navigate(item.path)}
              icon={item.icon}
              collapsed={!isSidebarOpen}
            >
              {item.label}
            </NavItem>
          ))}
        </nav>

        <div className={classNames("p-6 mt-auto border-t border-white/5 transition-opacity", !isSidebarOpen && "lg:opacity-0")}>
          <div className="glass-card p-5 border-l-4 border-l-green-500 bg-gradient-to-br from-dark-900 to-dark-950 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-green-500/10 blur-2xl rounded-full group-hover:bg-green-500/20 transition-colors"></div>
            <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Global Free Tier</p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white font-display tracking-tight">{totalRpm}</span>
              <span className="text-sm font-bold text-green-400">RPM</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 relative h-screen overflow-y-auto overflow-x-hidden">
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<AnimatedPage><Overview /></AnimatedPage>} />
              <Route path="/keys" element={<AnimatedPage><KeysPage /></AnimatedPage>} />
              <Route path="/cache" element={<AnimatedPage><CachePage /></AnimatedPage>} />
              <Route path="/chat" element={<AnimatedPage><ChatPage /></AnimatedPage>} />
              <Route path="/settings" element={<AnimatedPage><SettingsPage /></AnimatedPage>} />
            </Routes>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function NavItem({ active, onClick, icon: Icon, children, collapsed }) {
  return (
    <button
      onClick={onClick}
      className={classNames(
        "w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-sm font-semibold transition-all duration-300 relative group overflow-hidden",
        active
          ? "bg-white/5 text-white border border-white/10 shadow-xl"
          : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
      )}
    >
      {active && (
        <motion.div
          layoutId="activeNavBackground"
          className="absolute inset-0 bg-gradient-to-r from-gemini-500/20 to-transparent -z-10"
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        />
      )}
      {active && (
        <div className="absolute left-0 w-1.5 h-6 bg-gemini-500 rounded-r-full shadow-[0_0_15px_rgba(14,165,233,0.5)]"></div>
      )}
      <Icon className={classNames(
        "w-5 h-5 transition-transform group-hover:scale-110 duration-300 relative z-10",
        active ? "text-gemini-400" : "text-slate-500"
      )} />
      <span className={classNames("transition-all duration-300 whitespace-nowrap relative z-10", collapsed && "lg:opacity-0 lg:hidden")}>
        {children}
      </span>
      {collapsed && (
        <div className="fixed left-24 px-3 py-1.5 bg-dark-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity ml-2 border border-white/5 z-[100]">
          {children}
        </div>
      )}
    </button>
  );
}

export default App;