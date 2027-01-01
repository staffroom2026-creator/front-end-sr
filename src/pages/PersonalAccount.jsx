import { useEffect, useState } from 'react';
import { useAuth } from '../context/authContext.js';
import { accountService } from '../services/accountService';
import { apiErrorMessage } from '../services/api';
import BrandLogo from '../components/BrandLogo';

export default function PersonalAccount() {
  const { logout } = useAuth();
  const [form, setForm] = useState({ full_name: '', phone: '', email: '' });
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    accountService.getProfile().then((response) => {
      const data = response?.data?.data ?? response?.data ?? {};
      const profile = data.user ?? data;
      if (active) {
        setForm({ full_name: profile.full_name ?? '', phone: profile.phone ?? '', email: profile.email ?? '' });
        setLoaded(true);
      }
    }).catch((error) => { if (active) setMessage(apiErrorMessage(error, 'Unable to load your account.')); });
    return () => { active = false; };
  }, []);
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await accountService.updateProfile({ full_name: form.full_name.trim(), phone: form.phone.trim() });
      setMessage('Personal profile saved.');
    } catch (error) { setMessage(apiErrorMessage(error, 'Unable to save your profile.')); }
    finally { setSaving(false); }
  };
  return (
    <main className="min-h-screen bg-[#FAF9F6] px-5 py-10 text-[#34453d]">
      <div className="mx-auto max-w-lg rounded-xl border border-[#d5ddd8] bg-white p-6">
        <div className="mb-6 flex items-center justify-between gap-4"><BrandLogo /><button type="button" onClick={logout} className="text-sm underline">Sign out</button></div>
        <h1 className="text-2xl font-bold">My account</h1>
        <p className="my-3 text-sm text-gray-600">Your personal account remains active. School access is managed separately by Staffroom. If you signed up for an existing school, an authorized Staffroom admin must verify your authority before granting access.</p>
        {loaded ? <form onSubmit={save} className="space-y-4">
          <label className="block text-sm font-medium">Full name<input className="mt-1 block w-full rounded border border-gray-300 p-2" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></label>
          <label className="block text-sm font-medium">Email<input className="mt-1 block w-full rounded border border-gray-300 bg-gray-50 p-2" type="email" value={form.email} readOnly /></label>
          <label className="block text-sm font-medium">Phone<input className="mt-1 block w-full rounded border border-gray-300 p-2" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <button type="submit" disabled={saving} className="w-full rounded bg-[#006044] p-3 font-semibold text-white disabled:opacity-50">Save personal profile</button>
        </form> : !message && <p>Loading...</p>}
        {message && <p role="status" className="mt-4 text-sm">{message}</p>}
      </div>
    </main>
  );
}
