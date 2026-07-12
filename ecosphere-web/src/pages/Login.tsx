import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { Leaf, Loader2, Eye, EyeOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import api from '../lib/axios';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Login() {
  const { setAuth } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      setError('');
      const res = await api.post('/auth/login', data);
      const { accessToken, user } = res.data.data;
      setAuth(user, accessToken);
      toast.success('Successfully logged in!');
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to login');
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-forest-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-moss-400/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-surface/80 backdrop-blur-xl rounded-3xl shadow-xl border border-surface-sunken p-8 relative z-10"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="h-12 w-12 bg-canopy-100 rounded-2xl flex items-center justify-center mb-4">
            <Leaf className="h-6 w-6 text-forest-500" />
          </div>
          <h2 className="text-3xl font-display font-semibold text-ink tracking-tight">Welcome Back</h2>
          <p className="text-ink-muted text-sm mt-2">Sign in to your EcoSphere account</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-ink mb-1">Email</label>
            <input 
              {...register('email')}
              type="email"
              className="w-full px-4 py-3 rounded-xl border border-surface-sunken focus:ring-2 focus:ring-forest-500/20 focus:border-forest-500 outline-none transition-all bg-canvas text-ink"
              placeholder="you@company.com"
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink mb-1">Password</label>
            <div className="relative">
              <input 
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                className="w-full px-4 py-3 rounded-xl border border-surface-sunken focus:ring-2 focus:ring-forest-500/20 focus:border-forest-500 outline-none transition-all bg-canvas text-ink pr-12"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
          </div>

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="w-full bg-forest-500 hover:bg-forest-700 text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center shadow-lg shadow-forest-500/20 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-ink-muted mt-6">
          Don't have an account? <Link to="/signup" className="text-forest-500 hover:underline font-bold">Sign up</Link>
        </p>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="w-full max-w-md mt-6 p-5 bg-blue-50/80 backdrop-blur-md text-blue-800 text-sm rounded-2xl border border-blue-200 shadow-sm relative z-10"
      >
        <p className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
          🚀 Quick Test Credentials
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1">Admin</p>
            <p className="font-mono break-all font-medium">admin@ecosphere.com</p>
            <p className="font-mono text-blue-600/80">password123</p>
          </div>
          <div>
            <p className="text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1">Employee</p>
            <p className="font-mono break-all font-medium">employee@ecosphere.com</p>
            <p className="font-mono text-blue-600/80">password123</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
