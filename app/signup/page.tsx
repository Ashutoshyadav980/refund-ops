'use client';

import React, { useState } from 'react';
import { Bot, ArrowRight, Lock, Mail, User } from 'lucide-react';

export default function SignupPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Form validations
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all fields.');
      setIsLoading(false);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address.');
      setIsLoading(false);
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      setIsLoading(false);
      return;
    }

    // Simulate database registration handshake
    setTimeout(() => {
      // Set session variables in local storage
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('userEmail', email.trim().toLowerCase());
      localStorage.setItem('userName', name.trim());
      
      // Redirect to main workspace dashboard
      window.location.href = '/';
    }, 800);
  };

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100 antialiased items-center justify-center p-4 selection:bg-zinc-800">
      <div className="w-full max-w-sm border border-zinc-800 bg-zinc-950 p-6 rounded-xl shadow-xl space-y-6">
        
        {/* Logo and Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300">
            <Bot size={22} />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-zinc-100">Create your account</h1>
            <p className="text-[11px] text-zinc-500 mt-0.5">Start building automated support workflows.</p>
          </div>
        </div>

        {/* Signup Form */}
        <form onSubmit={handleSignup} className="space-y-4">
          {error && (
            <div className="text-[10px] font-semibold text-rose-400 bg-rose-950/20 border border-rose-900/50 p-2.5 rounded-lg">
              {error}
            </div>
          )}

          {/* Name Input */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-3 h-3.5 w-3.5 text-zinc-600" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                disabled={isLoading}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-xs placeholder-zinc-600 focus:outline-none focus:border-zinc-700 transition-all font-sans text-zinc-200"
              />
            </div>
          </div>

          {/* Email Input */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-3.5 w-3.5 text-zinc-600" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={isLoading}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-xs placeholder-zinc-600 focus:outline-none focus:border-zinc-700 transition-all font-sans text-zinc-200"
              />
            </div>
          </div>

          {/* Password Input */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-3.5 w-3.5 text-zinc-600" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                disabled={isLoading}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-xs placeholder-zinc-600 focus:outline-none focus:border-zinc-700 transition-all font-sans text-zinc-200"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-950 font-semibold text-xs py-2 px-4 rounded-lg flex items-center justify-center transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? 'Creating account...' : 'Sign Up'}
            {!isLoading && <ArrowRight size={13} className="ml-1.5" />}
          </button>
        </form>

        {/* Switch to Login Link */}
        <div className="text-center text-[10px] text-zinc-500">
          Already have an account?{' '}
          <a href="/login" className="text-zinc-300 hover:text-white font-semibold underline">
            Log in
          </a>
        </div>

      </div>
    </div>
  );
}
