import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Wrench } from 'lucide-react';

export function DevRoleSwitcher() {
  const { user, DEV_setRole } = useAuth();
  const [open, setOpen] = useState(false);

  // If not in development mode, don't render anything
  if (!import.meta.env.DEV || !user) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <button 
        onClick={() => setOpen(!open)}
        className="p-3 bg-bark-600 text-white rounded-full shadow-xl hover:bg-bark-600/80 transition-all flex items-center gap-2"
        title="Developer Role Switcher"
      >
        <Wrench className="h-5 w-5" />
      </button>

      {open && (
        <div className="absolute bottom-16 right-0 bg-white border border-surface-sunken p-3 rounded-2xl shadow-2xl flex flex-col gap-2 w-48">
          <p className="text-xs font-bold text-ink-muted uppercase mb-1">Switch Role</p>
          {['Admin', 'ESGManager', 'DeptHead', 'Employee'].map(r => (
            <button
              key={r}
              onClick={() => {
                if (DEV_setRole) {
                  DEV_setRole(r);
                  setOpen(false);
                } else {
                  console.warn("DEV_setRole not implemented in AuthContext");
                }
              }}
              className={`text-left px-3 py-2 rounded-xl text-sm font-semibold transition-all ${user.role === r ? 'bg-forest-500 text-white' : 'hover:bg-surface-sunken text-ink'}`}
            >
              {r}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
